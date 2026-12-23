// Push-уведомления на телефоны (приложение Zihn AI, Web Push).
// Вызывается тем же планировщиком, что и бот (раз в 10 минут), и сразу после подписки (приветствие).
// Кому что приходит:
//   руководство (director/manager/admin) — новые заявки, заказы, регистрации на открытие, вечерняя сводка;
//   учитель — его урок через 2 часа, новые сданные домашние задания;
//   студент — урок через 2 часа, новое ДЗ, новый балл, оплата;
//   родитель — то же о ребёнке + пропуск урока;
//   все (и гости) — новости центра.
import { SB, DB, loadDB, byId, stuName, courseOf, payInfo, lessonDates, todayTJ, nowTJ, addD, diffD, wday } from "./data.ts";
import { makeVapid, sendPush, Vapid } from "./webpush.ts";

type PSub = { endpoint: string; p256dh: string; auth: string; user_id: string | null; role: string; student_id: string | null; lang: string; created_at: string; fails: number };
type Msg = { title: string; body: string; url?: string; tag?: string };
const BOSS = ["director", "manager", "admin"];

const T = {
  ru: {
    lesson: (who: string, c: string, time: string, room: string) => ({ title: "⏰ Урок через 2 часа", body: `${who}${c} в ${time}${room ? " · " + room : ""}` }),
    teach: (g: string, time: string, n: number) => ({ title: "👩‍🏫 Ваш урок через 2 часа", body: `${g} в ${time} · студентов: ${n}` }),
    absent: (s: string, c: string, d: string) => ({ title: "❗️ Пропуск урока", body: `${s} не был(а) на уроке «${c}» ${d}` }),
    grade: (who: string, c: string, v: number) => ({ title: "⭐️ Новый балл", body: `${who}«${c}»: ${v} из 100` }),
    hw: (c: string, t: string, d: string) => ({ title: "📚 Новое домашнее задание", body: `«${c}»: ${t} · сдать до ${d}` }),
    sub: (s: string, t: string) => ({ title: "📥 Сдано домашнее задание", body: `${s}: ${t}` }),
    paySoon: (who: string, c: string, a: number, d: string) => ({ title: "💳 Скоро оплата", body: `${who}«${c}»: ${a} сомони до ${d}` }),
    payOver: (who: string, c: string, a: number) => ({ title: "⚠️ Есть долг по оплате", body: `${who}«${c}»: ${a} сомони` }),
    paid: (who: string, c: string, a: number, d: string) => ({ title: "✅ Оплата получена", body: `${who}«${c}»: ${a} сомони · ${d}. Спасибо!` }),
    news: "📰 Новость Zihn AI",
    lead: (n: string, c: string, ph: string) => ({ title: "📝 Новая заявка", body: `${n}${c ? " · " + c : ""}${ph ? " · " + ph : ""}` }),
    open: (n: string, no: string) => ({ title: "🎟 Регистрация на открытие", body: `${n}${no ? " · билет №" + no : ""}` }),
    order: (n: string, sum: string) => ({ title: "🛍 Новый заказ в магазине", body: `${n}${sum ? " · " + sum + " сомони" : ""}` }),
    sum: (l: number, o: number, p: number, a: number) => ({ title: "📊 Итоги дня", body: `Заявок: ${l} · заказов: ${o} · оплат: ${p} сомони · пропусков: ${a}` }),
    hello: (r: string) => ({ title: "🔔 Уведомления включены", body: r }),
    helloR: { guest: "Будем сообщать о новостях и событиях центра.", student: "Уроки, ДЗ, баллы и оплата — всё придёт сюда.", parent: "Уроки, пропуски, баллы и оплата ребёнка — всё придёт сюда.", teacher: "Напомним о ваших уроках и сданных ДЗ.", boss: "Новые заявки, заказы и итоги дня — сразу на телефон." },
    whoKid: (s: string) => `${s} · `,
  },
  tj: {
    lesson: (who: string, c: string, time: string, room: string) => ({ title: "⏰ Дарс баъди 2 соат", body: `${who}${c} соати ${time}${room ? " · " + room : ""}` }),
    teach: (g: string, time: string, n: number) => ({ title: "👩‍🏫 Дарси шумо баъди 2 соат", body: `${g} соати ${time} · донишҷӯён: ${n}` }),
    absent: (s: string, c: string, d: string) => ({ title: "❗️ Ғоиб аз дарс", body: `${s} дар дарси «${c}» ${d} набуд` }),
    grade: (who: string, c: string, v: number) => ({ title: "⭐️ Баҳои нав", body: `${who}«${c}»: ${v} аз 100` }),
    hw: (c: string, t: string, d: string) => ({ title: "📚 Вазифаи хонагии нав", body: `«${c}»: ${t} · то ${d}` }),
    sub: (s: string, t: string) => ({ title: "📥 Вазифаи хонагӣ супорида шуд", body: `${s}: ${t}` }),
    paySoon: (who: string, c: string, a: number, d: string) => ({ title: "💳 Пардохт наздик аст", body: `${who}«${c}»: ${a} сомонӣ то ${d}` }),
    payOver: (who: string, c: string, a: number) => ({ title: "⚠️ Қарзи пардохт", body: `${who}«${c}»: ${a} сомонӣ` }),
    paid: (who: string, c: string, a: number, d: string) => ({ title: "✅ Пардохт қабул шуд", body: `${who}«${c}»: ${a} сомонӣ · ${d}. Ташаккур!` }),
    news: "📰 Хабари Zihn AI",
    lead: (n: string, c: string, ph: string) => ({ title: "📝 Дархости нав", body: `${n}${c ? " · " + c : ""}${ph ? " · " + ph : ""}` }),
    open: (n: string, no: string) => ({ title: "🎟 Бақайдгирӣ ба ифтитоҳ", body: `${n}${no ? " · билети №" + no : ""}` }),
    order: (n: string, sum: string) => ({ title: "🛍 Фармоиши нав", body: `${n}${sum ? " · " + sum + " сомонӣ" : ""}` }),
    sum: (l: number, o: number, p: number, a: number) => ({ title: "📊 Ҷамъбасти рӯз", body: `Дархостҳо: ${l} · фармоишҳо: ${o} · пардохт: ${p} сомонӣ · ғоибҳо: ${a}` }),
    hello: (r: string) => ({ title: "🔔 Огоҳиҳо фаъол шуданд", body: r }),
    helloR: { guest: "Дар бораи хабарҳо ва чорабиниҳои марказ хабар медиҳем.", student: "Дарсҳо, вазифаҳо, баҳоҳо ва пардохт — ҳама ин ҷо меояд.", parent: "Дарсҳо, ғоибҳо, баҳоҳо ва пардохти фарзанд — ҳама ин ҷо меояд.", teacher: "Дар бораи дарсҳо ва вазифаҳои супоридашуда хабар медиҳем.", boss: "Дархостҳо, фармоишҳо ва ҷамъбасти рӯз — фавран ба телефон." },
    whoKid: (s: string) => `${s} · `,
  },
};
type Lg = typeof T.ru;
const L = (s: PSub): Lg => (s.lang === "tj" ? T.tj : T.ru) as Lg;
const fd = (d: string) => (d ? d.slice(8, 10) + "." + d.slice(5, 7) : "");
const cn = (s: PSub, c?: any) => (c ? (s.lang === "tj" && c.site?.nameTj) || c.name || "" : "");
const helloKey = (r: string) => (BOSS.includes(r) ? "boss" : r === "teacher" ? "teacher" : r === "parent" ? "parent" : r === "student" ? "student" : "guest");

