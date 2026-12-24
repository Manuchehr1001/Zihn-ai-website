/* Zihn AI: главная новость года — «2027 — Год искусственного интеллекта» (Соли зеҳни сунъӣ).
   Показывается красивой заставкой раз в день до конца 2027 года; кнопка «🧠 2027» над меню открывает её снова. */
(function () {
  var END = Date.parse('2028-01-01T00:00:00+05:00'), START = Date.parse('2027-01-01T00:00:00+05:00');
  if (Date.now() >= END) return;
  function tj() { try { return (JSON.parse(localStorage.getItem('zihn-app-v1') || '{}') || {}).lang === 'tj'; } catch (e) { return false; } }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var css = '' +
    '#a27o{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:18px;background:radial-gradient(120% 80% at 80% 0%,rgba(200,245,59,.16),transparent 55%),rgba(2,10,6,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);opacity:0;transition:opacity .45s;font-family:Onest,Inter,system-ui,sans-serif;color:#eaf7ef}' +
    '#a27o.on{opacity:1}#a27o canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}' +
    '#a27o .bx{position:relative;width:min(440px,100%);max-height:100%;overflow:auto;border-radius:26px;padding:16px 16px 18px;background:linear-gradient(180deg,rgba(8,36,25,.92),rgba(3,16,10,.96));border:1px solid rgba(200,245,59,.35);box-shadow:0 40px 90px -30px #000,0 0 80px -20px rgba(200,245,59,.45);transform:translateY(24px) scale(.96);transition:transform .6s cubic-bezier(.2,.9,.2,1.1)}' +
    '#a27o.on .bx{transform:none}' +
    '#a27o .x{position:absolute;top:10px;right:10px;z-index:2;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.15);background:rgba(4,19,13,.75);color:#eaf7ef;font-size:20px;line-height:1;cursor:pointer}' +
    '#a27o .ph{position:relative;border-radius:18px;overflow:hidden}#a27o .ph img{display:block;width:100%;height:auto}' +
    '#a27o .ph i{position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.25) 48%,transparent 60%);transform:translateX(-120%);animation:a27s 4s ease-in-out infinite .8s}' +
    '@keyframes a27s{0%,50%{transform:translateX(-120%)}80%,100%{transform:translateX(120%)}}' +
    '#a27o .k{display:inline-flex;align-items:center;gap:8px;margin-top:14px;padding:6px 12px;border-radius:99px;border:1px solid rgba(255,209,102,.45);color:#ffd98a;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}' +
    '#a27o .k b{width:18px;height:12px;border-radius:2px;background:linear-gradient(#cc0000 0 30%,#fff 30% 70%,#006600 70%)}' +
    '#a27o h2{margin:10px 0 0;font:900 30px/1.05 Unbounded,Onest,sans-serif;letter-spacing:-.03em}' +
    '#a27o h2 span{display:block;font-size:54px;background:linear-gradient(180deg,#fff,#c8f53b 60%,#4fbf7a);-webkit-background-clip:text;background-clip:text;color:transparent}' +
    '#a27o h2 em{font-style:normal;color:#c8f53b;text-shadow:0 0 24px rgba(200,245,59,.5)}' +
    '#a27o p{margin:10px 0 0;color:#a9cbb9;font-size:14px;line-height:1.55}' +
    '#a27o .pr{margin-top:14px;padding:12px;border-radius:14px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03)}' +
    '#a27o .pr .t{display:flex;justify-content:space-between;font-size:13px;font-weight:700}#a27o .pr .t span{color:#c8f53b}' +
    '#a27o .tr{height:8px;border-radius:9px;background:rgba(255,255,255,.08);margin-top:9px;overflow:hidden}#a27o .tr i{display:block;height:100%;width:0;border-radius:9px;background:linear-gradient(90deg,#5ef0b4,#c8f53b);box-shadow:0 0 14px rgba(200,245,59,.6);transition:width 1.4s .5s cubic-bezier(.2,.8,.2,1)}' +
    '#a27o .bt{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}#a27o .bt a,#a27o .bt button{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:14px;font:800 14.5px Onest,sans-serif;text-decoration:none;cursor:pointer}' +
    '#a27o .bt a{background:#c8f53b;color:#06170f;border:0}#a27o .bt button{background:none;color:#eaf7ef;border:1px solid rgba(255,255,255,.18)}' +
    '#a27p{position:fixed;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 206px);z-index:2147482000;display:flex;align-items:center;gap:6px;padding:9px 13px 9px 10px;border-radius:99px;border:1px solid rgba(200,245,59,.5);background:rgba(4,19,13,.88);color:#c8f53b;font:800 13px Onest,sans-serif;box-shadow:0 10px 30px -8px #000,0 0 22px -6px rgba(200,245,59,.6);cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:a27g 2.8s infinite}' +
    '@keyframes a27g{50%{box-shadow:0 10px 30px -8px #000,0 0 30px 0 rgba(200,245,59,.75)}}' +
    '@media (prefers-reduced-motion:reduce){#a27o .ph i,#a27p{animation:none}}';
  function net(cv) {
    var cx = cv.getContext('2d'), W, H, N = [], raf, d = Math.min(2, window.devicePixelRatio || 1);
    function size() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); N = []; for (var i = 0; i < Math.min(60, W * H / 14000); i++) N.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3 }); }
    function st() { raf = requestAnimationFrame(st); cx.clearRect(0, 0, W, H); for (var i = 0; i < N.length; i++) { var p = N[i]; p.x += p.vx; p.y += p.vy; if (p.x < 0 || p.x > W) p.vx *= -1; if (p.y < 0 || p.y > H) p.vy *= -1; }
      for (i = 0; i < N.length; i++) for (var j = i + 1; j < N.length; j++) { var a = N[i], b = N[j], q = Math.hypot(a.x - b.x, a.y - b.y); if (q < 140) { cx.strokeStyle = 'rgba(94,240,180,' + (1 - q / 140) * .25 + ')'; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke(); } }
      for (i = 0; i < N.length; i++) { cx.fillStyle = i % 6 ? 'rgba(94,240,180,.6)' : 'rgba(200,245,59,.9)'; cx.beginPath(); cx.arc(N[i].x, N[i].y, i % 6 ? 1.5 : 2.6, 0, 7); cx.fill(); } }
    size(); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) st();
    return function () { cancelAnimationFrame(raf); };
  }
  function open() {
    if (document.getElementById('a27o')) return;
    var T = tj(), now = Date.now(), day = 864e5, before = now < START, dn = before ? Math.ceil((START - now) / day) : Math.floor((now - START) / day) + 1;
    var pct = before ? 2 : Math.min(100, (now - START) / (END - START) * 100);
    var o = document.createElement('div'); o.id = 'a27o'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<canvas aria-hidden="true"></canvas><div class="bx"><button class="x" aria-label="' + (T ? 'Пӯшидан' : 'Закрыть') + '">×</button>' +
      '<div class="ph"><img src="/assets/ai2027/poster-720.webp" alt="2027 — Соли зеҳни сунъӣ"><i></i></div>' +
      '<span class="k"><b></b>' + (T ? 'Хабари асосии сол' : 'Главная новость года') + '</span>' +
      '<h2><span>2027</span>' + (T ? 'Соли <em>зеҳни сунъӣ</em>' : 'Год <em>искусственного интеллекта</em>') + '</h2>' +
      '<p>' + (T ? 'Президенти Ҷумҳурии Тоҷикистон муҳтарам Эмомалӣ Раҳмон дар Паём ба Маҷлиси Олӣ (24.12.2026) пешниҳод намуданд, ки соли 2027 «Соли зеҳни сунъӣ» эълон карда шавад. Бо Zihn AI ИИ-ро омӯзед!' : 'Президент Республики Таджикистан Эмомали Рахмон в Послании Маджлиси Оли (24.12.2026) предложил объявить 2027 год «Годом искусственного интеллекта». Осваивайте ИИ вместе с Zihn AI!') + '</p>' +
      '<div class="pr"><div class="t">' + (before ? (T ? 'То оғози Соли ИИ' : 'До начала Года ИИ') + '<span>' + dn + (T ? ' рӯз' : ' дн.') + '</span>' : (T ? 'Соли ИИ идома дорад' : 'Идёт Год ИИ') + '<span>' + (T ? 'рӯзи ' : 'день ') + dn + '/365</span>') + '</div><div class="tr"><i></i></div></div>' +
      '<div class="bt"><a href="/#ai2027">' + (T ? 'Муфассал' : 'Подробнее') + '</a><button type="button" class="cl">' + (T ? 'Фаҳмо' : 'Понятно') + '</button></div></div>';
    var st = document.createElement('style'); st.textContent = css; if (!document.getElementById('a27css')) { st.id = 'a27css'; document.head.appendChild(st); }
    document.body.appendChild(o);
    var stop = net(o.querySelector('canvas'));
    requestAnimationFrame(function () { o.classList.add('on'); o.querySelector('.tr i').style.width = pct.toFixed(1) + '%'; });
    function close() { o.classList.remove('on'); stop(); setTimeout(function () { o.remove(); }, 450); }
    o.querySelector('.x').onclick = close; o.querySelector('.cl').onclick = close;
    o.addEventListener('click', function (e) { if (e.target === o) close(); });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    set('zihn-ai27', new Date().toDateString());
  }
  function pill() {
    if (document.getElementById('a27p')) return;
    var s = document.getElementById('a27css'); if (!s) { s = document.createElement('style'); s.id = 'a27css'; s.textContent = css; document.head.appendChild(s); }
    var b = document.createElement('button'); b.id = 'a27p'; b.type = 'button'; b.innerHTML = '🧠 2027'; b.setAttribute('aria-label', tj() ? 'Соли зеҳни сунъӣ' : 'Год искусственного интеллекта');
    b.onclick = open; document.body.appendChild(b);
  }
  window.zihnAI27 = open;
  function boot() {
    pill();
    if (get('zihn-ai27') !== new Date().toDateString()) setTimeout(open, 1800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
