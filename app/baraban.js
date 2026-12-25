/* Zihn AI: кнопка «🎡 Барабан» в приложении — только для руководителя, менеджера и администратора.
   Открывает страницу розыгрыша /baraban/ (вход по той же сессии приложения). */
(function () {
  var ROLES = ['director', 'manager', 'admin'];
  function ses() { try { var s = JSON.parse(localStorage.getItem('zihn-app-v1') || '{}') || {}; var x = (s.sessions || [])[s.active || 0] || null; return { role: x && (x.role || x.ui) || '', tj: s.lang === 'tj', ok: !!(x && x.token) }; } catch (e) { return { role: '', ok: false }; } }
  function sync() {
    var s = ses(), b = document.getElementById('zbar');
    var show = s.ok && ROLES.indexOf(s.role) >= 0;
    if (!show) { if (b) b.remove(); return; }
    if (b) return;
    var st = document.getElementById('zbar-css');
    if (!st) { st = document.createElement('style'); st.id = 'zbar-css'; st.textContent = '#zbar{position:fixed;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 256px);z-index:2147482000;display:flex;align-items:center;gap:6px;padding:9px 13px 9px 10px;border-radius:99px;border:1px solid rgba(255,154,77,.55);background:rgba(4,19,13,.88);color:#ffb37a;font:800 13px Onest,Inter,system-ui,sans-serif;text-decoration:none;box-shadow:0 10px 30px -8px #000;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}'; document.head.appendChild(st); }
    b = document.createElement('a'); b.id = 'zbar'; b.href = '/baraban/?event=opening'; b.textContent = '🎡 Барабан';
    b.setAttribute('aria-label', s.tj ? 'Барабани қуръакашӣ' : 'Барабан розыгрыша');
    document.body.appendChild(b);
  }
  function boot() { sync(); setInterval(sync, 3000); addEventListener('storage', sync); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
