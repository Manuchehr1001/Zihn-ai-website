/* Zihn AI: сообщения группам в приложении.
   Студенты и родители видят сообщения своих групп (например, «урок отменяется»);
   учитель и руководство могут написать группе — сообщение сразу уходит в приложение (уведомление) и Telegram,
   а кнопки WhatsApp и SMS отправляют его каждому студенту и родителю. */
(function () {
  var SB = 'https://aahjtzbuymprgugrpwnt.supabase.co', KEY = 'sb_publishable_gtJ35w6uMzqdWRhyEkvbfw_LkZmWcJe';
  var SENDERS = ['director', 'manager', 'admin', 'teacher'];
  function state() {
    var s = {}; try { s = JSON.parse(localStorage.getItem('zihn-app-v1') || '{}') || {}; } catch (e) {}
    var ses = (s.sessions || [])[s.active || 0] || null;
    return { tj: s.lang === 'tj', token: ses && ses.token || '', role: ses && (ses.role || ses.ui) || '' };
  }
  function rpc(fn, body) {
    return fetch(SB + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.ok ? r.json() : r.json().then(function (j) { throw new Error(j.message || r.status); }); });
  }
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function L(ru, tj) { return st.tj ? tj : ru; }
  function wa(ph) { var d = String(ph || '').replace(/\D/g, ''); if (d.length === 9) d = '992' + d; return d.length >= 9 ? d : ''; }
  function when(x) { var d = new Date(x); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  var TPL = [
    ['❌', 'Урок отменяется', 'Дарс намешавад', function (g) { return 'Салом! Дарси имрӯзаи гурӯҳи ' + g + ' бо сабаби узрнок баргузор намешавад. Дар бораи вақти нав хабар медиҳем. Бубахшед барои нороҳатӣ.\n\nЗдравствуйте! Сегодняшний урок группы ' + g + ' отменяется по уважительной причине. О новом времени сообщим дополнительно. Извините за неудобства.'; }],
    ['🔁', 'Перенос урока', 'Интиқоли дарс', function (g) { return 'Салом! Дарси гурӯҳи ' + g + ' ба рӯзи … соати … интиқол дода мешавад.\n\nЗдравствуйте! Урок группы ' + g + ' переносится на … в …:… .'; }],
    ['📚', 'Напоминание о ДЗ', 'Хотиррасонии вазифа', function (g) { return 'Салом! Гурӯҳи ' + g + ', вазифаи хонагиро то дарси оянда иҷро кунед.\n\nЗдравствуйте! Группа ' + g + ', не забудьте выполнить домашнее задание к следующему уроку.'; }]
  ];

  var st = state(), list = [], groups = null, fab = null, sheet = null, resHTML = '', draft = '', gSel = '';
  var seenKey = function () { return 'zihn-msg-seen-' + (st.token || '').slice(0, 8); };
  function unread() { var s = +localStorage.getItem(seenKey()) || 0; return list.filter(function (m) { return !m.mine && m.id > s; }).length; }
  function markSeen() { var mx = list.reduce(function (a, m) { return Math.max(a, m.id); }, 0); localStorage.setItem(seenKey(), String(mx)); }

  function css() {
    if (document.getElementById('zm-css')) return;
    var s = document.createElement('style'); s.id = 'zm-css';
    s.textContent =
      '#zm-fab{position:fixed;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 100px);z-index:9997;width:56px;height:56px;border-radius:18px;border:1px solid #2a6a4c;cursor:pointer;' +
      'background:linear-gradient(135deg,#123f2d,#0a2a1e);color:#fff;font-size:24px;display:grid;place-items:center;box-shadow:0 12px 32px rgba(0,0,0,.45),0 0 0 1px rgba(200,245,59,.08) inset;animation:zm-in .4s cubic-bezier(.2,.9,.3,1.2)}' +
      '#zm-fab b{position:absolute;top:-6px;right:-6px;min-width:22px;height:22px;border-radius:11px;background:#c8f53b;color:#06210f;font:800 12px/22px system-ui;text-align:center;padding:0 6px;box-shadow:0 0 14px rgba(200,245,59,.6)}' +
      '#zm-bg{position:fixed;inset:0;z-index:9998;background:rgba(1,8,5,.6);backdrop-filter:blur(4px);animation:zm-f .25s}' +
      '#zm-sh{position:fixed;left:0;right:0;bottom:0;z-index:9999;max-width:620px;margin:0 auto;max-height:88vh;display:flex;flex-direction:column;background:#07170f;border:1px solid #1e4a37;border-bottom:0;border-radius:26px 26px 0 0;color:#eaf7ef;' +
      'font:500 15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;box-shadow:0 -20px 60px rgba(0,0,0,.6);animation:zm-up .35s cubic-bezier(.2,.9,.3,1)}' +
      '#zm-sh .zh{display:flex;align-items:center;gap:10px;padding:16px 18px 10px}#zm-sh .zh h3{margin:0;font-size:19px;flex:1}#zm-sh .zx{background:#12301f;border:0;color:#cfe9dc;width:36px;height:36px;border-radius:12px;font-size:18px;cursor:pointer}' +
      '#zm-sh .zb{overflow:auto;padding:4px 16px calc(env(safe-area-inset-bottom,0px) + 18px)}' +
      '#zm-sh .zc{border:1px solid #2a6a4c;border-radius:20px;padding:14px;margin-bottom:14px;background:linear-gradient(160deg,rgba(200,245,59,.07),transparent 60%)}' +
      '#zm-sh select,#zm-sh textarea{width:100%;box-sizing:border-box;background:#0c2419;color:#fff;border:1px solid #2a5a44;border-radius:14px;padding:11px 12px;font:inherit;margin-top:6px}#zm-sh textarea{min-height:120px;resize:vertical}' +
      '#zm-sh .zt{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}#zm-sh .zt button,#zm-sh .zbtn{border:1px solid #2a5a44;background:#0f2a1d;color:#d9f2e5;border-radius:99px;padding:7px 12px;font:600 13px system-ui;cursor:pointer}' +
      '#zm-sh .zgo{width:100%;margin-top:10px;background:#c8f53b;color:#06210f;border:0;border-radius:14px;padding:13px;font:800 15px system-ui;cursor:pointer}#zm-sh .zgo:disabled{opacity:.6}' +
      '#zm-sh .zm{border:1px solid #1e4a37;border-radius:18px;padding:12px 14px;margin-bottom:10px;background:#0a1f15}#zm-sh .zm.new{border-color:#c8f53b;box-shadow:0 0 0 1px rgba(200,245,59,.25) inset}' +
      '#zm-sh .zmh{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;color:#9cc2ae;margin-bottom:6px}#zm-sh .zg{background:#c8f53b;color:#06210f;font-weight:800;border-radius:99px;padding:2px 9px}' +
      '#zm-sh .zm p{margin:0;white-space:pre-wrap;color:#eaf7ef}#zm-sh .zr{display:flex;justify-content:space-between;gap:8px;align-items:center;border:1px solid #1e4a37;border-radius:14px;padding:9px 11px;margin-top:8px;font-size:14px}' +
      '#zm-sh .zr>div:last-child{flex:none;white-space:nowrap}#zm-sh .zr a{text-decoration:none;border-radius:10px;padding:7px 10px;font:700 12.5px system-ui;margin-left:4px;display:inline-block}#zm-sh .zr .w{background:#25d366;color:#04210f}#zm-sh .zr .s{background:#12301f;color:#d9f2e5;border:1px solid #2a5a44}' +
      '#zm-sh .zok{background:rgba(200,245,59,.12);border:1px solid rgba(200,245,59,.35);border-radius:14px;padding:10px 12px;margin-bottom:10px;font-size:14px}#zm-sh .zempty{text-align:center;color:#9cc2ae;padding:26px 10px}' +
      '@keyframes zm-in{from{opacity:0;transform:scale(.6)}}@keyframes zm-up{from{transform:translateY(100%)}}@keyframes zm-f{from{opacity:0}}' +
      '@media (prefers-reduced-motion:reduce){#zm-fab,#zm-sh,#zm-bg{animation:none}}';
    document.head.appendChild(s);
  }
  function drawFab() {
    var can = SENDERS.indexOf(st.role) >= 0, show = st.token && (can || list.length);
    if (!show) { if (fab) fab.remove(); fab = null; return; }
    css();
    if (!fab) { fab = document.createElement('button'); fab.id = 'zm-fab'; fab.setAttribute('aria-label', L('Сообщения группы', 'Паёмҳои гурӯҳ')); fab.onclick = open; document.body.appendChild(fab); }
    var n = unread(); fab.innerHTML = '💬' + (n ? '<b>' + n + '</b>' : '');
  }
  function close() { resHTML = ''; if (sheet) { sheet.remove(); document.getElementById('zm-bg') && document.getElementById('zm-bg').remove(); sheet = null; } }
  function rowHTML(name, ph, who, text) {
    var d = wa(ph);
    return '<div class="zr"><div><b>' + esc(name || '—') + '</b> <span style="color:#9cc2ae">· ' + who + '</span><br><span style="color:#9cc2ae;font-size:12.5px">' + esc(ph || L('нет телефона', 'телефон нест')) + '</span></div><div>' +
      (d ? '<a class="w" href="https://wa.me/' + d + '?text=' + encodeURIComponent(text) + '" target="_blank" rel="noopener">WhatsApp</a><a class="s" href="sms:+' + d + '?body=' + encodeURIComponent(text) + '">SMS</a>' : '') + '</div></div>';
  }
  function body() {
    if (!sheet) return;
    var can = SENDERS.indexOf(st.role) >= 0, seen = +localStorage.getItem(seenKey()) || 0, h = '';
    if (can) {
      h += '<div class="zc"><b>✉️ ' + L('Написать группе', 'Ба гурӯҳ навиштан') + '</b>';
      if (groups === null) h += '<p style="color:#9cc2ae">…</p>';
      else if (!groups.length) h += '<p style="color:#9cc2ae">' + L('У вас пока нет групп.', 'Шумо ҳоло гурӯҳ надоред.') + '</p>';
      else {
        h += '<select id="zm-g">' + groups.map(function (g) { return '<option value="' + esc(g.id) + '"' + (g.id === gSel ? ' selected' : '') + '>' + esc(g.name) + (g.time ? ' · ' + esc(g.time) : '') + ' · ' + g.n + '</option>'; }).join('') + '</select>' +
          '<div class="zt">' + TPL.map(function (t, i) { return '<button type="button" data-t="' + i + '">' + t[0] + ' ' + L(t[1], t[2]) + '</button>'; }).join('') + '</div>' +
          '<textarea id="zm-t" maxlength="2000" placeholder="' + L('Например: сегодняшний урок отменяется…', 'Масалан: дарси имрӯза намешавад…') + '">' + esc(draft) + '</textarea>' +
          '<button class="zgo" id="zm-s">📢 ' + L('Отправить группе', 'Ба гурӯҳ фиристодан') + '</button>' +
          '<p style="color:#9cc2ae;font-size:12.5px;margin:8px 0 0">' + L('Придёт студентам и родителям в приложение и Telegram. Затем — кнопки WhatsApp и SMS для каждого.', 'Ба донишҷӯён ва волидайн дар барнома ва Telegram меояд. Баъд — тугмаҳои WhatsApp ва SMS барои ҳар кас.') + '</p>';
      }
      h += '<div id="zm-res">' + resHTML + '</div></div>';
    }
    h += list.length ? list.map(function (m) {
      return '<div class="zm' + (!m.mine && m.id > seen ? ' new' : '') + '"><div class="zmh"><span class="zg">' + esc(m.group || ({st_all:'Студентам',par_all:'Родителям',all:'Zihn AI',staff_all:'Сотрудникам',teachers:'Учителям',person:'Лично'})[m.aud] || 'Zihn AI') + '</span><b style="color:#eaf7ef">' + esc(m.author || '') + '</b><span>' + when(m.at) + '</span></div><p>' + esc(m.text) + '</p></div>';
    }).join('') : '<div class="zempty">💬<br>' + L('Пока сообщений нет. Здесь появятся объявления учителя и центра для вашей группы.', 'Ҳоло паём нест. Дар ин ҷо эълонҳои омӯзгор ва марказ барои гурӯҳи шумо пайдо мешаванд.') + '</div>';
    sheet.querySelector('.zb').innerHTML = h;
    var tSel = sheet.querySelector('#zm-g'), tTx = sheet.querySelector('#zm-t');
    if (tTx) tTx.oninput = function () { draft = tTx.value; };
    if (tSel) tSel.onchange = function () { gSel = tSel.value; };
    sheet.querySelectorAll('[data-t]').forEach(function (b) {
      b.onclick = function () { var g = groups.filter(function (x) { return x.id === tSel.value; })[0]; tTx.value = draft = TPL[+b.dataset.t][3](g ? g.name : ''); tTx.focus(); };
    });
    var sb = sheet.querySelector('#zm-s');
    if (sb) sb.onclick = function () {
      var tx = (tTx.value || '').trim(); if (!tx) { tTx.focus(); return; }
      sb.disabled = true;
      rpc('msg_send', { p_token: st.token, p_group: tSel.value, p_text: tx }).then(function (r) {
        if (!r || !r.ok) throw new Error(r && r.error || 'error');
        return fetch(SB + '/functions/v1/tg-bot?gmsg=1', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id }) })
          .then(function (x) { return x.json(); }).catch(function () { return {}; }).then(function (d) {
            var to = r.to || [];
            resHTML = '<div class="zok" style="margin-top:12px">✅ ' + L('Отправлено в приложение и Telegram', 'Ба барнома ва Telegram фиристода шуд') + (d && d.tg != null ? ' · Telegram: ' + d.tg + ' · ' + L('уведомления', 'огоҳиҳо') + ': ' + d.push : '') +
              '<br>' + L('Теперь отправьте в WhatsApp или SMS — текст уже вставлен:', 'Акнун ба WhatsApp ё SMS фиристед — матн гузошта шудааст:') + '</div>' +
              to.map(function (x) { return rowHTML(x.name, x.phone, L('студент', 'донишҷӯ'), tx) + (x.parentPhone || x.parent ? rowHTML(x.parent || L('Родитель', 'Волидайн'), x.parentPhone, L('родитель', 'волидайн'), tx) : ''); }).join('');
            draft = ''; body(); load();
          });
      }).catch(function (e) { alert('⚠ ' + (e.message || e)); }).then(function () { sb.disabled = false; });
    };
  }
  function open() {
    css(); close();
    var bg = document.createElement('div'); bg.id = 'zm-bg'; bg.onclick = close; document.body.appendChild(bg);
    sheet = document.createElement('div'); sheet.id = 'zm-sh'; sheet.setAttribute('role', 'dialog');
    sheet.innerHTML = '<div class="zh"><span style="font-size:24px">💬</span><h3>' + L('Сообщения группы', 'Паёмҳои гурӯҳ') + '</h3><button class="zx" aria-label="×">✕</button></div><div class="zb"></div>';
    sheet.querySelector('.zx').onclick = close;
    document.body.appendChild(sheet);
    if (SENDERS.indexOf(st.role) >= 0 && groups === null) rpc('msg_groups', { p_token: st.token }).then(function (g) { groups = g || []; body(); }).catch(function () { groups = []; body(); });
    body(); markSeen(); drawFab();
  }
  function load() {
    if (!st.token) { list = []; drawFab(); return; }
    rpc('msg_list', { p_token: st.token, p_limit: 50 }).then(function (l) { list = l || []; drawFab(); if (sheet) body(); }).catch(function () {});
  }
  function tick() {
    var n = state(); if (n.token !== st.token || n.tj !== st.tj || n.role !== st.role) { st = n; groups = null; list = []; close(); load(); }
  }
  addEventListener('load', function () {
    st = state(); load();
    setInterval(tick, 3000); setInterval(function () { if (!document.hidden) load(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
    if (/[?&]msgs=1/.test(location.search)) setTimeout(function () { if (st.token) open(); }, 1500);
  });
})();
