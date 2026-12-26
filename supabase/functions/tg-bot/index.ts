// Zihn AI — Telegram-бот центра.
// Работает как функция Supabase: принимает обновления Telegram (webhook),
// раз в 10 минут вызывается планировщиком (?cron=1) для уведомлений.
// Токен бота хранится в таблице app_secrets (ключ tg_token), чат менеджеров — tg_chat.
import { runPush, hello as pushHello, getVapid, pushGroupMsg } from "./push.ts";
import { AsyncLocalStorage } from "node:async_hooks";
import { faqMatch, Lang, PHONE, QUIZ, smallTalk, T, WA } from "./i18n.ts";
import {
  activeEnr, addD, byId, courseOf, DB, diffD, digits, Group, lessonDates, loadDB, nowTJ, payInfo, rows,
  rowsWithId, samePhone, SB, stuName, todayTJ, TZ_MS, wday,
} from "./data.ts";

const FN_URL = `${Deno.env.get("SUPABASE_URL")}/functions/v1/tg-bot`;
const STAFF = ["director", "manager", "admin", "accountant", "teacher", "partner"];
const BOSS = ["director", "manager", "admin"];

// ---------------- секреты и вызовы Telegram ----------------
type Ctx = { test: boolean; out: any[]; db?: DB };
const als = new AsyncLocalStorage<Ctx>();
let SEC: Record<string, string> = {}, secAt = 0;
async function secrets() {
  if (Date.now() - secAt > 30_000) {
    const { data, error } = await SB.from("app_secrets").select("key,value");
    if (error) throw error;
    SEC = Object.fromEntries((data || []).map((r: any) => [r.key, r.value]));
    secAt = Date.now();
  }
  return SEC;
}
const tokenOk = (t?: string) => !!t && /^\d+:[\w-]{30,}$/.test(t);
async function hookSecret() {
  const t = (await secrets()).tg_token || "";
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("zihn-hook:" + t));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 48);
}
async function staffChat(): Promise<number | null> {
  const c = (await secrets()).tg_chat || "";
  return /^-?\d{5,}$/.test(c) ? Number(c) : null;
}

