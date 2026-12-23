/* Zihn AI: push-уведомления на телефон для всех — руководство, администратор, учителя, студенты, родители и гости.
   Подписка привязывается к тому, кто вошёл в приложение (по токену входа), и обновляется при смене аккаунта или языка. */
(function () {
  var SB = 'https://aahjtzbuymprgugrpwnt.supabase.co', KEY = 'sb_publishable_gtJ35w6uMzqdWRhyEkvbfw_LkZmWcJe';
  var ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  if (!ok) return;
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (ios && !standalone) return; // на iPhone уведомления работают только в установленном приложении (iOS 16.4+)

  function state() {
    var s = {}; try { s = JSON.parse(localStorage.getItem('zihn-app-v1') || '{}') || {}; } catch (e) {}
    var ses = (s.sessions || [])[s.active || 0] || null;
    return { lang: s.lang === 'tj' ? 'tj' : 'ru', token: ses && ses.token || '', role: ses && (ses.role || ses.ui) || 'guest' };
  }
  function rpc(fn, body) {
    return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.ok ? r.json() : null; });
  }
  function b2u(b64) {
    var s = atob((b64 + '==='.slice((b64.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a;
  }
  var BOSS = ['director', 'manager', 'admin'];
  function texts(st) {
    var tj = st.lang === 'tj', r = st.role;
    var why = BOSS.indexOf(r) >= 0 ? (tj ? 'Дархостҳои нав, фармоишҳо ва ҷамъбасти рӯз — фавран ба телефон.' : 'Новые заявки, заказы и итоги дня — сразу на телефон.')
      : r === 'teacher' ? (tj ? 'Хабар дар бораи дарсҳоятон ва вазифаҳои супоридашуда.' : 'Напоминания о ваших уроках и сданных ДЗ.')
      : r === 'parent' ? (tj ? 'Дарсҳо, ғоибҳо, баҳоҳо ва пардохти фарзанд.' : 'Уроки, пропуски, баллы и оплата ребёнка.')
      : r === 'student' ? (tj ? 'Дарс баъди 2 соат, вазифаи нав, баҳо ва пардохт.' : 'Урок через 2 часа, новое ДЗ, баллы и оплата.')
      : (tj ? 'Хабарҳо, чорабиниҳо ва ифтитоҳи марказ.' : 'Новости, события и открытие центра.');
    return tj ? { t: 'Огоҳиҳоро фаъол кунед', p: why, b: 'Фаъол кардан', x: 'Баъдтар' }
      : { t: 'Включите уведомления', p: why, b: 'Включить', x: 'Не сейчас' };
  }

  var reg = null, card = null, busy = false;
  function sig(st, sub) { return [st.token, st.lang, sub && sub.endpoint].join('|'); }

  function subscribe(st, fresh) {
    if (busy || !reg) return Promise.resolve();
    busy = true;
    return reg.pushManager.getSubscription().then(function (sub) {
      if (sub) return sub;
      return rpc('push_key').then(function (k) {
        if (!k) throw new Error('no key');
        return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b2u(k) });
      });
    }).then(function (sub) {
      var s = sig(st, sub);
      if (!fresh && localStorage.getItem('zihn-push-sig') === s) return;
      return rpc('push_subscribe', { p_sub: sub.toJSON(), p_token: st.token || null, p_lang: st.lang, p_ua: ua.slice(0, 200) }).then(function (r) {
        if (!r || !r.ok) return;
        localStorage.setItem('zihn-push-sig', s);
        if (fresh) fetch(SB + '/functions/v1/tg-bot?push=hello', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(function () {});
      });
    }).catch(function () {}).then(function () { busy = false; });
  }

  function css() {
    if (document.getElementById('zp-css')) return;
    var s = document.createElement('style'); s.id = 'zp-css';
    s.textContent = '#zp-card{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 84px);z-index:9998;max-width:460px;margin:0 auto;' +
      'background:linear-gradient(135deg,#0f3b2a,#0a2a1e);border:1px solid #2a6a4c;border-radius:20px;padding:14px;display:flex;gap:12px;align-items:center;color:#eaf7ef;' +
      'font:500 14px/1.35 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 16px 48px rgba(0,0,0,.5),0 0 0 1px rgba(200,245,59,.08) inset;animation:zp-in .45s cubic-bezier(.2,.9,.3,1.2)}' +
      '#zp-card .zp-bell{width:46px;height:46px;border-radius:14px;flex:none;display:grid;place-items:center;font-size:24px;background:radial-gradient(circle at 30% 30%,#d9ff6a,#8bc21a);box-shadow:0 0 22px rgba(200,245,59,.45);animation:zp-ring 2.4s ease-in-out infinite}' +
      '#zp-card .zp-tx{flex:1;min-width:0}#zp-card .zp-t{font-weight:700;font-size:15px;color:#fff;margin-bottom:2px}#zp-card .zp-p{color:#a8cdb9;font-size:13px}' +
      '#zp-card .zp-bs{display:flex;flex-direction:column;gap:6px;flex:none}#zp-card button{font:inherit;cursor:pointer;border:0;border-radius:12px}' +
      '#zp-card .zp-go{background:#c8f53b;color:#06210f;font-weight:700;padding:10px 14px}#zp-card .zp-x{background:transparent;color:#9cc2ae;font-size:12px;padding:2px}' +
      '@keyframes zp-in{from{opacity:0;transform:translateY(24px) scale(.96)}}@keyframes zp-ring{0%,70%,100%{transform:rotate(0)}75%{transform:rotate(14deg)}80%{transform:rotate(-12deg)}85%{transform:rotate(8deg)}90%{transform:rotate(-5deg)}}' +
      '@media (prefers-reduced-motion:reduce){#zp-card,#zp-card .zp-bell{animation:none}}';
    document.head.appendChild(s);
  }
  function close(days) {
    if (card) card.remove(); card = null;
    if (days) localStorage.setItem('zihn-push-hide', String(Date.now() + days * 864e5));
  }
  function offer(st) {
    if (card || Notification.permission !== 'default') return;
    if (Number(localStorage.getItem('zihn-push-hide') || 0) > Date.now()) return;
    if (document.getElementById('zi-bar')) return setTimeout(function () { offer(state()); }, 8000); // сначала подсказка об установке
    var T = texts(st); css();
    card = document.createElement('div'); card.id = 'zp-card'; card.setAttribute('role', 'dialog');
    card.innerHTML = '<div class="zp-bell">🔔</div><div class="zp-tx"><div class="zp-t">' + T.t + '</div><div class="zp-p">' + T.p + '</div></div>' +
      '<div class="zp-bs"><button class="zp-go">' + T.b + '</button><button class="zp-x">' + T.x + '</button></div>';
    document.body.appendChild(card);
    card.querySelector('.zp-x').onclick = function () { close(5); };
    card.querySelector('.zp-go').onclick = function () {
      Notification.requestPermission().then(function (p) {
        close(p === 'granted' ? 0 : 30);
        if (p === 'granted') subscribe(state(), true);
      });
    };
  }

  var last = '';
  function tick() {
    var st = state(), now = st.token + '|' + st.lang;
    if (now === last) return;
    var roleChanged = last && last.split('|')[0] !== st.token;
    last = now;
    if (Notification.permission === 'granted') subscribe(st, roleChanged);
    else if (Notification.permission === 'default') {
      if (roleChanged && st.token) localStorage.removeItem('zihn-push-hide'); // после входа — предложить снова
      setTimeout(function () { offer(state()); }, roleChanged ? 1500 : 5000);
    }
  }
  addEventListener('load', function () {
    navigator.serviceWorker.register('/app/sw.js', { scope: '/app/' }).then(function () { return navigator.serviceWorker.ready; }).then(function (r) {
      reg = r; tick(); setInterval(tick, 4000);
    }).catch(function () {});
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.zihnPush === 'resync') { localStorage.removeItem('zihn-push-sig'); subscribe(state(), false); }
    });
  });
  // для ручной проверки: zihnPush.on()
  window.zihnPush = { on: function () { localStorage.removeItem('zihn-push-hide'); close(0); offer(state()); }, state: state };
})();
