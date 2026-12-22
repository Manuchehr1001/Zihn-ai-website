// Чтение данных системы центра (таблица sys_rows: коллекция + JSON) и расчёты,
// повторяющие логику системы управления (оплаты, долги, баллы).
import { createClient } from "npm:@supabase/supabase-js@2";

export const SB = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

// ---------- даты (время Таджикистана, UTC+5) ----------
export const TZ_MS = 5 * 3600 * 1000;
export const nowTJ = () => new Date(Date.now() + TZ_MS); // поля UTC = местное время
export const todayTJ = () => nowTJ().toISOString().slice(0, 10);
export const pd = (s: string) => new Date(s + "T00:00:00Z");
export const ds = (d: Date) => d.toISOString().slice(0, 10);
export const addD = (s: string, n: number) => { const d = pd(s); d.setUTCDate(d.getUTCDate() + n); return ds(d); };
export const diffD = (a: string, b: string) => Math.round((pd(b).getTime() - pd(a).getTime()) / 864e5);
export const wday = (s: string) => pd(s).getUTCDay();

// ---------- типы данных системы ----------
export type Course = { id: number; name: string; cat?: string; price: number; firstPrice?: number; months: number; site?: any };
export type Group = { id: number; name: string; courseId: number; teacherId?: number; days: number[]; time: string; start: string; end?: string | null; room?: string };
export type Student = { id: number; first: string; last: string; phone?: string; parentPhone?: string; userId?: number; parentUserId?: number };
export type Enr = { id: number; studentId: number; groupId: number; date: string; status: string; p0?: number; p?: number; endDate?: string };
export type Pay = { id: number; studentId: number; groupId: number; amount: number; date: string };
export type Hw = { id: number; groupId: number; title: string; desc?: string; created: string; due: string };
export type Sub = { id: number; hwId: number; studentId: number; date: string };
export type Grade = { id: number; studentId: number; groupId: number; date: string; hw: number; act: number; value: number };
export type SysUser = { id: number; name: string; phone?: string; role: string; studentId?: number };

export async function rows<X = any>(coll: string, filter?: (q: any) => any): Promise<X[]> {
  let q = SB.from("sys_rows").select("data").eq("coll", coll).eq("deleted", false);
  if (filter) q = filter(q);
  const { data, error } = await q.limit(5000);
  if (error) throw error;
  return (data || []).map((r: any) => r.data as X);
}

export async function rowsWithId(coll: string, filter?: (q: any) => any) {
  let q = SB.from("sys_rows").select("id,data,updated_at").eq("coll", coll).eq("deleted", false);
  if (filter) q = filter(q);
  const { data, error } = await q.limit(5000);
  if (error) throw error;
  return (data || []) as { id: string; data: any; updated_at: string }[];
}

/** Всё, что нужно для кабинета: небольшой центр, поэтому грузим целиком. */
export type DB = {
  courses: Course[]; groups: Group[]; students: Student[]; enr: Enr[]; pays: Pay[];
  hw: Hw[]; subs: Sub[]; grades: Grade[]; users: SysUser[]; att: Record<string, string>;
};
export async function loadDB(): Promise<DB> {
  const colls = ["courses", "groups", "students", "enr", "pays", "hw", "subs", "grades", "users"];
  const [courses, groups, students, enr, pays, hw, subs, grades, users, attRows] = await Promise.all([
    ...colls.map((c) => rows(c)),
    rowsWithId("att"),
  ]);
  const att: Record<string, string> = {};
  for (const r of attRows as any[]) att[r.id] = r.data;
  return { courses, groups, students, enr, pays, hw, subs, grades, users, att } as DB;
}

export const byId = <X extends { id: number }>(a: X[], id: number | string | undefined) =>
  a.find((x) => String(x.id) === String(id));

export const stuName = (s?: Student) => (s ? `${s.first || ""} ${s.last || ""}`.trim() : "—");
export const digits = (p?: string) => String(p || "").replace(/\D/g, "");
/** Сравнение телефонов по последним 9 цифрам (номер без кода страны). */
export const samePhone = (a?: string, b?: string) => {
  const x = digits(a), y = digits(b);
  return x.length >= 7 && y.length >= 7 && x.slice(-9) === y.slice(-9);
};

// ---------- оплаты: та же логика, что в системе (payInfo) ----------
export function courseOf(db: DB, g?: Group) { return g ? byId(db.courses, g.courseId) : undefined; }
export function monthPrice(db: DB, e: Enr, i: number) {
  const c = courseOf(db, byId(db.groups, e.groupId))!;
  return i === 0 ? (e.p0 ?? (c.firstPrice || c.price)) : (e.p ?? c.price);
}
export function enrDue(db: DB, e: Enr, today: string) {
  const g = byId(db.groups, e.groupId); if (!g) return 0;
  const c = courseOf(db, g); if (!c) return 0;
  const stop = e.endDate && e.endDate < today ? e.endDate : today;
  let sum = 0;
  for (let i = 0; i < c.months; i++) if (addD(g.start, i * 30) <= stop) sum += monthPrice(db, e, i);
  return sum;
}
export const enrPaid = (db: DB, e: Enr) =>
  db.pays.filter((p) => p.studentId === e.studentId && p.groupId === e.groupId).reduce((a, p) => a + (+p.amount || 0), 0);

export type PayInfo = { state: "over" | "soon" | "ok" | "done" | "closed"; amount: number; date?: string; paid: number; days?: number };
export function payInfo(db: DB, e: Enr, today: string): PayInfo | null {
  const g = byId(db.groups, e.groupId), c = courseOf(db, g);
  if (!g || !c) return null;
  const paid = enrPaid(db, e), due = enrDue(db, e, today);
  let mp = 0, acc = 0;
  while (mp < c.months && acc + monthPrice(db, e, mp) <= paid) { acc += monthPrice(db, e, mp); mp++; }
  if (due - paid > 0) return { state: "over", amount: due - paid, date: addD(g.start, Math.min(mp, c.months - 1) * 30), paid };
  if (e.status !== "active") return { state: "closed", amount: 0, paid };
  if (mp >= c.months) return { state: "done", amount: 0, paid };
  const next = addD(g.start, mp * 30), days = diffD(today, next);
  return { state: days <= 5 ? "soon" : "ok", amount: monthPrice(db, e, mp), date: next, paid, days };
}

/** Даты уроков группы в пределах курса, начиная с from. */
export function lessonDates(db: DB, g: Group, from: string, count: number) {
  const c = courseOf(db, g), end = g.end || addD(g.start, (c?.months || 1) * 30); // окончание группы — своё (из расписания) или по длительности курса
  const out: string[] = [];
  for (let d = from < g.start ? g.start : from; d < end && out.length < count; d = addD(d, 1)) {
    if ((g.days || []).includes(wday(d))) out.push(d);
  }
  return out;
}

export const activeEnr = (db: DB, sid: number) => db.enr.filter((e) => e.studentId === sid && e.status === "active");