// аватар бота: резервная копия текущего, установка нового (например, новогоднего) и возврат исходного
async function botPhoto(o: { url?: string; restore?: boolean }) {
  const tok = (await secrets()).tg_token;
  if (!tokenOk(tok)) return { ok: false, error: "no token" };
  const api = (m: string, init?: RequestInit) => fetch(`https://api.telegram.org/bot${tok}/${m}`, init).then((r) => r.json());
  const b64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
  const { data: had } = await SB.from("app_secrets").select("key").eq("key", "bot_photo_orig").maybeSingle();
  if (!had) {
    const me = await api("getMe"); const ph = await api(`getUserProfilePhotos?user_id=${me.result.id}&limit=1`);
    const sizes = ph.result?.photos?.[0];
    if (sizes?.length) {
      const f = await api(`getFile?file_id=${sizes[sizes.length - 1].file_id}`);
      const bin = new Uint8Array(await (await fetch(`https://api.telegram.org/file/bot${tok}/${f.result.file_path}`)).arrayBuffer());
      await SB.from("app_secrets").upsert({ key: "bot_photo_orig", value: b64(bin) });
    } else await SB.from("app_secrets").upsert({ key: "bot_photo_orig", value: "" });
  }
  let bytes: Uint8Array;
  if (o.restore) {
    const { data } = await SB.from("app_secrets").select("value").eq("key", "bot_photo_orig").maybeSingle();
    if (!data?.value) return { ok: false, error: "no backup" };
    bytes = Uint8Array.from(atob(data.value), (c) => c.charCodeAt(0));
  } else {
    if (!o.url || !/^https:\/\//.test(o.url)) return { ok: false, error: "url" };
    const r = await fetch(o.url); if (!r.ok) return { ok: false, error: "fetch " + r.status };
    bytes = new Uint8Array(await r.arrayBuffer());
  }
  const fd = new FormData();
  fd.append("photo", JSON.stringify({ type: "static", photo: "attach://pic" }));
  fd.append("pic", new Blob([bytes as unknown as ArrayBuffer], { type: "image/jpeg" }), "avatar.jpg");
  const j = await api("setMyProfilePhoto", { method: "POST", body: fd });
  return { ok: !!j.ok, description: j.description, size: bytes.length };
}

async function tg(method: string, params: Record<string, unknown>): Promise<any> {
  const ctx = als.getStore();
  if (ctx?.test) { ctx.out.push({ method, ...params }); return { message_id: 9000 + ctx.out.length }; }
  const tok = (await secrets()).tg_token;
  if (!tokenOk(tok)) return null;
  const r = await fetch(`https://api.telegram.org/bot${tok}/${method}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(params),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) {
    console.warn("tg", method, j.error_code, j.description);
    if (j.error_code === 403 && params.chat_id) await SB.from("tg_users").update({ blocked: true }).eq("chat_id", params.chat_id);
    return null;
  }
  return j.result;
}
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const send = (chat: number, text: string, extra: Record<string, unknown> = {}) =>
  tg("sendMessage", { chat_id: chat, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra });
const edit = (chat: number, mid: number, text: string, extra: Record<string, unknown> = {}) =>
  tg("editMessageText", { chat_id: chat, message_id: mid, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...extra });
// в тестовом режиме можно передать вымышленные данные вместо базы
const getDB = async () => als.getStore()?.db ?? (await loadDB());
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ib = (text: string, data: string) => ({ text, callback_data: data });
const inline = (rows: any[][]) => ({ reply_markup: { inline_keyboard: rows } });

// ---------------- пользователи бота ----------------
type Links = { staff?: { id: number; role: string; name: string }; students?: number[]; kids?: number[]; uid?: string };
type U = {
  chat_id: number; lang: Lang; state: any; links: Links; phone?: string; first_name?: string;
  username?: string; notify: boolean; isNew?: boolean;
};
async function getUser(from: any): Promise<U> {
  const { data } = await SB.from("tg_users").select("*").eq("chat_id", from.id).maybeSingle();
  if (data) {
    await SB.from("tg_users").update({ last_seen: new Date().toISOString(), username: from.username ?? null, blocked: false }).eq("chat_id", from.id);
    const u = data as U;
    u.links ||= {}; u.state ||= {}; u.lang = u.lang === "tj" ? "tj" : "ru"; u.notify = u.notify !== false;
    return u;
  }
  const u: U = {
    chat_id: from.id, lang: from.language_code === "tg" ? "tj" : "ru", state: {}, links: {},
    first_name: from.first_name, username: from.username, notify: true,
  };
  await SB.from("tg_users").insert({
    chat_id: u.chat_id, lang: u.lang, first_name: u.first_name, username: u.username ?? null,
    links: {}, state: {}, notify: true, blocked: false,
  });
  return { ...u, isNew: true };
}
async function save(u: U, patch: Partial<U>) {
  Object.assign(u, patch);
  const { isNew: _n, ...p } = patch as any;
  await SB.from("tg_users").update(p).eq("chat_id", u.chat_id);
}
const L = (u: U) => T[u.lang];
const sids = (u: U) => [...(u.links.students || []), ...(u.links.kids || [])];
const linked = (u: U) => !!(u.links.staff || sids(u).length);

// ---------------- клавиатуры ----------------
function mainKb(u: U) {
  const t = L(u), b = (text: string) => ({ text });
  return {
    reply_markup: {
      keyboard: [
        [b(t.bCourses), b(t.bQuiz)],
        [b(t.bLesson), b(t.bApply)],
        [b(t.bTrial), b(t.bFaq)],
        [b(t.bAsk)],
        [b(t.bContacts), b(t.bNews)],
        [b(t.bCabinet), b(t.bLang)],
      ],
      resize_keyboard: true, is_persistent: true,
    },
  };
}
const MENU_KEYS = ["bCourses", "bQuiz", "bApply", "bLesson", "bTrial", "bFaq", "bAsk", "bContacts", "bNews", "bCabinet", "bLang", "bMenu", "bCancel"] as const;
function menuKey(text: string) {
  for (const k of MENU_KEYS) if (text === T.ru[k] || text === T.tj[k]) return k;
  return null;
}
const cancelKb = (u: U, extra: any[][] = []) => ({
  reply_markup: { keyboard: [...extra, [{ text: L(u).bCancel }]], resize_keyboard: true },
});
const showMenu = (u: U, text?: string) => send(u.chat_id, text || L(u).menu, mainKb(u));

// ---------------- даты и деньги для текста ----------------
const fdate = (u: U, s?: string) => {
  if (!s) return "—";
  const d = new Date(s + "T00:00:00Z"), t = L(u);
  return `${t.wd[d.getUTCDay()]} ${d.getUTCDate()} ${t.mon[d.getUTCMonth()]}`;
};
const money = (u: U, n: number) => `${Math.round(n).toLocaleString("ru-RU")} ${L(u).som}`;
const cname = (u: U, c?: any) => (c ? (u.lang === "tj" && c.site?.nameTj ? c.site.nameTj : c.name) : "—");
const loc = (u: U, v: any) => (v && typeof v === "object" ? (v[u.lang] ?? v.ru ?? "") : v || "");

// ---------------- курсы ----------------
async function siteCourses() {
  const cs = await rows("courses");
  return cs.filter((c: any) => c.site?.show !== false);
}
async function showCourses(u: U, mid?: number) {
  const cs = await siteCourses(), t = L(u);
  if (!cs.length) return send(u.chat_id, t.noCourses, mainKb(u));
  const kb = inline(cs.map((c: any) => [ib((c.cat === "ai" ? "🤖 " : "💻 ") + cname(u, c), "c:" + c.id)]));
  return mid ? edit(u.chat_id, mid, t.coursesH, kb) : send(u.chat_id, t.coursesH, kb);
}
async function showCourse(u: U, id: string, mid?: number) {
  const c: any = (await siteCourses()).find((x: any) => String(x.id) === id);
  if (!c) return showCourses(u, mid);
  const t = L(u), s = c.site || {};
  const prog = (loc(u, s.prog) || []) as string[];
  const days = (s.days || []).map((d: number) => t.wd[d]).join(" · ");
  const txt = [
    `<b>${esc(cname(u, c))}</b>`, "",
    s.desc ? esc(loc(u, s.desc)) : null, s.desc ? "" : null,
    s.who ? `👥 <b>${t.forWho}:</b> ${esc(loc(u, s.who))}` : null,
    `⏳ <b>${t.duration}:</b> ${t.months(c.months || 1)}${s.len ? ", " + t.lessonLen(s.len) : ""}`,
    days ? `📅 <b>${t.days}:</b> ${days}` : null,
    prog.length ? `\n📋 <b>${t.program}:</b>\n${prog.map((p, i) => `${i + 1}. ${esc(p)}`).join("\n")}` : null,
    s.final ? `\n🏆 <b>${t.final}:</b> ${esc(loc(u, s.final))}` : null,
    "", t.priceNote,
  ].filter((x) => x !== null).join("\n");
  const kb = inline([[ib(t.bLessonCourse, "ls:" + c.id)], [ib(t.bApplyCourse, "ap:" + c.id)], [ib(t.bTrialCourse, "tr:" + c.id)], [ib(t.bAllCourses, "cl")]]);
  return mid ? edit(u.chat_id, mid, txt, kb) : send(u.chat_id, txt, kb);
}

// ---------------- тест «какой курс подходит» ----------------
async function quizAsk(u: U, i: number, mid?: number) {
  const q = QUIZ[u.lang][i], t = L(u);
  const txt = `${i === 0 ? t.quizIntro + "\n\n" : ""}<i>${t.quizQ(i + 1, QUIZ[u.lang].length)}</i>\n<b>${esc(q.q)}</b>`;
  const kb = inline(q.o.map((o, j) => [ib(o[0], `q:${i}:${j}`)]));
  return mid ? edit(u.chat_id, mid, txt, kb) : send(u.chat_id, txt, kb);
}
async function quizAnswer(u: U, i: number, j: number, mid: number) {
  const sc: Record<string, number> = i === 0 ? {} : { ...(u.state.quiz || {}) };
  for (const [k, v] of Object.entries(QUIZ[u.lang][i]?.o[j]?.[1] || {})) sc[k] = (sc[k] || 0) + v;
  if (i + 1 < QUIZ[u.lang].length) { await save(u, { state: { ...u.state, quiz: sc } }); return quizAsk(u, i + 1, mid); }
  await save(u, { state: {} });
  const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0]?.[0] || "ai";
  const c: any = (await siteCourses()).find((x: any) => x.site?.key === best);
  const t = L(u);
  if (!c) return edit(u.chat_id, mid, t.noCourses);
  await edit(u.chat_id, mid, t.quizRes(esc(cname(u, c))));
  await showCourse(u, String(c.id));
  return send(u.chat_id, "🔄", inline([[ib(t.quizAgain, "qs")]]));
}

// ---------------- заявка на курс / регистрация на день открытия ----------------
// trial=true — регистрация на день открытия (пробных уроков в центре нет): имя, телефон → билет на розыгрыш.
async function openingInfo(u: U) {
  const t = L(u);
  const { data } = await SB.from("app_settings").select("value").eq("key", "opening").maybeSingle();
  const op: any = data?.value || {};
  const lines = [op.date ? t.opWhen(`${fdate(u, op.date)}${op.time ? ", " + op.time : ""}`) : t.opSoon];
  if (op.place) lines.push(t.opWhere(esc(loc(u, op.place))));
  return lines.join("\n");
}
// Настройки из системы центра («Сайт» → «Приложение и бот»): пробный урок, контакты
async function setting(key: string): Promise<any> {
  const { data } = await SB.from("app_settings").select("value").eq("key", key).maybeSingle();
  return data?.value || null;
}
// Пробный урок: первый урок бесплатно. Имя, телефон, курс, кто учится → заявка в систему («Заявки», отметка 🎓)
async function startLesson(u: U, courseId?: number) {
  const t = L(u), tr = await setting("trial");
  if (tr && tr.on === false) return send(u.chat_id, t.lessonClosed, mainKb(u));
  const terms = tr?.text ? loc(u, tr.text) : "";
  await save(u, { state: { flow: "lead", step: "name", d: { lesson: true, courseId } } });
  await send(u.chat_id, `${t.lessonH}${terms ? "\n\n" + t.lessonTerms(esc(terms)) : ""}`);
  const kb = u.first_name ? [[{ text: u.first_name.slice(0, 60) }]] : [];
  return send(u.chat_id, t.askName, cancelKb(u, kb));
}
async function submitLesson(u: U) {
  const t = L(u), d = u.state.d;
  const c: any = d.courseId ? (await siteCourses()).find((x: any) => String(x.id) === String(d.courseId)) : null;
  const { data, error } = await SB.rpc("app_register", {
    p_kind: "trial", p_name: d.name, p_phone: d.phone, p_course: c ? c.name : null, p_who: d.who || null, p_guests: 1,
    p_note: `Telegram: ${u.username ? "@" + u.username : "id " + u.chat_id}`, p_lang: u.lang, p_source: "telegram",
    p_insta: !!d.insta, p_insta_user: d.insta && d.igu ? d.igu : null,
  });
  await save(u, { state: {}, phone: u.phone || d.phone });
  if (error || !data) { console.error("lesson", error?.message); return send(u.chat_id, t.leadFail, mainKb(u)); }
  if (!data.ok) return send(u.chat_id, t.lessonClosed, mainKb(u));
  if (data.again) return send(u.chat_id, t.lessonAgain, mainKb(u));
  return send(u.chat_id, t.lessonDone(esc(c ? cname(u, c) : t.notSure.replace(/^\S+\s/, "")), esc(d.phone)), mainKb(u));
}
async function startLead(u: U, trial: boolean, courseId?: number) {
  const t = L(u);
  await save(u, { state: { flow: "lead", step: "name", d: { opening: trial, courseId } } });
  await send(u.chat_id, trial ? `${t.trialH}\n\n${await openingInfo(u)}` : t.leadH);
  const kb = u.first_name ? [[{ text: u.first_name.slice(0, 60) }]] : [];
  return send(u.chat_id, t.askName, cancelKb(u, kb));
}
async function leadNext(u: U) {
  const t = L(u), d = u.state.d;
  if (!d.name) return send(u.chat_id, t.askName, cancelKb(u));
  if (!d.phone) return send(u.chat_id, t.askPhone, cancelKb(u, [[{ text: t.bSendPhone, request_contact: true }]]));
  if (d.opening) {
    const tj = u.lang === "tj";
    if (d.insta === undefined) return send(u.chat_id, tj
      ? "📸 <b>Шумо ба Instagram-и мо обуна шудаед?</b>\n\n@zihn_ai ва @zihn_education — обуначиён 🎁 <b>бонус</b> мегиранд: қуръаи иловагии <b>2 дафтари Zihn</b> танҳо барои онҳо, ва дар ҳамаи қуръаҳои дигар низ иштирок мекунанд."
      : "📸 <b>Вы подписаны на наш Instagram?</b>\n\n@zihn_ai и @zihn_education — подписчиков ждёт 🎁 <b>бонус</b>: дополнительный розыгрыш <b>2 тетрадей Zihn</b> только для них, и они участвуют во всех остальных розыгрышах тоже.",
      inline([[{ text: "📸 @zihn_ai", url: "https://instagram.com/zihn_ai" }, { text: "📸 @zihn_education", url: "https://instagram.com/zihn_education" }],
        [ib(tj ? "✅ Ҳа, обуна шудаам" : "✅ Да, подписан(а)", "ig:1")], [ib(tj ? "Ҳоло не" : "Пока нет", "ig:0")]]));
    if (d.insta && d.igu === undefined) return send(u.chat_id, tj
      ? "Номи Instagram-и худро нависед (масалан <code>@username</code>) — барои санҷиш. Ё «Гузаштан»-ро пахш кунед."
      : "Напишите ваш Instagram (например <code>@username</code>) — для проверки. Или нажмите «Пропустить».", cancelKb(u, [[{ text: L(u).bSkip }]]));
    return submitOpening(u);
  }
  if (d.courseId === undefined || d.courseId === null || d.courseId === "") {
    let cs = await siteCourses();
    if (d.lesson) { const only = ((await setting("trial"))?.courses || []).map(String); if (only.length) cs = cs.filter((c: any) => only.includes(String(c.id))); }
    return send(u.chat_id, t.askCourse, inline([...cs.map((c: any) => [ib(cname(u, c), "lc:" + c.id)]), [ib(t.notSure, "lc:0")]]));
  }
  if (d.lesson) {
    if (!d.who) return send(u.chat_id, t.askWho, inline([[ib(t.whoSelf, "lw:self"), ib(t.whoChild, "lw:child")]]));
    return submitLesson(u);
  }
  if (!d.format) return send(u.chat_id, t.askFormat, inline([[ib(t.offline, "lf:off")], [ib(t.online, "lf:on")]]));
  if (!d.who) return send(u.chat_id, t.askWho, inline([[ib(t.whoSelf, "lw:self"), ib(t.whoChild, "lw:child")]]));
  if (d.note === undefined) return send(u.chat_id, t.askNote, cancelKb(u, [[{ text: t.bSkip }]]));
  return submitLead(u);
}
async function leadText(u: U, text: string) {
  const t = L(u), d = u.state.d;
  if (!d.name) {
    const n = text.trim();
    if (n.length < 2 || n.length > 60 || /^\//.test(n)) return send(u.chat_id, t.badName);
    d.name = n;
  } else if (!d.phone) {
    const p = normPhone(text);
    if (!p) return send(u.chat_id, t.badPhone);
    d.phone = p;
    await send(u.chat_id, "✓ " + esc(p), cancelKb(u));
  } else if (d.opening && d.insta && d.igu === undefined) {
    d.igu = text === T.ru.bSkip || text === T.tj.bSkip ? "" : text.trim().replace(/\s+/g, "").slice(0, 60);
  } else if (d.note === undefined && d.format && d.who) {
    d.note = text === T.ru.bSkip || text === T.tj.bSkip ? "" : text.trim().slice(0, 600);
  } else {
    return leadNext(u); // ждём нажатия кнопки — напомним вопрос
  }
  await save(u, { state: u.state });
  return leadNext(u);
}
function normPhone(s: string) {
  let x = digits(s);
  if (x.length === 9) x = "992" + x;
  if (x.length < 9 || x.length > 15) return null;
  return "+" + x;
}
async function submitOpening(u: U) {
  const t = L(u), d = u.state.d;
  const c: any = d.courseId ? (await siteCourses()).find((x: any) => String(x.id) === String(d.courseId)) : null;
  const { data, error } = await SB.rpc("app_register", {
    p_kind: "opening", p_name: d.name, p_phone: d.phone, p_course: c ? c.name : null, p_who: null, p_guests: 1,
    p_note: `Telegram: ${u.username ? "@" + u.username : "id " + u.chat_id}`, p_lang: u.lang, p_source: "telegram",
  });
  await save(u, { state: {}, phone: u.phone || d.phone });
  if (error || !data) { console.error("opening", error?.message); return send(u.chat_id, t.leadFail, mainKb(u)); }
  if (!data.ok) return send(u.chat_id, t.opClosed, mainKb(u));
  const n = String(data.ticket).padStart(3, "0");
  return send(u.chat_id, data.again ? t.opAgain(n) : t.opDone(n, esc(d.name)), mainKb(u));
}
async function submitLead(u: U) {
  const t = L(u), d = u.state.d;
  const c: any = d.courseId ? (await siteCourses()).find((x: any) => String(x.id) === String(d.courseId)) : null;
  const tgTag = u.username ? "@" + u.username : "id " + u.chat_id;
  const note = [d.note || "", `Telegram: ${tgTag}`].filter(Boolean).join(" · ");
  const { error } = await SB.from("leads").insert({
    kind: "course", name: d.name, phone: d.phone, course: c ? c.name : null,
    format: d.format === "on" ? "Онлайн" : "Оффлайн", who: d.who === "child" ? "Ребёнок" : "Сам",
    note, lang: u.lang,
    data: { source: "telegram", tg_chat: u.chat_id, tg_username: u.username || null },
  });
  await save(u, { state: {}, phone: u.phone || d.phone });
  if (error) { console.error("lead", error.message); return send(u.chat_id, t.leadFail, mainKb(u)); }
  return send(u.chat_id, t.leadDone(esc(c ? cname(u, c) : t.notSure.replace(/^\S+\s/, "")), esc(d.phone)), mainKb(u));
}

// ---------------- вопросы, контакты, новости ----------------
const showFaq = (u: U) => send(u.chat_id, L(u).faqH, inline(L(u).faq.map((f, i) => [ib(f[0], "f:" + i)])));
async function faqAnswer(u: U, i: number) {
  const f = L(u).faq[i]; if (!f) return;
  return send(u.chat_id, `<b>${esc(f[0])}</b>\n\n${esc(f[1])}\n\n<i>${L(u).faqMore}</i>`);
}
async function showContacts(u: U) {
  const br: any = (await rows("branches"))[0], ct: any = (await setting("contacts")) || {};
  const addr = ct.address ? loc(u, ct.address) : br?.address || "";
  return send(u.chat_id, L(u).contacts(esc(addr), esc(ct.phone || PHONE)), inline([
    [{ text: "💬 WhatsApp", url: ct.wa ? "https://wa.me/" + ct.wa : WA }, { text: "📸 Instagram", url: "https://instagram.com/" + (ct.ig || "zihn_ai") }],
    [{ text: "🌐 " + String(ct.site || "https://zihnai.org").replace(/^https?:\/\//, ""), url: ct.site || "https://zihnai.org" }],
    [ib(L(u).bJobs, "jobs")],
  ]));
}
const newsText = (u: U, n: any) =>
  `<b>${esc(u.lang === "tj" && n.titleTj ? n.titleTj : n.title)}</b>${n.date ? `\n<i>${esc(n.date)}</i>` : ""}\n${esc(u.lang === "tj" && n.textTj ? n.textTj : n.text)}`;
async function showNews(u: U) {
  const ns = (await rows("news")).sort((a: any, b: any) => String(b.date).localeCompare(String(a.date))).slice(0, 5);
  if (!ns.length) return send(u.chat_id, L(u).noNews);
  return send(u.chat_id, `${L(u).newsH}\n\n${ns.map((n) => newsText(u, n)).join("\n\n— — —\n\n")}`);
}
async function showJobs(u: U) {
  const js = await rows("jobs");
  if (!js.length) return send(u.chat_id, L(u).jobsH + "\n—");
  return send(u.chat_id, `${L(u).jobsH}\n\n${js.map((n: any) => newsText(u, n)).join("\n\n")}\n\n📞 ${PHONE}`);
}

// ---------------- чат с менеджером ----------------
async function startSupport(u: U) {
  if (!(await staffChat())) return send(u.chat_id, L(u).askOff, mainKb(u));
  await save(u, { state: { flow: "support" } });
  return send(u.chat_id, L(u).askH, { reply_markup: { keyboard: [[{ text: L(u).bMenu }]], resize_keyboard: true } });
}
async function forwardToStaff(u: U, msg: any) {
  const chat = await staffChat();
  if (!chat) return send(u.chat_id, L(u).askOff, mainKb(u));
  const st = u.state || {};
  if (!st.hdrAt || Date.now() - st.hdrAt > 30 * 60_000) {
    const who = [esc(msg.from.first_name || ""), esc(msg.from.last_name || ""), u.username ? "@" + esc(u.username) : ""].filter(Boolean).join(" ");
    const h = await send(chat, `💬 <b>Вопрос из бота</b>\n👤 ${who}${u.phone ? "\n📞 " + esc(u.phone) : ""}\n<i>Ответьте на сообщение (Reply), и бот перешлёт ответ клиенту.</i>`);
    if (h) await SB.from("tg_support").insert({ staff_chat: chat, staff_msg: h.message_id, user_chat: u.chat_id });
    st.hdrAt = Date.now();
  }
  const cp = await tg("copyMessage", { chat_id: chat, from_chat_id: u.chat_id, message_id: msg.message_id });
  if (cp) await SB.from("tg_support").insert({ staff_chat: chat, staff_msg: cp.message_id, user_chat: u.chat_id });
  if (!st.ack) { await send(u.chat_id, L(u).askSent); st.ack = true; }
  await save(u, { state: { ...st, flow: "support" } });
}
async function staffReply(msg: any) {
  const { data } = await SB.from("tg_support").select("user_chat")
    .eq("staff_chat", msg.chat.id).eq("staff_msg", msg.reply_to_message.message_id).maybeSingle();
  if (!data) return false;
  const { data: tu } = await SB.from("tg_users").select("*").eq("chat_id", data.user_chat).maybeSingle();
  if (!tu) return false;
  const u = tu as U, t = L(u);
  u.state ||= {};
  let sent: any;
  if (msg.text) sent = await send(u.chat_id, `${t.fromManager}\n${esc(msg.text)}`);
  else { await send(u.chat_id, t.fromManager); sent = await tg("copyMessage", { chat_id: u.chat_id, from_chat_id: msg.chat.id, message_id: msg.message_id }); }
  if (!u.state?.flow) await save(u, { state: { flow: "support", hdrAt: Date.now(), ack: true } });
  await tg("setMessageReaction", { chat_id: msg.chat.id, message_id: msg.message_id, reaction: [{ type: "emoji", emoji: sent ? "👍" : "🤷" }] });
  return true;
}

// ---------------- личный кабинет ----------------
async function openCabinet(u: U) {
  if (!linked(u)) {
    await save(u, { state: { flow: "link" } });
    return send(u.chat_id, L(u).cabLinkH, cancelKb(u, [[{ text: L(u).bSendPhone, request_contact: true }]]));
  }
  return showCabinet(u);
}
async function linkByContact(u: U, msg: any) {
  const t = L(u), ct = msg.contact;
  if (ct.user_id !== msg.from.id) return send(u.chat_id, t.cabWrongContact);
  const db = await getDB(), ph = ct.phone_number;
  const links: Links = {};
  const su = db.users.find((x) => STAFF.includes(x.role) && samePhone(x.phone, ph));
  if (su) links.staff = { id: su.id, role: su.role, name: su.name };
  const st = new Set<number>(), kids = new Set<number>();
  for (const s of db.students) { if (samePhone(s.phone, ph)) st.add(s.id); if (samePhone(s.parentPhone, ph)) kids.add(s.id); }
  for (const x of db.users) {
    if (!x.studentId || !samePhone(x.phone, ph)) continue;
    if (x.role === "student") st.add(x.studentId); else if (x.role === "parent") kids.add(x.studentId);
  }
  if (st.size) links.students = [...st];
  if (kids.size) links.kids = [...kids].filter((k) => !st.has(k));
  await save(u, { links, phone: "+" + digits(ph), state: {} });
  if (!linked(u)) return send(u.chat_id, t.cabNotFound, mainKb(u));
  await send(u.chat_id, "✅", mainKb(u));
  return showCabinet(u, db);
}
// Привязка по одноразовой ссылке из системы (Настройки → Telegram): без номера телефона.
async function linkByCode(u: U, code: string) {
  const t = L(u);
  const { data: row } = await SB.from("tg_link_codes").select("*").eq("code", code).maybeSingle();
  if (!row || Date.now() - Date.parse(row.created_at) > 60 * 60_000) return send(u.chat_id, t.linkBad, mainKb(u));
  await SB.from("tg_link_codes").delete().eq("code", code);
  const db = await getDB(), su = byId(db.users, row.user_id);
  const links: Links = { ...u.links, uid: String(row.user_id) };
  const add = (k: "students" | "kids", id: number) => { links[k] = [...new Set([...(links[k] || []), id])]; };
  if (STAFF.includes(row.role)) links.staff = { id: Number(row.user_id), role: row.role, name: su?.name || "" };
  else if (row.role === "student" && row.student_id) add("students", Number(row.student_id));
  else if (row.role === "parent" && row.student_id) add("kids", Number(row.student_id));
  await save(u, { links, state: {} });
  // пока у команды нет группы, заявки и вопросы приходят руководителю в личку
  if (MANAGE.includes(row.role) && !(await staffChat())) await setStaffChat(u.chat_id);
  await send(u.chat_id, t.linkOk(esc(su?.name || u.first_name || "")), mainKb(u));
  return showCabinet(u, db);
}
async function showCabinet(u: U, db?: DB, mid?: number) {
  db ||= await getDB();
  const t = L(u), lines = [t.cabH, ""], kb: any[][] = [];
  const people = [
    ...(u.links.students || []).map((id) => ({ id, kid: false })),
    ...(u.links.kids || []).map((id) => ({ id, kid: true })),
  ].filter((p) => byId(db!.students, p.id));
  for (const p of people) {
    const s = byId(db.students, p.id)!;
    lines.push(p.kid ? t.cabKid(esc(stuName(s))) : t.cabStudent(esc(stuName(s))));
  }
  if (u.links.staff) lines.push(t.cabStaff(esc(u.links.staff.name), t.roles[u.links.staff.role] || u.links.staff.role));
  if (people.length === 1) kb.push(...personButtons(u, people[0].id));
  else for (const p of people) kb.push([ib((p.kid ? "👧 " : "🎓 ") + stuName(byId(db.students, p.id)), "k:" + p.id)]);
  if (u.links.staff) {
    const r = u.links.staff.role, row = [];
    if (r === "teacher" || BOSS.includes(r)) row.push(ib(t.bToday, "st:today"));
    if (BOSS.includes(r) || r === "accountant") row.push(ib(t.bSummary, "st:sum"));
    if (row.length) kb.push(row);
  }
  kb.push([ib(u.notify ? t.bNotifyOn : t.bNotifyOff, "nt")], [ib(t.bUnlink, "ul")]);
  const text = lines.join("\n");
  return mid ? edit(u.chat_id, mid, text, inline(kb)) : send(u.chat_id, text, inline(kb));
}
function personButtons(u: U, sid: number) {
  const t = L(u);
  return [
    [ib(t.bSched, `s:sc:${sid}`), ib(t.bGrades, `s:gr:${sid}`)],
    [ib(t.bHw, `s:hw:${sid}`), ib(t.bPay, `s:pay:${sid}`)],
    [ib(t.bRank, `s:rk:${sid}`)],
  ];
}
async function personMenu(u: U, sid: number, mid: number) {
  const db = await getDB(), s = byId(db.students, sid);
  if (!s || !sids(u).includes(sid)) return;
  return edit(u.chat_id, mid, `${L(u).cabH}\n\n${(u.links.kids || []).includes(sid) ? L(u).cabKid(esc(stuName(s))) : L(u).cabStudent(esc(stuName(s)))}`,
    inline([...personButtons(u, sid), [ib(L(u).bBack, "cab")]]));
}

async function personInfo(u: U, act: string, sid: number) {
  if (!sids(u).includes(sid)) return;
  const db = await getDB(), t = L(u), today = todayTJ(), s = byId(db.students, sid);
  if (!s) return;
  const head = `👤 <b>${esc(stuName(s))}</b>`;
  const ens = activeEnr(db, sid);
  const grp = (e: any) => byId(db.groups, e.groupId);
  let body = "";
  if (act === "sc") {
    body = t.schedH + "\n\n" + (ens.length ? ens.map((e) => {
      const g = grp(e); if (!g) return "";
      const c = courseOf(db, g), tch = byId(db.users, g.teacherId);
      const next = lessonDates(db, g, today, 3).map((d) => `• ${fdate(u, d)}${d === today ? " (" + t.today + ")" : ""}, ${esc(g.time)}`).join("\n");
      return `📘 <b>${esc(cname(u, c))}</b> · ${esc(g.name)}\n🗓 ${(g.days || []).map((d) => t.wd[d]).join(" · ")} · ${esc(g.time)}${g.room ? ` · ${t.room} ${esc(g.room)}` : ""}${tch ? `\n👩‍🏫 ${t.teacher}: ${esc(tch.name)}` : ""}${next ? `\n<i>${t.nextLessons}:</i>\n${next}` : ""}`;
    }).filter(Boolean).join("\n\n") : t.noActive);
  } else if (act === "gr") {
    const ensAll = db.enr.filter((e) => e.studentId === sid).sort((a, b) => (b.status === "active" ? 1 : 0) - (a.status === "active" ? 1 : 0));
    const parts = ensAll.slice(0, 3).map((e) => {
      const g = grp(e); if (!g) return "";
      const marks = Object.entries(db.att).filter(([k]) => k.startsWith(g.id + "|") && k.endsWith("|" + sid))
        .map(([k, v]) => ({ d: k.split("|")[1], v })).filter((x) => x.d <= today).sort((a, b) => b.d.localeCompare(a.d));
      const grs = db.grades.filter((x) => x.studentId === sid && x.groupId === g.id);
      if (!marks.length) return `📘 <b>${esc(cname(u, courseOf(db, g)))}</b>\n${t.noLessons}`;
      const att = Math.round(100 * marks.filter((m) => m.v === "p" || m.v === "l").length / marks.length);
      const avg = grs.length ? Math.round(grs.reduce((a, x) => a + (+x.value || 0), 0) / grs.length) : null;
      const last = marks.slice(0, 8).map((m) => {
        const gr = grs.find((x) => x.date === m.d);
        return `• ${fdate(u, m.d)} — ${t.att[m.v] || m.v}${gr ? ` · <b>${gr.value}</b>` : ""}`;
      }).join("\n");
      return `📘 <b>${esc(cname(u, courseOf(db, g)))}</b> · ${esc(g.name)}\n⭐ ${t.avg}: <b>${avg ?? "—"}</b> / 100\n📈 ${t.attPct}: <b>${att}%</b>\n<i>${t.lastLessons}:</i>\n${last}`;
    }).filter(Boolean);
    body = t.gradesH + "\n\n" + (parts.join("\n\n") || t.noLessons);
  } else if (act === "hw") {
    const gids = new Set(ens.map((e) => e.groupId));
    const hws = db.hw.filter((h) => gids.has(h.groupId)).sort((a, b) => String(b.due).localeCompare(String(a.due))).slice(0, 8);
    body = t.hwH + "\n\n" + (hws.length ? hws.map((h) => {
      const done = db.subs.some((x) => x.hwId === h.id && x.studentId === sid);
      const st = done ? t.hwDone : h.due < today ? t.hwLate : `${t.hwOpen} ${fdate(u, h.due)}`;
      const c = courseOf(db, byId(db.groups, h.groupId));
      return `• <b>${esc(h.title)}</b> (${esc(cname(u, c))})\n   ${st}`;
    }).join("\n") + `\n\n<i>${t.hwSubmitHint}</i>` : t.noHw);
  } else if (act === "pay") {
    const list = db.enr.filter((e) => e.studentId === sid).map((e) => ({ e, pi: payInfo(db, e, today) }))
      .filter((x) => x.pi && (x.e.status === "active" || x.pi.state === "over"));
    body = t.payH + "\n\n" + (list.length ? list.map(({ e, pi }) => {
      const c = courseOf(db, grp(e));
      const st = pi!.state === "over" ? t.debtState(money(u, pi!.amount), fdate(u, pi!.date))
        : pi!.state === "soon" ? t.soonState(money(u, pi!.amount), fdate(u, pi!.date))
        : pi!.state === "ok" ? t.okState(money(u, pi!.amount), fdate(u, pi!.date))
        : pi!.state === "done" ? t.doneState : t.closedState;
      return `📘 <b>${esc(cname(u, c))}</b>\n${t.paid}: ${money(u, pi!.paid)}\n${st}`;
    }).join("\n\n") : t.noActive);
  } else if (act === "rk") {
    body = t.rankH + "\n\n" + (ens.length ? ens.map((e) => {
      const g = grp(e); if (!g) return "";
      const mates = db.enr.filter((x) => x.groupId === g.id && x.status === "active").map((x) => {
        const gs = db.grades.filter((y) => y.studentId === x.studentId && y.groupId === g.id);
        return { sid: x.studentId, avg: gs.length ? gs.reduce((a, y) => a + (+y.value || 0), 0) / gs.length : 0 };
      }).sort((a, b) => b.avg - a.avg);
      const me = mates.findIndex((m) => m.sid === sid) + 1;
      const top = mates.slice(0, 5).map((m, i) => {
        const st = byId(db.students, m.sid);
        const nm = st ? `${st.first} ${(st.last || "").slice(0, 1)}.` : "—";
        return `${["🥇", "🥈", "🥉", "4.", "5."][i]} ${m.sid === sid ? "<b>" + esc(nm) + "</b>" : esc(nm)} — ${Math.round(m.avg)}`;
      }).join("\n");
      return `📘 <b>${esc(cname(u, courseOf(db, g)))}</b> · ${esc(g.name)}\n${top}\n${t.rankYou(me, mates.length)}`;
    }).filter(Boolean).join("\n\n") : t.noActive);
  }
  return send(u.chat_id, `${head}\n${body}`, inline([[ib(L(u).bBack, "k:" + sid)]]));
}

async function staffInfo(u: U, act: string) {
  const sf = u.links.staff; if (!sf) return;
  const db = await getDB(), t = L(u), today = todayTJ();
  const lessonToday = (g: Group) => (g.days || []).includes(wday(today)) && lessonDates(db, g, today, 1)[0] === today &&
    db.enr.some((e) => e.groupId === g.id && e.status === "active");
  if (act === "today") {
    const gs = db.groups.filter((g) => lessonToday(g) && (sf.role !== "teacher" || g.teacherId === sf.id))
      .sort((a, b) => a.time.localeCompare(b.time));
    const txt = gs.length ? gs.map((g) => {
      const n = db.enr.filter((e) => e.groupId === g.id && e.status === "active").length;
      const marked = Object.keys(db.att).filter((k) => k.startsWith(`${g.id}|${today}|`)).length;
      return `🕒 <b>${esc(g.time)}</b> · ${esc(g.name)} · ${esc(cname(u, courseOf(db, g)))}${g.room ? ` · ${t.room} ${esc(g.room)}` : ""}\n   👥 ${n} · ✍️ ${marked}/${n}`;
    }).join("\n") : t.noToday;
    return send(u.chat_id, `${t.todayH} · ${fdate(u, today)}\n\n${txt}`);
  }
  if (act === "sum" && (BOSS.includes(sf.role) || sf.role === "accountant")) return send(u.chat_id, await summaryText(u, db));
}
async function summaryText(u: U, db: DB) {
  const t = L(u), today = todayTJ();
  const since = new Date(Date.parse(today + "T00:00:00Z") - TZ_MS).toISOString();
  const { count } = await SB.from("leads").select("id", { count: "exact", head: true }).eq("kind", "course").gte("created_at", since);
  const pays = db.pays.filter((p) => p.date === today);
  const marks = Object.entries(db.att).filter(([k]) => k.split("|")[1] === today);
  const present = marks.filter(([, v]) => v === "p" || v === "l").length;
  const lessons = new Set(marks.map(([k]) => k.split("|")[0])).size;
  const debtors = db.enr.map((e) => payInfo(db, e, today)).filter((p) => p?.state === "over");
  return [
    t.sumH(fdate(u, today)), "",
    `🆕 ${t.sumLeads}: <b>${count ?? 0}</b>`,
    `💰 ${t.sumPays}: <b>${money(u, pays.reduce((a, p) => a + (+p.amount || 0), 0))}</b> (${pays.length})`,
    `📚 ${t.sumLessons}: <b>${lessons}</b>`,
    `📈 ${t.sumAtt}: <b>${marks.length ? Math.round((100 * present) / marks.length) + "%" : "—"}</b>`,
    `❗ ${t.sumDebt}: <b>${debtors.length}</b> · ${money(u, debtors.reduce((a, p) => a + (p?.amount || 0), 0))}`,
  ].join("\n");
}

// ---------------- обработка обновлений ----------------
async function onMessage(msg: any) {
  const chat = msg.chat;
  if (chat.type !== "private") return onGroupMessage(msg);
  if (msg.reply_to_message && chat.id === (await staffChat()) && (await staffReply(msg))) return;
  const u = await getUser(msg.from);
  const t = L(u), text: string = msg.text || "";

  if (text.startsWith("/")) {
    const [cmd, arg] = text.split(/\s+/, 2);
    const c = cmd.replace(/@\w+$/, "").toLowerCase();
    await save(u, { state: {} });
    if (c === "/start") {
      if (u.isNew && !arg) return send(u.chat_id, T.ru.pickLang, inline([[ib("🇷🇺 Русский", "lang:ru"), ib("🇹🇯 Тоҷикӣ", "lang:tj")]]));
      if (arg === "apply" || arg === "lead") return startLead(u, false);
      if (arg === "trial" || arg === "lesson") return startLesson(u);
      if (arg === "opening") return startLead(u, true);
      if (arg === "quiz") return quizAsk(u, 0);
      if (arg === "cabinet") return openCabinet(u);
      if (arg && /^L[0-9a-f]{16,40}$/.test(arg)) return linkByCode(u, arg.slice(1));
      return showMenu(u, t.hello(esc(msg.from.first_name || "")));
    }
    if (c === "/lang") return send(u.chat_id, T.ru.pickLang, inline([[ib("🇷🇺 Русский", "lang:ru"), ib("🇹🇯 Тоҷикӣ", "lang:tj")]]));
    if (c === "/cabinet") return openCabinet(u);
    if (c === "/courses") return showCourses(u);
    if (c === "/apply") return startLead(u, false);
    if (c === "/trial") return startLesson(u);
    if (c === "/id") return send(u.chat_id, `chat_id: <code>${u.chat_id}</code>`);
    return showMenu(u);
  }

  if (msg.contact) {
    if (u.state.flow === "lead" && u.state.d && !u.state.d.phone) {
      u.state.d.phone = normPhone(msg.contact.phone_number) || "+" + digits(msg.contact.phone_number);
      await save(u, { state: u.state });
      await send(u.chat_id, "✓ " + esc(u.state.d.phone), cancelKb(u));
      return leadNext(u);
    }
    return linkByContact(u, msg);
  }

  const mk = text ? menuKey(text) : null;
  if (mk) {
    if (u.state.flow) await save(u, { state: {} });
    switch (mk) {
      case "bCourses": return showCourses(u);
      case "bQuiz": return quizAsk(u, 0);
      case "bApply": return startLead(u, false);
      case "bTrial": return startLead(u, true);
      case "bLesson": return startLesson(u);
      case "bFaq": return showFaq(u);
      case "bAsk": return startSupport(u);
      case "bContacts": return showContacts(u);
      case "bNews": return showNews(u);
      case "bCabinet": return openCabinet(u);
      case "bLang": await save(u, { lang: u.lang === "ru" ? "tj" : "ru" }); return showMenu(u, L(u).menu);
      case "bCancel": return showMenu(u, t.cancelled);
      default: return showMenu(u);
    }
  }

  if (u.state.flow === "lead" && text) return leadText(u, text);
  if (u.state.flow === "support") return forwardToStaff(u, msg);
  if (u.state.flow === "link") return send(u.chat_id, t.cabWrongContact);

  if (text) {
    const st = smallTalk(text, u.lang);
    const fi = faqMatch(text);
    if (fi >= 0) return faqAnswer(u, fi);
    if (st) return send(u.chat_id, st, mainKb(u));
  }
  return send(u.chat_id, t.unknown, inline([[ib(t.bAsk, "ask")], [ib(t.bApply, "ap:")]]));
}

const MANAGE = ["director", "manager"];
async function setStaffChat(id: number) {
  await SB.from("app_secrets").upsert({ key: "tg_chat", value: String(id) });
  secAt = 0;
}
async function onGroupMessage(msg: any) {
  const text: string = msg.text || "";
  // группа стала супергруппой: у неё новый id
  if (msg.migrate_to_chat_id && msg.chat.id === (await staffChat())) return setStaffChat(msg.migrate_to_chat_id);
  // бота добавили в группу: если добавил руководитель, группа сразу становится чатом менеджеров
  const botId = Number(String((await secrets()).tg_token || "").split(":")[0]);
  const added = (msg.new_chat_members || []).some((m: any) => m.id === botId) || (msg.group_chat_created && botId);
  if (added) {
    const { data } = await SB.from("tg_users").select("links,lang").eq("chat_id", msg.from.id).maybeSingle();
    if (MANAGE.includes(data?.links?.staff?.role)) {
      await setStaffChat(msg.chat.id);
      return send(msg.chat.id, T[(data?.lang as Lang) || "ru"].groupSet);
    }
    return;
  }
  const cmd = text.split(/\s+/)[0].replace(/@\w+$/, "").toLowerCase();
  if (cmd === "/id") return send(msg.chat.id, `chat_id: <code>${msg.chat.id}</code>`);
  if (cmd === "/setgroup") {
    const { data } = await SB.from("tg_users").select("links,lang").eq("chat_id", msg.from.id).maybeSingle();
    const t = T[(data?.lang as Lang) || "ru"];
    if (!MANAGE.includes(data?.links?.staff?.role)) return send(msg.chat.id, t.groupDeny);
    await setStaffChat(msg.chat.id);
    return send(msg.chat.id, t.groupSet);
  }
  if (msg.reply_to_message && msg.chat.id === (await staffChat())) return staffReply(msg);
}

async function onCallback(q: any) {
  await tg("answerCallbackQuery", { callback_query_id: q.id });
  if (!q.message || q.message.chat.type !== "private") return;
  const u = await getUser(q.from), mid = q.message.message_id;
  const [a, b, c] = String(q.data || "").split(":");
  switch (a) {
    case "lang": {
      await save(u, { lang: b === "tj" ? "tj" : "ru" });
      return showMenu(u, L(u).hello(esc(q.from.first_name || "")));
    }
    case "cl": return showCourses(u, mid);
    case "c": return showCourse(u, b, mid);
    case "qs": return quizAsk(u, 0);
    case "q": return quizAnswer(u, +b, +c, mid);
    case "ap": return startLead(u, false, +b || undefined);
    case "tr": return startLead(u, true, +b || undefined);
    case "ls": return startLesson(u, +b || undefined);
    case "f": return faqAnswer(u, +b);
    case "ask": return startSupport(u);
    case "jobs": return showJobs(u);
    case "ig": {
      if (u.state.flow !== "lead" || !u.state.d?.opening) return showMenu(u);
      u.state.d.insta = b === "1";
      await save(u, { state: u.state });
      await tg("editMessageReplyMarkup", { chat_id: u.chat_id, message_id: mid, reply_markup: { inline_keyboard: [] } });
      await send(u.chat_id, u.state.d.insta ? (u.lang === "tj" ? "✓ Обуначӣ — ташаккур! 💚" : "✓ Подписчик — спасибо! 💚") : (u.lang === "tj" ? "Хуб! Метавонед баъдтар обуна шавед 🙂" : "Хорошо! Подписаться можно и позже 🙂"));
      return leadNext(u);
    }
    case "lc": case "lf": case "lw": {
      if (u.state.flow !== "lead") return showMenu(u);
      const d = u.state.d;
      if (a === "lc") d.courseId = +b || 0;
      if (a === "lf") d.format = b === "on" ? "on" : "off";
      if (a === "lw") d.who = b === "child" ? "child" : "self";
      await save(u, { state: u.state });
      await tg("editMessageReplyMarkup", { chat_id: u.chat_id, message_id: mid, reply_markup: { inline_keyboard: [] } });
      return leadNext(u);
    }
    case "cab": return showCabinet(u, undefined, mid);
    case "k": return personMenu(u, +b, mid);
    case "s": return personInfo(u, b, +c);
    case "st": return staffInfo(u, b);
    case "nt": await save(u, { notify: !u.notify }); return showCabinet(u, undefined, mid);
    case "ul": await save(u, { links: {}, state: {} }); return edit(u.chat_id, mid, L(u).unlinked);
  }
}

// ---------------- уведомления по расписанию ----------------
async function mark(key: string) {
  const { data, error } = await SB.from("tg_sent").upsert({ key }, { onConflict: "key", ignoreDuplicates: true }).select("key");
  return !error && (data || []).length > 0;
}
const AUD_T: Record<string, [string, string]> = {
  g_all: ["Сообщение группе", "Паём ба гурӯҳи"], g_st: ["Студентам группы", "Ба донишҷӯёни гурӯҳи"], g_par: ["Родителям группы", "Ба волидайни гурӯҳи"],
  st_all: ["Сообщение студентам", "Паём ба донишҷӯён"], par_all: ["Сообщение родителям", "Паём ба волидайн"], all: ["Сообщение от Zihn AI", "Паём аз Zihn AI"],
  staff_all: ["Сообщение сотрудникам", "Паём ба кормандон"], teachers: ["Сообщение учителям", "Паём ба омӯзгорон"], person: ["Личное сообщение", "Паёми шахсӣ"],
};
async function deliverGroupMsg(id: number) {
  if (!id) return { ok: false };
  const { data: m } = await SB.from("group_msgs").select("*").eq("id", id).maybeSingle();
  if (!m || m.deleted || Date.now() - Date.parse(m.created_at) > 15 * 60_000) return { ok: false };
  if (!(await mark(`gm|${id}`))) return { ok: true, dup: true };
  let rc = m.rcpt as any[] | null;
  if (!rc) { const { data: to } = await SB.rpc("msg_recipients", { p_group: m.group_id }); rc = ((to || []) as any[]).flatMap((x) => [{ kind: "student", sid: String(x.sid) }, { kind: "parent", sid: String(x.sid) }]); }
  const stS = new Set(rc.filter((x) => x.kind === "student").map((x) => String(x.sid)));
  const parS = new Set(rc.filter((x) => x.kind === "parent").map((x) => String(x.sid)));
  const staffU = new Set(rc.filter((x) => x.kind === "staff").map((x) => String(x.uid)));
  const aud = AUD_T[m.audience || "g_all"] || AUD_T.g_all, grp = m.audience?.startsWith("g_") || m.audience === "person";
  const { data: us } = await SB.from("tg_users").select("*").eq("blocked", false);
  let tg = 0;
  for (const u of (us || []) as U[]) {
    const hit = (u.links?.students || []).some((x) => stS.has(String(x))) || (u.links?.kids || []).some((x) => parS.has(String(x)))
      || (!!u.links?.staff && staffU.has(String(u.links.staff.id)));
    if (!hit) continue;
    const tj = u.lang === "tj", h = aud[tj ? 1 : 0];
    const ok = await send(u.chat_id, `📢 <b>${h}${grp && m.group_name ? ` «${esc(m.group_name)}»` : ""}</b>\n\n${esc(m.text)}${m.author_name ? `\n\n— <i>${esc(m.author_name)}</i>` : ""}`);
    if (ok) tg++;
    await sleep(40);
  }
  const push = await pushGroupMsg(m, [...stS], [...parS], [...staffU], aud).catch(() => 0);
  return { ok: true, tg, push, to: rc.length };
}

// ИИ-помощник для сообщений: короткий, уважительный и понятный текст по темам и нескольким словам
async function aiDraft(b: any) {
  const { data: ss } = await SB.rpc("sys_sess", { p_token: String(b.token || "") });
  const s = Array.isArray(ss) ? ss[0] : ss;
  if (!s?.token || !["director", "manager", "admin", "teacher"].includes(s.role)) return { ok: false, error: "auth" };
  const { data: sec } = await SB.from("app_secrets").select("key,value").in("key", ["ai_key", "ai_provider"]);
  const kv = Object.fromEntries(((sec || []) as any[]).map((x) => [x.key, x.value]));
  if (!kv.ai_key) return { ok: false, nokey: true };
  const lang = b.lang === "ru" ? "только на русском" : b.lang === "tj" ? "только на таджикском (кириллица)" : "сначала на таджикском (кириллица), затем пустая строка и тот же текст на русском";
  const sys = `Ты пишешь сообщения от имени учебного IT/ИИ-центра «Zihn AI» (г. Истаравшан, Таджикистан). Пиши ${lang}. Требования: чётко, уважительно, понятно и коротко (2–5 предложений на каждом языке), начни с приветствия («Салом!» / «Здравствуйте!»), без лишних эмодзи (максимум один в начале), без markdown, без выдуманных фактов, дат, сумм и имён — если чего-то не хватает, оставь «…». Подпись не добавляй. Верни только текст сообщения.`;
  const user = `Кому: ${String(b.audience || "").slice(0, 120)}\nТема: ${String(b.topic || "").slice(0, 200)}\nКлючевые слова / детали: ${String(b.words || "").slice(0, 600)}\nТон: ${String(b.tone || "уважительный").slice(0, 40)}`;
  let text = "";
  try {
    if (kv.ai_provider === "gemini") {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(kv.ai_key)}`, { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: user }] }], generationConfig: { temperature: 0.5, maxOutputTokens: 700 } }) });
      const j = await r.json(); text = (j?.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || "").join("");
      if (!r.ok) return { ok: false, error: j?.error?.message || "ai" };
    } else if (kv.ai_provider === "openai") {
      const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${kv.ai_key}` },
        body: JSON.stringify({ model: "gpt-4o-mini", temperature: 0.5, max_tokens: 700, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }) });
      const j = await r.json(); text = j?.choices?.[0]?.message?.content || "";
      if (!r.ok) return { ok: false, error: j?.error?.message || "ai" };
    } else {
      const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": kv.ai_key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 700, system: sys, messages: [{ role: "user", content: user }] }) });
      const j = await r.json(); text = (j?.content || []).map((p: any) => p.text || "").join("");
      if (!r.ok) return { ok: false, error: j?.error?.message || "ai" };
    }
  } catch (e) { return { ok: false, error: String(e) }; }
  text = text.trim().slice(0, 2000);
  return text ? { ok: true, text } : { ok: false, error: "empty" };
}
async function runCron() {
  const { data: us } = await SB.from("tg_users").select("*").eq("blocked", false).eq("notify", true);
  const users = (us || []) as U[];
  const report: Record<string, number> = {};
  if (!users.length) return report;
  const db = await getDB(), today = todayTJ(), now = nowTJ(), hm = now.getUTCHours() * 60 + now.getUTCMinutes();
  const recent = new Date(Date.now() - 40 * 60_000).toISOString();
  const forStudent = (sid: number, parentsOnly = false) =>
    users.filter((x) => (x.links?.kids || []).includes(sid) || (!parentsOnly && (x.links?.students || []).includes(sid)))
      .map((x) => ({ u: x, kid: (x.links?.kids || []).includes(sid) }));
  const out = async (kind: string, key: string, chat: number, text: string) => {
    if (!(await mark(key))) return;
    const ok = await send(chat, text);
    if (ok) report[kind] = (report[kind] || 0) + 1;
    await sleep(40);
  };

  // 1) напоминание об уроке за 2 часа
  for (const g of db.groups) {
    if (!(g.days || []).includes(wday(today)) || lessonDates(db, g, today, 1)[0] !== today) continue;
    const [h, m] = String(g.time || "").split(":").map(Number);
    const left = h * 60 + (m || 0) - hm;
    if (!(left > 0 && left <= 120)) continue;
    for (const e of db.enr.filter((x) => x.groupId === g.id && x.status === "active")) {
      const s = byId(db.students, e.studentId);
      for (const { u, kid } of forStudent(e.studentId)) {
        const t = L(u);
        await out("lesson", `les|${g.id}|${today}|${u.chat_id}|${e.studentId}`, u.chat_id,
          t.nLesson(kid ? t.whoKid(esc(stuName(s))) : "", esc(cname(u, courseOf(db, g))), esc(g.time), esc(g.room || "")));
      }
    }
  }
  // 2) пропуск урока — родителям
  for (const r of await rowsWithId("att", (q) => q.gte("updated_at", recent))) {
    if (r.data !== "a") continue;
    const [gid, d, sid] = r.id.split("|");
    if (d < addD(today, -1)) continue;
    const g = byId(db.groups, gid), s = byId(db.students, sid);
    for (const { u } of forStudent(+sid, true)) {
      await out("absent", `abs|${r.id}|${u.chat_id}`, u.chat_id, L(u).nAbsent(esc(stuName(s)), esc(cname(u, courseOf(db, g))), fdate(u, d)));
    }
  }
  // 3) новый балл за урок — родителям
  for (const r of await rowsWithId("grades", (q) => q.gte("updated_at", recent))) {
    const x = r.data; if (!x || x.date < addD(today, -1)) continue;
    const g = byId(db.groups, x.groupId), s = byId(db.students, x.studentId);
    for (const { u } of forStudent(x.studentId, true)) {
      await out("grade", `gr|${r.id}|${u.chat_id}`, u.chat_id, L(u).nGrade(esc(stuName(s)), esc(cname(u, courseOf(db, g))), fdate(u, x.date), +x.value || 0, +x.hw || 0, +x.act || 0));
    }
  }
  // 4) новое домашнее задание
  for (const r of await rowsWithId("hw", (q) => q.gte("updated_at", recent))) {
    const h = r.data; if (!h || h.due < today) continue;
    const g = byId(db.groups, h.groupId);
    for (const e of db.enr.filter((x) => x.groupId === h.groupId && x.status === "active")) {
      for (const { u } of forStudent(e.studentId)) {
        await out("hw", `hw|${r.id}|${u.chat_id}|${e.studentId}`, u.chat_id, L(u).nHw(esc(cname(u, courseOf(db, g))), esc(h.title), fdate(u, h.due)));
      }
    }
  }
  // 5) оплата: в 10:00 — за 3 дня, за день и в день оплаты; по понедельникам — о долге
  if (hm >= 600 && hm < 660) {
    for (const e of db.enr.filter((x) => x.status === "active")) {
      const pi = payInfo(db, e, today); if (!pi) continue;
      const s = byId(db.students, e.studentId), c = courseOf(db, byId(db.groups, e.groupId));
      if (pi.state !== "over" && pi.date && [0, 1, 3].includes(diffD(today, pi.date))) {
        for (const { u } of forStudent(e.studentId))
          await out("pay", `pay|${e.id}|${pi.date}|${diffD(today, pi.date)}|${u.chat_id}`, u.chat_id, L(u).nPaySoon(esc(stuName(s)), esc(cname(u, c)), money(u, pi.amount), fdate(u, pi.date)));
      }
      if (pi.state === "over" && wday(today) === 1) {
        for (const { u } of forStudent(e.studentId))
          await out("debt", `debt|${e.id}|${today}|${u.chat_id}`, u.chat_id, L(u).nPayOver(esc(stuName(s)), esc(cname(u, c)), money(u, pi.amount)));
      }
    }
  }
  // 5б) оплата принята — студенту и родителю
  for (const r of await rowsWithId("pays", (q) => q.gte("updated_at", recent))) {
    const x = r.data; if (!x || !x.date || x.date < addD(today, -1)) continue;
    const s = byId(db.students, x.studentId), c = courseOf(db, byId(db.groups, x.groupId));
    for (const { u, kid } of forStudent(x.studentId)) {
      const tj = u.lang === "tj", who = kid ? `${esc(stuName(s))} · ` : "";
      await out("paid", `paid|${r.id}|${u.chat_id}`, u.chat_id, tj
        ? `✅ <b>Пардохт қабул шуд</b>\n${who}«${esc(cname(u, c))}»: <b>${+x.amount || 0} сомонӣ</b> · ${fdate(u, x.date)}\nТашаккур!`
        : `✅ <b>Оплата получена</b>\n${who}«${esc(cname(u, c))}»: <b>${+x.amount || 0} сомони</b> · ${fdate(u, x.date)}\nСпасибо!`);
    }
  }
  // 6) новости из системы — всем подписчикам
  for (const r of await rowsWithId("news", (q) => q.gte("updated_at", recent))) {
    for (const u of users) await out("news", `news|${r.id}|${u.chat_id}`, u.chat_id, `${L(u).nNews}\n\n${newsText(u, r.data)}`);
  }
  // 7) вечерняя сводка руководству в 21:00
  if (hm >= 1260 && hm < 1320) {
    for (const u of users.filter((x) => BOSS.includes(x.links?.staff?.role || ""))) {
      await out("summary", `sum|${today}|${u.chat_id}`, u.chat_id, await summaryText(u, db));
    }
  }
  await SB.from("tg_sent").delete().lt("at", new Date(Date.now() - 60 * 864e5).toISOString());
  return report;
}

// ---------------- настройка webhook ----------------
async function setup() {
  secAt = 0;
  const s = await secrets();
  if (!tokenOk(s.tg_token)) return { ok: false, error: "В app_secrets нет токена бота (ключ tg_token)." };
  const me = await tg("getMe", {});
  if (!me) return { ok: false, error: "Telegram не принял токен. Проверьте токен в @BotFather." };
  await SB.from("app_secrets").upsert({ key: "tg_bot", value: me.username });
  const hook = await tg("setWebhook", {
    url: FN_URL, secret_token: await hookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true, max_connections: 20,
  });
  const cmds = (l: Lang) => [
    { command: "start", description: l === "ru" ? "Главное меню" : "Менюи асосӣ" },
    { command: "courses", description: l === "ru" ? "Курсы" : "Курсҳо" },
    { command: "apply", description: l === "ru" ? "Записаться на курс" : "Сабти ном" },
    { command: "trial", description: l === "ru" ? "Пробный урок бесплатно" : "Дарси озмоишии ройгон" },
    { command: "cabinet", description: l === "ru" ? "Мой кабинет" : "Кабинети ман" },
    { command: "lang", description: l === "ru" ? "Язык / Забон" : "Забон / Язык" },
  ];
  await tg("setMyCommands", { commands: cmds("ru") });
  await tg("setMyCommands", { commands: cmds("tj"), language_code: "tg" });
  await tg("setMyShortDescription", { short_description: "Zihn AI — ИИ-центр в Истаравшане. Курсы ИИ и программирования, запись, расписание и баллы." });
  await tg("setMyDescription", { description: "Салом! Я Zihn бот, помощник ИИ-центра Zihn AI в Истаравшане.\n\n📚 Курсы и подбор курса\n✍️ Запись на курсы\n🎓 Пробный урок бесплатно\n🎉 Регистрация на день открытия и розыгрыш\n💬 Чат с менеджером\n👤 Кабинет студента и родителя: расписание, баллы, ДЗ, оплата\n\nНажмите «Старт» 👇" });
  return { ok: !!hook, bot: me ? "@" + me.username : null, webhook: FN_URL, staff_chat: !!(await staffChat()) };
}

// ---------------- точка входа ----------------
Deno.serve(async (req) => {
  const url = new URL(req.url);
  try {
    if (url.searchParams.has("setup")) return Response.json(await setup());
    if (url.searchParams.has("cron")) {
      if (req.headers.get("x-cron") !== (await secrets()).tg_cron) return new Response("forbidden", { status: 403 });
      const push = await runPush().catch((e) => ({ error: String(e) }));
      return Response.json({ ok: true, sent: await runCron(), push });
    }
    // сообщение группе из системы или приложения: сразу в Telegram и пуш студентам и родителям
    if (url.searchParams.has("gmsg")) {
      const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
      if (req.method === "OPTIONS") return new Response(null, { headers: cors });
      const b = await req.json().catch(() => ({}));
      return Response.json(await deliverGroupMsg(+b.id || 0), { headers: cors });
    }
    if (url.searchParams.has("ai")) {
      const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
      if (req.method === "OPTIONS") return new Response(null, { headers: cors });
      const b = await req.json().catch(() => ({}));
      return Response.json(await aiDraft(b), { headers: cors });
    }
    // приложение: приветственное push-уведомление сразу после подписки
    if (url.searchParams.has("push")) {
      const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
      if (req.method === "OPTIONS") return new Response(null, { headers: cors });
      const b = await req.json().catch(() => ({}));
      const r = typeof b.endpoint === "string" && b.endpoint.startsWith("https://") ? await pushHello(b.endpoint) : { ok: false };
      return Response.json(r, { headers: cors });
    }
    if (req.method !== "POST") return new Response("Zihn bot ✓");
    const s = await secrets();
    const test = !!s.tg_test && req.headers.get("x-test-key") === s.tg_test;
    if (!test && req.headers.get("x-telegram-bot-api-secret-token") !== (await hookSecret())) {
      return new Response("forbidden", { status: 403 });
    }
    const upd = await req.json();
    const ctx: Ctx = { test, out: [], db: test && upd.db ? upd.db : undefined };
    await als.run(ctx, async () => {
      if (test && upd.cron) { ctx.out.push({ cron: await runCron() }); return; }
      if (test && upd.botphoto) { ctx.out.push(await botPhoto(upd.botphoto)); return; }
      if (test && upd.push) { ctx.out.push(upd.push.vapid ? { pub: (await getVapid()).pub } : await runPush({ ...upd.push, dry: true })); return; }
      if (upd.message) await onMessage(upd.message);
      else if (upd.callback_query) await onCallback(upd.callback_query);
    });
    return test ? Response.json(ctx.out) : new Response("ok");
  } catch (e) {
    console.error("bot error", e);
    return new Response("ok"); // Telegram не должен повторять обновление бесконечно
  }
});
