/* Zihn AI: барабан розыгрыша внутри приложения.
   Кнопка «🎡 Барабан розыгрыша» есть на экране «Заявки» (только руководитель, менеджер, администратор).
   Нажали — барабан открывается поверх приложения на весь экран; ✕, «Назад» или Esc — закрывается.
   Постоянной плавающей кнопки больше нет. */
(function () {
  var css = '' +
    '#zdrum{position:fixed;inset:0;z-index:2147483200;display:flex;flex-direction:column;background:#0a1a13;transform:translateY(100%);transition:transform .42s cubic-bezier(.2,.85,.2,1);will-change:transform}' +
    '#zdrum.on{transform:none}' +
    '#zdrum .zt{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:calc(env(safe-area-inset-top,0px) + 10px) 12px 10px 16px;background:rgba(10,26,19,.96);border-bottom:1px solid rgba(255,255,255,.08);color:#eaf7ef;font:800 15px Onest,Inter,system-ui,sans-serif}' +
    '#zdrum .zt b{flex:1;display:flex;align-items:center;gap:8px}#zdrum .zt b i{font-style:normal;font-size:20px}' +
    '#zdrum .zt small{color:#9fc3ae;font-weight:600;font-size:12px}' +
    '#zdrum .zx{width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.04);color:#eaf7ef;font-size:22px;line-height:1;cursor:pointer;display:grid;place-items:center}' +
    '#zdrum .zx:active{transform:scale(.94)}' +
    '#zdrum iframe{flex:1;width:100%;border:0;background:#0a1a13}' +
    '#zdrum .zl{position:absolute;inset:60px 0 0;display:grid;place-items:center;color:#c8f135;font:700 14px Onest,sans-serif;pointer-events:none;transition:opacity .3s}' +
    '#zdrum .zl i{width:34px;height:34px;border-radius:50%;border:3px solid rgba(200,241,53,.25);border-top-color:#c8f135;animation:zsp 0.8s linear infinite;display:block;margin:0 auto 10px}' +
    '@keyframes zsp{to{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion:reduce){#zdrum{transition:none}}';
  function tj() { try { return (JSON.parse(localStorage.getItem('zihn-app-v1') || '{}') || {}).lang === 'tj'; } catch (e) { return false; } }
  var el = null, pushed = false;
  function close(fromPop) {
    if (!el) return;
    var x = el; el = null; x.classList.remove('on');
    setTimeout(function () { x.remove(); }, 450);
    document.removeEventListener('keydown', onKey);
    if (pushed && !fromPop) { pushed = false; try { history.back(); } catch (e) {} } else pushed = false;
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  function open() {
    if (el) return;
    if (!document.getElementById('zdrum-css')) { var s = document.createElement('style'); s.id = 'zdrum-css'; s.textContent = css; document.head.appendChild(s); }
    var T = tj();
    el = document.createElement('div'); el.id = 'zdrum'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="zt"><b><i>🎡</i><span>' + (T ? 'Барабани қуръакашӣ' : 'Барабан розыгрыша') + '<br><small>' + (T ? 'Рӯзи кушодашавӣ' : 'День открытия') + '</small></span></b>' +
      '<button class="zx" type="button" aria-label="' + (T ? 'Пӯшидан' : 'Закрыть') + '">×</button></div>' +
      '<div class="zl"><div><i></i>' + (T ? 'Боркунӣ…' : 'Загрузка…') + '</div></div>' +
      '<iframe src="/baraban/?event=opening" title="Барабан" allow="fullscreen; screen-wake-lock; autoplay" allowfullscreen></iframe>';
    document.body.appendChild(el);
    el.querySelector('.zx').onclick = function () { close(); };
    el.querySelector('iframe').onload = function () { var l = el && el.querySelector('.zl'); if (l) l.style.opacity = 0; };
    document.addEventListener('keydown', onKey);
    try { history.pushState({ zdrum: 1 }, ''); pushed = true; } catch (e) {}
    requestAnimationFrame(function () { requestAnimationFrame(function () { el && el.classList.add('on'); }); });
  }
  addEventListener('popstate', function () { if (el) close(true); });
  window.zihnDrum = open;
  /* убираем старую плавающую кнопку, если осталась от прошлой версии */
  function clean() { var b = document.getElementById('zbar'); if (b) b.remove(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', clean); else clean();
})();