// ---------- ключи VAPID: создаются один раз и хранятся в app_secrets ----------
let vapid: Vapid | null = null;
export async function getVapid(): Promise<Vapid> {
  if (vapid) return vapid;
  const { data } = await SB.from("app_secrets").select("key,value").in("key", ["vapid_jwk", "vapid_pub"]);
  const m = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
  if (m.vapid_jwk && m.vapid_pub) return (vapid = { jwk: JSON.parse(m.vapid_jwk), pub: m.vapid_pub, subject: "https://zihnai.org" });
  const v = await makeVapid("https://zihnai.org");
  await SB.from("app_secrets").upsert([{ key: "vapid_jwk", value: JSON.stringify(v.jwk) }, { key: "vapid_pub", value: v.pub }]);
  return (vapid = v);
}

async function mark(key: string) {
  const { data, error } = await SB.from("tg_sent").upsert({ key }, { onConflict: "key", ignoreDuplicates: true }).select("key");
  return !error && (data || []).length > 0;
}
const short = (ep: string) => ep.slice(-24).replace(/[^A-Za-z0-9]/g, "");

type Opt = { db?: DB; dry?: boolean; subs?: PSub[]; leads?: any[]; now?: { today: string; hm: number } };

export async function runPush(o: Opt = {}) {
  const report: Record<string, number> = {}; const dryOut: any[] = []; const seen = new Set<string>();
  let subs = o.subs;
  if (!subs) { const { data } = await SB.from("push_subs").select("*").lt("fails", 5); subs = (data || []) as PSub[]; }
  if (!subs.length) return { report };
  const v = o.dry ? null : await getVapid();
  const db = o.db || (await loadDB());
  const today = o.now?.today || todayTJ(), hm = o.now?.hm ?? (nowTJ().getUTCHours() * 60 + nowTJ().getUTCMinutes());
  const recentMs = Date.now() - 40 * 60_000, recent = new Date(recentMs).toISOString();

  // студенты, о которых этот подписчик должен знать
  const sids = (s: PSub) => {
    const a = new Set<number>();
    if (s.role !== "student" && s.role !== "parent") return a;
    if (s.student_id) a.add(+s.student_id);
    for (const st of db.students) if (s.user_id && (String(st.userId) === s.user_id || String(st.parentUserId) === s.user_id)) a.add(st.id);
    return a;
  };
  const fam = subs.map((s) => ({ s, ids: sids(s) }));
  const forStudent = (sid: number, parentsOnly = false) => fam.filter((x) => x.ids.has(sid) && (!parentsOnly || x.s.role === "parent"));
  const bosses = subs.filter((s) => BOSS.includes(s.role));

  const out = async (kind: string, key: string, s: PSub, m: Msg, ttl = 86400) => {
    const k = `p|${key}|${short(s.endpoint)}`;
    if (o.dry) { if (seen.has(k)) return; seen.add(k); dryOut.push({ kind, to: s.role + ":" + (s.user_id || "-"), ...m }); return; }
    if (!(await mark(k))) return;
    try {
      const st = await sendPush(s, { ...m, tag: m.tag || kind, url: m.url || "/app/" }, v!, { ttl, topic: kind });
      if (st === 404 || st === 410) await SB.from("push_subs").delete().eq("endpoint", s.endpoint);
      else if (st >= 400) await SB.from("push_subs").update({ fails: s.fails + 1 }).eq("endpoint", s.endpoint);
      else report[kind] = (report[kind] || 0) + 1;
    } catch (e) { console.error("push", kind, e); }
  };

  // 1) урок через 2 часа — студентам, родителям и учителю группы
  for (const g of db.groups) {
    if (!(g.days || []).includes(wday(today)) || lessonDates(db, g, today, 1)[0] !== today) continue;
    const [h, m] = String(g.time || "").split(":").map(Number);
    const left = h * 60 + (m || 0) - hm;
    if (!(left > 0 && left <= 120)) continue;
    const act = db.enr.filter((x) => x.groupId === g.id && x.status === "active");
    for (const e of act) {
      const st = byId(db.students, e.studentId);
      for (const { s } of forStudent(e.studentId)) {
        const t = L(s);
        await out("lesson", `les|${g.id}|${today}|${e.studentId}`, s, { ...t.lesson(s.role === "parent" ? t.whoKid(stuName(st)) : "", cn(s, courseOf(db, g)), g.time, g.room || ""), url: "/app/" }, 7200);
      }
    }
    for (const s of subs.filter((x) => x.role === "teacher" && g.teacherId && String(g.teacherId) === x.user_id)) {
      await out("teach", `tch|${g.id}|${today}`, s, { ...L(s).teach(g.name, g.time, act.length), url: "/app/" }, 7200);
    }
  }
  // 2) пропуск урока — родителям
  for (const [id, val] of Object.entries(db.att)) {
    if (val !== "a") continue;
    const [gid, d, sid] = id.split("|");
    if (d < addD(today, -1)) continue;
    const g = byId(db.groups, gid), st = byId(db.students, sid);
    for (const { s } of forStudent(+sid, true)) await out("absent", `abs|${id}`, s, L(s).absent(stuName(st), cn(s, courseOf(db, g)), fd(d)));
  }
  // 3) новый балл — студенту и родителю
  for (const x of db.grades) {
    if (!x || x.date < addD(today, -1)) continue;
    const g = byId(db.groups, x.groupId), st = byId(db.students, x.studentId);
    for (const { s } of forStudent(x.studentId)) {
      const t = L(s);
      await out("grade", `gr|${x.id}`, s, { ...t.grade(s.role === "parent" ? t.whoKid(stuName(st)) : "", cn(s, courseOf(db, g)), +x.value || 0), url: "/app/" });
    }
  }
  // 4) новое ДЗ — студенту и родителю; 4б) сдача ДЗ — учителю
  for (const h of db.hw) {
    if (!h || h.due < today || (h.created && h.created < addD(today, -1))) continue;
    const g = byId(db.groups, h.groupId);
    for (const e of db.enr.filter((x) => x.groupId === h.groupId && x.status === "active"))
      for (const { s } of forStudent(e.studentId)) await out("hw", `hw|${h.id}|${e.studentId}`, s, { ...L(s).hw(cn(s, courseOf(db, g)), h.title, fd(h.due)), url: "/app/" });
  }
  for (const x of db.subs) {
    if (!x || x.date < addD(today, -1)) continue;
    const h = byId(db.hw, x.hwId); const g = h && byId(db.groups, h.groupId);
    if (!g?.teacherId) continue;
    for (const s of subs.filter((u) => u.role === "teacher" && String(g.teacherId) === u.user_id))
      await out("sub", `sub|${x.id}`, s, L(s).sub(stuName(byId(db.students, x.studentId)), h!.title));
  }
  // 5) оплата — в 10:00: за 3 дня, за день и в день оплаты; по понедельникам — о долге
  if (hm >= 600 && hm < 660) {
    for (const e of db.enr.filter((x) => x.status === "active")) {
      const pi = payInfo(db, e, today); if (!pi) continue;
      const st = byId(db.students, e.studentId), c = courseOf(db, byId(db.groups, e.groupId));
      for (const { s } of forStudent(e.studentId)) {
        const t = L(s), who = s.role === "parent" ? t.whoKid(stuName(st)) : "";
        if (pi.state !== "over" && pi.date && [0, 1, 3].includes(diffD(today, pi.date)))
          await out("pay", `pay|${e.id}|${pi.date}|${diffD(today, pi.date)}`, s, { ...t.paySoon(who, cn(s, c), pi.amount, fd(pi.date)), url: "/app/" });
        if (pi.state === "over" && wday(today) === 1)
          await out("debt", `debt|${e.id}|${today}`, s, { ...t.payOver(who, cn(s, c), pi.amount), url: "/app/" });
      }
    }
  }
  // 5б) оплата принята — студенту и родителю
  for (const x of db.pays) {
    if (!x || !x.date || x.date < addD(today, -1)) continue;
    const st = byId(db.students, x.studentId), c = courseOf(db, byId(db.groups, x.groupId));
    for (const { s } of forStudent(x.studentId)) {
      const t = L(s);
      await out("paid", `paid|${x.id}`, s, t.paid(s.role === "parent" ? t.whoKid(stuName(st)) : "", cn(s, c), +x.amount || 0, fd(x.date)));
    }
  }
  // 6) новости — всем, кроме уже прошедшего открытия
  if (!o.dry || !o.db) {
    const { data: nw } = await SB.from("sys_rows").select("id,data,updated_at").eq("coll", "news").eq("deleted", false).gte("updated_at", recent);
    for (const r of (nw || []) as any[]) {
      const n = r.data || {};
      for (const s of subs) {
        const tj = s.lang === "tj";
        const title = (tj && n.titleTj) || n.title || "", text = (tj && n.textTj) || n.text || "";
        if (!title || n.go === "#opening" && n.ended) continue;
        await out("news", `news|${r.id}`, s, { title: `${L(s).news}: ${String(title).slice(0, 80)}`, body: String(text).slice(0, 160), url: "/app/" });
      }
    }
  }
  // 7) заявки, регистрации на открытие и заказы — руководству
  if (bosses.length) {
    let leads = o.leads;
    if (!leads) { const { data } = await SB.from("leads").select("id,created_at,name,phone,course,kind,data").gte("created_at", recent).order("id"); leads = data || []; }
    for (const ld of leads || []) {
      const d = ld.data || {};
      for (const s of bosses) {
        const t = L(s);
        const m = ld.kind === "order" ? t.order(ld.name || "—", String(d.total || d.sum || "")) :
          (d.opening || d.ticket || /открыт|ифтитоҳ|opening/i.test(String(ld.course || ""))) ? t.open(ld.name || "—", String(d.ticket || d.no || "")) :
          t.lead(ld.name || "—", ld.course || "", ld.phone || "");
        await out(ld.kind === "order" ? "order" : "lead", `lead|${ld.id}`, s, { ...m, url: "/app/" });
      }
    }
    // 8) итоги дня в 21:00
    if (hm >= 1260 && hm < 1320) {
      const from = new Date(Date.parse(today + "T00:00:00+05:00")).toISOString();
      const { data: lt } = o.dry ? { data: [] as any[] } : await SB.from("leads").select("kind").gte("created_at", from);
      const nl = (lt || []).filter((x: any) => x.kind !== "order").length, no = (lt || []).length - nl;
      const paid = db.pays.filter((p) => p.date === today).reduce((a, p) => a + (+p.amount || 0), 0);
      const ab = Object.entries(db.att).filter(([k, val]) => val === "a" && k.split("|")[1] === today).length;
      for (const s of bosses) await out("summary", `sum|${today}`, s, L(s).sum(nl, no, paid, ab));
    }
  }
  return o.dry ? { report, out: dryOut } : { report };
}

