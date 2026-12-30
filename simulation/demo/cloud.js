/* Uchumika Simulation – online play through Firebase.
 * The administrator's device (phone app or computer browser) runs the economy itself and is the "host".
 * Firebase Realtime Database only carries messages between the host and the players' phones:
 *   sim/open/{gid}            public list of games with places left (no passwords)
 *   sim/games/{gid}/meta      title, owner, settings            (game administrator)
 *   sim/games/{gid}/keys      country passwords                 (game administrator)
 *   sim/games/{gid}/state     saved economy, compressed         (game administrator)
 *   sim/games/{gid}/host      which device runs the game + heartbeat
 *   sim/games/{gid}/requests/{uid}  join requests               (the player writes, the host answers)
 *   sim/games/{gid}/members/{uid}   player number of an accepted player
 *   sim/games/{gid}/actions/{uid}   player decisions waiting for the host
 *   sim/games/{gid}/views/{uid}     what each player's phone shows, one text per section
 *   sim/admins/{email}        other administrators (main administrator only)
 *   sim/index/{gid}, sim/adminGames/{uid}/{gid}   game lists for administrators
 * Administrators sign in with Firebase e-mail/password (verified e-mail); players sign in anonymously.
 */
(function () {
  'use strict';
  const W = typeof window !== 'undefined' ? window : globalThis;
  const C = {};
  let db = null, auth = null, E = null;
  const ek = (e) => String(e || '').trim().toLowerCase().replace(/\./g, ',');
  const R = (p) => db.ref('sim/' + p);
  let FBNS = null;
  const TS = () => (FBNS && FBNS.database && FBNS.database.ServerValue ? FBNS.database.ServerValue.TIMESTAMP : Date.now());
  const devId = (() => { let d = null; try { d = W.localStorage.getItem('uchumika_device'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 10); W.localStorage.setItem('uchumika_device', d); } } catch (e) { d = 'd' + Math.random().toString(36).slice(2, 10); } return d; })();
  C.deviceId = devId;

  C.available = () => !!(W.UCHUMIKA_FIREBASE && W.UCHUMIKA_FIREBASE.apiKey);
  C.init = (engine, fb) => {
    E = engine;
    const F = fb || W.firebase; FBNS = F;
    if (!F.apps || !F.apps.length) F.initializeApp(W.UCHUMIKA_FIREBASE);
    auth = F.auth(); db = F.database();
    return C;
  };
  C._use = (fakeDb, fakeAuth, engine) => { db = fakeDb; auth = fakeAuth; E = engine; return C; }; // for tests

  // ------------------------------------------------------------ accounts
  C.user = () => auth.currentUser;
  C.ready = () => new Promise((res) => { const off = auth.onAuthStateChanged((u) => { off && off(); res(u); }); });
  // The main administrator's email is kept in the database at sim/config/owner (set once in the Firebase console).
  C.owner = null;
  C.loadOwner = async () => { try { const s = await R('config/owner').once('value'); C.owner = String(s.val() || '').trim().toLowerCase() || null; } catch (e) { /* offline */ } return C.owner; };
  C.isOwnerEmail = (e) => !!C.owner && String(e || '').toLowerCase() === C.owner;
  C.signIn = (email, pw) => auth.signInWithEmailAndPassword(String(email).trim(), pw);
  C.createAccount = async (email, pw, name) => {
    const cred = await auth.createUserWithEmailAndPassword(String(email).trim(), pw);
    if (name && cred.user.updateProfile) await cred.user.updateProfile({ displayName: name });
    await cred.user.sendEmailVerification(); return cred.user;
  };
  C.resendVerification = () => auth.currentUser && auth.currentUser.sendEmailVerification();
  C.resetPassword = (email) => auth.sendPasswordResetEmail(String(email).trim());
  C.changePassword = async (oldPw, newPw) => {
    const u = auth.currentUser; const F = FBNS;
    await u.reauthenticateWithCredential(F.auth.EmailAuthProvider.credential(u.email, oldPw)); await u.updatePassword(newPw);
  };
  C.signOut = () => auth.signOut();
  C.deleteAccount = async (pw) => { const u = auth.currentUser; if (pw) await u.reauthenticateWithCredential(FBNS.auth.EmailAuthProvider.credential(u.email, pw)); await u.delete(); };
  C.anon = async () => { if (auth.currentUser) return auth.currentUser; const c = await auth.signInAnonymously(); return c.user; };
  // 'ok' | 'verify' | 'denied' | 'none'
  C.adminStatus = async () => {
    const u = auth.currentUser; if (!u || u.isAnonymous || !u.email) return 'none';
    if (u.reload) { try { await u.reload(); } catch (e) { /* offline */ } }
    const v = auth.currentUser; if (!v.emailVerified) return 'verify';
    await C.loadOwner();
    if (C.isOwnerEmail(v.email)) return 'ok';
    try { const s = await R('admins/' + ek(v.email)).once('value'); return s.exists() ? 'ok' : 'denied'; } catch (e) { return 'denied'; }
  };
  C.me = () => { const u = auth.currentUser || {}; return { email: u.email, name: u.displayName || u.email, owner: C.isOwnerEmail(u.email), uid: u.uid }; };
  // fresh ID token so rules see email_verified = true right after verification
  C.refreshToken = async () => { if (auth.currentUser) { try { await auth.currentUser.getIdToken(true); } catch (e) { /* offline */ } } };

  // main administrator: other administrators
  C.listAdmins = async () => { const s = await R('admins').once('value'); const v = s.val() || {}; return Object.keys(v).map((k) => Object.assign({ email: k.replace(/,/g, '.') }, v[k])); };
  C.addAdmin = (email, name) => R('admins/' + ek(email)).set({ name: String(name || email).slice(0, 60), addedAt: TS(), addedBy: (auth.currentUser || {}).email || '' });
  C.removeAdmin = (email) => R('admins/' + ek(email)).remove();

  // ------------------------------------------------------------ saving the economy
  const strip = (k, v) => (k && k[0] === '_' ? undefined : v);
  async function pack(g) {
    const json = JSON.stringify(g, strip);
    if (typeof CompressionStream !== 'undefined') {
      try {
        const cs = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
        const buf = new Uint8Array(await new Response(cs).arrayBuffer()); let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        return { z: 'gzip', d: btoa(bin) };
      } catch (e) { /* fall back */ }
    }
    return { z: 'none', d: json };
  }
  async function unpack(o) {
    if (!o) return null;
    if (o.z === 'gzip') { const bin = atob(o.d); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const ds = new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip')); return JSON.parse(await new Response(ds).text()); }
    return JSON.parse(o.d);
  }
  C._pack = pack; C._unpack = unpack;

  // ------------------------------------------------------------ games (administrator)
  function summary(g, ownerEmail) {
    return { id: g.id, title: g.title, name: g.name, phase: g.phase, day: g.day || 0, createdAt: g.createdAt, owner: ownerEmail || g.owner || '', joined: Object.values(g.players).filter((p) => !p.isBot && !p.removed).length, countries: g.cids.map((c) => ({ id: c, name: g.countries[c].name, key: g.countries[c].key, currency: g.countries[c].currency })) };
  }
  function openInfo(g, pending, hostAt) {
    const countries = {}; g.cids.forEach((c) => { const C0 = g.countries[c]; const joined = C0.pop.filter((id) => g.players[id] && !g.players[id].isBot && !g.players[id].removed).length; const max = C0.maxPlayers != null ? C0.maxPlayers : g.cfg.maxPerCountry; countries[c] = { name: C0.name, currency: C0.currency, joined, max, left: Math.max(0, max - joined), pending: (pending || {})[c] || 0 }; });
    return { name: g.name, title: g.title, phase: g.phase, countries, viewers: g.cfg.viewers || 'off', hostAt: hostAt || TS() };
  }
  C.myGames = async () => {
    const me = C.me(); let ids;
    if (me.owner) { const s = await R('index').once('value'); ids = s.val() || {}; }
    else { const s = await R('adminGames/' + me.uid).once('value'); ids = s.val() || {}; }
    return Object.keys(ids).map((k) => Object.assign({ id: k, mine: ids[k].ownerUid === me.uid }, ids[k])).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  };
  C.createGame = async (spec) => {
    const me = C.me(); const gid = R('games').push().key;
    const g = E.createGame(Object.assign({ id: gid }, spec)); g.owner = me.email;
    const sum = summary(g, me.email);
    const up = {};
    up['games/' + gid + '/meta'] = { title: g.title, name: g.name, ownerUid: me.uid, ownerEmail: me.email, createdAt: TS() };
    up['games/' + gid + '/keys'] = g.cids.reduce((a, c) => ((a[c] = g.countries[c].key), a), {});
    up['games/' + gid + '/state'] = await pack(g);
    up['index/' + gid] = Object.assign({}, sum, { ownerUid: me.uid, createdAt: Date.now() });
    up['adminGames/' + me.uid + '/' + gid] = Object.assign({}, sum, { ownerUid: me.uid, createdAt: Date.now() });
    up['open/' + gid] = openInfo(g, {}, 0);
    await db.ref('sim').update(up);
    return gid;
  };
  C.deleteGame = async (gid, ownerUid) => {
    const up = {}; up['games/' + gid] = null; up['open/' + gid] = null; up['index/' + gid] = null; up['adminGames/' + (ownerUid || C.me().uid) + '/' + gid] = null;
    await db.ref('sim').update(up);
  };
  C.hostInfo = async (gid) => { const s = await R('games/' + gid + '/host').once('value'); return s.val(); };

  // ------------------------------------------------------------ hosting a game on this device
  // hooks: onChange() after anything changes, onRequests(list), onLost(reason)
  // Timers for the host. In a background browser tab (a minimised computer window) normal timers slow to once a minute,
  // so a small worker thread drives them when the browser allows it.
  const TK = { subs: new Set(), w: null, iv: null };
  function tkStart() { if (TK.w || TK.iv) return; try { if (typeof W.Worker === 'function' && W.Blob && W.URL && W.document) { TK.w = new W.Worker(W.URL.createObjectURL(new W.Blob(['setInterval(function(){postMessage(0)},250)'], { type: 'text/javascript' }))); TK.w.onmessage = () => TK.subs.forEach((f) => f()); return; } } catch (e) { TK.w = null; } TK.iv = setInterval(() => TK.subs.forEach((f) => f()), 250); }
  function tkStop() { if (TK.subs.size) return; if (TK.w) { TK.w.terminate(); TK.w = null; } if (TK.iv) { clearInterval(TK.iv); TK.iv = null; } }
  function every(fn, ms) { let last = Date.now(); const f = () => { const n = Date.now(); if (n - last >= ms) { last = n; try { fn(); } catch (e) { /* keep running */ } } }; TK.subs.add(f); tkStart(); return f; }
  function cancel(f) { TK.subs.delete(f); tkStop(); }
  // On the Android app a native service keeps the simulation running when the screen is off or another app is open.
  function bg(on, title) { try { const B = W.Capacitor && W.Capacitor.Plugins && W.Capacitor.Plugins.Background; if (!B) return; if (on) B.start({ title: 'Uchumika Simulation: ' + (title || 'running'), text: 'This phone is running the simulation for the players. Stop it from the app.' }).catch(() => {}); else B.stop().catch(() => {}); } catch (e) { /* not in the app */ } }
  C.host = async (gid, hooks) => {
    const H = { gid, g: null, members: {}, uidOf: {}, lastSent: {}, requests: {}, timers: [], refs: [], dirty: true, hooks: hooks || {}, stopped: false };
    const s = await R('games/' + gid + '/state').once('value');
    H.g = await unpack(s.val()); if (!H.g) throw new Error('This simulation could not be loaded.');
    H.g.id = gid;
    // time when no device was running the simulation counts as a pause, so nobody loses days or simulation time
    { const now = Date.now(); const g = H.g; const dms = g.cfg.secPerDay ? g.cfg.secPerDay * 1000 : 2500; if (g.phase === 'running' && g.lastTickAt && now - g.lastTickAt > dms * 3) { const gap = now - g.lastTickAt - dms; if (g.endsAt) g.endsAt += gap; g.lastTickAt = now - dms; } if (g.phase === 'setup' && g.setupEndsAt && g.savedAt && now - g.savedAt > 10000) g.setupEndsAt += now - g.savedAt; }
    const ms = await R('games/' + gid + '/members').once('value'); H.members = ms.val() || {};
    Object.keys(H.members).forEach((uid) => { H.uidOf[H.members[uid]] = uid; });
    const meta = (await R('games/' + gid + '/meta').once('value')).val() || {}; H.ownerUid = meta.ownerUid;
    await R('games/' + gid + '/host').set({ dev: devId, at: TS(), by: C.me().email || '' });
    if (H.g.phase === 'running') H.g.lastTickAt = Date.now(); // no catch-up after the game was closed

    const hostRef = R('games/' + gid + '/host/dev');
    const onHost = (snap) => { if (!H.stopped && snap.val() && snap.val() !== devId) { C.stopHost(H, true); (H.hooks.onLost || (() => {}))('moved'); } };
    hostRef.on('value', onHost); H.refs.push([hostRef, 'value', onHost]);

    const reqRef = R('games/' + gid + '/requests');
    const onReq = (snap) => { H.requests = snap.val() || {}; processRequests(H); };
    reqRef.on('value', onReq); H.refs.push([reqRef, 'value', onReq]);

    const actRef = R('games/' + gid + '/actions');
    const onAct = (snap) => { const all = snap.val(); if (!all) return; processActions(H, all); };
    actRef.on('value', onAct); H.refs.push([actRef, 'value', onAct]);

    H.timers.push(every(() => { if (H.stopped) return; const k = E.advance(H.g, Date.now()); if (k || H.g.phase === 'setup') { H.dirty = true; (H.hooks.onChange || (() => {}))(); } if (H.g.phase !== H.lastPhase) { H.lastPhase = H.g.phase; C.save(H); } }, 500));
    H.timers.push(every(() => publish(H), 3000));
    H.timers.push(every(() => { if (!H.stopped) R('games/' + gid + '/host/at').set(TS()); R('open/' + gid + '/hostAt').set(TS()); }, 8000));
    H.timers.push(every(() => C.save(H), 30000));
    H.flush = () => { clearTimeout(H.flushT); H.flushT = setTimeout(() => publish(H), 250); };
    publish(H);
    bg(true, H.g.title || H.g.name);
    return H;
  };
  C.stopHost = (H, lost) => {
    if (!H || H.stopped) return; H.stopped = true; bg(false);
    H.timers.forEach((t) => cancel(t)); clearTimeout(H.flushT);
    H.refs.forEach(([ref, ev, fn]) => ref.off(ev, fn));
    if (!lost) { C.save(H); }
  };
  C.save = async (H) => {
    if (!H || !H.g) return;
    const g = H.g; g.savedAt = Date.now(); const sum = summary(g, g.owner);
    const up = {};
    up['games/' + H.gid + '/state'] = await pack(g);
    up['index/' + H.gid + '/phase'] = g.phase; up['index/' + H.gid + '/joined'] = sum.joined; up['index/' + H.gid + '/day'] = sum.day;
    if (H.ownerUid) { up['adminGames/' + H.ownerUid + '/' + H.gid + '/phase'] = g.phase; up['adminGames/' + H.ownerUid + '/' + H.gid + '/joined'] = sum.joined; }
    try { await db.ref('sim').update(up); } catch (e) { console.error('save', e); }
  };
  C.adminAct = (H, a) => { const r = E.adminAct(H.g, a, Date.now()); H.dirty = true; H.flush(); if (a.op === 'viewer') syncViewers(H); if (['start', 'pause', 'resume', 'end', 'extend'].includes(a.op)) C.save(H); return r; };
  C.adminView = (H) => { const v = E.adminView(H.g, Date.now()); v.requests = pendingList(H); return v; };
  C.viewOf = (H, pid) => E.viewFor(H.g, pid, Date.now());

  function pendingList(H) {
    const g = H.g; return Object.keys(H.requests).filter((u) => H.requests[u].status === 'pending' && !H.requests[u]._bad && H.requests[u].role !== 'viewer').map((u) => { const r = H.requests[u]; return { id: u, name: r.name, email: r.email, phone: r.phone, lang: r.lang, country: r.country, countryName: (g.countries[r.country] || {}).name || r.country, at: r.at, returning: Object.values(g.players).some((p) => !p.isBot && !p.removed && p.email === String(r.email).toLowerCase()) }; });
  }
  const humansIn = (g, c) => g.countries[c].pop.filter((id) => g.players[id] && !g.players[id].isBot && !g.players[id].removed).length;
  const maxIn = (g, c) => (g.countries[c].maxPlayers != null ? g.countries[c].maxPlayers : g.cfg.maxPerCountry);
  function reject(H, uid, reason) { H.requests[uid]._bad = true; R('games/' + H.gid + '/requests/' + uid).update({ status: 'rejected', reason }); }
  function processRequests(H) {
    const g = H.g; let auto = false;
    Object.keys(H.requests).forEach((uid) => {
      const r = H.requests[uid]; if (r.status !== 'pending' || r._seen === r.at) return; r._seen = r.at;
      if (r.role === 'viewer') { const x = E.viewerJoin(g, { email: r.email, name: r.name, phone: r.phone, pwH: r.pinH }); if (!x.ok) return reject(H, uid, x.msg); H.vreq = H.vreq || {}; H.vreq[uid] = x.v.id; if (x.v.status === 'ok') approveViewer(H, uid, x.v.id); else { H.dirty = true; (H.hooks.onChange || (() => {}))(); } return; }
      if (!g.countries[r.country]) return reject(H, uid, 'That country is not in this simulation.');
      if (String(r.key || '').trim().toUpperCase() !== g.countries[r.country].key) return reject(H, uid, 'Wrong country password.');
      if (g.cfg.whitelist && !(g.invited || []).some((x) => x.email === String(r.email).toLowerCase())) return reject(H, uid, 'This email is not on the class list. Ask the administrator.');
      const existing = Object.values(g.players).find((p) => !p.isBot && !p.removed && p.email === String(r.email).toLowerCase());
      if (existing && existing.pinH && r.pinH !== existing.pinH) return reject(H, uid, 'Wrong PIN for this email. Use the PIN you chose when you first joined, or ask the administrator.');
      if (H.members[uid] && g.players[H.members[uid]] && !g.players[H.members[uid]].removed && (!existing || existing.id === H.members[uid])) { R('games/' + H.gid + '/requests/' + uid + '/status').set('approved'); return; }
      if (existing && existing.pinH && r.pinH === existing.pinH) { C.decide(H, uid, true); auto = true; return; }
      if (!existing && humansIn(g, r.country) >= maxIn(g, r.country)) return reject(H, uid, 'This country is full.');
      if (g.cfg.approve === false) { C.decide(H, uid, true); auto = true; }
    });
    if (!auto) (H.hooks.onRequests || (() => {}))(pendingList(H));
    updateOpen(H);
  }
  function approveViewer(H, uid, vid) { H.members[uid] = 'v:' + vid; delete H.lastSent[uid]; const up = {}; up['members/' + uid] = 'v:' + vid; up['requests/' + uid + '/status'] = 'approved'; up['requests/' + uid + '/countryName'] = 'viewer'; R('games/' + H.gid).update(up); H.requests[uid].status = 'approved'; H.flush && H.flush(); }
  // after the administrator accepts or rejects a viewer
  function syncViewers(H) { const g = H.g; Object.keys(H.vreq || {}).forEach((uid) => { const v = (g.viewers || {})[H.vreq[uid]]; const r = H.requests[uid]; if (!v || !r || r.status !== 'pending') return; if (v.status === 'ok') approveViewer(H, uid, v.id); else if (v.status === 'rejected') reject(H, uid, 'The administrator did not accept you as a viewer.'); }); }
  C.decide = async (H, uid, accept) => {
    const r = H.requests[uid]; if (!r || r.status !== 'pending') return { ok: false, msg: 'This request was already handled.' };
    const g = H.g;
    if (!accept) { r.status = 'rejected'; await R('games/' + H.gid + '/requests/' + uid).update({ status: 'rejected', reason: 'The administrator did not accept your request.' }); (H.hooks.onRequests || (() => {}))(pendingList(H)); return { ok: true, msg: 'Request rejected' }; }
    let p = Object.values(g.players).find((x) => !x.isBot && !x.removed && x.email === String(r.email).toLowerCase());
    if (!p) {
      if (humansIn(g, r.country) >= maxIn(g, r.country)) return { ok: false, msg: 'This country is full.' };
      p = E.addPlayer(g, { email: String(r.email).toLowerCase(), name: String(r.name || '').slice(0, 40), phone: String(r.phone || '').slice(0, 20), country: r.country, lang: r.lang === 'sw' ? 'sw' : 'en', pinH: r.pinH || null });
      if (g.phase !== 'lobby') p.notes.unshift({ d: g.day, t: 'Welcome to {c}. You have {x} {cur}.', p: { c: g.countries[r.country].name, x: g.cfg.startCash.toLocaleString('en-US'), cur: g.countries[r.country].currency }, k: 'info' });
    }
    if (!p.pinH && r.pinH) p.pinH = r.pinH;
    const old = H.uidOf[p.id]; if (old && old !== uid) { delete H.members[old]; R('games/' + H.gid + '/members/' + old).remove(); }
    H.members[uid] = p.id; H.uidOf[p.id] = uid; r.status = 'approved'; delete H.lastSent[uid];
    const up = {}; up['members/' + uid] = p.id; up['requests/' + uid + '/status'] = 'approved'; up['requests/' + uid + '/countryName'] = g.countries[p.country].name;
    await R('games/' + H.gid).update(up);
    H.dirty = true; H.flush(); (H.hooks.onRequests || (() => {}))(pendingList(H)); (H.hooks.onChange || (() => {}))(); updateOpen(H);
    return { ok: true, msg: 'Player accepted' };
  };
  function updateOpen(H) {
    const pend = {}; Object.values(H.requests).forEach((r) => { if (r.status === 'pending' && !r._bad) pend[r.country] = (pend[r.country] || 0) + 1; });
    const o = openInfo(H.g, pend); const key = JSON.stringify(o.countries) + o.phase + o.viewers;
    if (key === H._openKey) return; H._openKey = key; R('open/' + H.gid).update({ name: o.name, title: o.title, phase: o.phase, countries: o.countries, viewers: o.viewers, hostAt: TS() });
  }
  function processActions(H, all) {
    const g = H.g; const up = {};
    Object.keys(all).forEach((uid) => {
      const pid = H.members[uid]; const list = all[uid] || {};
      Object.keys(list).sort().forEach((k) => {
        up['actions/' + uid + '/' + k] = null;
        const m = list[k]; if (!pid || !m || !m.a) return;
        if (String(pid).startsWith('v:')) { if (m.a.type === 'focus') { H.vfocus = H.vfocus || {}; H.vfocus[uid] = m.a.pid || null; delete H.lastSent[uid]; } up['views/' + uid + '/_r'] = JSON.stringify({ id: m.id, ok: true, msg: '' }); return; }
        let r; try { r = E.act(g, pid, m.a); } catch (e) { r = { ok: false, msg: 'Failed' }; }
        up['views/' + uid + '/_r'] = JSON.stringify({ id: m.id, ok: !!r.ok, msg: r.msg, p: r.p || null });
      });
    });
    if (Object.keys(up).length) { R('games/' + H.gid).update(up); H.dirty = true; H.flush(); (H.hooks.onChange || (() => {}))(); }
  }
  function publish(H) {
    if (H.stopped) return; const g = H.g; const now = Date.now(); const up = {};
    const uids = Object.keys(H.members); if (!uids.length) { updateOpen(H); return; }
    const cache = E.makeCache(g);
    uids.forEach((uid) => {
      const pid = H.members[uid]; const isV = String(pid).startsWith('v:'); const vw = isV ? (g.viewers || {})[pid.slice(2)] : null;
      const v = isV ? (vw && vw.status === 'ok' && (g.cfg.viewers || 'off') !== 'off' ? E.watchView(g, now, (H.vfocus || {})[uid], cache) : null) : E.viewFor(g, pid, now, cache); const last = H.lastSent[uid] || (H.lastSent[uid] = {});
      if (!v) { if (last._gone !== 1) { up['views/' + uid + '/_gone'] = '1'; last._gone = 1; } return; }
      Object.keys(v).forEach((k) => { const s = JSON.stringify(v[k] === undefined ? null : v[k]); if (last[k] !== s) { up['views/' + uid + '/' + k] = s; last[k] = s; } });
      Object.keys(last).forEach((k) => { if (k !== '_gone' && !(k in v)) { up['views/' + uid + '/' + k] = null; delete last[k]; } });
    });
    if (Object.keys(up).length) R('games/' + H.gid).update(up);
    updateOpen(H);
  }
  C._internals = { publish, processActions, processRequests, pendingList };

  // ------------------------------------------------------------ players
  C.watchOpen = (cb) => { const ref = R('open'); const fn = (s) => { const v = s.val() || {}; cb(Object.keys(v).filter((k) => v[k] && v[k].phase !== 'ended').map((k) => { const o = v[k]; return { gid: k, name: o.name, title: o.title, phase: o.phase, hostAt: o.hostAt, viewers: o.viewers || 'off', countries: Object.keys(o.countries || {}).map((c) => Object.assign({ id: c }, o.countries[c])) }; })); }; ref.on('value', fn); return () => ref.off('value', fn); };
  C.requestJoin = async (gid, info) => {
    const u = await C.anon();
    await R('games/' + gid + '/requests/' + u.uid).set({ name: String(info.name || '').trim().slice(0, 40), email: String(info.email || '').trim().toLowerCase().slice(0, 80), phone: String(info.phone || '').replace(/[^0-9+]/g, '').slice(0, 16), lang: info.lang === 'sw' ? 'sw' : 'en', country: info.country, key: String(info.key || '').trim().toUpperCase().slice(0, 20), pinH: info.pin ? E.pinHash(info.email, info.pin) : '', at: Date.now(), status: 'pending' });
    return u.uid;
  };
  C.requestViewer = async (gid, info) => {
    const u = await C.anon();
    await R('games/' + gid + '/requests/' + u.uid).set({ name: String(info.name || '').trim().slice(0, 40), email: String(info.email || '').trim().toLowerCase().slice(0, 80), phone: String(info.phone || '').replace(/[^0-9+]/g, '').slice(0, 16), lang: info.lang === 'sw' ? 'sw' : 'en', country: 'VIEW', key: 'VIEW', role: 'viewer', pinH: E.pinHash(String(info.email || '').trim().toLowerCase(), 'viewer:' + String(info.password || '')), at: Date.now(), status: 'pending' });
    return u.uid;
  };
  C.watchRequest = (gid, cb) => { const u = auth.currentUser; const ref = R('games/' + gid + '/requests/' + u.uid); const fn = (s) => cb(s.val()); ref.on('value', fn); return () => ref.off('value', fn); };
  C.isMember = async (gid) => { const u = auth.currentUser; if (!u) return false; try { const s = await R('games/' + gid + '/members/' + u.uid).once('value'); return s.exists(); } catch (e) { return false; } };
  C.watchView = (gid, cb, onResult) => {
    const u = auth.currentUser; const ref = R('games/' + gid + '/views/' + u.uid); let lastR = null;
    let had = false; const fn = (s) => { const raw = s.val(); if (!raw) { if (had) { had = false; R('games/' + gid + '/members/' + u.uid).once('value').then((m) => { if (!m.exists()) cb(null, 'gone'); }).catch(() => cb(null, 'gone')); } return; } had = true; if (raw._gone) { cb(null, 'gone'); return; } const v = { t: 'state' }; Object.keys(raw).forEach((k) => { if (k === '_r') return; try { v[k] = JSON.parse(raw[k]); } catch (e) { /* skip */ } }); if (raw._r && raw._r !== lastR) { lastR = raw._r; try { onResult && onResult(JSON.parse(raw._r)); } catch (e) { /* skip */ } } if (v.clock && (v.me || v.t === 'watch')) cb(v); };
    ref.on('value', fn);
    const hRef = R('open/' + gid + '/hostAt'); const hf = (s) => cb(undefined, 'host', s.val()); hRef.on('value', hf);
    return () => { ref.off('value', fn); hRef.off('value', hf); };
  };
  C.sendAction = (gid, id, a) => { const u = auth.currentUser; return R('games/' + gid + '/actions/' + u.uid).push({ id, a, at: TS() }); };

  W.UchumikaCloud = C;
  if (typeof module !== 'undefined') module.exports = C;
})();
