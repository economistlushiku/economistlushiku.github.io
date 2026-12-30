/* Uchumika Simulation phone app v2: players, administrator console, demo. All text goes through T() (English/Kiswahili). */
(function () {
  'use strict';
  const MODE = window.ECOSIM_MODE || 'demo';
  const E = window.EcoEngine; const K = E.CONST; const app = document.getElementById('app');

  // ------------------------------------------------------------ language
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } }, del: (k) => { try { localStorage.removeItem(k); } catch (e) { /* blocked */ } } };
  let LANG = store.get('ecosim_lang') || 'en';
  const DICT = () => (window.EcoI18n || {})[LANG] || {};
  function T(t, p) {
    if (t == null) return '';
    let s = LANG === 'en' ? t : (DICT()[t] != null ? DICT()[t] : t);
    if (p) s = s.replace(/\{(\w+)\}/g, (m, k) => (p[k] == null ? m : typeof p[k] === 'string' ? T(p[k]) : typeof p[k] === 'object' && p[k].day != null ? dayLabel(p[k].day) : p[k]));
    return s;
  }
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tx = (t, p) => esc(T(t, p));

  // ------------------------------------------------------------ utils
  const fmt = (n, d) => (n == null || !isFinite(n) ? '–' : Number(n).toLocaleString('en-US', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }));
  const short = (n) => { if (n == null || !isFinite(n)) return '–'; const a = Math.abs(n); return a >= 1e12 ? fmt(n / 1e12, 2) + 'T' : a >= 1e9 ? fmt(n / 1e9, 2) + 'B' : a >= 1e6 ? fmt(n / 1e6, a >= 1e8 ? 0 : 2) + 'M' : a >= 1e5 ? fmt(n / 1e3, 0) + 'k' : a >= 1e4 ? fmt(n / 1e3, 1) + 'k' : fmt(n); };
  const pct = (n, d) => (n == null || !isFinite(n) ? '–' : fmt(n, d == null ? 1 : d) + '%');
  const dur = (ms) => { if (ms == null) return '∞'; ms = Math.max(0, ms | 0); const h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000), s = Math.floor(ms % 60000 / 1000); return h ? h + 'h ' + String(m).padStart(2, '0') + 'm' : m + 'm ' + String(s).padStart(2, '0') + 's'; };
  function ask(msg) { if (MODE === 'demo') return true; try { return confirm(msg); } catch (e) { return true; } }
  function toast(msg, bad) { const t = document.getElementById('toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast._t); toast._t = setTimeout(() => (t.className = ''), 3200); }
  const dayLabel = (d) => T('Y{y} M{m} D{d}', { y: Math.floor(d / 360) + 1, m: Math.floor((d % 360) / 30) + 1, d: d % 30 + 1 });
  const ICON = { home: '⌂', life: '🍲', study: '🎓', jobs: '💼', money: '🏦', biz: '🏭', dse: '💹', office: '🏛', chat: '💬', economy: '📈' };
  const COLORS = ['#0f7c8c', '#b5532b', '#5b4bb7', '#2f8a3e', '#c28a12'];
  const cColor = (id) => COLORS[['A', 'B', 'C', 'D', 'E'].indexOf(id)] || '#444';

  // ------------------------------------------------------------ state
  const S = window.__ucS = { screen: 'boot', view: null, admin: null, tab: 'home', atab: 'overview', conn: true, pending: false, games: [], demo: null, chatTo: 'C', aCountry: 'A', chartKey: 'real', pq: '' };

  function render() {
    const ae = document.activeElement;
    if (ae && app.contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName) && ae.type !== 'radio' && ae.type !== 'checkbox') { S.pending = true; return; }
    const keep = {}; app.querySelectorAll('[data-k]').forEach((el) => { keep[el.dataset.k] = el.type === 'checkbox' || el.type === 'radio' ? el.checked : el.value; });
    const opened = {}; app.querySelectorAll('details[data-d]').forEach((d) => { opened[d.dataset.d] = d.open; });
    const y = window.scrollY; const chatEl = document.getElementById('chatlog'); const chatBottom = chatEl ? chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight < 40 : true;
    app.innerHTML = screenHtml();
    app.querySelectorAll('[data-k]').forEach((el) => { if (keep[el.dataset.k] != null) { if (el.type === 'checkbox' || el.type === 'radio') el.checked = keep[el.dataset.k]; else el.value = keep[el.dataset.k]; } });
    app.querySelectorAll('details[data-d]').forEach((d) => { if (opened[d.dataset.d] != null) d.open = opened[d.dataset.d]; });
    const on = app.querySelector('.nav .on'); if (on) { const n = on.parentElement; n.scrollLeft = Math.max(0, on.offsetLeft - n.clientWidth / 2 + on.clientWidth / 2); }
    window.scrollTo(0, y); const cl = document.getElementById('chatlog'); if (cl && chatBottom) cl.scrollTop = cl.scrollHeight;
    document.body.classList.toggle('wide', ['console', 'games'].includes(S.screen));
    formatMoneyInputs(app);
    document.documentElement.lang = LANG; S.pending = false;
  }
  document.addEventListener('focusout', () => setTimeout(() => { if (S.pending) render(); }, 60));
  function screenHtml() {
    const f = Object.assign({ demoStart: demoStartHtml, landing: landingHtml, join: joinHtml, waiting: waitingHtml, forgot: forgotHtml, adminLogin: adminLoginHtml, games: gamesHtml, console: consoleHtml, player: playerHtml }, XS)[S.screen];
    return (f ? f() : '<div class="boot">' + tx('Loading…') + '</div>') + (S.gear ? settingsHtml() : '');
  }

  // ------------------------------------------------------------ transport
  let ws = null, wsWant = null, reqId = 0; const waiting = {}; const late = {};
  const XS = {};
  function connect(token, game) {
    wsWant = { token, game }; const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(proto + '//' + location.host + '/ws?token=' + encodeURIComponent(token) + (game ? '&game=' + encodeURIComponent(game) : ''));
    ws.onopen = () => { S.conn = true; renderConn(); };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'state') { S.view = m; if (m.me && m.me.lang && !S.adminPlaying && LANG !== m.me.lang) { LANG = m.me.lang; store.set('ecosim_lang', LANG); } if (S.screen !== 'player') S.screen = 'player'; render(); }
      else if (m.t === 'admin') { S.admin = m; if (S.screen !== 'console') S.screen = 'console'; render(); }
      else if (m.t === 'watch') { S.watch = m; if (S.screen !== 'watch') S.screen = 'watch'; render(); }
      else if (m.t === 'result') { const cb = waiting[m.id]; delete waiting[m.id]; if (cb) cb(m); }
      else if (m.t === 'error') { toast(T(m.error), true); if (m.relogin) { store.del('ecosim_player'); store.del('ecosim_viewer'); wsWant = null; go(MODE === 'online' ? 'landing' : 'demoStart'); } }
    };
    ws.onclose = () => { S.conn = false; renderConn(); if (wsWant) setTimeout(() => { if (wsWant && (!ws || ws.readyState > 1)) connect(wsWant.token, wsWant.game); }, 2500); };
  }
  let renderConn = function () { let b = document.querySelector('.conn'); if (S.conn) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.className = 'conn'; b.textContent = T('Reconnecting…'); document.body.appendChild(b); } }
  let act = function (a) {
    return new Promise((resolve) => {
      if (S.readOnly) { resolve({ ok: false, msg: 'Read-only view' }); return; }
      if (MODE === 'demo') { const r = E.act(S.demo.g, S.demo.me, a); demoRefresh(); resolve(r); return; }
      if (!ws || ws.readyState !== 1) { resolve({ ok: false, msg: 'Not connected' }); return; }
      const id = ++reqId; waiting[id] = resolve; ws.send(JSON.stringify({ t: 'act', id, a }));
      setTimeout(() => { if (waiting[id]) { delete waiting[id]; resolve({ ok: false, msg: 'No response, try again' }); } }, 10000);
    }).then((r) => { toast(T(r.msg || (r.ok ? 'Done' : 'Failed'), r.p), !r.ok); return r; });
  }
  async function http(method, url, body) {
    const tok = store.get('ecosim_admin');
    const r = await fetch(url, { method, headers: Object.assign({ 'Content-Type': 'application/json' }, tok ? { Authorization: 'Bearer ' + tok } : {}), body: body ? JSON.stringify(body) : undefined });
    const ct = r.headers.get('content-type') || ''; const data = ct.includes('json') ? await r.json() : await r.text();
    if (r.status === 401 && url.includes('/admin/') && !url.endsWith('/login')) { store.del('ecosim_admin'); go('adminLogin'); }
    if (!r.ok) throw new Error(T((data && data.error) || 'Request failed'));
    return data;
  }
  let adminCmd = async function (a) {
    if (MODE === 'demo') { const r = E.adminAct(S.demo.g, a, Date.now()); demoRefresh(); toast(T(r.msg, r.p), !r.ok); return r; }
    try { const r = await http('POST', '/api/admin/games/' + S.gameId + '/act', a); toast(T(r.msg || 'Done', r.p), r.ok === false); if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'refresh' })); return r; } catch (e) { toast(e.message, true); return { ok: false }; }
  }
  function go(screen) { if (S.screen !== screen) S.gear = false; S.screen = screen; render(); window.scrollTo(0, 0); }

  // ------------------------------------------------------------ events
  const H = {};
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || !app.contains(b) || b.tagName === 'FORM') return; const fn = H[b.dataset.do]; if (!fn) return; e.preventDefault(); fn(b, e); });
  document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-do]'); if (!f) return; e.preventDefault(); const fn = H[f.dataset.do]; if (fn) fn(f, e); });
  document.addEventListener('change', (e) => { const el = e.target; if (el.dataset && el.dataset.onchange && H[el.dataset.onchange]) H[el.dataset.onchange](el); });
  function vals(el) {
    const f = el.closest('form') || el; const o = {};
    f.querySelectorAll('[name]').forEach((i) => { if (i.type === 'radio') { if (i.checked) o[i.name] = i.value; } else if (i.type === 'checkbox') { const v = i.getAttribute('value'); if (v != null && v !== 'on') { o[i.name] = o[i.name] || []; if (i.checked) o[i.name].push(v); } else o[i.name] = i.checked; } else if (i.multiple) o[i.name] = Array.from(i.selectedOptions).map((x) => x.value); else o[i.name] = i.value; });
    Object.keys(o).forEach((k) => { if (typeof o[k] === 'string' && /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(o[k].trim())) o[k] = o[k].replace(/,/g, ''); });
    if (f !== el) Object.keys(f.dataset).forEach((k) => { if (k !== 'do') o[k] = f.dataset[k]; });
    Object.keys(el.dataset).forEach((k) => { if (k !== 'do' && k !== 'confirm') o[k] = el.dataset[k]; });
    return o;
  }
  H.tab = (b) => { S.tab = b.dataset.tab; render(); const el = b.dataset.scroll && document.getElementById(b.dataset.scroll); if (el) el.scrollIntoView({ behavior: 'smooth' }); else window.scrollTo(0, 0); };
  H.atab = (b) => { S.atab = b.dataset.tab; render(); window.scrollTo(0, 0); };
  H.act = (b) => { if (b.dataset.confirm && !ask(T(b.dataset.confirm))) return; const a = vals(b);
    if (a.type === 'startOrg' && S.view && S.view.firms && (!a.country || a.country === S.view.me.country)) { const comp = S.view.firms.filter((f) => f.ind === a.ind && f.kind !== 'inst' && !(S.view.me.late && f.system)); if (comp.length && !ask(T('There are already {n} businesses of this kind in your country: {l}. Customers buy from the cheapest seller, so you will compete with them. Do you still want to open this business? Choose Cancel to pick another kind of business.', { n: comp.length, l: comp.slice(0, 5).map((f) => f.name + (f.price ? ' (' + short(f.price) + ')' : '')).join(', ') }))) return; } if (a.json) { Object.assign(a, JSON.parse(a.json)); delete a.json; } delete a.goto; act(a).then((r) => { if (r.ok && b.closest('form')) b.closest('form').querySelectorAll('[data-clear]').forEach((i) => (i.value = '')); if (r.ok && b.dataset.goto) { S.tab = b.dataset.goto; render(); window.scrollTo(0, 0); } }); };
  H.inst = (b) => { if (b.dataset.confirm && !ask(T(b.dataset.confirm))) return; const a = vals(b); a.type = 'instAct'; act(a); };
  H.quiz = (b) => { const f = b.closest('form'); const n = +f.dataset.n; const ans = []; for (let i = 0; i < n; i++) { const c = f.querySelector('input[name="q' + i + '"]:checked'); ans.push(c ? +c.value : -1); } act({ type: 'answerQuiz', answers: ans }); };
  H.lang = (b) => { LANG = b.dataset.lang; store.set('ecosim_lang', LANG); if (S.view && S.screen === 'player' && !S.readOnly) act({ type: 'setLang', lang: LANG }); render(); };
  H.chatTo = (el) => { S.chatTo = el.value; render(); };
  H.aCountry = (el) => { S.aCountry = el.value; render(); };
  H.pickACountry = (el) => { S.aCountry = el.dataset.c; render(); };
  H.chartKey = (el) => { S.chartKey = el.value; render(); };
  // ------------------------------------------------------------ settings (gear) and theme
  function applyTheme() {
    const t = store.get('uc_theme') || 'system'; let dark = t === 'dark';
    if (t === 'system') { try { dark = window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { dark = false; } }
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'; document.documentElement.style.colorScheme = dark ? 'dark' : 'light dark'; // 'light dark' on the page root stops browsers (Edge on Windows) from darkening the light theme by themselves; the light look is set in the stylesheet document.documentElement.dataset.size = store.get('uc_size') || 'normal';
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#0b0f15' : '#12161d');
  }
  try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme); } catch (e) { /* old browsers */ }
  applyTheme();
  function settingsHtml() {
    const th = store.get('uc_theme') || 'system', sz = store.get('uc_size') || 'normal';
    const sb = (k, cur, items) => '<div class="seg">' + items.map(([v, l]) => '<button data-do="setPref" data-pref="' + k + '" data-v="' + v + '" class="' + (cur === v ? 'on' : '') + '">' + tx(l) + '</button>').join('') + '</div>';
    let h = '<h3>' + tx('Appearance') + '</h3>' + sb('uc_theme', th, [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]) + '<label>' + tx('Text size') + '</label>' + sb('uc_size', sz, [['normal', 'Normal'], ['large', 'Large']]) + '<h3>' + tx('Language') + '</h3>' + sb('lang', LANG, [['en', 'English'], ['sw', 'Kiswahili']]);
    h += '<h3>' + tx('Fix problems') + '</h3><button class="btn block alt" data-do="refresh">⟳ ' + tx('Refresh the app') + '</button><div class="small muted">' + tx('Reloads the app to clear delays or errors. Your progress is kept.') + '</div>';
    if (S.screen === 'player' && S.view && S.view.me && !S.readOnly) {
      const me = S.view.me;
      h += '<h3>' + tx('My citizen') + '</h3>' + (me.allowReset ? btn('Start afresh', { do: 'act', type: 'resetMe', confirm: 'Start afresh? Your job, companies, houses, savings, loans and qualifications are lost and you start again with the starting money. This cannot be undone.' }, 'bad block') + '<div class="small muted">' + tx('The administrator allows players to start again from the beginning.') + '</div>' : '<div class="small muted">' + tx('Starting afresh is turned off by the administrator.') + '</div>');
      if (S.view.final) h += '<div style="margin-top:8px">' + btn('📄 Download my report (PDF)', { do: 'pdfMe' }, 'gold block') + '</div>';
      h += '<h3>' + tx('Sign out') + '</h3>' + (MODE === 'demo' ? btn('Exit the demo', { do: 'exitDemo' }, 'alt block') : btn('Sign out (return later with your email and PIN)', { do: 'leaveGame' }, 'alt block') + '<div class="small muted">' + tx('Your progress is kept. To come back, choose Player, pick this simulation and use the same email and PIN, also while the simulation is running.') + '</div>');
    }
    if (S.screen === 'console' && S.admin && S.admin.cfg) {
      h += '<h3>' + tx('Administrator') + '</h3>' + (S.admin.report ? btn('📄 Download the report (PDF)', { do: 'pdfAdmin' }, 'gold block') + '<div style="height:8px"></div>' + btn('📊 Download scores (Excel)', { do: 'xlsScores' }, 'block') + '<div style="height:8px"></div>' : '') + (MODE === 'demo' ? btn('Exit the demo', { do: 'exitDemo' }, 'alt block') : btn('← My simulations', { do: 'backGames' }, 'alt block') + '<div style="height:8px"></div>' + btn('Sign out', { do: 'logout' }, 'alt block'));
      h += adminSettingsHtml(S.admin, 'g'); if (S.admin.clock && S.admin.clock.phase !== 'lobby') h += timeCard(S.admin).replace('<details class="card cc"', '<details class="cc"');
    }
    if (S.screen === 'games') h += '<h3>' + tx('Administrator') + '</h3>' + btn('Sign out', { do: 'logout' }, 'alt block');
    if (S.screen === 'watch') h += '<h3>' + tx('Viewer') + '</h3>' + btn(MODE === 'demo' ? 'Exit the demo' : 'Sign out', { do: MODE === 'demo' ? 'exitDemo' : 'viewerOut' }, 'alt block');
    return '<div class="overlay"><div class="overlay-bg" data-do="gear"></div><div class="sheet"><div class="sheeth"><b>⚙ ' + tx('Settings') + '</b><button class="tbtn" data-do="gear" aria-label="' + esc(T('Close')) + '">✕</button></div>' + h + '</div></div>';
  }
  function adminSettingsHtml(a, p) {
    const c = a.cfg; const ck = (n, l, on) => '<label class="chk"><input type="checkbox" name="' + n + '"' + (on ? ' checked' : '') + ' data-k="' + p + 'as-' + n + '"> ' + tx(l) + '</label>';
    const lobby = a.clock.phase === 'lobby' || a.clock.phase === 'setup'; const left = a.clock.timeLeft == null ? 0 : Math.round(a.clock.timeLeft / 60000);
    return '<h3>' + tx('Simulation settings') + '</h3><div class="small muted">' + tx('You can change these at any time, also while the simulation runs.') + '</div><form data-op="cfg">' + inp('title', 'Title', a.title, 'text', p + 'as-title') + '<div class="grid2"><div>' + inp('timeLeft', lobby ? 'Total time (minutes, 0 = no limit)' : 'Time left (minutes, 0 = no limit)', lobby ? c.durationMin : left, 'number', p + 'as-tl') + '</div><div>' + inp('secPerDay', 'One simulation day lasts (seconds, 1 to 60)', c.secPerDay || +(c.minutesPerYear * 60 / 360).toFixed(1), 'number', p + 'as-spd') + '</div><div>' + inp('startCash', 'Starting money for new players', c.startCash, 'number', p + 'as-sc') + '</div><div><label>' + tx('When a citizen dies') + '</label><select name="deathMode" data-k="' + p + 'as-dm">' + opt('heir', T('An heir continues'), c.deathMode) + opt('revive', T('Revived in hospital'), c.deathMode) + '</select></div></div>' +
      '<label>' + tx('Maximum players per country') + '</label><div class="grid3">' + a.cids.map((x) => '<div>' + inp('max_' + x, a.countries[x].name, a.countries[x].maxPlayers == null ? c.maxPerCountry : a.countries[x].maxPlayers, 'number', p + 'as-mx' + x) + '</div>').join('') + '</div>' +
      '<div class="grid2"><div><label>' + tx('Viewers') + '</label><select name="viewers" data-k="' + p + 'as-vw">' + opt('off', T('No viewers (players only)'), c.viewers || 'off') + opt('approve', T('Viewers welcome, after my approval'), c.viewers || 'off') + opt('open', T('Viewers welcome, no approval'), c.viewers || 'off') + '</select></div><div>' + inp('aiUntil', 'AI citizens leave on day (0 = never)', c.aiUntil || 0, 'number', p + 'as-au') + '</div></div>' +
      '<label>' + tx('How the winner is decided (weights in %)') + '</label><div class="grid4">' + [['sw_w', 'Wealth', 'w', 50], ['sw_h', 'Health', 'h', 20], ['sw_b', 'Wellbeing', 'b', 15], ['sw_s', 'Helping others', 's', 15]].map(([n, l, k, d0]) => '<div>' + inp(n, l, (c.scoreW || {})[k] != null ? c.scoreW[k] : d0, 'number', p + 'as-' + n) + '</div>').join('') + '</div>' +
      ck('approve', 'New players need my approval', c.approve !== false) + ck('citizenSupply', 'Citizens must supply services after the first week', !!c.citizenSupply) + ck('allowReset', 'Players may start afresh', !!c.allowReset) + ck('temptations', 'Random temptations', !!c.temptations) + ck('autopilot', 'Autopilot (random shocks)', !!c.autopilot) + ck('autoNames', 'Use owners\' names when my company-name list runs out (no notice to me)', !!c.autoNames) + ck('aiAuto', 'Approve requests for AI workers automatically (they still wait 3 days for a player)', !!c.aiAuto) +
      govBoxes(c.govProvide, p + 'as-') +
      btn('Save settings', { do: 'cmd' }, 'block gold') + '</form>' +
      aiPanelHtml(a, p);
  }
  H.gear = () => { S.gear = !S.gear; render(); };
  H.setPref = (b) => { const k = b.dataset.pref, v = b.dataset.v; if (k === 'lang') { H.lang({ dataset: { lang: v } }); return; } store.set(k, v); applyTheme(); render(); };
  // ------------------------------------------------------------ PDF reports (small built-in writer: A4, Helvetica, tables)
  function pdfMaker() {
    const W = 595, HH = 842, M = 46, CW = W - 2 * M; const pages = []; let ops = null, y = 0;
    const WIN = { '€': 128, '‚': 130, '„': 132, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151, '™': 153 };
    const SUB = { '≈': '~', '→': '->', '✓': 'v', '✗': 'x', '−': '-', '×': 'x', '·': '\u00b7' };
    const clean = (t) => String(t == null ? '' : t).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const enc = (t) => clean(t).replace(/[^\x20-\x7e]/g, (c) => { if (SUB[c]) c = SUB[c]; if (c.length > 1) return c; const k = c.charCodeAt(0); if (k < 128) return c; if (WIN[c]) return String.fromCharCode(WIN[c]); return k >= 160 && k <= 255 ? c : '?'; }).replace(/[\\()]/g, (c) => '\\' + c);
    const cw = (ch) => (/[0-9]/.test(ch) ? 0.556 : /[A-Z]/.test(ch) ? 0.667 : /[ il.,:;'|!]/.test(ch) ? 0.27 : /[mwMW]/.test(ch) ? 0.85 : 0.5);
    const wid = (t, sz, b) => { let w = 0; for (const ch of clean(t)) w += cw(ch); return w * sz * (b ? 1.06 : 1); };
    const page = () => { ops = []; pages.push(ops); y = HH - M; };
    const need = (h) => { if (!ops || y - h < M + 20) page(); };
    const text = (x, yy, t, sz, b, col) => ops.push((col || '0.08 0.1 0.13') + ' rg BT /' + (b ? 'F2' : 'F1') + ' ' + sz + ' Tf ' + x.toFixed(1) + ' ' + yy.toFixed(1) + ' Td (' + enc(t) + ') Tj ET');
    const wrap = (t, sz, w, b) => { const out = []; let cur = ''; clean(t).split(/\s+/).forEach((wd) => { const tt = cur ? cur + ' ' + wd : wd; if (wid(tt, sz, b) > w && cur) { out.push(cur); cur = wd; } else cur = tt; }); if (cur) out.push(cur); return out; };
    const fit = (t, sz, b, w) => { let s0 = clean(t); while (s0.length > 2 && wid(s0, sz, b) > w) s0 = s0.slice(0, -2); return s0 === clean(t) ? s0 : s0 + '…'; };
    return {
      // title band across the top of a page
      cover(t, sub, meta) { if (!ops || y < HH - M - 2) page(); ops.push('0.09 0.17 0.29 rg 0 ' + (HH - 128) + ' ' + W + ' 128 re f'); ops.push('0.88 0.65 0.15 rg 0 ' + (HH - 132) + ' ' + W + ' 4 re f'); text(M, HH - 50, 'UCHUMIKA SIMULATION', 9, true, '0.88 0.65 0.15'); wrap(t, 20, CW, true).slice(0, 2).forEach((ln, i) => text(M, HH - 76 - i * 22, ln, 20, true, '1 1 1')); if (sub) text(M, HH - 116, fit(sub, 9.5, false, CW), 9.5, false, '0.8 0.85 0.9'); y = HH - 150; if (meta) { this.p(meta, 8.5, '0.4 0.45 0.5'); } },
      h1(t) { need(60); y -= 8; ops.push('0.09 0.17 0.29 rg ' + M + ' ' + (y - 22) + ' ' + CW + ' 30 re f'); text(M + 10, y - 12, fit(t, 14, true, CW - 20), 14, true, '1 1 1'); y -= 34; },
      h2(t) { need(80); y -= 14; ops.push('0.9 0.93 0.97 rg ' + M + ' ' + (y - 6) + ' ' + CW + ' 20 re f'); ops.push('0.88 0.65 0.15 rg ' + M + ' ' + (y - 6) + ' 4 20 re f'); text(M + 12, y, t, 11.5, true, '0.09 0.17 0.29'); y -= 14; },
      // a row of highlighted figures
      boxes(items) { const n = items.length; const gap = 8; const bw = (CW - gap * (n - 1)) / n; need(52); y -= 48; items.forEach(([l, v, col], i) => { const x = M + i * (bw + gap); ops.push('0.96 0.97 0.98 rg ' + x + ' ' + y + ' ' + bw + ' 44 re f'); ops.push((col || '0.88 0.65 0.15') + ' rg ' + x + ' ' + y + ' ' + bw + ' 3 re f'); text(x + 7, y + 30, fit(l, 7.8, false, bw - 12), 7.8, false, '0.4 0.45 0.5'); text(x + 7, y + 12, fit(v, 12.5, true, bw - 12), 12.5, true, '0.09 0.17 0.29'); }); y -= 8; },
      // horizontal bars with a value out of 100
      bars(rows) { rows.forEach(([l, v]) => { need(16); y -= 15; text(M, y, fit(l, 9.5, false, 200), 9.5, false); const bx = M + 210, bwid = CW - 260; ops.push('0.9 0.92 0.94 rg ' + bx + ' ' + (y - 1) + ' ' + bwid + ' 8 re f'); ops.push('0.88 0.65 0.15 rg ' + bx + ' ' + (y - 1) + ' ' + (bwid * Math.max(0, Math.min(100, v)) / 100).toFixed(1) + ' 8 re f'); const t = String(Math.round(v)); text(M + CW - wid(t, 9.5, true), y, t, 9.5, true); }); y -= 6; },
      p(t, sz, col) { sz = sz || 10; wrap(t, sz, CW).forEach((ln) => { need(sz * 1.45); y -= sz * 1.45; text(M, y, ln, sz, false, col); }); y -= 3; },
      kv(rows) { rows.forEach(([k, v]) => { const kl = wrap(k, 10, 205, false); const vl = wrap(v, 10, CW - 215, true); const n = Math.max(kl.length, vl.length, 1); need(13 * n + 2); y -= 13; for (let i = 0; i < n; i++) { if (kl[i]) text(M, y - i * 13, kl[i], 10, false, '0.35 0.4 0.46'); if (vl[i]) text(M + 215, y - i * 13, vl[i], 10, true); } y -= 13 * (n - 1) + 2; }); y -= 4; },
      page() { page(); },
      keep(h) { need(h); },
      table(head, rows, widths, right) {
        const xs = []; let acc = M; widths.forEach((w) => { xs.push(acc); acc += w * CW; });
        const LH = 10.5, SZ = 8.6;
        const row = (cells, b, shade) => { const L = cells.map((c, i) => { const w = widths[i] * CW - 6; const ls = wrap(c, SZ, w, b); return ls.length ? ls.map((x) => fit(x, SZ, b, w)) : ['']; }); const n = Math.max(1, ...L.map((x) => x.length)); const hh = LH * n + 4.5; if (ops && y - hh - 1 < M + 20 && shade !== true) { page(); row(head, true, true); } need(hh + 1); if (shade) ops.push((shade === 'z' ? '0.97 0.975 0.98' : '0.86 0.9 0.95') + ' rg ' + M + ' ' + (y - hh) + ' ' + CW + ' ' + hh + ' re f'); y -= LH; L.forEach((ls, i) => ls.forEach((s0, k) => { const x = right && right[i] ? xs[i] + widths[i] * CW - 3 - wid(s0, SZ, b) : xs[i] + 3; text(x, y - k * LH, s0, SZ, b); })); y -= LH * (n - 1) + 4.5; if (!shade) ops.push('0.9 0.92 0.94 RG 0.3 w ' + M + ' ' + (y + 1) + ' m ' + (M + CW) + ' ' + (y + 1) + ' l S'); };
        if (y - 40 < M + 20) page();
        row(head, true, true); if (!rows.length) row(['–'], false, false); rows.forEach((r, i) => row(r, false, i % 2 ? 'z' : false));
        ops.push('0.78 0.82 0.86 RG 0.5 w ' + M + ' ' + (y - 5) + ' m ' + (M + CW) + ' ' + (y - 5) + ' l S'); y -= 6;
      },
      out(footer) {
        const objs = [null, null]; const add = (s) => { objs.push(s); return objs.length; };
        const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
        const kids = []; if (!pages.length) page();
        pages.forEach((o, i) => { ops = o; if (i > 0) { ops.push('0.88 0.65 0.15 rg ' + M + ' ' + (HH - 30) + ' ' + CW + ' 1 re f'); text(M, HH - 26, 'Uchumika Simulation', 7.5, true, '0.4 0.45 0.5'); } ops.push('0.85 0.88 0.9 rg ' + M + ' 38 ' + CW + ' 0.6 re f'); text(M, 26, footer || '', 8, false, '0.5 0.55 0.6'); const pn = (i + 1) + ' / ' + pages.length; text(W - M - wid(pn, 8), 26, pn, 8, false, '0.5 0.55 0.6');
          const st = o.join('\n'); const c = add('<< /Length ' + st.length + ' >>\nstream\n' + st + '\nendstream'); kids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + HH + '] /Resources << /Font << /F1 ' + f1 + ' 0 R /F2 ' + f2 + ' 0 R >> >> /Contents ' + c + ' 0 R >>')); });
        objs[0] = '<< /Type /Catalog /Pages 2 0 R >>'; objs[1] = '<< /Type /Pages /Kids [' + kids.map((k) => k + ' 0 R').join(' ') + '] /Count ' + kids.length + ' >>';
        let s0 = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n'; const offs = [];
        objs.forEach((o, i) => { offs.push(s0.length); s0 += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
        const xref = s0.length; s0 += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + offs.map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
        const b = new Uint8Array(s0.length); for (let i = 0; i < s0.length; i++) b[i] = s0.charCodeAt(i) & 255; return b;
      },
    };
  }
  async function saveFile(name, bytes, mime) {
    const bg = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Background;
    if (bg && bg.saveFile) {
      let bin = ''; for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
      try { const r = await bg.saveFile({ name, mime, data: btoa(bin) }); toast(T(r && r.downloads ? 'Saved in Downloads: {f}' : 'Report ready: {f}', { f: name })); return; } catch (e) { /* fall back to a browser download */ }
    }
    const u = URL.createObjectURL(new Blob([bytes], { type: mime })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 5000);
    toast(T('Downloading {f}', { f: name }));
  }
  const fileSafe = (t) => String(t || 'report').replace(/[^A-Za-z0-9 _.-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'report';
  const growth = (L, F0) => (L && F0 && F0.real ? pct((L.real / F0.real - 1) * 100) : '–');
  function dossierPdf(d, x, o) {
    o = o || {}; const ng = (n) => (n ? fmt(-n) : '0'); const cur = x.currency; const M2 = (n) => fmt(n) + ' ' + cur; const grey = '0.4 0.45 0.5'; const st = (k) => T(k);
    const sc = x.score || null; const W = x.weights || { w: 50, h: 20, b: 15, s: 15 };
    d.boxes([[T('Final score'), sc ? sc.total + ' / 100' : '–'], [T('Rank'), o.rankShort || o.rank || '–'], [T('Net worth'), short(x.netWorth) + ' ' + cur], [T('Life'), String(x.lives)]]);
    if (sc) { d.h2(T('Score (decides the winner)')); d.bars([[T('Wealth (net worth)') + ' · ' + W.w + '%', sc.wealth], [T('Health') + ' · ' + W.h + '%', sc.health], [T('Wellbeing') + ' · ' + W.b + '%', sc.wellbeing], [T('Helping others') + ' · ' + W.s + '%', sc.social]]); if (sc.penalty) d.p(T('Penalty for crimes and long breaks: −{x}', { x: sc.penalty }), 9, '0.7 0.2 0.2');
      d.kv([[T('Given to relatives'), M2(x.givenFam || 0)], [T('Given to citizens in need'), M2(x.givenNeedy || 0)], [T('Total given to others'), M2(x.given || 0) + (x.earned ? ' (' + (100 * (x.given || 0) / x.earned).toFixed(1) + '% ' + T('of income') + ')' : '')], [T('Requests from relatives answered'), x.helpAsk ? x.helpYes + ' / ' + x.helpAsk : '–'], [T('Total income over the game'), M2(x.earned || 0)]]); }
    d.h2(T('Citizen'));
    d.kv([[T('Name'), x.name], [T('Email'), x.email || '–'], [T('Mobile number'), x.phone || '–'], [T('Country'), x.country + ' (' + cur + ')' + (x.citizen && x.citizen !== x.country ? ' · ' + T('citizen of {c}', { c: x.citizen }) : '')], [T('Role at the end'), T(x.role)], [T('Qualification'), T(x.qual)], [T('Life'), x.lives === 1 ? T('First life (never died)') : T('Life {n}: died {d} time(s) and continued as the heir', { n: x.lives, d: x.deaths })]]);
    d.h2(T('Net worth'));
    d.kv([[T('Rank'), o.rank || '–'], [T('Net worth at the end'), M2(x.netWorth)], [T('Highest net worth'), M2(x.nwMax) + ' (' + dayLabel(x.nwMaxD) + ')'], [T('Lowest net worth'), M2(x.nwMin) + ' (' + dayLabel(x.nwMinD) + ')'], [T('Wallet'), M2(x.cash)], [T('In bank'), M2(x.deposit)], [T('Debts'), M2(x.debt)], [T('Student loan owed'), M2(x.heslb)], [T('Income last month'), M2(x.incomeM)], [T('Spending last month'), M2(x.spentM)], [T('Health'), x.health + '/100'], [T('Wellbeing'), x.wellbeing + '/100'], [T('Days on a break'), String(x.restDays)], [T('Criminal record'), x.crimes.length ? x.crimes.map((c) => T(c.crime)).join(', ') : T('None')]]);
    d.p(T('Net worth = cash and savings + the value of companies, shares, bonds and houses − loans and debts.'), 8.5, grey);
    d.h2(T('Businesses'));
    if (!x.companies.length) d.p(T('No businesses.'), 9.5);
    x.companies.forEach((c) => {
      d.keep(130); d.p(c.name + ' · ' + T(c.ind) + ' · ' + T(c.legal) + ' · ' + c.country + ' · ' + T('opened {d}', { d: dayLabel(c.opened) }) + (c.open ? '' : ' · ' + T('closed') + (c.closed ? ': ' + T(c.closed) : '')), 10);
      const L = c.last;
      d.table([T('Last month'), T('Amount'), T('Whole game'), T('Amount')], [
        [T('Sales'), L ? fmt(L.rev) : '–', T('Months of accounts'), String(c.cum.months)],
        [T('Inputs, rent and utilities'), L ? ng(L.inputs) : '–', T('Total sales'), fmt(c.cum.rev)],
        [T('Salaries'), L ? ng(L.wages) : '–', T('Total profit after tax'), fmt(c.cum.net)],
        [T('Depreciation and interest'), L ? ng(L.dep + L.interest) : '–', T('Capital put in'), fmt(c.capIn)],
        [T('Tax'), L ? ng(L.tax) : '–', T('Dividends and payouts taken out'), fmt(c.divPaid)],
        [T('Profit after tax'), L ? fmt(L.net) : '–', T('Value of the company now'), fmt(c.equity)],
      ], [0.3, 0.18, 0.34, 0.18], [0, 1, 0, 1]);
      d.p(T('Result over the whole game: {r} of {x} {c} (value now + money taken out − capital put in).', { r: T(c.result >= 0 ? 'profit' : 'loss'), x: fmt(Math.abs(c.result)), c: c.currency }), 9.5);
    });
    d.h2(T('Jobs'));
    const jr = []; if (x.job) jr.push([T(x.job.title) + (x.job.roles.length > 1 ? ' (+' + (x.job.roles.length - 1) + ')' : ''), x.job.org, dayLabel(x.job.since) + ' –', fmt(x.job.wage), fmt(x.job.earned), fmt(x.job.commute)]);
    x.jobs.slice().reverse().forEach((j) => jr.push([T(j.title), j.org, dayLabel(j.since) + ' – ' + dayLabel(j.until), fmt(j.wage), fmt(j.earned), fmt(j.commute)]));
    d.table([T('Job'), T('Employer'), T('Period'), T('Salary / month'), T('Earned (after tax)'), T('Transport')], jr, [0.2, 0.2, 0.18, 0.14, 0.15, 0.13], [0, 0, 0, 1, 1, 1]);
    d.keep(70); d.p(T('Job applications'), 9.5);
    d.table([T('Day'), T('Job'), T('Employer'), T('Salary'), T('Result'), T('Interview')], x.apps.slice().reverse().map((a) => [dayLabel(a.d), T(a.t), a.o, fmt(a.w), T(a.st), a.iv != null ? a.iv + '%' : '–']), [0.14, 0.24, 0.22, 0.14, 0.14, 0.12], [0, 0, 0, 1, 0, 1]);
    d.h2(T('Education'));
    d.kv([[T('Highest qualification'), T(x.edu.qual) + (x.edu.gpa != null ? ' · ' + T('GPA') + ' ' + x.edu.gpa + '%' : '')], [T('Primary school examination (PSLE)'), x.edu.school.psle != null ? x.edu.school.psle + '%' : '–'], [T('Secondary school examination (CSEE)'), x.edu.school.csee != null ? x.edu.school.csee + '%' : '–'], [T('Studying at the end'), x.edu.study ? T(x.edu.study.level) + ' ' + T(x.edu.study.field) + (x.edu.study.exams.length ? ' · ' + T('exams') + ': ' + x.edu.study.exams.join('%, ') + '%' : '') : '–']]);
    if (x.edu.awards.length) d.table([T('Award'), T('Field'), T('Class'), T('Score'), T('Day')], x.edu.awards.map((a) => [T(a.level) + (a.forged ? ' (' + T('forged') + ')' : ''), T(a.field), T(a.cls), a.gpa + '%', dayLabel(a.d)]), [0.26, 0.26, 0.2, 0.12, 0.16], [0, 0, 0, 1, 0]);
    if (x.edu.log.length) d.table([T('Day'), T('Education history')], x.edu.log.slice().reverse().map((e) => [dayLabel(e.d), T(e.t, e.p)]), [0.16, 0.84], [0, 0]);
    d.h2(T('Temptations and decisions'));
    d.table([T('Day'), T('Temptation'), T('Amount'), T('Decision')], x.temptations.slice().reverse().map((t) => [dayLabel(t.d), T(t.name), fmt(t.amount), T(t.st)]), [0.16, 0.44, 0.18, 0.22], [0, 0, 1, 0]);
    if (x.loans.length) { d.p(T('Loans'), 9.5); d.table([T('Bank'), T('Borrowed'), T('Still owed'), T('Status')], x.loans.map((l) => [l.bank, fmt(l.principal), fmt(l.balance), T(l.status)]), [0.4, 0.2, 0.2, 0.2], [0, 1, 1, 0]); }
  }
  function playerPdf(v) {
    const F = v.final, me = v.me, C = v.country; const d = pdfMaker(); const cur = C.currency; const grey = '0.4 0.45 0.5';
    d.cover(T('Final report of {n}', { n: me.name }), F.title + ' · ' + T('Simulation name') + ': ' + F.name + ' · ' + T('{y} simulation years', { y: F.years }) + ' · ' + new Date(F.endedAt || Date.now()).toLocaleDateString());
    if (F.dossier) dossierPdf(d, F.dossier, { rank: F.rank ? F.rank + ' / ' + F.of + ' · ' + F.country : null });
    const M30 = (me.flows || {}).month || { i: {}, o: {} }; const ent = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, 12);
    const ii = ent(M30.i), oo = ent(M30.o); const n = Math.max(ii.length, oo.length); const rows = [];
    for (let i = 0; i < n; i++) rows.push([ii[i] ? T(ii[i][0]) : '', ii[i] ? fmt(ii[i][1]) : '', oo[i] ? T(oo[i][0]) : '', oo[i] ? fmt(oo[i][1]) : '']);
    d.h2(T('Income and spending in the last 30 days')); d.table([T('Income'), T('Amount'), T('Spending'), T('Amount')], rows, [0.32, 0.18, 0.32, 0.18], [0, 1, 0, 1]);
    d.h2(T('Countries'));
    d.table([T('Rank'), T('Country'), T('Score'), T('Inflation'), T('Unemployment'), T('Health')], F.ranking.map((c, i) => [String(i + 1), c.name, String(c.score), pct((c.last || {}).infl), pct((c.last || {}).unemp), String((c.last || {}).health != null ? c.last.health : '–')]), [0.08, 0.32, 0.12, 0.16, 0.16, 0.16], [0, 0, 1, 1, 1, 1]);
    d.p(T('Real GDP growth in {c} over the simulation: {g}.', { c: F.country, g: growth(F.last, F.first) }), 9);
    d.h2(T('Top citizens of {c}', { c: F.country }));
    d.table(['#', T('Name'), T('Role'), T('Score'), T('Net worth'), T('Health'), T('Life')], F.top.map((x, i) => [String(i + 1), x.name, T(x.role), x.score != null ? String(x.score) : '–', fmt(x.wealth), String(x.health), String(x.lives || 1)]), [0.06, 0.24, 0.3, 0.1, 0.14, 0.08, 0.08], [0, 0, 0, 1, 1, 1, 1]);
    return d.out('Uchumika Simulation · ' + F.name + ' · ' + me.name);
  }
  function adminPdf(a, extra) {
    const r = a.report; const d = pdfMaker(); const grey = '0.4 0.45 0.5'; extra = extra || {};
    d.cover(T(a.clock.phase === 'ended' ? 'Final report' : 'Progress report'), a.title + ' · ' + T('Simulation name') + ': ' + a.name + ' · ' + T('{y} simulation years', { y: r.years }) + ' · ' + new Date().toLocaleDateString());
    const rk0 = (extra.ranking || []).filter((p) => !p.isBot); const win = rk0[0]; const tw = r.countries[r.ranking[0]];
    d.boxes([[T('Winning country'), tw ? tw.name : '–'], [T('Best player'), win ? win.name : '–'], [T('Best score'), win ? win.score + ' / 100' : '–'], [T('Players'), String(rk0.length)]]);
    const Wt = r.weights || { w: 50, h: 20, b: 15, s: 15 };
    d.p(T('Players are ranked by a score out of 100: wealth (net worth) {a}%, health {b}%, wellbeing {c}% and helping others {e}%, minus penalties for crimes and long breaks.', { a: Wt.w, b: Wt.h, c: Wt.b, e: Wt.s }), 9, grey);
    d.h2(T('Country ranking'));
    d.table([T('Rank'), T('Country'), T('Score'), T('Real GDP growth'), T('Inflation'), T('Unemployment'), T('Players')], r.ranking.map((c, i) => { const X = r.countries[c]; return [String(i + 1), X.name, String(X.score.total), growth(X.last, X.first), pct((X.last || {}).infl), pct((X.last || {}).unemp), X.humans + ' + ' + (X.players - X.humans) + ' AI']; }), [0.07, 0.23, 0.1, 0.16, 0.13, 0.16, 0.15], [0, 0, 1, 1, 1, 1, 1]);
    const names = { growth: 'Real GDP growth', inflation: 'Inflation near target', employment: 'Employment', currency: 'Currency strength', debt: 'Public debt', human: 'Education', health: 'Health', wellbeing: 'Wellbeing', equality: 'Equality', lawOrder: 'Law and order' };
    const W0 = r.countries[r.ranking[0]].score.weights; const parts = Object.keys(W0).filter((k) => W0[k] > 0);
    d.h2(T('Score breakdown'));
    const wd = 0.6 / Math.max(1, r.ranking.length);
    d.table([T('Component'), T('Weight')].concat(r.ranking.map((c) => r.countries[c].name)), parts.map((k) => [T(names[k] || k), String(W0[k])].concat(r.ranking.map((c) => fmt(r.countries[c].score.parts[k], 0)))), [0.3, 0.1].concat(r.ranking.map(() => wd)), [0, 1].concat(r.ranking.map(() => 1)));
    r.ranking.forEach((c) => {
      const X = r.countries[c];
      d.h2(T('Top citizens of {c}', { c: X.name }));
      d.table(['#', T('Name'), T('Role'), T('Score'), T('Net worth'), T('Health'), T('Wellbeing'), T('Given'), T('Life')], X.top.slice(0, 20).map((p, i) => [String(i + 1), p.name + (p.isBot ? '' : ' *'), T(p.role), p.score != null ? String(p.score) : '–', fmt(p.wealth), String(p.health), String((p.parts || {}).wellbeing != null ? p.parts.wellbeing : '–'), fmt(p.given || 0), String(p.lives || 1)]), [0.05, 0.17, 0.2, 0.08, 0.13, 0.08, 0.1, 0.12, 0.07], [0, 0, 0, 1, 1, 1, 1, 1, 1]);
    });
    d.p(T('* real player.'), 8, grey);
    const rk = (extra.ranking || []).filter((p) => !p.isBot); const ds = extra.dossiers || {};
    if (rk.length) {
      d.h2(T('All players ranked by score'));
      d.table(['#', T('Name'), T('Country'), T('Score'), T('Wealth'), T('Health'), T('Wellbeing'), T('Helping'), T('Net worth'), T('Life')], rk.map((p, i) => [String(i + 1), p.name, p.country, String(p.score), String(p.parts.wealth), String(p.parts.health), String(p.parts.wellbeing), String(p.parts.social), fmt(p.netWorth), String(p.lives)]), [0.05, 0.2, 0.12, 0.08, 0.09, 0.08, 0.1, 0.09, 0.13, 0.06], [0, 0, 0, 1, 1, 1, 1, 1, 1, 1]);
      d.h2(T('Wealth and businesses'));
      d.table(['#', T('Name'), T('Highest net worth'), T('Lowest net worth'), T('Income over the game'), T('Given to others'), T('Businesses')], rk.map((p, i) => [String(i + 1), p.name, fmt(p.nwMax), fmt(p.nwMin), fmt(p.earned), fmt(p.given), String(p.businesses)]), [0.05, 0.23, 0.15, 0.15, 0.16, 0.14, 0.12], [0, 0, 1, 1, 1, 1, 1]);
      rk.forEach((p, i) => { const x = ds[p.id]; if (!x) return; d.page(); d.h1(T('Individual report {n} of {m}: {p}', { n: i + 1, m: rk.length, p: p.name }) + ' · ' + p.country); dossierPdf(d, x, { rank: (i + 1) + ' / ' + rk.length + ' (' + T('all countries') + ')', rankShort: (i + 1) + ' / ' + rk.length }); });
    }
    return d.out('Uchumika Simulation · ' + a.name);
  }
  H.pdfMe = () => { const v = S.view; if (!v || !v.final) { toast(T('The report is ready when the simulation ends.'), true); return; } try { saveFile('Uchumika-report-' + fileSafe(v.me.name) + '.pdf', playerPdf(v), 'application/pdf'); } catch (e) { toast(T('Failed') + ': ' + e.message, true); } };
  // everyone's individual report and the ranking (computed where the simulation runs)
  async function allDossiers() {
    if (MODE === 'demo') return { dossiers: E.dossiers(S.demo.g), ranking: E.ranking(S.demo.g) };
    if (MODE === 'cloud' && S.host) return { dossiers: E.dossiers(S.host.g), ranking: E.ranking(S.host.g) };
    return http('GET', '/api/admin/games/' + S.gameId + '/dossiers');
  }
  H.pdfAdmin = async () => { const a = S.admin; if (!a || !a.report) { toast(T('The report is available after the simulation starts.'), true); return; } try { toast(T('Preparing the report…')); const x = await allDossiers(); saveFile('Uchumika-' + fileSafe(a.name) + '-report.pdf', adminPdf(a, x), 'application/pdf'); } catch (e) { toast(T('Failed') + ': ' + e.message, true); } };
  H.xlsScores = async () => { const a = S.admin; if (!a || a.clock.phase === 'lobby') { toast(T('Scores are available after the simulation starts.'), true); return; } try { const x = await allDossiers(); saveFile('Uchumika-' + fileSafe(a.name) + '-scores.xlsx', scoresXlsx(a, x.ranking, x.dossiers), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (e) { toast(T('Failed') + ': ' + e.message, true); } };
  // ---- small Excel (.xlsx) writer: one or more sheets, bold header, numbers with thousands separators
  function xlsxMaker(sheets) {
    const enc = new TextEncoder(); const esx = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
    const col = (i) => { let s0 = ''; i += 1; while (i > 0) { const m = (i - 1) % 26; s0 = String.fromCharCode(65 + m) + s0; i = Math.floor((i - 1) / 26); } return s0; };
    const sheetXml = (sh) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + sh.widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' +
      sh.rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((v, ci) => { const ref = col(ci) + (ri + 1); if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '" s="' + (ri === 0 ? 1 : Number.isInteger(v) && Math.abs(v) >= 1000 ? 2 : 0) + '"><v>' + v + '</v></c>'; return '<c r="' + ref + '" t="inlineStr" s="' + (ri === 0 ? 1 : 0) + '"><is><t xml:space="preserve">' + esx(v) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData><autoFilter ref="A1:' + col(sh.rows[0].length - 1) + sh.rows.length + '"/></worksheet>';
    const files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((sh, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((sh, i) => '<sheet name="' + esx(sh.name).slice(0, 31) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((sh, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF4"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'],
    ].concat(sheets.map((sh, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(sh)]));
    // zip (stored, no compression)
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const parts = []; const central = []; let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255]; const u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    files.forEach(([name, txt]) => { const nb = enc.encode(name); const data = enc.encode(txt); const c = crc(data);
      const head = new Uint8Array([].concat([0x50, 0x4b, 3, 4], u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nb.length), u16(0)));
      parts.push(head, nb, data);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nb.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nb);
      off += head.length + nb.length + data.length; });
    const cdSize = central.reduce((t, b) => t + b.length, 0);
    const end = new Uint8Array([].concat([0x50, 0x4b, 5, 6], u16(0), u16(0), u16(files.length), u16(files.length), u32(cdSize), u32(off), u16(0)));
    const all = parts.concat(central, [end]); const total = all.reduce((t, b) => t + b.length, 0); const out = new Uint8Array(total); let p0 = 0; all.forEach((b) => { out.set(b, p0); p0 += b.length; }); return out;
  }
  function scoresXlsx(a, ranking, dos) {
    const pl = (ranking || []).filter((p) => !p.isBot); dos = dos || {};
    const rows = [[T('Rank'), T('Name'), T('Country'), T('Citizen of'), T('Email'), T('Mobile number'), T('Final score'), T('Wealth score'), T('Health'), T('Wellbeing'), T('Helping others score'), T('Penalty'), T('Net worth'), T('Highest net worth'), T('Lowest net worth'), T('Wallet'), T('In bank'), T('Income over the game'), T('Given to relatives'), T('Given to citizens in need'), T('Total given'), T('Businesses'), T('Life'), T('Role'), T('Qualification'), T('Criminal record'), T('Days on a break')]]
      .concat(pl.map((p, i) => [i + 1, p.name, p.country, p.citizen || '', p.email || '', p.phone || '', p.score, p.parts.wealth, p.parts.health, p.parts.wellbeing, p.parts.social, p.parts.penalty, p.netWorth, p.nwMax, p.nwMin, p.cash, p.deposit, p.earned, p.givenFam, p.givenNeedy, p.given, p.businesses, p.lives, T(p.role), T(p.qual), p.record, p.restDays]));
    const sheets = [{ name: T('Scores'), widths: [6, 24, 12, 12, 26, 15, 10, 10, 8, 10, 12, 8, 15, 15, 15, 13, 13, 15, 13, 13, 13, 10, 6, 30, 24, 9, 9], rows }];
    const W = (a.report || {}).weights || (a.cfg || {}).scoreW || { w: 50, h: 20, b: 15, s: 15 };
    sheets.push({ name: T('How the score works'), widths: [34, 12, 70], rows: [[T('Part'), T('Weight %'), T('How it is measured')], [T('Wealth (net worth)'), W.w, T('Net worth compared with the richest player, on a log scale (0 to 100)')], [T('Health'), W.h, T('Health at the end (0 to 100)')], [T('Wellbeing'), W.b, T('Wellbeing at the end (0 to 100)')], [T('Helping others'), W.s, T('Share of income given to relatives and people in need (5% or more gives full marks) and how often relatives were helped when they asked')], [T('Penalty'), '', T('5 points per crime (at most 20) and long breaks')]] });
    const biz = [[T('Player'), T('Rank'), T('Business'), T('Industry'), T('Country'), T('Status'), T('Opened (day)'), T('Months of accounts'), T('Total sales'), T('Total profit after tax'), T('Capital put in'), T('Taken out'), T('Value now'), T('Result (profit or loss)'), T('Employees'), T('Last month sales'), T('Last month profit after tax')]];
    pl.forEach((p, i) => { const x = dos[p.id]; if (!x) return; x.companies.forEach((c) => biz.push([p.name, i + 1, c.name, T(c.ind), c.country, T(c.open ? 'open' : 'closed'), c.opened, c.cum.months, c.cum.rev, c.cum.net, c.capIn, c.divPaid, c.equity, c.result, c.staff, c.last ? c.last.rev : '', c.last ? c.last.net : ''])); });
    if (biz.length > 1) sheets.push({ name: T('Businesses'), widths: [22, 6, 26, 20, 12, 9, 10, 10, 14, 14, 14, 13, 13, 14, 9, 14, 14], rows: biz });
    const edu = [[T('Player'), T('Rank'), T('Qualification'), T('GPA %'), T('PSLE %'), T('CSEE %'), T('Studying at the end'), T('Job at the end'), T('Employer'), T('Salary'), T('Job applications'), T('Temptations received'), T('Temptations accepted')]];
    pl.forEach((p, i) => { const x = dos[p.id]; if (!x) return; edu.push([p.name, i + 1, T(x.edu.qual), x.edu.gpa != null ? x.edu.gpa : '', x.edu.school.psle != null ? x.edu.school.psle : '', x.edu.school.csee != null ? x.edu.school.csee : '', x.edu.study ? T(x.edu.study.level) + ' ' + T(x.edu.study.field) : '', x.job ? T(x.job.title) : '', x.job ? x.job.org : '', x.job ? x.job.wage : '', x.apps.length, x.temptations.length, x.temptations.filter((t) => t.st === 'accepted').length]); });
    if (edu.length > 1) sheets.push({ name: T('Education and work'), widths: [22, 6, 26, 8, 8, 8, 26, 24, 22, 12, 10, 10, 10], rows: edu });
    const r = a.report; if (r && r.ranking) sheets.push({ name: T('Countries'), widths: [7, 18, 10, 14, 12, 14, 10, 10], rows: [[T('Rank'), T('Country'), T('Score'), T('Real GDP growth'), T('Inflation'), T('Unemployment'), T('Players'), T('AI citizens')]].concat(r.ranking.map((c, i) => { const X = r.countries[c]; return [i + 1, X.name, X.score.total, X.score.growth, (X.last || {}).infl != null ? X.last.infl : '', (X.last || {}).unemp != null ? X.last.unemp : '', X.humans, X.players - X.humans]; })) });
    return xlsxMaker(sheets);
  }
  H.exitDemo = () => {
    if (S.demo) clearInterval(S.demo.timer); S.demo = null; S.view = null; S.admin = null; S.gear = false;
    if (/\/demo\//.test(location.pathname)) { location.href = '../index.html'; return; }
    if (/[?&]demo=1/.test(location.search)) { location.href = '/' + (DESK ? '?desktop=1' : ''); return; }
    go('demoStart');
  };
  function endedCard(v) {
    const F = v.final; if (!F) return '';
    const R = F.me || {};
    return card('🏁 ' + tx('The simulation is over'), '<div class="grid3">' + stat('Rank', F.rank ? F.rank + ' / ' + F.of : '–') + stat('Score', R.score != null ? R.score + '/100' : '–') + stat('Net worth', short(R.wealth)) + stat('Highest', short(R.nwMax != null ? R.nwMax : R.wealth)) + '</div><div class="small">' + tx('Lowest net worth {x}', { x: short(R.nwMin != null ? R.nwMin : R.wealth) }) + (R.lives > 1 ? ' · ' + tx('life {n}', { n: R.lives }) : '') + '</div><div class="small muted" style="margin-top:6px">' + tx('{c} finished number {r} of {n} countries.', { c: F.country, r: (F.ranking.findIndex((x) => x.name === F.country) + 1) || 1, n: F.ranking.length }) + '</div><button class="btn block gold" style="margin-top:8px" data-do="pdfMe">📄 ' + tx('Download my report (PDF)') + '</button>', 'call');
  }
  H.refresh = () => { toast(T('Refreshing…')); if (MODE === 'demo') { setTimeout(() => { S.gear = false; render(); }, 200); return; } setTimeout(() => location.reload(), 300); };


  // ------------------------------------------------------------ chart
  // charts: lines are drawn in a stretched SVG, labels are HTML so they stay readable and never get cut off
  function chart(series, opt) {
    opt = opt || {}; const Ht = opt.h || 140, XB = 22;
    const pts = series.flatMap((se) => se.pts.filter((p) => isFinite(p[1])));
    if (!pts.length) return '<div class="muted small">' + tx('Not enough data yet.') + '</div>';
    let x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0])), y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
    if (opt.zero) { y0 = Math.min(0, y0); y1 = Math.max(0, y1); }
    const big = Math.max(Math.abs(y0), Math.abs(y1)); const minR = Math.max(big * 0.04, opt.fmt ? 1 : 1e-6);
    if (y1 - y0 < minR) { const c = (y0 + y1) / 2; y0 = c - minR / 2; y1 = c + minR / 2; if (opt.zero && y0 < 0 && Math.min(...pts.map((p) => p[1])) >= 0) { y1 -= y0; y0 = 0; } }
    const pad = (y1 - y0) * 0.08; y0 -= pad; y1 += pad; if (x1 === x0) { x0 -= 1; x1 += 1; }
    const rg = y1 - y0; const dec = rg < 0.06 ? 3 : rg < 0.6 ? 2 : rg < 6 ? 1 : 0;
    const lab = (v) => { v = Math.abs(v) < 1e-9 ? 0 : v; return opt.fmt ? opt.fmt(v, dec) : (Math.abs(big) >= 1e4 ? short(v) : fmt(v, dec)); };
    const ticks = [0, 1, 2, 3].map((i) => y0 + rg * i / 3); const labs = ticks.map(lab);
    const lw = Math.max(...labs.map((l) => String(l).length)) * 6.6 + 10;
    const PX = (x) => (x - x0) / (x1 - x0) * 100, PY = (y) => (1 - (y - y0) / rg) * 100;
    let g = '';
    ticks.forEach((v) => { const y = PY(v).toFixed(2); g += '<line x1="0" x2="100" y1="' + y + '" y2="' + y + '" class="cg" vector-effect="non-scaling-stroke"/>'; });
    if (opt.zero && y0 < 0 && y1 > 0) g += '<line x1="0" x2="100" y1="' + PY(0).toFixed(2) + '" y2="' + PY(0).toFixed(2) + '" class="cz" vector-effect="non-scaling-stroke"/>';
    let dots = '';
    series.forEach((se) => { const p = se.pts.filter((q) => isFinite(q[1])); if (p.length >= 2) g += '<polyline fill="none" stroke="' + se.color + '" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="' + p.map((q) => PX(q[0]).toFixed(2) + ',' + PY(q[1]).toFixed(2)).join(' ') + '"/>'; if (p.length) { const q = p[p.length - 1]; dots += '<i class="cdot" style="left:' + PX(q[0]).toFixed(2) + '%;top:' + PY(q[1]).toFixed(2) + '%;background:' + se.color + '"></i>'; } });
    const yrs = (x1 - x0) / 360; const step = yrs > 12 ? 4 : yrs > 6 ? 2 : 1; let xl = '';
    for (let d = Math.ceil(x0 / 360 / step) * step * 360; d <= x1; d += 360 * step) xl += '<span style="left:' + PX(d).toFixed(2) + '%">' + T('Y') + (d / 360 + 1) + '</span>';
    if (!xl) xl = '<span style="left:0%;transform:none">' + dayLabel(Math.round(x0)) + '</span>';
    let h = '<div class="chartw" style="height:' + Ht + 'px"><div class="chy" style="width:' + lw + 'px;bottom:' + XB + 'px">' + labs.map((l, i) => '<span style="top:' + PY(ticks[i]).toFixed(2) + '%">' + esc(l) + '</span>').join('') + '</div><div class="chp" style="left:' + lw + 'px;bottom:' + XB + 'px"><svg viewBox="0 0 100 100" preserveAspectRatio="none">' + g + '</svg>' + dots + '</div><div class="chx" style="left:' + lw + 'px">' + xl + '</div></div>';
    if (series.length > 1 || opt.legend) h += '<div class="legend">' + series.map((se) => '<span><i style="background:' + se.color + '"></i>' + esc(se.name) + '</span>').join('') + '</div>';
    return h;
  }
  const thin = (h, max) => { if (h.length <= max) return h; const k = Math.ceil(h.length / max); return h.filter((_, i) => i % k === 0 || i === h.length - 1); };
  function multiChart(countries, key, title, opt) { return '<div class="card"><h2>' + tx(title) + '</h2>' + chart(countries.map((c) => ({ name: c.name, color: cColor(c.id), pts: thin(c.hist, 160).map((h) => [h.d, h[key]]) })), opt) + '</div>'; }

  // ------------------------------------------------------------ shared UI bits
  function langSwitch() { return '<span class="langsw">' + ['en', 'sw'].map((l) => '<button data-do="lang" data-lang="' + l + '" class="' + (LANG === l ? 'on' : '') + '">' + (l === 'en' ? 'EN' : 'SW') + '</button>').join('') + '</span>'; }
  function topBar(title, sub, clock, color) {
    let ck = '';
    if (clock) {
      if (clock.phase === 'lobby') ck = '<b>' + tx('Lobby') + '</b>' + tx('waiting to start');
      else if (clock.phase === 'setup') ck = '<b>' + dur(clock.setupLeft) + '</b>' + tx('first decision');
      else if (clock.phase === 'paused') ck = '<b>' + tx('Paused') + '</b>' + dayLabel(clock.day);
      else if (clock.phase === 'ended') ck = '<b>' + tx('Simulation over') + '</b>' + dayLabel(clock.day);
      else ck = '<b>' + dayLabel(clock.day) + '</b><span class="tl">' + (clock.timeLeft == null ? tx('no time limit') : dur(clock.timeLeft) + ' ' + T('left')) + '</span>';
    }
    return '<div class="top"><div class="row1">' + (color ? '<div class="flag" style="background:' + color + '"></div>' : '') + '<div class="grow"><h1>' + esc(title) + '</h1><div class="sub">' + esc(sub || '') + '</div></div><div class="clock">' + ck + '</div>' + langSwitch() + '<button class="tbtn" data-do="refresh" title="' + esc(T('Refresh the app')) + '" aria-label="' + esc(T('Refresh the app')) + '">⟳</button><button class="tbtn" data-do="gear" title="' + esc(T('Settings')) + '" aria-label="' + esc(T('Settings')) + '">⚙</button></div></div>';
  }
  const stat = (k, v, sub) => '<div class="stat"><div class="k">' + tx(k) + '</div><div class="v">' + v + (sub ? ' <small>' + esc(sub) + '</small>' : '') + '</div></div>';
  const bar = (v, max, good) => { const p = Math.max(0, Math.min(100, v / (max || 100) * 100)); return '<div class="bar"><i style="width:' + p + '%;background:' + (good === false ? 'var(--bad)' : p >= 65 ? 'var(--good)' : p >= 35 ? 'var(--accent)' : 'var(--bad)') + '"></i></div>'; };
  const opt = (v, label, sel) => '<option value="' + esc(v) + '"' + (sel != null && String(sel) === String(v) ? ' selected' : '') + '>' + esc(label) + '</option>';
  const fieldOpts = (sel) => Object.keys(K.FIELDS).map((k) => opt(k, T(K.FIELDS[k]), sel)).join('');
  function notesHtml(list, empty) { if (!list || !list.length) return '<div class="muted small">' + tx(empty || 'Nothing yet.') + '</div>'; return list.map((n) => n.g && !S.readOnly ? '<div class="note link kind-' + esc(n.k) + '" data-do="noteGo" data-g="' + esc(JSON.stringify(n.g)) + '"><span class="w">' + dayLabel(n.d) + '</span> · ' + tx(n.t, n.p) + ' <span class="go">›</span></div>' : '<div class="note kind-' + esc(n.k) + '"><span class="w">' + dayLabel(n.d) + '</span> · ' + tx(n.t, n.p) + '</div>').join(''); }
  // sections that are not needed all the time open and close with a tap
  const COLLAPSE = ['Bank statement', 'My income and spending', 'How my businesses perform', 'How my jobs perform', 'University calendar', 'Housing', 'Public institutions', 'Daily food', 'Health', 'Transport to work', 'Legal matters', 'Move to another country', 'School examinations', 'Offer translation services', 'Send money', 'Borrow', 'My loans', 'Help others', 'Predict and win', 'Loan requirements', 'Invest in another company', 'Government securities', 'Foreign currency', 'Futures', 'Options', 'My portfolio'];
  const hashK = (t) => { let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return 'c' + (h >>> 0).toString(36); };
  const MW = (C, lv) => ((C && C.labour && C.labour.guide) || [])[lv] || Math.round(((K.MARKET_WAGE || [])[lv] || 500000) * ((C && C.cpi) || 100) / 100);
  const card = (title, body, cls) => { if (title && S.screen === 'player' && !cls) { const plain = String(title).replace(/<[^>]*>/g, ''); if (COLLAPSE.some((x) => plain.includes(T(x)))) return '<details class="card cc" data-d="' + hashK(plain.replace(/[0-9().,\s]/g, '')) + '"><summary><h2>' + title + '</h2></summary>' + body + '</details>'; } return '<div class="card ' + (cls || '') + '">' + (title ? '<h2>' + title + '</h2>' : '') + body + '</div>'; };
  const btn = (label, data, cls) => '<button class="btn ' + (cls || '') + '" ' + Object.keys(data).map((k) => 'data-' + k + '="' + esc(data[k]) + '"').join(' ') + '>' + tx(label) + '</button>';
  const inp = (name, label, val, type, k, extra) => '<label>' + tx(label) + '</label><input name="' + name + '" type="' + (type === 'number' ? 'text" inputmode="decimal' : (type || 'text')) + '"' + (val != null ? ' value="' + esc(val) + '"' : '') + ' data-k="' + esc(k || name) + '"' + (extra || '') + '>';
  const money = (n, cur) => fmt(n) + (cur ? ' ' + esc(cur) : '');

  // ============================================================ PLAYER
  function playerHtml() {
    const v = S.view; if (!v) return '<div class="boot">' + tx('Connecting…') + '</div>';
    const me = v.me, C = v.country;
    const tabs = ['home', 'life', 'study', 'jobs', 'money', 'biz'].concat(v.dse ? ['dse'] : []).concat(v.inst ? ['office'] : []).concat(['chat', 'economy']);
    if (!tabs.includes(S.tab)) S.tab = 'home';
    const labels = { home: 'Home', life: 'Life', study: 'Study', jobs: 'Jobs', money: 'Money', biz: 'Business', dse: 'DSE', office: 'Office', chat: 'Chat', economy: 'Economy' };
    const dots = { home: !!v.quiz || !me.decided || me.offers.length > 0 || !!me.dilemma, life: me.cases.some((c) => c.status === 'pending') || me.hospital, study: !!(v.quiz && v.quiz.kind !== 'interview'), jobs: !!(v.quiz && v.quiz.kind === 'interview'), biz: v.myOrgs.some((o) => (o.applicants || []).length || (o.joinRequests || []).length || (o.dues || []).some((d) => d.overdue) || (o.loanBook || []).some((l) => l.status === 'pending')), office: !!(v.inst && v.inst.applicants && v.inst.applicants.length) };
    let body;
    if (v.clock.phase === 'lobby') body = lobbyHtml(v);
    else if (me.jail > 0) body = jailHtml(v);
    else body = ({ home: homeTab, life: lifeTab, study: studyTab, jobs: jobsTab, money: moneyTab, biz: bizTab, dse: dseTab, office: officeTab, chat: chatTab, economy: economyTab })[S.tab](v);
    const banner = S.readOnly ? '<div class="card small warnbox">' + tx('Administrator: viewing {n}\'s phone (read-only).', { n: me.name }) + ' <a href="#" data-do="backConsole">' + tx('Back to console') + '</a></div>'
      : MODE === 'demo' ? '<div class="card small warnbox">' + tx('Demo with AI citizens and a fast clock.') + ' <a href="#" data-do="demoRestart">' + tx('Restart the demo') + '</a> · <a href="#" data-do="exitDemo">' + tx('Exit the demo') + '</a></div>' : '';
    const restB = me.rest && v.clock.phase !== 'lobby' ? '<div class="card call"><b>😴 ' + tx('You are on a break') + '</b><div class="small">' + tx('Since {d}', { d: dayLabel(me.rest.since) }) + (me.rest.until ? ' · ' + tx('until {d}', { d: dayLabel(me.rest.until) }) : '') + ' · ' + tx('Costs and health loss are at 20% of normal. Wages, casual work, studies and decisions are paused; your businesses keep running.') + '</div><button class="btn block" style="margin-top:8px" data-do="act" data-type="rest">' + tx('End my break') + '</button></div>' : '';
    return topBar(C.name + ' · ' + me.name, C.currency + ' · ' + T(me.role), v.clock, cColor(me.country)) + '<div class="wrap">' + banner + restB + body + '</div>' +
      (v.clock.phase === 'lobby' || me.jail > 0 ? '' : '<nav class="nav">' + tabs.map((t) => '<button data-do="tab" data-tab="' + t + '" class="' + (S.tab === t ? 'on' : '') + '"><span class="ic">' + ICON[t] + '</span>' + tx(labels[t]) + (dots[t] ? '<span class="dot"></span>' : '') + '</button>').join('') + '</nav>');
  }
  function lobbyHtml(v) {
    return card(tx('You are in. Wait for the administrator to start.'), '<p>' + tx('You are a citizen of {c} (currency {cur}).', { c: v.country.name, cur: v.country.currency }) + '</p><p class="small k">' + tx('When the simulation starts you get a few minutes for your first decision: study, work, or register a company. Choose wisely: countries are ranked on growth, inflation, jobs, currency, debt, education, health, wellbeing, equality and law and order.') + '</p>', 'hero') +
      card(tx('How this economy works'), '<ul class="small" style="padding-left:18px;margin:0">' + ['Every day you pay for food, transport, electricity and water. Rent and data bundles are monthly.', 'Eating cheap food or skipping meals damages your health. Very poor health means hospital, and death if you stop eating.', 'Jobs in public institutions need the right qualification. Better education leads to higher posts.', 'Companies pay VAT, corporate tax and payroll taxes on time or face penalties, enforcement and court.', 'Crime and corruption can make you rich quickly, and can send you to prison.', 'You can move to another country, but you pay transport and immigration costs.'].map((x) => '<li>' + tx(x) + '</li>').join('') + '</ul>') +
      card('', '<div class="small muted">' + tx('Tip: add this app to your home screen. Android: menu ⋮ → Add to Home screen. iPhone: Share → Add to Home Screen.') + '</div>');
  }
  function jailHtml(v) {
    const me = v.me;
    return card('⛓ ' + tx('You are in prison'), '<p>' + tx('{d} days left of your sentence.', { d: me.jail }) + '</p><p class="small">' + tx('Your assets are frozen and you cannot act until you are released.') + '</p>' + (me.record.length ? '<p class="small">' + tx('Criminal record: {r}', { r: me.record.map((x) => T(x.crime)).join(', ') }) + '</p>' : ''), 'hero') + card(tx('Notifications'), notesHtml(me.notes.slice(0, 8)));
  }

  // ---- HOME

  // ---- v4.8: tappable notifications, adverts, offers, leads, pay cuts
  function goTo(g) {
    if (!g) return; S.tab = g.tab || 'home'; if (g.chat) S.chatTo = g.chat; if (g.ind) { S.regInd = g.ind; S.regC = g.c || null; S.regP = ''; }
    render(); setTimeout(() => { const id = g.ind ? 'regcard' : g.to; const el = id ? document.getElementById(id) || app.querySelector('[data-d="' + id + '"]') : null; if (el) { for (let x = el; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } else window.scrollTo(0, 0); }, 40);
  }
  H.noteGo = (el) => { let g = null; try { g = JSON.parse(el.dataset.g); } catch (e) { return; } goTo(g); };
  const PROVM = ['food', 'retail', 'transport', 'energy', 'water', 'hospitality', 'telecom'];
  const adText = (a) => a.text || T('Quality {i} at fair prices', { i: T(a.indName) });
  function adsCard(v) {
    const L = (v.v48 || {}).ads || []; if (!L.length) return '';
    return '<details class="card" data-d="ads"><summary><b>📣 ' + tx('Adverts ({n})', { n: L.length }) + '</b></summary>' + L.map((a) => {
      let b = '';
      if (!a.abroad && PROVM.includes(a.market) && !S.readOnly) b = btn('Buy from them', { do: 'act', type: 'setProvider', market: a.market, 'org-id': a.id }, 'sm alt');
      else if (!a.abroad && (a.kind === 'bank' || a.kind === 'insurer')) b = '<button class="btn sm alt" data-do="tab" data-tab="money">' + tx('See offer') + '</button>';
      return '<div class="adrow"><div class="grow"><b>' + esc(a.name) + '</b> <span class="muted small">' + tx(a.indName) + (a.abroad ? ' · ' + esc(a.countryName) : '') + '</span><div class="small">' + esc(adText(a)) + '</div></div>' + b + '</div>';
    }).join('') + '</details>';
  }
  function offersHtml(v) {
    const X = v.v48; if (!X) return ''; let h = '';
    X.leads.inbox.forEach((L) => {
      const O = L.offer; const id = esc(L.id);
      const head = L.kind === 'legal' ? '⚖ ' + tx('{b} offers to represent you in court', { b: O.byName }) : '📨 ' + tx('Offer from {b}', { b: O.byName });
      let b = '<div class="small">' + (L.kind === 'legal' ? tx('Case: {c}. Hearing on {d}.', { c: L.crime, d: dayLabel(L.hearing) }) : tx(L.w)) + '</div>';
      b += '<div class="offerprice">' + (L.priced ? money(O.price) + (L.std ? ' <span class="small muted">' + tx('usual fee {x}', { x: money(L.std) }) + '</span>' : '') : O.price > 0 ? tx('{d}% off', { d: O.price }) : tx('Standard price')) + '</div>';
      if (O.text) b += '<div class="small quote">“' + esc(O.text) + '”</div>';
      if (L.kind === 'legal') b += '<div class="small muted">' + tx('Agree within 2 days and pay a good fee: your chances of winning go up.') + '</div>';
      if (L.kind === 'bank') b += '<div class="small muted">' + (v.me.deposit > 0 ? tx('Accepting moves your savings ({x}) to this bank.', { x: money(v.me.deposit) }) : tx('Accepting opens a savings account and deposits 20% of your wallet ({x}).', { x: money(Math.round(v.me.cash * 0.2)) })) + '</div>';
      b += '<div class="small muted">' + tx('Open until {d}.', { d: dayLabel(O.until) }) + (O.counter ? ' ' + tx('You asked for {x}; waiting for their answer.', { x: money(O.counter) }) : '') + '</div>';
      if (!S.readOnly) {
        b += '<div class="row" style="margin-top:8px">' + btn('Accept', { do: 'act', type: 'answerLead', 'lead-id': L.id, accept: '1' }, 'good') + btn('Decline', { do: 'act', type: 'answerLead', 'lead-id': L.id, accept: '' }, 'alt') + '</div>';
        if (L.priced && !O.asked) b += '<form class="row" data-lead-id="' + id + '" style="margin-top:6px"><input name="counter" type="text" inputmode="numeric" placeholder="' + esc(T('Ask for a lower price')) + '" data-k="lc-' + id + '" data-clear>' + btn('Ask', { do: 'act', type: 'answerLead' }, 'sm alt') + '</form>';
      }
      h += card(head, b, 'call');
    });
    if (X.payCut) { const c = X.payCut; h += card('✂ ' + tx('{o} asks you to accept a pay cut', { o: c.org }), '<div class="small">' + tx('{p}% less: from {a} to {b} a month. If you refuse, the owner may keep your pay, or force the cut, which is against the law.', { p: c.pct, a: money(c.from), b: money(c.to) }) + '</div><div class="small muted">' + tx('Answer by {d}.', { d: dayLabel(c.until) }) + '</div>' + (S.readOnly ? '' : '<div class="row" style="margin-top:8px">' + btn('Accept', { do: 'act', type: 'answerPayCut', 'org-id': c.orgId, accept: '1' }, 'alt') + btn('Refuse', { do: 'act', type: 'answerPayCut', 'org-id': c.orgId, accept: '' }, 'alt') + '</div>'), 'call'); }
    if (X.forced && !X.forced.reported) h += card('⚠ ' + tx('Your salary was cut without your consent'), '<div class="small">' + tx('{o} cut your salary from {a} to {b}. You can report it to the labour association, which may take the business to court.', { o: X.forced.org, a: money(X.forced.from), b: money(X.forced.to) }) + '</div>' + (S.readOnly ? '' : '<div class="row" style="margin-top:8px">' + btn('Report to the labour association', { do: 'act', type: 'reportPayCut' }, 'alt') + '</div>'), 'call');
    return h;
  }
  function leadsCard(v) {
    const X = (v.v48 || {}).leads; if (!X || (!X.open.length && !X.mine.length)) return '';
    let b = '<div class="small muted">' + tx('People and businesses who need a service. The first to send an offer is the one they see. Sending an offer costs a small communication charge.') + '</div>';
    X.open.forEach((L) => {
      const id = esc(L.id); const who = L.orgs.length > 1 || (L.orgs.length && L.adv) ? '<select name="orgId" data-k="lo-' + id + '">' + L.orgs.map((f) => opt(f.id, f.name, '')).join('') + (L.adv ? opt('', T('Myself, as an advocate'), '') : '') + '</select>' : '<input type="hidden" name="orgId" value="' + esc(L.orgs.length ? L.orgs[0].id : '') + '">';
      const price = L.priced ? '<input name="price" type="text" inputmode="numeric" value="' + fmt(L.std) + '" data-k="lp-' + id + '" aria-label="' + esc(T('Your price')) + '">' : '<select name="price" data-k="lp-' + id + '">' + [0, 5, 10, 15, 20].map((x) => opt(x, x ? T('{d}% off', { d: x }) : T('Standard price'), 0)).join('') + '</select>';
      b += '<div class="lead"><div><b>' + esc(L.name) + '</b> · ' + tx(L.w) + (L.crime ? '<div class="small">' + tx('Case: {c}. Hearing on {d}.', { c: L.crime, d: dayLabel(L.hearing) }) + '</div>' : '') + '</div>' + (S.readOnly ? '' : '<form data-lead-id="' + id + '">' + who + '<div class="row">' + price + btn('Send offer', { do: 'act', type: 'offerLead' }, 'sm') + '</div><input name="text" maxlength="140" placeholder="' + esc(T('Short message (optional)')) + '" data-k="lt-' + id + '"></form>') + '</div>';
    });
    X.mine.forEach((L) => {
      b += '<div class="lead"><b>' + esc(L.name) + '</b> · ' + tx('your offer: {x}', { x: L.priced ? money(L.offer.price) : L.offer.price ? T('{d}% off', { d: L.offer.price }) : T('Standard price') }) +
        (L.offer.counter ? '<div class="small">' + tx('They ask for {x}.', { x: money(L.offer.counter) }) + '</div>' + (S.readOnly ? '' : '<div class="row">' + btn('Agree', { do: 'act', type: 'answerCounter', 'lead-id': L.id, accept: '1' }, 'sm good') + btn('Keep my price', { do: 'act', type: 'answerCounter', 'lead-id': L.id, accept: '' }, 'sm alt') + '</div>') : '<div class="small muted">' + tx('Waiting for their answer until {d}.', { d: dayLabel(L.offer.until) }) + '</div>') + '</div>';
    });
    return '<div id="leads">' + card('🎯 ' + tx('Leads ({n})', { n: X.open.length + X.mine.length }), b, 'call') + '</div>';
  }
  function adPanel(v, o) {
    const Q = o.adQ; if (!Q || o.kind === 'inst' || o.system) return ''; const id = esc(o.id); const cur = o.currency ? ' ' + esc(o.currency) : '';
    if (o.ad) return '<details data-d="ad-' + id + '"><summary>📣 ' + tx('Advert running until {d}', { d: dayLabel(o.ad.until) }) + '</summary><div class="small">' + (o.ad.text ? '“' + esc(o.ad.text) + '” · ' : '') + tx('through {v}', { v: o.ad.via.map((x) => T(x)).join(', ') }) + (o.ad.cs.length ? ' · ' + tx('also in {c}', { c: o.ad.cs.join(', ') }) : '') + ' · ' + tx('cost {x}', { x: money(o.ad.cost) + cur }) + '</div></details>';
    const via = Q.via === 'agency' ? T('Through the marketing agency {n}.', { n: Q.name }) : Q.via === 'telecom' ? T('As SMS adverts through the mobile network {n} (no marketing agency yet).', { n: Q.name }) : T('Through state media: there is no marketing agency or mobile network yet, so it costs more and reaches fewer people.');
    let f = '<form data-org-id="' + id + '"><div class="small muted">' + tx('An advert runs for 30 days. Players see it on their Home page and your sales rise.') + ' ' + esc(via) + '</div>';
    if (Q.agencies.length > 1) f += '<label>' + tx('Agency') + '</label><select name="agencyId" data-k="ad-ag-' + id + '">' + Q.agencies.map((x) => opt(x.id, x.name, '')).join('') + '</select>';
    f += '<label>' + tx('Where') + '</label><select name="scope" data-k="ad-sc-' + id + '">' + opt('local', T('In {c}', { c: o.countryName || v.country.name }) + ' · ' + money(Q.local) + cur, 'local') + (Q.abroad ? opt('abroad', T('Abroad only') + ' · ' + money(Q.abroad) + cur, '') + opt('both', T('Here and abroad') + ' · ' + money(Q.both) + cur, '') : '') + '</select>';
    f += '<label>' + tx('Your message (optional)') + '</label><input name="text" maxlength="120" data-k="ad-tx-' + id + '" placeholder="' + esc(T('Quality {i} at fair prices', { i: T(o.indName) })) + '">';
    f += btn('Advertise', { do: 'act', type: 'advertise' }, 'block') + '</form>';
    return '<details data-d="ad-' + id + '"><summary>📣 ' + tx('Advertise') + '</summary>' + f + '</details>';
  }

  // ---- v4.12: utilities and supply deals
  function utilPanel(v, o) {
    if (!o.util || S.readOnly) return ''; const id = esc(o.id); const gaps = o.util.filter((u) => u.gap).length;
    const rows = o.util.map((u) => '<form class="provrow" data-org-id="' + id + '" data-market="' + u.m + '"><div class="small grow"><b>' + tx(u.name) + '</b><div class="muted">' + (u.gap ? '<span class="badtxt">' + tx('Nobody supplies it: the business works less well.') + '</span>' : (u.from ? tx('from {o}', { o: u.from }) : '') + ' · ' + tx('this month {x}', { x: short(u.spent) })) + '</div></div><select name="supplier" data-k="ut-' + u.m + '-' + id + '">' + opt('', T('Best offer (the system picks)') + (u.best ? ' · ' + u.best : ''), u.chosen) + u.opts.map((f) => opt(f.id, f.name + ' · ' + fmt(f.price, 2), u.chosen)).join('') + '</select>' + btn('Save', { do: 'act', type: 'setUtil' }, 'sm alt') + '</form>').join('');
    return '<details data-d="ut-' + id + '"><summary>💡 ' + tx('Electricity, water and internet') + (gaps ? ' <span class="pill bad">' + tx('{n} missing', { n: gaps }) + '</span>' : '') + '</summary><div class="small muted">' + tx('Your offices and workplace use these every day. Let the system pick the best offer, or choose the company that supplies you.') + '</div>' + rows + '</details>';
  }
  function dealPanel(v, o) {
    if (!o.deals || S.readOnly) return ''; const id = esc(o.id); const D = o.deals; const inbox = D.filter((d) => d.status === 'offered' && !d.mine);
    const line = (d) => tx(d.side === 'sell' ? 'You sell {q} units of {m} a month to {o} at {p} each ({d}% off)' : 'You buy {q} units of {m} a month from {o} at {p} each ({d}% off)', { q: fmt(d.qty), m: T(d.mName || ''), o: d.side === 'sell' ? d.buyer : d.seller, p: fmt(d.price, 2), d: d.disc });
    let b = '<div class="small muted">' + tx('Agree with another company to supply large quantities every month at a lower price. The buyer pays for the agreed quantity each day.') + '</div>';
    inbox.forEach((d) => { b += '<div class="lead"><b>' + tx('Offer') + ':</b> ' + line(d) + ' · ' + tx('{n} months', { n: d.months }) + '<div class="row" style="margin-top:6px">' + btn('Accept', { do: 'act', type: 'answerDeal', 'deal-id': d.id, accept: '1' }, 'sm good') + btn('Decline', { do: 'act', type: 'answerDeal', 'deal-id': d.id, accept: '' }, 'sm alt') + '</div></div>'; });
    D.filter((d) => d.status === 'active' || d.mine).forEach((d) => { b += '<div class="lead">' + (d.status === 'active' ? '<span class="pill good">' + tx('active') + '</span> ' : '<span class="pill">' + tx('waiting for answer') + '</span> ') + line(d) + (d.status === 'active' ? '<div class="small muted">' + tx('until {d} · delivered {u} units · paid {x}', { d: dayLabel(d.until), u: fmt(d.delivered), x: short(d.paid) }) + (d.short ? ' · ' + tx('{n} days without stock', { n: d.short }) : '') + '</div>' : '') + '<div class="row" style="margin-top:6px">' + btn(d.status === 'active' ? 'Cancel deal' : 'Withdraw', { do: 'act', type: 'cancelDeal', 'deal-id': d.id, confirm: 'Cancel this supply deal?' }, 'sm alt') + '</div></div>'; });
    const form = (side, list, label) => list.length ? '<form data-org-id="' + id + '" style="margin-top:8px"><input type="hidden" name="side" value="' + side + '"><label>' + tx(label) + '</label><select name="partnerId" data-k="dl-p-' + side + '-' + id + '">' + list.map((f) => opt(f.id, f.name + (f.m ? ' · ' + T((K.MARKETS[f.m] || {}).name || '') + ' · ' + fmt(f.price, 2) : ''), '')).join('') + '</select><div class="grid3"><div><label>' + tx('Units a month') + '</label><input name="qty" type="text" inputmode="numeric" value="100" placeholder="100" data-k="dl-q-' + side + '-' + id + '"></div><div><label>' + tx('Discount %') + '</label><input name="disc" type="text" inputmode="numeric" value="10" data-k="dl-d-' + side + '-' + id + '"></div><div><label>' + tx('Months') + '</label><input name="months" type="text" inputmode="numeric" value="3" data-k="dl-m-' + side + '-' + id + '"></div></div>' + btn(side === 'sell' ? 'Offer to sell' : 'Offer to buy', { do: 'act', type: 'proposeDeal' }, 'sm') + '</form>' : '';
    b += form('sell', o.dealSell || [], 'Sell your product in bulk to') + form('buy', o.dealBuy || [], 'Buy an input in bulk from');
    return '<details data-d="dl-' + id + '"' + (inbox.length ? ' open' : '') + '><summary>🤝 ' + tx('Supply deals') + (inbox.length ? ' <span class="pill warn">' + tx('{n} offer(s)', { n: inbox.length }) + '</span>' : D.length ? ' <span class="pill">' + D.length + '</span>' : '') + '</summary>' + b + '</details>';
  }
  function cutPanel(v, o) {
    if (o.kind === 'inst' || o.system || !o.adQ) return ''; const C = o.cut; if (!o.under && !C && !o.forced) return ''; const id = esc(o.id);
    let b = '<div class="small">' + tx('Profit last month: {p}% of the money invested (a pay cut is allowed below 10%).', { p: o.profitPct == null ? '–' : fmt(o.profitPct, 1) }) + '</div>';
    if (C && C.status === 'asking') b += '<div class="small">' + tx('Waiting for answers until {d}: {y} accepted, {n} refused, {w} not yet.', { d: dayLabel(C.until), y: C.yes.length, n: C.no.length, w: C.wait }) + '</div>';
    else if (C && C.status === 'done' && C.no.length) b += '<div class="warnbox small">' + tx('{n} refused the {p}% cut: {l}.', { n: C.no.length, p: C.pct, l: C.no.join(', ') }) + ' ' + tx('You can keep their pay, or force the cut. Forcing it is against the law: the labour association may find out and take the business to court.') + '</div>' + (S.readOnly ? '' : '<div class="row" style="margin-top:6px">' + btn('Force the cut', { do: 'act', type: 'forcePayCut', 'org-id': o.id, confirm: 'Force the pay cut? The labour association may take the business to court.' }, 'bad sm') + '</div>');
    if (o.forced) b += '<div class="alertbox small">' + tx('{n} employee(s) are paid less without their consent.', { n: o.forced }) + '</div>';
    if (o.under && !(C && C.status === 'asking') && !S.readOnly) b += '<form data-org-id="' + id + '" class="row" style="margin-top:6px"><select name="pct" data-k="cut-p-' + id + '">' + [5, 10, 15, 20, 25, 30].map((x) => opt(x, x + '%', 10)).join('') + '</select>' + btn('Ask staff for a pay cut', { do: 'act', type: 'proposePayCut' }, 'sm alt') + '</form><div class="small muted">' + tx('Employees have 5 days to accept or refuse. Nobody goes below the minimum wage.') + '</div>';
    return '<details data-d="cut-' + id + '"><summary>✂ ' + tx('Pay cut') + (o.under ? ' <span class="pill warn">' + tx('low profit') + '</span>' : '') + '</summary>' + b + '</details>';
  }
  function homeTab(v) {
    const me = v.me, C = v.country; let h = '';
    if (v.clock.phase === 'ended') h += endedCard(v);
    h += moneyReqsCard(v) + famCard(v) + offersHtml(v) + careerCard(v) + rankCard(v);
    if (me.hospital) h += card('🏥 ' + tx('You are in hospital'), '<div class="small">' + tx('Daily fee {x}. You recover faster with health insurance and good food.', { x: money(C.health.fee * C.cpi / 100) }) + ' ' + tx('More than a month in hospital costs you your job.') + '</div>' + bar(me.health), 'call');
    if (me.moving) h += card('✈ ' + tx('Travelling to {c}', { c: ((v.others.find((o) => o.id === me.moving.to) || {}).name || '') }), '<div class="small">' + tx('About {h} hours on the way. Most actions wait until you arrive.', { h: me.moving.hours || 20 }) + '</div>', 'call');
    if (me.hungry) h += card('🍽 ' + tx('You are hungry'), '<div class="small">' + tx('Nobody in {c} sells food. Your health falls fast and your salary is cut. Start a farm, food processor or restaurant, or ask others to.', { c: C.name }) + '</div>', 'call');
    if (me.dilemma) h += dilemmaCard(v);
    if (v.quiz) h += quizCard(v);
    me.offers.forEach((o) => { h += card('⚠ ' + tx(o.name), '<p>' + tx(o.text, { amount: money(o.amount, C.currency) }) + '</p><div class="small muted">' + tx('This offer is illegal. If you accept, police, auditors or inspectors may find out, and courts can fine or jail you.') + '</div><div class="row" style="margin-top:8px">' + btn('Refuse', { do: 'act', type: 'respondOffer', 'offer-id': o.id, accept: '' }, 'good') + btn('Accept', { do: 'act', type: 'respondOffer', 'offer-id': o.id, accept: '1', confirm: 'Are you sure? This is a crime.' }, 'bad') + '</div>', 'call'); });
    me.cases.filter((k) => k.status === 'pending').forEach((k) => { h += card('⚖ ' + tx('Court case: {c}', { c: k.crime }), '<div class="small">' + tx('Hearing on {d}.', { d: dayLabel(k.hearing) }) + ' ' + (k.lawyer ? tx('Defended by {l}.', { l: k.lawyer }) : tx('No lawyer yet. Offers from law firms and advocates appear here from the third day; you can also hire a law firm in the Life tab.')) + '</div>', 'call'); });
    if (!me.decided && v.clock.phase !== 'ended') h += firstDecision(v);
    h += gapsCard(v);
    h += card('', '<div class="grid3">' + stat('Wallet', short(me.cash), C.currency) + stat('In bank', short(me.deposit)) + stat('Net wealth', short(me.wealth)) + '</div><div class="small" style="margin-top:8px">' + tx(me.role) + (me.job ? ' · ' + money(me.job.wage) + ' ' + tx('per month') : '') + (me.gradeA ? ' · <span class="pill good">' + tx('Grade A') + '</span>' : '') + '</div><div class="grid2" style="margin-top:8px"><div><div class="small k">' + tx('Health') + ' ' + me.health + '/100</div>' + bar(me.health) + '</div><div><div class="small k">' + tx('Wellbeing') + ' ' + me.wellbeing + '/100</div>' + bar(me.wellbeing) + '</div></div>' + homeBadges(v), 'hero');
    h += flowsCard(v);
    h += adsCard(v);
    h += card(tx('Notifications'), notesHtml(me.notes, 'Your news will appear here.'));
    const st = C.stats; const last = C.hist[C.hist.length - 1] || {};
    h += card(tx('{c} today', { c: C.name }), '<div class="grid3">' + stat('Inflation', pct(st ? st.infl : last.infl)) + stat('Unemployment', pct(st ? st.unemp : last.unemp)) + stat('Policy rate', pct(C.bot.rate, 2)) + '</div><div class="small muted" style="margin-top:6px">' + (st ? tx('Official statistics from the Statistics Bureau (quality: {q}).', { q: st.quality }) : tx('Statistics not yet published.')) + (v.others.length ? ' ' + v.others.map((o) => '1 ' + esc(o.currency) + ' = ' + fmt(C.fx / o.fx, 3) + ' ' + esc(C.currency)).join(' · ') : '') + '</div>');
    if (!me.rest && !me.jail && !me.moving) h += '<details data-d="restcard" class="card"><summary><b>😴 ' + tx('Take a break') + '</b></summary><div class="small muted" style="margin:6px 0">' + tx('Need a pause? While you rest, your living costs and health loss fall to 20% of normal. Wages, casual work, studies and decisions stop; your businesses keep running. Rest days lower your final performance score (you have rested {d} days so far, −{p}%).', { d: me.restDays, p: me.restPen }) + '</div><form class="row"><select name="days" data-k="rest-days">' + opt('', T('Until I come back'), '') + [7, 30, 90].map((d) => opt(d, T('{d} days', { d }), '')).join('') + '</select>' + btn('Start my break', { do: 'act', type: 'rest', on: '1' }, 'sm') + '</form></details>';
    if (v.others.length && !me.moving) h += '<div style="text-align:center;margin:6px 0"><button class="btn alt sm" data-do="tab" data-tab="life" data-scroll="travel">✈ ' + tx('Move to another country') + '</button></div>';
    if ((MODE === 'cloud' || MODE === 'online') && !S.readOnly) h += '<div style="text-align:center;margin:10px 0"><button class="btn alt sm" data-do="leaveGame">↩ ' + tx('Sign out (return later with your email and PIN)') + '</button></div>';
    return h;
  }
  // living with relatives: how long, how tense, what they ask, what comes next
  function famCard(v) {
    const F = v.v413 && v.v413.fam; if (!F || S.readOnly) return '';
    if (F.ban && F.days == null) return '';
    const mo = Math.floor(F.days / 30); const tense = F.t >= 70 ? 'bad' : F.t >= 40 ? 'warn' : 'good';
    let b = '<div class="small">' + tx('You have lived on your relatives\' floor for {m} months and {d} days.', { m: mo, d: F.days % 30 }) + ' ' + tx('Relatives\' patience') + ':</div>' + '<div class="bar ' + tense + '"><i style="width:' + Math.max(4, 100 - F.t) + '%"></i></div>';
    if (F.ask) b += '<div class="card sub"><div class="small">' + tx('Your relatives ask you for {x} this month for food, water and electricity. Answer by {d}.', { x: money(F.ask.amt), d: dayLabel(F.ask.due) }) + '</div><div class="row">' + btn('Give the money', { do: 'act', type: 'famAnswer', pay: '1' }, 'good sm') + btn('Refuse', { do: 'act', type: 'famAnswer', pay: '' }, 'bad sm') + '</div></div>';
    if (F.warn) b += '<div class="small warnbox" style="margin-top:6px">⚠ ' + tx('Your relatives ordered you out. If you are still in their house on {d}, they will go to the police and accuse you (prison of 10 to 20 days, or paying them more than 1 million).', { d: dayLabel(F.warn) }) + '</div>';
    else b += '<div class="small muted" style="margin-top:6px">' + tx('The longer you stay, the worse it gets: your wellbeing falls every month, money and belongings go missing, and after five to seven months they will throw you out and may accuse you in court. Banks will not lend you large amounts without a fixed address.') + '</div>';
    b += '<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">' + btn('Rent a room now', { do: 'act', type: 'chooseHome', 'house-id': 'state', htype: 'room', confirm: T('Rent a room from the National Housing Corporation for about {x} a month?', { x: money(F.rentRoom) }) }, 'sm') + '<button class="btn sm alt" data-do="tab" data-tab="life">' + tx('See houses to rent or build') + '</button></div>';
    return card('🏚 ' + tx('Living with relatives'), b, F.warn || F.t >= 70 ? 'call' : '');
  }
  // after graduating: where to go next (jobs in the field, own business at a discount, further study)
  function careerCard(v) {
    const X = v.v413; const c = X && X.career; if (!c || S.readOnly) return '';
    let b = '<div class="small">' + tx('You hold a {l} in {f} ({c}). The pay scale guarantees at least {x}/month in a professional post.', { l: K.LEVELS[c.lv], f: K.FIELDS[c.f], c: c.cls, x: money(c.floor) }) + '</div>';
    if (c.jobs.length) b += '<div class="small k" style="margin-top:8px">' + tx('Jobs that match your degree') + '</div><ul class="list">' + c.jobs.map((j) => '<li><div class="grow"><div class="t">' + esc(T(j.title)) + '</div><div class="small muted">' + esc(j.org || '') + ' · ' + money(j.wage) + '/' + tx('month') + '</div></div>' + (j.applied ? '<span class="pill">' + tx('applied') + '</span>' : btn('Apply', { do: 'act', type: 'applyJob', 'job-id': j.id, via: curVia(v), msg: T('I am a graduate in this field and ready to start.') }, 'sm')) + '</li>').join('') + '</ul>';
    else b += '<div class="small muted" style="margin-top:6px">' + tx('No company in your field is hiring right now. New posts appear in Jobs.') + '</div>';
    if (c.inds.length) b += '<div class="small k" style="margin-top:8px">' + tx('Open your own business at a professional discount') + '</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">' + c.inds.map((k) => '<button class="btn sm alt" data-do="noteGo" data-g="' + esc(JSON.stringify({ tab: 'biz', ind: k, c: v.country.id })) + '">🎓 ' + tx(K.IND[k].name) + ' −' + Math.round(X.disc[k].d * 100) + '%</button>').join('') + '</div>';
    if (c.next) b += '<div class="row" style="margin-top:8px">' + '<button class="btn sm alt" data-do="tab" data-tab="study">' + (c.scholar === c.next ? '🏅 ' + tx('Study for a {l} on a full scholarship', { l: K.LEVELS[c.next] }) : tx('Study further: {l}', { l: K.LEVELS[c.next] })) + '</button></div>';
    return card('🎓 ' + tx('Your next step as a graduate'), b, 'call');
  }
  function gapsCard(v) {
    const sv = v.svc; if (!sv || !sv.on) return ''; const miss = sv.list.filter((x) => !x.ok); const gov = sv.list.filter((x) => x.gov); if (!miss.length && !gov.length) return '';
    const d = v.clock.day; const late = d >= K.OPEN_DAYS; const c = v.country.id; const cpi = (v.country.cpi || 100) / 100;
    const cost = (ind) => { const I = K.IND[ind] || {}; return Math.ceil((I.minCap || 0) * cpi * 1.001 / 1000) * 1000 + (K.REG_FEES[I.fin ? 'limited' : 'sole'] || 0) * cpi; };
    const open = (x) => S.readOnly ? '' : '<button class="btn sm alt" data-do="noteGo" data-g="' + esc(JSON.stringify({ tab: 'biz', ind: x.ind, c })) + '">' + tx('Open one') + '</button>';
    const row = (x, eff) => '<div class="gaprow">' + (S.readOnly ? '' : '<input type="checkbox" name="inds" value="' + esc(x.ind) + '" data-k="gp-' + esc(x.k) + '" aria-label="' + esc(T(x.name)) + '">') + '<div class="grow"><b>' + tx(x.name) + '</b> <span class="small muted">· ' + tx((K.IND[x.ind] || {}).name || '') + ' · ' + tx('from {x}', { x: short(cost(x.ind)) }) + '</span>' + (eff ? '<div class="small muted">' + tx(eff) + '</div>' : '') + '</div>' + open(x) + '</div>';
    const many = S.readOnly ? '' : '<div class="small muted" style="margin-top:6px">' + tx('Tick as many as you like and open them all at once, each with its minimum capital. You have {x}.', { x: short(v.me.cash + v.me.deposit) }) + '</div><div class="row" style="margin-top:6px">' + '<button class="btn sm alt" data-do="tickAll">' + tx('Tick all') + '</button>' + btn('Open the ticked businesses', { do: 'act', type: 'startMany', confirm: 'Open all the ticked businesses now? Each one uses its minimum capital from your money.' }, 'sm') + '</div>';
    let h = '';
    if (miss.length) h += card(late ? '🚫 ' + tx('Shortages in {c}', { c: v.country.name }) : '⏳ ' + tx('Services nobody offers yet'), '<div class="small">' + (late ? tx('No citizen supplies these services, so everyone in the country suffers:') : tx('Every service needs at least one citizen provider by day {d} (in {n} days). If nobody starts one, everyone suffers.', { d: K.OPEN_DAYS, n: Math.max(0, K.OPEN_DAYS - d) })) + '</div><form data-country="' + esc(c) + '">' + miss.map((x) => row(x, late ? (K.GAP_EFFECT || {})[x.k] : '')).join('') + many + '</form><div class="small muted" style="margin-top:6px">' + tx('The government lends money at a low interest rate to start big businesses (see the Business tab).') + '</div>', late ? 'call' : 'warnbox');
    if (gov.length) h += '<details class="card" data-d="govsvc"><summary><b>🏛 ' + tx('Run by the government at higher prices ({n})', { n: gov.length }) + '</b></summary><div class="small muted" style="margin:4px 0">' + tx('Nobody has opened these businesses, so the government provides them and charges about 30% more. Open one and the customers are yours.') + '</div><form data-country="' + esc(c) + '">' + gov.map((x) => row(x, '')).join('') + many + '</form></details>';
    return h;
  }
  H.tickAll = (b) => { const f = b.closest('form'); if (!f) return; const boxes = [...f.querySelectorAll('input[name=inds]')]; const on = boxes.some((x) => !x.checked); boxes.forEach((x) => { x.checked = on; }); };
  function flowsCard(v) {
    const me = v.me; const P = S.flowP || 'day'; const FL = me.flows || {}; const F = FL[P] || { i: {}, o: {}, days: 0 };
    const sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0); const ti = sum(F.i), to = sum(F.o);
    const rows = (o, sign) => { const e = Object.entries(o || {}).sort((a, b) => b[1] - a[1]); return e.length ? '<table>' + e.map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n ' + (sign > 0 ? 'goodtxt' : 'badtxt') + '">' + (sign > 0 ? '+' : '−') + money(x) + '</td></tr>').join('') + '</table>' : '<div class="small muted">' + tx('Nothing') + '</div>'; };
    const seg = '<div class="seg">' + [['day', 'Last day'], ['week', 'Last 7 days'], ['month', 'Last 30 days']].map(([k, l]) => '<button data-do="flowP" data-p="' + k + '" class="' + (P === k ? 'on' : '') + '">' + tx(l) + '</button>').join('') + '</div>';
    const hist = FL.hist || []; const mx = Math.max(1, ...hist.map((x) => Math.max(x[1], x[2]))); const w = 300 / Math.max(hist.length, 1);
    const bars = hist.length > 1 ? '<svg viewBox="0 0 300 62" class="flowbars" preserveAspectRatio="none">' + hist.map((x, i) => { const a = x[1] / mx * 56, b = x[2] / mx * 56; return '<rect x="' + (i * w + 1).toFixed(1) + '" y="' + (60 - a).toFixed(1) + '" width="' + Math.max(1, w / 2 - 1).toFixed(1) + '" height="' + a.toFixed(1) + '" fill="var(--good)"/><rect x="' + (i * w + w / 2).toFixed(1) + '" y="' + (60 - b).toFixed(1) + '" width="' + Math.max(1, w / 2 - 1).toFixed(1) + '" height="' + b.toFixed(1) + '" fill="var(--bad)"/>'; }).join('') + '</svg><div class="small muted">' + tx('Each day: green = money in, red = money out') + '</div>' : '';
    const body = seg + (F.days ? '<div class="grid3" style="margin-top:8px">' + stat('Money in', short(ti)) + stat('Money out', short(to)) + stat('Balance', (ti - to >= 0 ? '+' : '−') + short(Math.abs(ti - to))) + '</div><div class="grid2" style="margin-top:6px"><div><h3>' + tx('Income') + '</h3>' + rows(F.i, 1) + '</div><div><h3>' + tx('Spending') + '</h3>' + rows(F.o, -1) + '</div></div>' + bars : '<div class="small muted" style="margin-top:8px">' + tx('Your income and spending appear here after the first full simulation day.') + '</div>') +
      '<div class="small muted" style="margin-top:6px">' + tx('Moving money between your wallet and your bank account is not counted.') + '</div><button class="btn alt sm" style="margin-top:8px" data-do="tab" data-tab="life">' + tx('Change daily life choices') + '</button>';
    return card('📊 ' + tx('My income and spending'), body);
  }
  H.flowP = (b) => { S.flowP = b.dataset.p; render(); };
  function homeName(me) { return me.homeView ? T(me.homeView.typeName) + (me.homeView.own ? ' (' + T('own house') + ')' : '') : me.home === 'family' ? T('With relatives (free)') : me.home && me.home.startsWith('state:') ? T('National Housing Corporation {t}', { t: T((K.HOUSE[me.home.split(':')[1]] || {}).name || '') }) : '–'; }
  function homeBadges(v) {
    const me = v.me; const b = [];
    b.push('🏠 ' + esc(homeName(me)));
    b.push(me.healthCover ? '🛡 ' + tx('Health insurance: {i}', { i: esc(me.healthCover) }) : '<span class="muted">🛡 ' + tx('No health insurance') + '</span>');
    if (me.study) b.push('🎓 ' + tx('Student'));
    if (me.rest) b.push('😴 ' + tx('On a break'));
    if (me.bizCovers) b.push('🏢 ' + tx('{n} business policies', { n: me.bizCovers }));
    return '<div class="badges">' + b.map((x) => '<span class="badge">' + x + '</span>').join('') + '</div>';
  }
  function dilemmaCard(v) {
    const d = v.me.dilemma; const left = Math.max(0, d.due - v.clock.day);
    return card('🧭 ' + tx('Decision needed'), '<p>' + tx(d.t, d.p) + '</p><div class="choices">' + d.opts.map((o) => '<button class="choice" data-do="act" data-type="decide" data-d-id="' + esc(d.id) + '" data-opt="' + esc(o.k) + '"' + (o.tab ? ' data-goto="' + esc(o.tab) + '"' : '') + '><b>' + tx(o.l, o.p && o.p.i ? Object.assign({}, o.p, { i: T(o.p.i) }) : o.p) + '</b></button>').join('') + '</div><div class="small muted" style="margin-top:6px">' + tx('Decide within {d} days (about {t}). If you do not decide, nothing is done for you.', { d: left, t: dur(left * v.clock.dayMs) }) + (v.me.decisions ? ' ' + tx('Decisions made so far: {n}.', { n: v.me.decisions }) : '') + '</div>', 'call');
  }
  function firstDecision(v) {
    const C = v.country;
    return card(tx('Make your first decision'), '<p class="small">' + (v.clock.phase === 'setup' ? tx('You have {t}. If you do not decide, you join the labour market.', { t: dur(v.clock.setupLeft) }) : tx('You have not chosen a path yet.')) + '</p><div class="choices">' +
      '<button class="choice" data-do="tab" data-tab="study"><b>🎓 ' + tx('Go to university') + '</b><span class="small muted">' + tx('Diploma (30 days) or Bachelor (60 days). Limited seats and an entrance test. Student loans cover fees and a daily allowance.') + '</span></button>' +
      '<button class="choice" data-do="act" data-type="seekWork"><b>💼 ' + tx('Look for work now') + '</b><span class="small muted">' + tx('Without a certificate you qualify for manual jobs at about the minimum wage ({x}/month), or informal casual work.', { x: money(C.labour.minWage) }) + '</span></button>' +
      '<button class="choice" data-do="tab" data-tab="biz"><b>🏭 ' + tx('Register a company') + '</b><span class="small muted">' + tx('Farm, shop, restaurant, transport, factory, bank, insurer, consulting, law firm and more. Pool money with classmates.') + '</span></button></div>', 'call');
  }
  function quizCard(v) {
    const q = v.quiz; const t = { entrance: 'University entrance test', exam: 'Semester exam', interview: 'Job interview questions', psle: 'Primary School Leaving Examination (PSLE)', csee: 'Certificate of Secondary Education Examination (CSEE)' }[q.kind]; const left = q.due - v.clock.day;
    return card('📝 ' + tx(t), '<div class="small muted">' + (v.clock.phase === 'setup' ? tx('Answer now: the first university intake happens when the decision window closes.') : tx('Closes in {d} simulation days (about {t}). Unanswered tests score 0.', { d: Math.max(0, left), t: dur(left * v.clock.dayMs) })) + '<br>' + tx('Questions are in English.') + '</div><form data-n="' + q.qs.length + '">' + q.qs.map((x, i) => '<div class="q"><p>' + (i + 1) + '. ' + esc(x.q) + '</p>' + x.o.map((o, j) => '<label><input type="radio" name="q' + i + '" value="' + j + '" data-k="qz-' + x.id + '-' + j + '">' + esc(o) + '</label>').join('') + '</div>').join('') + '<button class="btn gold block" data-do="quiz">' + tx('Submit answers') + '</button></form>', 'call');
  }

  // ---- LIFE
  const TR_NAME = { walk: 'Walk', daladala: 'Daladala (hired bus)', boda: 'Hired bodaboda', taxi: 'Taxi or hired car', moto: 'My motorcycle', car: 'My car', jet: 'My private jet' };
  function trCost(v, k) { const P = v.country.prices, T0 = K.TRANSPORT[k]; return T0.hire ? T0.u * P.transport : T0.own ? T0.u * 1000 * P.energy / K.MARKETS.energy.p0 + (T0.own === 'jet' ? 40000 * v.country.cpi / 100 : 0) : 0; }
  function lifeTab(v) {
    const me = v.me, C = v.country, P = C.prices; let h = '';
    const fc = { skip: 0, cheap: K.FOOD.cheap.u * P.food * 0.8, standard: K.FOOD.standard.u * P.food, good: K.FOOD.good.u * P.food + 0.3 * P.hospitality };
    const lc = (l) => K.LIFE[l].energy * P.energy + K.LIFE[l].water * P.water + K.LIFE[l].retail * P.retail + (K.LIFE[l].hospitality || 0) * P.hospitality;
    const seg = (field, cur, items) => '<div class="seg">' + items.map(([k, label, cost]) => '<button data-do="act" data-type="setLife" data-' + field + '="' + k + '" class="' + (cur === k ? 'on' : '') + '">' + tx(label) + '<br><span class="small">' + (cost ? short(cost) + '/' + T('day') : T('free')) + '</span></button>').join('') + '</div>';
    h += card('🍲 ' + tx('Daily food'), seg('food', me.food, [['skip', 'Skip meals', 0], ['cheap', 'Cheap', fc.cheap], ['standard', 'Standard', fc.standard], ['good', 'Good', fc.good]]) + '<div class="small muted" style="margin-top:6px">' + tx('Skipping meals destroys your health within weeks. Cheap food slowly lowers health and leads to illness and hospital. Standard food keeps you healthy.') + '</div>');
    h += hoursCard(v);
    h += transportCard(v);
    h += card('💡 ' + tx('Electricity, water and household goods'), seg('life', me.life, [['basic', 'Basic', lc('basic')], ['standard', 'Standard', lc('standard')], ['comfortable', 'Comfortable', lc('comfortable')]]));
    h += providersCard(v);
    // housing
    const hName = homeName(me) + (me.homeView && !me.homeView.own ? ' (' + money(me.homeView.rent) + '/' + T('month') + ')' : '');
    let hh = '<div class="small">' + tx('Current home') + ': <b>' + esc(hName) + '</b></div><h3>' + tx('Places to rent') + '</h3><ul class="list">' +
      '<li><div class="grow"><div class="t">' + tx('Live with relatives') + '</div><div class="small muted">' + tx('Free, but crowded: lower health and wellbeing') + '</div></div>' + (me.home === 'family' ? '<span class="pill good">✓ ' + tx('You live here') + '</span>' : btn('Move here', { do: 'act', type: 'chooseHome', 'house-id': 'family' }, 'sm alt')) + '</li>' +
      ['room', 'apartment'].map((t) => '<li><div class="grow"><div class="t">' + tx('National Housing Corporation: {t}', { t: T(K.HOUSE[t].name) }) + '</div><div class="small muted">' + money(K.HOUSE[t].rent * C.cpi / 100 * 1.1) + ' / ' + tx('month') + '</div></div>' + (me.home === 'state:' + t ? '<span class="pill good">✓ ' + tx('You live here') + '</span>' : btn('Rent and move in', { do: 'act', type: 'chooseHome', 'house-id': 'state', htype: t }, 'sm')) + '</li>').join('') +
      v.houses.map((x) => '<li><div class="grow"><div class="t">' + tx(x.typeName) + ' · ' + esc(x.owner) + '</div><div class="small muted">' + money(x.rent) + ' / ' + tx('month') + '</div></div>' + btn('Rent and move in', { do: 'act', type: 'chooseHome', 'house-id': x.id }, 'sm') + '</li>').join('') + '</ul>';
    const cons = v.firms.filter((f) => f.market === 'construction' && !(me.late && f.system));
    hh += '<details data-d="build"><summary>' + tx('Build a house to live in or rent out') + '</summary>' + (cons.length ? '<form><label>' + tx('Type') + '</label><select name="htype" data-k="b-type">' + Object.keys(K.HOUSE).map((t) => opt(t, T(K.HOUSE[t].name) + ' · ' + short(K.HOUSE[t].cost * C.prices.construction / K.MARKETS.construction.p0) + ' · ' + T('rent about {x}/month', { x: short(K.HOUSE[t].rent * C.cpi / 100) }), '')).join('') + '</select><label>' + tx('Construction company') + '</label><select name="contractorId" data-k="b-con">' + cons.map((f) => opt(f.id, f.name + ' (' + T('price index') + ' ' + fmt(f.price / K.MARKETS.construction.p0 * 100, 0) + ')', '')).join('') + '</select><button class="btn block" data-do="act" data-type="buildHouse">' + tx('Pay and start building') + '</button></form>' : '<div class="small muted">' + tx('No construction company owned by a citizen operates here yet.') + '</div>') + '</details>';
    if (me.houses.length) hh += '<h3>' + tx('My houses') + '</h3><ul class="list">' + me.houses.map((x) => '<li><div class="grow"><div class="t">' + tx(x.typeName) + (x.ready ? '' : ' (' + tx('ready {d}', { d: dayLabel(x.readyDay) }) + ')') + '</div><div class="small muted">' + tx('Value') + ' ' + short(x.value) + ' · ' + tx('tenant') + ': ' + esc(x.tenant ? T(x.tenant) : T('vacant')) + ' · ' + tx('market rent') + ' ' + short(x.market) + '</div></div>' + (x.ready ? (me.home === x.id ? '<span class="pill good">✓ ' + tx('You live here') + '</span>' : btn('Live here', { do: 'act', type: 'chooseHome', 'house-id': x.id, confirm: 'Move into your own house? You stop receiving rent from it while you live there.' }, 'sm good')) : '') + '<form class="row" data-house-id="' + esc(x.id) + '" style="max-width:190px"><input name="rent" type="text" inputmode="decimal" value="' + x.rent + '" data-k="rent-' + esc(x.id) + '">' + btn('Set rent', { do: 'act', type: 'setRent' }, 'sm') + '</form></li>').join('') + '</ul>';
    h += card('🏠 ' + tx('Housing'), hh);
    // health insurance: the premium depends on your health when you buy and then stays fixed
    const ins = v.firms.filter((f) => f.kind === 'insurer');
    h += card('❤ ' + tx('Health'), bar(me.health) + '<div class="small muted" style="margin-top:6px">' + tx('Health insurance pays 80% of hospital bills. The monthly premium depends on your health on the day you buy: the healthier you are, the cheaper it is. Once insured, your premium stays the same every month.') + ' ' + (me.healthCover ? '<b class="goodtxt">🛡 ' + tx('Covered by {i} for {x} a month (fixed).', { i: me.healthCover, x: money(me.healthPremium) }) + '</b>' : tx('You are not insured.')) + '</div><ul class="list">' + ins.map((i) => '<li><div class="grow"><div class="t">' + esc(i.name) + '</div><div class="small muted">' + tx('Your price today: {x} a month', { x: money((me.healthQuotes || {})[i.id] || i.healthPremium) }) + ' · ' + tx('base {x}', { x: short(i.healthPremium) }) + '</div></div>' + (me.healthCover === i.name ? '<span class="pill good">✓ ' + tx('Your insurer') + '</span>' : btn(me.healthCover ? 'Switch to this insurer' : 'Buy cover', { do: 'act', type: 'buyHealth', 'insurer-id': i.id, confirm: me.healthCover ? 'Switching starts a new policy priced on your health today. Continue?' : '' }, 'sm')) + '</li>').join('') + '</ul>' + (me.healthCover ? btn('Cancel cover', { do: 'act', type: 'cancelHealth' }, 'alt sm') : ''));
    h += travelCard(v);
    // legal
    const lawFirms = v.firms.filter((f) => f.ind === 'legal');
    if (me.cases.length || me.record.length) h += card('⚖ ' + tx('Legal matters'), (me.record.length ? '<div class="small">' + tx('Criminal record: {r}', { r: me.record.map((x) => T(x.crime)).join(', ') }) + '</div>' : '') + '<ul class="list">' + me.cases.map((k) => '<li><div class="grow"><div class="t">' + tx(k.crime) + '</div><div class="small muted">' + tx(k.status) + (k.verdict ? ': ' + tx(k.verdict) : ' · ' + tx('hearing {d}', { d: dayLabel(k.hearing) })) + (k.lawyer ? ' · ' + tx('lawyer') + ': ' + esc(k.lawyer) : '') + '</div></div>' + (k.status === 'pending' && !k.lawyer && lawFirms.length ? '<form class="row" data-case-id="' + esc(k.id) + '" style="max-width:220px"><select name="firmId" data-k="lw-' + esc(k.id) + '">' + lawFirms.map((f) => opt(f.id, f.name, '')).join('') + '</select>' + btn('Hire lawyer', { do: 'act', type: 'hireLawyer' }, 'sm') + '</form>' : '') + '</li>').join('') + '</ul>' + (!lawFirms.length ? '<div class="small muted">' + tx('No law firms are registered yet.') + '</div>' : ''));
    return h;
  }
  function hoursCard(v) {
    const me = v.me, H0 = me.hours || {}; const tot = 24; const seg = (k, l, val, col) => val > 0 ? '<i style="width:' + (val / tot * 100).toFixed(1) + '%;background:' + col + '" title="' + esc(T(l)) + '"></i>' : '';
    const strip = '<div class="hourbar">' + seg('s', 'Rest', H0.sleep, 'var(--A)') + seg('t', 'Travel', H0.commute, 'var(--warn)') + seg('w', 'Work', (H0.job || 0) + (H0.gig || 0) + (H0.own || 0), 'var(--navy2)') + seg('st', 'Study', H0.study, 'var(--B)') + '</div>';
    const leg = [['Rest', H0.sleep, 'var(--A)'], ['Travel', H0.commute, 'var(--warn)'], ['Work', (H0.job || 0) + (H0.gig || 0) + (H0.own || 0), 'var(--navy2)'], ['Study', H0.study, 'var(--B)'], ['Free', Math.max(0, H0.free), 'var(--line)']].map((x) => '<span class="small" style="white-space:nowrap"><i class="dotc" style="background:' + x[2] + '"></i>' + tx(x[0]) + ' ' + fmt(x[1], x[1] % 1 ? 1 : 0) + ' h</span>').join(' ');
    const warn = H0.free < 0 ? '<div class="alertbox small">' + tx('You need more hours than a day has. Your pay falls and your health suffers. Rest less, use faster transport or drop some work.') + '</div>' : me.sleep < K.SLEEP0 ? '<div class="small warnbox">' + tx('Resting less than 8 hours lowers your health every day.') + '</div>' : '';
    return card('⏰ ' + tx('My day: rest and working hours'), strip + '<div class="row" style="flex-wrap:wrap;gap:8px;margin:6px 0">' + leg + '</div>' + warn + '<form class="row"><div><label>' + tx('Sleep and rest each day') + '</label><select name="hours" data-k="sleep-h">' + Array.from({ length: 25 }, (_, x) => x).map((x) => opt(x, T('{h} hours', { h: x }) + (x === 8 ? ' ✓' : ''), me.sleep)).join('') + '</select></div>' + btn('Save', { do: 'act', type: 'setSleep' }, 'sm') + '</form><div class="small muted">' + tx('8 hours of sleep and rest is the healthy amount and leaves 16 hours for work, travel and study. Every job has minimum hours: formal jobs 8 a day (managers 9), casual work 3 to 8, studies 4 (evening) to 8 (full time). You can only combine work that fits in your day.') + (me.hf < 1 && (H0.job || 0) + (H0.gig || 0) > 0 ? ' ' + tx('Today you could work {p}% of the hours you need.', { p: Math.round(me.hf * 100) }) : '') + '</div>');
  }
  function transportCard(v) {
    const me = v.me, C = v.country; const own = me.veh || {};
    const list = Object.keys(K.TRANSPORT).map((k) => { const T0 = K.TRANSPORT[k]; const need = T0.own && !(own[T0.own] > 0); const cur = me.transport === k; const used = me.trUsed === k;
      return '<li><div class="grow"><div class="t">' + tx(TR_NAME[k]) + (cur ? ' <span class="pill ' + (used ? 'good' : 'warn') + '">' + (used ? '✓ ' + tx('your choice') : tx('not available now')) + '</span>' : '') + '</div><div class="small muted">' + (trCost(v, k) ? tx('about {x} a working day', { x: short(trCost(v, k)) }) : tx('free')) + ' · ' + tx('{h} hours travelling a day', { h: T0.ch }) + (T0.hire ? ' · ' + tx('hired') : T0.own ? ' · ' + tx('own vehicle (fuel)') : '') + '</div></div>' + (cur ? '' : need ? '<span class="small muted">' + tx('buy one first') + '</span>' : btn('Choose', { do: 'act', type: 'setLife', transport: k }, 'sm alt')) + '</li>'; }).join('');
    const vh = Object.keys(K.VEHICLES).map((k) => { const V = K.VEHICLES[k]; const price = V.cost * C.prices.goods / K.MARKETS.goods.p0; return '<li><div class="grow"><div class="t">' + tx(V.name) + (own[k] ? ' · ' + tx('you own {n}', { n: own[k] }) : '') + '</div><div class="small muted">' + tx('price {x}', { x: short(price) }) + (own[k] ? ' · ' + tx('sells for {x}', { x: short(price * 0.55) }) : '') + '</div></div>' + btn('Buy', { do: 'act', type: 'buyVehicle', kind: k, confirm: T('Buy a {v} for {x}?', { v: T(V.name), x: money(price) }) }, 'sm') + (own[k] ? btn('Sell', { do: 'act', type: 'sellVehicle', kind: k, confirm: 'Sell it?' }, 'sm alt') : '') + '</li>'; }).join('');
    return card('🚌 ' + tx('Transport to work, school and business'), '<div class="small muted">' + tx('Hired transport (daladala, bodaboda, taxi) costs money every working day and takes longer, so you have fewer hours for work. Your own vehicle costs fuel but saves time. Walking is free but slow and tiring.') + '</div><ul class="list">' + list + '</ul><details data-d="veh"><summary>' + tx('Buy or sell a vehicle') + '</summary><ul class="list">' + vh + '</ul><div class="small muted">' + tx('A motorcycle also lets you work as a bodaboda rider or hire a rider. A private jet makes trips abroad fast.') + '</div></details>');
  }
  function providersCard(v) {
    const me = v.me; const M = ['food', 'retail', 'transport', 'energy', 'water', 'hospitality', 'telecom'];
    const rows = M.map((m) => { const fs = v.firms.filter((f) => f.market === m && f.kind === 'firm' && !(me.late && f.system)).sort((a, b) => a.price - b.price); const cur = (me.prov || {})[m] || '';
      return '<form class="provrow" data-market="' + m + '"><div class="small grow"><b>' + tx(K.MARKETS[m].name) + '</b><div class="muted">' + tx('market price {x}', { x: fmt(v.country.prices[m], 0) }) + '</div></div><select name="orgId" data-k="prov-' + m + '">' + opt('', T('Best offer (the system picks)'), cur) + fs.map((f) => opt(f.id, f.name + ' · ' + fmt(f.price, 0), cur)).join('') + '</select>' + btn('Save', { do: 'act', type: 'setProvider' }, 'sm alt') + '</form>'; }).join('');
    return '<details data-d="prov" class="card"><summary><b>🛒 ' + tx('Where I buy services') + '</b></summary><div class="small muted" style="margin:6px 0">' + tx('Choose the company you buy each service from, or let the cheapest seller serve you. A company only serves you while it has stock.') + '</div>' + rows + '</details>';
  }
  function travelCard(v) {
    const me = v.me, C = v.country; if (!v.others.length) return '';
    return '<div id="travel"></div>' + travelCard0(v);
  }
  function travelCard0(v) {
    const me = v.me, C = v.country;
    if (me.moving) return card('✈ ' + tx('Move to another country'), '<div class="small">' + tx('You are travelling to {c}.', { c: ((v.others.find((o) => o.id === me.moving.to) || {}).name || '') }) + '</div>');
    const own = me.veh || {}; const TV = K.TRAVEL; const nm = { bus: 'Bus', flight: 'Airline flight', car: 'My car', jet: 'My private jet', charter: 'Hired private jet' };
    const vias = Object.keys(TV).filter((k) => !TV[k].own || own[TV[k].own] > 0);
    const S0 = S.via2 && vias.includes(S.via2) ? S.via2 : 'bus';
    const cost = (k) => 300000 * TV[k].k * C.prices.transport / K.MARKETS.transport.p0;
    const sel = '<label>' + tx('How you travel') + '</label><select data-onchange="setVia2" data-k="via2">' + vias.map((k) => opt(k, T(nm[k]) + ' · ' + T('{h} hours', { h: TV[k].h }) + ' · ' + short(cost(k)), S0)).join('') + '</select>';
    const ints = v.others.map((o) => { const bl = ((v.world || {}).blocs || []).find((b) => b.members.includes(o.id) && b.members.includes(me.country)); const free = bl && bl.type === 'cm'; return '<li><div class="grow"><div class="t" style="color:' + cColor(o.id) + '">' + esc(o.name) + '</div><div class="small muted">' + (free ? tx('Common market: no visa needed') : tx('Visa {x} {c}', { x: short(o.immig.visa), c: o.currency })) + ' · ' + tx('1 {a} = {r} {b}', { a: C.currency, r: fmt(o.fx / C.fx, 3), b: o.currency }) + ' · ' + tx('score') + ' ' + o.score.total + (o.labour ? ' · ' + tx('minimum wage {x} {c}', { x: short(o.labour.minWage), c: o.currency }) : '') + '</div></div>' + btn('Emigrate', { do: 'act', type: 'emigrate', to: o.id, via: S0, confirm: 'Leave your country? You will lose your job and pay transport and visa fees.' }, 'sm alt') + '</li>'; }).join('');
    return card('✈ ' + tx('Move to another country'), '<div class="small muted">' + tx('The trip takes hours, not days: from about 3 hours by private jet to 20 hours by bus. Your money is converted at the exchange rate. You need a work permit (unless in a common market) and can apply for citizenship after one year. Loans or court cases block travel.') + '</div>' + sel + '<ul class="list">' + ints + '</ul>' + (me.citizen !== me.country ? '<div class="small">' + tx('You are a citizen of {c}.', { c: me.citizenName }) + '</div>' + btn('Apply for citizenship', { do: 'act', type: 'applyCitizenship' }, 'sm') : ''));
  }
  H.setVia2 = (el) => { S.via2 = el.value; render(); };
  H.enrolSchool = (b) => { const hp = document.getElementById('hp-enrol'); act({ type: b.dataset.type, halfPay: hp && hp.checked ? '1' : '' }); };
  // ---- STUDY
  function studyTab(v) {
    const me = v.me, C = v.country; let h = '';
    if (v.quiz && v.quiz.kind !== 'interview') h += quizCard(v);
    if (me.study) h += card(tx('Studying: {l} in {f}', { l: K.LEVELS[me.study.level], f: K.FIELDS[me.study.field] }) + (me.study.part ? ' (' + tx('evening') + ')' : ''), '<div class="grid2">' + stat('Days left', fmt(me.study.daysLeft)) + stat('Exam average', me.study.exams.length ? pct(me.study.exams.reduce((a, b) => a + b, 0) / me.study.exams.length, 0) : '–') + '</div><div class="small k" style="margin-top:6px">' + tx('Scores') + ': ' + (me.study.exams.length ? me.study.exams.map((x) => x + '%').join(', ') : '–') + '. ' + tx('Pass mark 50%. An average of 70% or more is grade A (First Class).') + '</div><button class="btn alt sm" style="margin-top:8px" data-do="act" data-type="dropStudy" data-confirm="Drop out? Fees already paid are lost.">' + tx('Drop out') + '</button>', 'hero');
    if (me.study) h += calendarCard(v);
    if (!me.study && v.v413 && v.v413.scholar) h += '<div class="card goodbox small">🏅 ' + tx('You won a full government scholarship for a {l}: the government pays all its tuition. Apply below.', { l: K.LEVELS[v.v413.scholar] }) + '</div>';
    if (me.study) {} else if (me.applied) h += card(tx('Application: {l} in {f}', { l: K.LEVELS[me.applied.level], f: K.FIELDS[me.applied.field] }), '<div class="small">' + tx('Entrance test') + ': ' + (me.applied.score == null ? '<b>' + tx('not yet taken') + '</b>' : me.applied.score + '%') + '. ' + tx('Admission at the next intake ({d}).', { d: dayLabel(C.nextIntake) }) + '</div><button class="btn alt sm" style="margin-top:8px" data-do="act" data-type="withdrawApplication">' + tx('Withdraw') + '</button>');
    else if (!me.school.cseePass && me.edu.level < 1) { h += card(tx('Apply to the National University'), '<div class="small">' + tx('To apply for a Diploma you need the Certificate of Secondary Education (CSEE) with at least 50%. Pass the school examinations below first.') + '</div>'); }
    else {
      const levels = [1, 2, 3, 4].filter((l) => me.edu.level < l && me.edu.level >= K.PROG[l].req || (l <= me.edu.level));
      const okL = levels.filter((l) => me.edu.level >= K.PROG[l].req);
      h += card(tx('Apply to the National University'), '<form><label>' + tx('Programme') + '</label><select name="level" data-k="st-level">' + okL.map((l) => opt(l, T(K.LEVELS[l]) + ' · ' + T('{d} days', { d: K.COURSE[l].len }) + ' · ' + T('{s} seats', { s: C.seats[l] }) + ' · ' + T('fees {x}', { x: short(K.PROG[l].fee * C.cpi / 100) }), '')).join('') + '</select><label>' + tx('Field of study') + '</label><select name="field" data-k="st-field">' + fieldOpts(me.edu.field || 'econ') + '</select><label>' + tx('Mode') + '</label><select name="mode" data-k="st-mode">' + opt('full', T('Full-time'), 'full') + opt('part', T('Evening (part-time, keep your job, takes 50% longer)'), '') + '</select><label class="chk"><input type="checkbox" name="heslb" checked data-k="st-loan"> ' + tx('Ask the government for a student loan, repaid at 15% of salary after graduation.') + '</label><div class="grid2"><div>' + inp('tuitionLoan', 'Tuition loan for each half of the fees', Math.round(K.PROG[okL[0] || 1].fee / 2 * C.cpi / 100), 'number', 'st-tl') + '</div><div>' + inp('stipend', 'Monthly stipend (living costs), up to {x}', Math.round(C.labour.minWage), 'number', 'st-sp').replace('{x}', short(C.labour.minWage * 1.5)) + '</div></div><div class="small muted">' + tx('Write how much you want. The government lends up to the fees due (at least half of them) and up to 1.5 times the minimum wage a month as stipend. Diploma, bachelor, masters and PhD students may also work.') + '</div>' + viaSelect(v, 'st-via') + '<button class="btn block" data-do="act" data-type="applyStudy">' + tx('Apply and take the entrance test') + '</button></form><div class="small muted">' + tx('Diploma 30 days (one examination); Bachelor 60 days (first semester examination from day 10 to 30, final examination from day 40 to 60). Pass mark 50%.') + '</div>');
    }
    h += schoolCard(v);
    h += card(tx('My qualifications'), (me.school.pslePass || me.school.cseePass ? '<ul class="list">' + (me.school.pslePass ? '<li><div class="grow"><div class="t">' + tx('Primary school certificate (PSLE)') + '</div><div class="small muted">' + (me.school.psle != null ? me.school.psle + '%' : tx('passed')) + '</div></div></li>' : '') + (me.school.cseePass ? '<li><div class="grow"><div class="t">' + tx('Certificate of Secondary Education (CSEE)') + '</div><div class="small muted">' + (me.school.csee != null ? me.school.csee + '%' : tx('passed')) + '</div></div></li>' : '') + '</ul>' : '') + (me.edu.awards.length ? '<ul class="list">' + me.edu.awards.map((a) => '<li><div class="grow"><div class="t">' + tx(K.LEVELS[a.level]) + ' · ' + tx(K.FIELDS[a.field]) + '</div><div class="small muted">' + tx(a.cls) + ' · ' + a.gpa + '%</div></div></li>').join('') + '</ul>' : '<div class="muted small">' + tx('No certificate yet.') + '</div>') + (me.heslb > 0 ? '<div class="small muted">' + tx('Student loan balance') + ': ' + money(me.heslb) + '</div>' : ''));
    const comp = (map, names) => Object.keys(map).map((k) => { const p = Math.min(100, Math.round(map[k] * 100)); return '<div style="margin:5px 0"><div class="small" style="display:flex;justify-content:space-between"><span>' + tx(names[k]) + '</span><b>' + p + '</b></div>' + bar(p) + '</div>'; }).join('');
    h += card(tx('How suited am I for each institution?'), '<div class="small muted" style="margin-bottom:6px">' + tx('Competence depends on level, field and grades. Low competence harms your organisation and your country.') + '</div>' + comp(me.competence, Object.keys(K.INST).reduce((a, k) => ((a[k] = K.INST[k].name), a), {})));
    h += '<details data-d="indcomp" class="card"><summary>' + tx('…and for running each type of company') + '</summary>' + comp(me.indComp, Object.keys(K.IND).reduce((a, k) => ((a[k] = K.IND[k].name), a), {})) + '</details>';
    return h;
  }

  function schoolCard(v) {
    const me = v.me, sc = me.school; if (sc.cseePass && me.edu.level >= 1) return '';
    const P = K.COURSE.psle, Q = K.COURSE.csee;
    let h = '<div class="small muted">' + tx('Pass mark: 50%. Each examination has 5 questions. A score of 70% or more is grade A.') + '</div><ul class="list">';
    let ps = sc.pslePass ? '✓ ' + tx('Passed') + (sc.psle != null ? ' · ' + sc.psle + '%' : '') : sc.pri ? tx('In primary school. The PSLE opens {d}.', { d: dayLabel(sc.pri.examDay) }) : sc.psle != null ? tx('Last score {x}%: not passed', { x: sc.psle }) : tx('Primary school lasts {d} days: the PSLE opens after {e} days and stays open {w} days.', { d: P.len, e: P.win[0], w: P.win[1] - P.win[0] });
    h += '<li><div class="grow"><div class="t">1. ' + tx('Primary School Leaving Examination (PSLE)') + '</div><div class="small muted">' + ps + '</div></div>' + (sc.pslePass || sc.pri ? '' : btn(tx('Enrol in primary school ({x})', { x: short(sc.fees.psle) }), { do: 'enrolSchool', type: 'sitPSLE' }, 'sm')) + '</li>';
    let cs = '';
    if (sc.cseePass) cs = '✓ ' + tx('Passed') + (sc.csee != null ? ' · ' + sc.csee + '%' : '');
    else if (sc.sec) cs = tx('Enrolled. The examination opens {d}.', { d: dayLabel(sc.sec.examDay) });
    else cs = sc.csee != null ? tx('Last score {x}%: not passed', { x: sc.csee }) : sc.pslePass ? tx('Secondary school lasts {d} days: the CSEE opens after {e} days and stays open {w} days.', { d: Q.len, e: Q.win[0], w: Q.win[1] - Q.win[0] }) : tx('Requires the PSLE.');
    h += '<li><div class="grow"><div class="t">2. ' + tx('Certificate of Secondary Education Examination (CSEE)') + '</div><div class="small muted">' + cs + '</div></div>' + (!sc.cseePass && !sc.sec && sc.pslePass ? btn(sc.csee != null ? tx('Resit the CSEE ({x})', { x: short(sc.fees.resit) }) : tx('Enrol ({x})', { x: short(sc.fees.csee) }), { do: 'enrolSchool', type: 'enrolSecondary' }, 'sm') : '') + '</li>';
    h += '<li><div class="grow"><div class="t">3. ' + tx('University: Diploma') + '</div><div class="small muted">' + tx('Requires the CSEE with at least 50%, then an entrance test with at least 50%.') + '</div></div></li></ul>';
    const working = !!(me.job || me.cj); const pupilNow = !!(sc.pri || sc.sec);
    h += '<div class="small ' + (pupilNow ? 'warnbox' : 'muted') + '" style="margin-top:6px">' + tx('Pupils in primary and secondary school may not work. The government pays their daily costs (food, travel and basic living) while they study. A pupil who qualifies may still work at half pay.') + '</div>';
    if (pupilNow) h += '<div class="row" style="margin-top:6px">' + (me.halfPay ? '<span class="small grow">✓ ' + tx('You work at half pay while at school.') + '</span>' + btn('Stop working', { do: 'act', type: 'setHalfPay', on: '', confirm: 'Leave your work and concentrate on school?' }, 'sm alt') : '<span class="small grow">' + tx('You do not work while at school.') + '</span>' + btn('Work at half pay', { do: 'act', type: 'setHalfPay', on: '1' }, 'sm alt')) + '</div>';
    else if (working && !sc.cseePass) h += '<label class="chk" style="margin-top:6px"><input type="checkbox" id="hp-enrol" data-k="hp-enrol"> ' + tx('Keep working at half pay while at school') + '</label>';
    return card('🏫 ' + tx('School examinations'), h);
  }
  function calendarCard(v) {
    const st = v.me.study, d0 = v.clock.day; const ev = []; const n = (st.wins || []).length;
    (st.wins || []).forEach((w, i) => { ev.push([w[0], '📝 ' + T(n > 1 ? (i === n - 1 ? 'Final examination opens' : 'First semester examination opens') : 'Semester examination opens')]); ev.push([w[1], '⏰ ' + T('Examination closes')]); });
    if (!st.paid2) ev.push([st.start + Math.floor(st.len / 2), '💳 ' + T('Second fee instalment: {x}', { x: money(st.feeSem) })]);
    ev.push([st.start + st.len, '🎓 ' + T('Graduation')]); ev.sort((a, b) => a[0] - b[0]);
    return card('📅 ' + tx('University calendar'), '<div class="small">' + tx('The programme lasts {d} days (about {r}). Pass mark 50%; 70% or more is grade A.', { d: st.len, r: dur(st.len * v.clock.dayMs) }) + '</div><ul class="list">' + ev.map((e) => '<li><div class="grow"><div class="t' + (e[0] < d0 ? ' muted' : '') + '">' + e[1] + '</div><div class="small muted">' + dayLabel(e[0]) + ' · ' + (e[0] - d0 > 0 ? tx('in {d} days (about {t})', { d: e[0] - d0, t: dur((e[0] - d0) * v.clock.dayMs) }) : e[0] === d0 ? tx('today') : tx('done')) + '</div></div></li>').join('') + '</ul><div class="small muted">' + tx('Graduates with grade A get jobs without an interview and a 10% grade allowance on their salary.') + '</div>');
  }
  const netsOf = (v) => v.firms.filter((f) => f.market === 'telecom' && f.kind === 'firm' && !(v.me.late && f.system));
  function curVia(v) { const nets = netsOf(v); return S.via && (S.via === 'hand' || nets.some((f) => f.id === S.via)) ? S.via : (nets[0] ? nets[0].id : 'hand'); }
  function viaSelect(v, k) {
    const nets = netsOf(v); const cur = curVia(v);
    return '<label>' + tx('Send it with') + '</label><select name="via" data-k="' + k + '">' + nets.map((f) => opt(f.id, T('Network: {n}', { n: f.name }), cur)).join('') + opt('hand', T('Deliver by hand (bus fare and 2 hours)'), cur) + '</select>';
  }
  function gigCard(v) {
    const me = v.me, C = v.country; const G = K.GIGS || {}; const late = me.late; const own = Object.assign({}, me.assets || {}, me.veh || {});
    const daily = (g) => short(C.labour.minWage * g.pay / 30);
    const has = (g) => g.self || (g.asset && own[g.asset] > 0);
    const assetName = (a) => (K.ASSETS[a] || K.VEHICLES[a] || {}).name || '';
    const assetCost = (a) => ((K.ASSETS[a] || {}).cost || ((K.VEHICLES[a] || {}).cost || 0)) * C.cpi / 100;
    let h = '';
    if (me.cj) h += '<div class="note"><b>' + tx('Casual post') + ':</b> ' + tx(G[me.cj.gig].name) + ' · ' + esc(me.cj.by) + ' · ' + pieceTxt(me.cj) + (me.cj.last != null ? ' · ' + tx('yesterday you made {n} {u}', { n: me.cj.last, u: T(me.cj.unit) }) : '') + ' ' + btn('Leave', { do: 'act', type: 'leaveCasual', confirm: 'Leave this casual work?' }, 'sm alt') + '</div>';
    const list = Object.keys(G).filter((k) => !late || has(G[k]) || G[k].asset).map((k) => { const g = G[k]; const on = !me.cj && (me.gig === k || (!me.gig && k === 'vibarua')); const needs = g.asset && !(own[g.asset] > 0);
      return '<li><div class="grow"><div class="t">' + tx(g.name) + (on && (!late || has(g)) ? ' <span class="pill good">✓ ' + tx('your choice') + '</span>' : '') + '</div><div class="small muted">' + tx(g.desc) + ' · ' + tx('about {x}/day', { x: daily(g) }) + ' · ' + tx('{h} hours a day', { h: g.h || 6 }) + (needs ? ' · ' + tx('needs a {a} ({x})', { a: T(assetName(g.asset)), x: short(assetCost(g.asset)) }) : g.asset ? ' · ' + tx('you own the equipment') : '') + '</div></div>' + (on && (!late || has(g)) ? '' : btn(needs ? 'Buy and start' : 'Choose', { do: 'act', type: 'setGig', gig: k, confirm: needs ? T('Buy a {a} for {x} and start this work?', { a: T(assetName(g.asset)), x: money(assetCost(g.asset)) }) : '' }, 'sm alt')) + '</li>'; }).join('');
    h += '<div class="small muted" style="margin:6px 0">' + (late ? tx('After the first week, casual work comes from an employer who advertises it (below), or from your own equipment such as a motorcycle, stall or sewing machine.') : tx('In the first week anyone can do casual work. From day {d}, labourers, porters, farm hands and domestic workers need an employer, and other work needs your own equipment.', { d: K.OPEN_DAYS })) + '</div><h3>' + tx('Work for yourself') + '</h3><ul class="list">' + list + '</ul>';
    const cj = v.cjobs || [];
    h += '<h3>' + tx('Casual vacancies ({n})', { n: cj.length }) + '</h3>' + (cj.length ? '<ul class="list">' + cj.slice(0, 15).map((j) => '<li><div class="grow"><div class="t">' + tx(G[j.gig].name) + '</div><div class="small muted">' + esc(j.by) + ' · ' + pieceTxt(j) + '</div></div><div class="center"><b>' + short(j.wage) + '</b><div class="small muted">/' + tx('day') + '</div>' + (me.cj ? '' : btn('Take', { do: 'act', type: 'takeCasual', id: j.id }, 'sm')) + '</div></li>').join('') + '</ul>' : '<div class="small muted">' + tx('Nobody advertises casual work right now.') + '</div>');
    if (me.job) h += '<div class="opsrow"><div class="small grow">' + tx('Do casual work in your free hours as well as your job') + '</div>' + btn(me.gigPlus ? 'On' : 'Off', { do: 'act', type: 'setGigPlus', on: me.gigPlus ? '' : '1' }, 'sm ' + (me.gigPlus ? 'good' : 'alt')) + '</div>';
    // owners of equipment and households can advertise for a worker
    const postable = Object.keys(G).filter((k) => (G[k].asset && own[G[k].asset] > 0) || (G[k].emp || []).includes('player'));
    const posts = me.cjPosts || [];
    h += '<details data-d="cjpost"><summary>' + tx('Hire a casual worker ({n})', { n: posts.length }) + '</summary><div class="small muted">' + tx('Advertise work on your own equipment (a bodaboda rider for your motorcycle, a cook for your stall…) or at home (domestic worker, tutor). You pay the daily wage and keep what the work earns.') + '</div>' +
      (posts.length ? '<ul class="list">' + posts.map((j) => '<li><div class="grow"><div class="t">' + tx(G[j.gig].name) + '</div><div class="small muted">' + pieceTxt(j) + ' · ' + (j.worker ? tx('worker: {n}', { n: j.worker }) + (j.last != null ? ' · ' + tx('made {n} yesterday', { n: j.last }) : '') : tx('waiting for a worker')) + '</div></div>' + btn('Close', { do: 'act', type: 'closeCasual', id: j.id }, 'sm alt') + '</li>').join('') + '</ul>' : '') +
      (postable.length ? casualForm('', postable, C) : '') +
      '<h3>' + tx('Buy equipment') + '</h3><ul class="list">' + Object.keys(K.ASSETS).map((a) => '<li><div class="grow"><div class="t">' + tx(K.ASSETS[a].name) + (own[a] ? ' · ' + tx('you own {n}', { n: own[a] }) : '') + '</div><div class="small muted">' + short(assetCost(a)) + '</div></div>' + btn('Buy', { do: 'act', type: 'buyAsset', kind: a }, 'sm alt') + '</li>').join('') + '</ul><div class="small muted">' + tx('Motorcycles are bought in the Life tab under Transport.') + '</div></details>';
    return '<details data-d="gigs" class="card"' + (me.job ? '' : ' open') + '><summary><b>🧺 ' + tx('Casual work (vibarua)') + '</b> · <span class="small">' + (me.cj ? tx(G[me.cj.gig].name) : late && !has(G[me.gig] || {}) ? tx('none') : tx((G[me.gig] || G.vibarua).name)) + '</span></summary>' + h + '</details>';
  }
  function workPerfCard(v) {
    const me = v.me; const W = me.work || {}; const rows = [];
    if (me.job) rows.push([T(me.job.title) + ' · ' + esc(me.job.org) + ' <span class="pill good">' + tx('now') + '</span>', me.job.earned || 0, me.job.commute || 0, tx('since {d}', { d: dayLabel(me.job.since) })]);
    if (W.gigM || W.gigCommuteM) rows.push([tx('Casual work') + ' <span class="pill">' + tx('this month') + '</span>', W.gigM, W.gigCommuteM, '']);
    if (W.cjEarnM) rows.push([tx('Workers I hire (casual)') + ' <span class="pill">' + tx('this month') + '</span>', W.cjEarnM, 0, '']);
    if (W.last && (W.last.gigM || W.last.cjEarnM)) rows.push([tx('Casual work') + ' <span class="pill">' + tx('last month') + '</span>', (W.last.gigM || 0) + (W.last.cjEarnM || 0), W.last.gigCommuteM || 0, '']);
    (W.hist || []).slice().reverse().forEach((j) => rows.push([T(j.title) + ' · ' + esc(j.org), j.earned, j.commute, dayLabel(j.since) + ' – ' + dayLabel(j.until)]));
    if (!rows.length) return '';
    let te = 0, tc = 0; rows.forEach((r) => { te += r[1] || 0; tc += r[2] || 0; });
    return card('📈 ' + tx('How my jobs perform'), '<div class="scroll"><table><tr><th>' + tx('Work') + '</th><th class="n">' + tx('Earned (after tax)') + '</th><th class="n">' + tx('Transport') + '</th><th class="n">' + tx('Net') + '</th></tr>' + rows.map((r) => '<tr><td>' + r[0] + (r[3] ? '<div class="small muted">' + r[3] + '</div>' : '') + '</td><td class="n">' + fmt(r[1]) + '</td><td class="n">' + fmt(r[2]) + '</td><td class="n ' + (r[1] - r[2] >= 0 ? 'goodtxt' : 'badtxt') + '">' + fmt((r[1] || 0) - (r[2] || 0)) + '</td></tr>').join('') + '<tr class="tot"><td>' + tx('Total') + '</td><td class="n">' + fmt(te) + '</td><td class="n">' + fmt(tc) + '</td><td class="n">' + fmt(te - tc) + '</td></tr></table></div><div class="small muted">' + tx('Transport is what you paid to get to work. Change it in the Life tab.') + '</div>');
  }
  // ---- JOBS
  function jobsTab(v) {
    const me = v.me, C = v.country; let h = '';
    if (v.quiz && v.quiz.kind === 'interview') h += quizCard(v);
    if (me.job) h += card(tx(me.job.title) + (me.job.gradeA ? ' <span class="pill good">' + tx('Grade A') + '</span>' : ''), '<div class="small">' + esc(me.job.org) + ' · ' + money(me.job.wage) + ' ' + esc(C.currency) + ' ' + tx('per month (gross)') + (me.job.gradeA ? ' · ' + tx('includes a 10% grade A allowance') : '') + '</div><div class="small muted">' + tx('PAYE income tax and 10% social security are deducted from your salary. Pay is cut on days when you cannot work the full {h} hours.', { h: me.hours.job || 8 }) + '</div><button class="btn alt sm" style="margin-top:8px" data-do="act" data-type="quitJob" data-confirm="Resign from this job?">' + tx('Resign') + '</button>', 'hero');
    h += gigCard(v);
    if (v.v413) { const X = v.v413; h += '<details class="card" data-d="payscale"><summary><b>💼 ' + tx('Pay scale by education') + '</b></summary><div class="small muted" style="margin:4px 0">' + tx('Professional posts pay at least this much a month; the higher your education, the higher the pay.') + '</div><table><tr><th></th><th class="n">' + tx('Companies') + '</th><th class="n">' + tx('Public service') + '</th></tr>' + [1, 2, 3, 4].map((l, i) => '<tr><td>' + tx(K.LEVELS[l]) + '</td><td class="n">' + money(X.scale[i]) + '</td><td class="n">' + money(X.pub[i]) + '</td></tr>').join('') + '</table></details>'; }
    h += card('', '<div class="small">' + tx('To apply you send your application through a mobile network (a small fee) or deliver it by hand. Professional posts need a short letter. Each application has a 5-question interview within 5 days; below 50% you are not hired.') + ' ' + (me.gradeA ? '<b class="goodtxt">' + tx('You have grade A: you are hired without an interview.') + '</b>' : '') + '</div>' + viaSelect(v, 'via-top').replace('<select name="via"', '<select name="via" data-onchange="setVia"'));
    const jl = (j) => { const okL = me.edu.level >= j.minLevel && !(me.study && !me.study.part); const id = esc(j.id);
      return '<li style="display:block"><details data-d="ja-' + id + '"><summary style="display:flex;gap:8px;align-items:center"><div class="grow"><div class="t">' + tx(j.title) + ' <span class="pill' + (j.kind === 'prof' ? ' warn' : '') + '">' + tx(j.kind === 'prof' ? 'professional' : 'manual') + '</span></div><div class="small muted">' + esc(j.org) + ' · ' + tx('needs') + ' ' + tx(K.LEVEL_SHORT[j.minLevel]) + (j.field ? ' · ' + tx(K.FIELDS[j.field]) : '') + ' · ' + tx('{h} hours a day', { h: 8 }) + '</div></div><div class="center"><b>' + short(j.wage) + '</b><div class="small muted">/' + tx('month') + '</div>' + (j.applied ? '<span class="pill good">' + tx('applied') + '</span>' : '') + '</div></summary>' +
        (j.applied ? '' : '<form data-job-id="' + id + '"><input type="hidden" name="via" value="' + esc(curVia(v)) + '">' + (j.kind === 'prof' ? '<label>' + tx('Application letter') + '</label><textarea name="msg" maxlength="300" data-k="msg-' + id + '" placeholder="' + esc(T('Why are you the right person for this job?')) + '" style="min-height:60px"></textarea>' : '') + '<button class="btn sm block" data-do="act" data-type="applyJob"' + (okL ? '' : ' disabled') + '>' + tx('Send application') + '</button></form>') + '</details></li>'; };
    const pub = v.jobs.filter((j) => j.inst), priv = v.jobs.filter((j) => !j.inst);
    h += card('🏛 ' + tx('Public institutions'), '<div class="small muted">' + tx('Citizens only. The best-qualified graduates in the right field are appointed; a criminal record disqualifies you.') + '</div>' + (pub.length ? '<ul class="list">' + pub.map(jl).join('') + '</ul>' : '<div class="small muted">' + tx('No public vacancies.') + '</div>'));
    h += card(tx('Companies'), (me.late ? '<div class="small muted">' + tx('Only jobs advertised by business owners are listed.') + '</div>' : '') + (priv.length ? '<ul class="list">' + priv.map(jl).join('') + '</ul>' : '<div class="small muted">' + tx('No vacancies right now.') + '</div>'));
    if (me.apps.length) h += card(tx('My applications'), '<ul class="list">' + me.apps.slice(-12).reverse().map((a) => '<li><div class="grow"><div class="t">' + tx(a.job || '') + '</div><div class="small muted">' + esc(a.org || '') + (a.interview != null ? ' · ' + tx('interview') + ' ' + a.interview + '%' : '') + '</div></div><span class="pill ' + (a.status === 'hired' ? 'good' : a.status === 'pending' ? 'warn' : a.status === 'failed' ? 'bad' : '') + '">' + tx(a.status) + '</span></li>').join('') + '</ul>');
    h += workPerfCard(v);
    if (me.edu.awards.some((a) => a.field === 'lang')) h += card('🗣 ' + tx('Offer translation services'), '<form class="row"><input name="fee" type="text" inputmode="decimal" value="' + me.translatorFee + '" data-k="trfee">' + btn('Save fee per message', { do: 'act', type: 'setTranslator' }) + '</form><div class="small muted">' + tx('Players who chat across languages pay you this fee for each message. 0 = off.') + '</div>');
    return h;
  }
  H.setVia = (el) => { S.via = el.value; render(); };
  // ---- MONEY
  function moneyTab(v) {
    const me = v.me, C = v.country; let h = '';
    if (me.history) h += historyCard(v);
    const banks = v.firms.filter((f) => f.kind === 'bank'); const okBanks = banks.filter((b) => !(me.late && b.system));
    const sv = (v.svc || {}).list || []; const noBank = me.late && sv.some((x) => x.k === 'bank' && !x.ok);
    h += card('', '<div class="grid3">' + stat('Wallet', short(me.cash)) + stat('Deposit', short(me.deposit)) + stat('Credit rating', T(me.credit >= 0.9 ? 'Good' : me.credit >= 0.5 ? 'Fair' : 'Poor')) + '</div>', 'hero');
    h += card(tx('Banks'), (noBank ? '<div class="alertbox small">' + tx('No citizen has opened a bank or microfinance in {c}, so nobody can save or borrow. You can still withdraw old savings.', { c: C.name }) + '</div>' : me.late ? '<div class="small muted">' + tx('The state bank only keeps old accounts. Save and borrow at banks opened by citizens.') + '</div>' : '') + '<table><tr><th>' + tx('Bank') + '</th><th class="n">' + tx('Lending') + '</th><th class="n">' + tx('Deposit') + '</th></tr>' + banks.map((b) => '<tr><td>' + esc(b.name) + (b.system ? ' <span class="pill">' + tx('state') + '</span>' : '') + (me.bankId === b.id ? ' <span class="pill good">' + tx('mine') + '</span>' : '') + '</td><td class="n">' + pct(b.lendRate) + '</td><td class="n">' + pct(b.depRate) + '</td></tr>').join('') + '</table><form><div class="row"><div><label>' + tx('Bank') + '</label><select name="bankId" data-k="m-bank">' + (okBanks.length ? okBanks : banks).map((b) => opt(b.id, b.name, me.bankId)).join('') + '</select></div><div>' + inp('amount', 'Amount', null, 'number', 'm-amt', ' inputmode="numeric" data-clear') + '</div></div><div class="row" style="margin-top:8px">' + btn('Deposit', { do: 'act', type: 'deposit' }) + btn('Withdraw', { do: 'act', type: 'withdraw' }, 'alt') + '</div></form><div class="small muted" style="margin-top:6px">' + tx('Charges: withdrawal 0.5% (at least {a}), monthly account fee {b}, bank transfer 0.3% (at least {a}). Interest is paid at the end of each month, less 10% withholding tax. Salaries are paid into your account.', { a: money(1000 * C.cpi / 100), b: money(1500 * C.cpi / 100) }) + '</div>');
    h += statementCard(v);
    h += card(tx('Send money'), '<form><label>' + tx('To') + '</label><select name="to" data-k="sm-to">' + v.people.map((p) => opt(p.id, p.n + (p.c !== me.country ? ' (' + (v.others.find((o) => o.id === p.c) || {}).name + ')' : ''), '')).join('') + '</select>' + inp('amount', 'Amount', null, 'number', 'sm-amt', ' data-clear') + '<label>' + tx('From') + '</label><select name="from" data-k="sm-from">' + opt('wallet', T('Wallet (mobile money, fee {p}%)', { p: C.bot.mmFee }), 'wallet') + (me.bankId ? opt('bank', T('My bank account (bank transfer, 0.3%)'), '') : '') + '</select><div class="small muted">' + tx('Money sent abroad is converted at the exchange rate. Money goes into the receiver\'s bank account if they have one.') + '</div>' + btn('Send', { do: 'act', type: 'sendMoney' }, 'block') + '</form>');
    h += loanCalcCard(v, okBanks.length ? okBanks : banks);
    h += card(tx('Borrow'), '<form><label>' + tx('Bank') + '</label><select name="bankId" data-k="l-bank">' + (okBanks.length ? okBanks : banks).map((b) => opt(b.id, b.name + ' (' + b.lendRate + '%)', '')).join('') + '</select><label>' + tx('Borrower') + '</label><select name="orgId" data-k="l-org">' + opt('', T('Me (personal loan)'), '') + v.myOrgs.filter((o) => o.country === me.country).map((o) => opt(o.id, o.name, '')).join('') + '</select><div class="row"><div>' + inp('amount', 'Amount', null, 'number', 'l-amt', ' data-clear') + '</div><div>' + inp('months', 'Months', 12, 'number', 'l-m') + '</div><div>' + inp('graceMonths', 'Grace months', 0, 'number', 'l-g') + '</div></div><label>' + tx('Message to the bank: purpose of the loan') + '</label><textarea name="purpose" maxlength="60" data-k="l-p" style="min-height:50px"></textarea>' + viaSelect(v, 'l-via') + btn('Apply for loan', { do: 'act', type: 'applyLoan' }, 'block') + '</form><div class="small muted" style="margin-top:6px">' + tx('3 missed monthly payments = default: your deposits are seized, your credit rating falls and companies face insolvency in court.') + '</div>');
    if (me.loans.length) h += card(tx('My loans'), '<ul class="list">' + me.loans.map((l) => '<li><div class="grow"><div class="t">' + esc(l.bank) + ' · ' + pct(l.rate) + '</div><div class="small muted">' + esc(l.purpose || '') + ' · ' + short(l.principal) + ' · ' + tx('balance') + ' ' + short(l.balance) + (l.missed ? ' · ' + tx('missed') + ' ' + l.missed : '') + '</div></div><span class="pill ' + (l.status === 'active' ? 'warn' : l.status === 'default' ? 'bad' : '') + '">' + tx(l.status) + '</span>' + (l.status === 'active' ? btn('Repay all', { do: 'act', type: 'repayLoan', 'loan-id': l.id }, 'sm alt') : '') + '</li>').join('') + '</ul>');
    h += helpCard(v);
    if (!me.history) h += historyCard(v);
    return h;
  }
  function stmtRows(lines) { return lines.map((x) => '<tr><td class="small">' + dayLabel(x.d) + '</td><td>' + tx(x.t, x.p) + '</td><td class="n ' + (x.x >= 0 ? 'goodtxt' : 'badtxt') + '">' + (x.x >= 0 ? '+' : '−') + fmt(Math.abs(x.x)) + '</td><td class="n">' + fmt(x.b) + '</td></tr>').join(''); }
  function statementCard(v) {
    const me = v.me, C = v.country; const st = me.stmt;
    let h = '<div class="small muted">' + tx('See every movement on your account: deposits, salaries, payments, transfers, interest received and bank charges.') + '</div>';
    if ((me.mini || []).length) h += '<h3>' + tx('Latest movements') + '</h3><div class="scroll"><table><tr><th>' + tx('Date') + '</th><th>' + tx('Description') + '</th><th class="n">' + tx('Amount') + '</th><th class="n">' + tx('Balance') + '</th></tr>' + stmtRows(me.mini) + '</table></div>';
    h += '<form class="row" style="margin-top:8px"><select name="days" data-k="st-days">' + [30, 90, 360].map((d) => opt(d, T('Last {d} days', { d }), 30)).join('') + '</select>' + '<button class="btn sm" data-do="act" data-type="requestStatement">' + tx('Request a bank statement ({x})', { x: money(2000 * C.cpi / 100) }) + '</button></form>';
    if (st) {
      const t = st.totals; const ch = Object.entries(st.charges || {});
      h += '<div class="stmt"><div class="stmth"><b>' + tx('Bank statement') + '</b>' + (st.bank ? ' · ' + esc(st.bank) : '') + '<div class="small muted">' + esc(v.me.name) + ' · ' + tx('{a} to {b}', { a: dayLabel(st.from), b: dayLabel(st.d) }) + '</div></div>' +
        '<div class="grid3">' + stat('Opening balance', short(st.open)) + stat('Money in', short(t.in)) + stat('Money out', short(t.out)) + '</div>' +
        '<div class="scroll"><table><tr><th>' + tx('Date') + '</th><th>' + tx('Description') + '</th><th class="n">' + tx('Amount') + '</th><th class="n">' + tx('Balance') + '</th></tr>' + (st.lines.length ? stmtRows(st.lines) : '<tr><td colspan="4" class="small muted">' + tx('No movements in this period.') + '</td></tr>') + '</table></div>' +
        '<table class="stmtsum"><tr><td>' + tx('Interest received') + '</td><td class="n goodtxt">' + fmt(t.int) + '</td></tr><tr><td>' + tx('Withholding tax on interest') + '</td><td class="n">' + fmt(t.tax) + '</td></tr>' + ch.map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n badtxt">' + fmt(x) + '</td></tr>').join('') + '<tr class="tot"><td>' + tx('Total bank charges') + '</td><td class="n">' + fmt(t.charge) + '</td></tr><tr class="tot"><td>' + tx('Closing balance') + '</td><td class="n">' + fmt(st.close) + '</td></tr></table></div>';
    }
    return card('🧾 ' + tx('Bank statement'), h);
  }
  function loanCalcCard(v, banks) {
    const me = v.me, C = v.country; const q = S.loanQ || { amount: 5000000, months: 24, grace: 0, bankId: (banks[0] || {}).id };
    const b = banks.find((x) => x.id === q.bankId) || banks[0] || { lendRate: 16, name: '' };
    let res = '';
    if (S.loanQ) {
      const t = E.loanTerms({ amount: num0(q.amount), months: q.months, grace: q.grace, rate: b.lendRate / 100, cpi: C.cpi }); const B = me.loanBasis || {}; const miss = E.loanMisses(t, B);
      const ok = (yes) => yes ? '<span class="goodtxt">✓</span>' : '<span class="badtxt">✗</span>';
      res = '<div class="grid3" style="margin-top:8px">' + stat('Monthly payment', short(t.pmt)) + stat('Total to repay', short(t.total)) + stat('Interest cost', short(t.interest)) + '</div>' + (t.grace ? '<div class="small muted">' + tx('During {g} grace months you pay nothing, but interest is added: you start repaying {x}.', { g: t.grace, x: money(t.atStart) }) + '</div>' : '') +
        '<table style="margin-top:6px"><tr><th>' + tx('Requirement') + '</th><th class="n">' + tx('Needed') + '</th><th class="n">' + tx('You have') + '</th><th></th></tr>' +
        '<tr><td>' + tx('Repayment time') + '</td><td class="n">' + tx('at most {n} months', { n: t.maxMonths }) + '</td><td class="n">' + t.months + '</td><td>' + ok(t.months <= t.maxMonths) + '</td></tr>' +
        '<tr><td>' + tx('Grace period') + '</td><td class="n">' + tx('at most {n} months', { n: t.maxGrace }) + '</td><td class="n">' + t.grace + '</td><td>' + ok(t.grace <= t.maxGrace) + '</td></tr>' +
        '<tr><td>' + tx('Monthly income') + '</td><td class="n">' + fmt(t.minIncome) + '</td><td class="n">' + fmt(B.income) + '</td><td>' + ok(B.income >= t.minIncome || B.collateral >= Math.max(t.collateral, t.amount)) + '</td></tr>' +
        '<tr><td>' + tx('Collateral (houses, vehicles, business share)') + '</td><td class="n">' + fmt(t.collateral) + '</td><td class="n">' + fmt(B.collateral) + '</td><td>' + ok(B.collateral >= t.collateral) + '</td></tr>' +
        '<tr><td>' + tx('Savings in the bank') + '</td><td class="n">' + fmt(t.savings) + '</td><td class="n">' + fmt(B.savings) + '</td><td>' + ok(B.savings >= t.savings) + '</td></tr>' +
        '<tr><td>' + tx('Credit rating') + '</td><td class="n">' + T(t.minCredit >= 0.8 ? 'Good' : 'Fair') + '</td><td class="n">' + T(B.credit >= 0.9 ? 'Good' : B.credit >= 0.5 ? 'Fair' : 'Poor') + '</td><td>' + ok(B.credit >= t.minCredit) + '</td></tr></table>' +
        (t.guarantor ? '<div class="small muted">' + tx('Small loans also need a guarantor who knows you.') + '</div>' : '') + (t.plan ? '<div class="small muted">' + tx('Large loans need a written business plan in your message to the bank.') + '</div>' : '') +
        '<div class="' + (miss.length ? 'alertbox' : 'small goodtxt') + ' small" style="margin-top:6px">' + (miss.length ? tx('The bank would probably refuse: {r}.', { r: miss.map((m) => T(m.t, m.p)).join('; ') }) : '✓ ' + tx('You meet the requirements. The bank would probably approve.')) + '</div><div class="small muted">' + tx('A longer repayment time lowers the monthly payment but costs more interest. A longer grace period raises the income the bank wants to see.') + '</div>';
    }
    return '<details data-d="loancalc" class="card"' + (S.loanQ ? ' open' : '') + '><summary><b>📋 ' + tx('What do I need for a loan?') + '</b></summary><form><div class="row"><div>' + inp('amount', 'Amount', q.amount, 'number', 'lc-a') + '</div><div>' + inp('months', 'Months', q.months, 'number', 'lc-m') + '</div><div>' + inp('grace', 'Grace months', q.grace, 'number', 'lc-g') + '</div></div><label>' + tx('Bank') + '</label><select name="bankId" data-k="lc-b">' + banks.map((x) => opt(x.id, x.name + ' (' + x.lendRate + '%)', q.bankId)).join('') + '</select><button class="btn block alt" data-do="loanCheck">' + tx('Show the requirements') + '</button></form>' + res + '</details>';
  }
  const num0 = (v) => { let t = String(v == null ? '' : v).trim().toLowerCase().replace(/[,\s_]/g, ''); let m = 1; if (/k$/.test(t)) m = 1e3; else if (/m$/.test(t)) m = 1e6; else if (/bn?$/.test(t)) m = 1e9; t = t.replace(/(bn|[kmb])$/, ''); return Math.max(0, Math.floor((Number(t) || 0) * m)); };
  H.loanCheck = (b) => { const o = vals(b); S.loanQ = { amount: o.amount, months: Math.max(1, +o.months || 12), grace: Math.max(0, +o.grace || 0), bankId: o.bankId }; render(); };
  // ---- BUSINESS
  function bizTab(v) {
    const me = v.me, C = v.country; let h = '';
    h += gapsCard(v) + leadsCard(v);
    const live = v.myOrgs.filter((o) => o.open), shut = v.myOrgs.filter((o) => !o.open);
    if (live.length) h += '<h3 class="sech">' + tx('My businesses ({n})', { n: live.length }) + '</h3><div class="small muted" style="margin:-4px 0 8px">' + tx('Tap a business to open it and manage it.') + '</div>';
    live.forEach((o) => { h += '<details class="card orgd" data-d="org-' + esc(o.id) + '"><summary>' + bizHeader(o) + '</summary>' + orgCard(v, o).replace(/^<div class="card">/, '<div class="orgbody">') + '</details>'; });
    h += regCard(v, !live.length);
    const joinable = v.firms.filter((f) => !f.system && f.legal !== 'sole' && !v.myOrgs.some((o) => o.id === f.id));
    if (joinable.length) h += card(tx('Invest in another company'), '<form><select name="orgId" data-k="j-org">' + joinable.map((f) => opt(f.id, f.name + ' (' + T(f.indName) + ' · ' + (f.aiOwned ? T('AI owners, ask at least {x}', { x: short(f.minStake) }) : T('owned by players')) + ')', '')).join('') + '</select><div class="small muted">' + tx('Owners share the profits equally. Players decide themselves; AI owners answer within a day and accept a fair offer.') + '</div>' + inp('capital', 'Amount to invest', 500000, 'number', 'j-cap') + btn('Request to become co-owner', { do: 'act', type: 'joinOrg' }, 'alt block') + '</form>');
    h += soeCard(v);
    h += bizPerfCard(v);
    h += mrCard(v);
    h += closedBizCard(shut);
    return h;
  }
  // closed businesses: kept out of the main list, grouped at the bottom; tap one to see its last statements

  // ---- v4.10: market analysis reports
  const MR_SRC = { local: 'Economist in this country', foreign: 'Economist from another country', gov: 'Government statistics officials', black: 'Leaked copy from a corrupt official' };
  function mrPanel(v, ind, host) {
    const M = v.mr; if (!M || S.readOnly) return ''; const Q = M.quotes[host] || {}; const I = K.IND[ind]; const cur = v.country.currency;
    const last = M.reports.find((r) => r.ind === ind && r.c === host);
    let b = '<div class="small muted">' + tx('Before you invest, buy a study of this market: how much people want each month, how much is already supplied, and the gap left for a new business.') + '</div>';
    if (last) b += '<div class="small" style="margin-top:4px">' + tx('You already have a report from {d}.', { d: dayLabel(last.day) }) + ' <button class="btn sm alt" data-do="noteGo" data-g="' + esc(JSON.stringify({ tab: 'biz', to: 'mr-' + last.id })) + '">' + tx('Open it') + '</button></div>';
    const row = (k, desc) => { const q = Q[k]; if (!q) return ''; return '<label class="mropt"><input type="radio" name="source" value="' + k + '"' + (k !== 'black' && !b.includes('checked') ? ' checked' : '') + ' data-k="mr-src-' + k + '"><div class="grow"><b>' + tx(MR_SRC[k]) + '</b> · ' + money(q.price) + ' ' + esc(cur) + '<div class="small muted">' + (k === 'local' || k === 'foreign' ? tx('by {b}', { b: q.by + (q.from ? ' (' + q.from + ')' : '') }) + ' · ' : '') + tx(desc) + '</div></div></label>'; };
    b += '<form data-ind="' + esc(ind) + '" data-country="' + esc(host) + '" style="margin-top:6px">' +
      row('local', 'Low price, reliable figures.') + row('foreign', 'No economist here, so one from abroad does it at a higher price.') + row('gov', 'No economist anywhere: the government sells it at a very high price.') +
      row('black', 'Cheapest, but illegal: the figures may be wrong by up to 30%, and if the police find out you go to court.') +
      btn('Get the report', { do: 'act', type: 'marketReport' }, 'block alt') + '</form>';
    return '<details data-d="mrbuy"><summary>📊 ' + tx('Market analysis report for {i}', { i: T(I.name) }) + '</summary>' + b + '</details>';
  }
  function mrTable(r) {
    const d = r.data; const n = (x) => fmt(x); const u = T(d.unit); const R = (l, x, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + tx(l) + '</td><td class="n">' + x + '</td></tr>';
    let t = '<table class="fs">';
    if (d.kind === 'market') {
      t += R('Quantity demanded per month', n(d.qd) + ' ' + u) + R('Quantity supplied per month (all producers)', n(d.qs) + ' ' + u) + R('Supplied by citizen businesses', n(d.qc) + ' ' + u) + R('Demand left unserved', n(d.qu) + ' ' + u) +
        R('Room for a new business', n(d.gap) + ' ' + u + ' / ' + T('month'), 'tot') + R('Market price', fmt(d.price, 2)) + R('Money spent in this market per month', short(d.spend)) + R('Competing citizen businesses', d.firms) +
        R('Possible profit a month if you serve the gap', short(d.margin)) + R('Minimum capital', short(d.minCap));
    } else {
      const L = { bank: ['People with money to save', 'Customers of citizen banks', 'People with no savings account'], insurer: ['People in the country', 'People with health insurance', 'People without insurance'], housing: ['Households', 'Houses built for rent or sale', 'Households still in family or state housing'] }[d.kind];
      t += R(L[0], n(d.qd)) + R(L[1], n(d.qs)) + R(L[2], n(d.qu), 'tot') + R('Competing businesses', d.firms) + (d.kind === 'bank' ? R('Savings held by players', short(d.deposits)) + R('Central bank rate', fmt(d.rate, 1) + '%') : '') + (d.kind === 'insurer' ? R('People who are sick or weak', n(d.sick)) : '') + R('Minimum capital', short(d.minCap));
    }
    t += '</table>';
    if (d.top && d.top.length) t += '<div class="small k" style="margin-top:6px">' + tx('Main competitors') + '</div><table class="fs">' + d.top.map((x) => '<tr><td>' + esc(x.name) + '</td><td class="n">' + tx('{p}% of demand', { p: x.share }) + ' · ' + fmt(x.price, 2) + '</td></tr>').join('') + '</table>';
    const vd = { good: 'Good opportunity: demand is not served and there are few competitors.', fair: 'Some room: demand is not fully served, but competitors exist.', crowded: 'Crowded: supply already meets demand. Enter only with a lower price or better service.' }[d.verdict];
    t += '<div class="' + (d.verdict === 'good' ? 'goodbox' : d.verdict === 'fair' ? 'small' : 'warnbox') + ' small" style="margin-top:6px">' + tx(vd) + '</div>';
    if (r.src === 'black') t += '<div class="alertbox small">' + tx('Leaked copy: figures may be wrong by up to 30%.') + (r.caught ? ' ' + tx('The police found out: see your court case on Home.') : '') + '</div>';
    if (d.citizenOnly && d.kind === 'market') t += '<div class="small muted">' + tx('After the first week only citizen businesses count as supply: state enterprises stop selling to citizens.') + '</div>';
    return t;
  }
  function mrCard(v) {
    const L = (v.mr || {}).reports || []; if (!L.length) return '';
    return '<details class="card" data-d="mrlist"><summary><b>📊 ' + tx('Market reports ({n})', { n: L.length }) + '</b></summary>' + L.map((r) => '<details class="co" id="mr-' + esc(r.id) + '" data-d="mr-' + esc(r.id) + '"><summary><div><b>' + tx(K.IND[r.ind].name) + ' · ' + esc(r.data.cname) + '</b><div class="small muted">' + dayLabel(r.day) + ' · ' + tx(MR_SRC[r.src]) + '</div></div></summary><div class="small muted">' + tx('Prepared by {b} for {x}.', { b: T(r.by) + (r.from ? ' (' + r.from + ')' : ''), x: money(r.price) }) + '</div>' + mrTable(r) + '</details>').join('') + '</details>';
  }
  function closedBizCard(list) {
    if (!list.length) return '';
    return '<details class="card" data-d="closedbiz"><summary><b>🔒 ' + tx('Closed businesses ({n})', { n: list.length }) + '</b></summary><div class="small muted" style="margin:4px 0 6px">' + tx('Tap a business to see its financial statements.') + '</div>' +
      list.map((o) => '<details class="co" data-d="cb-' + esc(o.id) + '"><summary><b>' + esc(o.name) + '</b> <span class="small muted">' + tx(o.indName) + (o.closedReason ? ' · ' + tx(o.closedReason) : '') + '</span></summary>' + (statementsHtml(o, false) || '<div class="small muted">' + tx('No statements were prepared before it closed.') + '</div>') + '</details>').join('') + '</details>';
  }
  function soeCard(v) {
    const L = v.soes || []; if (!L.length) return '';
    return '<details data-d="soe" class="card"><summary><b>🏛 ' + tx('Buy a state enterprise ({n})', { n: L.length }) + '</b></summary><div class="small muted" style="margin:6px 0">' + tx('The government sells its enterprises, banks and insurers to citizens. After you buy one it works like any other company: you set prices, hire workers and pay taxes.') + '</div><ul class="list">' + L.map((o) => '<li><div class="grow"><div class="t">' + esc(o.name) + '</div><div class="small muted">' + (o.market ? tx(K.MARKETS[o.market].name) : tx(o.kind === 'bank' ? 'Banking' : 'Insurance')) + ' · ' + tx('price {x}', { x: short(o.price) }) + '</div></div>' + btn('Buy', { do: 'act', type: 'buySOE', 'org-id': o.id, confirm: T('Buy {o} from the government for {x}?', { o: o.name, x: money(o.price) }) }, 'sm') + '</li>').join('') + '</ul></details>';
  }
  function bizPerfCard(v) {
    const me = v.me, C = v.country; const L = v.myOrgs.filter((o) => o.open && o.mine !== false && o.perf); if (!L.length) return '';
    const fxOf = (o) => { if (o.country === me.country) return 1; const x = v.others.find((y) => y.id === o.country); return x ? C.fx / x.fx : 1; };
    let tot = 0; const rows = L.map((o) => { const p = o.perf; const k = fxOf(o); tot += (p.net || 0) * k / Math.max(1, (o.owners || []).length);
      return '<tr><td>' + esc(o.name) + '<div class="small muted">' + tx(p.last ? 'last month' : 'this month so far') + (o.country !== me.country ? ' · ' + esc(o.currency) : '') + '</div></td><td class="n">' + short(p.rev) + '</td><td class="n">' + short(p.inputs) + '</td><td class="n">' + short(p.over) + '</td><td class="n">' + short(p.wages) + '</td><td class="n">' + short((p.interest || 0) + (p.dep || 0) + (p.tax || 0)) + '</td><td class="n ' + (p.net >= 0 ? 'goodtxt' : 'badtxt') + '"><b>' + short(p.net) + '</b></td></tr>'; }).join('');
    return card('📊 ' + tx('How my businesses perform'), '<div class="scroll"><table><tr><th>' + tx('Business') + '</th><th class="n">' + tx('Sales') + '</th><th class="n">' + tx('Stock, materials and inputs') + '</th><th class="n">' + tx('Rent and utilities') + '</th><th class="n">' + tx('Salaries') + '</th><th class="n">' + tx('Interest, wear and tax') + '</th><th class="n">' + tx('Profit or loss') + '</th></tr>' + rows + '</table></div><div class="opsrow"><div class="grow"><b>' + tx('My total portfolio profit or loss') + '</b><div class="small muted">' + tx('Your share of all businesses, in {c}', { c: C.currency }) + '</div></div><b class="' + (tot >= 0 ? 'goodtxt' : 'badtxt') + '">' + (tot >= 0 ? '+' : '−') + money(Math.abs(Math.round(tot))) + '</b></div>');
  }
  function regCard(v, first) {
    const me = v.me, C = v.country; const inds = Object.keys(K.IND);
    const host = S.regC && (S.regC === me.country || v.others.some((o) => o.id === S.regC)) ? S.regC : me.country; S.regC = host;
    const HC = host === me.country ? C : v.others.find((o) => o.id === host); const abroad = host !== me.country;
    const kx = abroad ? HC.fx / C.fx : 1; const cpiH = (HC.cpi || 100) / 100;
    const parents = v.myOrgs.filter((o) => o.mine !== false && o.open && o.kind !== 'inst');
    const par = parents.find((o) => o.id === S.regP) || null; S.regP = par ? par.id : '';
    const parFx = par ? (par.country === host ? 1 : (() => { const pc = par.country === me.country ? C : v.others.find((y) => y.id === par.country); return pc ? HC.fx / pc.fx : 1; })()) : 1;
    const have = par ? par.cash * parFx : (me.cash + me.deposit) * kx; // in the host currency
    const PD = (v.v413 && v.v413.disc) || {}; const pdOf = (k) => PD[k] || { d: 0, fee: 0 };
    const minCap = (k) => Math.ceil(K.IND[k].minCap * cpiH * (1 - pdOf(k).d) * 1.001 / 1000) * 1000; // rounded up so it always meets the minimum; professionals pay less
    const ind = K.IND[S.regInd] ? S.regInd : (inds.find((k) => have >= minCap(k) * 0.2) || inds[0]); S.regInd = ind; const I = K.IND[ind];
    const legalDef = I.fin ? 'limited' : 'sole'; const fee = K.REG_FEES[legalDef] * cpiH * (1 - pdOf(ind).fee) + (abroad ? HC.immig.permit : 0);
    const govR = Math.max(3, (abroad ? HC.bot.rate : C.bot.rate) - 2);
    const afford = inds.filter((k) => have >= minCap(k) + fee).sort((a, b) => (me.indComp[b] || 0) - (me.indComp[a] || 0)).slice(0, 6);
    let h = '<div class="small">' + tx('How it works: choose a business, register it, then set your price and workers. You can hire a general manager to run it for you.') + '</div>';
    if (v.others.length) h += '<label>' + tx('Where') + '</label><select data-onchange="regC" data-k="reg-c">' + opt(me.country, T('{c} (my country)', { c: C.name }), host) + v.others.map((o) => opt(o.id, T('{c} (abroad, as a foreign investor)', { c: o.name }), host)).join('') + '</select>';
    if (abroad) {
      const r = (l, a, b) => '<tr><td>' + tx(l) + '</td><td class="n">' + a + '</td><td class="n">' + b + '</td></tr>';
      h += '<div class="small muted" style="margin-top:6px">' + tx('Taxes, interest rates and the exchange rate abroad decide whether the business pays. Profits you bring home pay 10% withholding tax and are converted at the exchange rate. Shocks in either country affect the whole group.') + '</div><table><tr><th></th><th class="n">' + esc(C.name) + '</th><th class="n">' + esc(HC.name) + '</th></tr>' + r('Currency', esc(C.currency), esc(HC.currency)) + r('Exchange rate', '1', fmt(kx, 3)) + r('Corporate tax', pct(C.fiscal.corp), pct(HC.fiscal.corp)) + r('VAT', pct(C.fiscal.vat), pct(HC.fiscal.vat)) + r('Import tariff', pct(C.fiscal.tariff), pct(HC.fiscal.tariff)) + r('Central bank rate', pct(C.bot.rate, 2), pct(HC.bot.rate, 2)) + r('Minimum wage', short(C.labour.minWage), short((HC.labour || {}).minWage)) + (I.market && HC.prices ? r('Price of {m}', short(C.prices[I.market]), short(HC.prices[I.market])).replace('{m}', esc(T(K.MARKETS[I.market].name))) : '') + r('Investment permit', '–', short(HC.immig.permit)) + '</table>';
    }
    if (parents.length) h += '<label>' + tx('New venture or extension') + '</label><select data-onchange="regP" data-k="reg-p">' + opt('', T('New venture: I invest my own money'), S.regP) + parents.map((o) => opt(o.id, T('Extension of {o}: capital comes from that company', { o: o.name }), S.regP)).join('') + '</select>';
    if (afford.length) h += '<div class="small k" style="margin-top:8px">' + tx('Businesses you can afford now (best fit first):') + '</div><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:4px">' + afford.map((k) => '<button class="btn sm ' + (k === ind ? '' : 'alt') + '" data-do="regPick" data-ind="' + k + '">' + tx(K.IND[k].name) + '</button>').join('') + '</div>';
    h += mrPanel(v, ind, host);
    const key = ind + host + (S.regP || '');
    h += '<form><input type="hidden" name="country" value="' + esc(host) + '"><input type="hidden" name="parentId" value="' + esc(S.regP || '') + '"><label>' + tx('Industry') + '</label><select name="ind" data-onchange="regInd">' + inds.map((k) => opt(k, (pdOf(k).d > 0 ? '🎓 ' : '') + T(K.IND[k].name) + ' · ' + T('min. capital {x}', { x: short(minCap(k)) }) + ' · ' + T('your fit {f}', { f: Math.round((me.indComp[k] || 0) * 100) }), ind)).join('') + '</select>' +
      '<div class="small ' + (have >= minCap(ind) + fee ? 'muted' : 'warnbox') + '" style="margin-top:6px">' + (par ? tx('{o} has {h}.', { o: par.name, h: money(have) + ' ' + HC.currency }) : tx('You have {h} (wallet {w}, bank {d}).', { h: money(have) + (abroad ? ' ' + HC.currency : ''), w: short(me.cash), d: short(me.deposit) })) + ' ' + tx('This business needs at least {n} of capital plus {f} in fees.', { n: money(minCap(ind)) + ' ' + HC.currency, f: money(fee) }) + (have < minCap(ind) + fee && !par ? ' ' + tx('A government business loan can cover up to 80% of the capital.') : '') + '</div>' + (pdOf(ind).d > 0 ? '<div class="small goodbox" style="margin-top:6px">🎓 ' + tx('Professional discount for your {l} in {f}: {d}% less minimum capital, {e}% off the registration fee, and more equipment for your money.', { l: K.LEVELS ? K.LEVELS[pdOf(ind).lv] : '', f: (K.FIELDS || {})[pdOf(ind).f] || '', d: Math.round(pdOf(ind).d * 100), e: Math.round(pdOf(ind).fee * 100) }) + '</div>' : (Object.keys(PD).length ? '' : '<div class="small muted" style="margin-top:6px">' + tx('Graduates pay less to open a business in their own field (for example a law firm for lawyers, a clinic for doctors, an engineering company for engineers).') + '</div>')) +
      '<label>' + tx('Legal form') + '</label><select name="legal" data-k="n-legal-' + key + '">' + Object.keys(K.LEGAL_FORMS).filter((k) => !I.fin || k === 'limited').map((k) => opt(k, T(K.LEGAL_FORMS[k]) + ' · ' + T('fee {x}', { x: fmt(K.REG_FEES[k] * cpiH * (1 - pdOf(ind).fee)) }), legalDef)).join('') + '</select>' + (abroad ? '' : regNameHtml(v)) + inp('capital', abroad ? 'Total capital in the host currency (your money plus any government loan)' : 'Total capital (your money plus any government loan)', minCap(ind), 'number', 'n-cap-' + key) +
      (par ? '' : '<details data-d="govloan"><summary>🏛 ' + tx('Government business loan at {r}% a year', { r: fmt(govR, 1) }) + '</summary><div class="small muted">' + tx('The Government Business Development Fund lends up to 80% of the capital (at most 3 times the minimum capital) at a low rate, so citizens can open big businesses such as banks, power and telecom companies. You put in at least 20% yourself. No collateral is needed: the business is the security.') + '</div><div class="row"><div>' + inp('govLoan', 'Loan amount', 0, 'number', 'gl-a-' + key) + '</div><div>' + inp('govMonths', 'Months', 60, 'number', 'gl-m-' + key) + '</div><div>' + inp('govGrace', 'Grace months', 6, 'number', 'gl-g-' + key) + '</div></div><label>' + tx('Your business plan (a short message to the fund)') + '</label><textarea name="plan" maxlength="200" data-k="gl-p-' + key + '" style="min-height:50px"></textarea></details>') +
      (() => { const cap = minCap(ind); const rentM = (legalDef === 'limited' ? 6000 : 2000) * cpiH * 30; const wM = Math.round((MW(C, 2) + MW(C, 1)) / 1 + C.labour.minWage * 1.2); const ins = Object.keys(I.inputs || {}).reduce((t, m) => t + I.inputs[m], 0); const r = (l, x) => '<tr><td>' + tx(l) + '</td><td class="n">' + money(Math.round(x)) + '</td></tr>';
        return '<details data-d="regplan" open><summary>📋 ' + tx('Start-up plan for this business') + '</summary><div class="small muted">' + tx('Opening steps: 1) register the name and legal form, 2) get a tax number and business licence, 3) buy equipment, 4) keep working capital for stock, rent and the first salaries.') + '</div><table>' + r('Registration, tax number and licence', fee) + r('Equipment (60% of capital)', cap * 0.6) + r('Working capital: stock, rent, first salaries (40%)', cap * 0.4) + '<tr class="tot"><td>' + tx('Total needed at the start') + '</td><td class="n">' + money(Math.round(cap + fee)) + '</td></tr></table><div class="small" style="margin-top:6px"><b>' + tx('Monthly running costs') + '</b></div><table>' + r('Premises rent, power, water and internet', rentM) + r('Salaries if you hire a manager, specialist and worker', wM) + '</table><div class="small muted">' + tx('Inputs and stock cost about {p}% of sales. Hold posts yourself to save salaries, but they use hours of your day. To make a profit, monthly sales must cover inputs, rent, salaries, interest and taxes.', { p: Math.round(ins * 100) }) + '</div></details>'; })() +
      '<details data-d="regtax"><summary class="small">' + tx('Taxes and rules') + '</summary><div class="small muted">' + tx('Limited companies pay VAT (18%) and corporate tax (30%) and need annual audits; sole proprietors and partnerships pay a simple turnover tax. Banks, insurers and developers must be limited companies. Firms spend 60% of capital on equipment. If you sell below cost and make losses, you must add money or close; after 3 months the court confiscates the company.') + '</div></details>' +
      btn(abroad ? 'Register abroad' : 'Register at the business registry', { do: 'act', type: 'startOrg', ind }, 'block') + '</form>';
    return card(tx('Register a company'), h, first ? 'call' : '').replace('<div class="card', '<div id="regcard" class="card');
  }
  H.regPick = (el) => { S.regInd = el.dataset.ind; render(); };
  H.regInd = (el) => { S.regInd = el.value; render(); };
  H.regC = (el) => { S.regC = el.value; render(); };
  H.regP = (el) => { S.regP = el.value; render(); };
  function orgExtras(v, o) {
    const id = esc(o.id); let h = '';
    if (o.distress) h += '<div class="alertbox small"><b>' + tx('Losses: add money or close') + '</b><br>' + tx('This company sells below cost and makes losses. Add at least {x} of your own money or close it before {d}, or the court will confiscate it.', { x: money(o.distress.need), d: dayLabel(o.distress.until) }) + (o.mine !== false ? '<form data-org-id="' + id + '" class="row" style="margin-top:6px"><input name="amount" type="text" inputmode="numeric" value="' + o.distress.need + '" data-k="dz-' + id + '">' + btn('Add my money', { do: 'act', type: 'fund' }, 'sm good') + btn('Close it', { do: 'act', type: 'closeOrg', 'org-id': o.id, confirm: 'Close this company? Assets are sold and creditors paid first.' }, 'sm bad') + '</form>' : '') + '</div>';
    const info = [];
    if (o.foreignOwned) info.push(tx('Foreign investment in {c} (accounts in {cur}).', { c: o.countryName, cur: o.currency }));
    if (o.parentName) info.push(tx('Branch of {p}.', { p: o.parentName }));
    if ((o.branches || []).length) info.push(tx('Branches: {b}.', { b: o.branches.map((b) => b.name).join(', ') }));
    if (info.length) h += '<div class="small muted" style="margin-top:4px">🌍 ' + info.map(esc).join(' ') + '</div>';
    return h;
  }
  function orgMore(v, o) {
    const id = esc(o.id); let h = ''; const G = K.GIGS;
    const others = v.myOrgs.filter((x) => x.id !== o.id && x.mine !== false && x.open);
    if (o.mine !== false && others.length) h += '<details data-d="rm-' + id + '"><summary>' + tx('Move money to another of my companies') + '</summary><form data-org-id="' + id + '" class="row"><select name="to" data-k="rm-t-' + id + '">' + others.map((x) => opt(x.id, x.name, '')).join('') + '</select><input name="amount" type="text" inputmode="numeric" data-k="rm-a-' + id + '" data-clear>' + btn('Move', { do: 'act', type: 'remit' }, 'sm alt') + '</form><div class="small muted">' + tx('Money sent to a company in another country pays 10% withholding tax and is converted at the exchange rate.') + '</div></details>';
    const gigs = Object.keys(G).filter((k) => (G[k].emp || []).includes(o.ind));
    if (o.kind === 'firm' && gigs.length) { const posts = o.cjPosts || [];
      h += '<details data-d="cj-' + id + '"><summary>' + tx('Casual vacancies for citizens ({n})', { n: posts.length }) + '</summary><div class="small muted">' + tx('Citizens who take these posts work in your business and are paid a daily wage from its cash.') + '</div>' + (posts.length ? '<ul class="list">' + posts.map((j) => '<li><div class="grow">' + tx(G[j.gig].name) + ' · ' + pieceTxt(j) + ' · ' + (j.worker ? esc(j.worker) + (j.last != null ? ' (' + tx('made {n} yesterday', { n: j.last }) + ')' : '') : tx('waiting for a worker')) + '</div>' + btn('Close', { do: 'act', type: 'closeCasual', id: j.id }, 'sm alt') + '</li>').join('') + '</ul>' : '') +
        casualForm(id, gigs, v.country) + '</details>'; }
    return h;
  }
  function regNameHtml(v) {
    const ind = S.regInd || Object.keys(K.IND)[0]; const fn = v.firmNames || {}; const list = (fn[S.regC || v.me.country] || {})[ind];
    if (list && list.length) return '<label>' + tx('Company name (chosen by the administrator)') + '</label><select name="name" data-k="n-name-' + ind + '">' + list.map((x) => opt(x, x, '')).join('') + '</select>';
    const first = String(v.me.name || '').trim().split(/\s+/)[0]; return '<div class="small muted" style="margin-top:8px">' + tx('Your company will be called {n}.', { n: first + ' ' + T((K.IND[ind] || {}).sfx || '') }) + '</div>';
  }
  function orgCard(v, o) {
    const C = v.country; const id = esc(o.id); const M = o.market ? K.MARKETS[o.market] : null; const D = (k) => 'data-d="' + k + '-' + id + '"';
    let h = '<div class="card"><h2>' + esc(o.name) + (o.open ? '' : ' <span class="pill bad">' + tx('closed') + '</span>') + '</h2><div class="small muted">' + tx(o.indName) + ' · ' + tx(K.LEGAL_FORMS[o.legal]) + ' · ' + tx('owners') + ': ' + esc(o.owners.join(', ')) + ' · ' + tx('management competence') + ' ' + Math.round(o.competence * 100) + '</div>';
    if (!o.open) return h + '<div class="small">' + tx(o.closedReason || '') + '</div></div>';
    h += '<div class="grid3" style="margin-top:8px">' + stat('Cash', short(o.cash)) + (o.kind === 'bank' ? stat('Deposits', short(o.deposits)) + stat('Equity', short(o.equity)) : o.kind === 'insurer' ? stat('Premiums', short(o.premiums)) + stat('Claims', short(o.claims)) : stat('Sales last month', short(o.lastRevM)) + stat('Profit last month', short(o.lastProfitM))) + '</div>' + (o.kind !== 'inst' && o.capIn != null ? '<div class="small" style="margin-top:4px">' + tx('Since you started: put in {a}, taken out {b}, value now {c} → {r}', { a: short(o.capIn), b: short(o.divPaid || 0), c: short((o.bs || {}).equity || 0), r: '\u0001' }).replace('\u0001', '<b class="' + (o.result >= 0 ? 'goodtxt' : 'badtxt') + '">' + tx(o.result >= 0 ? 'profit' : 'loss') + ' ' + short(Math.abs(o.result)) + '</b>') + '</div>' : '');
    h += orgExtras(v, o);
    if (o.open && !S.readOnly) h += '<div class="tools48">' + adPanel(v, o) + utilPanel(v, o) + dealPanel(v, o) + cutPanel(v, o) + '</div>';
    h += opsPanel(v, o);
    const overdue = o.dues.filter((d) => d.overdue);
    if (overdue.length || o.arrearsMonths) h += '<div class="alertbox small">' + (overdue.length ? tx('Overdue taxes {x} plus penalties {y}. Enforcement stage {s} of 3.', { x: money(overdue.reduce((a, d) => a + d.amount, 0)), y: money(o.penalties), s: o.enforce }) : '') + (o.arrearsMonths ? ' ' + tx('Salaries unpaid for {n} month(s): staff may take you to court.', { n: o.arrearsMonths }) : '') + '</div>';
    if (o.kind === 'firm') {
      h += '<div class="small muted" style="margin-top:6px">' + tx('Output {q} {u}/day · sold {s} · stock {i} · your price {p} (market {m}) · equipment {e}', { q: fmt(o.lastOut, 1), u: T(M.unit), s: fmt(o.lastSold, 1), i: fmt(o.inv), p: fmt(o.price, 0), m: fmt(o.marketPrice, 0), e: short(o.capitalValue) }) + (o.market === 'minerals' ? ' · ' + tx('sold to world markets') : '') + '</div>';
      if (o.market !== 'minerals') h += '<details ' + D('pr') + '><summary>' + tx('Price') + '</summary><form data-org-id="' + id + '"><div class="row"><div>' + inp('price', 'Price per unit', Math.round(o.price), 'number', 'pr-' + id) + '</div>' + btn('Set', { do: 'act', type: 'setPrice' }) + '</div><div class="small muted">' + tx(o.autoPrice ? 'Automatic pricing is ON (follows demand and costs). Setting a price turns it off.' : 'You set the price manually.') + '</div>' + (o.autoPrice ? '' : btn('Use automatic pricing', { do: 'act', type: 'setPrice', auto: '1' }, 'alt sm')) + '</form></details>';
      h += '<details ' + D('cas') + '><summary>' + tx('Casual workers ({n})', { n: o.casual }) + '</summary><form data-org-id="' + id + '" class="row"><input name="count" type="text" inputmode="decimal" min="0" max="200" value="' + o.casual + '" data-k="cas-' + id + '">' + btn('Set', { do: 'act', type: 'setCasual' }) + '</form><div class="small muted">' + tx('Casual workers are paid the minimum wage ({x}/month) daily. They raise output but cost money even when sales are weak.', { x: money(C.labour.minWage) }) + '</div></details>';
    }
    if (o.kind === 'bank') {
      h += '<div class="small muted" style="margin-top:6px">' + tx('Required reserves {r} · central bank borrowing {c} · interest earned {i} · paid {p} · written off {w}', { r: short(o.required), c: short(o.cbDebt), i: short(o.intInc), p: short(o.intExp), w: short(o.writeOff) }) + '</div>';
      h += '<details ' + D('rt') + ' open><summary>' + tx('Interest rates') + '</summary><form data-org-id="' + id + '" class="row"><div>' + inp('lendRate', 'Lending %', o.lendRate, 'number', 'lr-' + id, ' step="0.1"') + '</div><div>' + inp('depRate', 'Deposit %', o.depRate, 'number', 'dr-' + id, ' step="0.1"') + '</div>' + btn('Set', { do: 'act', type: 'setRates' }) + '</form></details>';
      const pend = (o.loanBook || []).filter((l) => l.status === 'pending');
      h += '<details ' + D('lb') + (pend.length ? ' open' : '') + '><summary>' + tx('Loan applications ({n})', { n: pend.length }) + '</summary>' + (pend.length ? '<ul class="list">' + pend.map((l) => '<li><div class="grow"><div class="t">' + esc(l.borrower) + ' · ' + short(l.principal) + '</div><div class="small muted">' + esc(l.purpose || '') + ' · ' + l.months + ' ' + tx('months') + '</div></div>' + btn('Approve', { do: 'act', type: 'decideLoan', 'loan-id': l.id, accept: '1' }, 'sm good') + btn('Reject', { do: 'act', type: 'decideLoan', 'loan-id': l.id, accept: '' }, 'sm bad') + '</li>').join('') + '</ul>' : '<div class="small muted">' + tx('None pending.') + '</div>') + '</details>';
      h += '<details ' + D('lk') + '><summary>' + tx('Loan book') + '</summary><table>' + (o.loanBook || []).filter((l) => l.status !== 'pending').map((l) => '<tr><td>' + esc(l.borrower) + '</td><td class="n">' + short(l.balance) + '</td><td>' + tx(l.status) + (l.missed ? ' (' + l.missed + ')' : '') + '</td></tr>').join('') + '</table></details>';
    }
    if (o.kind === 'insurer') h += '<details ' + D('pm') + ' open><summary>' + tx('Premiums ({n} policies)', { n: o.policies }) + '</summary><form data-org-id="' + id + '" class="row"><div>' + inp('healthPremium', 'Health / month', o.healthPremium, 'number', 'hp-' + id) + '</div><div>' + inp('bizRatePct', 'Business % of assets / month', o.bizRatePct, 'number', 'bp-' + id, ' step="0.01"') + '</div>' + btn('Set', { do: 'act', type: 'setPremiums' }) + '</form><div class="small muted">' + tx('Price above expected claims or the insurer goes bankrupt.') + '</div></details>';
    if (o.bundlePrices) h += '<details ' + D('tb') + '><summary>' + tx('Data bundle prices') + '</summary><form data-org-id="' + id + '"><div class="grid3">' + ['local', 'intl'].map((sc) => ['day', 'week', 'month'].map((pd) => '<div>' + inp(sc + '_' + pd, (sc === 'local' ? 'Local' : 'International') + ' ' + pd, o.bundlePrices[sc][pd], 'number', 'tb-' + sc + pd + id) + '</div>').join('')).join('') + '</div>' + btn('Save prices', { do: 'act', type: 'setBundlePrices' }, 'block') + '</form></details>';
    if (o.kind === 'realestate') { const cons = v.firms.filter((f) => f.market === 'construction'); h += '<details ' + D('re') + '><summary>' + tx('Build houses ({n} owned)', { n: o.houses.length }) + '</summary><form data-org-id="' + id + '"><select name="htype" data-k="re-t-' + id + '">' + Object.keys(K.HOUSE).map((t) => opt(t, T(K.HOUSE[t].name) + ' · ' + short(K.HOUSE[t].cost * C.prices.construction / K.MARKETS.construction.p0), '')).join('') + '</select><select name="contractorId" data-k="re-c-' + id + '">' + cons.map((f) => opt(f.id, f.name, '')).join('') + '</select>' + btn('Build', { do: 'act', type: 'buildHouse' }, 'block') + '</form><ul class="list">' + o.houses.map((x) => '<li><div class="grow">' + tx(x.typeName) + ' · ' + tx('tenant') + ': ' + esc(x.tenant ? T(x.tenant) : T('vacant')) + '</div><form class="row" data-house-id="' + esc(x.id) + '" style="max-width:190px"><input name="rent" type="text" inputmode="decimal" value="' + x.rent + '" data-k="rr-' + esc(x.id) + '">' + btn('Set rent', { do: 'act', type: 'setRent' }, 'sm') + '</form></li>').join('') + '</ul></details>'; }
    // financial statements and audits
    if (o.kind !== 'inst') {
      const auditors = v.firms.filter((f) => f.ind === 'audit' && f.open !== false && f.id !== o.id);
      h += '<details ' + D('fs') + '><summary>' + tx('Financial statements and audit') + '</summary>' + statementsHtml(o, false) +
        (o.auditPending ? '<div class="small warnbox">' + tx('An audit is in progress.') + '</div>' : auditors.length ? '<form data-org-id="' + id + '"><label>' + tx('Hire an audit firm') + '</label><div class="row"><select name="auditorId" data-k="au-' + id + '">' + auditors.map((f) => opt(f.id, f.name, '')).join('') + '</select>' + btn('Request audit', { do: 'act', type: 'requestAudit' }, 'alt') + '</div><div class="small muted">' + tx('Auditors check your accounts. Honest auditors must report fraud to the authorities, and the company can then be taken to court.') + '</div></form>' : '<div class="small muted">' + tx('No audit firm is registered in your country yet.') + '</div>') + '</details>';
    }
    if (o.ind === 'audit') {
      const jobs = (o.auditJobs || []); const open = jobs.filter((j) => j.status === 'requested');
      h += '<details ' + D('aj') + (open.length ? ' open' : '') + '><summary>' + tx('Audit requests ({n})', { n: open.length }) + '</summary>' + (jobs.length ? jobs.slice().reverse().map((j) => '<div class="card sub"><b>' + esc(j.client) + '</b> <span class="small muted">' + tx(j.clientInd || '') + ' · ' + tx('fee {x}', { x: short(j.fee) }) + ' · ' + dayLabel(j.day) + '</span>' + (j.status === 'requested' ? statementsHtml({ fs: j.fs, bs: j.bs }, true) + '<div class="small muted">' + tx('Signing a true report sends any fraud you find to the authorities. Signing a clean report while problems exist is a crime (audit fraud).') + '</div><div class="row" style="flex-wrap:wrap">' + btn('Sign a true report', { do: 'act', type: 'doAudit', 'audit-id': j.id, opinion: 'true' }, 'good sm') + btn('Sign a clean report', { do: 'act', type: 'doAudit', 'audit-id': j.id, opinion: 'clean', confirm: 'Sign a clean report even if there are problems? This may be a crime.' }, 'alt sm') + btn('Decline', { do: 'act', type: 'doAudit', 'audit-id': j.id, decline: '1' }, 'alt sm') + '</div>' : '<div class="small">' + (j.opinion ? tx(j.opinion) : tx(j.status)) + '</div>') + '</div>').join('') : '<div class="small muted">' + tx('No requests yet. Companies hire you from their Business tab.') + '</div>') + '</details>';
    }
    // staff
    h += postsHtml(v, o);
    h += '<details ' + D('ap') + ((o.applicants || []).length ? ' open' : '') + '><summary>' + tx('Applicants ({n})', { n: (o.applicants || []).length }) + '</summary>' + applicantsHtml(o.applicants) + '</details>';
    h += '<details ' + D('vc') + '><summary>' + tx('Advertise a vacancy ({n} open)', { n: o.jobs.length }) + '</summary>' + (o.jobs.length ? '<ul class="list">' + o.jobs.map((j) => '<li><div class="grow">' + tx(j.title) + ' · ' + short(j.wage) + '</div>' + btn('Close', { do: 'act', type: 'closeJob', 'job-id': j.id }, 'sm alt') + '</li>').join('') + '</ul>' : '') +
      '<form data-org-id="' + id + '"><label>' + tx('Role') + '</label><select name="role" data-k="vr-' + id + '">' + Object.keys(K.FIRM_ROLES).map((r) => opt(r, T(r === 'specialist' ? (K.IND[o.ind] || {}).spec || 'Specialist' : r === 'worker' ? (K.IND[o.ind] || {}).worker || 'Worker' : K.FIRM_ROLES[r].title) + ' (' + T(K.FIRM_ROLES[r].kind === 'prof' ? 'professional' : 'manual') + ')', 'worker')).join('') + '</select><div class="small muted">' + tx('Manager: better management. Accountant: taxes filed on time. Sales & marketing: more customers. Specialist: skilled production.') + '</div><div class="row"><div>' + inp('wage', 'Monthly salary', Math.round(C.labour.minWage * 1.2), 'number', 'vw-' + id) + '</div><div><label>' + tx('Minimum level') + '</label><select name="minLevel" data-k="vl-' + id + '">' + [1, 2, 3, 4].map((l) => opt(l, T(K.LEVEL_SHORT[l]), 1)).join('') + '</select></div></div><label>' + tx('Preferred field') + '</label><select name="field" data-k="vf-' + id + '">' + opt('', T('Any'), '') + fieldOpts('') + '</select><div class="small muted">' + tx('Typical monthly salaries: {s}', { s: K.LEVEL_SHORT.map((l, i) => T(l) + ' ' + short(MW(C, i))).join(' · ') }) + '</div>' + btn('Advertise', { do: 'act', type: 'postJob' }, 'block') + '</form></details>';
    h += orgMore(v, o);
    // taxes
    h += '<details ' + D('tx') + (overdue.length ? ' open' : '') + '><summary>' + tx('Taxes') + (o.dues.length ? ' (' + short(o.dues.reduce((a, d) => a + d.amount, 0) + o.penalties) + ')' : '') + '</summary>' + (o.dues.length ? '<table>' + o.dues.map((d) => '<tr><td>' + tx(d.line) + '</td><td class="n">' + money(d.amount) + '</td><td>' + (d.overdue ? '<span class="pill bad">' + tx('overdue') + '</span>' : tx('due {d}', { d: dayLabel(d.due) })) + '</td></tr>').join('') + (o.penalties ? '<tr><td>' + tx('Penalties & interest') + '</td><td class="n">' + money(o.penalties) + '</td><td></td></tr>' : '') + '</table>' + btn('File and pay now', { do: 'act', type: 'payTax', 'org-id': o.id }, 'sm') : '<div class="small muted">' + tx('No taxes due.') + '</div>') +
      '<div class="row" style="margin-top:8px">' + btn(o.taxAuto ? 'Stop automatic payment' : 'Pay taxes automatically', { do: 'act', type: 'setTaxAuto', 'org-id': o.id, on: o.taxAuto ? '' : '1' }, 'alt sm') + '</div><div class="small muted">' + tx('Returns are due 20 days after each month. Late payment adds a 10% penalty plus interest, then a demand notice, seizure from bank accounts, and a court case.') + '</div></details>';
    // money
    h += '<details ' + D('mn') + '><summary>' + tx('Money: invest, fund, dividends, insurance') + '</summary><form data-org-id="' + id + '">' + inp('amount', 'Amount', null, 'number', 'fa-' + id, ' data-clear') + '<div class="row" style="margin-top:8px;flex-wrap:wrap">' + (o.kind === 'firm' ? btn('Buy equipment', { do: 'act', type: 'invest' }) : '') + (o.mine !== false ? btn('Add my money', { do: 'act', type: 'fund' }, 'alt') + btn('Pay dividend', { do: 'act', type: 'dividend' }, 'alt') : '') + '</div></form>' +
      (o.kind === 'firm' ? insuranceHtml(v, o) + investHtml(v, o) : '') +
      (o.loans.length ? '<h3>' + tx('Loans') + '</h3><ul class="list">' + o.loans.map((l) => '<li><div class="grow">' + esc(l.bank) + ' · ' + short(l.balance) + ' · ' + tx(l.status) + '</div>' + (l.status === 'active' ? btn('Repay', { do: 'act', type: 'repayLoan', 'loan-id': l.id }, 'sm alt') : '') + '</li>').join('') + '</ul>' : '') +
      (o.ownerIds[0] === v.me.id ? btn('Close the company', { do: 'act', type: 'closeOrg', 'org-id': o.id, confirm: 'Close this company? Assets are sold and creditors paid first.' }, 'bad sm') : '') + '</details>';
    if (o.joinRequests.length) h += '<details ' + D('jr') + ' open><summary>' + tx('Requests to join ({n})', { n: o.joinRequests.length }) + '</summary><ul class="list">' + o.joinRequests.map((r) => '<li><div class="grow">' + esc(r.name) + ' · ' + short(r.capital) + '</div>' + btn('Accept', { do: 'act', type: 'approveJoin', 'org-id': o.id, pid: r.pid, accept: '1' }, 'sm good') + btn('Decline', { do: 'act', type: 'approveJoin', 'org-id': o.id, pid: r.pid, accept: '' }, 'sm bad') + '</li>').join('') + '</ul></details>';
    if (o.revHist && o.revHist.length > 2) h += '<div style="margin-top:8px"><div class="small muted">' + tx('Monthly sales') + '</div>' + chart([{ name: '', color: 'var(--navy2)', pts: o.revHist.map((r, i) => [i * 30, r]) }], { h: 80 }).replace(/<text[^>]*>Y\d+<\/text>/g, '') + '</div>';
    return h + '</div>';
  }
  // ---- 4.6 player: rank, company posts and salaries
  function rankCard(v) {
    const me = v.me, r = me.rank; if (!r || v.clock.phase === 'lobby') return '';
    const lead = r.pos === 1; const L = me.lives > 1 ? ' · <span class="pill bad">' + tx('life {n}', { n: me.lives }) + '</span>' : '';
    return '<div class="card rankc"><div class="row"><div class="grow"><div class="small k">' + tx('Your position in {c}', { c: v.country.name }) + L + '</div><div class="big">' + (lead ? '🥇 ' : '') + '#' + r.pos + ' <small class="muted">' + tx('of {n}', { n: r.of }) + '</small></div><div class="small">' + (lead ? tx('You lead the country. Keep your score up: wealth, health, wellbeing and helping others.') : tx('{x} points behind the next player. {l} leads.', { x: r.ahead, l: r.leader })) + '</div></div><div class="n"><div class="small k">' + tx('Net worth') + '</div><b>' + short(me.wealth) + '</b><div class="small muted">' + tx('highest {a} · lowest {b}', { a: short(Math.max(me.nwMax, me.wealth)), b: short(Math.min(me.nwMin || me.wealth, me.wealth)) }) + '</div></div></div><div class="small muted" style="margin-top:4px">' + tx('The winner has the best score: a combination of wealth, health, wellbeing and how you live with others.') + '</div>' + (r.score ? '<details data-d="myscore"><summary class="small">' + '<b>' + tx('My score {x} / 100', { x: r.score.total }) + '</b>' + '</summary>' + scoreHtml(r.score, me.weights) + '</details>' : '') + '</div>';
  }
  function postsHtml(v, o) {
    const id = o.id; const mine = o.mine !== false; const C = v.country; const D = (k) => 'data-d="' + k + '-' + esc(id) + '"';
    if (!o.posts) return '';
    const defWage = (p) => Math.round(p.kind === 'prof' ? MW(C, p.r === 'manager' ? 2 : 1) : C.labour.minWage * 1.2);
    const rows = o.posts.map((p) => {
      const meHold = p.holders.some((x) => x.self && x.pid === v.me.id); const other = p.holders.filter((x) => !(x.self && x.pid === v.me.id));
      const who = p.holders.length ? p.holders.map((x) => esc(x.name) + (x.self ? ' (' + T(x.pid === v.me.id ? 'you' : 'owner') + ')' : '') + (x.active ? '' : ' <span class="pill warn">' + tx('absent') + '</span>')).join(', ') : '<span class="badtxt">' + tx('vacant') + '</span>';
      let act = '';
      if (mine) {
        act += meHold ? btn('Stop doing it', { do: 'act', type: 'setSelfRole', 'org-id': id, role: p.r, on: '' }, 'sm alt') : (!p.holders.some((x) => x.self) ? btn('Do it myself', { do: 'act', type: 'setSelfRole', 'org-id': id, role: p.r, on: '1' }, 'sm') : '');
        if (!p.vacancy && !other.length) act += btn('Advertise', { do: 'act', type: 'postJob', 'org-id': id, role: p.r, wage: defWage(p), 'min-level': p.kind === 'prof' ? 1 : 0 }, 'sm alt');
        if (p.vacancy && !p.aiReq && !other.length) act += btn('Ask for an AI worker', { do: 'act', type: 'requestAI', 'org-id': id, role: p.r, confirm: 'Ask for an AI worker? The post stays open to players for 3 days first; if none is hired, the AI worker starts.' }, 'sm alt');
        if (p.aiReq) act += '<span class="pill warn">' + (p.aiInfo && p.aiInfo.approved ? tx('AI worker starts {d} if no player is hired', { d: { day: p.aiInfo.due } }) : tx('players can apply until {d}; then the AI worker needs the administrator\'s approval', { d: { day: (p.aiInfo || {}).due } })) + '</span>';
        const can = o.staff.filter((e) => !(e.roles || []).includes(p.r));
        if (can.length && !other.length) act += '<form class="giveform" data-org-id="' + esc(id) + '" data-role="' + p.r + '"><select name="pid" data-k="ar-' + esc(id) + p.r + '">' + can.map((e) => opt(e.pid, e.name, '')).join('') + '</select><input name="wage" type="text" inputmode="decimal" data-money placeholder="' + esc(T('extra salary')) + '" data-k="arw-' + esc(id) + p.r + '">' + btn('Give post', { do: 'act', type: 'addRole' }, 'sm alt') + '</form>';
      }
      return '<li class="postli"><div class="t">' + (p.core ? '★ ' : '') + tx(p.title) + ' <span class="small muted">· ' + tx('{h} hours a day', { h: p.hours }) + '</span></div><div class="small muted">' + who + (p.vacancy ? ' · ' + tx('vacancy open') : '') + '</div>' + (act ? '<div class="postact">' + act + '</div>' : '') + '</li>';
    }).join('');
    const effTxt = tx('Core posts filled {n} of 3 · efficiency {p}%', { n: o.core, p: Math.round(o.eff * 100) });
    let h = '<details ' + D('po') + (o.core < 3 && mine ? ' open' : '') + '><summary>' + tx('Posts and working hours') + ' · ' + effTxt + '</summary><div class="small muted">' + tx('★ General manager, specialist and worker are the three core posts: a company needs all three to work at full efficiency. One person may hold several posts if they have the hours and qualifications; the owner may hold any post. Each post you hold uses hours of your day.') + '</div><ul class="list">' + rows + '</ul></details>';
    // staff and salaries
    const due = (o.owedTotal || 0) > 0;
    h += '<details ' + D('st') + (due ? ' open' : '') + '><summary>' + tx('Staff ({n}/5)', { n: o.staff.length }) + (due ? ' · <span class="badtxt">' + tx('salaries due {x}', { x: short(o.owedTotal) }) + '</span>' : '') + '</summary>' +
      (due ? '<div class="alertbox small">' + tx('Salaries due: {x}. Pay them before 3 months pass, or the company is taken to court and may be dissolved.', { x: money(o.owedTotal) }) + (mine || o.manager ? '<div style="margin-top:6px">' + btn('Pay all salaries now', { do: 'act', type: 'paySalaries', 'org-id': id }, 'sm gold') + '</div>' : '') + '</div>' : '') +
      (o.staff.length ? '<table>' + o.staff.map((e) => '<tr><td>' + esc(e.name) + '<div class="small muted">' + (e.roles || []).map((r) => T((o.posts.find((p) => p.r === r) || {}).title || e.title || r)).join(' + ') + ' · ' + tx(e.qual) + ' · ' + tx('fit') + ' ' + Math.round(e.fit * 100) + '</div>' + (e.owed > 0 ? '<div class="small badtxt">' + tx('owed {x} ({n} month(s))', { x: money(e.owed), n: e.arrears }) + '</div>' : '') + '</td><td><form data-org-id="' + esc(id) + '" data-pid="' + esc(e.pid) + '" class="row"><input name="wage" type="text" inputmode="decimal" value="' + e.wage + '" data-k="w-' + esc(e.pid) + '">' + btn('Set salary', { do: 'act', type: 'setWage' }, 'sm alt') + '</form></td><td>' + (e.owed > 0 ? btn('Pay {x}', { do: 'act', type: 'paySalaries', 'org-id': id, pid: e.pid }, 'sm good').replace('{x}', short(e.owed)) : '') + btn('Lay off', { do: 'act', type: 'fire', 'org-id': id, pid: e.pid, confirm: 'Lay off this person?' }, 'sm alt') + '</td></tr>').join('') + '</table>' : '<div class="small muted">' + tx('No employees yet. Hold posts yourself or advertise them.') + '</div>') +
      (mine ? '<div class="row" style="margin-top:6px">' + btn(o.autoSalary ? 'Automatic salary payment: ON' : 'Automatic salary payment: OFF', { do: 'act', type: 'setAutoSalary', 'org-id': id, on: o.autoSalary ? '' : '1' }, o.autoSalary ? 'good sm' : 'alt sm') + '</div><div class="small muted">' + tx('Salaries are due at the end of each month. Pay each employee with the Pay button, or turn on automatic payment.') + '</div>' : '') + '</details>';
    return h;
  }
  // casual work is paid per unit produced, with a daily target and fixed hours
  function pieceTxt(j) { return tx('{u} {n} a day × {r} = {x} · {h} hours', { u: j.units, n: T(j.unit || 'units'), r: money(j.rate), x: money(j.wage), h: j.hours || 6 }); }
  function casualForm(orgId, gigs, C) {
    const k = 'cjf-' + (orgId || 'me'); const g0 = (document.querySelector('[data-k="' + k + 'g"]') || {}).value || gigs[0]; const U = (K.CAS_UNIT || {})[g0] || ['units', 10];
    const rate = Math.max(50, Math.round(C.labour.minWage / 30 * 0.6 / U[1] / 50) * 50);
    return '<form ' + (orgId ? 'data-org-id="' + esc(orgId) + '"' : '') + ' class="card sub"><label>' + tx('Type of work') + '</label><select name="gig" data-k="' + k + 'g" data-onchange="rerender">' + gigs.map((x) => opt(x, T(K.GIGS[x].name) + ' · ' + T('{h} hours a day', { h: K.GIGS[x].h || 6 }), g0)).join('') + '</select><div class="grid2"><div>' + inp('units', T('Target: {u} per day', { u: T(U[0]) }), U[1], 'number', k + 'u' + g0) + '</div><div>' + inp('rate', T('Pay for each of the {u}', { u: T(U[0]) }), rate, 'number', k + 'r' + g0, ' data-money') + '</div></div><div class="small muted">' + tx('The worker is paid for the units actually produced each day (a good worker can make up to 15% more than the target, a tired or sick one less). The working hours per day are fixed for each type of work.') + '</div>' + btn('Advertise', { do: 'act', type: 'postCasual' }, 'sm') + '</form>';
  }
  H.rerender = () => render();
  // ---- 4.7: score, help to others, money requests, statements since the start, DSE journal, business list
  function scoreHtml(sc, W) {
    if (!sc) return ''; W = W || { w: 50, h: 20, b: 15, s: 15 };
    const row = (l, x, w) => '<div class="scrow"><span class="small grow">' + tx(l) + ' <span class="muted">(' + w + '%)</span></span><span class="scbar"><i style="width:' + Math.max(2, Math.min(100, x)) + '%"></i></span><b class="small">' + Math.round(x) + '</b></div>';
    return '<div class="scbox">' + row('Wealth (net worth)', sc.wealth, W.w) + row('Health', sc.health, W.h) + row('Wellbeing', sc.wellbeing, W.b) + row('Helping others', sc.social, W.s) + (sc.penalty ? '<div class="small badtxt">' + tx('Penalty for crimes and long breaks: −{x}', { x: sc.penalty }) + '</div>' : '') + '</div>';
  }
  function moneyReqsCard(v) {
    const L = v.me.moneyReqs || []; if (!L.length) return '';
    return card('💰 ' + tx('Your manager asks for money'), L.map((r) => '<form class="card sub" data-id="' + esc(r.id) + '"><div class="small">' + (r.amount > 0 ? tx('{m}, the manager of {o}, asks for {x} to cover next month\'s costs.', { m: r.by, o: r.org, x: money(r.amount) }) : tx('{m}, the manager of {o}, asks for money to cover next month\'s costs.', { m: r.by, o: r.org })) + ' ' + tx('Answer before {d}, or the company is taken to court.', { d: dayLabel(r.due) }) + '</div>' + inp('amount', 'Amount to send', r.amount > 0 ? fmt(r.amount) : '', 'number', 'mr-' + esc(r.id)) + '<label>' + tx('Take the money from') + '</label><select name="from" data-k="mrf-' + esc(r.id) + '">' + opt('wallet', T('My wallet') + ' · ' + money(v.me.cash), 'wallet') + opt('bank', T('My bank savings') + ' · ' + money(v.me.deposit), '') + (r.others || []).map((g) => opt('org:' + g.id, g.name + ' · ' + money(g.cash), '')).join('') + '</select><div class="row" style="margin-top:8px">' + btn('Send the money', { do: 'act', type: 'answerMoneyReq', accept: '1' }, 'sm good') + btn('Refuse', { do: 'act', type: 'answerMoneyReq', accept: '', confirm: 'Refuse to send money? The company may fail to pay its costs.' }, 'sm bad') + '</div></form>').join(''), 'call');
  }
  function helpCard(v) {
    const me = v.me; const people = (v.people || []).filter((q) => q.id !== me.id && q.country === me.country && !q.isBot).slice(0, 40);
    return card('🤝 ' + tx('Help others'), '<div class="small muted">' + tx('The winner is decided by wealth, health, wellbeing and how you live with others. Helping your relatives and people in need raises your "Helping others" score.') + '</div><div class="small" style="margin:6px 0">' + tx('You have given {x} so far.', { x: '<b>' + money(me.given || 0) + '</b>' }) + '</div><form><label>' + tx('Who to help') + '</label><select name="to" data-k="help-to">' + opt('family', T('My relatives in the village'), 'family') + opt('needy', T('Citizens in need (the poorest)'), 'family') + people.map((q) => opt(q.id, q.name, '')).join('') + '</select>' + inp('amount', 'Amount', Math.round(v.country.labour.minWage / 4), 'number', 'help-x') + btn('Give', { do: 'act', type: 'giveHelp', confirm: 'Give this money?' }, 'block alt') + '</form>');
  }
  function historyCard(v) {
    const me = v.me; const Hh = me.history;
    if (!Hh) return card('📚 ' + tx('My statements since the start'), '<div class="small muted">' + tx('See your income, spending, net worth and every decision you made, month by month since the simulation started, and the monthly accounts of your companies.') + '</div>' + btn('Show my statements', { do: 'act', type: 'showHistory', on: '1' }, 'block alt'));
    const cat = (o) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n">' + money(x) + '</td></tr>').join('');
    let h = '<div class="row" style="margin-bottom:6px"><span class="small grow">' + tx('Month by month since the start') + '</span>' + btn('Close', { do: 'act', type: 'showHistory', on: '' }, 'sm alt') + '</div>';
    h += Hh.months.map((m) => '<details data-d="hm-' + m.m + '"><summary><b>' + tx(m.cur ? 'Month {m} (so far)' : 'Month {m}', { m: m.m }) + '</b> · ' + tx('in {a} · out {b} · net worth {c}', { a: short(m.inc), b: short(m.sp), c: short(m.nw) }) + '</summary><div class="grid2"><div><b class="small">' + tx('Income') + '</b><table>' + (cat(m.i) || '<tr><td class="muted">–</td></tr>') + '<tr class="tot"><td>' + tx('Total') + '</td><td class="n">' + money(m.inc) + '</td></tr></table></div><div><b class="small">' + tx('Spending') + '</b><table>' + (cat(m.o) || '<tr><td class="muted">–</td></tr>') + '<tr class="tot"><td>' + tx('Total') + '</td><td class="n">' + money(m.sp) + '</td></tr></table></div></div><div class="small">' + tx('End of month: wallet {a}, bank {b}, net worth {c}, health {h}, wellbeing {w}', { a: money(m.cash), b: money(m.dep), c: money(m.nw), h: m.health, w: m.wb }) + '</div>' + (m.acts && m.acts.length ? '<details data-d="hma-' + m.m + '"><summary class="small">' + tx('Decisions ({n})', { n: m.acts.length }) + '</summary>' + m.acts.slice().reverse().map((x) => feedLine(Object.assign({}, x, { n: '' }))).join('') + '</details>' : '') + '</details>').join('');
    if (Hh.companies.length) h += '<h3>' + tx('Monthly accounts of my companies') + '</h3>' + Hh.companies.map((c) => '<details data-d="hc-' + esc(c.id) + '"><summary><b>' + esc(c.name) + '</b>' + (c.open ? '' : ' · ' + tx('closed')) + '</summary>' + (c.hist.length ? '<div class="scroll"><table><tr><th>' + tx('Month') + '</th><th class="n">' + tx('Sales') + '</th><th class="n">' + tx('Inputs') + '</th><th class="n">' + tx('Salaries') + '</th><th class="n">' + tx('Tax') + '</th><th class="n">' + tx('Profit after tax') + '</th></tr>' + c.hist.map((f) => '<tr><td>' + esc(f.month || '') + '</td><td class="n">' + short(f.rev) + '</td><td class="n">' + short(f.inputs) + '</td><td class="n">' + short(f.wages) + '</td><td class="n">' + short(f.tax) + '</td><td class="n ' + (f.net < 0 ? 'badtxt' : 'goodtxt') + '">' + short(f.net) + '</td></tr>').join('') + '</table></div>' : '<div class="small muted">' + tx('No month completed yet.') + '</div>') + '</details>').join('');
    return card('📚 ' + tx('My statements since the start'), h);
  }
  const DSE_K = { dseBuy: 'Bought shares', dseSell: 'Sold shares', bondBuy: 'Bought a government security', bondSell: 'Sold a government security', bondMature: 'Security matured', fxBuy: 'Bought foreign currency', fxSell: 'Sold foreign currency', futOpen: 'Opened a futures contract', futClose: 'Closed a futures contract', futExpire: 'Futures expired', futMargin: 'Margin call', optBuy: 'Bought an option', optSell: 'Sold an option', optExpire: 'Option expired', predBet: 'Placed a prediction', predWin: 'Prediction won', predLose: 'Prediction lost' };
  function dseJournal(v, list, title) {
    const L = list || []; const tot = L.reduce((t, e) => t + (e.pl || 0), 0);
    return '<details class="card" data-d="dsej"><summary><b>📒 ' + tx(title || 'My market decisions and results') + '</b> · <span class="small ' + (tot >= 0 ? 'goodtxt' : 'badtxt') + '">' + tx(tot >= 0 ? 'total profit {x}' : 'total loss {x}', { x: short(Math.abs(tot)) }) + '</span></summary><div class="small muted">' + tx('Every decision you make in the market, what happened, and the profit or loss when a position was closed (after fees).') + '</div>' + (L.length ? '<div class="scroll"><table><tr><th>' + tx('Day') + '</th><th>' + tx('Decision and outcome') + '</th><th class="n">' + tx('Money in / out') + '</th><th class="n">' + tx('Profit / loss') + '</th></tr>' + L.map((e) => '<tr><td class="small">' + dayLabel(e.d) + '</td><td class="small"><b>' + tx(DSE_K[e.k] || e.k) + '</b><br>' + tx(e.m || '', e.p) + '</td><td class="n small">' + (e.flow ? (e.flow > 0 ? '+' : '') + short(e.flow) : '–') + '</td><td class="n small ' + (e.pl == null ? '' : e.pl >= 0 ? 'goodtxt' : 'badtxt') + '">' + (e.pl == null ? tx('open') : (e.pl >= 0 ? '+' : '−') + short(Math.abs(e.pl))) + '</td></tr>').join('') + '</table></div>' : '<div class="small muted">' + tx('No market decisions yet.') + '</div>') + '</details>';
  }
  function bizHeader(o) {
    const badges = [];
    if (!o.open) badges.push('<span class="pill bad">' + tx('closed') + '</span>');
    if (o.autoRun) badges.push('<span class="pill good">' + tx('manager runs it') + '</span>');
    if ((o.owedTotal || 0) > 0) badges.push('<span class="pill bad">' + tx('salaries due') + '</span>');
    if (o.distress) badges.push('<span class="pill bad">' + tx('losses') + '</span>');
    if (o.mine === false) badges.push('<span class="pill">' + tx('I work here') + '</span>');
    return '<div class="bizh"><div class="grow"><b>' + esc(o.name) + '</b> ' + badges.join(' ') + '<div class="small muted">' + tx(o.indName || '') + (o.open ? ' · ' + tx('cash {x}', { x: short(o.cash) }) + (o.kind === 'firm' ? ' · ' + tx('profit last month {x}', { x: short(o.lastProfitM || 0) }) : '') : '') + '</div></div></div>';
  }
  function delegateHtml(o) {
    const P = o.mgrPow || null;
    if (o.mine === false || (!o.manager && !(P && P.pend))) return '';
    const id = esc(o.id); const k = (x) => 'dg-' + x + '-' + id; const full = P ? P.mode === 'full' : false; const pm = (P && P.perms) || {};
    let h = '';
    if (o.autoRun) {
      if (P && P.pend && !o.manager) h += '<div class="warnbox small">' + tx('The last manager was dismissed. A job advert for a new manager is out; the new manager takes over with the same powers.') + '</div>';
      else h += '<div class="small">' + (P ? (full ? tx('{m} runs {o} with full control.', { m: o.manager, o: o.name }) : tx('{m} runs {o} with the powers ticked below.', { m: o.manager, o: o.name })) : tx('{m} runs {o} with full authority: prices, workers, hiring, taxes and loans. Each month the manager keeps next month\'s costs ({c}), sends you {p}% of the profit and reinvests the rest. If cash is short, the manager asks you for money on your Home tab.', { m: o.manager, o: o.name, c: short(o.nextCosts || 0), p: o.ownerShare })) + (o.mgrKeen ? ' <span class="pill good">' + tx('keen and punctual') + '</span>' : '') + '</div>';
      if (P && full && P.profitTarget > 0) h += '<div class="small">' + tx('Profit target {t} a month. Missed months in a row: {n} of 3.', { t: short(P.profitTarget), n: P.missed }) + (P.hist && P.hist.length ? ' ' + P.hist.map((x) => '<span class="pill ' + (x.met ? 'good' : 'bad') + '">' + short(x.profit) + '</span>').join(' ') : '') + '</div>';
      if (P && (P.salesGoal > 0 || P.prodGoal > 0)) { const so = P.sofar || { sold: 0, prod: 0 }; h += '<div class="small">' + tx('This month so far: sold {a} of {b}, produced {c} of {d}.', { a: fmt(so.sold), b: P.salesGoal > 0 ? fmt(P.salesGoal) : '–', c: fmt(so.prod), d: P.prodGoal > 0 ? fmt(P.prodGoal) : '–' }) + '</div>'; }
    }
    const ck = (name, label, on, extra) => '<label class="chk"><input type="checkbox" name="p_' + name + '"' + (on ? ' checked' : '') + ' data-k="' + k(name) + '"> ' + tx(label) + '</label>' + (extra || '');
    const nIn = (name, label, val, ph) => '<div class="pin"><label>' + tx(label) + '</label><input name="' + name + '" type="text" inputmode="numeric" value="' + (val ? fmt(val) : '') + '" placeholder="' + esc(T(ph || '0')) + '" data-k="' + k(name) + '"></div>';
    let f = '<form data-org-id="' + id + '" class="mgrform">' +
      '<label class="mropt"><input type="radio" name="mode" value="select"' + (!full ? ' checked' : '') + ' data-k="' + k('ms') + '"><div class="grow"><b>' + tx('Selected powers') + '</b><div class="small muted">' + tx('The manager does only what you tick. You do the rest.') + '</div></div></label>' +
      '<div class="pgrid">' +
      ck('hire', 'Hire other professionals (accountant, specialist, workers)', P ? pm.hire : true, nIn('maxStaff', 'How many employees at most', P ? P.maxStaff : 5)) +
      ck('casual', 'Hire and lay off casual labourers', P ? pm.casual : true, nIn('maxCasual', 'How many casual labourers at most', P ? P.maxCasual : 20)) +
      ck('pay', 'Pay salaries', P ? pm.pay : true) +
      ck('ops', 'Run daily operations: prices, inputs, taxes and insurance', P ? pm.ops : true) +
      ck('invest', 'Buy equipment and expand', P ? pm.invest : false) +
      ck('money', 'Handle money: send me my profit share and ask me for cash', P ? pm.money : true) + '</div>' +
      '<label class="mropt"><input type="radio" name="mode" value="full"' + (full ? ' checked' : '') + ' data-k="' + k('mf') + '"><div class="grow"><b>' + tx('Full control with a profit target') + '</b><div class="small muted">' + tx('The manager does everything. If the monthly profit is below the target, the manager is not paid that month (other workers still are). After 3 missed months in a row the manager is dismissed and a keen, punctual one is hired.') + '</div></div></label>' +
      '<div class="ptarget">' + nIn('profitTarget', 'Monthly profit target (full control)', P ? P.profitTarget : 0, 'e.g. 2,000,000') + '</div>' +
      '<div class="small k" style="margin-top:8px">' + tx('Goals (optional, both modes)') + '</div><div class="grid2">' + nIn('salesGoal', 'Sales goal (units a month)', P ? P.salesGoal : 0) + nIn('prodGoal', 'Production goal (units a month)', P ? P.prodGoal : 0) + '</div>' +
      inp('share', 'My share of the profit (%)', o.ownerShare != null ? o.ownerShare : 50, 'number', k('sh')) +
      '<div class="row" style="margin-top:8px">' + btn(o.autoRun ? 'Save changes' : 'Let the manager run it', { do: 'act', type: 'setAutoRun', on: '1' }, 'sm good') + (o.autoRun ? btn('Take back control', { do: 'act', type: 'setAutoRun', on: '' }, 'sm') : '') + '</div></form>';
    return '<details class="card sub" data-d="dg-' + id + '"' + (o.autoRun ? '' : '') + '><summary><b>👔 ' + tx(o.autoRun ? 'Manager in charge' : 'Give the manager control') + '</b></summary>' + h + f + '</details>';
  }
  function insuranceHtml(v, o) {
    const id = o.id; const ins = v.firms.filter((f) => f.kind === 'insurer'); const sel = (k) => '<select name="insurerId" data-k="' + k + '-' + id + '">' + ins.map((i) => opt(i.id, i.name + ' · ' + i.bizRatePct + '%', '')).join('') + '</select>';
    return '<h3>🛡 ' + tx('Insurance') + '</h3>' +
      '<form data-org-id="' + id + '"><div class="small"><b>' + tx('Property cover') + '</b>: ' + (o.insurer ? '<span class="goodtxt">✓ ' + esc(o.insurer) + '</span>' : tx('not insured')) + '</div><div class="small muted">' + tx('Pays 90% of equipment and stock destroyed by fire, floods, cyclones, market fires and accidents. Premium: a % of your assets each month.') + '</div><div class="row">' + sel('bz') + btn(o.insurer ? 'Change insurer' : 'Insure', { do: 'act', type: 'buyBiz' }, 'alt') + '</div></form>' +
      '<form data-org-id="' + id + '"><div class="small" style="margin-top:8px"><b>' + tx('Business interruption cover') + '</b>: ' + (o.biInsurer ? '<span class="goodtxt">✓ ' + esc(o.biInsurer) + '</span>' : tx('not insured')) + '</div><div class="small muted">' + tx('Pays you money when a shock cuts your sales: drought, locusts, crop disease, floods, cyclones, epidemics, fuel shortages, power rationing, strikes and similar.') + '</div><div class="row">' + sel('bi') + btn(o.biInsurer ? 'Change insurer' : 'Buy cover', { do: 'act', type: 'buyBI' }, 'alt') + (o.biInsurer ? btn('Cancel', { do: 'act', type: 'cancelBI' }, 'alt sm') : '') + '</div></form>';
  }
  function investHtml(v, o) {
    const id = o.id;
    return '<h3>🏗 ' + tx('Investment in assets') + '</h3><div class="small muted">' + tx('Equipment raises how much the business can produce. Buy it with the amount field above, or let the company invest part of each month\'s profit automatically. Companies can also buy shares, bonds and foreign currency in the DSE tab.') + '</div>' +
      '<form class="row" data-org-id="' + id + '"><select name="pct" data-k="ai-' + id + '">' + [0, 10, 20, 30, 50].map((x) => opt(x, x ? T('Invest {p}% of profit', { p: x }) : T('No automatic investment'), o.autoInvest || 0)).join('') + '</select><select name="to" data-k="ait-' + id + '">' + opt('equipment', T('in equipment'), o.autoInvestTo) + opt('bonds', T('in Treasury bills'), o.autoInvestTo) + '</select>' + btn('Save', { do: 'act', type: 'setAutoInvest' }, 'sm alt') + '</form>' + (o.autoInvest ? '<div class="small goodtxt">✓ ' + tx('Each month {p}% of profit is invested automatically.', { p: o.autoInvest }) + '</div>' : '') + (o.listed ? '<div class="small">📈 ' + tx('Listed on the stock exchange (see the DSE tab).') + '</div>' : '');
  }
  function opsPanel(v, o) {
    const C = v.country; const id = o.id; const mine = o.mine !== false; let h = '<div class="ops">';
    const tips = [];
    if (o.kind === 'firm' && o.market !== 'minerals') {
      const sold = Math.max(0.1, o.lastSold || 0); const days = o.inv / sold;
      if (!o.lastSold && o.age > 3) tips.push(['bad', 'Nothing was sold yesterday. Compare your price with the market price.']);
      else if (days > 12) tips.push(['warn', 'Stock is piling up ({d} days of sales). Lower the price or employ fewer casual workers.', { d: Math.round(days) }]);
      else if (days < 2 && o.lastSold > 0) tips.push(['good', 'You sell everything you make. Raise the price or produce more.']);
      if (o.marketPrice && o.price > o.marketPrice * 1.15) tips.push(['warn', 'Your price is well above the market price, so customers buy elsewhere.']);
    }
    if (o.lastProfitM < 0) tips.push(['bad', 'Loss last month. Cut costs or raise sales.']);
    if ((o.dues || []).some((d) => d.overdue)) tips.push(['bad', 'Taxes are overdue. Pay them under Taxes to avoid court.']);
    if (o.cash < C.labour.minWage) tips.push(['bad', 'Cash is very low. Add your own money or borrow from a bank.']);
    if (!tips.length) tips.push(['good', 'The business is running normally.']);
    h += '<div class="opsh">' + tx('Run your business') + '</div>' + tips.map((x) => '<div class="small tip ' + x[0] + '">' + tx(x[1], x[2]) + '</div>').join('');
    if (!mine) h += '<div class="small muted">' + tx('You manage this company for its owners.') + '</div>';
    if (o.age < 40 && mine && !o.manager) h += '<div class="small muted" style="margin-top:4px">' + tx('Getting started: 1) check your price against the market, 2) add casual workers or advertise jobs, 3) keep taxes on automatic payment, 4) hire a general manager if you are busy.') + '</div>';
    if (o.kind === 'firm' && o.market !== 'minerals') {
      const P = (f) => btn((f > 1 ? '+' : '−') + Math.round(Math.abs(f - 1) * 100) + '%', { do: 'act', type: 'setPrice', 'org-id': id, price: Math.max(1, Math.round(o.price * f)) }, 'sm alt');
      h += '<div class="opsrow"><div class="small grow">' + tx('Price') + ' <b>' + fmt(o.price, 0) + '</b> · ' + tx('market') + ' ' + fmt(o.marketPrice, 0) + (o.autoPrice ? ' · <span class="pill good">' + tx('automatic') + '</span>' : '') + '</div><div class="row">' + P(0.9) + P(0.95) + P(1.05) + P(1.1) + (o.autoPrice ? '' : btn('Auto', { do: 'act', type: 'setPrice', 'org-id': id, auto: '1' }, 'sm')) + '</div></div>';
    }
    if (o.kind === 'firm') {
      const W = (d) => btn((d > 0 ? '+' : '−') + Math.abs(d), { do: 'act', type: 'setCasual', 'org-id': id, count: Math.max(0, o.casual + d) }, 'sm alt');
      h += '<div class="opsrow"><div class="small grow">' + tx('Casual workers') + ' <b>' + o.casual + '</b> · ' + tx('output {q} per day, sold {s}', { q: fmt(o.lastOut, 1), s: fmt(o.lastSold, 1) }) + '</div><div class="row">' + W(-5) + W(-1) + W(1) + W(5) + '</div></div>';
    }
    // management
    if (o.manager) {
      h += '<div class="opsrow"><div class="small grow">' + tx('General manager') + ': <b>' + esc(o.manager) + '</b>' + (o.autoRun ? ' · <span class="pill good">' + tx('runs the business') + '</span>' + (o.mgrLast ? '<br><span class="muted">' + tx('Last action') + ': ' + (o.mgrLast.a || []).map((x) => tx(x.t, x.p)).join(', ') + ' (' + dayLabel(o.mgrLast.d) + ')</span>' : '') : '') + '</div>' + '</div>';
      h += delegateHtml(o);
    } else if (mine) {
      h += '<div class="opsrow"><div class="small grow">' + tx('No general manager. You run the business yourself.') + (o.mgrJob ? '<br><span class="muted">' + tx('Manager vacancy open: applicants appear under Applicants.') + '</span>' : '') + '</div></div><div class="row" style="flex-wrap:wrap;gap:6px">' +
        (o.mgrJob ? '<button class="btn sm alt" data-do="act" data-type="requestAI" data-role="manager" data-org-id="' + esc(id) + '" data-confirm="' + esc(T('Ask for an AI manager? The post stays open to players for 3 days first; if none is hired, the AI manager starts.')) + '">' + tx('No qualified player? Ask for an AI manager') + '</button>' : '') +
        (o.mgrJob ? '' : btn('Advertise for a manager', { do: 'act', type: 'postJob', 'org-id': id, role: 'manager', wage: MW(C, 2), 'min-level': 2, field: 'bus' }, 'sm alt')) + '</div>';
    }
    if (mine || o.manager) h += '<div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">' + btn('Advertise a worker job', { do: 'act', type: 'postJob', 'org-id': id, role: 'worker', wage: Math.round(C.labour.minWage * 1.2) }, 'sm alt') + btn('Advertise an accountant job', { do: 'act', type: 'postJob', 'org-id': id, role: 'accountant', wage: MW(C, 1), 'min-level': 1, field: 'acc' }, 'sm alt') + '</div>';
    return h + '</div>';
  }
  function statementsHtml(o, admin) {
    const f = o.fs, b = o.bs; if (!b && !(f && f.life)) return '';
    const row = (k, v, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + tx(k) + '</td><td class="n">' + fmt(Math.round(v) || 0) + '</td></tr>';
    let h = '<div class="fs"><h3>' + (f && f.life ? tx('Income statement from opening to closing ({a} – {b})', { a: dayLabel(f.from), b: dayLabel(f.to) }) : tx('Income statement') + (f ? ' · ' + tx('month {m}', { m: f.month }) : '')) + '</h3>';
    if (!f) h += '<div class="small muted">' + tx('The first monthly statement is ready at the end of the month.') + '</div>';
    else h += '<table>' + row('Sales', f.rev) + (f.vatOut ? row('Less VAT on sales', -f.vatOut) : '') + (f.vatIn ? row('VAT reclaimed on inputs', f.vatIn) : '') + row('Inputs, rent and utilities', -f.inputs) + row('Salaries', -f.wages) + row('Depreciation of equipment', -f.dep) + row('Interest', -f.interest) + row('Profit before tax', f.profit, 'tot') + row('Tax', -f.tax) + row('Profit after tax', f.net, 'tot') + '</table>' +
      (!f.life && (f.declared < 1 || admin) ? '<div class="' + (f.declared < 1 ? 'alertbox' : 'small muted') + ' small">' + tx('Declared to the Revenue Authority: sales {r}, profit {p}, tax {t}.', { r: fmt(f.repRev), p: fmt(f.repProfit), t: fmt(f.repTax) }) + (f.declared < 1 ? ' ' + tx('Only {x}% of the true figure was declared.', { x: Math.round(f.declared * 100) }) : '') + '</div>' : '');
    if (!b) return h + '</div>';
    const A = b.assets, L = b.liab;
    h += '<h3>' + (o.final && !o.open ? tx('Balance sheet on the day it closed ({d})', { d: dayLabel(o.final.closed) }) : tx('Balance sheet (today)')) + '</h3><table>' + row('Cash', A.cash) + (A.stock ? row('Stock', A.stock) : '') + (A.equipment ? row('Equipment', A.equipment) : '') + (A.loans ? row('Loans to customers', A.loans) : '') + (A.property ? row('Property', A.property) : '') + row('Total assets', b.totalA, 'tot') + (L.borrowing ? row('Borrowing', L.borrowing) : '') + (L.deposits ? row('Customer deposits and central bank', L.deposits) : '') + (L.taxes ? row('Taxes owed', L.taxes) : '') + (L.wages ? row('Unpaid salaries', L.wages) : '') + row('Total liabilities', b.totalL, 'tot') + row('Owners\' equity', b.equity, 'tot' + (b.equity < 0 ? ' neg' : '')) + '</table>';
    if (o.fsHist && o.fsHist.length > 1) h += '<div class="small muted">' + tx('Profit by month') + ': ' + o.fsHist.map((x) => short(x.profit)).join(' · ') + '</div>';
    if ((o.auditReports || []).length) h += '<h3>' + tx('Audit reports') + '</h3>' + o.auditReports.map((r) => '<div class="note"><b>' + tx(r.opinion) + '</b> · ' + esc(r.auditor) + ' · ' + dayLabel(r.day) + (r.filed ? ' · <span class="pill bad">' + tx('sent to court') + '</span>' : '') + (r.findings.length ? '<ul class="small" style="margin:4px 0;padding-left:18px">' + r.findings.map((x) => '<li>' + tx(x.t, x.p) + '</li>').join('') + '</ul>' : '') + '</div>').join('');
    return h + '</div>';
  }
  function applicantsHtml(list) {
    if (!list || !list.length) return '<div class="small muted">' + tx('No applicants yet.') + '</div>';
    return '<ul class="list">' + list.slice().sort((a, b) => (b.fit + (b.interview || 0) / 100) - (a.fit + (a.interview || 0) / 100)).map((a) => '<li><div class="grow"><div class="t">' + esc(a.name) + (a.gradeA ? ' <span class="pill good">' + tx('Grade A: no interview needed') + '</span>' : '') + ' <span class="small muted">→ ' + tx(a.job) + '</span></div>' + (a.msg ? '<div class="small letter">“' + esc(a.msg) + '”</div>' : '') + '<div class="small muted">' + tx(a.qual) + (a.gpa != null ? ' · GPA ' + a.gpa + '%' : '') + ' · ' + tx('interview') + ' ' + (a.interview == null ? tx('pending') : a.interview + '%') + ' · ' + tx('fit') + ' ' + Math.round(a.fit * 100) + ' · ' + tx('{n} months experience', { n: a.experience }) + (a.record ? ' · <b>' + tx('criminal record') + '</b>' : '') + '</div></div>' + btn('Hire', { do: 'act', type: 'hire', 'app-id': a.appId }, 'sm good') + btn('✕', { do: 'act', type: 'hire', 'app-id': a.appId, reject: '1' }, 'sm alt') + '</li>').join('') + '</ul>';
  }

  // ---- OFFICE (institution roles)
  function officeTab(v) {
    const o = v.inst; if (!o) return ''; const C = v.country; const can = (p) => o.perms.includes('*') || o.perms.includes(p);
    const F = (op, body, label, extra) => '<form data-inst="' + o.inst + '" data-op="' + op + '"' + (extra || '') + '>' + body + btn(label || 'Apply decision', { do: 'inst' }, 'block') + '</form>';
    const num = (name, label, val, step) => '<div>' + inp(name, label, val, 'number', 'of-' + o.inst + name, step ? ' step="' + step + '"' : '') + '</div>';
    let h = card('🏛 ' + tx(o.name), '<div class="small">' + tx('Your role') + ': <b>' + tx(o.myTitle) + '</b> · ' + tx('institution competence') + ' <b>' + Math.round(o.competence * 100) + '/100</b></div><div class="small k" style="margin-top:6px">' + o.roles.map((r, i) => tx(r.t) + (o.staff.find((s) => s.role === i) ? ': ' + esc(o.staff.find((s) => s.role === i).name) : ': ' + T('vacant'))).join(' · ') + '</div><div class="small k" style="margin-top:6px">' + tx('Your permissions') + ': ' + (o.perms.includes('*') ? tx('all decisions (head)') : o.perms.length ? o.perms.map((p) => T(p)).join(', ') : tx('advisory role: your qualifications raise the institution\'s competence')) + '</div>', 'hero');
    if (o.applicants && o.applicants.length) h += card(tx('Applicants to our institution'), applicantsHtml(o.applicants));
    const T_ = o.inst; const last = C.hist[C.hist.length - 1] || {};
    if (T_ === 'bot') {
      h += card(tx('Monetary policy'), '<div class="grid3">' + stat('Inflation', pct(last.infl)) + stat('Expected', pct(C.piE)) + stat('Target', pct(C.bot.target)) + '</div>' + (can('rate') ? F('rate', '<div class="row">' + num('rate', 'Policy rate %', C.bot.rate, '0.25') + num('target', 'Inflation target %', C.bot.target, '0.5') + '</div>', 'Announce policy rate') : '') + '<div class="small muted">' + tx('Higher rates slow money growth and spending, reduce inflation and strengthen the currency; lower rates do the opposite. Credibility ({c}) depends on your team\'s qualifications.', { c: Math.round(C.bot.credibility * 100) }) + '</div>');
      if (can('supervise')) h += card(tx('Banking supervision'), F('supervise', '<div class="row">' + num('rr', 'Reserve requirement %', C.bot.rr, '0.5') + '</div>') + F('supervise', '<label>' + tx('Revoke the licence of a bank') + '</label><select name="closeBank" data-k="cb">' + (o.banks || []).filter((b) => !b.system).map((b) => opt(b.id, b.name, '')).join('') + '</select>', 'Revoke licence', ' data-confirm="Close this bank?"'));
      h += card(tx('Banks'), '<table><tr><th>' + tx('Bank') + '</th><th class="n">' + tx('Lend') + '</th><th class="n">' + tx('Deposits') + '</th><th class="n">' + tx('From CB') + '</th><th class="n">' + tx('Equity') + '</th></tr>' + (o.banks || []).map((b) => '<tr><td>' + esc(b.name) + '</td><td class="n">' + b.lendRate + '%</td><td class="n">' + short(b.deposits) + '</td><td class="n">' + short(b.cbDebt) + '</td><td class="n">' + short(b.equity) + '</td></tr>').join('') + '</table>');
      if (can('fx')) h += card(tx('Foreign exchange and government lending'), F('fx', '<div class="row">' + num('intervene', 'Sell reserves per day (− to buy)', C.bot.intervene) + num('govLendLimit', 'Max lending to government', C.bot.govLendLimit) + '</div>') + '<div class="small muted">' + tx('Reserves: {r} world units. Selling reserves supports your currency.', { r: fmt(C.bot.reserves) }) + '</div>');
      if (can('payments')) h += card(tx('Payment systems'), F('payments', num('mmFee', 'Mobile money fee cap %', C.bot.mmFee, '0.1')));
    }
    if (T_ === 'mof') {
      const G = C.gov; const B = C.fiscal.budget;
      h += card(tx('Budget (last month)'), '<div class="grid3">' + stat('Cash', short(G.cash)) + stat('Debt', short(G.debt + G.debtCB)) + stat('Bond rate', pct(G.bondRate)) + '</div><div class="cols2" style="margin-top:8px"><div><h3>' + tx('Revenue') + '</h3><table>' + Object.entries(G.revM).sort((a, b) => b[1] - a[1]).map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n">' + short(x) + '</td></tr>').join('') + '</table></div><div><h3>' + tx('Expenditure') + '</h3><table>' + Object.entries(G.expM).sort((a, b) => b[1] - a[1]).map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n">' + short(x) + '</td></tr>').join('') + '</table></div></div>');
      if (can('tax')) h += card(tx('Tax policy'), F('tax', '<div class="grid2">' + num('vat', 'VAT %', C.fiscal.vat, '0.5') + num('corp', 'Corporate tax %', C.fiscal.corp, '0.5') + num('presumptive', 'Turnover tax (small firms) %', C.fiscal.presumptive, '0.5') + num('rentalTax', 'Rental income tax %', C.fiscal.rentalTax, '0.5') + num('sdl', 'Skills levy %', C.fiscal.sdl, '0.5') + num('payeMult', 'PAYE scale (1 = current bands)', C.fiscal.payeMult, '0.05') + '</div>'));
      if (can('budget')) h += card(tx('Monthly budget allocations'), F('budget', '<div class="grid2">' + Object.keys(B).map((k) => num(k, { edu: 'Education', health: 'Health', agri: 'Agriculture', works: 'Infrastructure (works)', police: 'Police', courts: 'Courts', social: 'Social cash transfers', goods: 'Goods & services', heslb: 'Student loans' }[k], B[k])).join('') + '</div>', 'Approve budget') + '<div class="small muted">' + tx('Amounts are at today\'s prices and rise with inflation. Each ministry works better with more budget and qualified staff.') + '</div>');
      if (can('pay')) h += card(tx('Public pay and tuition'), F('pay', '<div class="row">' + num('payMult', 'Public pay scale ×', C.fiscal.payMult, '0.05') + num('eduSubsidy', 'Tuition subsidy %', C.fiscal.eduSubsidy) + '</div>'));
      if (can('debt')) h += card(tx('Financing the deficit'), F('debt', num('botFinShare', 'Share financed by the central bank %', C.fiscal.botFinShare)) + '<div class="small muted">' + tx('Central bank financing means printing money: no interest, but inflation and a weaker currency.') + '</div>');
    }
    if (T_ === 'tra' || T_ === 'labour' || T_ === 'trade') {
      if (T_ === 'tra' && (can('admin') || can('services'))) h += card(tx('Tax administration'), '<div class="grid2">' + stat('Collection efficiency', Math.round(C.tra.efficiency * 100) + '%') + stat('Audit intensity', C.tra.audit + '%') + '</div>' + F('admin', '<div class="row">' + num('audit', 'Audit intensity %', C.tra.audit) + num('campaign', 'Taxpayer education %', C.tra.campaign) + '</div>'));
      if (T_ === 'tra' && can('customs')) h += card(tx('Customs'), F('customs', num('customs', 'Inspection intensity %', 50)));
      if (T_ === 'labour') { if (can('wage')) h += card(tx('Minimum wage'), F('wage', num('minWage', 'Minimum wage per month', C.labour.minWage))); if (can('fund')) h += card(tx('Social security fund'), F('fund', num('lend', 'Share lent to government %', Math.round((C.labour.fundLend || 0.5) * 100)))); }
      if (T_ === 'trade') {
        if (can('tariff')) h += card(tx('Tariffs and embargoes'), F('tariff', num('tariff', 'Import tariff %', C.fiscal.tariff)) + (v.others.length ? '<div class="row" style="flex-wrap:wrap;margin-top:6px">' + v.others.map((x) => { const on = v.world.embargo[v.me.country + '>' + x.id]; return '<form data-inst="trade" data-op="tariff" data-embargo="' + x.id + '">' + btn(on ? 'Lift embargo on {c}' : 'Embargo {c}', { do: 'inst', confirm: 'Change trade policy?' }, on ? 'sm good' : 'sm bad').replace('{c}', esc(x.name)) + '</form>'; }).join('') + '</div>' : ''));
        if (can('blocs') && v.others.length) h += card(tx('Trade agreements'), F('blocs', '<label>' + tx('Partners') + '</label><select name="members" multiple data-k="bm" style="min-height:90px">' + v.others.map((x) => opt(x.id, x.name, '')).join('') + '</select><div class="row"><div><label>' + tx('Type') + '</label><select name="btype" data-k="bt">' + Object.keys(K.BLOC_NAMES).map((k) => opt(k, T(K.BLOC_NAMES[k]), 'fta')).join('') + '</select></div>' + num('cet', 'Common external tariff %', 25) + '</div>' + inp('name', 'Agreement name', 'Regional Trade Agreement', 'text', 'bn'), 'Propose agreement') + (v.world.proposals || []).filter((p) => p.members.includes(v.me.country) && !p.accepted[v.me.country]).map((p) => '<form data-inst="trade" data-op="blocs" data-accept-id="' + esc(p.id) + '" class="row"><div class="grow small">' + esc(p.name) + ' (' + tx(K.BLOC_NAMES[p.type]) + ')</div>' + btn('Accept', { do: 'inst' }, 'sm good') + '</form>').join('') + '<form data-inst="trade" data-op="blocs" data-leave="1">' + btn('Leave our trade bloc', { do: 'inst', confirm: 'Leave the bloc?' }, 'sm alt') + '</form>');
      }
      h += card(tx('Businesses'), '<div class="scroll"><table><tr><th>' + tx('Business') + '</th><th class="n">' + tx('Sales') + '</th><th class="n">' + tx('Overdue') + '</th><th>' + tx('Risk') + '</th><th></th></tr>' + (o.taxpayers || []).sort((a, b) => b.revM - a.revM).map((t) => '<tr><td>' + esc(t.name) + '<div class="small muted">' + tx(t.ind || '') + '</div></td><td class="n">' + short(t.revM) + '</td><td class="n">' + short(t.overdue) + '</td><td>' + (t.risk === 'high' ? '<span class="pill bad">' + tx('suspicious') + '</span>' : '') + (t.arrears ? '<span class="pill warn">' + tx('salary arrears') + '</span>' : '') + (t.underMin ? '<span class="pill warn">' + tx('below min. wage') + '</span>' : '') + (t.fake ? '<span class="pill bad">' + tx('counterfeits suspected') + '</span>' : '') + '</td><td>' +
        (T_ === 'tra' && can('audit') ? '<form data-inst="tra" data-op="audit" data-org-id="' + esc(t.id) + '">' + btn('Audit', { do: 'inst' }, 'sm alt') + '</form>' : '') + (T_ === 'tra' && can('enforce') && t.overdue > 0 ? ['notice', 'garnish', 'case'].map((st) => '<form data-inst="tra" data-op="enforce" data-org-id="' + esc(t.id) + '" data-step="' + st + '">' + btn({ notice: 'Demand notice', garnish: 'Seize from accounts', case: 'Take to court' }[st], { do: 'inst' }, 'sm alt') + '</form>').join('') : '') +
        (T_ === 'labour' && can('inspect') ? '<form data-inst="labour" data-op="inspect" data-org-id="' + esc(t.id) + '">' + btn('Inspect', { do: 'inst' }, 'sm alt') + '</form>' : '') + (T_ === 'trade' && can('standards') ? '<form data-inst="trade" data-op="standards" data-org-id="' + esc(t.id) + '">' + btn('Inspect products', { do: 'inst' }, 'sm alt') + '</form>' : '') + (T_ === 'trade' && can('registry') ? '<form data-inst="trade" data-op="registry" data-org-id="' + esc(t.id) + '">' + btn('Strike off', { do: 'inst', confirm: 'Strike this company off the register?' }, 'sm alt') + '</form>' : '') + '</td></tr>').join('') + '</table></div>');
    }
    if (T_ === 'edu') { if (can('loans')) h += card(tx('Student loans'), F('loans', num('loanCover', 'Share of fees covered %', C.edu.loanCover))); if (can('quality')) h += card(tx('University places'), F('quality', num('extraSeats', 'Extra seats per programme', 0))); h += card(tx('Education quality'), stat('Index', fmt(C.edu.quality, 2)) + '<div class="small muted">' + tx('Teachers and the education budget raise the productivity of every worker.') + '</div>'); }
    if (T_ === 'univ') { if (can('seats')) h += card(tx('Seats'), F('seats', num('extraSeats', 'Extra seats per programme', 0))); h += card(tx('Students ({n})', { n: (o.students || []).length }), '<table>' + (o.students || []).map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.prog) + '</td><td class="n">' + (x.avg == null ? '–' : x.avg + '%') + '</td></tr>').join('') + '</table>'); }
    if (T_ === 'health') { if (can('fees')) h += card(tx('Hospital fees'), F('fees', num('fee', 'National Hospital fee per day', C.health.fee))); h += card(tx('Health system'), stat('Quality', fmt(C.health.quality, 2)) + '<div class="small muted">' + tx('Quality depends on the health budget and qualified doctors and nurses. Better quality means faster recovery and fewer illnesses.') + '</div>'); }
    if (T_ === 'agri') { if (can('reserve')) h += card(tx('National food reserve'), F('reserve', num('amount', 'Buy grain (+) or release grain (−), value', 0)) + '<div class="small muted">' + tx('Stock: {u} meals. Buy when food is cheap; release during droughts to calm prices.', { u: fmt(C.agri.reserve) }) + '</div>'); if (can('subsidy')) h += card(tx('Fertiliser subsidy'), F('subsidy', num('subsidy', 'Subsidy % of the agriculture budget', C.agri.subsidy))); }
    if (T_ === 'works') { if (can('tariffs')) h += card(tx('Utility tariffs'), F('tariffs', '<div class="row">' + num('powerTariff', 'Electricity tariff ×', C.works.powerTariff, '0.05') + num('waterTariff', 'Water tariff ×', C.works.waterTariff, '0.05') + '</div>')); if (can('fares')) h += card(tx('Transport fares'), F('fares', num('fareCap', 'Maximum fare per trip (0 = none)', C.works.fareCap))); h += card(tx('Infrastructure'), stat('Infrastructure index', fmt(C.infra, 2)) + '<div class="small muted">' + tx('Infrastructure spending (set in the budget) raises every firm\'s productivity.') + '</div>'); }
    if (T_ === 'court' || T_ === 'police') {
      const cases = v.cases || [];
      if (T_ === 'court') h += card(tx('Cases'), cases.length ? '<ul class="list">' + cases.map((k) => '<li style="display:block"><div class="t">' + tx(k.crime) + ' — ' + esc(k.accused) + '</div><div class="small muted">' + tx('filed by {f}', { f: T(k.filedBy) }) + ' · ' + tx('evidence {e}%', { e: k.evidence }) + ' · ' + (k.lawyer ? tx('defended by {l}', { l: k.lawyer }) : tx('no lawyer')) + ' · ' + tx(k.status) + (k.verdict ? ': ' + tx(k.verdict) + ' (' + esc(k.decidedBy || '') + ')' : ' · ' + tx('hearing {d}', { d: dayLabel(k.hearing) })) + '</div>' + (k.status === 'pending' && can('decide') ? '<form data-inst="court" data-op="decide" data-case-id="' + esc(k.id) + '"><div class="row"><div><label>' + tx('Verdict') + '</label><select name="guilty" data-k="v-' + esc(k.id) + '">' + opt('1', T('Guilty'), '') + opt('', T('Not guilty'), '') + '</select></div>' + num('jailDays', 'Prison days', '') + num('fine', 'Fine', '') + '</div>' + btn('Deliver judgement', { do: 'inst' }, 'sm') + '</form>' : '') + (k.status === 'pending' && can('prosecute') ? '<form data-inst="court" data-op="prosecute" data-case-id="' + esc(k.id) + '">' + btn('Strengthen prosecution', { do: 'inst' }, 'sm alt') + '</form>' : '') + '</li>').join('') + '</ul>' : '<div class="small muted">' + tx('No cases.') + '</div>');
      else { h += card(tx('Investigations'), '<div class="small muted">' + tx('Each investigation costs 300,000 from the police budget. Competent investigators find more evidence.') + '</div><div class="scroll"><table>' + (o.people || []).map((q) => '<tr><td>' + esc(q.name) + '<div class="small muted">' + tx(q.role) + '</div></td><td>' + (q.wealthJump ? '<span class="pill bad">' + tx(q.wealthJump) + '</span>' : '') + '</td><td><form data-inst="police" data-op="investigate" data-pid="' + esc(q.id) + '">' + (can('investigate') ? btn('Investigate', { do: 'inst' }, 'sm alt') : '') + '</form></td></tr>').join('') + '</table></div>'); h += card(tx('Recent cases'), '<ul class="list">' + cases.slice(0, 15).map((k) => '<li><div class="grow small">' + tx(k.crime) + ' — ' + esc(k.accused) + '</div><span class="pill">' + tx(k.verdict || k.status) + '</span></li>').join('') + '</ul>'); }
    }
    if (T_ === 'immig') { if (can('fees')) h += card(tx('Immigration fees'), F('fees', '<div class="grid3">' + num('visa', 'Visa', C.immig.visa) + num('permit', 'Work permit', C.immig.permit) + num('citizenship', 'Citizenship', C.immig.citizenship) + '</div>')); h += card(tx('Residents'), '<table>' + (o.people || []).filter((q) => !q.citizen).map((q) => '<tr><td>' + esc(q.name) + '</td><td>' + tx(q.permit || '') + (q.citApp ? ' · ' + tx('citizenship requested') : '') + '</td><td>' + (can('permits') && q.permit === 'pending' ? '<form data-inst="immig" data-op="permits" data-pid="' + esc(q.id) + '">' + btn('Grant permit', { do: 'inst' }, 'sm good') + '</form>' : '') + (can('permits') && q.citApp ? '<form data-inst="immig" data-op="permits" data-pid="' + esc(q.id) + '" data-op2="citizen">' + btn('Grant citizenship', { do: 'inst' }, 'sm good') + '</form>' : '') + '</td></tr>').join('') + '</table>'); }
    if (T_ === 'tcra') { if (can('caps')) h += card(tx('Bundle price cap'), F('caps', num('cap', 'Maximum monthly local bundle price (0 = none)', C.tcra.cap))); if (can('license')) h += card(tx('Licensing'), F('license', '<label class="chk"><input type="checkbox" name="suspend" data-k="tsus"> ' + tx('Suspend new telecom licences') + '</label>')); }
    if ((o.policyCats || []).length) {
      const P = (K.POLICIES || []).filter((x) => o.policyCats.includes(x.k)); const cat = P.find((x) => x.k === S.ipcat) || P[0];
      h += '<details class="card cc"><summary><h2>🏛 ' + tx('Policy changes your institution can introduce') + '</h2></summary><div class="small muted">' + tx('As a head of this institution you may introduce one policy change a week, for example to respond to a shock. Everyone in the country sees it in the news.') + '</div><div class="row" style="flex-wrap:wrap;gap:6px;margin:8px 0">' + P.map((x) => '<button class="btn sm ' + (x.k === cat.k ? '' : 'alt') + '" data-do="ipcat" data-k="' + x.k + '">' + tx(x.name) + '</button>').join('') + '</div><div class="pol">' + cat.opts.map((t, i) => '<div class="polrow"><div class="small grow">' + tx(t) + '</div>' + btn('Introduce', { do: 'act', type: 'instPolicy', cat: cat.k, opt: i, confirm: 'Introduce this policy change now?' }, 'sm alt') + '</div>').join('') + '</div>' + ((C.policyLog || []).length ? '<div class="small muted">' + C.policyLog.slice(-5).reverse().map((p) => dayLabel(p.d) + ': ' + tx(p.t) + (p.by ? ' (' + esc(p.by) + ')' : '')).join('<br>') + '</div>' : '') + '</details>';
    }
    if (T_ === 'nbs') h += card(tx('Official statistics'), '<div class="small">' + (C.stats ? tx('Published inflation {i}%, unemployment {u}% (quality {q}).', { i: C.stats.infl, u: C.stats.unemp, q: C.stats.quality }) : '') + '</div><div class="small muted">' + tx('Players see the statistics your bureau publishes. Qualified statisticians make them accurate; a weak bureau publishes noisy numbers.') + '</div>');
    return h;
  }

  // ---- CHAT
  function chatTab(v) {
    const me = v.me, C = v.country; let h = '';
    const b = me.bundle; const active = b && b.until > v.clock.day;
    const nets = v.firms.filter((f) => f.bundlePrices);
    h += card('📶 ' + tx('Data bundle'), '<div class="small">' + (active ? tx('{s} bundle active until {d}.', { s: T(b.scope === 'intl' ? 'International' : 'Local'), d: dayLabel(b.until) }) : '<b>' + tx('No active bundle: you can read messages sent to you, but you need a bundle to send or reply.') + '</b>') + '</div><form><div class="row"><div><label>' + tx('Network') + '</label><select name="providerId" data-k="bn-net">' + nets.map((n) => opt(n.id, n.name, me.providerId || '')).join('') + '</select></div><div><label>' + tx('Scope') + '</label><select name="scope" data-k="bn-sc">' + opt('local', T('Local'), 'local') + (v.others.length ? opt('intl', T('International'), '') : '') + '</select></div><div><label>' + tx('Period') + '</label><select name="period" data-k="bn-p">' + ['day', 'week', 'month'].map((p) => opt(p, T(p === 'day' ? 'Daily' : p === 'week' ? 'Weekly' : 'Monthly'), 'month')).join('') + '</select></div></div><label class="chk"><input type="checkbox" name="auto" data-k="bn-auto"' + (me.autoBundle ? ' checked' : '') + '> ' + tx('Renew automatically') + '</label>' + btn('Buy bundle', { do: 'act', type: 'buyBundle' }, 'block') + '</form><div class="small muted" style="margin-top:6px">' + nets.map((n) => esc(n.name) + ': ' + ['day', 'week', 'month'].map((p) => short(n.bundlePrices.local[p])).join(' / ') + (v.others.length ? ' · ' + T('intl') + ' ' + ['day', 'week', 'month'].map((p) => short(n.bundlePrices.intl[p])).join(' / ') : '')).join('<br>') + '</div>');
    const inbox = {}; v.msgs.forEach((m) => { if (m.to === me.id && m.fromId !== me.id) { const x = inbox[m.fromId] || (inbox[m.fromId] = { n: m.from, c: 0 }); x.c++; } });
    const extra = Object.keys(inbox).filter((id) => !v.people.some((q) => q.id === id)).map((id) => opt(id, inbox[id].n, S.chatTo)).join('');
    const chips = Object.keys(inbox).length ? '<div class="small k" style="margin:2px 0 4px">' + tx('Private messages to you') + '</div><div class="row wrap" style="margin-bottom:8px">' + Object.keys(inbox).map((id) => '<button class="btn sm ' + (S.chatTo === id ? '' : 'alt') + '" data-do="noteGo" data-g="' + esc(JSON.stringify({ tab: 'chat', chat: id })) + '">✉ ' + esc(inbox[id].n) + ' (' + inbox[id].c + ')</button>').join('') + '</div>' : '';
    const convs = chips + '<select data-onchange="chatTo" data-k="chat-to">' + opt('C', T('{c} (everyone)', { c: C.name }), S.chatTo) + (v.others.length ? opt('W', T('World chat (all countries)'), S.chatTo) : '') + extra + v.people.map((p) => opt(p.id, p.n + ' · ' + (p.l === 'sw' ? 'Kiswahili' : 'English') + (p.c !== me.country ? ' · ' + ((v.others.find((o) => o.id === p.c) || {}).name || '') : ''), S.chatTo)).join('') + '</select>';
    const list = v.msgs.filter((m) => S.chatTo === 'C' ? m.to.startsWith('C:') : S.chatTo === 'W' ? m.to === 'W' : (m.fromId === S.chatTo && m.to === me.id) || (m.fromId === me.id && m.to === S.chatTo));
    const target = v.people.find((p) => p.id === S.chatTo); const needT = target && target.l !== me.lang;
    const trs = (v.translators || []).filter((t) => t.id !== me.id);
    h += card('💬 ' + tx('Messages'), convs + '<div id="chatlog" class="chatlog">' + (list.length ? list.map((m) => '<div class="msg' + (m.fromId === me.id ? ' mine' : '') + '"><div class="small muted">' + esc(m.from) + (m.tr ? ' · ' + tx('translated by {t}', { t: m.tr }) : '') + ' · ' + dayLabel(m.d) + '</div>' + (m.text != null ? esc(m.text) : '<i class="muted">' + tx('🔒 Message in {l}. The sender did not pay for translation.', { l: m.lang === 'sw' ? 'Kiswahili' : 'English' }) + '</i>') + '</div>').join('') : '<div class="small muted">' + tx('No messages yet.') + '</div>') + '</div>' +
      '<form data-to="' + esc(S.chatTo) + '"><textarea name="text" maxlength="300" rows="2" data-k="chat-text" data-clear placeholder="' + esc(T('Write a message…')) + '" style="min-height:60px"></textarea>' + (needT || S.chatTo === 'C' || S.chatTo === 'W' ? '<label>' + tx(needT ? 'Translator (required: they read {l})' : 'Translator (optional, so everyone can read)', { l: target && target.l === 'sw' ? 'Kiswahili' : 'English' }) + '</label><select name="translatorId" data-k="chat-tr">' + (needT ? '' : opt('', T('No translation'), '')) + trs.map((t) => opt(t.id, t.name + ' · ' + short(t.fee) + (t.firm ? ' (' + T('firm') + ')' : ''), '')).join('') + '</select>' + (!trs.length && needT ? '<div class="small muted">' + tx('No translators yet. Languages graduates and translation firms can offer this service.') + '</div>' : '') : '') + btn('Send', { do: 'act', type: 'sendMsg' }, 'block') + '</form>');
    return h;
  }

  // ---- ECONOMY
  // ---- DSE: shares, government securities, forex, futures, options, predictions
  function spark(arr, w, h) {
    if (!arr || arr.length < 2) return ''; w = w || 120; h = h || 28; const mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr), d = mx - mn || 1;
    const pts = arr.map((y, i) => (i * w / (arr.length - 1)).toFixed(1) + ',' + (h - 2 - (y - mn) / d * (h - 4)).toFixed(1)).join(' ');
    const up = arr[arr.length - 1] >= arr[0];
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><polyline fill="none" stroke="' + (up ? '#1a7f4b' : '#b3261e') + '" stroke-width="1.6" points="' + pts + '"/></svg>';
  }
  H.dseAs = (el) => { S.dseAs = el.value; render(); };
  function dseTab(v) {
    const D = v.dse, C = v.country, me = v.me; if (!D) return '';
    const as = D.orgs.some((o) => o.id === S.dseAs) ? S.dseAs : ''; const asOrg = D.orgs.find((o) => o.id === as);
    const hid = as ? '<input type="hidden" name="as" value="' + esc(as) + '">' : '';
    const P = asOrg ? asOrg.pos : D.pos; const chg = (x) => '<span class="' + (x >= 0 ? 'goodtxt' : 'badtxt') + '">' + (x >= 0 ? '+' : '') + fmt(x, 2) + '%</span>';
    let h = card('💹 ' + esc(T(D.name)), '<div class="grid2"><div>' + stat('Share index', fmt(D.idx, 1)) + spark(D.hist, 140, 34) + '</div><div>' + stat('My investments', short(D.total), C.currency) + '</div></div>' +
      (D.orgs.length ? '<label>' + tx('Trade for') + '</label><select data-onchange="dseAs" data-k="dse-as">' + opt('', T('Myself') + ' · ' + T('wallet') + ' ' + short(me.cash + me.deposit), as) + D.orgs.map((o) => opt(o.id, o.name + ' · ' + T('cash') + ' ' + short(o.cash), as)).join('') + '</select>' : '') +
      '<div class="small muted" style="margin-top:6px">' + tx('Brokerage fee 1% on shares. Prices change every day with company profits, the economy, shocks and what investors buy and sell.') + '</div>', 'hero');
    // shares
    h += card(tx('Shares'), D.listed.length ? D.listed.map((L) => '<details data-d="sh-' + esc(L.id) + '"><summary><div class="row" style="justify-content:space-between;width:100%"><span><b>' + esc(L.name) + '</b> <span class="small muted">' + tx(L.ind) + (L.ipo ? ' · <span class="pill warn">IPO</span>' : '') + '</span></span><span>' + fmt(L.price, 2) + ' ' + chg(L.chg) + '</span></div></summary>' + spark(L.hist, 200, 36) +
      '<div class="small">' + tx('Bid {b} · Ask {a}', { b: fmt(L.bid, 2), a: fmt(L.ask, 2) }) + ' · ' + tx('volume yesterday {v}, today {t}', { v: fmt(L.vol || 0), t: fmt(L.volT || 0) }) + (L.limit ? ' · <span class="pill ' + (L.limit === 'up' ? 'good' : 'bad') + '">' + tx(L.limit === 'up' ? 'limit up (+10%)' : 'limit down (−10%)') + '</span>' : '') + '</div>' +
      '<div class="small muted">' + tx('Market value') + ' ' + short(L.cap) + ' · P/E ' + (L.pe != null ? L.pe : '–') + ' · ' + tx('dividend yield {y}%', { y: L.dy || 0 }) + ' · ' + tx('available {n}', { n: fmt(L.avail) }) + (L.mine ? ' · <b>' + tx('you hold {n}', { n: fmt(L.mine) }) + '</b>' : '') + '</div><div class="small muted">' + tx('You buy at the ask and sell at the bid, plus 1% brokerage. Big orders move the price against you. Prices can move at most 10% a day.') + '</div>' +
      '<form class="row" data-org-id="' + esc(L.id) + '">' + hid + '<input name="qty" type="text" inputmode="decimal" placeholder="' + esc(T('Number of shares')) + '" data-k="q-' + esc(L.id) + '" data-clear>' + btn('Buy', { do: 'act', type: 'dseBuy' }, 'sm') + btn('Sell', { do: 'act', type: 'dseSell' }, 'sm alt') + '</form></details>').join('') : '<div class="small muted">' + tx('No companies are listed yet.') + '</div>');
    // government securities
    h += card(tx('Government bonds and Treasury bills'), '<div class="small muted">' + tx('You lend to the government. Bonds pay interest every month and return your money at maturity; Treasury bills pay everything at maturity. You can sell early at the market price.') + '</div><ul class="list">' + D.rates.map((r) => '<li><div class="grow"><div class="t">' + tx(r.name) + '</div><div class="small muted">' + r.rate + '% ' + tx('a year') + ' · ' + tx('{d} days', { d: r.days }) + '</div></div><form class="row" style="max-width:210px">' + hid + '<input type="hidden" name="btype" value="' + r.k + '"><input name="amount" type="text" inputmode="decimal" placeholder="100,000" data-k="bd-' + r.k + '" data-clear>' + btn('Buy', { do: 'act', type: 'bondBuy' }, 'sm') + '</form></li>').join('') + '</ul>');
    // forex
    h += card(tx('Foreign exchange (forex)'), '<ul class="list">' + D.fx.map((x) => '<li><div class="grow"><div class="t">' + esc(x.k === 'USD' ? 'USD' : x.name) + '</div><div class="small muted">1 = ' + fmt(x.rate, 2) + ' ' + esc(C.currency) + '</div></div></li>').join('') + '</ul><form>' + hid + '<div class="row"><select name="cur" data-k="fx-cur">' + D.fx.map((x) => opt(x.k, x.k === 'USD' ? 'USD' : x.name, 'USD')).join('') + '</select><input name="amount" type="text" inputmode="decimal" placeholder="' + esc(T('Amount in {c}', { c: C.currency })) + '" data-k="fx-amt" data-clear>' + btn('Buy', { do: 'act', type: 'fxBuy' }, 'sm') + '</div></form><div class="small muted">' + tx('A 1% exchange margin applies. If your currency weakens, foreign currency you hold gains value.') + '</div>');
    // futures and options
    const und = D.und.map((u) => opt(u.k, T(u.name) + ' · ' + fmt(u.spot, 2), '')).join('') + D.listed.slice(0, 8).map((L) => opt('sh:' + L.id, T('Shares') + ': ' + L.name + ' · ' + fmt(L.price, 2), '')).join('');
    h += card(tx('Futures'), '<div class="small muted">' + tx('Agree today on a price for 30 days ahead. Long gains if the price rises, short gains if it falls. You deposit 20% as margin; if losses use up the margin, the position is closed.') + '</div><form>' + hid + '<label>' + tx('Underlying') + '</label><select name="u" data-k="fu-u">' + und + '</select><div class="row"><select name="side" data-k="fu-side">' + opt('long', T('Long (price will rise)'), 'long') + opt('short', T('Short (price will fall)'), '') + '</select><input name="amount" type="text" inputmode="decimal" placeholder="' + esc(T('Contract size')) + '" data-k="fu-amt" data-clear></div>' + btn('Open position', { do: 'act', type: 'futOpen' }, 'block') + '</form>');
    h += card(tx('Options'), '<div class="small muted">' + tx('Pay a premium for the right to gain if the price ends above (call) or below (put) the strike in 30 days. You can lose at most the premium.') + '</div><form>' + hid + '<label>' + tx('Underlying') + '</label><select name="u" data-k="op-u">' + und + '</select><div class="row"><select name="kind" data-k="op-k">' + opt('call', T('Call (price rises)'), 'call') + opt('put', T('Put (price falls)'), '') + '</select><select name="strike" data-k="op-s">' + opt('atm', T('Strike at today\'s price'), 'atm') + opt('otm', T('Strike 10% away (cheaper)'), '') + '</select></div><input name="amount" type="text" inputmode="decimal" placeholder="' + esc(T('Premium to pay')) + '" data-k="op-amt" data-clear>' + btn('Buy option', { do: 'act', type: 'optBuy' }, 'block') + '</form>');
    // predictions
    if (!as) h += card(tx('Predict and win'), '<div class="small muted">' + tx('Predict the economy. A correct prediction pays 1.9 times your stake; a wrong one loses it. Betting closes 5 days before the result.') + '</div><ul class="list">' + D.preds.map((q) => { const mine = D.pos.bets.filter((b) => b.q === q.id); return '<li><div class="grow"><div class="t">' + tx(q.t, q.p) + '</div><div class="small muted">' + (q.done ? tx('Result: {r} (actual {x})', { r: T(q.result === 'yes' ? 'YES' : 'NO'), x: fmt(q.final, 1) }) : tx('Result {d}', { d: dayLabel(q.end) })) + mine.map((b) => ' · ' + tx('your stake {x} on {s}', { x: short(b.stake), s: T(b.side === 'yes' ? 'YES' : 'NO') })).join('') + '</div>' + (q.open ? '<form class="row" data-q-id="' + esc(q.id) + '"><input name="amount" type="text" inputmode="decimal" placeholder="' + esc(T('Stake')) + '" data-k="pr-' + esc(q.id) + '" data-clear>' + btn('YES', { do: 'act', type: 'predBet', side: 'yes' }, 'sm good') + btn('NO', { do: 'act', type: 'predBet', side: 'no' }, 'sm bad') + '</form>' : '') + '</div></li>'; }).join('') + '</ul>');
    // positions
    const rows = [];
    P.sh.forEach((x) => rows.push(['📈 ' + esc(x.name), fmt(x.qty) + ' ' + T('shares'), x.value, btn('Sell all', { do: 'act', type: 'dseSell', 'org-id': x.id, as: as || '' }, 'sm alt')]));
    P.bonds.forEach((b) => rows.push(['🏛 ' + tx(b.name), x2(b.rate) + '% · ' + tx('matures {d}', { d: dayLabel(b.mat) }), b.value, btn('Sell', { do: 'act', type: 'bondSell', 'bond-id': b.id, as: as || '' }, 'sm alt')]));
    P.fx.forEach((x) => rows.push(['💱 ' + esc(x.name), fmt(x.amt, 2), x.value, btn('Sell', { do: 'act', type: 'fxSell', cur: x.k, as: as || '' }, 'sm alt')]));
    P.fut.forEach((f) => rows.push(['⏳ ' + tx(f.u) + ' · ' + tx(f.side === 'long' ? 'long' : 'short'), tx('entry {a} · now {b} · profit {p}', { a: fmt(f.p0, 2), b: fmt(f.now, 2), p: short(f.pnl) }) + ' · ' + tx('expires {d}', { d: dayLabel(f.exp) }), f.margin + f.pnl, btn('Close', { do: 'act', type: 'futClose', 'pos-id': f.id, as: as || '' }, 'sm alt')]));
    P.opt.forEach((o) => rows.push(['🎯 ' + tx(o.u) + ' · ' + tx(o.call ? 'call' : 'put'), tx('strike {k} · now {n} · paid {p}', { k: fmt(o.K, 2), n: fmt(o.now, 2), p: short(o.paid) }) + ' · ' + tx('expires {d}', { d: dayLabel(o.exp) }), o.value, btn('Sell', { do: 'act', type: 'optSell', 'pos-id': o.id, as: as || '' }, 'sm alt')]));
    h += card(asOrg ? tx('Investments of {o}', { o: asOrg.name }) : tx('My investments'), rows.length ? '<ul class="list">' + rows.map((r) => '<li><div class="grow"><div class="t">' + r[0] + '</div><div class="small muted">' + r[1] + '</div></div><div class="n" style="margin-right:6px">' + short(r[2]) + '</div>' + r[3] + '</li>').join('') + '</ul>' : '<div class="small muted">' + tx('Nothing yet.') + '</div>');
    // listing a company
    const canL = D.orgs.filter((o) => o.canList);
    if (canL.length) h += card(tx('List your company on the stock exchange (IPO)'), '<div class="small muted">' + tx('Sell part of a limited company to the public to raise money. Investors buy the new shares over time and the company receives the money. Listed companies pay 30% of profits as dividends to shareholders.') + '</div>' + canL.map((o) => '<form class="row" data-org-id="' + esc(o.id) + '"><div class="grow small"><b>' + esc(o.name) + '</b>' + (o.age < 60 ? ' · ' + tx('can list after 60 days of trading') : '') + '</div><select name="pct" data-k="ipo-' + esc(o.id) + '">' + [10, 20, 25, 30, 40, 49].map((x) => opt(x, x + '%', 25)).join('') + '</select>' + btn('List', { do: 'act', type: 'ipo', confirm: 'List this company on the stock exchange? Part of it will belong to outside shareholders.' }, 'sm') + '</form>').join(''));
    if (!as) h += dseJournal(v, me.dseLog);
    return h;
  }
  const x2 = (n) => fmt(n, 2);
  function economyTab(v) { return economyHtml([v.country].concat(v.others), v.me.country, v.world, v.country); }
  function economyHtml(cs, mine, world, C) {
    const last = (c) => c.hist[c.hist.length - 1] || {};
    let h = card(tx('Countries'), '<div class="scroll"><table><tr><th>' + tx('Country') + '</th><th class="n">' + tx('Score') + '</th><th class="n">' + tx('Inflation') + '</th><th class="n">' + tx('Unemp.') + '</th><th class="n">' + tx('Rate') + '</th><th class="n">' + tx('per world $') + '</th></tr>' + cs.slice().sort((a, b) => b.score.total - a.score.total).map((c) => '<tr' + (c.id === mine ? ' class="me"' : '') + '><td style="color:' + cColor(c.id) + ';font-weight:700">' + esc(c.name) + ' <span class="small muted">' + esc(c.currency) + '</span></td><td class="n"><b>' + fmt(c.score.total, 1) + '</b></td><td class="n">' + pct(last(c).infl) + '</td><td class="n">' + pct(last(c).unemp) + '</td><td class="n">' + pct(c.bot.rate, 2) + '</td><td class="n">' + fmt(c.fx, 0) + '</td></tr>').join('') + '</table></div>' + ((world && world.blocs && world.blocs.length) ? '<div class="small muted" style="margin-top:6px">' + world.blocs.map((b) => esc(b.name) + ' (' + T(K.BLOC_NAMES[b.type]) + '): ' + b.members.map((m) => esc((cs.find((c) => c.id === m) || {}).name || m)).join(', ')).join('<br>') + '</div>' : ''));
    h += multiChart(cs, 'real', 'Real GDP (constant prices, per year)') + multiChart(cs, 'infl', 'Inflation % per year', { zero: true, fmt: (x, d) => fmt(x, d) + '%' }) + multiChart(cs, 'unemp', 'Unemployment %', { fmt: (x, d) => fmt(x, d) + '%' });
    if (cs.length > 1) h += multiChart(cs, 'fx', 'Exchange rate (local currency per world dollar)');
    { const IND_ROWS = [['real', 'Real GDP (per year)', 'm'], ['gdpPc', 'Real GDP per person', 'm'], ['infl', 'Inflation %', 'p'], ['unemp', 'Unemployment %', 'p'], ['lfp', 'Labour force participation %', 'p'], ['avgWage', 'Average salary', 'm'], ['minWage', 'Minimum wage', 'm'], ['wageIdx', 'Wage level (1 = normal)', 'x'], ['poverty', 'Poverty: share with net worth below 2 minimum wages %', 'p'], ['gini', 'Inequality (Gini)', 'x'], ['rate', 'Policy rate %', 'p'], ['lending', 'Typical lending rate %', 'p'], ['m2g', 'Money supply growth % (year)', 'p'], ['creditGdp', 'Bank credit % of GDP', 'p'], ['deposits', 'Bank deposits of citizens', 'm'], ['fx', 'Exchange rate per USD', 'x'], ['resM', 'Reserves (months of imports)', 'x'], ['tradeBal', 'Trade balance (per year)', 'm'], ['budGdp', 'Budget balance % of GDP', 'p'], ['taxGdp', 'Tax revenue % of GDP', 'p'], ['debtGdp', 'Public debt % of GDP', 'p'], ['dse', 'Stock market index (start = 100)', 'x'], ['firms', 'Companies owned by citizens', 'x'], ['health', 'Average health', 'x'], ['wellbeing', 'Average wellbeing', 'x']];
      const back = (c, n) => c.hist[Math.max(0, c.hist.length - 1 - n)] || {};
      const cell = (c, k, f) => { const L = last(c); const v = L[k]; if (v == null) return '<td class="n muted">–</td>'; const p = back(c, 4)[k]; const d = p != null && v != null ? v - p : null; const sh = f === 'm' ? short(v) : f === 'p' ? fmt(v, 1) : fmt(v, v < 10 ? 2 : 0); return '<td class="n">' + sh + (d != null && Math.abs(d) > 1e-9 ? ' <span class="small ' + (d > 0 ? 'up' : 'down') + '">' + (d > 0 ? '▲' : '▼') + '</span>' : '') + '</td>'; };
      h += '<details class="card cc"><summary><h2>📊 ' + tx('Economic indicators') + '</h2></summary><div class="small muted">' + tx('Latest weekly figures; arrows compare with a month ago.') + '</div><div class="scroll"><table><tr><th>' + tx('Indicator') + '</th>' + cs.map((c) => '<th class="n">' + esc(c.name) + '</th>').join('') + '</tr>' + IND_ROWS.map(([k, l, f]) => '<tr><td class="small">' + tx(l) + '</td>' + cs.map((c) => cell(c, k, f)).join('') + '</tr>').join('') + '</table></div></details>'; }
    if (C) {
      h += card(tx('Prices in {c}', { c: C.name }), '<table>' + Object.keys(C.prices).filter((k) => k !== 'minerals' && k !== 'professional').map((k) => '<tr><td>' + tx(K.MARKETS[k].name) + ' <span class="small muted">/' + tx(K.MARKETS[k].unit) + '</span></td><td class="n">' + fmt(C.prices[k], 0) + '</td></tr>').join('') + '</table><div class="small muted" style="margin-top:6px">VAT ' + C.fiscal.vat + '% · ' + tx('corporate tax') + ' ' + C.fiscal.corp + '% · ' + tx('tariff') + ' ' + C.fiscal.tariff + '% · ' + tx('minimum wage') + ' ' + money(C.labour.minWage) + '</div>' + (C.shocks.length ? '<div class="small" style="margin-top:6px">' + C.shocks.map((x) => '<span class="pill ' + (x.sign > 0 ? 'good' : 'bad') + '">' + tx(x.name) + '</span>').join(' ') + '</div>' : ''));
      h += card(tx('News'), notesHtml(C.news, 'No news yet.'));
    }
    return h;
  }

  // ============================================================ LANDING / JOIN / ADMIN LOGIN
  function brand(title, sub) { return '<div class="brand"><img class="logo" src="icon-192.png" alt=""><div><h1>' + tx(title) + '</h1><div class="muted small">' + tx(sub) + '</div></div><div style="margin-left:auto;display:flex;align-items:center;gap:4px">' + langSwitch() + '<button class="tbtn light" data-do="gear" title="' + esc(T('Settings')) + '" aria-label="' + esc(T('Settings')) + '">⚙</button></div></div>'; }
  const IN_APP = /UchumikaApp/.test(navigator.userAgent);
  const DESK = /[?&]desktop=1/.test(location.search);
  const deskBack = () => DESK && MODE !== 'cloud' ? '<div style="margin:0 0 10px"><a class="small" href="/?desktop=1">' + tx('Back to online sign-in (any network)') + '</a></div>' : '';
  const appBack = (label) => DESK ? deskBack() : IN_APP ? '<div style="margin:0 0 10px"><a class="small" href="https://localhost/lan.html?change=1">' + tx(label) + '</a></div>' : '';
  function landingHtml() {
    return '<div class="login">' + brand('Uchumika Simulation', 'Economy simulation') + (MODE === 'cloud' ? '' : appBack('Change server address')) + card(tx('Sign in'), '<p class="small muted">' + tx('Choose how you are taking part.') + '</p><button class="btn block gold" data-do="goJoin">' + tx('Player') + '</button><div style="height:8px"></div><button class="btn block" data-do="goAdmin">' + tx('Administrator') + '</button><div style="height:8px"></div><button class="btn block alt" data-do="goViewer">👁 ' + tx('Viewer (watch a simulation)') + '</button>') + card('', '<div class="small muted">' + (DESK && MODE === 'online' ? tx('Classroom Wi-Fi mode: phones and computers on the same Wi-Fi open the address shown in the black Uchumika Simulation window.') : DESK ? tx('Administrators and players sign in here from any network. Phones and computers can take part in the same simulation, whichever device the administrator uses.') : IN_APP ? tx('Administrators run the simulation from this app; players join it from their own phones, on any network.') : tx('Tip: add this app to your home screen. Android: menu ⋮ → Add to Home screen. iPhone: Share → Add to Home Screen.')) + '</div>' + (DESK && MODE === 'cloud' ? '<div style="margin-top:10px" class="row"><a class="btn sm alt" href="/?demo=1&desktop=1">' + tx('Try the offline demo') + '</a><a class="btn sm alt" href="/?local=1&desktop=1">' + tx('Classroom Wi-Fi without internet') + '</a></div>' : IN_APP ? '<div style="margin-top:10px" class="row"><a class="btn sm alt" href="demo/index.html">' + tx('Try the offline demo') + '</a><a class="btn sm alt" href="lan.html">' + tx('Classroom computer on Wi-Fi') + '</a></div>' : '')) + '</div>';
  }
  H.goJoin = () => { go('join'); loadOpenGames(); }; H.goAdmin = () => go('adminLogin'); H.goLanding = () => go('landing');
  async function loadOpenGames() { try { S.openGames = await http('GET', '/api/games'); } catch (e) { S.openGames = []; } const q = new URLSearchParams(location.search); if (!S.pick && S.openGames.length) S.pick = { game: q.get('game') || S.openGames[0].name, country: q.get('country') || '' }; render(); }
  H.pickCountry = (b) => { S.pick = { game: b.dataset.game, country: b.dataset.country }; render(); const k = app.querySelector('[name=key]'); if (k) k.focus(); };
  function joinHtml() {
    const games = S.openGames; let L = {}; try { L = JSON.parse(store.get('uc_last') || '{}'); } catch (e) { L = {}; }
    if ((!S.pick || !S.pick.country) && L.game && games && games.some((g) => g.name === L.game && g.countries.some((c) => c.name === L.country))) S.pick = { game: L.game, country: L.country };
    const pk = S.pick || {};
    let stats;
    if (!games) stats = '<div class="small muted">' + tx('Loading…') + '</div>';
    else if (!games.length) stats = '<div class="small muted">' + tx('No simulation is open yet. Ask the administrator.') + '</div>' + btn('Refresh', { do: 'refreshGames' }, 'alt sm');
    else stats = games.map((g) => '<div class="card sub"><div class="t"><b>' + esc(g.name) + '</b> <span class="small muted">' + esc(g.title) + ' · ' + tx(g.phase === 'lobby' ? 'waiting to start' : 'running') + '</span></div><div class="cgrid">' + g.countries.map((c) => { const sel = pk.game === g.name && pk.country === c.name; const full = c.left <= 0; return '<button class="cpick' + (sel ? ' on' : '') + (full ? ' full' : '') + '" ' + (full ? 'disabled' : 'data-do="pickCountry" data-game="' + esc(g.name) + '" data-country="' + esc(c.name) + '"') + '><b>' + esc(c.name) + '</b><span>' + esc(c.currency) + '</span><span class="left">' + (full ? tx('Full') : tx('{n} places left', { n: c.left })) + '</span><span class="small">' + tx('{j} of {m} joined', { j: c.joined, m: c.max }) + '</span></button>'; }).join('') + '</div></div>').join('') + '<div class="small muted">' + tx('Tap the country you want to play for.') + ' <a href="#" data-do="refreshGames">' + tx('Refresh') + '</a></div>';
    const form = pk.country ? '<form data-do="join"><input type="hidden" name="game" value="' + esc(pk.game) + '"><input type="hidden" name="country" value="' + esc(pk.country) + '"><div class="warnbox small">' + tx('Joining {c} in simulation {g}', { c: pk.country, g: pk.game }) + '</div>' + inp('key', 'Country password', '', 'password', 'jk', ' autocomplete="off" autocapitalize="characters"') + (L.email ? '<div class="small goodtxt">' + tx('Returning? Use the same email and PIN as before to continue with your citizen.') + '</div>' : '') + inp('name', 'Full name', L.name || '', 'text', 'jn', ' autocomplete="name"') + inp('email', 'Email address', L.email || '', 'email', 'je', ' autocomplete="email"') + inp('phone', 'Mobile number', L.phone || '', 'tel', 'jp', ' autocomplete="tel" required placeholder="0712 345 678"') + '<div class="small muted">' + tx('The administrator may call this number to check who you are.') + '</div>' + inp('pin', 'Personal PIN (4 to 6 digits)', '', 'password', 'jpin', ' inputmode="numeric" maxlength="6" autocomplete="off"') + '<div class="small muted">' + tx('Remember it: with your email and PIN you can return to your citizen and progress from any phone or computer, even after signing out.') + '</div>' + '<label>' + tx('Language') + '</label><select name="lang" data-k="jl">' + opt('en', 'English', LANG) + opt('sw', 'Kiswahili', LANG) + '</select><button class="btn gold block">' + tx('Join') + '</button><div class="small muted" style="margin-top:6px">' + tx('The administrator gives each country its password. If you played before, use the same email and PIN to return to your citizen.') + '</div></form>' : '';
    return '<div class="login">' + brand('Player sign in', 'Uchumika Simulation') + card(tx('Countries and places left'), stats) + (form ? card(tx('Your details'), form) : '') + '<a href="#" data-do="goLanding" class="small">' + tx('Back') + '</a></div>';
  }
  H.refreshGames = () => { S.openGames = null; render(); loadOpenGames(); };
  H.join = async (f) => { const o = vals(f); LANG = o.lang; store.set('ecosim_lang', LANG); store.set('uc_last', JSON.stringify({ game: o.game, country: o.country, name: o.name, email: o.email, phone: o.phone })); try { const r = await http('POST', '/api/join', o); if (r.pending) { S.pendingJoin = { game: r.game, id: r.id, secret: r.secret, countryName: r.countryName, name: o.name }; store.set('ecosim_pending', JSON.stringify(S.pendingJoin)); go('waiting'); pollJoin(); return; } enterGame(r); } catch (e) { toast(e.message, true); } };
  function enterGame(r) { store.del('ecosim_pending'); S.pendingJoin = null; store.set('ecosim_player', r.token); toast(T('Welcome to {c}', { c: r.countryName })); S.screen = 'boot'; render(); connect(r.token); }
  async function pollJoin() {
    clearTimeout(S.pollT); const pj = S.pendingJoin; if (!pj || S.screen !== 'waiting') return;
    try { const r = await http('POST', '/api/join/status', { game: pj.game, id: pj.id, secret: pj.secret }); if (r.status === 'approved') { enterGame(r); return; } if (r.status === 'rejected') { pj.rejected = true; store.del('ecosim_pending'); render(); return; } } catch (e) { if (/not found/i.test(e.message)) { store.del('ecosim_pending'); S.pendingJoin = null; go('landing'); return; } }
    S.pollT = setTimeout(pollJoin, 3000);
  }
  function waitingHtml() {
    const pj = S.pendingJoin || {};
    return '<div class="login">' + brand('Uchumika Simulation', 'Economy simulation') + (pj.rejected ? card(tx('Your request was not accepted'), '<p class="small">' + (pj.reason ? '<b>' + tx(pj.reason) + '</b><br>' : '') + tx('The administrator did not accept your request to join {c}. Check your details with the administrator and try again.', { c: pj.countryName }) + '</p>' + btn('Back', { do: 'cancelJoin' }, 'block')) : card(tx('Waiting for approval'), '<div class="spinner"></div><p>' + tx('Your request to join {c} has been sent. The administrator will accept it shortly, and may call your mobile number to check who you are.', { c: pj.countryName }) + '</p><p class="small muted">' + tx('Keep this screen open. It opens the simulation by itself once you are accepted.') + '</p>' + btn('Cancel', { do: 'cancelJoin' }, 'alt sm'))) + '</div>';
  }
  H.cancelJoin = () => { clearTimeout(S.pollT); store.del('ecosim_pending'); S.pendingJoin = null; go('landing'); };
  function adminLoginHtml() {
    return '<div class="login">' + brand('Administrator', 'Uchumika Simulation') + card('', '<form data-do="adminLogin">' + inp('email', 'Email', '', 'email', 'ae', ' autocomplete="username"') + '<label>' + tx('Password') + '</label><input name="password" type="password" autocomplete="current-password"><button class="btn block">' + tx('Sign in') + '</button></form><div style="margin-top:10px"><a href="#" data-do="goForgot" class="small">' + tx(MODE === 'cloud' ? 'Forgot password?' : 'Forgot password? Get a code by email') + '</a></div>' + (MODE === 'cloud' ? '<div style="margin-top:8px"><a href="#" data-do="goSignup" class="small">' + tx('New administrator? Create an administrator account') + '</a></div>' : '')) + '<a href="#" data-do="goLanding" class="small">' + tx('Back') + '</a></div>';
  }
  H.adminLogin = async (f) => { try { const r = await http('POST', '/api/admin/login', vals(f)); store.set('ecosim_admin', r.token); store.del('ecosim_player'); loadGames(); } catch (e) { toast(e.message, true); } };
  H.goForgot = () => { S.forgot = { step: 1 }; go('forgot'); };
  function forgotHtml() {
    const F = S.forgot || { step: 1 };
    return '<div class="login">' + brand('New password', 'Uchumika Simulation') + card('', F.step === 1 ? '<form data-do="sendCode"><p class="small muted">' + tx('Enter your administrator email. We send a 6-digit code to it.') + '</p>' + inp('email', 'Email', F.email || '', 'email', 'fe', ' autocomplete="username"') + '<button class="btn block">' + tx('Send code') + '</button></form>'
      : '<form data-do="resetPw"><div class="warnbox small">' + esc(F.msg || '') + '</div><input type="hidden" name="email" value="' + esc(F.email) + '">' + inp('code', '6-digit code', '', 'text', 'fc', ' inputmode="numeric" autocomplete="one-time-code" maxlength="6"') + '<label>' + tx('New password (8+ characters)') + '</label><input name="password" type="password" autocomplete="new-password"><label>' + tx('Repeat new password') + '</label><input name="password2" type="password" autocomplete="new-password"><button class="btn block">' + tx('Set new password') + '</button></form><a href="#" data-do="goForgot" class="small">' + tx('Send a new code') + '</a>') + '<a href="#" data-do="goAdmin" class="small">' + tx('Back') + '</a></div>';
  }
  H.sendCode = async (f) => { const o = vals(f); try { const r = await http('POST', '/api/admin/forgot', { email: o.email }); S.forgot = { step: 2, email: o.email, msg: T(r.msg) }; render(); } catch (e) { toast(e.message, true); } };
  H.resetPw = async (f) => { const o = vals(f); if (o.password !== o.password2) { toast(T('The new passwords do not match.'), true); return; } try { const r = await http('POST', '/api/admin/reset', { email: o.email, code: o.code, password: o.password }); store.set('ecosim_admin', r.token); toast(T('Password changed')); loadGames(); } catch (e) { toast(e.message, true); } };
  H.addAdmin = async (f) => { try { await http('POST', '/api/admin/admins', vals(f)); toast(T('Administrator added')); f.reset(); await loadAdmins(); render(); } catch (e) { toast(e.message, true); } };
  H.removeAdmin = async (b) => { if (!ask(T('Remove {e} as administrator? They can no longer sign in. Their simulations stay, and you can still open them.', { e: b.dataset.email }))) return; try { await http('POST', '/api/admin/admins/remove', { email: b.dataset.email }); toast(T('Administrator removed')); await loadAdmins(); render(); } catch (e) { toast(e.message, true); } };
  H.saveSmtp = async (b) => { const f = b.closest('form'); const o = vals(f); if (b.dataset.test) o.test = true; try { const r = await http('POST', '/api/admin/settings', o); toast(T(r.msg || 'Saved', r.p), r.ok === false); } catch (e) { toast(e.message, true); } };
  async function loadAdmins() { try { S.me = await http('GET', '/api/admin/me'); S.admins = S.me.owner ? await http('GET', '/api/admin/admins') : null; } catch (e) { /* shown elsewhere */ } }
  H.changePw = async (f) => { const o = vals(f); if (o.password !== o.password2) { toast(T('The new passwords do not match.'), true); return; } try { await http('POST', '/api/admin/password', { old: o.old, password: o.password }); toast(T('Password changed')); f.reset(); } catch (e) { toast(e.message, true); } };
  let loadGames = async function () { try { S.games = await http('GET', '/api/admin/games'); await loadAdmins(); go('games'); } catch (e) { toast(e.message, true); } }

  // ============================================================ ADMIN: games + setup wizard
  const ENDOWS = { balanced: 'Balanced', agriculture: 'Agriculture-rich', minerals: 'Mineral-rich', tourism: 'Tourism destination', industry: 'Industrial base' };
  const DEFAULT_NAMES = ['Kilima', 'Pwani', 'Ziwani', 'Milima', 'Bonde'];
  function randKey() { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function gamesHtml() {
    const W = S.wiz || (S.wiz = { n: 2, keys: [randKey(), randKey(), randKey(), randKey(), randKey()] });
    const ME = S.me || {}; let h = topBar(T('Uchumika Simulation administrator'), (ME.name ? ME.name + ' · ' : '') + T(ME.owner ? 'Main administrator' : 'Administrator')) + '<div class="wrap">';
    h += card(tx('Your simulations'), S.games.length ? '<ul class="list">' + S.games.map((g) => '<li><div class="grow"><div class="t">' + esc(g.title) + (g.pending ? ' <span class="pill warn">' + tx('{n} waiting', { n: g.pending }) + '</span>' : '') + '</div><div class="small muted">' + (ME.owner && !g.mine ? tx('by {e}', { e: g.owner || '' }) + ' · ' : '') + tx('Simulation name') + ': <b>' + esc(g.name) + '</b> · ' + g.countries.map((c) => esc(c.name) + ' [' + esc(c.key) + ']').join(', ') + ' · ' + g.joined + ' ' + tx('joined') + ' · ' + tx(g.phase) + '</div></div>' + '<div class="row" style="gap:6px">' + btn('Open', { do: 'openGame', id: g.id }, 'sm') + btn('Delete', { do: 'deleteGame', id: g.id, owner: g.ownerUid || '' }, 'sm bad') + '</div></li>').join('') + '</ul>' : '<div class="small muted">' + tx('No simulations yet.') + '</div>');
    const n = W.n;
    let cty = ''; for (let i = 0; i < n; i++) cty += '<div class="card sub"><div class="grid2"><div>' + inp('cname' + i, 'Country {n} name'.replace('{n}', i + 1), DEFAULT_NAMES[i], 'text', 'w-cn' + i) + '</div><div>' + inp('ccur' + i, 'Currency', 'TZS' + 'ABCDE'[i], 'text', 'w-cc' + i, ' maxlength="6"') + '</div><div>' + inp('ckey' + i, 'Country password', W.keys[i], 'text', 'w-ck' + i, ' maxlength="20"') + '</div><div>' + inp('cmax' + i, 'Real players (maximum, 0 to 1000)', 30, 'number', 'w-cm' + i, ' min="0" max="1000"') + '</div><div>' + inp('cai' + i, 'AI citizens (0 to 1000)', 0, 'number', 'w-ca' + i, ' min="0" max="1000"') + '</div><div><label>' + tx('Strength') + '</label><select name="cend' + i + '" data-k="w-ce' + i + '">' + Object.keys(ENDOWS).map((k) => opt(k, T(ENDOWS[k]), 'balanced')).join('') + '</select></div></div></div>';
    h += card(tx('Create a new simulation'), '<form data-do="createGame">' + inp('title', 'Simulation title', 'Uchumika Economy Simulation', 'text', 'w-title') + inp('name', 'Simulation name (players see it when they sign in)', 'UCHUMIKA2026', 'text', 'w-name') +
      '<h3>' + tx('Countries') + '</h3><label>' + tx('Number of countries') + '</label><select name="nCountries" data-onchange="wizN" data-k="w-n">' + opt(1, T('Closed economy (one country)'), n) + [2, 3, 4, 5].map((x) => opt(x, T('Open economy: {n} trading countries', { n: x }), n)).join('') + '</select>' + cty +
      '<div class="small muted">' + tx('Real players are students who join with their phones. AI citizens are computer players that keep markets busy when a country has few students. With 0 real players a country is run by AI citizens only.') + '</div>' +
      '<h3>' + tx('Time') + '</h3><div class="grid2"><div>' + inp('secPerDay', 'One simulation day lasts (seconds, 1 to 60)', 2.5, 'number', 'w-spd', ' min="1" max="60" step="0.5"') + '</div><div><label>' + tx('Total simulation time') + '</label><select name="timeMode" data-onchange="wizT" data-k="w-tm">' + opt('limited', T('Limited'), W.tm || 'limited') + opt('unlimited', T('Unlimited (until I end it)'), W.tm || 'limited') + '</select></div>' + ((W.tm || 'limited') === 'limited' ? '<div>' + inp('durationMin', 'Total time (minutes)', 300, 'number', 'w-dur', ' min="10"') + '</div>' : '') + '<div>' + inp('setupMinutes', 'First-decision window (minutes)', 5, 'number', 'w-setup') + '</div></div><div class="small muted">' + tx('With 2.5 seconds per day, one simulation year takes 15 minutes and 5 hours ≈ 20 simulation years. With 1 second per day, a year takes 6 minutes; with 60 seconds per day, a year takes 6 hours.') + '</div>' +
      '<h3>' + tx('Players and rules') + '</h3>' + inp('startCash', 'Starting money per player', 5000000, 'number', 'w-cash') +
      '<label>' + tx('Education of players at the start') + '</label><select name="startEdu" data-k="w-edu">' + opt('none', T('No certificate: they must pass the primary (PSLE) and secondary (CSEE) examinations before university'), 'none') + opt('psle', T('Primary school certificate: they must pass the secondary examination (CSEE) before university'), '') + opt('csee', T('Secondary school certificate: they can apply for a Diploma at once'), '') + '</select>' + '<label>' + tx('When a player dies') + '</label><select name="deathMode" data-k="w-death">' + opt('heir', T('They continue as their heir (inherit wealth, lose education)'), 'heir') + opt('revive', T('They are revived with low health'), '') + '</select>' +
      '<label class="chk"><input type="checkbox" name="temptations" checked data-k="w-tem"> ' + tx('Random temptations (bribes, fraud opportunities)') + '</label><label class="chk"><input type="checkbox" name="autopilot" data-k="w-auto"> ' + tx('Autopilot: random shocks without me') + '</label><label class="chk"><input type="checkbox" name="citizenSupply" checked data-k="w-cs"> ' + tx('Citizens must supply services after the first week') + '</label>' + govBoxes([], 'w-') + '<label class="chk"><input type="checkbox" name="autoNames" data-k="w-an"> ' + tx('Use owners\' names when my company-name list runs out (no notice to me)') + '</label><label class="chk"><input type="checkbox" name="aiAuto" data-k="w-aia"> ' + tx('Approve requests for AI workers automatically (they still wait 3 days for a player)') + '</label><div class="grid2"><div><label>' + tx('Viewers') + '</label><select name="viewers" data-k="w-vw">' + opt('off', T('No viewers (players only)'), 'off') + opt('approve', T('Viewers welcome, after my approval'), 'off') + opt('open', T('Viewers welcome, no approval'), 'off') + '</select></div><div>' + inp('aiUntil', 'AI citizens leave on day (0 = never)', 7, 'number', 'w-au') + '</div></div><label class="chk"><input type="checkbox" name="allowReset" data-k="w-reset"> ' + tx('Players may start afresh') + '</label>' +
      '<label class="chk"><input type="checkbox" name="approve" checked data-k="w-ap"> ' + tx('I approve each player before they join (they give a mobile number)') + '</label><label class="chk"><input type="checkbox" name="whitelist" data-k="w-wl"> ' + tx('Only allow emails on my class list') + '</label><textarea name="invited" placeholder="amina@students.ifm.ac.tz" data-k="w-em"></textarea>' +
      '<details data-d="w-names"><summary>' + tx('Names of institutions and future companies (optional)') + '</summary>' + namesFields(n, null, (i) => S.wizNames ? S.wizNames[i] : null) + '</details>' +
      '<div class="small muted" style="margin-top:6px">' + tx('Players sign in by choosing a country and typing its password. You take part only as the administrator.') + '</div><button class="btn gold block">' + tx('Create simulation') + '</button></form>');
    if (ME.owner && S.admins) {
      h += card(tx('Administrators'), '<ul class="list">' + S.admins.map((a) => '<li><div class="grow"><div class="t">' + esc(a.name) + (a.owner ? ' <span class="pill good">' + tx('main') + '</span>' : '') + '</div><div class="small muted">' + esc(a.email) + ' · ' + tx('{n} simulations', { n: a.games }) + '</div></div>' + (a.owner ? '' : btn('Remove', { do: 'removeAdmin', email: a.email }, 'sm bad')) + '</li>').join('') + '</ul>' +
        '<form data-do="addAdmin"><h3>' + tx('Add an administrator') + '</h3><div class="grid2"><div>' + inp('name', 'Name', '', 'text', 'aa-n') + '</div><div>' + inp('email', 'Email', '', 'email', 'aa-e') + '</div></div>' + (MODE === 'cloud' ? '' : inp('password', 'Starting password (8+ characters)', '', 'text', 'aa-p', ' autocomplete="off"')) + '<button class="btn alt block">' + tx('Add administrator') + '</button><div class="small muted" style="margin-top:6px">' + tx(MODE === 'cloud' ? 'After you add someone, they open the app, tap Administrator, then "Create an administrator account" with that email. They create and run their own simulations only. You see every simulation and can remove them at any time.' : 'Other administrators create and watch their own simulations only. They can reset their password by email. You see every simulation and can remove them at any time.') + '</div></form>');
      const sm = ME.smtp || {};
      if (MODE !== 'cloud') h += card(tx('Email sending (for password codes)'), ME.smtpEnv ? '<div class="small">' + tx('Set on the server with SMTP_HOST and related settings.') + '</div>' : '<form><div class="grid2"><div>' + inp('host', 'Mail server', sm.host || 'smtp.gmail.com', 'text', 'sm-h') + '</div><div>' + inp('port', 'Port', sm.port || 465, 'number', 'sm-p') + '</div><div>' + inp('user', 'Email account', sm.user || '', 'email', 'sm-u') + '</div><div>' + inp('pass', 'App password', sm.pass || '', 'password', 'sm-pw', ' autocomplete="off"') + '</div></div><div class="row" style="margin-top:8px">' + btn('Save', { do: 'saveSmtp' }) + btn('Save and send a test', { do: 'saveSmtp', test: '1' }, 'alt') + '</div><div class="small muted" style="margin-top:6px">' + tx('For Gmail: turn on 2-step verification, create an App Password at myaccount.google.com/apppasswords and paste it here. Without email sending, reset codes appear in the server window.') + '</div></form>');
    }
    if (MODE === 'cloud') h += card(tx('Delete my account'), '<form data-do="cDelete"><div class="small muted">' + tx('This deletes your administrator sign-in. Your simulations stay with the main administrator. Type your password to confirm.') + '</div><label>' + tx('Password') + '</label><input name="password" type="password" autocomplete="current-password"><button class="btn bad block">' + tx('Delete my account') + '</button></form>');
    h += card(tx('Change my password'), '<form data-do="changePw"><label>' + tx('Current password') + '</label><input name="old" type="password" autocomplete="current-password"><label>' + tx('New password (8+ characters)') + '</label><input name="password" type="password" autocomplete="new-password"><label>' + tx('Repeat new password') + '</label><input name="password2" type="password" autocomplete="new-password"><button class="btn alt block">' + tx('Change password') + '</button></form>');
    return h + btn('Sign out', { do: 'logout' }, 'alt sm') + '</div>';
  }
  H.wizN = (el) => { S.wiz.n = +el.value; render(); };
  H.wizT = (el) => { S.wiz.tm = el.value; render(); };
  // services the government runs (at a higher price) when no citizen has opened one
  function govBoxes(sel, k) {
    sel = sel || []; return '<label>' + tx('When nobody opens these businesses, the government provides them at a higher price') + '</label><div class="chkgrid">' + Object.keys(K.SERVICES).map((x) => '<label class="chk"><input type="checkbox" name="govProvide" value="' + x + '"' + (sel.includes(x) ? ' checked' : '') + ' data-k="' + k + 'gp-' + x + '"> ' + tx(K.SERVICES[x]) + '</label>').join('') + '</div><div class="small muted">' + tx('Unticked services simply run short until a citizen opens one. Higher state prices push players to invest.') + '</div>';
  }
  // institution names per country + company names per industry (used in the setup form and in the console Names tab)
  function namesFields(n, names, cname) {
    names = names || { inst: {}, firms: {} }; const cf = names.cfirms || {};
    let h = '<div class="small muted">' + tx('Each country has its own names. Leave a box empty to keep the standard name. For companies, write as many names as you like, one per line: players who open that kind of business pick one. When a list is used up, the business gets its owner\'s name (for example "Bakari Farms") and you are told, so you can rename it.') + '</div>';
    for (let i = 0; i < n; i++) {
      const cid = 'ABCDE'[i]; const cur = (names.inst || {})[cid] || {}; const fl = cf[cid] || {};
      const cnt = Object.keys(fl).reduce((t, k) => t + fl[k].length, 0) || Object.keys(names.firms || {}).reduce((t, k) => t + names.firms[k].length, 0);
      h += '<details class="card sub" data-d="nm-' + cid + '"><summary>' + ((cn) => (cn ? tx('Names in {c}', { c: cn }) : tx('Names in country {n}', { n: i + 1 })))(cname ? cname(i) : null) + (cnt ? ' <span class="pill">' + tx('{n} company names', { n: cnt }) + '</span>' : '') + '</summary>' +
        '<details data-d="nmi-' + cid + '"><summary>' + tx('Institutions') + '</summary><div class="grid2">' + Object.keys(K.INST).map((t) => '<div>' + inp('in_' + cid + '_' + t, K.INST[t].name, cur[t] || '', 'text', 'nm-' + cid + t, ' placeholder="' + esc(T(K.INST[t].name)) + '" maxlength="60"') + '</div>').join('') + '</div></details>' +
        '<details data-d="nmf-' + cid + '"><summary>' + tx('Companies and businesses (one name per line)') + '</summary><div class="grid2">' + Object.keys(K.IND).map((k) => { const l = fl[k] || (names.firms || {})[k] || []; return '<div><label>' + tx(K.IND[k].name) + (l.length ? ' <span class="muted">(' + l.length + ')</span>' : '') + '</label><textarea name="fn_' + cid + '_' + k + '" data-k="fn-' + cid + k + '" style="min-height:44px" placeholder="' + esc(T('e.g. {x}', { x: 'Kilima ' + T(K.IND[k].sfx || K.IND[k].name) })) + '">' + esc(l.join('\n')) + '</textarea></div>'; }).join('') + '</div></details></details>';
    }
    return h;
  }
  function namesFrom(o, cids) { const names = { inst: {}, firms: {}, cfirms: {} }; Object.keys(K.IND).forEach((k) => { names.firms[k] = []; }); Object.keys(o).forEach((k) => { let m = k.match(/^in_([A-E])_(\w+)$/); if (m && cids.includes(m[1])) { (names.inst[m[1]] = names.inst[m[1]] || {})[m[2]] = o[k]; } m = k.match(/^fn_([A-E])_(\w+)$/); if (m && cids.includes(m[1])) (names.cfirms[m[1]] = names.cfirms[m[1]] || {})[m[2]] = String(o[k] || '').split('\n').map((x) => x.trim()).filter(Boolean); }); return names; }
  H.createGame = async (f) => {
    const o = vals(f); const n = +o.nCountries;
    const cids = ['A', 'B', 'C', 'D', 'E'].slice(0, n);
    const body = { title: o.title, name: o.name, nCountries: n, countries: Array.from({ length: n }, (_, i) => ({ name: o['cname' + i], currency: o['ccur' + i], key: o['ckey' + i], endow: o['cend' + i], maxPlayers: Math.max(0, Math.min(1000, +o['cmax' + i] || 0)), ai: Math.max(0, Math.min(1000, +o['cai' + i] || 0)) })), cfg: { maxPerCountry: 30, aiPerCountry: 0, durationMin: o.timeMode === 'unlimited' ? 0 : +o.durationMin, secPerDay: +o.secPerDay, setupMinutes: +o.setupMinutes, startCash: +o.startCash, deathMode: o.deathMode, startEdu: o.startEdu, temptations: o.temptations, autopilot: o.autopilot, whitelist: o.whitelist, approve: o.approve, citizenSupply: o.citizenSupply, allowReset: o.allowReset, viewers: o.viewers, aiUntil: +o.aiUntil || 0, govProvide: o.govProvide || [], autoNames: !!o.autoNames, aiAuto: !!o.aiAuto }, invited: o.invited, names: namesFrom(o, cids) };
    try { const g = await http('POST', '/api/admin/games', body); toast(T('Simulation created')); S.wiz = null; openGame(g.id); } catch (e) { toast(e.message, true); }
  };
  H.openGame = (b) => openGame(b.dataset.id);
  H.logout = () => { store.del('ecosim_admin'); wsWant = null; if (ws) ws.close(); go('adminLogin'); };
  H.leaveGame = () => { if (!ask(T('Sign out of this simulation on this phone? Your progress is kept. To return, choose Player, pick this simulation and sign in with the same email and PIN.'))) return; store.del('ecosim_player'); wsWant = null; if (ws) ws.close(); S.view = null; go('landing'); };
  let openGame = function (id) { S.gameId = id; S.admin = null; S.atab = 'overview'; go('boot'); connect(store.get('ecosim_admin'), id); }

  // ============================================================ ADMIN CONSOLE
  function consoleHtml() {
    const a = S.admin; if (!a) return '<div class="boot">' + tx('Loading simulation…') + '</div>';
    const ph = a.clock.phase; const cs = a.cids.map((c) => a.countries[c]);
    if (S.aCountry !== 'all' && !a.cids.includes(S.aCountry)) S.aCountry = a.cids[0];
    let h = topBar(a.title, (MODE === 'demo' ? T('Demo') : T('Simulation name') + ': ' + a.name) + ' · ' + cs.map((c) => c.name).join(' · '), a.clock) + '<div class="wrap">';
    if (MODE === 'online' || MODE === 'cloud') h += '<div style="margin:0 0 8px"><button class="btn sm alt" data-do="backGames">← ' + tx('My simulations') + '</button></div>';
    if (MODE === 'demo') h += '<div class="card small warnbox">' + tx('Demo with AI citizens and a fast clock.') + ' <a href="#" data-do="demoRestart">' + tx('Restart the demo') + '</a> · <a href="#" data-do="exitDemo">' + tx('Exit the demo') + '</a></div>';
    h += '<div class="card"><div class="row" style="flex-wrap:wrap">' + (ph === 'lobby' ? btn('▶ Start simulation', { do: 'cmd', op: 'start' }, 'gold') : '') + (ph === 'running' ? btn('Pause', { do: 'cmd', op: 'pause' }, 'alt') : '') + (ph === 'paused' ? btn('Resume', { do: 'cmd', op: 'resume' }, 'gold') : '') + (ph !== 'ended' && ph !== 'lobby' ? btn('End simulation', { do: 'cmd', op: 'end', confirm: 'End the simulation now and produce the final report?' }, 'bad') : '') + ((MODE === 'online' || MODE === 'cloud') ? btn('All simulations', { do: 'backGames' }, 'alt') : '') + '</div>' +
      (MODE === 'cloud' ? '<div class="small muted" style="margin-top:8px">' + tx('Players install the Uchumika Simulation app, tap Player, choose simulation {g} and their country, and type its password: {k}. Keep this app open on this device while the simulation runs.', { g: a.name, k: cs.map((c) => c.name + ' = ' + c.key).join(', ') }) + '</div>' : '') +
      (MODE === 'online' ? '<div class="small muted" style="margin-top:8px">' + tx('Players open {u}, tap Player, choose their country and type its password: {k}.', { u: phoneAddress(), k: cs.map((c) => c.name + ' = ' + c.key).join(', ') }) + ' <a href="#" data-do="mailInvite">' + tx('Email the invitation') + '</a></div>' : '') + '</div>';
    if ((a.requests || []).length) h += card(tx('Requests to join ({n})', { n: a.requests.length }), '<ul class="list">' + a.requests.map((r) => '<li><div class="grow"><div class="t">' + (r.returning ? '<span class="pill good">' + tx('Returning player') + '</span> ' : '') + esc(r.name) + ' → <b>' + esc(r.countryName) + '</b></div><div class="small muted">' + esc(r.email) + ' · <a href="tel:' + esc(r.phone) + '">' + esc(r.phone) + '</a> · ' + (r.lang === 'sw' ? 'Kiswahili' : 'English') + '</div></div><a class="btn sm alt" href="tel:' + esc(r.phone) + '">' + tx('Call') + '</a>' + btn('Accept', { do: 'joinReq', id: r.id, accept: '1' }, 'sm good') + btn('Reject', { do: 'joinReq', id: r.id, accept: '', confirm: 'Reject this request?' }, 'sm bad') + '</li>').join('') + '</ul>', 'call');
    h += aiReqsHtml(a) + viewersHtml(a);
    if (ph === 'ended' || ph === 'running' || ph === 'paused') h += timeCard(a);
    const tabs = ph === 'lobby' ? ['lobby', 'names', 'controls'] : ['overview', 'countries', 'players', 'companies', 'trade', 'shocks', 'controls', 'names', 'courts', 'chat', 'activity', 'report'];
    if (!tabs.includes(S.atab)) S.atab = tabs[0];
    h += '<div class="tabs">' + tabs.map((t) => '<button data-do="atab" data-tab="' + t + '" class="' + (S.atab === t ? 'on' : '') + '">' + tx(t[0].toUpperCase() + t.slice(1)) + '</button>').join('') + '</div>';
    h += ({ lobby: aLobby, names: aNames, overview: aOverview, countries: aCountries, players: aPlayers, companies: aCompanies, trade: aTrade, shocks: aShocks, controls: aControls, courts: aCourts, chat: aChat, activity: aActivity, report: aReport })[S.atab](a);
    return h + '</div>';
  }
  // The address players type on their phones. "localhost" only works on the computer itself, so show the computer's network address instead.
  function phoneAddress() {
    const me = S.me || {}; if (!/^(localhost|127\.|\[::1\])/.test(location.hostname)) return location.origin;
    if (me.publicUrl) return me.publicUrl;
    const a = (me.addresses || []).filter((x) => !/\/\/169\.254\./.test(x)); return a.length ? a.join(' ' + T('or') + ' ') : T('(connect this computer to Wi-Fi first)');
  }
  const cSelect = (a, all) => (a.cids.length > 1 ? '<div class="small k" style="margin-bottom:6px">' + tx('Choose an economy') + '</div><div class="row" style="flex-wrap:wrap;gap:6px">' + (all ? '<button class="btn sm ' + (S.aCountry === 'all' ? '' : 'alt') + '" data-do="pickACountry" data-c="all">' + tx('All countries') + '</button>' : '') + a.cids.map((c) => '<button class="btn sm ' + ((S.aCountry === c || (!all && S.aCountry === 'all' && c === a.cids[0])) ? '' : 'alt') + '" style="' + ((S.aCountry === c || (!all && S.aCountry === 'all' && c === a.cids[0])) ? 'background:' + cColor(c) + ';color:#fff' : 'border-left:4px solid ' + cColor(c)) + '" data-do="pickACountry" data-c="' + c + '">' + esc(a.countries[c].name) + '</button>').join('') + '</div>' : '<b>' + esc(a.countries[a.cids[0]].name) + '</b>');
  H.joinReq = async (b) => { if (b.dataset.confirm && !ask(T(b.dataset.confirm))) return; try { const r = await http('POST', '/api/admin/games/' + S.gameId + '/requests/' + b.dataset.id, { accept: !!b.dataset.accept }); toast(T(r.msg)); } catch (e) { toast(e.message, true); } };
  H.cmd = (b) => { if (b.dataset.confirm && !ask(T(b.dataset.confirm))) return; const o = vals(b); adminCmd(o); };
  function aLobby(a) {
    const byC = {}; a.cids.forEach((c) => (byC[c] = [])); a.players.filter((p) => !p.isBot).forEach((p) => byC[p.country].push(p));
    return '<div class="cols2">' + a.cids.map((c) => card('<span style="color:' + cColor(c) + '">' + esc(a.countries[c].name) + '</span> · ' + tx('password') + ' <code>' + esc(a.countries[c].key) + '</code>', '<div class="small muted">' + tx('{j} of {m} real players joined', { j: byC[c].length, m: a.countries[c].maxPlayers != null ? a.countries[c].maxPlayers : a.cfg.maxPerCountry }) + ((a.countries[c].ai != null ? a.countries[c].ai : a.cfg.aiPerCountry) ? ' · +' + (a.countries[c].ai != null ? a.countries[c].ai : a.cfg.aiPerCountry) + ' ' + tx('AI citizens') : '') + '</div><ul class="list">' + byC[c].map((p) => '<li><div class="grow"><div class="t">' + esc(p.name) + (p.isAdmin ? ' (' + tx('you') + ')' : '') + '</div><div class="small muted">' + esc(p.email) + ' · ' + esc(p.phone) + ' · ' + (p.lang === 'sw' ? 'Kiswahili' : 'English') + '</div></div></li>').join('') + '</ul>')).join('') + '</div>' + (a.cfg.whitelist ? card(tx('Class list'), '<div class="small">' + a.invited.map((i) => esc(i.email)).join(', ') + '</div>') : '');
  }
  function nameNotesCard(a) {
    const L = a.adminNotes || []; if (!L.length) return '';
    return card('🏷 ' + tx('Company names ran out ({n})', { n: L.length }), '<div class="small muted">' + tx('These businesses got their owner\'s name because your list for that industry and country was used up. Give each a name, or keep it. You can also add more names in the Names tab.') + '</div>' + L.map((x) => '<form data-op="renameOrg" class="gaprow"><input type="hidden" name="orgId" value="' + esc(x.orgId) + '"><div class="grow small"><b>' + esc(x.name) + '</b> · ' + tx((K.IND[x.ind] || {}).name || '') + ' · ' + esc((a.countries[x.c] || {}).name || x.c) + '<input name="name" placeholder="' + esc(T('New name')) + '" data-k="rn-' + esc(x.id) + '" maxlength="50"></div><div class="col">' + btn('Rename', { do: 'cmd' }, 'sm') + btn('Keep', { do: 'cmd', op: 'noteDone', id: x.id }, 'sm alt') + '</div></form>').join('') + '<div class="small muted">' + tx('To stop these notices, tick "Use owners\' names when my company-name list runs out" in the settings.') + '</div>', 'call');
  }
  function aOverview(a) {
    const cs = a.cids.map((c) => a.countries[c]); const keys = [['real', 'Real GDP'], ['infl', 'Inflation %'], ['unemp', 'Unemployment %'], ['fx', 'Exchange rate'], ['rate', 'Policy rate %'], ['debtGdp', 'Debt % of GDP'], ['health', 'Average health'], ['wellbeing', 'Wellbeing'], ['human', 'Education level'], ['gini', 'Inequality (Gini)'], ['firms', 'Private companies'], ['crimes', 'Crimes'], ['deaths', 'Deaths'], ['pop', 'Population']];
    const L = (c) => c.hist[c.hist.length - 1] || {};
    let h = nameNotesCard(a) + card(tx('Ranking'), '<div class="scroll"><table><tr><th>#</th><th>' + tx('Country') + '</th><th class="n">' + tx('Score') + '</th><th class="n">' + tx('Growth') + '</th><th class="n">' + tx('Inflation') + '</th><th class="n">' + tx('Unemp.') + '</th><th class="n">' + tx('Rate') + '</th><th class="n">' + tx('FX') + '</th><th class="n">' + tx('Debt %') + '</th><th class="n">' + tx('Health') + '</th><th class="n">' + tx('Educ.') + '</th><th class="n">' + tx('Deaths') + '</th><th class="n">' + tx('Pop.') + '</th></tr>' + cs.slice().sort((x, y) => y.score.total - x.score.total).map((c, i) => '<tr><td>' + (i + 1) + '</td><td style="color:' + cColor(c.id) + ';font-weight:700">' + esc(c.name) + '</td><td class="n"><b>' + fmt(c.score.total, 1) + '</b></td><td class="n">' + pct(c.score.growth) + '</td><td class="n">' + pct(L(c).infl) + '</td><td class="n">' + pct(L(c).unemp) + '</td><td class="n">' + pct(L(c).rate, 2) + '</td><td class="n">' + fmt(L(c).fx) + '</td><td class="n">' + pct(L(c).debtGdp) + '</td><td class="n">' + fmt(L(c).health) + '</td><td class="n">' + fmt(L(c).human, 2) + '</td><td class="n">' + fmt(L(c).deaths) + '</td><td class="n">' + fmt(L(c).pop) + '</td></tr>').join('') + '</table></div>');
    h += '<div class="card"><div class="row"><label style="margin:0">' + tx('Chart') + '</label><select data-onchange="chartKey" data-k="ck">' + keys.map((k) => opt(k[0], T(k[1]), S.chartKey)).join('') + '</select></div>' + chart(cs.map((c) => ({ name: c.name, color: cColor(c.id), pts: thin(c.hist, 200).map((x) => [x.d, x[S.chartKey]]) })), { zero: S.chartKey === 'infl' }) + '</div>';
    h += '<div class="cols2">' + multiChart(cs, 'real', 'Real GDP (per year)') + multiChart(cs, 'infl', 'Inflation % per year', { zero: true, fmt: (x, d) => fmt(x, d) + '%' }) + '</div><div class="cols2">' + multiChart(cs, 'unemp', 'Unemployment %', { fmt: (x, d) => fmt(x, d) + '%' }) + multiChart(cs, 'health', 'Average health') + '</div>';
    h += card(tx('Latest news'), notesHtml(cs.flatMap((c) => c.news.slice(0, 8).map((n) => Object.assign({}, n, { t: c.name + ': ' + T(n.t, n.p), p: null })) ).sort((x, y) => y.d - x.d).slice(0, 16)));
    return h;
  }
  function aCountries(a) {
    const C = (a.countries[S.aCountry] || a.countries[a.cids[0]]); const L = C.hist[C.hist.length - 1] || {}; const rep = a.report && a.report.countries[S.aCountry === 'all' ? a.cids[0] : S.aCountry];
    let h = '<div class="card">' + cSelect(a) + '</div>';
    h += card(esc(C.name) + ' · ' + esc(C.currency) + ' · ' + tx(ENDOWS[C.endow] || ''), '<div class="grid3">' + stat('Real GDP', short(L.real)) + stat('Inflation', pct(L.infl)) + stat('Unemployment', pct(L.unemp)) + stat('Policy rate', pct(C.bot.rate, 2)) + stat('Per world $', fmt(C.fx)) + stat('Debt % GDP', pct(L.debtGdp)) + stat('Avg health', fmt(L.health)) + stat('Deaths', fmt(C.deaths)) + stat('Crimes / convictions', fmt(C.crimes) + ' / ' + fmt(C.convictions)) + '</div>' + (C.shocks.length ? '<div style="margin-top:8px">' + C.shocks.map((x) => '<span class="pill ' + (x.sign > 0 ? 'good' : 'bad') + '">' + tx(x.name) + ' (' + x.days + 'd)</span>').join(' ') + '</div>' : ''));
    h += '<div class="cols2">' + card(tx('Government revenue (last month)'), '<table>' + Object.entries(C.gov.revM).sort((x, y) => y[1] - x[1]).map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n">' + short(x) + '</td></tr>').join('') + '</table>') + card(tx('Government spending (last month)'), '<table>' + Object.entries(C.gov.expM).sort((x, y) => y[1] - x[1]).map(([k, x]) => '<tr><td>' + tx(k) + '</td><td class="n">' + short(x) + '</td></tr>').join('') + '</table>') + '</div>';
    if (rep) h += card(tx('Institutions and who runs them'), rep.institutions.map((I) => { const p = Math.round(I.comp * 100); return '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><b>' + tx(I.name) + '</b><span>' + (I.caretaker ? '<span class="pill">' + tx('system caretaker') + '</span>' : p + '/100') + '</span></div>' + bar(p) + '<div class="small muted">' + (I.staff.length ? I.staff.map((m) => esc(m.name) + ' (' + tx(m.title) + ', ' + tx(m.qual) + ', ' + tx('fit') + ' ' + Math.round(m.fit * 100) + ')').join('; ') : tx('No staff yet; the system runs it at a basic level.')) + '</div></div>'; }).join(''));
    h += card(tx('Policy settings'), '<form data-country="' + C.id + '" class="grid3">' + [['rate', 'Policy rate %', C.bot.rate], ['rr', 'Reserve req. %', C.bot.rr], ['target', 'Inflation target %', C.bot.target], ['vat', 'VAT %', C.fiscal.vat], ['corp', 'Corporate tax %', C.fiscal.corp], ['tariff', 'Tariff %', C.fiscal.tariff], ['minWage', 'Minimum wage', C.labour.minWage], ['payMult', 'Public pay ×', C.fiscal.payMult], ['hospitalFee', 'Hospital fee/day', C.health.fee]].map(([k, l, v]) => '<div><label>' + tx(l) + '</label><div class="row"><input name="v_' + k + '" value="' + v + '" data-k="as-' + k + S.aCountry + '">' + '<button class="btn sm" data-do="setVar" data-path="' + k + '">✓</button></div></div>').join('') + '</form><div class="small muted">' + tx('Overrides apply immediately. If students run these institutions, they can change them again.') + '</div>');
    h += card(tx('Government money'), '<form data-country="' + C.id + '" data-op="money" class="row"><input name="amount" type="text" inputmode="decimal" placeholder="+ / −" data-k="gm">' + btn('Add to / take from government', { do: 'cmd' }, 'alt') + '</form>');
    return h;
  }
  H.setVar = (b) => { const f = b.closest('form'); const k = b.dataset.path; adminCmd({ op: 'set', country: f.dataset.country, path: k, value: f.querySelector('[name="v_' + k + '"]').value }); };
  function aPlayers(a) {
    return card(tx('Players'), '<input placeholder="' + esc(T('Search name, email, role')) + '" value="' + esc(S.pq) + '" data-k="pq"><div class="scroll" id="ptable">' + playersTable(a) + '</div>');
  }
  function playersTable(a) {
    const q = S.pq.toLowerCase(); const list = a.players.filter((p) => !q || (p.name + ' ' + p.email + ' ' + p.role).toLowerCase().includes(q)).sort((x, y) => y.wealth - x.wealth).slice(0, 300);
    return '<table style="margin-top:8px"><tr><th>' + tx('Name') + '</th><th>' + tx('Country') + '</th><th>' + tx('Role') + '</th><th class="n">' + tx('Wealth') + '</th><th class="n">' + tx('Health') + '</th><th>' + tx('Actions') + '</th></tr>' + list.map((p) => '<tr><td>' + esc(p.name) + '<div class="small muted">' + esc(p.isBot ? 'AI' : p.email + ' · ' + p.phone) + '</div></td><td style="color:' + cColor(p.country) + '">' + esc(a.countries[p.country].name) + '</td><td class="small">' + tx(p.role) + '<div class="muted">' + tx(p.qual) + (p.record ? ' · ' + tx('record') : '') + '</div></td><td class="n">' + short(p.wealth) + '</td><td class="n">' + p.health + '</td><td><div class="row" style="flex-wrap:wrap;gap:4px">' + ((MODE === 'online' || MODE === 'cloud') && !p.isBot ? btn('View phone', { do: 'viewAs', pid: p.id }, 'sm alt') : '') + btn('Tempt', { do: 'cmd', op: 'tempt', pid: p.id }, 'sm alt') + (p.jail ? btn('Release', { do: 'cmd', op: 'release', pid: p.id }, 'sm good') : btn('Jail', { do: 'cmd', op: 'jail', pid: p.id, days: 90, confirm: 'Send this player to prison for 90 days?' }, 'sm bad')) + btn('+1M', { do: 'cmd', op: 'money', pid: p.id, amount: 1000000 }, 'sm alt') + btn('Remove', { do: 'cmd', op: 'kick', pid: p.id, confirm: 'Remove this player from the simulation?' }, 'sm alt') + '</div></td></tr>').join('') + '</table>';
  }
  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.k === 'pq' && S.admin) { S.pq = e.target.value; const t = document.getElementById('ptable'); if (t) t.innerHTML = playersTable(S.admin); } });
  H.viewAs = async (b) => { try { const v = await http('GET', '/api/admin/games/' + S.gameId + '/view/' + b.dataset.pid); S.view = v; S.readOnly = true; S.tab = 'home'; go('player'); } catch (e) { toast(e.message, true); } };
  H.backConsole = () => { S.readOnly = false; S.adminPlaying = false; if (MODE === 'online') { if (S.playWs) { try { S.playWs.close(); } catch (e) { /* closed */ } } connect(store.get('ecosim_admin'), S.gameId); } go('console'); };
  function aCompanies(a) {
    const all = a.orgs.filter((o) => !o.system && (S.aCountry === 'all' || o.country === S.aCountry)).sort((x, y) => y.lastRevM - x.lastRevM); const list = all.filter((o) => o.open), shut = all.filter((o) => !o.open);
    let h = '<div class="card">' + cSelect(a, true) + '</div>';
    h += card(tx('Companies ({n})', { n: list.length }), list.length ? list.map((o) => { const flags = (o.declared < 1 || o.evaded > 0 ? '<span class="pill bad">' + tx('under-declaring') + '</span> ' : '') + (o.fake ? '<span class="pill bad">' + tx('counterfeit') + '</span> ' : '') + (o.smuggle ? '<span class="pill bad">' + tx('smuggling') + '</span> ' : '');
      return '<details class="co" data-d="co-' + esc(o.id) + '"><summary><b>' + esc(o.name) + '</b>' + (o.open ? '' : ' <span class="pill bad">' + tx('closed') + '</span>') + ' <span class="small muted">' + esc(a.countries[o.country].name) + ' · ' + tx(o.indName) + ' · ' + tx('sales') + ' ' + short(o.lastRevM) + '/' + tx('month') + '</span> ' + flags + '</summary>' +
        '<div class="small muted">' + tx(K.LEGAL_FORMS[o.legal] || '') + ' · ' + tx('owners') + ': ' + esc(o.owners.join(', ') || '–') + '</div>' + statementsHtml(o, true) +
        (o.open ? '<div class="row" style="flex-wrap:wrap;margin-top:8px">' + btn('Special audit', { do: 'cmd', op: 'audit', 'org-id': o.id }, 'sm') + '<form data-op="sue" data-org-id="' + esc(o.id) + '" class="row"><select name="crime" data-k="sue-' + esc(o.id) + '">' + ['Tax evasion', 'Selling counterfeit or substandard goods', 'Smuggling and customs fraud', 'Fraud', 'Breach of contract'].map((c) => opt(c, T(c), '')).join('') + '</select>' + btn('Take to court', { do: 'cmd' }, 'sm bad') + '</form>' + btn('Close', { do: 'cmd', op: 'closeOrg', 'org-id': o.id, confirm: 'Close this company?' }, 'sm alt') + '</div>' : '') + '</details>'; }).join('') : '<div class="small muted">' + tx('No companies yet.') + '</div>');
    if (shut.length) h += '<details class="card" data-d="aclosed"><summary><b>🔒 ' + tx('Closed businesses ({n})', { n: shut.length }) + '</b></summary><div class="small muted" style="margin:4px 0 6px">' + tx('Tap a business to see its financial statements.') + '</div>' + shut.map((o) => '<details class="co" data-d="aco-' + esc(o.id) + '"><summary><b>' + esc(o.name) + '</b> <span class="small muted">' + esc(a.countries[o.country].name) + ' · ' + tx(o.indName) + (o.closedReason ? ' · ' + tx(o.closedReason) : '') + '</span></summary><div class="small muted">' + tx('owners') + ': ' + esc(o.owners.join(', ') || '–') + '</div>' + (statementsHtml(o, true) || '<div class="small muted">' + tx('No statements were prepared before it closed.') + '</div>') + '</details>').join('') + '</details>';
    const au = (a.audits || []).slice().reverse();
    h += card(tx('Audits by audit firms'), au.length ? '<table><tr><th>' + tx('Company') + '</th><th>' + tx('Auditor') + '</th><th>' + tx('Opinion') + '</th></tr>' + au.map((x) => '<tr><td>' + esc(x.client) + '<div class="small muted">' + dayLabel(x.day) + ' · ' + tx('fee {x}', { x: short(x.fee) }) + '</div></td><td>' + esc(x.auditor) + (x.signedBy ? '<div class="small muted">' + esc(x.signedBy) + '</div>' : '') + '</td><td>' + (x.opinion ? tx(x.opinion) + (x.filed ? ' <span class="pill bad">' + tx('sent to court') + '</span>' : '') : '<span class="pill warn">' + tx(x.status) + '</span>') + '</td></tr>').join('') + '</table>' : '<div class="small muted">' + tx('No audits yet. Companies can hire a player-owned audit firm.') + '</div>');
    return h;
  }
  function aTrade(a) {
    if (a.cids.length < 2) return card(tx('Closed economy'), '<div class="small">' + tx('There is only one country, so there is no international trade.') + '</div>');
    const W = a.world; const cn = (c) => esc((a.countries[c] || {}).name || c);
    const mSel = (name, sel, k) => '<div class="chkrow">' + a.cids.map((c) => '<label class="chk"><input type="checkbox" name="' + name + '" value="' + c + '"' + (sel.includes(c) ? ' checked' : '') + ' data-k="' + k + c + '"> ' + cn(c) + '</label>').join('') + '</div>';
    let h = card(tx('Trade blocs ({n})', { n: W.blocs.length }), W.blocs.length ? W.blocs.map((b) => {
      const act = (W.blocShocks || []).filter((x) => x.bloc === b.id && x.days > 0);
      return '<div class="card sub"><div class="t"><b>' + esc(b.name) + '</b></div><div class="small muted">' + tx(K.BLOC_NAMES[b.type]) + (b.type !== 'fta' ? ' · ' + tx('common external tariff') + ' ' + Math.round(b.cet * 100) + '%' : '') + ' · ' + b.members.map(cn).join(', ') + ' · ' + tx('created by {b}', { b: T(b.by || 'Trade ministers') }) + (b.day != null ? ' · ' + dayLabel(b.day) : '') + '</div>' +
        (act.length ? '<div class="alertbox small">' + act.map((x) => tx(x.name) + (x.culprits.length ? ' (' + x.culprits.map(cn).join(', ') + ')' : '') + ' · ' + tx('{d} days left', { d: x.days }) + ' <a href="#" data-do="cmd" data-op="endBlocShock" data-id="' + esc(x.id) + '">' + tx('End') + '</a>').join('<br>') + '</div>' : '') +
        '<details data-d="be-' + esc(b.id) + '"><summary>' + tx('Edit bloc') + '</summary><form data-op="editBloc" data-id="' + esc(b.id) + '">' + inp('name', 'Name', b.name, 'text', 'be-n' + b.id) + '<label>' + tx('Members') + '</label>' + mSel('members', b.members, 'be-m' + b.id) + '<div class="grid2"><div><label>' + tx('Type') + '</label><select name="btype" data-k="be-t' + esc(b.id) + '">' + Object.keys(K.BLOC_NAMES).map((k) => opt(k, T(K.BLOC_NAMES[k]), b.type)).join('') + '</select></div><div>' + inp('cet', 'Common external tariff %', Math.round(b.cet * 100), 'number', 'be-c' + b.id) + '</div></div><div class="row">' + btn('Save changes', { do: 'cmd' }) + btn('Dissolve', { do: 'cmd', op: 'dissolve', id: b.id, confirm: 'Dissolve this trade bloc?' }, 'alt') + '</div></form></details>' +
        '<details data-d="bs-' + esc(b.id) + '"><summary>' + tx('Shock this bloc') + '</summary><form data-op="blocShock" data-id="' + esc(b.id) + '"><label>' + tx('Shock') + '</label><select name="kind" data-k="bs-k' + esc(b.id) + '">' + Object.keys(K.BLOC_SHOCKS).map((k) => opt(k, T(K.BLOC_SHOCKS[k].name), '')).join('') + '</select><label>' + tx('Members that cause it (the others are victims)') + '</label>' + mSel('culprits', [], 'bs-m' + b.id) + '<div class="small muted">' + Object.keys(K.BLOC_SHOCKS).map((k) => '<b>' + tx(K.BLOC_SHOCKS[k].name) + ':</b> ' + tx(K.BLOC_SHOCKS[k].desc)).join('<br>') + '</div>' + btn('Apply shock', { do: 'cmd' }, 'bad block') + '</form></details></div>';
    }).join('') : '<div class="small muted">' + tx('No trade blocs.') + '</div>');
    const props = (W.proposals || []);
    if (props.length) h += card(tx('Proposals waiting for trade ministers'), '<ul class="list">' + props.map((pr) => '<li><div class="grow"><div class="t">' + esc(pr.name) + '</div><div class="small muted">' + tx(K.BLOC_NAMES[pr.type]) + ' · ' + tx('proposed by {c}', { c: cn(pr.by) }) + ' · ' + pr.members.map((c) => cn(c) + (pr.accepted[c] ? ' ✓' : ' …')).join(', ') + '</div></div></li>').join('') + '</ul>');
    h += card(tx('Create a trade bloc'), '<form data-op="bloc"><label>' + tx('Members') + '</label>' + mSel('members', [], 'tb-m') + '<div class="grid3"><div><label>' + tx('Type') + '</label><select name="btype" data-k="tb-t">' + Object.keys(K.BLOC_NAMES).map((k) => opt(k, T(K.BLOC_NAMES[k]), 'fta')).join('') + '</select></div>' + '<div>' + inp('cet', 'Common external tariff %', 25, 'number', 'tb-c') + '</div><div>' + inp('name', 'Name', 'East Lakes Community', 'text', 'tb-n') + '</div></div>' + btn('Create bloc', { do: 'cmd' }, 'block') + '</form><div class="small muted" style="margin-top:6px">' + tx('Free trade area: no tariffs between members. Customs union: also one common tariff on outsiders. Common market: also free movement of people (no visas or permits).') + '</div>');
    h += card(tx('Embargoes (row bans imports from column)'), '<div class="scroll"><table><tr><th></th>' + a.cids.map((c) => '<th>' + cn(c) + '</th>').join('') + '</tr>' + a.cids.map((r) => '<tr><td><b>' + cn(r) + '</b> (' + pct(a.countries[r].fiscal.tariff, 0) + ')</td>' + a.cids.map((c) => '<td>' + (r === c ? '' : btn(W.embargo[r + '>' + c] ? 'ON' : 'off', { do: 'cmd', op: 'embargo', from: r, to: c }, 'sm ' + (W.embargo[r + '>' + c] ? 'bad' : 'alt'))) + '</td>').join('') + '</tr>').join('') + '</table></div>');
    return h;
  }
  function aNames(a) {
    const N = a.names || { inst: {}, firms: {} };
    return card(tx('Names'), '<form data-do="saveNames"><h3>' + tx('Country names') + '</h3><div class="grid2">' + a.cids.map((c) => '<div>' + inp('cn_' + c, 'Country {n} name'.replace('{n}', 'ABCDE'.indexOf(c) + 1), a.countries[c].name, 'text', 'cn-' + c) + '</div>').join('') + '</div>' + namesFields(a.cids.length, N, (i) => (a.countries[a.cids[i]] || {}).name) + btn('Save names', { do: 'noop' }, 'block gold') + '</form><div class="small muted" style="margin-top:6px">' + tx('New names apply at once to institutions. Company names apply to companies opened from now on.') + '</div>');
  }
  H.noop = (b) => { const f = b.closest('form'); if (f && f.dataset.do && H[f.dataset.do]) H[f.dataset.do](f); };
  H.saveNames = (f) => { const o = vals(f); const a = S.admin; const names = namesFrom(o, a.cids); names.countries = {}; a.cids.forEach((c) => { if (o['cn_' + c]) names.countries[c] = o['cn_' + c]; }); adminCmd({ op: 'names', names }); };
  function aShocks(a) {
    const sh = Object.keys(K.SHOCKS);
    const one = (k) => '<div class="shock ' + (K.SHOCKS[k].sign > 0 ? 'pos' : 'neg') + '"><div class="t">' + tx(K.SHOCKS[k].name) + '</div><div class="small muted">' + tx(K.SHOCKS[k].desc) + '</div>' + (K.SHOCKS[k].ind ? '<div class="small"><span class="pill">🎯 ' + tx(K.SHOCKS[k].ind) + '</span></div>' : '') + btn('Apply', { do: 'shock', kind: k }, 'sm ' + (K.SHOCKS[k].sign > 0 ? 'good' : 'bad')) + '</div>';
    return '<div class="card"><label>' + tx('Apply to') + '</label>' + cSelect(a, true) + '</div>' + policyHtml(a) + card('📈 ' + tx('Positive shocks'), '<div class="shocks">' + sh.filter((k) => K.SHOCKS[k].sign > 0).map(one).join('') + '</div>') + card('📉 ' + tx('Negative shocks'), '<div class="shocks">' + sh.filter((k) => K.SHOCKS[k].sign < 0).map(one).join('') + '</div>');
  }
  H.shock = (b) => adminCmd({ op: 'shock', country: S.aCountry, kind: b.dataset.kind });
  function aControls(a) {
    const kinds = Object.keys(K.TEMPTATIONS);
    return card('⚙ ' + tx('Simulation settings'), adminSettingsHtml(a, 'c').replace(/^<h3>[^<]*<\/h3>/, '')) + card(tx('Simulation clock'), '<form data-op="extend" class="row"><div>' + inp('minutes', 'Add minutes', 30, 'number', 'ext') + '</div>' + btn(a.clock.phase === 'ended' ? 'Continue the simulation' : 'Extend', { do: 'cmd' }, 'gold') + '</form>' + btn('Remove time limit', { do: 'cmd', op: 'unlimited' }, 'alt sm') + '<div class="small muted" style="margin-top:6px">' + tx('After the simulation ends you can continue it for as long as you choose.') + '</div>') +
      (MODE === 'online' ? card(tx('Joining'), btn(a.cfg.approve !== false ? 'Approval before joining: ON' : 'Approval before joining: OFF', { do: 'cmd', op: 'approveMode', on: a.cfg.approve !== false ? '' : '1' }, a.cfg.approve !== false ? 'good' : 'alt') + '<div class="small muted">' + tx('When on, new players wait until you accept them, and you can call their mobile number first.') + '</div>') : '') +
      card(tx('Speed'), '<form data-op="speed" class="row"><div>' + inp('secPerDay', 'One simulation day lasts (seconds, 1 to 60)', a.cfg.secPerDay || +(a.cfg.minutesPerYear * 60 / 360).toFixed(1), 'number', 'spd', ' min="1" max="60" step="0.5"') + '</div>' + btn('Set', { do: 'cmd' }) + '</form>') +
      card(tx('Automation'), '<div class="row" style="flex-wrap:wrap">' + btn(a.cfg.autopilot ? 'Autopilot: ON' : 'Autopilot: OFF', { do: 'cmd', op: 'autopilot', on: a.cfg.autopilot ? '' : '1' }, a.cfg.autopilot ? 'good' : 'alt') + btn(a.cfg.temptations ? 'Random temptations: ON' : 'Random temptations: OFF', { do: 'cmd', op: 'temptations', on: a.cfg.temptations ? '' : '1' }, a.cfg.temptations ? 'good' : 'alt') + '</div><div class="small muted">' + tx('Autopilot imposes random shocks every few simulation months.') + '</div>') +
      card(tx('Temptations'), '<form data-op="tempt"><div class="row"><div><label>' + tx('Country') + '</label><select name="country" data-k="tt-c">' + opt('all', T('All countries'), 'all') + a.cids.map((c) => opt(c, a.countries[c].name, '')).join('') + '</select></div><div><label>' + tx('Type') + '</label><select name="kind" data-k="tt-k">' + opt('', T('Any that fits each player'), '') + kinds.map((k) => opt(k, T(K.TEMPTATIONS[k].name), '')).join('') + '</select></div></div>' + btn('Send to a random third of eligible players', { do: 'cmd' }, 'bad block') + '</form>') +
      card(tx('Announcement'), '<form data-op="announce"><select name="country" data-k="an-c">' + opt('all', T('All countries'), 'all') + a.cids.map((c) => opt(c, a.countries[c].name, '')).join('') + '</select><textarea name="text" maxlength="300" data-k="an-t" style="min-height:70px"></textarea>' + btn('Announce', { do: 'cmd' }, 'block') + '</form>');
  }
  function aCourts(a) { const C = (a.countries[S.aCountry] || a.countries[a.cids[0]]); return '<div class="card">' + cSelect(a) + '</div>' + card(tx('Court cases'), (C.cases || []).length ? '<ul class="list">' + C.cases.map((k) => '<li><div class="grow"><div class="t">' + tx(k.crime) + ' — ' + esc(k.accused) + '</div><div class="small muted">' + tx('filed by {f}', { f: T(k.filedBy) }) + ' · ' + tx('evidence {e}%', { e: k.evidence }) + ' · ' + dayLabel(k.day) + '</div></div><span class="pill ' + (k.verdict === 'guilty' ? 'bad' : k.verdict ? 'good' : 'warn') + '">' + tx(k.verdict || k.status) + '</span></li>').join('') + '</ul>' : '<div class="small muted">' + tx('No cases.') + '</div>'); }
  function aChat(a) { return card(tx('All messages'), '<div class="chatlog" style="max-height:none">' + a.msgs.slice().reverse().map((m) => '<div class="msg"><div class="small muted">' + esc(m.fromName) + ' → ' + esc(m.to === 'W' ? T('world') : m.to.startsWith('C:') ? (a.countries[m.to.slice(2)] || {}).name : (a.players.find((p) => p.id === m.to) || {}).name || '') + (m.tr ? ' · ' + tx('translated by {t}', { t: m.tr }) : '') + ' · ' + dayLabel(m.d) + '</div>' + esc(m.text) + '</div>').join('') + '</div>'); }
  function aActivity(a) { return card(tx('Decisions log'), a.log.length ? a.log.map((l) => '<div class="note"><span class="w">' + dayLabel(l.d) + '</span> · <span style="color:' + cColor(l.c) + '">' + esc((a.countries[l.c] || {}).name || '') + '</span> · <b>' + esc(l.who) + '</b> ' + tx(l.t, l.p) + '</div>').join('') : '<div class="small muted">' + tx('No decisions yet.') + '</div>'); }
  function aReport(a) {
    const r = a.report; if (!r) return card('', tx('The report is available after the simulation starts.'));
    const rk = r.ranking; const W = r.countries[rk[0]]; const parts = Object.keys(W.score.weights).filter((k) => W.score.weights[k] > 0);
    const names = { growth: 'Real GDP growth', inflation: 'Inflation near target', employment: 'Employment', currency: 'Currency strength', debt: 'Public debt', human: 'Education', health: 'Health', wellbeing: 'Wellbeing', equality: 'Equality', lawOrder: 'Law and order' };
    let h = card('', '<div class="small muted">' + tx(a.clock.phase === 'ended' ? 'Final result after {y} simulation years' : 'Provisional result after {y} simulation years', { y: r.years }) + '</div><div class="big" style="color:' + cColor(rk[0]) + '">' + tx('{c} leads', { c: W.name }) + '</div><div>' + rk.map((c, i) => (i + 1) + '. ' + esc(r.countries[c].name) + ' <b>' + r.countries[c].score.total + '</b>').join(' · ') + '</div>', 'winner');
    h += card(tx('Score breakdown'), '<div class="scroll"><table><tr><th>' + tx('Component') + '</th><th class="n">' + tx('Weight') + '</th>' + rk.map((c) => '<th class="n" style="color:' + cColor(c) + '">' + esc(r.countries[c].name) + '</th>').join('') + '</tr>' + parts.map((k) => '<tr><td>' + tx(names[k]) + '</td><td class="n">' + W.score.weights[k] + '%</td>' + rk.map((c) => '<td class="n">' + fmt(r.countries[c].score.parts[k], 0) + '</td>').join('') + '</tr>').join('') + '</table></div>');
    h += card(tx('Final report'), '<div class="row" style="flex-wrap:wrap;gap:8px"><button class="btn gold" data-do="pdfAdmin">📄 ' + tx('Download the report (PDF)') + '</button><button class="btn" data-do="xlsScores">📊 ' + tx('Download scores (Excel)') + '</button></div><div class="small muted" style="margin-top:6px">' + tx('The report has a general part, then an individual report for every player, from the best to the last. The Excel file lists all players and their scores (net worth), best first.') + '</div><div class="small muted" style="margin-top:6px">' + tx('Players can download their own report from the Home tab when the simulation ends.') + '</div>');
    h += card(tx('Download data for analysis'), '<div class="row" style="flex-wrap:wrap">' + ['series', 'players', 'companies', 'cases', 'log'].map((w) => btn({ series: 'Time series (CSV)', players: 'Players (CSV)', companies: 'Companies (CSV)', cases: 'Court cases (CSV)', log: 'Decisions (CSV)' }[w], { do: 'dl', what: w }, 'alt')).join('') + (MODE === 'demo' ? '' : btn('Print / save as PDF', { do: 'print' }, 'alt')) + '</div><div class="small muted" style="margin-top:6px">' + tx('One row per country per simulation week; open in Stata with import delimited.') + '</div>' + (S.csvText ? '<textarea id="csvout" readonly>' + esc(S.csvText) + '</textarea>' : ''));
    h += '<div class="cols2">' + rk.map((c) => card('<span style="color:' + cColor(c) + '">' + tx('Top citizens of {c}', { c: r.countries[c].name }) + '</span>', '<table>' + r.countries[c].top.slice(0, 8).map((p) => '<tr><td>' + esc(p.name) + '<div class="small muted">' + tx(p.role) + '</div></td><td class="small">' + tx(p.qual) + (p.restDays ? '<div class="muted">' + tx('Rest days') + ': ' + p.restDays + '</div>' : '') + '</td><td class="n">' + short(p.wealth) + (p.perf != null ? '<div class="small muted">' + tx('Performance') + ' ' + short(p.perf) + '</div>' : '') + '</td></tr>').join('') + '</table>')).join('') + '</div>';
    return h;
  }
  H.print = () => window.print();
  H.backGames = () => { wsWant = null; if (ws) ws.close(); loadGames(); };
  H.deleteGame = async (b) => { if (!ask(T('Delete this simulation for good? All its players, companies and results are removed. This cannot be undone.'))) return; const r = await http('POST', '/api/admin/games/' + b.dataset.id + '/delete'); toast(T(r && r.ok ? 'Simulation deleted' : (r && (r.error || r.msg)) || 'Failed'), !(r && r.ok)); loadGames(); };
  H.mailInvite = () => { const a = S.admin; const cs = a.cids.map((c) => a.countries[c]); const body = T('Dear students,') + '\n\n' + T('Our economy simulation is ready.') + '\n1. ' + location.origin + '\n2. ' + T('Tap Join a simulation') + '\n3. ' + T('Simulation name') + ': ' + a.name + '\n' + cs.map((c) => '   ' + c.name + ' – ' + T('key') + ': ' + c.key).join('\n') + '\n4. ' + T('Enter your name, email and phone, and choose English or Kiswahili.') + '\n'; location.href = 'mailto:?bcc=' + encodeURIComponent((a.invited || []).map((i) => i.email).join(',')) + '&subject=' + encodeURIComponent(T('Join the economy simulation') + ': ' + a.name) + '&body=' + encodeURIComponent(body); };
  H.dl = async (b) => {
    const w = b.dataset.what;
    if (MODE === 'demo') { S.csvText = demoCsv(w); render(); return; }
    try { const tok = store.get('ecosim_admin'); const r = await fetch('/api/admin/games/' + S.gameId + '/' + w + '.csv', { headers: { Authorization: 'Bearer ' + tok } }); if (!r.ok) throw new Error('Download failed'); const blob = new Blob([await r.text()], { type: 'text/csv' }); const u = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = u; l.download = w + '.csv'; document.body.appendChild(l); l.click(); setTimeout(() => { URL.revokeObjectURL(u); l.remove(); }, 1000); } catch (e) { toast(e.message, true); }
  };
  function csvRows(rows) { return rows.map((r) => r.map((v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n'); }
  function demoCsv(w) { const a = E.adminView(S.demo.g, Date.now()); if (w === 'series') { const keys = Object.keys(a.countries.A.hist[0] || {}); const rows = [['country'].concat(keys)]; a.cids.forEach((c) => a.countries[c].hist.forEach((h) => rows.push([a.countries[c].name].concat(keys.map((k) => h[k]))))); return csvRows(rows); } if (w === 'players') return csvRows([['country', 'name', 'role', 'qualification', 'wealth', 'health']].concat(a.players.map((p) => [a.countries[p.country].name, p.name, p.role, p.qual, p.wealth, p.health]))); return csvRows([['day', 'country', 'who', 'action']].concat(a.log.map((l) => [l.d, (a.countries[l.c] || {}).name, l.who, E.fill(l.t, l.p)]))); }

  // ============================================================ DEMO
  function demoStartHtml() {
    return '<div class="login">' + brand('Uchumika Simulation demo', 'Economy simulation') + deskBack() + (/\/demo\//.test(location.pathname) ? '<div style="margin:0 0 10px"><a class="small" href="../index.html">← ' + tx('Back to sign-in') + '</a></div>' : '') + card('', '<p class="small">' + tx('This demo runs on this device with AI citizens, so you can try the simulation before running it with a class.') + '</p><form data-do="demoGo"><label>' + tx('Economy type') + '</label><select name="n" data-k="d-n">' + opt(1, T('Closed economy (one country)'), 2) + [2, 3, 4, 5].map((x) => opt(x, T('Open economy: {n} trading countries', { n: x }), 2)).join('') + '</select><label>' + tx('Country names') + '</label><div class="grid2">' + [0, 1, 2, 3, 4].map((i) => '<div>' + inp('dn' + i, T('Country {n}', { n: i + 1 }), DEFAULT_NAMES[i], 'text', 'd-cn' + i, ' maxlength="30"') + '</div>').join('') + '</div><div class="small muted">' + tx('Only the first countries are used, as many as the economy type has.') + '</div><label>' + tx('One simulation day lasts') + '</label><select name="spd" data-k="d-spd">' + [2, 5, 10, 20, 30, 60].map((x) => opt(x, T('{x} seconds', { x }), 10)).join('') + '</select><label>' + tx('AI citizens per country') + '</label><select name="ai" data-k="d-ai">' + [20, 30, 50].map((x) => opt(x, x, 30)).join('') + '</select><label>' + tx('Start as') + '</label><select name="as" data-k="d-as">' + opt('player', T('A player in the first country'), 'player') + opt('admin', T('The administrator (watch and control)'), '') + opt('viewer', T('A viewer (watch every player)'), '') + '</select><button class="btn gold block">' + tx('Start demo') + '</button></form>') + appBack('Back to the start screen') + '</div>';
  }
  H.demoGo = (f) => {
    const o = vals(f); const n = +o.n;
    const spd = Math.max(1, Math.min(60, +o.spd || 10)); const names = []; for (let i = 0; i < n; i++) { let nm = String(o['dn' + i] || '').trim().slice(0, 30) || DEFAULT_NAMES[i]; if (names.some((x) => x.toLowerCase() === nm.toLowerCase())) nm = DEFAULT_NAMES[i]; names.push(nm); }
    const g = E.createGame({ title: 'Demo economy', name: 'DEMO', nCountries: n, cfg: { demo: true, aiPerCountry: +o.ai, aiUntil: 0, secPerDay: spd, minutesPerYear: spd * 6, durationMin: 0, setupMinutes: 1.5, temptations: true }, countries: Array.from({ length: n }, (_, i) => ({ name: names[i], currency: 'TZS' + 'ABCDE'[i], endow: ['balanced', 'minerals', 'tourism', 'agriculture', 'industry'][i] })) });
    const me = o.as === 'admin' || o.as === 'viewer' ? null : E.addPlayer(g, { email: 'you@demo', name: T('You'), country: 'A', lang: LANG });
    S.demo = { g, me: me ? me.id : null }; E.start(g, Date.now()); S.screen = o.as === 'admin' ? 'console' : o.as === 'viewer' ? 'watch' : 'player'; S.tab = 'home';
    demoRefresh(); clearInterval(S.demo.timer); S.demo.timer = setInterval(() => { const k = E.advance(g, Date.now()); if (k || g.phase === 'setup' || g.phase !== S.demo.ph || g.day !== S.demo.day) { S.demo.ph = g.phase; S.demo.day = g.day; demoRefresh(); } }, 1000);
  };
  H.demoRestart = () => { if (S.demo) clearInterval(S.demo.timer); S.demo = null; S.view = null; S.admin = null; go('demoStart'); };
  H.demoPlay = () => { S.screen = 'player'; demoRefresh(); window.scrollTo(0, 0); };
  function demoRefresh() { const g = S.demo.g; const now = Date.now(); if (S.screen === 'console') S.admin = E.adminView(g, now); else if (S.screen === 'watch') S.watch = E.watchView(g, now, S.demo.focus); else S.view = E.viewFor(g, S.demo.me, now); render(); }


  // ============================================================ 4.6: viewers, AI controls, policies, money figures
  // ---- money figures are shown with thousands separators while typing (5,000,000)
  const MONEY_NAMES = /^(amount|price|cash|wage|startCash|capital|principal|govLoan|stipend|tuitionLoan|rent|healthPremium|fee|budget|minWage|salary|value|cost|aiCash|extraWage)$/;
  const withCommas = (t) => { const neg = /^\s*-/.test(t); const s = String(t).replace(/[^0-9.]/g, ''); if (!s) return neg ? '-' : ''; const [i, d] = s.split('.'); return (neg ? '-' : '') + i.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d != null ? '.' + d.slice(0, 2) : ''); };
  const isMoneyInput = (el) => el && el.tagName === 'INPUT' && (el.dataset.money != null || MONEY_NAMES.test(el.name || '')) && el.type === 'text';
  function formatMoneyInputs(root) { (root || app).querySelectorAll('input[type=text]').forEach((el) => { if (isMoneyInput(el) && el.value && /^-?[\d,.]+$/.test(el.value)) el.value = withCommas(el.value); }); }
  document.addEventListener('input', (e) => { const el = e.target; if (!isMoneyInput(el)) return; if (!/^[\d,.\s-]*$/.test(el.value)) return; const before = el.value; const pos = el.selectionStart || before.length; const digitsLeft = before.slice(0, pos).replace(/[^0-9.]/g, '').length; const nv = withCommas(before); if (nv === before) return; el.value = nv; let k = 0, i = 0; while (i < nv.length && k < digitsLeft) { if (/[0-9.]/.test(nv[i])) k++; i++; } try { el.setSelectionRange(i, i); } catch (er) { /* not supported */ } });

  // ---- viewers
  S.vtab = S.vtab || 'countries';
  const ACT_NAMES = { startOrg: 'Opened a business', applyJob: 'Applied for a job', applyStudy: 'Applied to study', setPrice: 'Changed a price', setCasual: 'Changed casual workers', postJob: 'Advertised a job', hire: 'Hired someone', fire: 'Laid someone off', deposit: 'Bank deposit', withdraw: 'Bank withdrawal', borrow: 'Asked for a loan', setLife: 'Changed daily life', setSleep: 'Changed rest hours', dseBuy: 'Bought shares', dseSell: 'Sold shares', respondOffer: 'Answered a temptation', emigrate: 'Moved country', buyHealth: 'Bought health insurance', invest: 'Bought equipment', fund: 'Put money into a company', dividend: 'Paid a dividend', paySalaries: 'Paid salaries', setSelfRole: 'Took a post in own company', requestAI: 'Asked for an AI worker', hireManager: 'Asked for an AI manager', sitPSLE: 'Enrolled in primary school', enrolSecondary: 'Enrolled in secondary school', setGig: 'Chose casual work', takeCasual: 'Took casual work', chooseHome: 'Chose a home', payTax: 'Paid taxes' };
  function feedLine(x) {
    if (x.k === 'temptation') return '<div class="note kind-offer"><span class="w">' + dayLabel(x.d) + '</span> · <b>' + esc(x.n) + '</b> <span class="muted">(' + esc(x.c) + ')</span> · ⚠ ' + tx('temptation: {t}', { t: T(x.tk) }) + ' → <b>' + tx(x.st === 'open' ? 'not answered yet' : x.st) + '</b></div>';
    return '<div class="note"><span class="w">' + dayLabel(x.d) + '</span> · ' + (x.n ? '<b>' + esc(x.n) + '</b> <span class="muted">(' + esc(x.c) + ')</span> · ' : '') + (x.ok ? '<span class="goodtxt">✓</span> ' : '<span class="badtxt">✗</span> ') + (ACT_NAMES[x.k] ? tx(ACT_NAMES[x.k]) + ': ' : '') + tx(x.m || '', x.p) + '</div>';
  }
  function watchHtml() {
    const w = S.watch; if (!w) return '<div class="boot">' + tx('Connecting…') + '</div>';
    let h = topBar(w.title || T('Uchumika Simulation'), T('Viewer') + ' · ' + (w.name || ''), w.clock) + '<div class="wrap">';
    if (MODE === 'demo') h += '<div class="card small warnbox">' + tx('Demo with AI citizens and a fast clock.') + ' <a href="#" data-do="demoRestart">' + tx('Restart the demo') + '</a> · <a href="#" data-do="exitDemo">' + tx('Exit the demo') + '</a></div>';
    if (w.phase === 'lobby') return h + card(tx('The simulation has not started yet'), '<p class="small">' + tx('You are signed in as a viewer. When the administrator starts the simulation you will see every country, every player\'s moves, the temptations they receive and the shocks introduced.') + '</p><div class="small muted">' + w.countries.map((c) => esc(c.name)).join(' · ') + '</div>') + '</div>';
    const tabs = ['countries', 'players', 'feed', 'events']; const labels = { countries: 'Countries', players: 'Players', feed: 'Live moves', events: 'Shocks & policies' };
    h += '<div class="tabs">' + tabs.map((t) => '<button data-do="vtab" data-tab="' + t + '" class="' + (S.vtab === t ? 'on' : '') + '">' + tx(labels[t]) + '</button>').join('') + '</div>';
    if (w.focus && S.vtab === 'players') h += focusHtml(w.focus, w);
    if (S.vtab === 'countries') {
      h += card('🏆 ' + tx('Country ranking'), '<div class="scroll"><table><tr><th>#</th><th>' + tx('Country') + '</th><th class="n">' + tx('Score') + '</th><th class="n">' + tx('Growth') + '</th><th class="n">' + tx('Inflation') + '</th><th class="n">' + tx('Unemp.') + '</th><th class="n">' + tx('Players') + '</th></tr>' + w.countries.map((c, i) => '<tr><td>' + (i + 1) + '</td><td style="color:' + cColor(c.id) + '"><b>' + esc(c.name) + '</b></td><td class="n"><b>' + fmt(c.score, 1) + '</b></td><td class="n">' + fmt(c.growth, 1) + '%</td><td class="n">' + fmt(c.infl, 1) + '%</td><td class="n">' + fmt(c.unemp, 1) + '%</td><td class="n">' + c.humans + (c.ai ? ' <span class="muted">+' + c.ai + ' AI</span>' : '') + '</td></tr>').join('') + '</table></div>');
      const ser = (k) => w.countries.map((c) => ({ name: c.name, color: cColor(c.id), pts: c.hist.map((x) => [x.d, x[k]]) }));
      if (w.countries.some((c) => c.hist.length > 1)) h += card(tx('Real GDP (per year)'), chart(ser('real'), { h: 160 })) + card(tx('Inflation % per year'), chart(ser('infl'), { h: 140 })) + card(tx('Unemployment %'), chart(ser('unemp'), { h: 140 }));
      h += '<div class="cols2">' + w.countries.map((c) => card('<span style="color:' + cColor(c.id) + '">' + esc(c.name) + '</span>', '<div class="small">' + tx('Policy rate') + ' <b>' + fmt(c.rate, 2) + '%</b> · ' + tx('USD rate') + ' <b>' + fmt(c.fx, 1) + '</b></div>' + (c.shocks.length ? '<div class="small" style="margin-top:6px">⚡ ' + c.shocks.map((s) => tx(s.name) + ' (' + tx('{d} days', { d: s.days }) + ')').join(' · ') + '</div>' : '') + (c.policies.length ? '<div class="small muted" style="margin-top:6px">' + c.policies.slice(-3).reverse().map((p) => dayLabel(p.d) + ': ' + tx(p.t)).join('<br>') + '</div>' : ''))).join('') + '</div>';
    }
    if (S.vtab === 'players') {
      const q = (S.vq || '').toLowerCase(); const list = w.players.filter((p) => !q || (p.name + ' ' + p.country).toLowerCase().includes(q));
      h += card('👥 ' + tx('Players ranked by net worth ({n})', { n: w.players.length }), '<input placeholder="' + esc(T('Search name or country')) + '" value="' + esc(S.vq || '') + '" data-k="vq"><div class="small muted">' + tx('Tap a player to follow every move, temptation and decision.') + '</div><ul class="list">' + list.slice(0, 200).map((p) => '<li class="tap" data-do="vfocus" data-pid="' + esc(p.id) + '"><div class="grow"><div class="t">' + p.rank + '. ' + esc(p.name) + (p.lives > 1 ? ' <span class="pill bad">' + tx('life {n}', { n: p.lives }) + '</span>' : '') + (p.jail ? ' <span class="pill bad">' + tx('in prison') + '</span>' : '') + '</div><div class="small muted"><span style="color:' + cColor(p.c) + '">' + esc(p.country) + '</span> · ' + tx(p.role) + (p.last ? ' · ' + tx('last move') + ': ' + (ACT_NAMES[p.last.k] ? tx(ACT_NAMES[p.last.k]) : esc(p.last.k)) : '') + '</div></div><div class="n"><b>' + short(p.w) + '</b><div class="small muted">' + tx('health') + ' ' + p.health + '</div></div></li>').join('') + '</ul>');
    }
    if (S.vtab === 'feed') h += card('🔴 ' + tx('Live moves of all players'), w.feed.length ? w.feed.map(feedLine).join('') : '<div class="small muted">' + tx('No moves yet.') + '</div>');
    if (S.vtab === 'events') {
      h += card('⚡ ' + tx('Shocks, policy changes and big news'), w.events.length ? w.events.map((e) => '<div class="note kind-' + esc(e.k) + '"><span class="w">' + dayLabel(e.d) + '</span> · <b>' + esc(e.c) + '</b> · ' + tx(e.t, e.p) + '</div>').join('') : '<div class="small muted">' + tx('Nothing yet.') + '</div>');
      h += card(tx('Active shocks'), w.countries.map((c) => '<div class="small"><b style="color:' + cColor(c.id) + '">' + esc(c.name) + '</b>: ' + (c.shocks.length ? c.shocks.map((s) => tx(s.name) + ' (' + tx('{d} days', { d: s.days }) + ')').join(' · ') : tx('none')) + '</div>').join(''));
    }
    return h + '</div>';
  }
  function focusHtml(d, w) {
    const cur = d.currency; const M = (x) => money(x, cur);
    let h = '<div class="card hero"><div class="row"><h2 class="grow">' + esc(d.name) + '</h2><button class="btn sm alt" data-do="vfocus" data-pid="">✕ ' + tx('Close') + '</button></div><div class="small">' + esc(d.country) + ' · ' + tx(d.role) + ' · ' + tx(d.qual) + ' · ' + tx('life {n}', { n: d.lives }) + (d.deaths ? ' (' + tx('died {n} time(s)', { n: d.deaths }) + ')' : '') + '</div>' +
      '<div class="grid3" style="margin-top:8px">' + stat('Net worth', short(d.netWorth)) + stat('Highest', short(d.nwMax)) + stat('Lowest', short(d.nwMin)) + stat('Cash and bank', short(d.cash + d.deposit)) + stat('Health', d.health) + stat('Rest', d.sleep + ' h') + '</div></div>';
    h += card(tx('Moves and decisions'), d.acts.length ? d.acts.map((x) => feedLine(Object.assign({}, x, { n: '' }))).join('') : '<div class="small muted">' + tx('No moves yet.') + '</div>');
    h += card(tx('Temptations and how they acted'), d.temptations.length ? '<table>' + d.temptations.slice().reverse().map((x) => '<tr><td>' + dayLabel(x.d) + '</td><td>' + tx(x.name) + '</td><td class="n">' + short(x.amount) + '</td><td><b class="' + (x.st === 'accepted' ? 'badtxt' : x.st === 'refused' ? 'goodtxt' : '') + '">' + tx(x.st === 'open' ? 'not answered yet' : x.st) + '</b></td></tr>').join('') + '</table>' : '<div class="small muted">' + tx('None yet.') + '</div>');
    if (d.companies.length) h += card(tx('Businesses'), d.companies.map((c) => '<div class="card sub"><b>' + esc(c.name) + '</b> <span class="small muted">' + tx(c.ind) + ' · ' + esc(c.country) + (c.open ? '' : ' · ' + tx('closed')) + '</span><div class="small">' + (c.last ? tx('Last month: sales {r}, profit after tax {p}', { r: M(c.last.rev), p: M(c.last.net) }) + '<br>' : '') + tx('Over the whole game: {x}', { x: '<b class="' + (c.result >= 0 ? 'goodtxt' : 'badtxt') + '">' + (c.result >= 0 ? T('profit') + ' ' : T('loss') + ' ') + M(Math.abs(c.result)) + '</b>' }) + '</div></div>').join(''));
    h += card(tx('Work and study'), '<div class="small">' + (d.job ? tx('Job') + ': <b>' + esc(T(d.job.title)) + '</b>, ' + esc(d.job.org) + ' · ' + M(d.job.wage) + '/' + T('month') : tx('No job')) + (d.study ? '<br>' + tx('Studying') + ': ' + esc(T(d.study)) : '') + '</div>' + (d.apps.length ? '<div class="small muted" style="margin-top:6px">' + d.apps.slice(-5).reverse().map((x) => dayLabel(x.d) + ': ' + esc(T(x.t)) + ', ' + esc(x.o) + ' → ' + tx(x.st)).join('<br>') + '</div>' : ''));
    return h;
  }
  XS.watch = watchHtml;
  H.vtab = (b) => { S.vtab = b.dataset.tab; render(); window.scrollTo(0, 0); };
  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.k === 'vq' && S.screen === 'watch') { S.vq = e.target.value; S.pending = false; } });
  let sendFocus = (pid) => { if (MODE === 'demo') { S.demo.focus = pid || null; demoRefresh(); return; } if (ws && ws.readyState === 1) ws.send(JSON.stringify({ t: 'focus', pid: pid || null })); };
  H.vfocus = (b) => { S.vtab = 'players'; sendFocus(b.dataset.pid); if (!b.dataset.pid && S.watch) { S.watch.focus = null; render(); } else window.scrollTo(0, 0); };
  // viewer sign-in
  function viewerJoinHtml() {
    const games = (S.openGames || []).filter((g) => g.viewers && g.viewers !== 'off');
    const list = !S.openGames ? '<div class="small muted">' + tx('Loading…') + '</div>' : !games.length ? '<div class="small muted">' + tx('No simulation accepts viewers right now. Ask the administrator.') + '</div>' + btn('Refresh', { do: 'goViewer' }, 'alt sm') : '';
    const form = games.length ? '<form data-do="viewerJoin"><label>' + tx('Simulation') + '</label><select name="game" data-k="vj-g">' + games.map((g) => opt(g.name, g.name + ' · ' + g.title + (g.viewers === 'approve' ? ' (' + T('needs approval') + ')' : ''), '')).join('') + '</select>' + inp('name', 'Full name', '', 'text', 'vj-n') + inp('email', 'Email', '', 'email', 'vj-e', ' autocomplete="username"') + inp('phone', 'Mobile number', '', 'tel', 'vj-p') + '<label>' + tx('Password (you can reuse it to come back)') + '</label><input name="password" type="password" data-k="vj-pw" autocomplete="current-password"><div class="small muted">' + tx('Viewer accounts belong to this simulation only. When it is deleted, these details stop working; for a new simulation, sign up again.') + '</div><button class="btn block gold">' + tx('Watch the simulation') + '</button></form>' : '';
    return '<div class="login">' + brand('Viewer sign in', 'Uchumika Simulation') + card(tx('Watch a simulation'), '<p class="small muted">' + tx('Viewers follow every country, every player\'s moves, the temptations they receive and the shocks the administrator introduces. Viewers cannot play.') + '</p>' + list + form) + '<a href="#" data-do="goLanding" class="small">' + tx('Back') + '</a></div>';
  }
  XS.viewerJoin = viewerJoinHtml;
  H.goViewer = async () => { S.openGames = null; go('viewerJoin'); try { S.openGames = await http('GET', '/api/games'); } catch (e) { S.openGames = []; } render(); };
  function viewerChecks(o) { if (!String(o.name || '').trim()) return 'Enter your full name.'; if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(o.email || '').trim())) return 'Enter a valid email address.'; if (String(o.password || '').length < 4) return 'Use a password of at least 4 characters.'; return null; }
  H.viewerJoin = async (f) => {
    const o = vals(f); const e = viewerChecks(o); if (e) { toast(T(e), true); return; }
    try { const r = await http('POST', '/api/viewer/join', o); if (r.pending) { S.pendingView = { game: r.game, id: r.id, email: o.email, password: o.password }; S.pendingJoin = { viewer: true, countryName: T('viewer') }; go('waiting'); pollView(); return; } enterWatch(r.token); } catch (er) { toast(er.message, true); }
  };
  async function pollView() { clearTimeout(S.pollT); const pv = S.pendingView; if (!pv || S.screen !== 'waiting') return; try { const r = await http('POST', '/api/viewer/status', pv); if (r.status === 'approved') { enterWatch(r.token); return; } if (r.status === 'rejected') { S.pendingJoin.rejected = true; render(); return; } } catch (e) { /* retry */ } S.pollT = setTimeout(pollView, 3000); }
  function enterWatch(token) { store.set('ecosim_viewer', token); S.pendingView = null; S.screen = 'boot'; render(); connect(token); }
  H.viewerOut = () => { store.del('ecosim_viewer'); wsWant = null; if (ws) try { ws.close(); } catch (e) { /* closed */ } S.watch = null; if (MODE === 'demo') { H.demoRestart(); return; } go('landing'); };

  // ---- administrator: AI citizens, requests for AI workers, viewers, policy changes
  const LV_OPTS = [['none', 'No education'], ['psle', 'Primary school (PSLE)'], ['csee', 'Secondary school (CSEE)'], ['1', 'Diploma'], ['2', 'Bachelor degree'], ['3', 'Masters degree'], ['4', 'PhD']];
  function aiPanelHtml(a, p) {
    const n = {}; (a.players || []).forEach((x) => { if (x.isBot) n[x.country] = (n[x.country] || 0) + 1; });
    const cnt = a.clock && a.clock.phase === 'lobby' ? a.cids.map((c) => esc(a.countries[c].name) + ': ' + (a.countries[c].ai || 0)).join(' · ') : a.cids.map((c) => esc(a.countries[c].name) + ': ' + (n[c] || 0)).join(' · ');
    return '<h3>🤖 ' + tx('AI citizens') + '</h3><div class="small muted">' + tx('AI citizens appear only when you add them. Players who need a professional must hire a fellow player; if none is qualified, the request comes to you.') + '</div><div class="small" style="margin:4px 0">' + tx('Now') + ': ' + cnt + '</div>' +
      '<form data-op="addAI"><div class="grid2"><div><label>' + tx('Country') + '</label><select name="country" data-k="' + p + 'ai-c">' + opt('all', T('All countries'), 'all') + a.cids.map((x) => opt(x, a.countries[x].name, '')).join('') + '</select></div><div>' + inp('n', 'How many (per country)', 5, 'number', p + 'ai-n') + '</div><div><label>' + tx('Education') + '</label><select name="level" data-k="' + p + 'ai-l">' + LV_OPTS.map((o) => opt(o[0], T(o[1]), 'csee')).join('') + '</select></div><div><label>' + tx('Field of study') + '</label><select name="field" data-k="' + p + 'ai-f">' + opt('', T('Any'), '') + fieldOpts('') + '</select></div><div>' + inp('cash', 'Starting money each', a.cfg.startCash, 'number', p + 'ai-m') + '</div><div>' + inp('until', 'Leave on day (0 = until you remove them)', a.cfg.aiUntil > ((a.clock || {}).day || 0) ? a.cfg.aiUntil : 0, 'number', p + 'ai-u') + '</div></div>' + btn('Add AI citizens', { do: 'cmd' }, 'block alt') + '</form>' +
      '<form data-op="removeAI" class="row" style="margin-top:8px"><select name="country" data-k="' + p + 'ai-rc">' + opt('all', T('All countries'), 'all') + a.cids.map((x) => opt(x, a.countries[x].name, '')).join('') + '</select>' + btn('Remove all AI citizens', { do: 'cmd', confirm: 'Remove all AI citizens now? Their jobs end and companies owned only by AI citizens close.' }, 'bad') + '</form>';
  }
  function aiReqsHtml(a) {
    if (!(a.aiReqs || []).length) return '';
    return card('🤖 ' + tx('Requests for AI workers ({n})', { n: a.aiReqs.length }), '<div class="small muted">' + tx('A business owner asked for an AI worker. Each post stays open to real players for 3 days; if none is hired, the AI worker you allow accepts and starts at once. Choose its qualification and starting money, or reject so the owner hires a player.') + '</div>' + a.aiReqs.map((r) => '<form data-op="aiReq" data-id="' + esc(r.id) + '" class="card sub"><div class="t"><b>' + esc(T(r.title)) + '</b> · ' + esc(r.org) + ' <span class="small muted">(' + esc((a.countries[r.country] || {}).name || '') + ') · ' + tx('asked by {n}', { n: r.by }) + ' · ' + dayLabel(r.day) + '</span></div><div class="small ' + (r.approved ? 'goodtxt' : 'muted') + '">' + (r.approved ? tx('Approved: the AI worker starts {d} unless a player is hired first.', { d: { day: r.due } }) : tx('Players can apply until {d}. If you allow it, the AI worker starts then (or now, if that day has passed).', { d: { day: r.due } })) + '</div><div class="grid3"><div><label>' + tx('Education') + '</label><select name="level" data-k="arl-' + esc(r.id) + '">' + LV_OPTS.map((o) => opt(o[0], T(o[1]), r.role === 'worker' ? 'csee' : '2')).join('') + '</select></div><div>' + inp('cash', 'Starting money', 600000, 'number', 'arc-' + esc(r.id)) + '</div><div>' + inp('wage', 'Monthly salary', r.wage, 'number', 'arw-' + esc(r.id)) + '</div></div><div class="row">' + (r.approved ? '' : btn('Allow AI worker', { do: 'cmd', accept: '1' }, 'good sm')) + btn('Start it now', { do: 'cmd', accept: '1', now: '1' }, 'sm alt') + btn('Reject', { do: 'cmd', accept: '' }, 'bad sm') + '</div></form>').join(''));
  }
  function viewersHtml(a) {
    const vs = a.viewers || []; const pend = vs.filter((v) => v.status === 'pending'); const mode = a.cfg.viewers || 'off';
    if (mode === 'off' && !vs.length) return '';
    return card('👁 ' + tx('Viewers ({n})', { n: vs.filter((v) => v.status === 'ok').length }), '<div class="small muted">' + tx(mode === 'off' ? 'Viewing is closed.' : mode === 'open' ? 'Anyone with the app can watch this simulation.' : 'Viewers wait for your approval.') + '</div>' + (pend.length ? '<ul class="list">' + pend.map((v) => '<li><div class="grow"><div class="t">' + esc(v.name) + '</div><div class="small muted">' + esc(v.email) + ' · <a href="tel:' + esc(v.phone) + '">' + esc(v.phone) + '</a></div></div>' + btn('Accept', { do: 'cmd', op: 'viewer', vid: v.id, accept: '1' }, 'sm good') + btn('Reject', { do: 'cmd', op: 'viewer', vid: v.id, accept: '' }, 'sm bad') + '</li>').join('') + '</ul>' : '') + (vs.filter((v) => v.status === 'ok').length ? '<details><summary class="small">' + tx('Accepted viewers') + '</summary><div class="small">' + vs.filter((v) => v.status === 'ok').map((v) => esc(v.name) + ' · ' + esc(v.email) + ' ' + btn('Remove', { do: 'cmd', op: 'viewer', vid: v.id, accept: '' }, 'sm alt')).join('<br>') + '</div></details>' : ''));
  }
  function policyHtml(a) {
    const P = K.POLICIES || []; const cat = P.find((x) => x.k === S.pcat) || P[0]; if (!cat) return '';
    return card('🏛 ' + tx('Policy changes'), '<div class="small muted">' + tx('Introduce a policy change in the chosen country. Players see it in their news and viewers see it under Shocks & policies.') + '</div><div class="row" style="flex-wrap:wrap;gap:6px;margin:8px 0">' + P.map((x) => '<button class="btn sm ' + (x.k === cat.k ? '' : 'alt') + '" data-do="pcat" data-k="' + x.k + '">' + tx(x.name) + '</button>').join('') + '</div><div class="pol">' + cat.opts.map((t, i) => '<div class="polrow"><div class="small grow">' + tx(t) + '</div>' + btn('Introduce', { do: 'cmd', op: 'policy', cat: cat.k, opt: i, country: S.aCountry, confirm: 'Introduce this policy change now?' }, 'sm alt') + '</div>').join('') + '</div>' + (a.countries[S.aCountry] && (a.countries[S.aCountry].policyLog || []).length ? '<div class="small muted">' + a.countries[S.aCountry].policyLog.slice(-5).reverse().map((p) => dayLabel(p.d) + ': ' + tx(p.t)).join('<br>') + '</div>' : ''));
  }
  H.pcat = (b) => { S.pcat = b.dataset.k; render(); };
  // add time to the simulation, before or after it ends
  function timeCard(a) {
    const ph = a.clock.phase; const left = a.clock.timeLeft != null ? Math.max(0, a.clock.timeLeft) : null;
    const quick = [[30, '+30 min'], [60, '+1 hour'], [180, '+3 hours'], [1440, '+1 day']].map(([m, l]) => btn(l, { do: 'cmd', op: 'extend', minutes: m }, 'sm ' + (ph === 'ended' ? 'gold' : 'alt'))).join('');
    return '<details class="card cc"' + (ph === 'ended' ? ' open' : '') + '><summary><h2>⏱ ' + tx(ph === 'ended' ? 'The simulation has ended: add time to continue' : 'Add time') + '</h2>' + (left != null && ph !== 'ended' ? '<span class="small muted">' + tx('{m} minutes left', { m: Math.round(left / 60000) }) + '</span>' : '') + '</summary><div class="row" style="flex-wrap:wrap;gap:6px">' + quick + '</div><form data-op="extend" class="row" style="margin-top:8px"><div class="grow">' + inp('minutes', 'Or add minutes', 120, 'number', 'ext2') + '</div>' + btn(ph === 'ended' ? 'Continue the simulation' : 'Add time', { do: 'cmd' }, 'gold') + '</form>' + (left != null ? btn('Remove time limit', { do: 'cmd', op: 'unlimited', confirm: 'Run the simulation with no time limit?' }, 'alt sm') : '') + '<div class="small muted" style="margin-top:6px">' + tx('Players keep everything they have. When time is added after the end, the simulation simply continues.') + '</div></details>';
  }
  H.ipcat = (b) => { S.ipcat = b.dataset.k; render(); };

  // ============================================================ ONLINE THROUGH FIREBASE (administrator's device runs the game)
  const CL = MODE === 'cloud' ? window.UchumikaCloud.init(E) : null; let enterWatchCloud = null;
  let cloudBoot = null;
  if (MODE === 'cloud') {
    const err = (e) => { const c = (e && e.code) || ''; const map = { 'auth/invalid-credential': 'Wrong email or password.', 'auth/wrong-password': 'Wrong email or password.', 'auth/user-not-found': 'Wrong email or password.', 'auth/invalid-email': 'Enter a valid email address.', 'auth/email-already-in-use': 'An account with this email already exists. Sign in, or tap "Forgot password?".', 'auth/weak-password': 'Use at least 8 characters.', 'auth/too-many-requests': 'Too many attempts. Wait a minute.', 'auth/network-request-failed': 'No internet connection. Check Wi-Fi or mobile data.', 'auth/operation-not-allowed': 'This sign-in method is not switched on in Firebase yet.', 'auth/requires-recent-login': 'Your current password is wrong.', PERMISSION_DENIED: 'Not allowed. Sign in again as an administrator.' }; const k = Object.keys(map).find((x) => c === x || String(e && e.message).includes(x)); toast(T(k ? map[k] : ((e && e.message) || 'Request failed')), true); };
    // --- screens
    XS.adminSignup = () => '<div class="login">' + brand('Administrator account', 'Uchumika Simulation') + card('', '<form data-do="cSignup"><p class="small muted">' + tx('Use the email address the main administrator added for you. We send a link to confirm the email.') + '</p>' + inp('name', 'Full name', '', 'text', 'su-n') + inp('email', 'Email', '', 'email', 'su-e', ' autocomplete="username"') + '<label>' + tx('New password (8+ characters)') + '</label><input name="password" type="password" autocomplete="new-password"><label>' + tx('Repeat new password') + '</label><input name="password2" type="password" autocomplete="new-password"><button class="btn block gold">' + tx('Create account') + '</button></form>') + '<a href="#" data-do="goAdmin" class="small">' + tx('Back') + '</a></div>';
    XS.verify = () => '<div class="login">' + brand('Confirm your email', 'Uchumika Simulation') + card('', '<p>' + tx('We sent a confirmation link to {e}. Open that email, tap the link, then come back and tap "I have confirmed".', { e: (CL.user() || {}).email || '' }) + '</p><p class="small muted">' + tx('Check the Spam or Promotions folder if you cannot find it.') + '</p><button class="btn block gold" data-do="cVerified">' + tx('I have confirmed') + '</button><div style="height:8px"></div><button class="btn block alt" data-do="cResend">' + tx('Send the link again') + '</button>') + '<a href="#" data-do="cSignOut" class="small">' + tx('Sign out') + '</a></div>';
    XS.cForgot = () => '<div class="login">' + brand('New password', 'Uchumika Simulation') + card('', '<form data-do="cReset"><p class="small muted">' + tx('Enter your administrator email. We email you a link to set a new password.') + '</p>' + inp('email', 'Email', '', 'email', 'cf-e', ' autocomplete="username"') + '<button class="btn block">' + tx('Send the link') + '</button></form>') + '<a href="#" data-do="goAdmin" class="small">' + tx('Back') + '</a></div>';
    // --- administrator sign-in
    H.adminLogin = async (f) => { const o = vals(f); try { await CL.signIn(o.email, o.password); await afterAdminSignIn(); } catch (e) { err(e); } };
    H.goForgot = () => go('cForgot');
    H.cReset = async (f) => { try { await CL.resetPassword(vals(f).email); toast(T('We emailed you a link to set a new password.')); go('adminLogin'); } catch (e) { err(e); } };
    H.goSignup = () => go('adminSignup');
    H.cSignup = async (f) => { const o = vals(f); if (o.password !== o.password2) { toast(T('The new passwords do not match.'), true); return; } try { await CL.createAccount(o.email, o.password, o.name); go('verify'); } catch (e) { err(e); } };
    H.cResend = async () => { try { await CL.resendVerification(); toast(T('Sent')); } catch (e) { err(e); } };
    H.cVerified = async () => { await afterAdminSignIn(); };
    const refresh0 = H.refresh; H.refresh = () => { try { if (S.host) CL.save(S.host); } catch (e) { /* ignore */ } refresh0(); };
    H.cSignOut = H.logout = async () => { store.del('cloud_hosting'); if (S.host) { CL.stopHost(S.host); S.host = null; } await CL.signOut(); go('landing'); };
    async function afterAdminSignIn() {
      const st = await CL.adminStatus();
      if (st === 'verify') { go('verify'); return; }
      if (st === 'denied') { toast(T('This email is not an administrator yet. Ask the main administrator to add it.'), true); await CL.signOut(); go('adminLogin'); return; }
      if (st === 'ok') {
        await CL.refreshToken(); const last = store.get('cloud_hosting');
        // after the app or phone restarts, carry on running the simulation this device was running
        if (last) { try { const h = await CL.hostInfo(last); const fresh = h && h.dev && h.dev !== CL.deviceId && Date.now() - (h.at || 0) < 25000; if (!fresh && h !== undefined) { toast(T('Resuming your simulation…')); await openGame(last); if (S.host) return; } } catch (e) { /* fall back to the list */ } }
        loadGames();
      }
    }
    loadGames = async () => {
      try {
        const me = CL.me(); S.me = { email: me.email, name: me.name, owner: me.owner, smtpEnv: true };
        S.games = (await CL.myGames()).map((g) => Object.assign({ pending: 0, joined: 0, countries: [] }, g));
        if (me.owner) { const list = await CL.listAdmins(); S.admins = [{ email: me.email, name: me.name, owner: true, games: S.games.filter((g) => g.mine).length }].concat(list.map((a) => ({ email: a.email, name: a.name, owner: false, games: S.games.filter((g) => g.owner === a.email).length }))); } else S.admins = null;
        go('games');
      } catch (e) { err(e); go('adminLogin'); }
    };
    H.addAdmin = async (f) => { const o = vals(f); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(o.email || '').trim())) { toast(T('Enter a valid email address.'), true); return; } try { await CL.addAdmin(o.email, o.name); toast(T('Added. Ask {e} to open the app, tap Administrator, then "Create an administrator account" with this email.', { e: o.email.trim() })); loadGames(); } catch (e) { err(e); } };
    H.removeAdmin = async (b) => { if (!ask(T('Remove {e} as administrator? They can no longer sign in. Their simulations stay, and you can still open them.', { e: b.dataset.email }))) return; try { await CL.removeAdmin(b.dataset.email); toast(T('Administrator removed')); loadGames(); } catch (e) { err(e); } };
    H.cDelete = async (f) => { if (!ask(T('Delete your administrator account? This cannot be undone.'))) return; try { await CL.deleteAccount(vals(f).password); toast(T('Your account was deleted.')); go('landing'); } catch (e) { err(e); } };
    H.changePw = async (f) => { const o = vals(f); if (o.password !== o.password2) { toast(T('The new passwords do not match.'), true); return; } if (String(o.password).length < 8) { toast(T('Use at least 8 characters.'), true); return; } try { await CL.changePassword(o.old, o.password); toast(T('Password changed')); f.reset(); } catch (e) { err(e); } };
    // --- games
    const clampN = (v, a, b, d) => { const n = Number(v); return isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
    H.createGame = async (f) => {
      const o = vals(f); const n = clampN(o.nCountries, 1, 5, 2); const cids = ['A', 'B', 'C', 'D', 'E'].slice(0, n);
      const name = String(o.name || o.title || '').trim().slice(0, 40); if (!name) { toast(T('Enter a simulation name.'), true); return; }
      const countries = cids.map((c, i) => ({ name: String(o['cname' + i] || '').trim().slice(0, 30) || DEFAULT_NAMES[i], currency: String(o['ccur' + i] || 'TZS' + c).toUpperCase().slice(0, 6), key: String(o['ckey' + i] || '').trim().toUpperCase().slice(0, 20) || randKey(), endow: o['cend' + i], maxPlayers: clampN(o['cmax' + i], 0, 1000, 30), ai: clampN(o['cai' + i], 0, 1000, 0) }));
      if (new Set(countries.map((c) => c.name.toLowerCase())).size !== countries.length) { toast(T('Country names must be different.'), true); return; }
      const spd = clampN(o.secPerDay, 1, 60, 2.5); let durationMin = o.timeMode === 'unlimited' ? 0 : clampN(o.durationMin, 0, 1e7, 300); if (durationMin > 0 && durationMin < 10) durationMin = 10;
      const cfg = { maxPerCountry: 30, aiPerCountry: 0, durationMin, minutesPerYear: spd * 6, secPerDay: spd, setupMinutes: clampN(o.setupMinutes, 0.5, 60, 5), startCash: clampN(o.startCash, 100000, 1e12, 5000000), approve: o.approve !== false, deathMode: o.deathMode === 'revive' ? 'revive' : 'heir', startEdu: ['none', 'psle', 'csee'].includes(o.startEdu) ? o.startEdu : 'none', temptations: !!o.temptations, autopilot: !!o.autopilot, whitelist: !!o.whitelist, citizenSupply: o.citizenSupply !== false, allowReset: !!o.allowReset, viewers: ['off', 'open', 'approve'].includes(o.viewers) ? o.viewers : 'off', aiUntil: clampN(o.aiUntil, 0, 100000, 7), govProvide: o.govProvide || [], autoNames: !!o.autoNames, aiAuto: !!o.aiAuto };
      const invited = String(o.invited || '').split(/[\n,;\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)).map((email) => ({ email }));
      try { const gid = await CL.createGame({ title: String(o.title || name).slice(0, 80), name, nCountries: n, countries, cfg, invited, names: namesFrom(o, cids) }); toast(T('Simulation created')); S.wiz = null; openGame(gid); } catch (e) { err(e); }
    };
    let viewT = 0;
    function refreshAdmin(force) { if (!S.host || S.screen !== 'console') return; const now = Date.now(); if (!force && now - viewT < 900) return; viewT = now; S.admin = CL.adminView(S.host); render(); }
    async function keepAwake() { try { if (navigator.wakeLock && S.host && document.visibilityState === 'visible') S.wake = await navigator.wakeLock.request('screen'); } catch (e) { /* not supported */ } }
    document.addEventListener('visibilitychange', () => { if (S.host) { if (document.visibilityState === 'visible') keepAwake(); else CL.save(S.host); } });
    openGame = async (gid) => {
      try {
        const h = await CL.hostInfo(gid);
        if (h && h.dev && h.dev !== CL.deviceId && Date.now() - (h.at || 0) < 25000 && !ask(T('This simulation is open on another device. Move it to this device? (The other device stops running it.)'))) return;
        go('boot');
        if (S.host) { CL.stopHost(S.host); S.host = null; }
        S.host = await CL.host(gid, { onChange: () => refreshAdmin(false), onRequests: (list) => { if (list.length > (S.lastReqN || 0)) toast(T('New request to join')); S.lastReqN = list.length; refreshAdmin(true); }, onLost: () => { S.host = null; toast(T('This simulation was opened on another device.'), true); loadGames(); } });
        S.gameId = gid; store.set('cloud_hosting', gid); S.atab = S.host.g.phase === 'lobby' ? 'lobby' : 'overview'; S.admin = CL.adminView(S.host); S.screen = 'console'; render(); keepAwake();
      } catch (e) { store.del('cloud_hosting'); err(e); loadGames(); }
    };
    H.backGames = () => { if (S.host && S.host.g && S.host.g.phase === 'running' && !ask(T('Go back to your simulations? This simulation pauses for everyone until you open it again on this or another device.'))) return; store.del('cloud_hosting'); if (S.host) { CL.stopHost(S.host); S.host = null; } S.admin = null; loadGames(); };
    H.deleteGame = async (b) => { if (!ask(T('Delete this simulation for good? All its players, companies and results are removed. This cannot be undone.'))) return; try { if (S.host && S.host.gid === b.dataset.id) { CL.stopHost(S.host); S.host = null; } await CL.deleteGame(b.dataset.id, b.dataset.owner || null); toast(T('Simulation deleted')); } catch (e) { toast(T('Failed') + ': ' + (e.message || e.code || ''), true); } loadGames(); };
    adminCmd = async (a) => {
      if (!S.host) return { ok: false };
      if (a.op === 'approveMode') { S.host.g.cfg.approve = !!a.on; CL.save(S.host); refreshAdmin(true); toast(T(a.on ? 'New players need your approval' : 'Players join without approval')); return { ok: true }; }
      const r = CL.adminAct(S.host, a); refreshAdmin(true); toast(T(r.msg || 'Done', r.p), !r.ok); return r;
    };
    H.joinReq = async (b) => { if (b.dataset.confirm && !ask(T(b.dataset.confirm))) return; const r = await CL.decide(S.host, b.dataset.id, !!b.dataset.accept); toast(T(r.msg), !r.ok); refreshAdmin(true); };
    H.viewAs = (b) => { if (!S.host) return; S.view = CL.viewOf(S.host, b.dataset.pid); S.readOnly = true; S.tab = 'home'; go('player'); };
    H.dl = (b) => { if (!S.host) return; const keep = S.demo; S.demo = { g: S.host.g }; S.csvText = demoCsv(b.dataset.what); S.demo = keep; render(); };
    // --- players
    let offOpen = null;
    H.goJoin = () => { go('join'); S.openGames = null; render(); if (offOpen) offOpen(); offOpen = CL.watchOpen((list) => { const seen = {}; S.openMap = {}; S.openGames = list.map((g) => { let nm = g.name || '?'; while (seen[nm.toLowerCase()]) nm += ' *'; seen[nm.toLowerCase()] = 1; S.openMap[nm] = g; return { name: nm, title: g.title + (g.hostAt && Date.now() - g.hostAt > 60000 ? ' · ' + T('administrator offline') : ''), phase: g.phase, countries: g.countries }; }); if (!S.pick && S.openGames.length) S.pick = { game: S.openGames[0].name, country: '' }; render(); }); };
    H.refreshGames = () => H.goJoin();
    H.join = async (f) => {
      const o = vals(f); LANG = o.lang; store.set('ecosim_lang', LANG); store.set('uc_last', JSON.stringify({ game: o.game, country: o.country, name: o.name, email: o.email, phone: o.phone }));
      const g = (S.openMap || {})[o.game]; if (!g) { toast(T('No open simulation with that name.'), true); return; }
      const c = g.countries.find((x) => x.name === o.country); if (!c) { toast(T('That country is not in this simulation.'), true); return; }
      const phone = String(o.phone || '').replace(/[^0-9+]/g, ''); if (!/^\+?[0-9]{9,15}$/.test(phone)) { toast(T('Enter your mobile number, for example 0712345678 or +255712345678.'), true); return; }
      if (!String(o.name || '').trim()) { toast(T('Enter your full name.'), true); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(o.email || '').trim())) { toast(T('Enter a valid email address.'), true); return; }
      if (!/^[0-9]{4,6}$/.test(String(o.pin || '').trim())) { toast(T('Choose a PIN of 4 to 6 digits.'), true); return; }
      try {
        if (CL.user() && !CL.user().isAnonymous) await CL.signOut();
        await CL.requestJoin(g.gid, { name: o.name, email: o.email, phone, lang: o.lang, country: c.id, key: o.key, pin: String(o.pin).trim() });
        if (offOpen) { offOpen(); offOpen = null; }
        S.pendingJoin = { gid: g.gid, countryName: c.name }; store.set('cloud_pending', JSON.stringify(S.pendingJoin)); go('waiting'); watchJoin();
      } catch (e) { err(e); }
    };
    let offReq = null;
    function watchJoin() {
      if (offReq) offReq(); const pj = S.pendingJoin;
      offReq = CL.watchRequest(pj.gid, (r) => {
        if (!r) return;
        if (r.status === 'approved') { if (offReq) offReq(); offReq = null; store.del('cloud_pending'); if (pj.viewer) enterWatchCloud(pj.gid); else enterGame(pj.gid); }
        else if (r.status === 'rejected') { pj.rejected = true; pj.reason = r.reason; store.del('cloud_pending'); render(); }
      });
    }
    H.cancelJoin = () => { if (offReq) { offReq(); offReq = null; } store.del('cloud_pending'); S.pendingJoin = null; go('landing'); };
    let offView = null, lastHost = 0, hostSeenAt = Date.now();
    function enterGame(gid) {
      store.set('cloud_game', gid); S.playGid = gid; if (offView) offView();
      go('boot');
      offView = CL.watchView(gid, (v, kind, val) => {
        if (kind === 'host') { if (val !== lastHost) { lastHost = val; hostSeenAt = Date.now(); S.hostOff = false; renderConn(); } return; }
        if (kind === 'gone') { toast(T('You are no longer in this simulation.'), true); store.del('cloud_game'); offView(); offView = null; go('landing'); return; }
        S.view = v; if (v.me && v.me.lang && LANG !== v.me.lang) { LANG = v.me.lang; store.set('ecosim_lang', LANG); } if (S.screen !== 'player') S.screen = 'player'; render();
      }, (r) => { const cb = waiting[r.id]; delete waiting[r.id]; if (cb) cb(r); else if (late[r.id]) { delete late[r.id]; toast(T(r.msg || (r.ok ? 'Done' : 'Failed'), r.p), !r.ok); } });
    }
    setInterval(() => { if (S.playGid && S.screen === 'player' && !S.readOnly) { const off = Date.now() - hostSeenAt > 30000; if (off !== S.hostOff) { S.hostOff = off; renderConn(); } } }, 5000);
    renderConn = () => { let b = document.querySelector('.conn'); if (!S.hostOff) { if (b) b.remove(); return; } if (!b) { b = document.createElement('div'); b.className = 'conn'; document.body.appendChild(b); } b.textContent = T("The administrator's device is offline. The simulation continues when it comes back."); };
    act = (a) => new Promise((resolve) => {
      if (S.readOnly) { resolve({ ok: false, msg: 'Read-only view' }); return; }
      const id = Date.now().toString(36) + (++reqId); waiting[id] = resolve;
      toast(T('Sending…'));
      if (!navigator.onLine) { delete waiting[id]; resolve({ ok: false, msg: 'No internet connection. Check Wi-Fi or mobile data.' }); return; }
      CL.sendAction(S.playGid, id, a).catch(() => { delete waiting[id]; resolve({ ok: false, msg: 'No internet connection. Check Wi-Fi or mobile data.' }); });
      setTimeout(() => { if (waiting[id]) { delete waiting[id]; late[id] = 1; resolve({ ok: false, msg: S.hostOff ? "The administrator's device is offline. Your action will run when it comes back." : "Not confirmed yet: the administrator's device is busy. Your action will run when it answers; do not press again." }); } }, 20000);
    }).then((r) => { toast(T(r.msg || (r.ok ? 'Done' : 'Failed'), r.p), !r.ok); return r; });
    H.leaveGame = () => { if (!ask(T('Sign out of this simulation on this phone? Your progress is kept. To return, choose Player, pick this simulation and sign in with the same email and PIN.'))) return; if (offView) offView(); offView = null; store.del('cloud_game'); store.del('cloud_pending'); S.playGid = null; S.view = null; CL.signOut().catch(() => {}); go('landing'); };
    // --- viewers (cloud)
    H.goViewer = () => { go('viewerJoin'); S.openGames = null; render(); if (offOpen) offOpen(); offOpen = CL.watchOpen((list) => { const seen = {}; S.openMap = {}; S.openGames = list.map((g) => { let nm = g.name || '?'; while (seen[nm.toLowerCase()]) nm += ' *'; seen[nm.toLowerCase()] = 1; S.openMap[nm] = g; return { name: nm, title: g.title, phase: g.phase, viewers: g.viewers, countries: g.countries }; }); render(); }); };
    H.viewerJoin = async (f) => {
      const o = vals(f); const e = viewerChecks(o); if (e) { toast(T(e), true); return; }
      const g = (S.openMap || {})[o.game]; if (!g) { toast(T('No open simulation with that name.'), true); return; }
      try {
        if (CL.user() && !CL.user().isAnonymous) await CL.signOut();
        await CL.requestViewer(g.gid, { name: o.name, email: o.email, phone: o.phone, lang: LANG, password: o.password });
        if (offOpen) { offOpen(); offOpen = null; }
        S.pendingJoin = { gid: g.gid, countryName: T('viewer'), viewer: true }; store.set('cloud_pending', JSON.stringify(S.pendingJoin)); go('waiting'); watchJoin();
      } catch (er) { err(er); }
    };
    enterWatchCloud = (gid) => {
      store.set('cloud_watch', gid); S.playGid = gid; if (offView) offView(); go('boot');
      offView = CL.watchView(gid, (v, kind, val) => {
        if (kind === 'host') { if (val !== lastHost) { lastHost = val; hostSeenAt = Date.now(); S.hostOff = false; renderConn(); } return; }
        if (kind === 'gone') { toast(T('Viewing is closed for this simulation.'), true); store.del('cloud_watch'); offView(); offView = null; go('landing'); return; }
        if (!v) return; S.watch = v; if (S.screen !== 'watch') S.screen = 'watch'; render();
      }, () => {});
    };
    sendFocus = (pid) => { if (S.playGid) CL.sendAction(S.playGid, Date.now().toString(36), { type: 'focus', pid: pid || null }).catch(() => {}); };
    H.viewerOut = () => { if (offView) offView(); offView = null; store.del('cloud_watch'); store.del('cloud_pending'); S.playGid = null; S.watch = null; CL.signOut().catch(() => {}); go('landing'); };
    cloudBoot = async () => {
      go('boot'); const u = await CL.ready();
      const cg = store.get('cloud_game'), cp = store.get('cloud_pending');
      if (u && !u.isAnonymous) { await afterAdminSignIn(); if (S.screen !== 'boot') return; }
      if (u && u.isAnonymous && cg && await CL.isMember(cg)) { enterGame(cg); return; }
      const cw = store.get('cloud_watch'); if (u && u.isAnonymous && cw && await CL.isMember(cw)) { enterWatchCloud(cw); return; }
      if (u && u.isAnonymous && cp) { try { S.pendingJoin = JSON.parse(cp); go('waiting'); watchJoin(); return; } catch (e) { store.del('cloud_pending'); } }
      go('landing');
    };
  }

  // ============================================================ boot
  let boot = async function () {
    if (cloudBoot) return cloudBoot();
    if (MODE === 'demo') { go('demoStart'); return; }
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { /* optional */ });
    const q = new URLSearchParams(location.search); const pt = store.get('ecosim_player'), at = store.get('ecosim_admin');
    try { const st = await http('GET', '/api/status'); S.needsSetup = st.needsSetup; } catch (e) { /* offline */ }
    if (q.get('game')) { go('join'); loadOpenGames(); return; }
    if (location.hash === '#admin') { if (at) loadGames(); else go('adminLogin'); return; }
    const pj = store.get('ecosim_pending'); if (pj && !pt) { try { S.pendingJoin = JSON.parse(pj); go('waiting'); pollJoin(); return; } catch (e) { store.del('ecosim_pending'); } }
    if (pt) { S.screen = 'boot'; render(); connect(pt); return; }
    const vt = store.get('ecosim_viewer'); if (vt) { S.screen = 'boot'; render(); connect(vt); return; }
    if (at) { loadGames(); return; }
    go('landing');
  }
  setInterval(() => {
    const v = S.screen === 'player' ? S.view : S.screen === 'console' ? S.admin : null; if (!v || !v.clock) return; const c = v.clock;
    if (c.phase === 'setup') { c.setupLeft = Math.max(0, c.setupLeft - 1000); const el = app.querySelector('.top .clock b'); if (el) el.textContent = dur(c.setupLeft); }
    else if (c.phase === 'running' && c.timeLeft != null) { c.timeLeft = Math.max(0, c.timeLeft - 1000); const el = app.querySelector('.top .clock .tl'); if (el) el.textContent = dur(c.timeLeft) + ' ' + T('left'); }
  }, 1000);
  boot();
})();