// приветствие сразу после подписки (только для свежей подписки, один раз)
export async function hello(endpoint: string) {
  const { data } = await SB.from("push_subs").select("*").eq("endpoint", endpoint).maybeSingle();
  const s = data as PSub | null;
  if (!s || Date.now() - Date.parse(s.created_at) > 5 * 60_000) return { ok: false };
  if (!(await mark(`p|hello|${short(endpoint)}|${s.role}`))) return { ok: true, dup: true };
  const t = L(s);
  const st = await sendPush(s, { ...t.hello(t.helloR[helloKey(s.role) as keyof typeof t.helloR]), tag: "hello", url: "/app/" }, await getVapid(), { ttl: 600 });
  return { ok: st < 300, status: st };
}

// сообщение группе / студентам / родителям / сотрудникам — сразу пуш выбранным получателям
export async function pushGroupMsg(m: { id: number; group_name: string; text: string; author_name: string; audience?: string }, st: string[], par: string[] = st, staff: string[] = [], aud: [string, string] = ["Группе", "Ба гурӯҳи"]) {
  if (!st.length && !par.length && !staff.length) return 0;
  const all = [...new Set([...st, ...par])];
  const stU = new Set<string>(), parU = new Set<string>();
  if (all.length) {
    const { data: rows } = await SB.from("sys_rows").select("id,data").eq("coll", "students").eq("deleted", false).in("id", all);
    for (const r of (rows || []) as any[]) { if (st.includes(String(r.id)) && r.data?.userId) stU.add(String(r.data.userId)); if (par.includes(String(r.id)) && r.data?.parentUserId) parU.add(String(r.data.parentUserId)); }
  }
  const { data } = await SB.from("push_subs").select("*").lt("fails", 5);
  const subs = ((data || []) as PSub[]).filter((s) =>
    (s.role === "student" && ((s.student_id && st.includes(String(s.student_id))) || (s.user_id && stU.has(s.user_id))))
    || (s.role === "parent" && ((s.student_id && par.includes(String(s.student_id))) || (s.user_id && parU.has(s.user_id))))
    || (!["student", "parent"].includes(s.role) && !!s.user_id && staff.includes(s.user_id)));
  if (!subs.length) return 0;
  const v = await getVapid(); let n = 0;
  const grp = !m.audience || m.audience.startsWith("g_") || m.audience === "person";
  for (const s of subs) {
    const tj = s.lang === "tj";
    try {
      const code = await sendPush(s, { title: `📢 ${aud[tj ? 1 : 0]}${grp && m.group_name ? ` «${m.group_name}»` : ""}`, body: `${m.text.slice(0, 180)}${m.author_name ? " — " + m.author_name : ""}`, tag: `gm${m.id}`, url: "/app/?msgs=1" }, v, { ttl: 86400, urgency: "high" });
      if (code === 404 || code === 410) await SB.from("push_subs").delete().eq("endpoint", s.endpoint); else if (code < 300) n++;
    } catch (e) { console.error("gm push", e); }
  }
  return n;
}
