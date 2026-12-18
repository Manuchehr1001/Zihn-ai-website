/* Zihn AI: установка веб-версии как приложения (Android/компьютер — кнопка, iPhone/iPad — подсказка). */
(function () {
  if ('serviceWorker' in navigator) {
    addEventListener('load', function () { navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).catch(function () {}); });
  }
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) return;
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var tj = (localStorage.getItem('zihn-app-v1') || '').indexOf('"lang":"tj"') >= 0;
  var T = tj ? {
    t: 'Zihn AI ба экрани асосӣ', b: 'Насб кардан', ios: 'Дар Safari тугмаи <b>«Мубодила»</b> <span class="zi-sh"></span>-ро пахш кунед ва <b>«Ба экрани хонагӣ»</b>-ро интихоб кунед.', x: 'Пӯшидан'
  } : {
    t: 'Zihn AI на главный экран', b: 'Установить', ios: 'В Safari нажмите <b>«Поделиться»</b> <span class="zi-sh"></span> и выберите <b>«На экран «Домой»»</b>.', x: 'Закрыть'
  };
  var force = /[?&]install=1/.test(location.search);
  var hidden = !force && Number(localStorage.getItem('zihn-install-hide') || 0) > Date.now();
  var deferred = null, bar = null;
  function css() {
    var s = document.createElement('style');
    s.textContent = '#zi-bar{position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);z-index:9999;max-width:520px;margin:0 auto;background:#0d3324;border:1px solid #1c4a37;border-radius:18px;padding:12px 12px 12px 14px;display:flex;gap:12px;align-items:center;color:#eaf7ef;font:500 14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.45);animation:zi-in .35s ease}' +
      '#zi-bar img{width:44px;height:44px;border-radius:11px;flex:none}#zi-bar .zi-tx{flex:1;min-width:0}#zi-bar .zi-tx b{color:#fff}#zi-bar .zi-tt{font-weight:700;font-size:15px;margin-bottom:2px}' +
      '#zi-bar .zi-p{color:#9cc2ae;font-size:13px}#zi-bar button{font:inherit;cursor:pointer;border:0}#zi-bar .zi-go{background:#c8f53b;color:#06210f;font-weight:700;border-radius:12px;padding:10px 14px;flex:none}' +
      '#zi-bar .zi-x{background:transparent;color:#9cc2ae;font-size:22px;line-height:1;padding:4px 6px;flex:none}' +
      '.zi-sh{display:inline-block;width:14px;height:16px;vertical-align:-2px;background:no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 28%27 fill=%27none%27 stroke=%27%235ef0b4%27 stroke-width=%272.4%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 2v15M7 7l5-5 5 5M5 12H3v14h18V12h-2%27/%3E%3C/svg%3E")}' +
      '@keyframes zi-in{from{opacity:0;transform:translateY(-12px)}}';
    document.head.appendChild(s);
  }
  function close(days) {
    if (bar) bar.remove(); bar = null;
    if (days) localStorage.setItem('zihn-install-hide', String(Date.now() + days * 864e5));
  }
  function show(iosMode) {
    if (bar || hidden) return;
    css();
    bar = document.createElement('div'); bar.id = 'zi-bar'; bar.setAttribute('role', 'dialog');
    bar.innerHTML = '<img src="/app/icon-192.png" alt=""><div class="zi-tx"><div class="zi-tt">' + T.t + '</div>' +
      (iosMode ? '<div class="zi-p">' + T.ios + '</div></div>' : '</div><button class="zi-go">' + T.b + '</button>') +
      '<button class="zi-x" aria-label="' + T.x + '">×</button>';
    document.body.appendChild(bar);
    bar.querySelector('.zi-x').onclick = function () { close(7); };
    var go = bar.querySelector('.zi-go');
    if (go) go.onclick = function () {
      if (!deferred) return;
      deferred.prompt();
      deferred.userChoice.finally(function () { deferred = null; close(0); });
    };
  }
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; setTimeout(function () { show(false); }, force ? 300 : 2500); });
  addEventListener('appinstalled', function () { close(365); });
  if (ios && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) setTimeout(function () { show(true); }, force ? 300 : 2500);
})();
