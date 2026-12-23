/* Zihn AI — новогоднее оформление: снег, гирлянда, шапочки на логотипе, новогодняя иконка,
   обратный отсчёт до Нового года и салют 1 января. Работает до 20 января 2027 включительно и само выключается.
   Подключение: <script src="/assets/ny.js" defer></script> (можно data-hat="селектор логотипа", data-top="0" без гирлянды). */
(function () {
  var END = Date.parse('2027-01-21T00:00:00+05:00'), NY = Date.parse('2027-01-01T00:00:00+05:00');
  var q = location.search, now = Date.now();
  if (/[?&]ny=0/.test(q)) return;
  if (now >= END && !/[?&]ny=1/.test(q)) return;
  var me = document.currentScript || document.querySelector('script[src*="ny.js"]');
  var cfg = { hat: (me && me.dataset.hat) || '.logo sup', top: !(me && me.dataset.top === '0'), card: !(me && me.dataset.card === '0'), bottom: +(me && me.dataset.bottom) || 14, snow: me && me.dataset.snow ? +me.dataset.snow : 1, right: !!(me && me.dataset.side === 'right') };
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function lang() {
    try { var s = JSON.parse(localStorage.getItem('zihn-app-v1') || '{}'); if (location.pathname.indexOf('/app') === 0 && s.lang) return s.lang === 'tj' ? 'tj' : 'ru'; } catch (e) {}
    try { var l = localStorage.getItem('zihn-hw-lang') || localStorage.getItem('zihn-lang'); if (l) return l === 'tj' ? 'tj' : 'ru'; } catch (e) {}
    var h = (document.documentElement.lang || '').toLowerCase(); return h === 'tg' || h === 'tj' ? 'tj' : 'ru';
  }
  var T = function (ru, tj) { return lang() === 'tj' ? tj : ru; };

  /* ---------- стили ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#ny-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '#ny-gar{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:26px;pointer-events:none;z-index:9991}' +
    '#ny-gar svg{width:100%;height:26px;display:block}' +
    '#ny-gar .ny-b{animation:nyTw 1.8s ease-in-out infinite}' +
    '@keyframes nyTw{0%,100%{opacity:1;filter:drop-shadow(0 0 5px currentColor)}50%{opacity:.35;filter:none}}' +
    '.ny-hat{position:absolute;pointer-events:none;width:.95em;height:.8em;left:-.18em;top:-.62em;transform:rotate(-14deg);z-index:2;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}' +
    '#ny-pill{position:fixed;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);z-index:9992;display:flex;align-items:center;gap:8px;padding:9px 14px 9px 10px;border-radius:99px;cursor:pointer;' +
    'background:linear-gradient(135deg,#7a0f1f,#c4122e 55%,#e8a33a);color:#fff;font:700 13px/1.2 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 10px 30px rgba(196,18,46,.45),0 0 0 1px rgba(255,255,255,.18) inset;animation:nyIn .6s cubic-bezier(.2,.9,.3,1.3) both;border:0}' +
    '#ny-pill .ny-t{font-variant-numeric:tabular-nums}#ny-pill .ny-x{margin-left:4px;opacity:.7;font-size:15px;padding:0 2px}#ny-pill .ny-e{font-size:20px;animation:nyBob 2.4s ease-in-out infinite}' +
    '@keyframes nyIn{from{opacity:0;transform:translateY(30px) scale(.8)}}@keyframes nyBob{50%{transform:translateY(-3px) rotate(-8deg)}}' +
    '#ny-ov{position:fixed;inset:0;z-index:9995;background:radial-gradient(circle at 50% 30%,rgba(196,18,46,.35),rgba(2,10,6,.92) 60%);display:grid;place-items:center;animation:nyF .3s;padding:20px}' +
    '@keyframes nyF{from{opacity:0}}' +
    '#ny-ov .ny-c{position:relative;text-align:center;color:#fff;max-width:460px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '#ny-ov .ny-y{font:900 clamp(90px,26vw,150px)/1 system-ui,-apple-system,sans-serif;letter-spacing:-4px;background:linear-gradient(180deg,#fff7c2,#ffd35c 45%,#e8a33a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 8px 30px rgba(255,200,80,.45));animation:nyPop .9s cubic-bezier(.2,.9,.3,1.4) both}' +
    '@keyframes nyPop{from{opacity:0;transform:scale(.3) rotate(-8deg)}}' +
    '#ny-ov h2{margin:8px 0 6px;font:900 26px/1.2 system-ui,sans-serif}#ny-ov p{margin:0 0 6px;color:#ffe9c7;font-size:15.5px;line-height:1.5}' +
    '#ny-ov .ny-cd{display:flex;gap:8px;justify-content:center;margin:16px 0}#ny-ov .ny-cd div{min-width:64px;padding:10px 8px;border-radius:16px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.18)}' +
    '#ny-ov .ny-cd b{display:block;font:900 28px system-ui,sans-serif;font-variant-numeric:tabular-nums}#ny-ov .ny-cd span{font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#ffd9a0}' +
    '#ny-ov button{margin-top:14px;padding:14px 26px;border-radius:16px;border:0;background:#c8f53b;color:#06210f;font:900 16px system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 30px rgba(200,245,59,.3)}' +
    '#ny-fw{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9996}' +
    '@media (prefers-reduced-motion:reduce){#ny-gar .ny-b,#ny-pill,#ny-pill .ny-e,#ny-ov .ny-y{animation:none}}' +
    '@media print{#ny-snow,#ny-gar,#ny-pill,.ny-hat{display:none!important}}';
  document.head.appendChild(css);

  /* ---------- новогодняя иконка ---------- */
  function icons() {
    var set = function (sel, href) { document.querySelectorAll(sel).forEach(function (l) { l.href = href; }); };
    set('link[rel="icon"]', '/assets/ny/icon-64.png'); set('link[rel="shortcut icon"]', '/assets/ny/icon-64.png'); set('link[rel="apple-touch-icon"]', '/assets/ny/icon-180.png');
    if (!document.querySelector('link[rel="icon"]')) { var l = document.createElement('link'); l.rel = 'icon'; l.href = '/assets/ny/icon-64.png'; document.head.appendChild(l); }
  }

  /* ---------- снег ---------- */
  function snow() {
    if (RM) return;
    var c = document.createElement('canvas'); c.id = 'ny-snow'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    var x = c.getContext('2d'), dpr = Math.min(1.5, devicePixelRatio || 1), W, H, F = [], run = true;
    function size() { W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr; var n = Math.round(Math.min(110, innerWidth * innerHeight / 14000) * cfg.snow); while (F.length < n) F.push(flake(true)); F.length = n; }
    function flake(any) { var r = (Math.random() * 2.4 + .8) * dpr; return { x: Math.random() * W, y: any ? Math.random() * H : -10, r: r, s: (.35 + Math.random() * .9) * dpr * (r / dpr / 2 + .5), w: Math.random() * 6.28, ws: .01 + Math.random() * .02, a: .45 + Math.random() * .5 }; }
    addEventListener('resize', size); size();
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(tick); });
    function tick() {
      if (!run || Date.now() >= END && !/ny=1/.test(q)) { x.clearRect(0, 0, W, H); return; }
      x.clearRect(0, 0, W, H);
      for (var i = 0; i < F.length; i++) { var f = F[i]; f.w += f.ws; f.y += f.s; f.x += Math.sin(f.w) * .6 * dpr; if (f.y > H + 6) F[i] = flake(false);
        x.globalAlpha = f.a; x.fillStyle = '#fff'; x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill(); }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- гирлянда ---------- */
  function garland() {
    if (!cfg.top) return;
    var g = document.createElement('div'); g.id = 'ny-gar'; g.setAttribute('aria-hidden', 'true');
    var w = Math.max(innerWidth, 320), n = Math.round(w / 46), cols = ['#ff4d5e', '#c8f53b', '#ffd35c', '#5ef0b4', '#7cc4ff', '#ff9bd2'], d = 'M0,4', bulbs = '';
    for (var i = 0; i <= n; i++) { var x0 = i * w / n, x1 = (i + 1) * w / n; d += ' Q' + (x0 + x1) / 2 + ',16 ' + x1 + ',4';
      var bx = x0 + w / n / 2, col = cols[i % cols.length];
      bulbs += '<g class="ny-b" style="color:' + col + ';animation-delay:' + (i % 4) * .45 + 's"><rect x="' + (bx - 2) + '" y="8" width="4" height="4" rx="1" fill="#2b3b33"/><ellipse cx="' + bx + '" cy="17" rx="4.2" ry="6" fill="' + col + '"/></g>'; }
    g.innerHTML = '<svg viewBox="0 0 ' + w + ' 26" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="#1c3a2c" stroke-width="1.6"/>' + bulbs + '</svg>';
    document.body.appendChild(g);
  }

  /* ---------- шапочка Деда Мороза на логотипе ---------- */
  var HAT = '<svg class="ny-hat" viewBox="0 0 64 54" aria-hidden="true"><defs><linearGradient id="nyh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff4d4d"/><stop offset="1" stop-color="#c4122e"/></linearGradient></defs>' +
    '<path d="M6 40C10 16 26 2 44 4c9 1 14 9 15 17-6-5-12-4-14 3-2 6 0 13 2 16z" fill="url(#nyh)"/><circle cx="59" cy="22" r="5.5" fill="#fff"/><rect x="1" y="35" width="50" height="13" rx="6.5" fill="#fff"/></svg>';
  function hats() {
    document.querySelectorAll(cfg.hat).forEach(function (el) {
      if (el.querySelector('.ny-hat')) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.insertAdjacentHTML('afterbegin', HAT);
    });
  }

  /* ---------- салют ---------- */
  function fireworks(sec) {
    if (RM) return;
    var c = document.getElementById('ny-fw') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'ny-fw' }));
    var x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr, P = [], t0 = performance.now();
    var cols = ['#ffd35c', '#c8f53b', '#ff4d5e', '#5ef0b4', '#7cc4ff', '#ff9bd2', '#ffffff'];
    function burst() { var cx = W * (.15 + Math.random() * .7), cy = H * (.12 + Math.random() * .4), col = cols[Math.floor(Math.random() * cols.length)], n = 70;
      for (var i = 0; i < n; i++) { var a = i / n * 6.283, v = (2.5 + Math.random() * 3.5) * dpr; P.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: col }); } }
    var last = 0;
    (function f(t) {
      if (t - t0 < sec * 1000 && t - last > 420) { burst(); last = t; }
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      for (var i = P.length - 1; i >= 0; i--) { var p = P[i]; p.vx *= .985; p.vy = p.vy * .985 + .05 * dpr; p.x += p.vx; p.y += p.vy; p.l -= .012;
        if (p.l <= 0) { P.splice(i, 1); continue; } x.globalAlpha = p.l; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, 2.2 * dpr, 0, 6.283); x.fill(); }
      if (P.length || t - t0 < sec * 1000) requestAnimationFrame(f); else { x.clearRect(0, 0, W, H); c.remove(); }
    })(t0);
  }

  /* ---------- поздравление и отсчёт ---------- */
  function left() { var s = Math.max(0, Math.floor((NY - Date.now()) / 1000)); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; }
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
  function pillText() {
    if (Date.now() >= NY) return '<span class="ny-e">🎉</span><span>' + T('С Новым 2027 годом!', 'Соли нави 2027 муборак!') + '</span>';
    var l = left(); return '<span class="ny-e">🎄</span><span>' + T('До Нового года', 'То Соли нав') + ' <span class="ny-t">' + l.d + T(' д ', ' р ') + p2(l.h) + ':' + p2(l.m) + ':' + p2(l.s) + '</span></span>';
  }
  function card() {
    if (!cfg.card) return;
    var key = 'zihn-ny-hide-' + new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(key)) return; } catch (e) {}
    var b = document.createElement('button'); b.id = 'ny-pill'; b.type = 'button';
    var draw = function () { b.innerHTML = pillText() + '<span class="ny-x" title="×">✕</span>'; };
    draw(); setInterval(draw, 1000); b.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + ' + cfg.bottom + 'px)'; if (cfg.right) { b.style.left = 'auto'; b.style.right = '14px'; } document.body.appendChild(b);
    b.onclick = function (e) { if (e.target.classList.contains('ny-x')) { b.remove(); try { localStorage.setItem(key, '1'); } catch (er) {} return; } greet(); };
  }
  function greet() {
    var ov = document.createElement('div'); ov.id = 'ny-ov';
    var after = Date.now() >= NY, l = left();
    ov.innerHTML = '<div class="ny-c"><div class="ny-y">2027</div><h2>' + (after ? T('С Новым годом! 🎉', 'Соли нав муборак! 🎉') : T('Скоро Новый год! 🎄', 'Ба зудӣ Соли нав! 🎄')) + '</h2>' +
      (after ? '' : '<div class="ny-cd"><div><b id="nyd">' + l.d + '</b><span>' + T('дней', 'рӯз') + '</span></div><div><b id="nyh">' + p2(l.h) + '</b><span>' + T('часов', 'соат') + '</span></div><div><b id="nym">' + p2(l.m) + '</b><span>' + T('минут', 'дақиқа') + '</span></div><div><b id="nys">' + p2(l.s) + '</b><span>' + T('секунд', 'сония') + '</span></div></div>') +
      '<p>' + T('Пусть 2027 год принесёт новые знания, смелые проекты и большие победы! Учитесь, создавайте и мечтайте вместе с Zihn AI.', 'Бигзор соли 2027 донишҳои нав, лоиҳаҳои ҷасур ва ғалабаҳои бузург орад! Бо Zihn AI омӯзед, эҷод кунед ва орзу кунед.') + '</p>' +
      '<p style="color:#c8f53b;font-weight:800">— ' + T('Команда Zihn AI', 'Дастаи Zihn AI') + ' 💚</p><button type="button">' + T('Спасибо! ✨', 'Ташаккур! ✨') + '</button></div>';
    document.body.appendChild(ov);
    var iv = setInterval(function () { var k = left(), e = function (id, v) { var n = document.getElementById(id); if (n) n.textContent = v; }; e('nyd', k.d); e('nyh', p2(k.h)); e('nym', p2(k.m)); e('nys', p2(k.s)); }, 1000);
    var close = function () { clearInterval(iv); ov.remove(); };
    ov.querySelector('button').onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
    fireworks(after ? 6 : 3);
  }
  // 1–3 января: салют при первом заходе на каждом устройстве
  function newYearBurst() {
    if (Date.now() < NY || Date.now() > NY + 3 * 864e5) return;
    try { if (localStorage.getItem('zihn-ny-fw')) return; localStorage.setItem('zihn-ny-fw', '1'); } catch (e) {}
    setTimeout(greet, 1200);
  }
  // в полночь 1 января, если страница открыта
  if (NY > now && NY - now < 864e5 * 9) setTimeout(function () { greet(); }, NY - now + 300);

  function start() {
    icons(); garland(); snow(); hats(); card(); newYearBurst();
    // логотипы, которые появляются позже (системы и приложения рисуют страницу скриптом)
    var n = 0, iv = setInterval(function () { hats(); if (++n > 20) clearInterval(iv); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.zihnNY = { greet: greet, fireworks: fireworks };
})();
