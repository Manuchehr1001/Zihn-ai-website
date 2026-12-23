/* Zihn AI — новогоднее оформление (премиум): стеклянные ёлочные шары на нитях с живым покачиванием,
   мягкий снег с глубиной, золотые искры у логотипа, «стеклянная» карточка с отсчётом, баннер 2027 на сайте,
   поздравление и реалистичный салют. Работает до 20 января 2027 включительно и выключается само.
   Подключение: <script src="/assets/ny.js" defer
     data-hat=".logo"                 — где поставить золотые искры (селектор логотипа)
     data-orn="both|right|left|none"  — где повесить шары (по умолчанию both)
     data-card="0"                    — без карточки отсчёта
     data-side="right"                — карточка справа
     data-bottom="14"                 — отступ карточки снизу, px
     data-snow="1"                    — плотность снега (0…1)
     data-banner="#stats">            — вставить баннер 2027 перед этим блоком (только сайт)
*/
(function () {
  var END = Date.parse('2027-01-21T00:00:00+05:00'), NY = Date.parse('2027-01-01T00:00:00+05:00');
  var q = location.search, now = Date.now();
  if (/[?&]ny=0/.test(q)) return;
  if (now >= END && !/[?&]ny=1/.test(q)) return;
  var me = document.currentScript || document.querySelector('script[src*="ny.js"]');
  var ds = (me && me.dataset) || {};
  var cfg = { hat: ds.hat || '.logo', orn: ds.orn || 'right', card: ds.card !== '0', bottom: +ds.bottom || 14, snow: ds.snow ? +ds.snow : 1, right: ds.side === 'right', banner: ds.banner || '', under: ds.under || '', inside: ds.oin || '' };
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MOB = function () { return innerWidth < 720; };

  function lang() {
    try { var s = JSON.parse(localStorage.getItem('zihn-app-v1') || '{}'); if (location.pathname.indexOf('/app') === 0 && s.lang) return s.lang === 'tj' ? 'tj' : 'ru'; } catch (e) {}
    try { var l = localStorage.getItem('zihn-hw-lang') || localStorage.getItem('zihn-lang'); if (l) return l === 'tj' ? 'tj' : 'ru'; } catch (e) {}
    var h = (document.documentElement.lang || '').toLowerCase(); return h === 'tg' || h === 'tj' ? 'tj' : 'ru';
  }
  var T = function (ru, tj) { return lang() === 'tj' ? tj : ru; };
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; };

  /* ---------- палитра шаров: стекло и металл ---------- */
  var SKIN = {
    emerald: ['#b9f5d6', '#1f8a5c', '#0a3b27', '#03160e'],
    gold: ['#fff6d6', '#e7bd5c', '#8f6518', '#3a2706'],
    pearl: ['#ffffff', '#e9e4d8', '#9b927f', '#3d382f'],
    ruby: ['#ffc2cb', '#b3173a', '#4e0617', '#1c0208']
  };
  var uid = 0;
  function bauble(skin, opt) {
    opt = opt || {}; var c = SKIN[skin] || SKIN.gold, i = 'nyb' + (++uid), drop = opt.shape === 'drop';
    var shape = drop ? 'M50 22 C 76 46, 92 70, 92 92 A 42 42 0 0 1 8 92 C 8 70, 24 46, 50 22 Z' : null;
    var body = drop ? '<path d="' + shape + '" fill="url(#' + i + 'g)"/>' : '<circle cx="50" cy="74" r="44" fill="url(#' + i + 'g)"/>';
    var clip = drop ? '<path d="' + shape + '"/>' : '<circle cx="50" cy="74" r="44"/>';
    var cy = drop ? 92 : 74;
    return '<svg viewBox="0 0 100 124" aria-hidden="true" class="ny-svg">' +
      '<defs>' +
      '<radialGradient id="' + i + 'g" cx="36%" cy="' + (drop ? '58%' : '42%') + '" r="70%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".28" stop-color="' + c[1] + '"/><stop offset=".72" stop-color="' + c[2] + '"/><stop offset="1" stop-color="' + c[3] + '"/></radialGradient>' +
      '<linearGradient id="' + i + 'c" x1="0" x2="1"><stop offset="0" stop-color="#6b4a12"/><stop offset=".3" stop-color="#ffe7a3"/><stop offset=".55" stop-color="#c99a3c"/><stop offset="1" stop-color="#5a3c0c"/></linearGradient>' +
      '<radialGradient id="' + i + 'h" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="' + i + 'k">' + clip + '</clipPath>' +
      '</defs>' +
      '<circle cx="50" cy="7" r="4.2" fill="none" stroke="url(#' + i + 'c)" stroke-width="2"/>' +
      '<rect x="40" y="11" width="20" height="13" rx="3" fill="url(#' + i + 'c)"/><rect x="40" y="15" width="20" height="1.4" fill="#3a2706" opacity=".45"/><rect x="40" y="19" width="20" height="1.2" fill="#3a2706" opacity=".35"/>' +
      body +
      '<g clip-path="url(#' + i + 'k)">' +
      '<ellipse cx="50" cy="' + cy + '" rx="48" ry="9" fill="none" stroke="url(#' + i + 'c)" stroke-width="1.6" opacity=".9"/>' +
      '<ellipse cx="50" cy="' + (cy + 7) + '" rx="48" ry="9" fill="none" stroke="#ffe7a3" stroke-width=".7" stroke-dasharray="1.5 3.5" opacity=".75"/>' +
      '<ellipse cx="34" cy="' + (cy - 20) + '" rx="15" ry="9" transform="rotate(-32 34 ' + (cy - 20) + ')" fill="url(#' + i + 'h)" opacity=".75"/>' +
      '<circle cx="28" cy="' + (cy - 24) + '" r="2.6" fill="#fff" opacity=".95"/>' +
      '<path d="M78 ' + (cy + 8) + ' q8 -10 6 -24" stroke="#fff" stroke-opacity=".28" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="50" cy="' + (cy + 40) + '" rx="34" ry="10" fill="#000" opacity=".25"/>' +
      '</g>' +
      (drop ? '' : '<circle cx="50" cy="74" r="43.5" fill="none" stroke="#fff" stroke-opacity=".14"/>') +
      '</svg>';
  }
  var STAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="nyst"><stop offset="0" stop-color="#fffbe8"/><stop offset=".45" stop-color="#ffe08a"/><stop offset="1" stop-color="#c99a3c" stop-opacity="0"/></radialGradient></defs><circle cx="20" cy="20" r="18" fill="url(#nyst)" opacity=".55"/><path d="M20 2 L23 17 L38 20 L23 23 L20 38 L17 23 L2 20 L17 17 Z" fill="#fff3c4"/></svg>';

  /* ---------- стили ---------- */
  var GOLD = 'linear-gradient(100deg,#8a6420 0%,#f3d58a 22%,#fff6d6 34%,#d4a646 50%,#8a6420 68%,#f3d58a 86%,#fff6d6 100%)';
  var GT = 'linear-gradient(100deg,#d9b25a 0%,#f7e2a6 25%,#fffaf0 38%,#e8c26a 55%,#c99a3c 70%,#f7e2a6 88%,#fffaf0 100%)';
  var F = 'ZMont,Montserrat,system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  var css = document.createElement('style');
  css.textContent =
    '#ny-orn{position:absolute;left:0;right:0;top:0;height:0;z-index:9991;pointer-events:none}' +
    '.ny-o{position:absolute;top:0;transform-origin:50% 0;will-change:transform;pointer-events:none}' +
    '.ny-o i{display:block;margin:0 auto;width:1.4px;background:linear-gradient(#c99a3c,#f3d58a 60%,#8a6420)}' +
    '.ny-o .ny-svg{display:block;margin-top:-2px;filter:drop-shadow(0 14px 18px rgba(0,0,0,.45)) drop-shadow(0 0 22px rgba(243,213,138,.12))}' +
    '.ny-o .ny-glint{position:absolute;width:22px;height:22px;pointer-events:none;animation:nyTw 3.6s ease-in-out infinite}' +
    '#ny-snow{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9990}' +
    '.ny-spark{position:absolute;width:.55em;height:.55em;right:-.32em;top:-.3em;pointer-events:none;z-index:3;animation:nyTw 2.8s ease-in-out infinite}' +
    '.ny-spark.b{width:.32em;height:.32em;right:auto;left:-.18em;top:.05em;animation-delay:1.1s}' +
    '.ny-spark svg,.ny-o .ny-glint svg{width:100%;height:100%;display:block}' +
    '@keyframes nyTw{0%,100%{transform:scale(.35) rotate(0);opacity:.2}45%{transform:scale(1) rotate(45deg);opacity:1}60%{transform:scale(.9) rotate(60deg);opacity:.9}}' +
    '#ny-card{position:fixed;left:14px;z-index:9992;display:flex;align-items:center;gap:12px;padding:10px 14px 10px 10px;border-radius:22px;cursor:pointer;color:#fff;max-width:calc(100vw - 28px);' +
    'background:linear-gradient(160deg,rgba(14,34,24,.88),rgba(4,14,9,.92)) padding-box,' + GOLD + ' border-box;border:1px solid transparent;' +
    'backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);box-shadow:0 18px 50px rgba(0,0,0,.55),0 0 40px rgba(212,166,70,.18);' +
    'font:600 12px/1.2 ' + F + ';animation:nyIn .8s cubic-bezier(.2,.9,.3,1.2) both}' +
    '#ny-card .ny-mini{flex:none;width:44px;height:56px;transform-origin:50% 0;animation:nySw 3.2s ease-in-out infinite}' +
    '#ny-card .ny-mini .ny-svg{width:44px;height:56px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5))}' +
    '#ny-card .ny-lb{font:800 10.5px ' + F + ';letter-spacing:2.2px;text-transform:uppercase;background:' + GT + ';background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyGold 6s linear infinite}' +
    '#ny-card .ny-dg{display:flex;align-items:flex-end;gap:5px;margin-top:5px}' +
    '#ny-card .ny-dg div{text-align:center;min-width:28px;overflow:hidden}#ny-card .ny-dg b{display:block;font:800 22px/1 ' + F + ';font-variant-numeric:tabular-nums;color:#fff;text-shadow:0 0 18px rgba(243,213,138,.35)}' +
    '#ny-card .ny-dg b.fl{animation:nyFl .45s cubic-bezier(.2,.9,.3,1)}#ny-card .ny-dg span{display:block;font-size:9px;letter-spacing:1.2px;text-transform:uppercase;color:#c9b27a;margin-top:3px}' +
    '#ny-card .ny-dg em{font:800 18px/1 ' + F + ';color:#c99a3c;font-style:normal;padding-bottom:14px}' +
    '#ny-card .ny-hb{font:800 17px/1.15 ' + F + ';margin-top:4px}' +
    '#ny-card .ny-x{align-self:flex-start;margin:-2px -4px 0 4px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#c9b27a;font-size:12px;background:rgba(255,255,255,.06)}' +
    '#ny-dot{position:fixed;left:14px;z-index:9992;width:48px;height:62px;cursor:pointer;border:0;background:none;padding:0;transform-origin:50% 0;animation:nySw 3s ease-in-out infinite}' +
    '#ny-dot .ny-svg{width:48px;height:62px;filter:drop-shadow(0 10px 16px rgba(0,0,0,.5)) drop-shadow(0 0 16px rgba(243,213,138,.35))}' +
    '@keyframes nySw{0%,100%{transform:rotate(-5deg)}50%{transform:rotate(5deg)}}@keyframes nyIn{from{opacity:0;transform:translateY(24px) scale(.94)}}' +
    '@keyframes nyFl{from{transform:translateY(-60%);opacity:0}}@keyframes nyGold{to{background-position:-200% 0}}' +
    '#ny-ov{position:fixed;inset:0;z-index:9995;display:grid;place-items:center;padding:20px;background:radial-gradient(1000px 700px at 50% 30%,rgba(30,60,40,.55),rgba(1,6,4,.92));backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:nyFade .4s both}' +
    '#ny-ov .ny-c{position:relative;max-width:540px;width:100%;text-align:center;color:#fff;font:500 15px/1.55 ' + F + '}' +
    '#ny-ov .ny-y{font:900 clamp(96px,26vw,176px)/.9 ' + F + ';letter-spacing:-.05em;background:' + GT + ';background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyGold 5s linear infinite,nyRise .9s cubic-bezier(.2,.9,.3,1) both;filter:drop-shadow(0 10px 40px rgba(212,166,70,.35))}' +
    '#ny-ov h2{margin:8px 0 6px;font:800 clamp(24px,5vw,32px)/1.15 ' + F + ';animation:nyRise .9s .15s both}' +
    '#ny-ov p{margin:8px auto;color:#cfe6d8;max-width:440px;animation:nyRise .9s .25s both}' +
    '#ny-ov .ny-cd{display:flex;gap:10px;justify-content:center;margin:16px 0 6px;animation:nyRise .9s .2s both}' +
    '#ny-ov .ny-cd div{min-width:68px;padding:12px 6px;border-radius:18px;background:linear-gradient(#0b1f15,#0b1f15) padding-box,' + GOLD + ' border-box;border:1px solid transparent}' +
    '#ny-ov .ny-cd b{display:block;font:800 30px ' + F + ';font-variant-numeric:tabular-nums}#ny-ov .ny-cd span{font-size:10px;letter-spacing:1.6px;text-transform:uppercase;color:#c9b27a}' +
    '#ny-ov button.ny-ok{margin-top:18px;padding:15px 30px;border-radius:18px;border:0;cursor:pointer;color:#1b1203;font:800 16px ' + F + ';background:' + GOLD + ';background-size:200% 100%;animation:nyGold 6s linear infinite;box-shadow:0 14px 40px rgba(212,166,70,.35)}' +
    '#ny-ov .ny-hang{position:absolute;top:-40px;pointer-events:none}' +
    '@keyframes nyRise{from{opacity:0;transform:translateY(26px)}}@keyframes nyFade{from{opacity:0}}' +
    '#ny-fw{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9996}' +
    '.ny-banw{padding:clamp(24px,4vw,48px) 0}' +
    '.ny-ban{position:relative;overflow:hidden;margin:0 auto;max-width:1180px;width:calc(100% - 32px);min-height:340px;border-radius:32px;padding:clamp(28px,5vw,56px);color:#fff;isolation:isolate;' +
    'background:radial-gradient(800px 400px at 80% 0%,rgba(212,166,70,.2),transparent 60%),radial-gradient(600px 400px at 0% 100%,rgba(31,138,92,.3),transparent 60%),linear-gradient(160deg,#0b2a1c,#040f0a) padding-box,' + GOLD + ' border-box;border:1px solid transparent;box-shadow:0 30px 80px rgba(0,0,0,.5)}' +
    '.ny-ban .ny-bk{position:absolute;inset:0;z-index:-1;pointer-events:none;width:100%;height:100%}' +
    '.ny-ban .ny-bt{max-width:560px;position:relative;z-index:2}' +
    '.ny-ban .ny-k{font:800 12px ' + F + ';letter-spacing:3px;text-transform:uppercase;color:#e7c879}' +
    '.ny-ban .ny-n{font:900 clamp(84px,15vw,168px)/.86 ' + F + ';letter-spacing:-.05em;margin:12px 0 8px;background:' + GT + ';background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyGold 7s linear infinite;filter:drop-shadow(0 12px 40px rgba(212,166,70,.3))}' +
    '.ny-ban h3{margin:0 0 10px;font:800 clamp(22px,3vw,32px)/1.15 ' + F + '}.ny-ban p{margin:0 0 22px;color:#bcd8c8;font-size:16px;line-height:1.6}' +
    '.ny-ban a{display:inline-flex;align-items:center;gap:8px;padding:15px 24px;border-radius:16px;color:#1b1203;font:800 15px ' + F + ';text-decoration:none;background:' + GOLD + ';background-size:200% 100%;animation:nyGold 6s linear infinite;box-shadow:0 12px 34px rgba(212,166,70,.3)}' +
    '.ny-ban .ny-o{z-index:1}.ny-ban .ny-o.m{display:none}' +
    '@media(max-width:760px){.ny-ban .ny-o.h{display:none}.ny-ban .ny-o.m{display:block}.ny-ban .ny-bt{max-width:none;padding-right:60px}.ny-ban{min-height:0}}' +
    '@media (prefers-reduced-motion:reduce){#ny-card,#ny-card *,#ny-dot,.ny-spark,.ny-o .ny-glint,#ny-ov *,.ny-ban *{animation:none!important}}' +
    '@media print{#ny-snow,#ny-orn,#ny-card,#ny-dot,.ny-spark,.ny-banw{display:none!important}}';
  document.head.appendChild(css);

  /* ---------- новогодняя иконка вкладки ---------- */
  function icons() {
    var set = function (sel, href) { document.querySelectorAll(sel).forEach(function (l) { l.href = href; }); };
    set('link[rel="icon"]', '/assets/ny/icon-64.png'); set('link[rel="shortcut icon"]', '/assets/ny/icon-64.png'); set('link[rel="apple-touch-icon"]', '/assets/ny/icon-180.png');
    if (!document.querySelector('link[rel="icon"]')) { var l = document.createElement('link'); l.rel = 'icon'; l.href = '/assets/ny/icon-64.png'; document.head.appendChild(l); }
  }

  /* ---------- снег с глубиной: мелкий дальний, средний и крупный размытый на переднем плане ---------- */
  function sprite(r, soft) {
    var c = document.createElement('canvas'), s = Math.ceil(r * 2 + 2); c.width = c.height = s;
    var x = c.getContext('2d'), g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, r);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(soft ? .25 : .55, 'rgba(255,255,255,' + (soft ? .5 : .9) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(s / 2, s / 2, r, 0, 6.283); x.fill(); return c;
  }
  function snow() {
    if (RM || cfg.snow <= 0) return;
    var c = document.createElement('canvas'); c.id = 'ny-snow'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
    var x = c.getContext('2d'), dpr = Math.min(1.5, devicePixelRatio || 1), W, H, Fl = [], run = true, wind = 0, t = 0;
    var SP = [sprite(2 * dpr, false), sprite(3.4 * dpr, false), sprite(9 * dpr, true)];
    function flake(any) {
      var z = Math.random(), l = z < .62 ? 0 : z < .94 ? 1 : 2;
      return { x: Math.random() * W, y: any ? Math.random() * H : -20 * dpr, l: l,
        s: [.32, .7, 1.45][l] * dpr * (.7 + Math.random() * .6), a: [.5, .78, .3][l] * (.6 + Math.random() * .4),
        sc: [.6 + Math.random() * .6, .6 + Math.random() * .7, .7 + Math.random() * .8][l], w: Math.random() * 6.28, ws: .004 + Math.random() * .012 };
    }
    function size() {
      W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr;
      var n = Math.round(Math.min(MOB() ? 70 : 150, innerWidth * innerHeight / 9000) * cfg.snow);
      while (Fl.length < n) Fl.push(flake(true)); Fl.length = n;
    }
    addEventListener('resize', size); size();
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(tick); });
    function tick() {
      if (!run) return;
      if (Date.now() >= END && !/ny=1/.test(q)) { x.clearRect(0, 0, W, H); return; }
      t += .004; wind = Math.sin(t) * .5 + Math.sin(t * 2.7) * .25;
      x.clearRect(0, 0, W, H);
      for (var i = 0; i < Fl.length; i++) {
        var f = Fl[i]; f.w += f.ws; f.y += f.s; f.x += (Math.sin(f.w) * .45 + wind * (f.l + 1) * .35) * dpr;
        if (f.y > H + 20 * dpr) { Fl[i] = flake(false); continue; } if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
        var sp = SP[f.l], w = sp.width * f.sc; x.globalAlpha = f.a; x.drawImage(sp, f.x - w / 2, f.y - w / 2, w, w);
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- стеклянные шары на нитях: маятник, от прокрутки и курсора качаются сильнее ---------- */
  var PEND = [];
  function physics() {
    if (RM || physics.on) return; physics.on = true;
    var lastY = scrollY, run = true;
    addEventListener('scroll', function () { var d = scrollY - lastY; lastY = scrollY; var imp = Math.max(-.6, Math.min(.6, d * .006)); PEND.forEach(function (p) { p.v += imp * p.k; }); }, { passive: true });
    addEventListener('pointermove', function (e) {
      for (var i = 0; i < PEND.length; i++) { var p = PEND[i]; if (!p.el.isConnected) continue; var b = p.el.querySelector('.ny-svg'); if (!b) continue; var r = b.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .6); if (dx * dx + dy * dy < r.width * r.width * .5) p.v += Math.max(-.4, Math.min(.4, (e.movementX || 0) * .012)); }
    }, { passive: true });
    document.addEventListener('visibilitychange', function () { run = !document.hidden; if (run) requestAnimationFrame(f); });
    var t0 = performance.now(), lt = t0;
    function f(t) {
      if (!run) return;
      var dt = Math.min(.05, (t - lt) / 1000), tt = (t - t0) / 1000; lt = t;
      for (var i = 0; i < PEND.length; i++) {
        var p = PEND[i]; if (!p.el.isConnected) continue;
        var acc = -p.g * Math.sin(p.a) - 1.5 * p.v + Math.sin(tt * p.wf + p.ph) * p.wa;
        p.v += acc * dt; p.a += p.v * dt; if (p.a > .32) { p.a = .32; p.v *= -.3; } else if (p.a < -.32) { p.a = -.32; p.v *= -.3; }
        p.el.style.transform = 'rotate(' + (p.a * 57.3).toFixed(2) + 'deg)';
      }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }
  function hang(parent, o) {
    var d = document.createElement('div'); d.className = 'ny-o ' + (o.cls || '');
    d.style[o.side || 'left'] = typeof o.x === 'number' ? o.x + 'px' : o.x;
    d.style.width = o.s + 'px';
    d.innerHTML = '<i style="height:' + o.h + 'px"></i>' + bauble(o.skin, { shape: o.shape }).replace('class="ny-svg"', 'class="ny-svg" style="width:' + o.s + 'px;height:' + Math.round(o.s * 1.24) + 'px"') +
      (o.glint ? '<span class="ny-glint" style="left:' + Math.round(o.s * .14) + 'px;top:' + Math.round(o.h + o.s * .5) + 'px;animation-delay:' + (Math.random() * 3).toFixed(2) + 's">' + STAR + '</span>' : '');
    parent.appendChild(d);
    var len = (o.h + o.s * .8) / 100;
    PEND.push({ el: d, a: (Math.random() - .5) * .08, v: 0, g: 9.8 / Math.max(.5, len), k: .8 + Math.random() * .6, wf: .5 + Math.random() * .6, wa: .3 + Math.random() * .2, ph: Math.random() * 6 });
    return d;
  }
  function ornaments() {
    if (cfg.orn === 'none' || document.getElementById('ny-orn')) return;
    var host = cfg.inside ? document.querySelector(cfg.inside) : document.body; if (!host) return;
    if (host !== document.body && getComputedStyle(host).position === 'static') host.style.position = 'relative';
    var box = document.createElement('div'); box.id = 'ny-orn'; box.setAttribute('aria-hidden', 'true'); host.appendChild(box);
    var hd = cfg.under && document.querySelector(cfg.under);
    if (hd) { var hz = +getComputedStyle(hd).zIndex || 10; box.style.zIndex = Math.max(1, hz - 1); var put = function () { var fx = getComputedStyle(hd).position === 'fixed'; box.style.top = Math.round((fx ? hd.getBoundingClientRect().top + hd.offsetHeight : hd.offsetTop + hd.offsetHeight) - 4) + 'px'; }; put(); addEventListener('resize', put); setTimeout(put, 800); }
    var m = MOB(), L, R;
    if (!m) {
      L = [{ x: 14, h: 64, s: 76, skin: 'emerald', glint: 1 }, { x: 96, h: 148, s: 54, skin: 'gold', shape: 'drop' }, { x: 152, h: 34, s: 42, skin: 'pearl' }];
      R = [{ x: 22, h: 96, s: 88, skin: 'gold', glint: 1 }, { x: 122, h: 34, s: 54, skin: 'ruby' }, { x: 182, h: 150, s: 46, skin: 'emerald', shape: 'drop' }, { x: 238, h: 20, s: 38, skin: 'pearl' }];
    } else { R = [{ x: 6, h: 40, s: 46, skin: 'gold', glint: 1 }, { x: 58, h: 12, s: 30, skin: 'emerald' }]; L = []; }
    var add = function (arr, side) { arr.forEach(function (o) { o.side = side; hang(box, o); }); };
    if (cfg.orn !== 'right') add(L, 'left');
    if (cfg.orn !== 'left') add(R, 'right');
    physics();
  }

  /* ---------- золотые искры у логотипа ---------- */
  function sparks() {
    document.querySelectorAll(cfg.hat).forEach(function (el) {
      if (el.querySelector('.ny-spark')) return;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.insertAdjacentHTML('beforeend', '<span class="ny-spark" aria-hidden="true">' + STAR + '</span><span class="ny-spark b" aria-hidden="true">' + STAR + '</span>');
    });
  }

  /* ---------- салют: ракеты со следом, кольца и золотые вспышки ---------- */
  function fireworks(sec) {
    if (RM) return;
    var c = document.getElementById('ny-fw') || document.body.appendChild(Object.assign(document.createElement('canvas'), { id: 'ny-fw' }));
    var x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr, P = [], Rk = [], t0 = performance.now(), last = 0;
    var PAL = [['#fff6d6', '#f3d58a', '#d4a646'], ['#ffffff', '#e9e4d8', '#c9b27a'], ['#d9ffe9', '#5ef0b4', '#1f8a5c'], ['#fff0f3', '#ff8aa0', '#b3173a'], ['#fff6d6', '#f3d58a', '#ffffff']];
    function rocket() { Rk.push({ x: W * (.15 + Math.random() * .7), y: H + 10, vx: (Math.random() - .5) * 1.5 * dpr, vy: -(10 + Math.random() * 4) * dpr, ty: H * (.14 + Math.random() * .3), pal: PAL[Math.floor(Math.random() * PAL.length)] }); }
    function burst(r) {
      var n = 110 + Math.floor(Math.random() * 60), ring = Math.random() < .35;
      for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, v = (ring ? 6 : 1 + Math.random() * 6.5) * dpr;
        P.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, d: .008 + Math.random() * .01, c: r.pal[Math.floor(Math.random() * 3)], s: (1 + Math.random() * 1.6) * dpr, fl: Math.random() < .3 }); }
      for (var j = 0; j < 14; j++) P.push({ x: r.x, y: r.y, vx: (Math.random() - .5) * 2 * dpr, vy: (Math.random() - .5) * 2 * dpr, l: 1, d: .02, c: '#ffffff', s: 4 * dpr, fl: false });
    }
    (function f(t) {
      if (t - t0 < sec * 1000 && t - last > 380 + Math.random() * 300) { rocket(); if (Math.random() < .35) rocket(); last = t; }
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'lighter';
      for (var k = Rk.length - 1; k >= 0; k--) { var r = Rk[k]; r.x += r.vx; r.y += r.vy; r.vy *= .985;
        x.globalAlpha = .9; x.fillStyle = '#ffe7a3'; x.beginPath(); x.arc(r.x, r.y, 2.2 * dpr, 0, 6.283); x.fill();
        if (r.y <= r.ty || r.vy > -2 * dpr) { burst(r); Rk.splice(k, 1); } }
      for (var i = P.length - 1; i >= 0; i--) { var p = P[i]; p.vx *= .968; p.vy = p.vy * .968 + .07 * dpr; p.x += p.vx; p.y += p.vy; p.l -= p.d;
        if (p.l <= 0) { P.splice(i, 1); continue; }
        x.globalAlpha = p.fl ? p.l * (Math.random() < .5 ? 1 : .25) : p.l; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.s * (.6 + p.l * .4), 0, 6.283); x.fill(); }
      if (P.length || Rk.length || t - t0 < sec * 1000) requestAnimationFrame(f); else { x.clearRect(0, 0, W, H); c.remove(); }
    })(t0);
  }

  /* ---------- отсчёт и карточка ---------- */
  function left() { var s = Math.max(0, Math.floor((NY - Date.now()) / 1000)); return { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 }; }
  function units() { return [T('дней', 'рӯз'), T('час', 'соат'), T('мин', 'дақ'), T('сек', 'сон')]; }
  var HKEY = 'zihn-ny-min';
  function pos(el) { el.style.bottom = 'calc(env(safe-area-inset-bottom,0px) + ' + cfg.bottom + 'px)'; if (cfg.right) { el.style.left = 'auto'; el.style.right = '14px'; } }
  function dot() {
    if (document.getElementById('ny-dot')) return;
    var d = document.createElement('button'); d.id = 'ny-dot'; d.type = 'button'; d.setAttribute('aria-label', T('Новый год', 'Соли нав')); pos(d);
    d.innerHTML = bauble('gold', {}); document.body.appendChild(d);
    d.onclick = function () { d.remove(); try { localStorage.removeItem(HKEY); } catch (e) {} card(true); };
  }
  function card(force) {
    if (!cfg.card) return;
    var min = false; try { min = localStorage.getItem(HKEY) === new Date().toISOString().slice(0, 10); } catch (e) {}
    if (min && !force) return dot();
    var b = document.createElement('div'); b.id = 'ny-card'; b.setAttribute('role', 'button'); b.tabIndex = 0; pos(b);
    var prev = [];
    function draw() {
      var inner;
      if (Date.now() >= NY) inner = '<div><div class="ny-lb">' + T('Zihn AI поздравляет', 'Zihn AI табрик мегӯяд') + '</div><div class="ny-hb">' + T('С Новым 2027 годом!', 'Соли нави 2027 муборак!') + '</div></div>';
      else {
        var l = left(), v = [String(l.d), p2(l.h), p2(l.m), p2(l.s)], u = units();
        inner = '<div><div class="ny-lb">' + T('До Нового 2027 года', 'То Соли нави 2027') + '</div><div class="ny-dg">' +
          v.map(function (n, i) { return (i ? '<em>:</em>' : '') + '<div><b class="' + (prev.length && prev[i] !== n ? 'fl' : '') + '">' + n + '</b><span>' + u[i] + '</span></div>'; }).join('') + '</div></div>';
        prev = v;
      }
      var body = b.querySelector('.ny-body');
      if (!body) { b.innerHTML = '<div class="ny-mini">' + bauble('gold', {}) + '</div><div class="ny-body"></div><span class="ny-x" title="×" role="button" aria-label="×">✕</span>'; body = b.querySelector('.ny-body'); }
      body.innerHTML = inner;
    }
    draw(); var iv = setInterval(draw, 1000); document.body.appendChild(b);
    b.onclick = function (e) {
      if (e.target.closest('.ny-x')) { clearInterval(iv); b.remove(); try { localStorage.setItem(HKEY, new Date().toISOString().slice(0, 10)); } catch (er) {} dot(); return; }
      greet();
    };
  }
  function greet() {
    if (document.getElementById('ny-ov')) return;
    var ov = document.createElement('div'); ov.id = 'ny-ov';
    var after = Date.now() >= NY, l = left(), u = units();
    var hb = function (skin, shape, w, st) { return bauble(skin, { shape: shape }).replace('class="ny-svg"', 'class="ny-svg" style="width:' + w + 'px;height:' + Math.round(w * 1.24) + 'px;transform-origin:50% 0;' + st + '"'); };
    ov.innerHTML = '<div class="ny-c">' +
      '<div class="ny-hang" style="left:0">' + hb('emerald', '', 66, 'animation:nySw 3.4s ease-in-out infinite') + '</div>' +
      '<div class="ny-hang" style="right:6px;top:-58px">' + hb('ruby', 'drop', 46, 'animation:nySw 2.8s ease-in-out infinite reverse') + '</div>' +
      '<div class="ny-y">2027</div><h2>' + (after ? T('С Новым годом!', 'Соли нав муборак!') : T('Новый год уже близко', 'Соли нав наздик аст')) + '</h2>' +
      (after ? '' : '<div class="ny-cd">' + [l.d, p2(l.h), p2(l.m), p2(l.s)].map(function (n, i) { return '<div><b id="nyc' + i + '">' + n + '</b><span>' + u[i] + '</span></div>'; }).join('') + '</div>') +
      '<p>' + T('Пусть 2027 станет годом новых навыков, смелых проектов и больших побед. Учитесь, создавайте и меняйте свой город вместе с нами.', 'Бигзор соли 2027 соли малакаҳои нав, лоиҳаҳои ҷасур ва ғалабаҳои бузург бошад. Бо мо омӯзед, созед ва шаҳри худро тағйир диҳед.') + '</p>' +
      '<p style="color:#e7c879;font-weight:700;letter-spacing:.5px">— ' + T('Команда Zihn AI', 'Дастаи Zihn AI') + '</p>' +
      '<button type="button" class="ny-ok">' + T('Спасибо ✨', 'Ташаккур ✨') + '</button></div>';
    document.body.appendChild(ov);
    var iv = setInterval(function () { var k = left(); [k.d, p2(k.h), p2(k.m), p2(k.s)].forEach(function (n, i) { var e = document.getElementById('nyc' + i); if (e) e.textContent = n; }); }, 1000);
    var close = function () { clearInterval(iv); ov.remove(); };
    ov.querySelector('.ny-ok').onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
    fireworks(after ? 7 : 3.5);
  }
  function newYearBurst() {
    if (Date.now() < NY || Date.now() > NY + 3 * 864e5) return;
    try { if (localStorage.getItem('zihn-ny-fw')) return; localStorage.setItem('zihn-ny-fw', '1'); } catch (e) {}
    setTimeout(greet, 1200);
  }
  if (NY > now && NY - now < 864e5 * 9) setTimeout(function () { greet(); }, NY - now + 300);

  /* ---------- баннер 2027 на сайте ---------- */
  function banner() {
    if (!cfg.banner || document.querySelector('.ny-banw')) return;
    var at = document.querySelector(cfg.banner); if (!at) return;
    var w = document.createElement('section'); w.className = 'ny-banw'; w.setAttribute('aria-label', '2027');
    var after = Date.now() >= NY;
    w.innerHTML = '<div class="ny-ban"><canvas class="ny-bk"></canvas><div class="ny-bt">' +
      '<div class="ny-k">✦ ' + (after ? T('С Новым годом', 'Соли нав муборак') : T('Встречаем Новый год', 'Соли навро истиқбол мекунем')) + ' ✦</div>' +
      '<div class="ny-n">2027</div><h3>' + T('Новый год — новые навыки', 'Соли нав — малакаҳои нав') + '</h3>' +
      '<p>' + T('Начните 2027 с профессии будущего: искусственный интеллект, сайты и программирование — в Zihn AI.', 'Соли 2027-ро бо касби оянда оғоз кунед: зеҳни сунъӣ, сайтҳо ва барномасозӣ — дар Zihn AI.') + '</p>' +
      '<a href="#courses">' + T('Выбрать курс', 'Курсро интихоб кунед') + ' →</a></div></div>';
    at.parentNode.insertBefore(w, at);
    var ban = w.querySelector('.ny-ban');
    [{ x: '5%', h: 26, s: 128, skin: 'gold', glint: 1, cls: 'h' }, { x: '21%', h: 116, s: 92, skin: 'emerald', shape: 'drop', cls: 'h' }, { x: '34%', h: 14, s: 70, skin: 'ruby', cls: 'h' }, { x: '5%', h: 6, s: 62, skin: 'gold', glint: 1, cls: 'm' }]
      .forEach(function (o) { o.side = 'right'; hang(ban, o); });
    physics();
    if (RM) return;
    var c = ban.querySelector('.ny-bk'), x = c.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), B = [], vis = false;
    function size() { c.width = ban.clientWidth * dpr; c.height = ban.clientHeight * dpr; B = [];
      for (var i = 0; i < 34; i++) B.push({ x: Math.random() * c.width, y: Math.random() * c.height, r: (6 + Math.random() * 26) * dpr, a: Math.random() * 6.28, s: .004 + Math.random() * .01, v: (Math.random() - .5) * .15 * dpr }); }
    size(); addEventListener('resize', size);
    new IntersectionObserver(function (es) { var was = vis; vis = es[0].isIntersecting; if (vis && !was) requestAnimationFrame(f); }).observe(ban);
    function f() {
      if (!vis) return; x.clearRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'lighter';
      B.forEach(function (b) { b.a += b.s; b.y -= b.v + .08 * dpr; if (b.y < -b.r) b.y = c.height + b.r;
        var al = .05 + (Math.sin(b.a) + 1) * .06, g = x.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, 'rgba(243,213,138,' + al + ')'); g.addColorStop(1, 'rgba(243,213,138,0)'); x.fillStyle = g; x.beginPath(); x.arc(b.x, b.y, b.r, 0, 6.283); x.fill(); });
      requestAnimationFrame(f);
    }
  }

  function start() {
    icons(); ornaments(); snow(); sparks(); card(); banner(); newYearBurst();
    setInterval(function () { if (document.hidden) return; sparks(); banner(); if (!document.getElementById('ny-orn')) { PEND = PEND.filter(function (p) { return p.el.isConnected; }); ornaments(); } }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.zihnNY = { greet: greet, fireworks: fireworks };
})();
