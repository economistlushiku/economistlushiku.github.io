/* EcoSim engine v2: 1–5 countries, daily ticks, Tanzanian price levels.
 * Runs in Node (server) and the browser (demo). Messages to players are English templates with {params};
 * the app translates them (i18n.js). */
(function (root) {
  'use strict';
  const D = root.EcoData || (typeof require !== 'undefined' ? require('./data.js') : null);
  const { MARKETS, FIELDS, FIRM_ROLES, IND, LEGAL_FORMS, REG_FEES, INST, SHOCKS, TEMPTATIONS } = D; const GIGS = D.GIGS || {}; const BLOC_SHOCKS = D.BLOC_SHOCKS || {}; const ASSETS = D.ASSETS || {}; const VEHICLES = D.VEHICLES || {};
  const QB = () => root.EcoQuestions || (typeof require !== 'undefined' ? require('./questions.js') : []);

  // ------------------------------------------------------------------ constants
  const MONTH = 30, YEAR = 360, SEM = 180;
  const MK = Object.keys(MARKETS);
  const CPI_W = { food: 0.34, retail: 0.14, transport: 0.1, energy: 0.06, water: 0.02, hospitality: 0.05, health: 0.05, education: 0.03, telecom: 0.04, housing: 0.12, goods: 0.05 };
  const NPC_W = { food: 0.36, retail: 0.15, transport: 0.1, energy: 0.06, water: 0.02, hospitality: 0.05, health: 0.05, education: 0.04, telecom: 0.05, goods: 0.02, housing: 0.1 };
  const LEVELS = ['No certificate', 'Diploma', 'Bachelor degree', 'Masters degree', 'PhD'];
  const LEVEL_SHORT = ['None', 'Diploma', 'Degree', 'Masters', 'PhD'];
  const LEVEL_MULT = [0.25, 0.55, 0.75, 0.9, 1.0];
  const PASS = 0.5; // pass mark for school examinations and university entrance tests
  const SCHOOL = { psle: { name: 'Primary School Leaving Examination (PSLE)', fee: 15000 }, csee: { name: 'Certificate of Secondary Education Examination (CSEE)', fee: 50000, enrol: 250000, days: 120 } };
  const schoolOf = (p) => p.edu.school || (p.edu.school = { psle: null, csee: null });
  const hasSchool = (p, k) => p.isBot || p.edu.level >= 1 || p.edu.awards.length > 0 || (schoolOf(p)[k] != null && schoolOf(p)[k] >= PASS) || (k === 'psle' && schoolOf(p).csee >= PASS);
  const PROG = { 1: { years: 2, fee: 1000000, req: 0 }, 2: { years: 3, fee: 1500000, req: 0 }, 3: { years: 2, fee: 4000000, req: 2 }, 4: { years: 3, fee: 6000000, req: 3 } };
  const PUBLIC_PAY = [500000, 750000, 1100000, 1900000, 2800000]; // monthly by level
  const MARKET_WAGE = [200000, 350000, 550000, 900000, 1400000]; // monthly guide (small classroom economies)
  // casual work is paid per unit produced: unit name and a typical daily target
  const CAS_UNIT = { vibarua: ['loads', 20], porter: ['loads', 30], farmhand: ['rows', 15], housegirl: ['tasks', 10], carwash: ['cars', 8], machinga: ['items sold', 25], mamalishe: ['plates', 30], fisher: ['kg of fish', 20], bodaboda: ['trips', 15], tailor: ['garments', 4], mpesa: ['transactions', 40], tutor: ['lessons', 3] };
  const FOOD = { skip: { u: 0, h: 0, w: -30 }, cheap: { u: 1.3, h: 38, w: -8 }, standard: { u: 3, h: 80, w: 0 }, good: { u: 3.5, h: 95, w: 6, hosp: 0.3 } };
  // u = daily cost in transport fares (hired) or in fuel units (own); ch = hours spent travelling to and from work each day
  const TRANSPORT = { walk: { u: 0, h: -0.03, prod: 0.9, w: -4, ch: 3 }, daladala: { u: 2, h: 0, prod: 0.97, w: -1, ch: 2, hire: true }, boda: { u: 5, h: -0.01, prod: 1, w: 0, ch: 1.25, hire: true }, taxi: { u: 16, h: 0, prod: 1.02, w: 3, ch: 1, hire: true }, moto: { u: 3, h: -0.01, prod: 1.02, w: 2, ch: 0.6, own: 'moto' }, car: { u: 10, h: 0, prod: 1.05, w: 6, ch: 0.6, own: 'car' }, jet: { u: 80, h: 0, prod: 1.08, w: 12, ch: 0.5, own: 'jet' } };
  // ways to travel to another country: hours on the way and cost relative to a bus ticket
  const TRAVEL = { bus: { h: 20, k: 1 }, flight: { h: 6, k: 4 }, car: { h: 14, k: 1.5, own: 'car' }, jet: { h: 3, k: 2.5, own: 'jet' }, charter: { h: 4, k: 30 } };
  const SLEEP0 = 8; const OPEN_DAYS = 7, WARN_DAY = 5;
  const SERVICES = { food: 'Food', water: 'Water', energy: 'Electricity & fuel', retail: 'Shops & retail', transport: 'Transport', telecom: 'Telecom & internet', health: 'Health care', hospitality: 'Hotels & restaurants', construction: 'Construction', bank: 'Banking' };
  const SERVICE_IND = { food: 'farm', water: 'water', energy: 'power', retail: 'retail', transport: 'transport', telecom: 'telecom', health: 'clinic', hospitality: 'restaurant', construction: 'construction', bank: 'microfinance' };
  // course lengths in days and examination windows [open, close] counted from the first day
  const COURSE = { psle: { len: 10, win: [5, 10] }, csee: { len: 15, win: [5, 15] }, 1: { len: 30, wins: [[10, 30]] }, 2: { len: 60, wins: [[10, 30], [40, 60]] }, 3: { len: 60, wins: [[10, 30], [40, 60]] }, 4: { len: 90, wins: [[20, 45], [60, 90]] } };
  const GRADE_A = 0.7;
  const LIFE = { basic: { energy: 1.5, water: 0.05, retail: 0.03, w: -5 }, standard: { energy: 3, water: 0.1, retail: 0.07, hospitality: 0.05, w: 0 }, comfortable: { energy: 7, water: 0.2, retail: 0.2, hospitality: 0.25, w: 8 } };
  const HOUSE = { room: { name: 'Room', cost: 8e6, rent: 80000, days: 60, w: -4 }, apartment: { name: 'Apartment', cost: 35e6, rent: 300000, days: 120, w: 4 }, villa: { name: 'Villa', cost: 150e6, rent: 1500000, days: 180, w: 12 } };
  const BUNDLE = { day: 1, week: 7, month: 30 };
  const FX0 = 2500;
  const DEFAULT_CFG = { startCash: 5000000, minutesPerYear: 15, durationMin: 300, setupMinutes: 5, npcPerPlayer: 8, aiPerCountry: 0, deathMode: 'heir', startEdu: 'none', autopilot: false, temptations: true, whitelist: false, maxPerCountry: 500, closed: false, citizenSupply: true, allowReset: false, aiUntil: 0, viewers: 'off', govProvide: [], autoNames: false, scoreW: { w: 50, h: 20, b: 15, s: 15 } };

  // ------------------------------------------------------------------ helpers
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const r0 = Math.round;
  function rng(s) { let t = (s.seed = (s.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const pick = (s, a) => a[Math.floor(rng(s) * a.length)];
  function nid(s, p) { s.seq += 1; return p + s.seq.toString(36); }
  const money = (n) => Math.round(n).toLocaleString('en-US');
  function paye(m) { // Tanzania mainland monthly PAYE
    if (m <= 270000) return 0; if (m <= 520000) return (m - 270000) * 0.08; if (m <= 760000) return 20000 + (m - 520000) * 0.2;
    if (m <= 1000000) return 68000 + (m - 760000) * 0.25; return 128000 + (m - 1000000) * 0.3;
  }

  // ------------------------------------------------------------------ messages (translated by the app)
  function note(s, pid, t, p, k, g) { const q = s.players[pid]; if (!q) return; const n = { d: s.day, t, p: p || null, k: k || 'info' }; if (g) n.g = g; q.notes.unshift(n); if (q.notes.length > 40) q.notes.length = 40; }
  function news(s, c, t, p, k) { const C = s.countries[c]; if (!C) return; C.news.unshift({ d: s.day, t, p: p || null, k: k || 'info' }); if (C.news.length > 80) C.news.length = 80; }
  function newsAll(s, t, p, k) { s.cids.forEach((c) => news(s, c, t, p, k)); }
  function log(s, c, who, t, p) { s.log.unshift({ d: s.day, c, who, t, p: p || null, at: Date.now() }); if (s.log.length > 800) s.log.length = 800; }
  const fill = (t, p) => (p ? t.replace(/\{(\w+)\}/g, (m, k) => (p[k] != null ? p[k] : m)) : t);

  // ------------------------------------------------------------------ creation
  function createGame(o) {
    const cfg = Object.assign({}, DEFAULT_CFG, o.cfg || {});
    cfg.govProvide = (Array.isArray(cfg.govProvide) ? cfg.govProvide : []).filter((k) => k in SERVICES); cfg.autoNames = !!cfg.autoNames; cfg.aiAuto = !!cfg.aiAuto;
    const n = clamp(Math.floor(o.nCountries || (o.countries ? o.countries.length : 2)), 1, 5);
    if (n === 1) cfg.closed = true;
    const ids = ['A', 'B', 'C', 'D', 'E'].slice(0, n);
    const s = {
      v: 2, id: o.id || 'g' + Date.now().toString(36), title: o.title || 'Economy Simulation', name: (o.name || o.title || 'Economy Simulation').trim(),
      cfg, phase: 'lobby', day: 0, seed: o.seed || (Date.now() & 0xffffff), seq: 0, cids: ids,
      createdAt: Date.now(), startedAt: null, setupEndsAt: null, endsAt: null, pausedAt: null, endedAt: null, lastTickAt: null,
      countries: {}, players: {}, orgs: {}, jobs: {}, apps: {}, loans: {}, policies: {}, houses: {}, cases: {}, offers: {}, msgs: [],
      blocs: [], blocShocks: [], audits: {}, names: cleanNames(o.names), embargo: {}, proposals: {}, log: [], invited: o.invited || [], world: { price: 1, tour: 1, demand: 1, oil: 1 }, admin: { pid: null }, autoNext: 0,
    };
    ids.forEach((c, i) => {
      const d = (o.countries || [])[i] || {};
      s.countries[c] = {
        id: c, name: d.name || ['Kilima', 'Pwani', 'Ziwani', 'Milima', 'Bonde'][i], currency: (d.currency || 'TZS' + c).toUpperCase().slice(0, 6),
        key: (d.key || '').toUpperCase(), endow: d.endow || 'balanced', pop: [], citizens: 0, ai: d.ai == null ? null : clamp(Math.round(Number(d.ai) || 0), 0, 1000), maxPlayers: d.maxPlayers == null ? null : clamp(Math.round(Number(d.maxPlayers) || 0), 0, 1000),
        prices: MK.reduce((a, m) => ((a[m] = MARKETS[m].p0), a), {}), cpi: 100, infl: 0.04, infl13: 0.04, piE: 0.04, M: 1, fx: FX0,
        bot: { rate: 0.0625, rr: 0.06, target: 0.04, reserves: 0, govLendLimit: 0, intervene: 0, credibility: 0.6, mmFee: 0.01 },
        fiscal: { vat: 0.18, corp: 0.30, presumptive: 0.03, payeMult: 1, rentalTax: 0.10, sdl: 0.035, nssf: 0.10, tariff: 0.25, payMult: 1, eduSubsidy: 0.0, botFinShare: 0, budget: {} },
        labour: { minWage: 200000 }, health: { fee: 20000 }, edu: { loanCover: 0.6 }, immig: { visa: 500000, permit: 300000, citizenship: 1000000 },
        tcra: { cap: 0 }, works: { powerTariff: 1, waterTariff: 1, fareCap: 0 }, agri: { subsidy: 0, reserve: 0 }, tra: { audit: 0.25, campaign: 0 }, univ: { nextIntake: 0, extraSeats: 0 },
        gov: { cash: 0, debt: 0, debtCB: 0, nssf: 0, revM: {}, expM: {}, revD: {}, expD: {}, lastRevM: {}, lastExpM: {} },
        shocks: {}, mods: { tech: 1 }, infraStock: 0, infra: 1, eduQ: 1, healthQ: 1, police: 0.5, courtQ: 0.6,
        hist: [], news: [], stats: null, flow: {}, last: {}, deaths: 0, crimes: 0, convictions: 0, emig: 0, immigr: 0,
      };
    });
    return s;
  }
  const ENDOW = { balanced: {}, agriculture: { farm: 1.25, livestock: 1.2, fishing: 1.2 }, minerals: { mining: 1.6 }, tourism: { tour: 1.8, hotel: 1.15 }, industry: { manufacturing: 1.2, cement: 1.2, textiles: 1.2, beverages: 1.15 } };

  // a personal PIN lets a player return to their citizen from any phone; only a hash is kept
  function pinHash(email, pin) { const t = 'uchumika|' + String(email || '').trim().toLowerCase() + '|' + String(pin || '').trim(); let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
  function addPlayer(s, o) {
    const c = s.countries[o.country] ? o.country : s.cids[0];
    const id = o.id || nid(s, 'p');
    s.players[id] = {
      id, email: String(o.email || '').toLowerCase(), name: o.name || 'Citizen', phone: o.phone || '', country: c, citizen: c, permit: null,
      lang: o.lang === 'sw' ? 'sw' : 'en', pinH: o.pinH || null, isBot: !!o.isBot, isAdmin: !!o.isAdmin, joined: true,
      ability: o.isBot ? 0.35 + rng(s) * 0.55 : null, integrity: o.isBot ? rng(s) : null, plan: null,
      cash: s.cfg.startCash, bankId: null, deposit: 0, status: 'new', decided: false,
      edu: { level: 0, field: null, gpa: null, awards: [], school: o.isBot ? { psle: 0.7, csee: 0.6 } : { psle: s.cfg && ['psle', 'csee'].includes(s.cfg.startEdu) ? 0.6 : null, csee: s.cfg && s.cfg.startEdu === 'csee' ? 0.6 : null } }, study: null, applied: null, heslb: 0,
      job: null, owns: [], member: null, food: 'standard', transport: 'daladala', life: 'standard', home: 'family',
      health: 85, wellbeing: 60, sick: 0, hospital: false, healthPolicy: null, experience: 0, credit: 1,
      jail: 0, record: [], crimes: [], bundle: null, autoBundle: false, providerId: null, translatorFee: 0,
      quiz: null, notes: [], apps: [], spentM: {}, lastSpentM: {}, incomeM: 0, lastIncomeM: 0, deaths: 0, moving: null,
      sleep: SLEEP0, veh: {}, assets: {}, prov: {}, cj: null, gigPlus: false,
    };
    s.countries[c].pop.push(id);
    return s.players[id];
  }

  // ------------------------------------------------------------------ orgs
  function cleanNames(n) {
    n = n || {}; const out = { inst: {}, firms: {}, cfirms: {}, used: {} }; const lst = (v) => Array.from(new Set((Array.isArray(v) ? v : String(v || '').split(/\n/)).map((x) => String(x).trim().slice(0, 50)).filter(Boolean))).slice(0, 500);
    Object.keys(n.cfirms || {}).forEach((c) => { if (!/^[A-E]$/.test(c)) return; Object.keys(n.cfirms[c] || {}).forEach((k) => { if (!IND[k]) return; const l = lst(n.cfirms[c][k]); if (l.length) (out.cfirms[c] = out.cfirms[c] || {})[k] = l; }); });
    Object.keys(n.inst || {}).forEach((c) => { out.inst[c] = {}; Object.keys(n.inst[c] || {}).forEach((t) => { const v = String(n.inst[c][t] || '').trim().slice(0, 60); if (v && INST[t]) out.inst[c][t] = v; }); });
    Object.keys(n.firms || {}).forEach((k) => { if (!IND[k]) return; const list = (Array.isArray(n.firms[k]) ? n.firms[k] : String(n.firms[k] || '').split(/\n/)).map((x) => String(x).trim().slice(0, 50)).filter(Boolean); if (list.length) out.firms[k] = Array.from(new Set(list)).slice(0, 500); });
    return out;
  }
  const NM = (s) => { const N = s.names || (s.names = { inst: {}, firms: {}, used: {} }); if (!N.cfirms) N.cfirms = {}; return N; };
  function freeNames(s, ind, c) { const N = NM(s); const l = (c && N.cfirms[c] && N.cfirms[c][ind]) || N.firms[ind] || []; return l.filter((x) => !N.used[x.toLowerCase()] && !Object.values(s.orgs).some((o) => o.country === c && o.name.toLowerCase() === x.toLowerCase())); }
  function autoName(s, p, ind, c) {
    const first = String(p.name || 'Citizen').trim().split(/\s+/)[0]; const base = first + ' ' + (IND[ind].sfx || IND[ind].name);
    const taken = (n) => Object.values(s.orgs).some((o) => o.country === c && o.name.toLowerCase() === n.toLowerCase());
    if (!taken(base)) return base; for (let i = 2; i < 50; i++) { const n = base + ' ' + i; if (!taken(n)) return n; } return base + ' ' + nid(s, 'x');
  }
  function newOrg(s, o) {
    const id = o.id || nid(s, 'o');
    s.orgs[id] = Object.assign({
      id, kind: 'firm', ind: null, market: null, country: 'A', name: 'Organisation', legal: 'limited', system: false, inst: null,
      owners: [], staff: [], casual: 0, cash: 0, K: 0, inv: 0, price: 0, autoPrice: true, fake: false, declared: 1, taxAuto: true,
      dues: [], penalties: 0, enforce: 0, salaryArrears: 0, arrearsMonths: 0, open: true, closedReason: null, createdDay: s.day,
      revM: 0, profitM: 0, lastRevM: 0, lastProfitM: 0, inputsM: 0, wagesM: 0, soldD: 0, revD: 0, lastOut: 0, revHist: [], evaded: 0,
      lendRate: 0.16, depRate: 0.04, cbDebt: 0, healthPremium: 25000, bizRate: 0.002, bundlePrices: { local: { day: 1000, week: 5000, month: 15000 }, intl: { day: 3000, week: 15000, month: 45000 } },
      reserve: 0, budgetM: 0, spendM: 0, joinRequests: [], fee: 0,
    }, o);
    return s.orgs[id];
  }
  function orgList(s, c) {
    if (!s._ob || s._obV !== s.seq) { s._ob = {}; s.cids.forEach((x) => (s._ob[x] = [])); for (const o of Object.values(s.orgs)) if (s._ob[o.country]) s._ob[o.country].push(o); s._obV = s.seq; }
    return s._ob[c] || [];
  }
  const orgsOf = (s, c, f) => orgList(s, c).filter((o) => o.open && (!f || f(o)));
  const instOf = (s, c, t) => s.orgs['I' + c + t];
  function setupSystem(s) {
    s.cids.forEach((c) => {
      const C = s.countries[c]; const n = Math.max(1, C.pop.length); const npc = n * s.cfg.npcPerPlayer;
      const npcDaily = npc * 12000;
      // state enterprises per consumer market, sized to background demand
      const soe = { food: 'Food Corporation', retail: 'State Trading Stores', goods: 'State Manufacturing Company', materials: 'State Cement Company', construction: 'National Construction Agency', energy: 'National Electricity Company', water: 'Water & Sanitation Authority', telecom: 'State Telecom', transport: 'Public Transport Agency', health: 'Public Health Facilities', hospitality: 'State Hotels', education: 'Public Schools Board', minerals: 'State Mining Corporation' };
      Object.keys(soe).forEach((m) => {
        let units = (npcDaily * (NPC_W[m] || 0) + n * 11000 * (CPI_W[m] || 0.02)) / MARKETS[m].p0;
        if (m === 'goods') units += (npcDaily * 0.12 + npcDaily * 0.06) / MARKETS[m].p0;
        if (m === 'materials') units = (npcDaily * 0.05 + n * 2000) / MARKETS[m].p0;
        if (m === 'construction') units = (npcDaily * 0.12 + n * 3000) / MARKETS[m].p0;
        if (m === 'minerals') units = n * 1500 / MARKETS[m].p0;
        if (m === 'energy' || m === 'water') units *= 1.3;
        const ind = { food: 'farm', retail: 'retail', goods: 'manufacturing', materials: 'cement', construction: 'construction', energy: 'power', water: 'water', telecom: 'telecom', transport: 'transport', health: 'clinic', hospitality: 'hotel', education: 'school', minerals: 'mining' }[m];
        newOrg(s, { id: 'S' + c + m, kind: 'firm', ind, market: m, country: c, system: true, name: soe[m], cap: units, inv: units * 2, price: MARKETS[m].p0, cash: units * MARKETS[m].p0 * 60, K: units * MARKETS[m].p0 * 200 / 1e6 });
      });
      newOrg(s, { id: 'B' + c, kind: 'bank', ind: 'bank', country: c, system: true, name: 'National Commercial Bank', cash: n * 6e6, lendRate: 0.16, depRate: 0.035 });
      newOrg(s, { id: 'N' + c, kind: 'insurer', ind: 'insurer', country: c, system: true, name: 'National Insurance Corporation', cash: n * 2e6, healthPremium: 30000, bizRate: 0.0025 });
      newOrg(s, { id: 'H' + c, kind: 'realestate', ind: 'realestate', country: c, system: true, name: 'National Housing Corporation', cash: 0 });
      Object.keys(INST).forEach((t) => newOrg(s, { id: 'I' + c + t, kind: 'inst', inst: t, country: c, system: true, name: ((NM(s).inst[c] || {})[t]) || INST[t].name }));
      C.bot.reserves = n * 3000; // world units
      C.bot.govLendLimit = n * 20e6;
      C.gov.cash = n * 10e6;
      C.fiscal.budget = defaultBudget(n);
      C.infraStock = 1;
      C.mods.tech = 1;
    });
  }
  function defaultBudget(n) {
    return { edu: n * 100000, health: n * 70000, agri: n * 40000, works: n * 120000, police: n * 35000, courts: n * 20000, social: n * 20000, goods: n * 80000, heslb: n * 40000 };
  }

  // ------------------------------------------------------------------ competence
  function competence(p, fit) {
    if (!p) return 0;
    let best = LEVEL_MULT[0] * 0.3;
    p.edu.awards.forEach((a) => { const f = fit[a.field] != null ? fit[a.field] : 0.3; const g = a.gpa == null ? 0.5 : a.gpa; best = Math.max(best, LEVEL_MULT[a.level] * f * (0.85 + 0.3 * g)); });
    return clamp(best + Math.min(0.1, p.experience / 3600), 0.05, 1.1);
  }
  const fitOf = (o) => (o.kind === 'inst' ? INST[o.inst].fit : (IND[o.ind] || {}).fit || {});
  function orgComp(s, o) {
    if (!o) return 0.6;
    const fit = fitOf(o);
    if (o.kind === 'inst') {
      if (!o.staff.length) return 0.55; // system caretaker
      const v = o.staff.map((e, i) => competence(s.players[e.pid], fit) * (e.role === 0 ? 1.5 : 1)).sort((a, b) => b - a);
      return clamp(v.reduce((a, b) => a + b, 0) / (v.length + 0.5), 0.05, 1.1);
    }
    if (o.system) return 0.5;
    let vals = o.owners.map((id) => competence(s.players[id], fit));
    o.staff.forEach((e) => { const rs = rolesOf(e); if (rs.includes('manager')) vals.push(competence(s.players[e.pid], Object.assign({}, fit, { bus: 1 })) * 1.1); else if (rs.some((r) => FIRM_ROLES[r] && FIRM_ROLES[r].kind === 'prof')) vals.push(0.7 * competence(s.players[e.pid], fit)); });
    if (o.self && o.self.manager && s.players[o.self.manager]) vals.push(competence(s.players[o.self.manager], Object.assign({}, fit, { bus: 1 })));
    if (!vals.length) return 0.3;
    vals.sort((a, b) => b - a);
    return clamp(0.6 * vals[0] + 0.4 * vals.reduce((a, b) => a + b, 0) / vals.length, 0.05, 1.1);
  }
  const instComp = (s, c, t) => orgComp(s, instOf(s, c, t));
  function budgetFactor(s, c, line) { const C = s.countries[c]; const b = C.fiscal.budget[line] || 0; const base = defaultBudget(Math.max(1, C.pop.length))[line] || 1; return clamp(Math.sqrt(b / base), 0, 1.6); }
  function capFor(s) { return 5; }

  // ------------------------------------------------------------------ money helpers
  function pay(s, p, amt) { // from wallet then deposit; returns paid
    if (amt <= 0) return 0;
    let paid = Math.min(Math.max(0, p.cash), amt); p.cash -= paid;
    if (paid < amt && p.deposit > 0) { const b = s.orgs[p.bankId]; const take = Math.min(p.deposit, amt - paid); p.deposit -= take; if (b) b.cash -= take; paid += take; p.autoPay = (p.autoPay || 0) + take; }
    return paid;
  }
  function flowOf(p) { return p.fl || (p.fl = { i: {}, o: {} }); }
  function spend(p, cat, amt) { p.spentM[cat] = (p.spentM[cat] || 0) + amt; if (amt > 0 && !p.isBot) { const M = p.mf || (p.mf = { i: {}, o: {} }); M.o[cat] = (M.o[cat] || 0) + amt; } if (amt > 0) { const f = flowOf(p); f.o[cat] = (f.o[cat] || 0) + amt; } }
  // money coming in: income (salary, sales, rent…) or other receipts (loans) that are not income
  function earn(p, cat, x, notIncome) { if (!(x > 0) || !p) return; if (!p.isBot) { const M = p.mf || (p.mf = { i: {}, o: {} }); M.i[cat] = (M.i[cat] || 0) + x; } if (!notIncome) { p.incomeM += x; p.earnedT = (p.earnedT || 0) + x; } const f = flowOf(p); f.i[cat] = (f.i[cat] || 0) + x; }
  // bank statement line, written after the deposit has changed by x. Automatic payments of the day and any unexplained movement are written first so that balances always add up.
  function bankTx(s, p, x, t, prm, k) {
    const L = p.bst || (p.bst = []); const push = (xx, tt, pp, kk, bb) => { L.push({ d: s.day, x: r0(xx), b: r0(bb), t: tt, p: pp || null, k: kk, bk: p.bankId || null }); p.bstB = bb; };
    const pre = p.deposit - x; let exp = p.bstB != null ? p.bstB : pre;
    if (p.autoPay > 0.5) { exp -= p.autoPay; push(-p.autoPay, 'Payments from your account', null, 'pay', exp); } p.autoPay = 0;
    if (Math.abs(pre - exp) > 1) push(pre - exp, 'Other account movements', null, 'other', pre);
    if (Math.abs(x) >= 0.5) push(x, t, prm, k || 'tx', p.deposit);
    if (L.length > 400) L.splice(0, L.length - 400);
  }
  const bankFee = (s, p, base) => (p.bankId && s.orgs[p.bankId] && s.orgs[p.bankId].owners.includes(p.id) ? 0 : r0(base * s.countries[p.country].cpi / 100 * (p.bankId && s.orgs[p.bankId] && s.orgs[p.bankId].system && govSvc(s, p.country, 'bank') ? GOV_PREM : 1))); // no charges at your own bank
  function govIn(s, c, amt, line) { const G = s.countries[c].gov; G.cash += amt; G.revM[line] = (G.revM[line] || 0) + amt; G.revD[line] = (G.revD[line] || 0) + amt; }
  function govOut(s, c, amt, line) { const G = s.countries[c].gov; G.cash -= amt; G.expM[line] = (G.expM[line] || 0) + amt; G.expD[line] = (G.expD[line] || 0) + amt; }
  function demandAdd(s, c, m, amt) { const C = s.countries[c]; const D = s._inTick ? (C.dem || (C.dem = {})) : (C.nextDem || (C.nextDem = {})); D[m] = (D[m] || 0) + amt; }
  const xr = (s, from, to) => s.countries[to].fx / s.countries[from].fx; // 1 unit of from-currency in to-currency
  function debtOf(s, type, id) { let d = 0; for (const l of Object.values(s.loans)) if (l.status === 'active' && l.btype === type && l.bid === id) d += l.balance; return d; }
  function bankDeposits(s, bid) { let d = 0; for (const p of Object.values(s.players)) if (p.bankId === bid) d += p.deposit; return d; }
  function houseValue(s, h) { const C = s.countries[h.country]; return HOUSE[h.type].cost * C.prices.construction / MARKETS.construction.p0; }
  function buildIx(s) {
    const ix = { debt: {}, dep: {}, houses: {}, loansByBank: {}, appsByOrg: {}, loansByOrg: {}, jobsByOrg: {} };
    for (const l of Object.values(s.loans)) { if (l.status === 'active') { const k = l.btype + ':' + l.bid; ix.debt[k] = (ix.debt[k] || 0) + l.balance; ix.loansByBank[l.bankId] = (ix.loansByBank[l.bankId] || 0) + l.balance; } if (l.btype === 'org') (ix.loansByOrg[l.bid] = ix.loansByOrg[l.bid] || []).push(l); }
    for (const p of Object.values(s.players)) if (p.bankId) ix.dep[p.bankId] = (ix.dep[p.bankId] || 0) + p.deposit;
    for (const h of Object.values(s.houses)) (ix.houses[h.owner] = ix.houses[h.owner] || []).push(h);
    for (const a of Object.values(s.apps)) { if (a.status !== 'pending') continue; const j = s.jobs[a.jobId]; if (j) (ix.appsByOrg[j.orgId] = ix.appsByOrg[j.orgId] || []).push(a); }
    for (const j of Object.values(s.jobs)) if (j.open) (ix.jobsByOrg[j.orgId] = ix.jobsByOrg[j.orgId] || []).push(j);
    return ix;
  }
  function pubShare(s, o) { const L = s.mk && s.mk[o.country] && s.mk[o.country].listed[o.id]; return L ? 1 - (L.float - L.treasury) / L.shares : 1; }
  function wealth(s, p, ix) {
    if (ix) {
      let w = p.cash + p.deposit;
      p.owns.forEach((oid) => { const o = s.orgs[oid]; if (!o || !o.open) return; const C = s.countries[o.country]; let v;
        if (o.kind === 'bank') v = o.cash + (ix.loansByBank[oid] || 0) - (ix.dep[oid] || 0) - o.cbDebt; else v = o.cash + o.K * 1e6 * C.prices.construction / MARKETS.construction.p0 + o.inv * o.price - (ix.debt['org:' + oid] || 0) - o.penalties;
        v += portValue(s, o, o.country); w += Math.max(0, v) * pubShare(s, o) * xr(s, o.country, p.country) / Math.max(1, o.owners.length); });
      w += portValue(s, p, p.country);
      (ix.houses[p.id] || []).forEach((h) => { if (h.ready) w += houseValue(s, h) * xr(s, h.country, p.country); });
      return w - (ix.debt['player:' + p.id] || 0);
    }
    let w = p.cash + p.deposit;
    p.owns.forEach((oid) => {
      const o = s.orgs[oid]; if (!o || !o.open) return;
      const C = s.countries[o.country]; const k = xr(s, o.country, p.country);
      let v;
      if (o.kind === 'bank') { let lo = 0; for (const l of Object.values(s.loans)) if (l.bankId === oid && l.status === 'active') lo += l.balance; v = o.cash + lo - bankDeposits(s, oid) - o.cbDebt; }
      else v = o.cash + o.K * 1e6 * C.prices.construction / MARKETS.construction.p0 + o.inv * o.price - debtOf(s, 'org', oid) - o.penalties;
      v += portValue(s, o, o.country); w += Math.max(0, v) * pubShare(s, o) * k / Math.max(1, o.owners.length);
    });
    w += portValue(s, p, p.country);
    Object.values(s.houses).forEach((h) => { if (h.owner === p.id && h.ready) w += houseValue(s, h) * xr(s, h.country, p.country); });
    return w - debtOf(s, 'player', p.id);
  }

  // ------------------------------------------------------------------ trade policy
  function blocOf(s, a, b) { return s.blocs.find((x) => x.members.includes(a) && x.members.includes(b)); }
  function tariff(s, importer, exporter) {
    if (s.embargo[importer + '>' + exporter]) return null;
    const bl = blocOf(s, importer, exporter); if (bl) { const sh = blocShock(s, bl, 'nontariff'); return sh && sh.culprits.includes(importer) && !sh.culprits.includes(exporter) ? 0.3 : 0; }
    const cu = s.blocs.find((x) => (x.type === 'cu' || x.type === 'cm') && x.members.includes(importer));
    return cu ? cu.cet : s.countries[importer].fiscal.tariff;
  }
  function blocShock(s, bl, kind) { return (s.blocShocks || []).find((x) => x.bloc === bl.id && x.kind === kind && x.days > 0); }
  // victim = a bloc member that is not among the culprits of an active bloc shock of this kind
  function blocVictim(s, c, kind) { for (const x of (s.blocShocks || [])) { if (x.kind !== kind || x.days <= 0) continue; const bl = s.blocs.find((b) => b.id === x.bloc); if (bl && bl.members.includes(c) && !x.culprits.includes(c)) return { x, bl }; } return null; }
  function applyBlocShock(s, bl, kind, culprits) {
    const B = BLOC_SHOCKS[kind]; culprits = (culprits || []).filter((c) => bl.members.includes(c));
    if (B.culprits && !culprits.length) return no('Choose the member countries that cause it');
    if (B.culprits && culprits.length >= bl.members.length) return no('At least one member must be a victim');
    const sh = { id: nid(s, 'bs'), bloc: bl.id, blocName: bl.name, kind, culprits, days: B.days, day: s.day };
    const names = culprits.map((c) => s.countries[c].name).join(', ');
    if (kind === 'default') {
      let lost = 0; bl.members.filter((c) => !culprits.includes(c)).forEach((c) => { const C = s.countries[c]; const x = C.bot.reserves * 0.15; C.bot.reserves -= x; lost += x; C.fx *= 1.03; C.bot.credibility = clamp(C.bot.credibility * 0.92, 0.05, 1); });
      culprits.forEach((c) => { const C = s.countries[c]; C.bot.reserves += lost / culprits.length * 0.6; C.bot.credibility = clamp(C.bot.credibility * 0.8, 0.05, 1); C.fx *= 1.05; });
    }
    if (kind === 'corridor') bl.members.forEach((c) => { s.countries[c].infraStock *= 1.04; });
    s.blocShocks.push(sh);
    bl.members.forEach((c) => news(s, c, 'BLOC SHOCK in {b}: {n}{w}. {d}', { b: bl.name, n: B.name, w: names ? ' (' + names + ')' : '', d: B.desc }, B.sign > 0 ? 'good' : 'shock'));
    log(s, bl.members[0], 'Shock', '{n} in {b}', { n: B.name, b: bl.name });
    return ok('Shock applied');
  }
  const freeMovement = (s, a, b) => { const bl = blocOf(s, a, b); return !!(bl && bl.type === 'cm'); };

  // ------------------------------------------------------------------ actions
  function act(s, pid, a) { let r; try { r = actInner(s, pid, a || {}); } catch (e) { r = { ok: false, msg: 'Error: ' + e.message }; } try { const p = s.players[pid]; if (p && !p.isBot && a && a.type && !['setLang', 'chat', 'sendMsg', 'answerQuiz', 'showHistory'].includes(a.type) && s.phase !== 'lobby') { const e = { d: s.day, k: a.type, ok: !!(r && r.ok), m: r ? r.msg : '', p: r && r.p ? r.p : null }; const L = p.acts || (p.acts = []); L.push(e); if (L.length > 60) L.splice(0, L.length - 60); const AM = p.actM || (p.actM = []); if (AM.length < 150) AM.push(e); } } catch (e) { /* log only */ } return r; }
  const ok = (msg, p) => ({ ok: true, msg, p });
  const no = (msg, p) => ({ ok: false, msg, p });
  const canManage = (p, o) => o && o.open && (o.owners.includes(p.id) || o.staff.some((e) => e.pid === p.id && (e.role === 'manager' || o.kind === 'inst')));
  function hasPerm(s, p, type, perm) {
    const o = instOf(s, p.country, type); if (!o) return false;
    const e = o.staff.find((x) => x.pid === p.id); if (!e) return false;
    const perms = INST[type].roles[e.role].perms; return perms.includes('*') || perms.includes(perm);
  }
  const numf = (v) => { if (typeof v === 'number') return v; const t = String(v == null ? '' : v).trim().replace(/[,\s_%]/g, ''); return Number(t); };
  // Reads amounts the way people type them: 1,000,000 · 1 000 000 · 1.5m · 200k
  const num = (v) => { let t = String(v == null ? '' : v).trim().toLowerCase().replace(/[,\s_]/g, '').replace(/^(tzs[a-z]?|tsh|sh)/, ''); let m = 1; const u = t.slice(-1); if (u === 'k') m = 1e3; else if (u === 'm') m = 1e6; else if (u === 'b' || u === 'bn') m = 1e9; if (m > 1) t = t.replace(/(bn|[kmb])$/, ''); return Math.max(0, Math.floor((Number(t) || 0) * m)); };

  function actInner(s, pid, a) {
    Object.keys(a).forEach((k) => { if (a[k] === '' || a[k] === null) delete a[k]; });
    const p = s.players[pid]; if (!p) return no('Unknown player');
    if (a.type === 'setLang') { p.lang = a.lang === 'sw' ? 'sw' : 'en'; return ok('Language updated'); }
    if (s.phase === 'ended') return no('The simulation has ended.');
    if (s.phase === 'lobby') return no('Wait for the administrator to start the simulation.');
    if (s.phase === 'paused') return no('The simulation is paused.');
    if (p.jail > 0 && a.type !== 'respondOffer') return no('You are in prison for {n} more days.', { n: p.jail });
    if (p.moving && !['setLife'].includes(a.type)) return no('You are travelling to {c}.', { c: s.countries[p.moving.to].name });
    if (p.rest && a.type !== 'rest' && a.type !== 'chat' && a.type !== 'sendMsg') return no('You are on a break. Tap "End my break" first.');
    const C = s.countries[p.country];
    const F = ACTIONS[a.type];
    if (!F) return no('Unknown action');
    return F(s, p, a, C);
  }

  const ACTIONS = {
    // ---- daily life
    setLife(s, p, a) {
      if (a.transport && TRANSPORT[a.transport]) { const T = TRANSPORT[a.transport]; if (T.own && !(vehOf(p)[T.own] > 0)) return no('Buy a {v} first.', { v: VEHICLES[T.own].name }); if (T.hire && lacks(s, p.country, 'transport')) return no('Nobody in {c} offers transport for hire. Walk or buy a vehicle.', { c: s.countries[p.country].name }); const e = hoursOk(s, p, { transport: a.transport }); if (e) return e; p.transport = a.transport; }
      if (a.food && FOOD[a.food]) p.food = a.food; if (a.life && LIFE[a.life]) p.life = a.life;
      return ok('Daily life choices saved');
    },
    chooseHome(s, p, a, C) {
      if (a.houseId === 'family') { leaveHome(s, p); p.home = 'family'; return ok('You now live with relatives (free, but crowded).'); }
      if (a.houseId === 'state') {
        const t = HOUSE[a.htype] ? a.htype : 'room'; if (t === 'villa') return no('The housing corporation has no villas');
        leaveHome(s, p); p.home = 'state:' + t; return ok('You rent a {t} from the National Housing Corporation.', { t: HOUSE[t].name });
      }
      const h = s.houses[a.houseId]; if (!h || h.country !== p.country) return no('House not available'); if (!h.ready) return no('The house is still being built. It is ready {d}.', { d: 'Y' + (Math.floor(h.readyDay / YEAR) + 1) + ' M' + (Math.floor((h.readyDay % YEAR) / MONTH) + 1) });
      if (p.home === h.id) return no('You already live here.');
      if (ownsHouse(s, p, h) && h.ownerType === 'player') { if (h.tenant && h.tenant !== 'npc' && h.tenant !== p.id) { const q = s.players[h.tenant]; if (q) { note(s, q.id, 'The owner of your {t} moved in. You now live with relatives.', { t: HOUSE[h.type].name }, 'home'); leaveHome(s, q); } } leaveHome(s, p); h.tenant = p.id; p.home = h.id; return ok('You moved into your own {t}. You pay no rent.', { t: HOUSE[h.type].name }); }
      if (h.tenant && h.tenant !== 'npc') return no('Already occupied');
      leaveHome(s, p); h.tenant = p.id; p.home = h.id; ownerNote(s, h, '{n} moved into your {t}.', { n: p.name, t: HOUSE[h.type].name });
      return ok('You moved into a {t} for {r}/month.', { t: HOUSE[h.type].name, r: money(h.rent) });
    },
    buildHouse(s, p, a, C) {
      const t = HOUSE[a.htype] ? a.htype : null; if (!t) return no('Choose a house type');
      const con = s.orgs[a.contractorId]; if (!con || !con.open || con.market !== 'construction' || con.country !== p.country) return no('Choose a construction company'); if (after7(s) && con.system && !p.isBot) return no('The state construction agency no longer builds for citizens. Choose a company owned by a citizen.');
      const cost = HOUSE[t].cost * con.price / MARKETS.construction.p0;
      let owner = p.id; let payer = p;
      if (a.orgId) { const o = s.orgs[a.orgId]; if (!o || o.ind !== 'realestate' || !canManage(p, o)) return no('Not allowed'); if (o.cash < cost) return no('Not enough money'); o.cash -= cost; owner = o.id; }
      else { if (p.cash + p.deposit < cost) return no('You need {x}', { x: money(cost) }); pay(s, p, cost); spend(p, 'investment', cost); }
      con.cash += cost; con.revM += cost; con.inputsM += cost * 0.4; demandAdd(s, p.country, 'materials', cost * 0.4); con.cash -= cost * 0.4;
      const id = nid(s, 'h'); s.houses[id] = { id, country: p.country, type: t, owner, ownerType: a.orgId ? 'org' : 'player', rent: r0(HOUSE[t].rent * C.cpi / 100), tenant: null, ready: false, readyDay: s.day + HOUSE[t].days, builtBy: con.name };
      log(s, p.country, p.name, 'started building a {t} with {c}', { t: HOUSE[t].name, c: con.name });
      return ok('Construction started. Ready in {d} days.', { d: HOUSE[t].days });
    },
    setRent(s, p, a) { const h = s.houses[a.houseId]; if (!h || !ownsHouse(s, p, h)) return no('Not your house'); h.rent = num(a.rent); if (h.tenant === 'npc' && h.rent > marketRent(s, h) * 1.2) h.tenant = null; return ok('Rent updated'); },
    sendMoney(s, p, a, C) {
      const q = s.players[a.to]; const amt = num(a.amount); if (!q || q === p) return no('Choose who to pay'); if (amt <= 0) return no('Enter an amount');
      if (C.shocks.cyber) return no('Mobile money is down (cyber attack).');
      const got = amt * xr(s, p.country, q.country); const qb = s.orgs[q.bankId]; const toBank = qb && qb.open && q.bankId;
      const credit = () => { if (toBank) { q.deposit += got; qb.cash += got; bankTx(s, q, got, 'Transfer from {n}', { n: p.name }, 'in'); } else q.cash += got; earn(q, 'money received', got, true); note(s, q.id, '{n} sent you {x}.', { n: p.name, x: money(got) }, 'money'); };
      if (a.from === 'bank') {
        const b = s.orgs[p.bankId]; if (!b || !b.open) return no('You have no bank account yet.'); const fee = Math.max(bankFee(s, p, 1000), r0(amt * 0.003));
        if (p.deposit < amt + fee) return no('Not enough money in your bank account: you have {x}.', { x: money(p.deposit) });
        p.deposit -= amt; b.cash -= amt; bankTx(s, p, -amt, 'Transfer to {n}', { n: q.name }, 'tr'); p.deposit -= fee; b.feeInc = (b.feeInc || 0) + fee; bankTx(s, p, -fee, 'Transfer charge', null, 'charge'); spend(p, 'bank charges', fee); spend(p, 'money sent', amt);
        credit(); return ok('Sent {x} from your bank account (transfer charge {f}).', { x: money(amt), f: money(fee) });
      }
      const fee = r0(amt * C.bot.mmFee); if (p.cash + p.deposit < amt + fee) return no('Not enough money');
      pay(s, p, amt + fee); spend(p, 'money sent', amt); spend(p, 'mobile money fees', fee); const tel = s.orgs[p.providerId] && s.orgs[p.providerId].open ? s.orgs[p.providerId] : s.orgs['S' + p.country + 'telecom']; tel.cash += fee; tel.revM += fee;
      credit(); return ok('Sent {x} (fee {f}).', { x: money(amt), f: money(fee) });
    },
    // ---- education
    sitPSLE(s, p, a, C) {
      const sc = schoolOf(p); if (hasSchool(p, 'psle')) return no('You already passed the primary school examination.'); if (sc.pri) return no('You are already in primary school.'); if (p.quiz) return no('Finish your open test first.');
      const e = hoursOk(s, p, { study: 3 }); if (e) return e;
      const fee = r0(SCHOOL.psle.fee * C.cpi / 100); if (p.cash + p.deposit < fee) return no('The fee is {x}.', { x: money(fee) });
      pay(s, p, fee); spend(p, 'fees', fee); govIn(s, p.country, fee, 'Examination fees'); p.decided = true;
      sc.pri = { start: s.day, examDay: s.day + COURSE.psle.win[0], close: s.day + COURSE.psle.win[1] };
      return ok('You enrolled in primary school (fee {x}). It lasts {d} days: the PSLE opens on day {e} and stays open {w} days. Pass mark 50%.', { x: money(fee), d: COURSE.psle.len, e: COURSE.psle.win[0], w: COURSE.psle.win[1] - COURSE.psle.win[0] });
    },
    enrolSecondary(s, p, a, C) {
      const sc = schoolOf(p); if (!hasSchool(p, 'psle')) return no('Pass the primary school examination (PSLE) first.'); if (hasSchool(p, 'csee')) return no('You already passed the secondary school examination.');
      if (sc.sec) return no('You are already enrolled in secondary school.'); if (p.quiz) return no('Finish your open test first.');
      const e = hoursOk(s, p, { study: 3 }); if (e) return e;
      const resit = sc.csee != null; const fee = r0((resit ? SCHOOL.csee.fee : SCHOOL.csee.enrol + SCHOOL.csee.fee) * C.cpi / 100); if (p.cash + p.deposit < fee) return no('You need {x} for fees.', { x: money(fee) });
      pay(s, p, fee); spend(p, 'fees', fee); govIn(s, p.country, fee * 0.5, 'School fees'); demandAdd(s, p.country, 'education', fee * 0.5); p.decided = true;
      sc.sec = { start: s.day, examDay: s.day + COURSE.csee.win[0], close: s.day + COURSE.csee.win[1] };
      return ok('You enrolled in secondary school (fees {x}). It lasts {d} days: the CSEE opens on day {e} and stays open {w} days. Pass mark 50%.', { x: money(fee), d: COURSE.csee.len, e: COURSE.csee.win[0], w: COURSE.csee.win[1] - COURSE.csee.win[0] });
    },
    applyStudy(s, p, a, C) {
      const lv = numf(a.level); const pr = PROG[lv]; if (!pr || !FIELDS[a.field]) return no('Choose a programme and field');
      if (p.study) return no('You are already studying'); if (p.applied) return no('You already applied. Wait for the intake or withdraw the application.'); if (p.edu.level < pr.req) return no('You need a {l} first', { l: LEVELS[pr.req] }); if (pr.req === 0 && !hasSchool(p, 'csee')) return no('You need the Certificate of Secondary Education (CSEE) with at least 50% first. See School examinations in the Study tab.');
      if (p.edu.level >= lv && p.edu.awards.some((x) => x.level === lv && x.field === a.field)) return no('You already hold this award');
      const part = a.mode === 'part';
      if (!p.isBot) { if (part) { const e = hoursOk(s, p, { study: 4 }); if (e) return e; } if (p.quiz) return no('Finish your open test first.'); const cm = sendVia(s, p, a.via, 'application'); if (!cm.ok) return cm; }
      const qs = pickQ(s, a.field, Math.max(1, lv - 1), 5, lv <= 2, p);
      p.applied = { level: lv, field: a.field, part, heslb: !!a.heslb, day: s.day, score: null };
      p.quiz = { kind: 'entrance', qids: qs.map((q) => q.id), due: s.day + Math.max(10, realDays(s, 120)) };
      p.decided = true; if (p.status === 'new') p.status = 'applicant';
      return ok('Application submitted. Answer the entrance test.');
    },
    answerQuiz(s, p, a) {
      if (!p.quiz) return no('No test pending'); const ans = Array.isArray(a.answers) ? a.answers : []; const bank = QB();
      let right = 0; p.quiz.qids.forEach((id, i) => { const q = bank.find((x) => x.id === id); if (q && Number(ans[i]) === q.a) right++; });
      return finishQuiz(s, p, right / p.quiz.qids.length);
    },
    dropStudy(s, p) { if (!p.study) return no('Not studying'); p.study = null; if (p.quiz && p.quiz.kind === 'exam') p.quiz = null; if (!p.job) p.status = 'seeking'; return ok('You left your programme.'); },
    withdrawApplication(s, p) { p.applied = null; if (p.quiz && p.quiz.kind === 'entrance') p.quiz = null; return ok('Application withdrawn'); },
    // ---- work
    setGig(s, p, a, C) {
      const G = GIGS[a.gig]; if (!G) return no('Choose a type of work'); if (p.gig === a.gig && !p.cj) return no('You already do this work.');
      if (G.needSchool && !hasSchool(p, 'csee')) return no('This work needs the secondary school certificate (CSEE).');
      if (p.cj) return no('Leave your casual post first.');
      if (!G.asset && !G.self && !freeGigs(s)) return no('After the first week, {g} work must be advertised by an employer. Take a casual vacancy below.', { g: G.name });
      if (G.asset && assetOwned(p, G.asset) - assetUsed(s, p, G.asset) < 1) {
        const A = ASSETS[G.asset] || VEHICLES[G.asset]; const cost = r0(A.cost * C.cpi / 100); if (p.cash + p.deposit < cost) return no('You need {x} to buy a {a} for this work.', { x: money(cost), a: A.name });
        pay(s, p, cost); spend(p, 'business equipment', cost); demandAdd(s, p.country, 'goods', cost * 0.5); demandAdd(s, p.country, 'retail', cost * 0.5); if (VEHICLES[G.asset]) vehOf(p)[G.asset] = (vehOf(p)[G.asset] || 0) + 1; else assetsOf(p)[G.asset] = (assetsOf(p)[G.asset] || 0) + 1;
      }
      p.gig = a.gig; p.decided = true; if (!p.job && p.status === 'new') p.status = 'seeking';
      return ok(p.job ? 'Saved. You will do this work whenever you are without a job.' : 'You now work as: {g}.', { g: G.name });
    },
    rest(s, p, a) {
      if (a.on) {
        if (p.rest) return no('You are already on a break.'); if (p.jail) return no('Not possible in prison.'); if (p.moving) return no('Not possible while travelling.');
        const days = clamp(Math.floor(numf(a.days) || 0), 0, 720); p.rest = { since: s.day, until: days ? s.day + days : null };
        return ok(days ? 'You are on a break for {d} days. Your costs and health loss fall to 20% of normal; wages, casual work and studies stop; your businesses keep running.' : 'You are on a break until you come back. Your costs and health loss fall to 20% of normal; wages, casual work and studies stop; your businesses keep running.', { d: days });
      }
      if (!p.rest) return no('You are not on a break.'); const d = s.day - p.rest.since; p.rest = null;
      return ok('Welcome back after {d} days. Breaks lower your final performance score a little.', { d });
    },
    seekWork(s, p) { if (p.study && !p.study.part) return no('Full-time students cannot take jobs.'); p.decided = true; if (!p.job) p.status = 'seeking'; return ok('You are looking for work. Apply in Jobs.'); },
    applyJob(s, p, a) {
      const j = s.jobs[a.jobId]; if (!j || !j.open) return no('Vacancy closed');
      const o = s.orgs[j.orgId]; if (!o || o.country !== p.country) return no('Not in your country');
      if (p.study && !p.study.part) return no('Full-time students cannot take jobs.');
      if (pupil(p) && !p.halfPay && !p.isBot) return no('Pupils in primary and secondary school may not work. To work at half pay, tick "Work at half pay" in the Study tab.');
      if (p.edu.level < j.minLevel) return no('Requires at least {l}', { l: LEVELS[j.minLevel] });
      if (o.kind === 'inst' && p.citizen !== o.country) return no('Public posts are for citizens only.');
      if (p.record.length && o.kind === 'inst') return no('A criminal record bars you from public office.');
      p.apps = p.apps.filter((id) => s.apps[id]); if (p.apps.some((id) => s.apps[id].jobId === j.id && s.apps[id].status === 'pending')) return no('Already applied');
      if (!p.isBot) {
        const e = hoursOk(s, p, { job: o.kind === 'inst' ? 8 : j.role === 'manager' ? 9 : 8 }); if (e) return e;
        if (j.kind === 'prof' && String(a.msg || '').trim().length < 10) return no('Write a short application letter (at least 10 characters) to the employer.');
        if (p.quiz && !gradeA(p, j.minLevel)) return no('Finish your open test first.');
        const cm = sendVia(s, p, a.via, 'application'); if (!cm.ok) return cm;
      }
      const id = nid(s, 'a'); s.apps[id] = { id, jobId: j.id, pid: p.id, day: s.day, interview: null, status: 'pending', msg: String(a.msg || '').trim().slice(0, 300) || null }; p.apps.push(id); if (!p.isBot) { const L = p.appLog || (p.appLog = []); L.push({ id, d: s.day, t: j.title, o: o.name, w: j.wage }); if (L.length > 40) L.shift(); }
      p.decided = true; if (p.status === 'new') p.status = 'seeking';
      if (gradeA(p, j.minLevel)) {
        const ap = s.apps[id]; ap.interview = 1; ap.gradeA = true; const human = o.kind !== 'inst' && !o.system && o.owners.some((q) => s.players[q] && !s.players[q].isBot);
        if (!human && hireApp(s, ap)) return ok('Grade A: you were hired without an interview as {t} at {o}.', { t: j.title, o: o.name });
        if (human) o.owners.forEach((q) => note(s, q, '{n} (grade A) applied for {t}: no interview needed.', { n: p.name, t: j.title }, 'job'));
        return ok('Grade A: no interview needed. The employer decides soon.');
      }
      if (!p.isBot) {
        const fld = j.kind === 'prof' ? (j.field || bestField(fitOf(o))) : 'gen'; const qs = pickQ(s, fld, clamp(j.minLevel, 1, 4), 5, j.kind !== 'prof', p);
        p.quiz = { kind: 'interview', appId: id, qids: qs.map((q) => q.id), due: s.day + Math.max(5, realDays(s, 120)) };
        return ok('Applied. Answer the 5 interview questions within 5 days. Pass mark 50%.');
      }
      s.apps[id].interview = clamp(p.ability + (rng(s) - 0.5) * 0.3, 0, 1); if (s.apps[id].interview < PASS) s.apps[id].status = 'failed';
      return ok('Application sent to {o}.', { o: o.name });
    },
    quitJob(s, p) { if (!p.job) return no('No job'); release(s, p.id, 'You resigned from {o}.', { o: (s.orgs[p.job.orgId] || {}).name }); return ok('Resigned'); },
    // ---- companies (registry)
    startOrg(s, p, a, C) {
      const ind = IND[a.ind]; if (!ind) return no('Choose an industry');
      const legal = LEGAL_FORMS[a.legal] ? a.legal : 'limited';
      if (ind.fin && legal !== 'limited') return no('Banks, insurers and developers must be limited companies.');
      const host = a.country && s.countries[a.country] ? a.country : p.country; const H = s.countries[host]; const abroad = host !== p.country;
      if (abroad && (s.cfg.closed || s.cids.length < 2)) return no('This is a closed economy');
      const pd = profDisc(p, a.ind); const cap = num(a.capital); const minCap = r0(ind.minCap * H.cpi / 100 * (1 - pd.d)); // amounts in the host country's currency; professionals start for less
      if (cap < minCap) return no('Minimum capital is {x}', { x: money(minCap) + ' ' + H.currency });
      if (ind.telecom && H.tcraLicense === false) return no('Telecom licences are suspended by the regulator');
      const parent = a.parentId ? s.orgs[a.parentId] : null;
      if (a.parentId && (!parent || !parent.open || !parent.owners.includes(p.id) || parent.kind === 'inst')) return no('Choose one of your companies');
      const fee = REG_FEES[legal] * H.cpi / 100 * (1 - pd.fee) + (abroad ? H.immig.permit : 0);
      const gl = parent ? 0 : num(a.govLoan); const gRate = govRate(s, host);
      if (gl > 0) {
        const maxL = r0(Math.max(minCap * 3, 50e6 * H.cpi / 100));
        if (gl > cap * 0.8) return no('A government loan covers at most 80% of the capital: put in at least 20% yourself.');
        if (gl > maxL) return no('The government lends at most {x} for one business.', { x: money(maxL) });
        if (p.credit < 0.5) return no('Your credit rating is too low for a government loan.');
        if (Object.values(s.loans).some((l) => l.gov && l.by === p.id && (l.status === 'default' || l.status === 'active' && l.missed >= 2))) return no('You are behind on an earlier government loan.');
        if (String(a.plan || '').trim().length < 10) return no('Describe your business plan in a short message (at least 10 characters).');
      }
      const own = cap - gl; const kHome = xr(s, host, p.country);
      if (parent) { const need = (own + fee) * xr(s, host, parent.country); if (parent.cash < need) return no('{o} does not have enough cash ({x} needed).', { o: parent.name, x: money(need) }); }
      else if (p.cash + p.deposit < (own + fee) * kHome) return no('Not enough money: you need {x} for the capital and fees.', { x: money((own + fee) * kHome) });
      const avail = freeNames(s, a.ind, host); let name, ranOut = false;
      if (avail.length) { name = avail.find((x) => x === String(a.name || '').trim()); if (!name) return no('Choose a company name from the list'); }
      else { name = autoName(s, p, a.ind, host); ranOut = nameList(s, a.ind, host).length > 0; }
      if (parent) parent.cash -= (own + fee) * xr(s, host, parent.country); else { const paid = pay(s, p, (own + fee) * kHome); spend(p, 'investment', paid); }
      govIn(s, host, fee, abroad ? 'Registration & investment permits' : 'Registration fees'); NM(s).used[name.toLowerCase()] = 1;
      const kind = ind.fin || 'firm'; const owners = parent ? parent.owners.slice() : [p.id];
      const o = newOrg(s, { kind, ind: a.ind, market: ind.market || null, legal, country: host, name, owners, cash: cap, price: ind.market ? H.prices[ind.market] : 0, lendRate: H.bot.rate + (ind.micro ? 0.18 : 0.08), depRate: Math.max(0.01, H.bot.rate - 0.02), taxAuto: true, foreignOwned: abroad, parentId: parent ? parent.id : null, homeOf: p.country });
      if (kind === 'firm') { const sp = cap * 0.6; o.cash -= sp; o.K = sp / 1e6 / (H.prices.construction / MARKETS.construction.p0) * (1 + pd.d); demandAdd(s, host, 'construction', sp * 0.5); demandAdd(s, host, 'goods', sp * 0.5); }
      owners.forEach((id) => { const q = s.players[id]; if (q && !q.owns.includes(o.id)) q.owns.push(o.id); });
      o.capIn = own; o.founder = p.id; if (ranOut && !s.cfg.autoNames && !p.isBot) adminNote(s, o); if (!p.isBot) { const own0 = s.players[owners[0]]; if (own0 && own0.id === p.id) autoSelf(s, o, p); } else o.self = { manager: p.id, specialist: p.id, worker: p.id };
      if (gl > 0) {
        const fund = govFund(s, host); govOut(s, host, gl, 'Business development loans'); const months = clamp(Math.floor(numf(a.govMonths) || 60), 12, 120), grace = clamp(Math.floor(numf(a.govGrace) || 6), 0, 12); const lid = nid(s, 'l');
        s.loans[lid] = { id: lid, bankId: fund.id, btype: 'org', bid: o.id, by: p.id, principal: gl, balance: gl, rate: gRate, fixedRate: gRate, months, grace, missed: 0, status: 'active', purpose: String(a.plan || '').trim().slice(0, 60), day: s.day, country: host, start: s.day, nextDue: s.day + MONTH * (1 + grace), gov: true };
        note(s, p.id, 'Government business loan of {x} at {r}% for {o}: repay over {m} months after {g} months of grace.', { x: money(gl), r: (gRate * 100).toFixed(1), o: name, m: months, g: grace }, 'bank');
      }
      p.decided = true; if (!p.job && !p.study) p.status = 'owner';
      log(s, host, p.name, 'registered {k} "{n}" ({l})', { k: ind.name, n: name, l: LEGAL_FORMS[legal] });
      news(s, host, abroad ? 'Foreign investor {p} from {c} registers {n} ({k})' : 'New company registered: {n} ({k})', { n: name, k: ind.name, p: p.name, c: s.countries[p.country].name }, 'biz');
      if (pd.d > 0) note(s, p.id, 'As a {l} holder in {f}, you opened {n} with a professional discount: {d}% less minimum capital, {e}% off the registration fee and more equipment for your money.', { l: LEVELS[pd.lv], f: FIELDS[pd.f], n: name, d: Math.round(pd.d * 100), e: Math.round(pd.fee * 100) }, 'biz');
      return ok(abroad ? '{n} is registered in {h} as a foreign investment.' : '{n} is registered.', { n: name, h: H.name });
    },
    joinOrg(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || o.system || o.kind === 'inst' || !o.open) return no('Not available');
      if (o.owners.includes(p.id)) return no('Already an owner'); if (o.owners.length >= 5) return no('Maximum 5 owners');
      if (o.legal === 'sole') return no('A sole proprietorship cannot take partners');
      const c = num(a.capital); if (c < 100000) return no('Minimum stake is 100,000'); if (p.cash + p.deposit < c) return no('Not enough money');
      if (o.joinRequests.some((r) => r.pid === p.id)) return no('You already asked to invest in {o}. Wait for the owners\' answer.', { o: o.name });
      o.joinRequests.push({ pid: p.id, capital: c, day: s.day }); o.owners.forEach((x) => note(s, x, '{n} wants to invest {x} in {o}.', { n: p.name, x: money(c), o: o.name }, 'biz'));
      return ok(o.owners.every((x) => s.players[x] && s.players[x].isBot) ? 'Request sent. The owners are AI citizens and answer within a day.' : 'Request sent to the owners.');
    },
    approveJoin(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id)) return no('Not allowed');
      const i = o.joinRequests.findIndex((r) => r.pid === a.pid); if (i < 0) return no('No such request'); const r = o.joinRequests.splice(i, 1)[0];
      const q = s.players[r.pid]; if (!a.accept || !q) { if (q) note(s, q.id, 'Your request to join {o} was declined.', { o: o.name }, 'biz'); return ok('Declined'); }
      if (o.owners.length >= 5) return no('Maximum 5 owners');
      const paid = pay(s, q, r.capital); o.cash += paid * xr(s, q.country, o.country); o.capIn = (o.capIn || 0) + paid * xr(s, q.country, o.country); o.owners.push(q.id); q.owns.push(o.id); if (!q.job && !q.study) q.status = 'owner';
      note(s, q.id, 'You are now a co-owner of {o}.', { o: o.name }, 'biz'); return ok('Accepted');
    },
    setPrice(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind !== 'firm') return no('Not allowed');
      if (a.auto) { o.autoPrice = true; return ok('Automatic pricing on'); }
      const pr = numf(a.price); if (!(pr > 0)) return no('Enter a price'); o.price = pr; o.autoPrice = false; return ok('Price set');
    },
    postJob(s, p, a, C) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed');
      const role = FIRM_ROLES[a.role] ? a.role : 'worker'; const R = FIRM_ROLES[role];
      const wage = num(a.wage); if (wage < C.labour.minWage) return no('Wage is below the minimum wage ({x}/month)', { x: money(C.labour.minWage) });
      if (o.staff.length + openSlots(s, o) >= 5) return no('An organisation can employ at most 5 players (hire casual workers for more labour).');
      const ind = IND[o.ind] || {};
      const title = String(a.title || (role === 'specialist' ? ind.spec : role === 'worker' ? ind.worker : R.title) || R.title).slice(0, 40);
      const id = nid(s, 'j');
      s.jobs[id] = { id, orgId: o.id, country: o.country, role, kind: R.kind, title, wage, minLevel: R.kind === 'prof' ? clamp(numf(a.minLevel) || 1, 1, 4) : 0, field: FIELDS[a.field] ? a.field : (R.field || null), slots: 1, open: true, day: s.day };
      if (s._joI && s._joI.d === s.day) s._joI.m[o.id] = 1;
      log(s, o.country, p.name, 'advertised {t} at {o}', { t: title, o: o.name });
      return ok('Vacancy advertised');
    },
    closeJob(s, p, a) { const j = s.jobs[a.jobId]; if (!j || !canManage(p, s.orgs[j.orgId])) return no('Not allowed'); j.open = false; return ok('Vacancy closed'); },
    hire(s, p, a) {
      const ap = s.apps[a.appId]; const j = ap && s.jobs[ap.jobId]; const o = j && s.orgs[j.orgId]; if (!o || !canManage(p, o)) return no('Not allowed');
      if (a.reject) { ap.status = 'rejected'; note(s, ap.pid, 'Your application for {t} at {o} was not successful.', { t: j.title, o: o.name }, 'job'); return ok('Rejected'); }
      return hireApp(s, ap) ? ok('Hired') : no('Could not hire this applicant');
    },
    fire(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); if (!o.staff.some((e) => e.pid === a.pid)) return no('Not an employee'); release(s, a.pid, 'You were laid off by {o}.', { o: o.name }); return ok('Laid off'); },
    setWage(s, p, a, C) { const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst') return no('Not allowed'); const e = o.staff.find((x) => x.pid === a.pid); if (!e) return no('Not an employee'); const w = num(a.wage); if (w < C.labour.minWage) return no('Below minimum wage'); const agreed = o.cut && o.cut.ans && o.cut.ans[a.pid] === 'yes'; if (w < e.wage && !agreed) { e.forced = { from: (e.forced || {}).from || e.wage, to: w, day: (e.forced || {}).day || s.day }; o.forcedCut = true; } else if (e.forced && w >= e.forced.from) delete e.forced; e.wage = w; const q = s.players[a.pid]; if (q.job) q.job.wage = w; note(s, q.id, 'Your salary is now {x}/month.', { x: money(w) }, 'job'); return ok('Salary updated'); },
    setAutoRun(s, p, a) { const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id)) return no('Only owners can decide this'); if (a.on) { const m = mgrOf(s, o); if (!m && !(o.mgrPow && o.mgrPow.pend)) return no('Hire a general manager first'); o.autoRun = true; o.ownerShare = a.share != null && a.share !== '' ? clamp(numf(a.share) || 0, 0, 100) : (o.ownerShare != null ? o.ownerShare : 50);
        if (a.mode) { // what the manager may do, his goals, and (for full control) the profit target he must reach to be paid
          const full = a.mode === 'full'; const P0 = o.mgrPow || {}; const tgt = r0(numf(a.profitTarget) || 0);
          if (full && !(tgt > 0)) return no('For full control, set a monthly profit target.');
          const perms = {}; MGR_PERMS.forEach((k) => { perms[k] = full || yes48(a['p_' + k]); });
          o.mgrPow = { mode: full ? 'full' : 'select', perms, maxStaff: clamp(Math.round(num(a.maxStaff) || 0), 0, 50), maxCasual: clamp(Math.round(num(a.maxCasual) || 0), 0, 200), salesGoal: r0(numf(a.salesGoal) || 0), prodGoal: r0(numf(a.prodGoal) || 0), profitTarget: full ? tgt : 0, missed: P0.missed || 0, hist: P0.hist || [], pend: P0.pend || false };
          if (full) return ok('{m} now runs {o} with full control. Monthly profit target: {t}. If it is missed, {m} is not paid that month; after 3 missed months {m} is replaced.', { m: m ? m.name : '', o: o.name, t: money(tgt) });
          return ok('{m} now runs {o} with the powers you ticked.', { m: m ? m.name : '', o: o.name });
        }
        return ok('{m} now runs {o} with full authority and sends you {p}% of the monthly profit. You can take back control at any time.', { m: m.name, o: o.name, p: o.ownerShare }); } o.autoRun = false; return ok('You run {o} yourself again.', { o: o.name }); },
    hireManager(s, p, a, C) { return NEW46.requestAI(s, p, Object.assign({}, a, { role: 'manager' }), C); },
    hireManagerOld(s, p, a, C) {
      const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id) || !o.open) return no('Only owners can decide this'); if (mgrOf(s, o)) return no('{o} already has a general manager.', { o: o.name });
      if (o.staff.length >= 5) return no('An organisation can employ at most 5 players (hire casual workers for more labour).');
      const wage = mktWage(C, 2); const fee = r0(wage / 2);
      if (o.cash >= fee) o.cash -= fee; else if (p.cash + p.deposit >= fee) pay(s, p, fee); else return no('The recruitment fee is {x}. Neither the company nor you have enough money.', { x: money(fee) });
      demandAdd(s, o.country, 'professional', fee);
      const field = Object.keys(fitOf(o)).sort((x, y) => fitOf(o)[y] - fitOf(o)[x])[0] || 'bus';
      const id = addPlayer(s, { country: o.country, isBot: true, name: botName(s), lang: p.lang }); const q = s.players[typeof id === 'string' ? id : id.id];
      const gpa = 0.6 + rng(s) * 0.3; q.edu.awards.push({ level: 2, field, gpa, cls: gpa >= 0.7 ? 'First Class' : 'Upper Second', day: s.day }); q.edu.level = 2; q.edu.field = field; q.edu.gpa = gpa; q.plan = 'work'; q.decided = true; q.ability = 0.6 + rng(s) * 0.3; q.integrity = 0.6 + rng(s) * 0.4; q.cash = 600000;
      const jid = nid(s, 'j'); s.jobs[jid] = { id: jid, orgId: o.id, country: o.country, role: 'manager', kind: 'prof', title: FIRM_ROLES.manager.title, wage, minLevel: 2, field, slots: 1, open: true, day: s.day }; Object.values(s.jobs).forEach((j) => { if (j.orgId === o.id && j.role === 'manager' && j.open && j.id !== jid) j.open = false; });
      const aid = nid(s, 'a'); s.apps[aid] = { id: aid, jobId: jid, pid: q.id, day: s.day, interview: 0.7, status: 'pending' }; q.apps.push(aid);
      if (!hireApp(s, s.apps[aid])) return no('Could not hire this applicant');
      if (a.autoRun) o.autoRun = true;
      return ok('{n} ({q}) is now general manager of {o} at {x}/month. Recruitment fee {f}.', { n: q.name, q: qualLabel(q), o: o.name, x: money(wage), f: money(fee) });
    },
    decide(s, p, a) { const d = p.dilemma; if (!d || d.id !== a.dId) return no('This decision is no longer open.'); if (!d.opts.some((x) => x.k === a.opt)) return no('Choose one of the options'); const r = resolveDilemma(s, p, d, a.opt); p.dilemma = null; p.dlmNext = s.day + dlmGap(s); p.decisions = (p.decisions || 0) + 1; p.dHist = (p.dHist || []).concat([{ d: s.day, kind: d.kind, k: a.opt, ok: !!r.ok }]).slice(-20); return r.ok ? r : ok('Decision recorded, but: ' + T0(r)); },
    setCasual(s, p, a, C) { const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind !== 'firm') return no('Not allowed'); o.casual = clamp(num(a.count), 0, 200); return ok('You now employ {n} casual workers at {x}/month each.', { n: o.casual, x: money(C.labour.minWage) }); },
    invest(s, p, a, C) { const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind !== 'firm') return no('Not allowed'); const x = num(a.amount); if (x <= 0 || x > o.cash) return no('Not enough cash in the company'); o.cash -= x; o.K += x / 1e6 / (C.prices.construction / MARKETS.construction.p0); demandAdd(s, o.country, 'construction', x * 0.5); demandAdd(s, o.country, 'goods', x * 0.5); log(s, o.country, p.name, '{o} invested {x}', { o: o.name, x: money(x) }); return ok('Equipment bought'); },
    fund(s, p, a) { const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id)) return no('Not an owner'); const x = num(a.amount); if (x > 0 && p.cash + p.deposit >= x) o.capIn = (o.capIn || 0) + x; if (x <= 0) return no('Enter an amount'); const paid = pay(s, p, x); spend(p, 'money put into my companies', paid); const got = paid * xr(s, p.country, o.country); o.cash += got; if (o.distress) { o.distress.need = r0(o.distress.need - got); if (o.distress.need <= 0) { o.distress = null; o.lossM = 0; return ok('Added {x}. {o} is recapitalised and safe from confiscation. Raise prices above cost to stop the losses.', { x: money(paid), o: o.name }); } return ok('Added {x}. Add {y} more to save {o}.', { x: money(paid), y: money(o.distress.need), o: o.name }); } return ok('Added {x}', { x: money(paid) }); },
    dividend(s, p, a, C) {
      const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id)) return no('Not an owner'); const x = num(a.amount); if (x <= 0 || x > o.cash) return no('Not enough cash');
      if (o.kind === 'bank' && o.cash - x < C.bot.rr * bankDeposits(s, o.id)) return no('This would breach the reserve requirement');
      if (o.dues.some((d) => d.overdue)) return no('Pay overdue taxes before paying dividends');
      o.cash -= x; o.divPaid = (o.divPaid || 0) + x; const wht = x * 0.1; govIn(s, o.country, wht, 'Withholding tax'); const each = (x - wht) / o.owners.length;
      o.owners.forEach((id) => { const q = s.players[id]; if (q) { q.cash += each * xr(s, o.country, q.country); earn(q, 'dividends', each * xr(s, o.country, q.country)); note(s, id, 'Dividend from {o}: {x} (after 10% withholding tax).', { o: o.name, x: money(each) }, 'money'); } });
      return ok('Dividend paid');
    },
    closeOrg(s, p, a) { const o = s.orgs[a.orgId]; if (!o || o.owners[0] !== p.id) return no('Only the lead owner can close the company'); liquidate(s, o, 'Closed voluntarily by the owners'); return ok('Company closed'); },
    // ---- taxes
    payTax(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed');
      let paidAll = 0; o.dues.forEach((d) => { const x = Math.min(o.cash, d.amount); if (x <= 0) return; o.cash -= x; d.amount -= x; paidAll += x; govIn(s, o.country, x, d.line); });
      o.dues = o.dues.filter((d) => d.amount > 1);
      if (o.penalties > 0 && o.cash > 0) { const x = Math.min(o.cash, o.penalties); o.cash -= x; o.penalties -= x; govIn(s, o.country, x, 'Penalties & interest'); paidAll += x; }
      if (!o.dues.length && o.penalties < 1) o.enforce = 0;
      return paidAll ? ok('Paid {x} to the Revenue Authority.', { x: money(paidAll) }) : no('Nothing paid (no dues or no cash)');
    },
    setTaxAuto(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); o.taxAuto = !!a.on; return ok(o.taxAuto ? 'Taxes will be filed and paid automatically on time' : 'You must now file and pay taxes yourself each month'); },
    declare(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); o.declared = clamp(numf(a.share), 0, 1); if (o.declared < 1) recordCrime(s, p, 'Tax evasion', 2, 0, 0.6, o.id); return ok('Declaration set to {x}% of true profit', { x: r0(o.declared * 100) }); },
    // ---- banking
    deposit(s, p, a) { const b = s.orgs[a.bankId]; if (!b || b.kind !== 'bank' || b.country !== p.country || !b.open) return no('Choose a bank'); const nb = noBank(s, b); if (nb) return nb; if (p.bankId && p.bankId !== b.id && p.deposit > 1) return no('Withdraw from your current bank first'); const x = num(a.amount); if (x <= 0) return no('Enter an amount'); if (x > p.cash) return no('Not enough cash: you have {x} in your wallet.', { x: money(p.cash) }); p.cash -= x; p.deposit += x; p.bankId = b.id; b.cash += x; bankTx(s, p, x, 'Cash deposit', null, 'dep'); return ok('Deposited {x}', { x: money(x) }); },
    withdraw(s, p, a) {
      const b = s.orgs[p.bankId]; if (!b || p.deposit <= 0) return no('Nothing to withdraw'); if (b.frozen && b.frozen[p.id]) return no('Your account is frozen by the Revenue Authority');
      const fee = (x) => Math.min(bankFee(s, p, 10000), Math.max(bankFee(s, p, 1000), r0(x * 0.005)));
      let x = Math.min(num(a.amount) || p.deposit, p.deposit); if (x + fee(x) > p.deposit) x = Math.max(0, p.deposit - fee(p.deposit)); const ch = fee(x); if (x <= 0) return no('Nothing to withdraw');
      p.deposit -= x; p.cash += x; b.cash -= x; bankTx(s, p, -x, 'Cash withdrawal', null, 'wd'); p.deposit -= ch; b.feeInc = (b.feeInc || 0) + ch; bankTx(s, p, -ch, 'Withdrawal charge', null, 'charge'); spend(p, 'bank charges', ch);
      return ok('Withdrew {x} (bank charge {f}).', { x: money(x), f: money(ch) });
    },
    requestStatement(s, p, a) {
      const b = s.orgs[p.bankId]; if (!b && !(p.bst || []).length) return no('You have no bank account yet.');
      const days = [30, 90, 360].includes(numf(a.days)) ? numf(a.days) : 30; const fee = bankFee(s, p, 2000);
      if (p.deposit >= fee) { p.deposit -= fee; if (b) { b.cash += fee; b.feeInc = (b.feeInc || 0) + fee; } bankTx(s, p, -fee, 'Bank statement fee', null, 'charge'); } else if (p.cash >= fee) { p.cash -= fee; if (b) b.cash += fee; } else return no('The statement fee is {x}.', { x: money(fee) });
      spend(p, 'bank charges', fee); p.stmt = { d: s.day, from: Math.max(0, s.day - days), days, bank: b ? b.name : '' };
      return ok('Your bank statement for the last {d} days is ready (fee {x}). See the Money tab.', { d: days, x: money(fee) });
    },
    applyLoan(s, p, a, C) {
      const b = s.orgs[a.bankId]; if (!b || b.kind !== 'bank' || b.country !== p.country || !b.open) return no('Choose a bank'); const nb = noBank(s, b); if (nb) return nb;
      const x = num(a.amount); if (x < 50000) return no('Minimum loan is 50,000');
      let btype = 'player', bid = p.id; if (a.orgId) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); if (o.country !== p.country) return no('Apply at a bank in the country where the company is.'); btype = 'org'; bid = o.id; }
      if (!p.isBot && String(a.purpose || '').trim().length < 5) return no('Write the purpose of the loan in a short message to the bank.');
      if (!p.isBot) { const cm = sendVia(s, p, a.via, 'loan application'); if (!cm.ok) return cm; }
      const months = clamp(Math.floor(numf(a.months) || 12), 1, 240);
      const id = nid(s, 'l');
      s.loans[id] = { id, bankId: b.id, btype, bid, by: p.id, principal: x, balance: x, rate: b.lendRate, months, grace: clamp(num(a.graceMonths), 0, 60), missed: 0, status: 'pending', purpose: String(a.purpose || '').slice(0, 60), day: s.day, country: p.country };
      const human = b.owners.some((o) => s.players[o] && !s.players[o].isBot);
      if (b.system || !human) autoLoan(s, s.loans[id]); else b.owners.forEach((o) => note(s, o, 'Loan application: {x} from {n}.', { x: money(x), n: borrowerName(s, s.loans[id]) }, 'bank'));
      const l = s.loans[id]; return l.status === 'pending' ? ok('Application sent to {b}.', { b: b.name }) : l.status === 'active' ? ok('Loan approved by {b}.', { b: b.name }) : no('{b} rejected the loan.', { b: b.name });
    },
    decideLoan(s, p, a) { const l = s.loans[a.loanId]; const b = l && s.orgs[l.bankId]; if (!canManage(p, b)) return no('Not allowed'); if (l.status !== 'pending') return no('Already decided'); if (a.accept) return disburse(s, l) ? ok('Loan paid out') : no('Not enough liquidity above the reserve requirement'); l.status = 'rejected'; note(s, l.by, 'Your loan application to {b} was rejected.', { b: b.name }, 'bank'); return ok('Rejected'); },
    repayLoan(s, p, a) {
      const l = s.loans[a.loanId]; if (!l || l.status !== 'active') return no('Not an active loan');
      if (!(l.by === p.id || (l.btype === 'org' && canManage(p, s.orgs[l.bid])))) return no('Not your loan');
      const x = Math.min(num(a.amount) || l.balance, l.balance); let paid;
      if (l.btype === 'org') { const o = s.orgs[l.bid]; paid = Math.min(o.cash, x); o.cash -= paid; } else paid = pay(s, p, x);
      l.balance -= paid; s.orgs[l.bankId].cash += paid; if (l.balance < 1) { l.status = 'repaid'; l.balance = 0; } return ok('Repaid {x}', { x: money(paid) });
    },
    setRates(s, p, a, C) { const b = s.orgs[a.orgId]; if (!canManage(p, b) || b.kind !== 'bank') return no('Not allowed'); const lr = numf(a.lendRate) / 100, dr = numf(a.depRate) / 100; if (!(lr >= C.bot.rate)) return no('Lending rate cannot be below the central bank rate ({x}%)', { x: (C.bot.rate * 100).toFixed(2) }); if (!(dr >= 0 && dr < lr)) return no('Deposit rate must be between 0 and the lending rate'); b.lendRate = lr; b.depRate = dr; log(s, b.country, p.name, '{b} set lending {l}% and deposit {d}%', { b: b.name, l: a.lendRate, d: a.depRate }); return ok('Rates updated'); },
    // ---- insurance
    buyHealth(s, p, a) { const i = s.orgs[a.insurerId]; if (!i || i.kind !== 'insurer' || i.country !== p.country || !i.open) return no('Choose an insurer'); const prem = healthQuote(i, p); if (p.cash + p.deposit < prem) return no('The first monthly premium is {x}.', { x: money(prem) }); if (p.healthPolicy && s.policies[p.healthPolicy]) s.policies[p.healthPolicy].active = false; const id = nid(s, 'po'); s.policies[id] = { id, kind: 'health', insurerId: i.id, holder: p.id, active: true, premium: prem, health: r0(p.health), day: s.day }; p.healthPolicy = id; const paid = pay(s, p, prem); spend(p, 'insurance', paid); i.cash += paid; i.premiums = (i.premiums || 0) + paid; return ok('Health cover from {i}: {x} a month, fixed for as long as you keep it (priced on your health of {h}/100 today).', { i: i.name, x: money(prem), h: r0(p.health) }); },
    cancelHealth(s, p) { if (s.policies[p.healthPolicy]) s.policies[p.healthPolicy].active = false; p.healthPolicy = null; return ok('Health cover cancelled'); },
    buyBI(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind !== 'firm') return no('Not allowed'); const i = s.orgs[a.insurerId]; if (!i || i.kind !== 'insurer' || i.country !== o.country || !i.open) return no('Choose an insurer'); if (o.biPolicy && s.policies[o.biPolicy]) s.policies[o.biPolicy].active = false; const id = nid(s, 'po'); s.policies[id] = { id, kind: 'bi', insurerId: i.id, holder: o.id, active: true }; o.biPolicy = id; return ok('{o} now has business interruption cover with {i}: it pays when droughts, floods, epidemics, strikes, power cuts and similar shocks hit.', { o: o.name, i: i.name }); },
    cancelBI(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); if (o.biPolicy && s.policies[o.biPolicy]) s.policies[o.biPolicy].active = false; o.biPolicy = null; return ok('Cover cancelled'); },
    buyBiz(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind !== 'firm') return no('Not allowed'); const i = s.orgs[a.insurerId]; if (!i || i.kind !== 'insurer' || i.country !== o.country) return no('Choose an insurer'); if (o.bizPolicy && s.policies[o.bizPolicy]) s.policies[o.bizPolicy].active = false; const id = nid(s, 'po'); s.policies[id] = { id, kind: 'biz', insurerId: i.id, holder: o.id, active: true }; o.bizPolicy = id; return ok('{o} is insured', { o: o.name }); },
    setPremiums(s, p, a) { const i = s.orgs[a.orgId]; if (!canManage(p, i) || i.kind !== 'insurer') return no('Not allowed'); i.healthPremium = clamp(num(a.healthPremium), 1000, 5e6); i.bizRate = clamp(numf(a.bizRatePct) / 100, 0.0001, 0.05); return ok('Premiums updated'); },
    // ---- telecom & chat
    setBundlePrices(s, p, a, C) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || !(IND[o.ind] || {}).telecom) return no('Not allowed');
      ['local', 'intl'].forEach((k) => ['day', 'week', 'month'].forEach((d) => { const v = num(a[k + '_' + d]); if (v > 0) o.bundlePrices[k][d] = v; }));
      if (C.tcra.cap) ['day', 'week', 'month'].forEach((d) => { const capV = C.tcra.cap * BUNDLE[d] / 30 * 30; o.bundlePrices.local[d] = Math.min(o.bundlePrices.local[d], C.tcra.cap * (d === 'day' ? 1 / 15 : d === 'week' ? 1 / 3 : 1)); });
      return ok('Bundle prices updated');
    },
    buyBundle(s, p, a, C) {
      const o = s.orgs[a.providerId]; if (!o || !o.open || !(IND[o.ind] || {}).telecom || o.country !== p.country) return no('Choose a network'); if (after7(s) && o.system) return no('The state network no longer sells bundles. Choose a network owned by a citizen.');
      const scope = a.scope === 'intl' ? 'intl' : 'local'; const per = BUNDLE[a.period] ? a.period : 'week';
      if (scope === 'intl' && s.cids.length < 2) return no('There are no other countries');
      const price = o.bundlePrices[scope][per]; if (p.cash + p.deposit < price) return no('Not enough money');
      pay(s, p, price); spend(p, 'internet', price); o.cash += price; o.revM += price; o.revD += price;
      p.bundle = { scope, until: Math.max(p.bundle && p.bundle.until > s.day ? p.bundle.until : s.day, s.day) + BUNDLE[per], period: per };
      p.providerId = o.id; p.autoBundle = !!a.auto;
      return ok('{s} bundle active for {d} days.', { s: scope === 'intl' ? 'International' : 'Local', d: BUNDLE[per] });
    },
    setTranslator(s, p, a) { if (!p.edu.awards.some((x) => x.field === 'lang')) return no('Only Languages & Linguistics graduates can offer translation'); p.translatorFee = num(a.fee); return ok(p.translatorFee ? 'You now offer translation for {x} per message' : 'Translation service off', { x: money(p.translatorFee) }); },
    sendMsg(s, p, a, C) {
      const text = String(a.text || '').trim().slice(0, 300); if (!text) return no('Write a message');
      if (C.shocks.cyber) return no('Networks are down (cyber attack).');
      const to = String(a.to || 'C'); let intl = false; let target = null;
      if (to === 'W') intl = true; else if (to === 'C') { /* country */ } else { target = s.players[to]; if (!target) return no('Unknown recipient'); intl = target.country !== p.country; }
      const b = p.bundle; if (!b || b.until <= s.day) return no('Buy a data bundle to chat.'); if (intl && b.scope !== 'intl') return no('You need an international bundle for this message.');
      let translator = null;
      const needT = target ? target.lang !== p.lang : false;
      if (a.translatorId) {
        const tr = s.players[a.translatorId]; const firm = s.orgs[a.translatorId];
        if (tr && tr.translatorFee > 0) { const fee = tr.translatorFee * xr(s, tr.country, p.country); if (p.cash + p.deposit < fee) return no('Not enough money for the translator'); pay(s, p, fee); tr.cash += tr.translatorFee; earn(tr, 'translation', tr.translatorFee); note(s, tr.id, 'You translated a message for {n} and earned {x}.', { n: p.name, x: money(tr.translatorFee) }, 'money'); translator = tr.name; }
        else if (firm && firm.open && (IND[firm.ind] || {}).translator) { const fee = Math.max(2000, firm.price || 5000) * xr(s, firm.country, p.country); if (p.cash + p.deposit < fee) return no('Not enough money for the translator'); pay(s, p, fee); firm.cash += fee / xr(s, firm.country, p.country); firm.revM += fee; translator = firm.name; }
        else return no('Choose a translator');
      } else if (needT) return no('{n} reads {l}. Hire a translator to send this message.', { n: target.name, l: target.lang === 'sw' ? 'Kiswahili' : 'English' });
      s.msgs.push({ id: nid(s, 'm'), d: s.day, at: Date.now(), from: p.id, fromName: p.name, fromC: p.country, to: to === 'C' ? 'C:' + p.country : to, text, lang: p.lang, tr: translator });
      if (target && !target.isBot) note(s, target.id, 'New private message from {n}: "{t}". Tap to read and reply (you need your own bundle only to reply).', { n: p.name, t: text.slice(0, 60) }, 'chat', { tab: 'chat', chat: p.id }); // the receiver needs no bundle to read
      if (s.msgs.length > 3000) s.msgs.splice(0, s.msgs.length - 3000);
      return ok('Sent');
    },
    // ---- migration
    emigrate(s, p, a, C) {
      const to = a.to; if (!s.countries[to] || to === p.country) return no('Choose a country'); if (s.cids.length < 2) return no('This is a closed economy');
      if (debtOf(s, 'player', p.id) > 0) return no('Travel ban: repay your loans first.');
      if (Object.values(s.cases).some((k) => k.accused === p.id && k.status === 'pending')) return no('Travel ban: you have a pending court case.');
      if (p.study) return no('Finish or leave your studies first.');
      const free = freeMovement(s, p.country, to); const T = s.countries[to];
      const via = TRAVEL[a.via] ? a.via : 'bus'; const TV = TRAVEL[via]; if (TV.own && !(vehOf(p)[TV.own] > 0)) return no('You do not own a {v}.', { v: VEHICLES[TV.own].name });
      const travel = 300000 * TV.k * C.prices.transport / MARKETS.transport.p0; const visa = free ? 0 : T.immig.visa * xr(s, to, p.country);
      if (p.cash + p.deposit < travel + visa) return no('You need {x} for transport and visa', { x: money(travel + visa) });
      pay(s, p, travel + visa); spend(p, 'travel', travel + visa); demandAdd(s, p.country, 'transport', travel); if (visa) govIn(s, to, visa / xr(s, to, p.country), 'Immigration fees');
      if (p.job) release(s, p.id, null); leaveHome(s, p);
      if (p.deposit > 0) { const b = s.orgs[p.bankId]; if (b) b.cash -= p.deposit; p.cash += p.deposit; p.deposit = 0; p.bankId = null; }
      if (p.cj) ACTIONS.leaveCasual(s, p);
      p.moving = { to, arrive: s.day + 1, hours: TV.h, via }; p.status = 'travelling';
      log(s, p.country, p.name, 'emigrated to {c}', { c: T.name });
      return ok('Travelling to {c}: about {h} hours on the way. Your money will be converted at the exchange rate on arrival.', { c: T.name, h: TV.h });
    },
    applyCitizenship(s, p, a, C) {
      if (p.citizen === p.country) return no('You are already a citizen'); if (p.arrived == null || s.day - p.arrived < YEAR) return no('You must live here for one year first.');
      const fee = C.immig.citizenship; if (p.cash + p.deposit < fee) return no('Not enough money'); pay(s, p, fee); govIn(s, p.country, fee, 'Immigration fees');
      p.citApp = s.day; return ok('Citizenship application submitted.');
    },
    // ---- temptations
    respondOffer(s, p, a) {
      const o = s.offers[a.offerId]; if (!o || o.pid !== p.id || o.status !== 'open') return no('Offer no longer available'); { const t = (p.tempLog || []).find((x) => x.id === o.id); if (t) { t.st = a.accept ? 'accepted' : 'refused'; t.dd = s.day; } }
      if (!a.accept) { o.status = 'rejected'; p.integrityPts = (p.integrityPts || 0) + 1; return ok('You refused. Integrity matters.'); }
      return acceptOffer(s, p, o);
    },
    hireLawyer(s, p, a) {
      const k = s.cases[a.caseId]; if (!k || k.status !== 'pending') return no('No pending case');
      const isMine = k.accused === p.id || (k.accusedType === 'org' && canManage(p, s.orgs[k.accused])); if (!isMine) return no('Not your case');
      const f = s.orgs[a.firmId]; if (!f || !f.open || !(IND[f.ind] || {}).legal || f.country !== k.country) return no('Choose a law firm');
      const fee = Math.max(500000, (f.price || 100000) * 10); if (p.cash + p.deposit < fee) return no('Legal fees are {x}', { x: money(fee) });
      pay(s, p, fee); f.cash += fee; f.revM += fee; k.lawyer = f.id; k.advocate = null; k.legalFee = fee; k.legalStd = legalStd(s, k); k.early = s.day <= k.day + 5; Object.values(s.leads || {}).forEach((L) => { if (L.caseId === k.id && ['open', 'offered'].includes(L.status)) L.status = 'closed'; }); note(s, p.id, '{f} will defend you.', { f: f.name }, 'law');
      f.owners.forEach((x) => note(s, x, 'New client: {n} hired your firm for a court case ({c}).', { n: p.name, c: k.crime }, 'law'));
      return ok('Lawyer hired');
    },
    // ---- institutions
    instAct(s, p, a, C) { return instAction(s, p, a, C); },
    requestAudit(s, p, a) {
      const f = s.orgs[a.orgId]; if (!canManage(p, f) || f.kind === 'inst') return no('Not allowed');
      const au = s.orgs[a.auditorId]; if (!au || !au.open || au.ind !== 'audit' || au.country !== f.country) return no('Choose an audit firm');
      if (au.id === f.id || au.owners.some((x) => f.owners.includes(x))) return no('An audit firm cannot audit a company with the same owners');
      if (Object.values(s.audits).some((x) => x.client === f.id && x.status === 'requested')) return no('An audit is already in progress');
      const fee = r0(Math.max(300000, Math.min((au.price || 100000) * 30, (f.lastRevM || 0) * 0.8 + 300000)));
      const id = nid(s, 'au'); s.audits[id] = { id, client: f.id, auditor: au.id, fee, status: 'requested', day: s.day, country: f.country };
      au.owners.concat(au.staff.map((e) => e.pid)).forEach((x) => note(s, x, '{o} asks your firm to audit its accounts. Fee {x}.', { o: f.name, x: money(fee) }, 'biz'));
      log(s, f.country, p.name, '{o} appointed {a} as auditor', { o: f.name, a: au.name });
      return ok('Audit requested from {a}. Fee {x} is paid when the report is signed.', { a: au.name, x: money(fee) });
    },
    doAudit(s, p, a) {
      const A = s.audits[a.auditId]; if (!A || A.status !== 'requested') return no('No such audit');
      const au = s.orgs[A.auditor]; const f = s.orgs[A.client];
      if (!au || !(au.owners.includes(p.id) || au.staff.some((e) => e.pid === p.id))) return no('You do not work at this audit firm');
      if (!f || !f.open) { A.status = 'cancelled'; return no('The company has closed'); }
      if (a.decline) { A.status = 'declined'; f.owners.forEach((x) => note(s, x, '{a} declined to audit {o}.', { a: au.name, o: f.name }, 'biz')); return ok('Declined'); }
      const skill = clamp(orgComp(s, au) * 1.1, 0.2, 0.95); const honest = a.opinion !== 'clean';
      const truth = auditFindings(s, f, 1).filter((x) => x.serious);
      const rep = performAuditCore(s, f, skill, au.name, honest);
      const fee = Math.min(A.fee, Math.max(0, f.cash)); f.cash -= fee; au.cash += fee; au.revM += fee; au.revD = (au.revD || 0);
      A.status = 'done'; A.report = rep; A.doneDay = s.day; A.signedBy = p.name;
      (f.auditReports || (f.auditReports = [])).unshift(Object.assign({ auditor: au.name }, rep)); f.auditReports = f.auditReports.slice(0, 6); f.lastAudit = s.day;
      if (!honest && truth.length) recordCrime(s, p, 'Audit fraud (false report)', 2, A.fee, 0.5, au.id);
      f.owners.forEach((x) => note(s, x, 'Audit report on {o} by {a}: {r}.', { o: f.name, a: au.name, r: rep.opinion }, rep.filed ? 'law' : 'biz'));
      if (rep.filed) news(s, f.country, 'Auditors {a} report wrongdoing at {o}; the case goes to court', { a: au.name, o: f.name }, 'law');
      log(s, f.country, p.name, 'signed an audit report on {o}: {r}', { o: f.name, r: rep.opinion });
      return ok('Report signed: {r}. Fee received {x}.', { r: rep.opinion, x: money(fee) });
    },
  };

  function ownsHouse(s, p, h) { return h.owner === p.id || (h.ownerType === 'org' && canManage(p, s.orgs[h.owner])); }
  function ownerNote(s, h, t, prm) { if (h.ownerType === 'org') { const o = s.orgs[h.owner]; if (o) o.owners.forEach((x) => note(s, x, t, prm, 'home')); } else note(s, h.owner, t, prm, 'home'); }
  function leaveHome(s, p) { if (p.home && s.houses[p.home] && s.houses[p.home].tenant === p.id) s.houses[p.home].tenant = null; p.home = 'family'; }
  function marketRent(s, h) { return HOUSE[h.type].rent * s.countries[h.country].cpi / 100; }
  function openSlots(s, o) { let n = 0; for (const j of Object.values(s.jobs)) if (j.orgId === o.id && j.open) n += j.slots; return n; }
  function bestField(fit) { let b = 'econ', v = -1; Object.keys(fit).forEach((k) => { if (fit[k] > v) { v = fit[k]; b = k; } }); return b; }
  function borrowerName(s, l) { return l.btype === 'org' ? (s.orgs[l.bid] || {}).name : (s.players[l.bid] || {}).name; }

  // questions get harder with the level (1 Diploma ... 4 PhD); a player never sees the same question twice while unseen ones remain
  function pickQ(s, field, level, n, mix, p) {
    const bank = QB(); const tier = clamp(Math.round(level || 1), 1, 4); const seen = p && !p.isBot ? (p.seenQ || (p.seenQ = {})) : {};
    const of = (f, l) => bank.filter((q) => q.f === f && q.l === l);
    const tiers = [tier, tier + 1, tier - 1, tier + 2, tier - 2, tier - 3].filter((l) => l >= 1 && l <= 4);
    const out = [], used = {}; const take = (pool, k) => { pool = pool.filter((q) => !used[q.id] && !seen[q.id]); while (out.length < k && pool.length) { const q = pool.splice(Math.floor(rng(s) * pool.length), 1)[0]; used[q.id] = 1; out.push(q); } };
    const nGen = mix ? Math.min(2, n - 1) : 0;
    if (nGen) take(of('gen', Math.min(tier, 4)).concat(of('gen', Math.max(1, tier - 1))), nGen);
    for (const l of tiers) { if (out.length >= n) break; take(of(field, l), n); }
    if (out.length < n && mix) for (const l of tiers) take(of('gen', l), n);
    if (out.length < n) { const all = bank.filter((q) => q.f === field && q.l === tier && !used[q.id]); while (out.length < n && all.length) { const q = all.splice(Math.floor(rng(s) * all.length), 1)[0]; used[q.id] = 1; out.push(q); } } // everything seen: repeat this level only
    if (out.length < n) take(bank.slice(), n);
    if (p && !p.isBot) out.forEach((q) => { seen[q.id] = 1; });
    return out;
  }
  function finishQuiz(s, p, score) {
    const qz = p.quiz; p.quiz = null;
    if (qz.kind === 'psle' || qz.kind === 'csee') {
      const sc = schoolOf(p); const prev = sc[qz.kind]; sc[qz.kind] = Math.max(prev || 0, score); if (qz.kind === 'csee') sc.sec = null; else sc.pri = null; if (!sc.sec && !sc.pri) p.halfPay = false; eduLog(s, p, '{e}: {x}% ({r})', { e: SCHOOL[qz.kind].name, x: r0(score * 100), r: score >= PASS ? 'passed' : 'not passed' });
      if (score >= GRADE_A) note(s, p.id, 'Grade A! With an A you get jobs without an interview and a 10% grade allowance.', null, 'edu');
      const nm = SCHOOL[qz.kind].name;
      if (score >= PASS) { note(s, p.id, 'You passed the {e} with {x}%.', { e: nm, x: r0(score * 100) }, 'edu'); return ok(qz.kind === 'psle' ? 'Passed: {x}%. You can now enrol in secondary school.' : 'Passed: {x}%. You can now apply for a Diploma at the university.', { x: r0(score * 100) }); }
      return ok('Not passed: {x}%. The pass mark is 50%. You can try again.', { x: r0(score * 100) });
    }
    if (qz.kind === 'entrance' && p.applied) { p.applied.score = score; eduLog(s, p, 'Entrance test for {l} {f}: {x}%', { l: LEVELS[p.applied.level], f: FIELDS[p.applied.field], x: r0(score * 100) }); return ok(score >= PASS ? 'Entrance test: {x}% (pass mark 50%). Admission is decided at the next intake.' : 'Entrance test: {x}%, below the 50% pass mark. You will not be admitted; withdraw and apply again.', { x: r0(score * 100) }); }
    if (qz.kind === 'exam' && p.study) { p.study.exams.push(score); eduLog(s, p, 'University exam ({l} {f}): {x}%', { l: LEVEL_SHORT[p.study.level], f: FIELDS[p.study.field], x: r0(score * 100) }); return ok('Exam submitted: {x}%', { x: r0(score * 100) }); }
    if (qz.kind === 'interview') { const ap = s.apps[qz.appId]; if (ap) { ap.interview = score; if (score < PASS && ap.status === 'pending') { ap.status = 'failed'; const j = s.jobs[ap.jobId] || {}; note(s, p.id, 'You did not pass the interview for {t} ({x}%; pass mark 50%).', { t: j.title || '', x: r0(score * 100) }, 'job'); return ok('Interview: {x}%. Not passed (pass mark 50%), so this application ends.', { x: r0(score * 100) }); } } return ok('Interview passed: {x}%. The employer decides soon.', { x: r0(score * 100) }); }
    return ok('Submitted');
  }

  function hireApp(s, ap) {
    const j = s.jobs[ap.jobId]; const o = s.orgs[j.orgId]; const q = s.players[ap.pid];
    if (!q || (q.study && !q.study.part) || q.jail > 0 || q.moving || q.hospital) return false;
    if (o.staff.length >= 5) return false;
    if (q.job) release(s, q.id, null);
    ap.status = 'hired';
    if (o.kind === 'inst') {
      const used = o.staff.map((e) => e.role); const role = j.role != null ? j.role : [0, 1, 2, 3, 4].find((r) => !used.includes(r));
      const w = Math.max(ap.gradeA ? r0(j.wage * 1.1) : j.wage, q.isBot ? 0 : publicWage(s, o.country, q.edu.level, role)); o.staff.push({ pid: q.id, role, wage: w, since: s.day }); q.member = o.id;
      q.job = { orgId: o.id, wage: w, title: INST[o.inst].roles[role].t, role, since: s.day, inst: o.inst, gradeA: !!ap.gradeA, earned: 0, commute: 0 };
      news(s, o.country, '{n} appointed {t}, {o}', { n: q.name, t: INST[o.inst].roles[role].t, o: o.name }, 'policy');
    } else {
      const w0 = ap.gradeA ? r0(j.wage * 1.1) : j.wage; const fl = j.kind === 'prof' ? eduFloor(s, q, o.country) : 0; const w = Math.max(w0, fl); o.staff.push({ pid: q.id, role: j.role, wage: w, since: s.day, arrears: 0 });
      if (w > w0 && !q.isBot) o.owners.forEach((id) => note(s, id, '{n} holds a {l}, so the salary at {o} follows the pay scale: {x}/month.', { n: q.name, l: LEVELS[q.edu.level], o: o.name, x: money(w) }, 'biz'));
      q.job = { orgId: o.id, wage: w, title: j.title, role: j.role, since: s.day, gradeA: !!ap.gradeA, earned: 0, commute: 0 };
    }
    q.status = 'employed'; q.decided = true; j.slots -= 1; if (j.slots <= 0) j.open = false;
    q.apps.forEach((id) => { const x = s.apps[id]; if (x && x.status === 'pending' && x.id !== ap.id) x.status = 'withdrawn'; });
    note(s, q.id, 'You were hired as {t} at {o} ({x}/month).', { t: q.job.title, o: o.name, x: money(q.job.wage) }, 'job');
    return true;
  }
  function release(s, pid, msg, prm) {
    const q = s.players[pid]; if (!q || !q.job) return; const o = s.orgs[q.job.orgId];
    if (o) o.staff = o.staff.filter((e) => e.pid !== pid);
    (q.jobHist || (q.jobHist = [])).push({ title: q.job.title, org: o ? o.name : '', since: q.job.since, until: s.day, wage: q.job.wage, earned: r0(q.job.earned || 0), commute: r0(q.job.commute || 0) }); if (q.jobHist.length > 10) q.jobHist.shift();
    q.member = null; q.job = null; q.status = q.owns.length ? 'owner' : 'seeking'; if (msg) note(s, pid, msg, prm, 'job');
  }

  function disburse(s, l) {
    const b = s.orgs[l.bankId]; const C = s.countries[b.country]; const free = b.cash - C.bot.rr * bankDeposits(s, b.id);
    if (free < l.principal) { if (b.system) { const need = l.principal - free; b.cbDebt += need; b.cash += need; } else return false; }
    b.cash -= l.principal; l.status = 'active'; l.rate = l.fixedRate || b.lendRate; l.start = s.day; l.nextDue = s.day + MONTH * (1 + l.grace);
    if (l.btype === 'org') s.orgs[l.bid].cash += l.principal; else { const q = s.players[l.bid]; if (q.bankId === b.id) { q.deposit += l.principal; b.cash += l.principal; bankTx(s, q, l.principal, 'Loan from {b}', { b: b.name }, 'loan'); } else q.cash += l.principal; earn(q, 'loan received', l.principal, true); }
    note(s, l.by, 'Loan of {x} approved by {b} at {r}%.', { x: money(l.principal), b: b.name, r: (l.rate * 100).toFixed(1) }, 'bank'); return true;
  }
  function autoLoan(s, l) {
    const b = s.orgs[l.bankId]; const C = s.countries[l.country]; const comp = b.system ? 0.6 : orgComp(s, b);
    const t = loanTerms({ amount: l.principal, months: l.months, grace: l.grace, rate: b.lendRate, cpi: C.cpi });
    const base = loanBasis(s, l.btype, l.bid); const miss = loanMisses(t, base);
    // a weak bank sometimes approves risky loans or refuses good ones
    const luck = (1 - clamp(comp, 0, 1)) * 0.5; const flip = rng(s) < luck * 0.4;
    if ((miss.length === 0) !== flip && disburse(s, l)) return; l.status = 'rejected';
    note(s, l.by, '{b} rejected your loan of {x}: {r}.', { b: b.name, x: money(l.principal), r: miss.length ? miss.map((m) => fill(m.t, m.p)).join('; ') : 'not enough repayment capacity' }, 'bank');
  }
  // what a bank asks for a loan: changes with the amount, repayment time and grace period (shared with the app's calculator)
  function loanTerms(o) {
    const A = Math.max(0, Number(o.amount) || 0), n = clamp(Math.floor(Number(o.months) || 12), 1, 240), g = clamp(Math.floor(Number(o.grace) || 0), 0, 60), r = Number(o.rate) || 0.16, rm = r / 12;
    const atStart = A * Math.pow(1 + rm, g); const pmt = rm > 0 ? atStart * rm / (1 - Math.pow(1 + rm, -n)) : atStart / n; const total = pmt * n;
    const big = A / ((o.cpi || 100) / 100); const gov = !!o.gov;
    const maxMonths = gov ? 120 : big < 1e6 ? 12 : big < 10e6 ? 36 : big < 100e6 ? 84 : 120;
    const maxGrace = gov ? 12 : Math.min(12, Math.floor(n / 4));
    const collPct = gov ? 0 : big < 1e6 ? 0 : big < 10e6 ? 0.5 : big < 100e6 ? 1 : 1.25;
    const savePct = gov ? 0.2 : big < 1e6 ? 0.05 : 0.1;
    const minCredit = big < 10e6 || gov ? 0.5 : 0.8;
    // the longer the grace period and the term, the higher the income the bank wants to see
    const incPct = 0.4 - Math.min(0.1, g * 0.008) - (n > 60 ? 0.05 : 0);
    return { amount: r0(A), months: n, grace: g, rate: r, atStart: r0(atStart), pmt: r0(pmt), total: r0(total), interest: r0(total - A), minIncome: r0(pmt / incPct), incPct, collateral: r0(A * collPct), collPct, savings: r0(A * savePct), savePct, maxMonths, maxGrace, minCredit, guarantor: !gov && big < 1e6, plan: gov || big >= 20e6 };
  }
  function loanMisses(t, b) {
    const m = [];
    if (t.months > t.maxMonths) m.push({ t: 'repayment time too long (at most {n} months for this amount)', p: { n: t.maxMonths } });
    if (t.grace > t.maxGrace) m.push({ t: 'grace period too long (at most {n} months)', p: { n: t.maxGrace } });
    if (b.credit < t.minCredit) m.push({ t: 'credit rating too low' });
    if (b.income < t.minIncome && b.collateral < Math.max(t.collateral, t.amount)) m.push({ t: 'monthly income too low (needs {x})', p: { x: money(t.minIncome) } });
    if (b.collateral < t.collateral) m.push({ t: 'not enough collateral (needs {x})', p: { x: money(t.collateral) } });
    if (b.savings < t.savings) m.push({ t: 'not enough savings (needs {x})', p: { x: money(t.savings) } });
    return m;
  }
  function loanBasis(s, type, id) {
    if (type === 'org') { const o = s.orgs[id]; const C = s.countries[o.country]; return { income: r0(Math.max(0, (o.lastRevM || 0) * 0.25)), collateral: r0(Math.max(0, o.K * 1e6 * C.prices.construction / MARKETS.construction.p0 + o.inv * (o.price || 0)) - debtOf(s, 'org', o.id)), savings: r0(Math.max(0, o.cash)), credit: 1 }; }
    const p = s.players[id]; const fh = (p.flh || []).slice(-30); let inc = 0; fh.forEach((d) => { ['salary', 'casual work', 'casual business', 'rent received', 'dividends'].forEach((k) => (inc += (d.i || {})[k] || 0)); }); inc = fh.length ? inc * 30 / fh.length : 0;
    const w = wealth(s, p); const debt = debtOf(s, 'player', p.id);
    return { income: r0(Math.max(inc, p.job ? p.job.wage * 0.8 : 0)), collateral: r0(Math.max(0, w + debt - p.cash - p.deposit)), savings: r0(p.deposit), credit: p.credit };
  }
  // without a citizen-owned bank nobody can save or borrow (after the first week); the state bank only keeps old accounts
  function noBank(s, b) {
    if (!after7(s)) return null;
    if (!covMap(s, b.country).bank) return no('No bank is operating in {c}: no citizen has opened a bank or microfinance yet. Saving and borrowing are not possible until one opens.', { c: s.countries[b.country].name });
    if (b.system && !govSvc(s, b.country, 'bank')) return no('The state bank no longer takes deposits or gives loans. Use a bank opened by a citizen.');
    return null;
  }

  // ------------------------------------------------------------------ crime, courts, temptations
  function recordCrime(s, p, crime, sev, gain, evidence, orgId) {
    p.crimes.push({ id: nid(s, 'cr'), crime, sev, gain, evidence, day: s.day, orgId: orgId || null, detected: false });
    s.countries[p.country].crimes += 1;
  }
  function fileCase(s, c, o) {
    const id = nid(s, 'k'); s.cases[id] = Object.assign({ id, country: c, day: s.day, status: 'pending', lawyer: null, hearing: s.day + Math.max(10, r0(20 / clamp(s.countries[c].courtQ, 0.2, 1.2))) }, o);
    const K0 = s.cases[id]; const D = { d: { day: K0.hearing }, o: { day: s.day + 3 } };
    if (o.accusedType === 'player') note(s, o.accused, 'You have been summoned to court: {c}. The hearing is on {d}. From {o} law firms and advocates can send you offers; agree early and pay well to raise your chances.', Object.assign({ c: o.crime }, D), 'law', { tab: 'home' });
    else { const org = s.orgs[o.accused]; if (org) org.owners.forEach((x) => note(s, x, '{o} has been summoned to court: {c}. The hearing is on {d}. From {f} law firms and advocates can send you offers.', { o: org.name, c: o.crime, d: D.d, f: D.o }, 'law', { tab: 'home' })); }
    const who = o.accusedType === 'player' ? [o.accused] : ((org) => (org ? (org.owners.filter((x) => s.players[x] && !s.players[x].isBot).length ? org.owners.filter((x) => s.players[x] && !s.players[x].isBot) : org.owners.slice(0, 1)) : []))(s.orgs[o.accused]);
    if (who.length && (o.accusedType !== 'player' || s.players[o.accused])) openLead(s, { kind: 'legal', caseId: id, country: c, pid: who[0], who, name: o.accusedName, open: s.day + 3 });
    news(s, c, 'Court case filed: {c} against {n}', { c: o.crime, n: o.accusedName }, 'law');
    return s.cases[id];
  }
  function spawnOffer(s, pid, kind) { const id = spawnOffer0(s, pid, kind); const p = s.players[pid]; const o = id && s.offers[typeof id === 'string' ? id : id.id]; if (o && p && !p.isBot) { const L = p.tempLog || (p.tempLog = []); L.push({ id: o.id, d: s.day, k: kind, amount: r0(o.amount || 0), st: 'open' }); if (L.length > 40) L.shift(); } return id; }
  function spawnOffer0(s, pid, kind) {
    const p = s.players[pid]; const T = TEMPTATIONS[kind]; if (!p || !T || p.jail || p.moving) return null;
    const inc = Math.max(p.job ? p.job.wage : 0, mktWage(s.countries[p.country], Math.max(1, p.edu.level)));
    const ctx = {}; let amount = inc * (2 + rng(s) * 4);
    const own = p.owns.map((id) => s.orgs[id]).filter((o) => o && o.open);
    if (kind === 'evade' || kind === 'smuggle' || kind === 'fakegoods') { const o = own.find((x) => x.kind === 'firm'); if (!o) return null; ctx.orgId = o.id; amount = Math.max(200000, (o.lastProfitM || o.lastRevM * 0.1) * (kind === 'evade' ? 0.15 : 0.25)); }
    if (kind === 'loanFraud') { const o = own.find((x) => x.kind === 'bank'); if (!o) return null; ctx.orgId = o.id; amount = Math.min(o.cash * 0.3, 30e6); }
    if (kind === 'bribeJudge') { const k = Object.values(s.cases).find((x) => x.country === p.country && x.status === 'pending'); if (!k) return null; ctx.caseId = k.id; }
    if (kind === 'bribeTax') { const o = Object.values(s.orgs).find((x) => x.country === p.country && x.kind === 'firm' && !x.system && (x.penalties > 0 || x.dues.some((d) => d.overdue))); if (!o) return null; ctx.orgId = o.id; }
    if (kind === 'theft' && p.job) amount = Math.min(p.job.wage * 3, 3e6);
    if (kind === 'tenderrig' || kind === 'dumpwaste') { const o = own.find((x) => x.kind === 'firm'); if (!o) return null; ctx.orgId = o.id; amount = Math.max(300000, (o.lastRevM || 1e6) * (kind === 'tenderrig' ? 0.6 : 0.1)); }
    const Cn = s.countries[p.country];
    if (kind === 'trafficbribe') amount = r0(50000 * Cn.cpi / 100); if (kind === 'fakecert') amount = r0(400000 * Cn.cpi / 100);
    if (kind === 'pyramid') amount = r0(Math.min((p.cash + p.deposit) * 0.4, 5e6)); if (kind === 'betting') amount = r0(Math.min((p.cash + p.deposit) * 0.1, 1e6)); if (kind === 'insider') amount = r0(Math.max(200000, inc * 2));
    const id = nid(s, 'of'); s.offers[id] = { id, pid, kind, amount: r0(amount), ctx, day: s.day, expires: s.day + 20, status: 'open' };
    note(s, pid, 'Opportunity: {t}', { t: T.name }, 'offer'); return s.offers[id];
  }
  function eligibleKinds(s, p) {
    const k = []; const inst = p.member && s.orgs[p.member];
    if (inst) { k.push('embezzle', 'ghost'); if (inst.inst === 'tra') k.push('bribeTax'); if (inst.inst === 'court') k.push('bribeJudge'); if (inst.inst === 'mof' || inst.inst === 'works') k.push('kickback'); }
    else if (p.job) k.push('theft');
    if (p.owns.some((id) => s.orgs[id] && s.orgs[id].kind === 'firm')) k.push('evade', 'smuggle', 'fakegoods');
    if (p.owns.some((id) => s.orgs[id] && s.orgs[id].kind === 'bank')) k.push('loanFraud');
    if (p.owns.some((id) => s.orgs[id] && s.orgs[id].kind === 'firm')) k.push('tenderrig', 'dumpwaste');
    if (!p.isBot) { k.push('trafficbribe', 'betting'); if (p.cash + p.deposit > 400000) k.push('pyramid'); if (s.mk && s.mk[p.country] && Object.keys(s.mk[p.country].listed).length) k.push('insider'); if (p.edu.level < 1) k.push('fakecert'); }
    return k;
  }
  function acceptOffer(s, p, o) {
    o.status = 'accepted'; const T = TEMPTATIONS[o.kind]; const C = s.countries[p.country]; let gain = o.amount; let ev = 0.5 + rng(s) * 0.4;
    switch (o.kind) {
      case 'bribeTax': { const f = s.orgs[o.ctx.orgId]; if (f) { f.penalties = 0; f.dues.forEach((d) => (d.overdue = false)); f.enforce = 0; f.cash -= Math.min(f.cash, gain); } p.cash += gain; break; }
      case 'bribeJudge': { const k = s.cases[o.ctx.caseId]; if (k) k.fixed = true; p.cash += gain; break; }
      case 'embezzle': case 'ghost': case 'kickback': govOut(s, p.country, gain, 'Lost to fraud'); p.cash += gain; if (o.kind === 'kickback') C.infraStock *= 0.995; break;
      case 'loanFraud': { const b = s.orgs[o.ctx.orgId]; gain = Math.min(gain, Math.max(0, b.cash)); b.cash -= gain; b.writeOff = (b.writeOff || 0) + gain; p.cash += gain; break; }
      case 'evade': { const f = s.orgs[o.ctx.orgId]; f.declared = 0.5; gain = 0; ev = 0.5; break; }
      case 'fakegoods': { const f = s.orgs[o.ctx.orgId]; f.fake = true; gain = 0; ev = 0.6; break; }
      case 'smuggle': { const f = s.orgs[o.ctx.orgId]; f.smuggle = s.day + 90; gain = 0; ev = 0.55; break; }
      case 'insider': p.cash += gain; ev = 0.45; break;
      case 'fakecert': { const paid = pay(s, p, gain); if (paid < gain - 1) return no('You cannot afford it.'); p.edu.awards.push({ level: 1, field: 'bus', gpa: 0.55, cls: 'Pass', day: s.day, forged: true }); if (p.edu.level < 1) { p.edu.level = 1; p.edu.field = 'bus'; p.edu.gpa = 0.55; } gain = 0; ev = 0.55; break; }
      case 'tenderrig': { const f = s.orgs[o.ctx.orgId]; if (!f) return no('Not available'); govOut(s, p.country, gain * 1.1, 'Lost to fraud'); f.cash += gain; f.revM += gain; break; }
      case 'dumpwaste': { const f = s.orgs[o.ctx.orgId]; if (!f) return no('Not available'); f.cash += gain; C.healthQ = Math.max(0.5, (C.healthQ || 1) - 0.01); break; }
      case 'trafficbribe': { const paid = pay(s, p, r0(gain * 0.3)); gain = 0; ev = 0.3; void paid; break; }
      case 'pyramid': { const paid = pay(s, p, gain); s.pyramids = s.pyramids || []; s.pyramids.push({ pid: p.id, x: paid, day: s.day + 30 }); log(s, p.country, p.name, 'joined a get-rich-quick scheme'); return ok('You paid {x}. The organisers promise double in 30 days…', { x: money(paid) }); }
      case 'betting': { const paid = pay(s, p, gain); if (rng(s) < 0.15) { p.cash += paid * 5; return ok('Incredible: the tip was right and you won {x}!', { x: money(paid * 5) }); } return ok('The "sure win" lost. You lost {x}.', { x: money(paid) }); }
      case 'theft': { const f = p.job && s.orgs[p.job.orgId]; if (f && f.kind !== 'inst') { gain = Math.min(gain, Math.max(0, f.cash)); f.cash -= gain; } else govOut(s, p.country, gain, 'Lost to fraud'); p.cash += gain; break; }
    }
    if (!T.crime) return ok('Done');
    recordCrime(s, p, T.crime, T.severity, gain, ev, o.ctx.orgId);
    log(s, p.country, p.name, 'accepted a temptation: {t}', { t: T.name });
    return ok(gain ? 'You received {x}. Hope nobody finds out…' : 'Done. Hope nobody finds out…', { x: money(gain) });
  }
  function crimesAndCourts(s, c) {
    const C = s.countries[c];
    const pol = instComp(s, c, 'police') * (0.5 + 0.5 * budgetFactor(s, c, 'police'));
    C.police = pol; C.courtQ = clamp(instComp(s, c, 'court') * (0.6 + 0.4 * budgetFactor(s, c, 'courts')), 0.1, 1.2);
    const scandal = C.shocks.scandal ? 1.5 : 1;
    C.pop.forEach((pid) => {
      const p = s.players[pid];
      p.crimes.forEach((cr) => {
        if (cr.detected) return;
        if (rng(s) < 0.0025 * cr.sev * (0.3 + pol) * scandal) {
          cr.detected = true;
          fileCase(s, c, { accusedType: 'player', accused: p.id, accusedName: p.name, crime: cr.crime, sev: cr.sev, evidence: cr.evidence, gain: cr.gain, filedBy: 'Police & Anti-Corruption Bureau', crimeId: cr.id, orgId: cr.orgId });
        }
      });
    });
    // standards inspections find counterfeit goods
    orgsOf(s, c, (o) => o.fake).forEach((o) => { if (rng(s) < 0.004 * (0.3 + instComp(s, c, 'trade'))) { o.fake = false; const fine = Math.max(1e6, o.lastRevM * 0.5); const paid = Math.min(Math.max(0, o.cash), fine); o.cash -= paid; govIn(s, c, paid, 'Fines'); news(s, c, 'Standards officers seize counterfeit products from {o} and fine it {x}', { o: o.name, x: money(paid) }, 'law'); o.owners.forEach((x) => note(s, x, 'Counterfeit products found at {o}. Fine: {x}.', { o: o.name, x: money(paid) }, 'law')); } });
    // court hearings
    Object.values(s.cases).forEach((k) => {
      if (k.country !== c || k.status !== 'pending') return;
      if (s.day < k.hearing) return;
      const court = instOf(s, c, 'court');
      const humanJudge = court.staff.some((e) => { const q = s.players[e.pid]; return q && !q.isBot && (INST.court.roles[e.role].perms.includes('decide') || e.role === 0); });
      if (humanJudge && s.day < k.hearing + 30) return; // wait for a human judge's decision
      const att = court.staff.find((e) => e.role === 4); const attC = att ? competence(s.players[att.pid], INST.court.fit) : 0.5;
      const law = legalStrength(s, k);
      let prob = k.evidence * (0.6 + 0.4 * attC) * (1 - law) * (0.7 + 0.3 * C.courtQ);
      if (k.fixed) prob *= 0.3;
      decideCase(s, k, rng(s) < prob, null);
    });
  }
  function decideCase(s, k, guilty, by, jailDays, fine) {
    k.status = 'decided'; k.verdict = guilty ? 'guilty' : 'not guilty'; k.decidedBy = by || 'Court'; const C = s.countries[k.country];
    if (k.kind === 'paycut' && k.accusedType === 'org') paycutVerdict(s, k, guilty);
    if (k.kind === 'family') { famVerdict(s, k, guilty); return; }
    if (!guilty) { if (k.accusedType === 'player') note(s, k.accused, 'Court verdict: NOT GUILTY of {c}.', { c: k.crime }, 'law'); news(s, k.country, '{n} found not guilty of {c}', { n: k.accusedName, c: k.crime }, 'law'); return; }
    C.convictions += 1;
    if (k.accusedType === 'org') {
      const o = s.orgs[k.accused]; if (!o) return;
      if (k.kind === 'insolvency' || k.kind === 'labour') { o._court = k.kind === 'labour'; liquidate(s, o, k.kind === 'labour' ? 'dissolved by the court for unpaid salaries' : k.crime); }
      else if (k.kind === 'audit') { const fine = Math.max(1e6, (k.gain || 0) * 2); const take = Math.min(Math.max(0, o.cash), fine); o.cash -= take; govIn(s, k.country, take, 'Fines'); o.declared = 1; o.evaded = 0; o.fake = false; o.smuggle = 0; o.owners.forEach((x) => note(s, x, '{o} was fined {x} by the court after the audit.', { o: o.name, x: money(take) }, 'law')); }
      else if (k.kind === 'tax') { const due = o.dues.reduce((a, d) => a + d.amount, 0) + o.penalties; const take = Math.min(Math.max(0, o.cash), due * 1.5); o.cash -= take; govIn(s, k.country, take, 'Fines'); o.dues = []; o.penalties = 0; o.enforce = 0; if (take < due) liquidate(s, o, 'Unpaid taxes'); const dir = s.players[o.owners[0]]; if (dir && due > 20e6) jailPlayer(s, dir, 60, 'Tax evasion by {o}', { o: o.name }); }
      news(s, k.country, 'Court rules against {n}: {c}', { n: k.accusedName, c: k.crime }, 'law'); return;
    }
    const p = s.players[k.accused]; if (!p) return;
    const days = jailDays != null ? jailDays : [0, 0, 120, 360][k.sev] || 0; const f = fine != null ? fine : (k.gain || 0) * 2 + [0, 200000, 1e6, 3e6][k.sev];
    const paid = pay(s, p, f); govIn(s, k.country, paid, 'Fines');
    if (k.orgId && s.orgs[k.orgId]) { const o = s.orgs[k.orgId]; if (o.declared < 1) o.declared = 1; o.fake = false; o.smuggle = 0; }
    p.record.push({ crime: k.crime, day: s.day }); const cr = p.crimes.find((x) => x.id === k.crimeId); if (cr) cr.convicted = true;
    if (p.member) release(s, p.id, 'You were dismissed from public office after your conviction.');
    if (days > 0) jailPlayer(s, p, days, k.crime);
    else note(s, p.id, 'Court verdict: GUILTY of {c}. Fine {x}.', { c: k.crime, x: money(paid) }, 'law');
    news(s, k.country, '{n} convicted of {c}: fine {x}{j}', { n: p.name, c: k.crime, x: money(paid), j: days ? ', ' + days + ' days in prison' : '' }, 'law');
  }
  function jailPlayer(s, p, days, crime, prm) {
    p.jail = days; if (p.job) release(s, p.id, null); if (p.study) p.study = null; p.quiz = null; p.status = 'prison';
    note(s, p.id, 'You have been sent to prison for {d} days ({c}).', { d: days, c: fill(crime, prm) }, 'law');
  }
  function liquidate(s, o, reason, toGov) {
    if (!o.open) return;
    if (o.kind !== 'inst') { // freeze the books: totals from opening to closing, and the balance sheet on the day it closed
      const L = lifeStatement(s, o, true);
      let bs = null; try { bs = balanceSheet(s, o); } catch (e) { bs = null; }
      o.final = { opened: o.createdDay || 0, closed: s.day, life: L, bs, capIn: r0(o.capIn || 0) };
    }
    o.open = false; o.closedReason = reason; s.seq += 1; const C = s.countries[o.country];
    let assets = Math.max(0, o.cash) + o.K * 1e6 * 0.5 + o.inv * o.price * 0.3;
    // pay workers, then taxes, then banks
    if (o._court) { const fee = assets * 0.05; assets -= fee; govIn(s, o.country, fee, 'Court charges'); o.courtFee = r0(fee); o._court = false; }
    o.staff.slice().forEach((e) => { const q = s.players[e.pid]; const owed = e.owed != null ? e.owed : (e.arrears || 0) * e.wage; const x = Math.min(assets, owed); assets -= x; if (q) q.cash += x; release(s, e.pid, '{o} has closed ({r}).', { o: o.name, r: reason }); });
    const tax = o.dues.reduce((a, d) => a + d.amount, 0) + o.penalties; const xt = Math.min(assets, tax); assets -= xt; govIn(s, o.country, xt, 'Taxes recovered'); o.dues = []; o.penalties = 0;
    Object.values(s.loans).forEach((l) => { if (l.btype === 'org' && l.bid === o.id && l.status === 'active') { const x = Math.min(assets, l.balance); assets -= x; s.orgs[l.bankId].cash += x; if (l.balance - x > 1) { const b = s.orgs[l.bankId]; b.writeOff = (b.writeOff || 0) + l.balance - x; } l.balance = 0; l.status = x > 0 ? 'repaid' : 'default'; } });
    if (o.kind === 'bank') failBank(s, o);
    const each = toGov ? 0 : assets / Math.max(1, o.owners.length); o.divPaid = (o.divPaid || 0) + (toGov ? 0 : assets); if (toGov && assets > 0) govIn(s, o.country, assets, 'Confiscated assets'); o.owners.forEach((id) => { const q = s.players[id]; if (q) { q.cash += each * xr(s, o.country, q.country); earn(q, 'company closed', each * xr(s, o.country, q.country), true); note(s, id, '{o} has closed ({r}). You received {x} from the remaining assets.', { o: o.name, r: reason, x: money(each) }, 'biz'); } });
    Object.values(s.jobs).forEach((j) => { if (j.orgId === o.id) j.open = false; });
    o.cash = 0; o.K = 0; o.inv = 0; o.casual = 0;
    news(s, o.country, '{o} has closed down ({r})', { o: o.name, r: reason }, 'biz');
  }
  // ---- v4.12: business utilities (electricity, water, internet) from a chosen or the best supplier, and supply deals between companies
  const UTIL_M = ['energy', 'water', 'telecom'];
  function bestSupplier(s, c, m, excl) { // cheapest open citizen company with stock (the state only if it provides that service)
    const late = after7(s); let best = null;
    orgsOf(s, c, (o) => o.kind === 'firm' && o.open && o.market === m && o.id !== excl && o.inv > 0.01 && (!o.system || !late || govSvc(s, c, m))).forEach((o) => { const pr = o.price * (o.system && late ? GOV_PREM : 1); if (!best || pr < best.pr) best = { o, pr }; });
    return best;
  }
  // a company buys `x` worth (at market price) of market m: supply deals first, then its chosen (or the best) supplier for utilities, then the open market; returns what it paid
  function b2bBuy(s, c, f, m, x) {
    if (!(x > 0)) return 0; const C = s.countries[c]; const P = Math.max(0.01, C.prices[m] || 1); let need = x / P, paid = 0;
    (f.dealsIn || []).forEach((id) => { const d = (s.deals || {})[id]; if (!d || d.status !== 'active' || d.m !== m || need <= 0) return; const g = s.orgs[d.seller]; if (!g || !g.open) return;
      const want = d.qty / MONTH; const u = Math.min(want, Math.max(0, g.inv)); if (u <= 0) { d.short = (d.short || 0) + 1; return; }
      const cost = u * d.price; if (f.cash < cost) return; g.inv -= u; g.cash += cost; g.revM += cost; g.dealRevM = (g.dealRevM || 0) + cost; paid += cost; need = Math.max(0, need - u); d.delivered = (d.delivered || 0) + u; d.paid = (d.paid || 0) + cost; });
    if (need > 0 && UTIL_M.includes(m)) {
      const ch = (f.util || {})[m]; let h = ch && s.orgs[ch]; if (h && !(h.open && h.inv > 0.01 && h.market === m)) h = null;
      const pick = h ? { o: h, pr: h.price } : bestSupplier(s, c, m, f.id);
      if (pick) { const g = pick.o; const own = g.owners.some((x2) => f.owners.includes(x2)); const u = Math.min(need, g.inv); const cost = own ? 0 : u * pick.pr; g.inv -= u; if (!own) { g.cash += cost; g.revM += cost; } paid += cost; need -= u; f.utilFrom = f.utilFrom || {}; f.utilFrom[m] = g.id; }
      else if (after7(s) && cs(s) && !covMap(s, c)[m]) { f.utilGap = f.utilGap || {}; f.utilGap[m] = s.day; } // nobody in the country supplies it: the business works less well
    }
    if (need > 0) { const rest = need * P; C.nextDem[m] = (C.nextDem[m] || 0) + rest; paid += rest; }
    return paid;
  }
  // supply deals: the seller sells a large monthly quantity at a lower price; the buyer commits to take it
  const DEALS = (s) => s.deals || (s.deals = {});
  function dealMarkets(o) { const I = IND[o.ind] || {}; return Array.from(new Set(Object.keys(I.inputs || {}).concat(UTIL_M))); }
  function dealView(s, d, me) { const a = s.orgs[d.seller], b = s.orgs[d.buyer]; return { id: d.id, seller: a ? a.name : '?', sellerId: d.seller, buyer: b ? b.name : '?', buyerId: d.buyer, m: d.m, mName: (MARKETS[d.m] || {}).name, qty: d.qty, price: +d.price.toFixed(2), disc: d.disc, months: d.months, until: d.until, status: d.status, by: d.by, delivered: r0(d.delivered || 0), paid: r0(d.paid || 0), short: d.short || 0 }; }
  function acceptDeal(s, d) {
    d.status = 'active'; d.start = s.day; d.until = s.day + d.months * MONTH; const a = s.orgs[d.seller], b = s.orgs[d.buyer];
    (b.dealsIn = b.dealsIn || []).push(d.id); (a.dealsOut = a.dealsOut || []).push(d.id);
    [a, b].forEach((o) => humansOf(s, o).forEach((x) => note(s, x, 'Supply deal agreed: {a} sells {q} units of {m} a month to {b} at {p} each, for {n} months.', { a: a.name, b: b.name, q: money(d.qty), m: MARKETS[d.m].name, p: d.price.toFixed(2), n: d.months }, 'biz', { tab: 'biz', to: 'org-' + o.id })));
    log(s, a.country, a.name, 'signed a supply deal');
  }
  function aiDealAnswer(s, d) { // AI owners accept sensible deals
    const a = s.orgs[d.seller], b = s.orgs[d.buyer]; if (!a || !b) return false;
    const P = s.countries[a.country].prices[d.m] || a.price; const capOk = (a.lastOut || a.cap || 0) * MONTH * 0.8 >= d.qty;
    if (d.by === d.buyer) return d.disc <= 20 && capOk; // AI seller: gives up to 20% for a large order it can produce
    return d.disc >= 5 && d.price <= P && b.cash > d.qty * d.price * 0.5; // AI buyer: needs a real discount and money to pay
  }
  function deals48Daily(s) {
    Object.values(DEALS(s)).forEach((d) => {
      const a = s.orgs[d.seller], b = s.orgs[d.buyer];
      if (d.status === 'offered') { const to = d.by === d.seller ? b : a;
        if (to && to.owners.every((x) => s.players[x] && s.players[x].isBot) && s.day >= d.day + 1) { if (aiDealAnswer(s, d)) acceptDeal(s, d); else { d.status = 'declined'; humansOf(s, d.by === d.seller ? a : b).forEach((x) => note(s, x, '{o} declined your supply deal.', { o: to.name }, 'biz')); } }
        else if (s.day > d.day + 5) d.status = 'expired'; }
      if (d.status === 'active' && (!a || !b || !a.open || !b.open || s.day >= d.until)) { d.status = 'ended'; [a, b].forEach((o) => o && humansOf(s, o).forEach((x) => note(s, x, 'The supply deal between {a} and {b} has ended.', { a: a ? a.name : '', b: b ? b.name : '' }, 'biz'))); }
      if (['ended', 'declined', 'expired', 'cancelled'].includes(d.status) && s.day - (d.until || d.day) > 40) { delete DEALS(s)[d.id]; [a, b].forEach((o) => { if (o) { o.dealsIn = (o.dealsIn || []).filter((x) => x !== d.id); o.dealsOut = (o.dealsOut || []).filter((x) => x !== d.id); } }); }
    });
  }
  function officesDaily(s) { // government offices pay for electricity, water and internet too
    s.cids.forEach((c) => { const C = s.countries[c]; const n = orgsOf(s, c, (o) => o.kind === 'inst').length; if (!n) return;
      [['energy', 3000], ['water', 1000], ['telecom', 2000]].forEach(([m, base]) => { const amt = n * base * C.cpi / 100; const pick = bestSupplier(s, c, m, null); if (!pick || pick.o.system) return; const g = pick.o; const u = Math.min(amt / Math.max(0.01, g.price), g.inv); const cost = u * g.price; g.inv -= u; g.cash += cost; g.revM += cost; govOut(s, c, cost, 'Office utilities'); }); });
  }
  const NEW412 = {
    setUtil(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst') return no('Not allowed'); const m = a.market; if (!UTIL_M.includes(m)) return no('Choose a service');
      o.util = o.util || {}; if (!a.supplier) { delete o.util[m]; return ok('{o} now buys {m} from the best offer each day.', { o: o.name, m: MARKETS[m].name }); }
      const g = s.orgs[a.supplier]; if (!g || !g.open || g.market !== m || g.country !== o.country || g.kind !== 'firm') return no('Choose a company'); if (after7(s) && g.system && !govSvc(s, o.country, m)) return no('State enterprises no longer sell to citizens. Choose a company owned by a citizen.');
      o.util[m] = g.id; return ok('{o} now buys {m} from {g}.', { o: o.name, m: MARKETS[m].name, g: g.name });
    },
    proposeDeal(s, p, a) {
      const mine = s.orgs[a.orgId], other = s.orgs[a.partnerId]; if (!canManage(p, mine) || mine.kind !== 'firm' || !mine.open) return no('Not allowed');
      if (!other || !other.open || other.kind !== 'firm' || other.system || other.id === mine.id) return no('Choose a company to deal with'); if (other.country !== mine.country) return no('Deals are with companies in the same country.');
      const sell = a.side !== 'buy'; const seller = sell ? mine : other, buyer = sell ? other : mine; const m = seller.market;
      if (!m || !dealMarkets(buyer).includes(m)) return no('{b} does not use {m}, so it cannot buy from {s}.', { b: buyer.name, m: (MARKETS[m] || {}).name || '-', s: seller.name });
      const qty = r0(num(a.qty)); if (!(qty >= 30)) return no('A supply deal is for at least 30 units a month.');
      const disc = clamp(Math.round(num(a.disc) || 10), 5, 40); const months = clamp(Math.round(num(a.months) || 3), 1, 12);
      if (Object.values(DEALS(s)).some((d) => d.seller === seller.id && d.buyer === buyer.id && ['offered', 'active'].includes(d.status))) return no('These two companies already have a deal or an offer.');
      const id = nid(s, 'dl'); const d = DEALS(s)[id] = { id, seller: seller.id, buyer: buyer.id, m, qty, disc, months, price: seller.price * (1 - disc / 100), status: 'offered', by: mine.id, day: s.day };
      const to = other; humansOf(s, to).forEach((x) => note(s, x, '{o} offers a supply deal: {a} sells {q} units of {m} a month to {b} at {d}% below the usual price, for {n} months. Answer in the business page.', { o: mine.name, a: seller.name, b: buyer.name, q: money(qty), m: MARKETS[m].name, d: disc, n: months }, 'biz', { tab: 'biz', to: 'org-' + to.id }));
      return ok('Deal offer sent to {o}. It stays open for 5 days.', { o: other.name });
    },
    answerDeal(s, p, a) {
      const d = DEALS(s)[a.dealId]; if (!d || d.status !== 'offered') return no('This offer is no longer open'); const to = s.orgs[d.by === d.seller ? d.buyer : d.seller]; if (!canManage(p, to)) return no('Not allowed');
      const from = s.orgs[d.by];
      if (!yes48(a.accept)) { d.status = 'declined'; humansOf(s, from).forEach((x) => note(s, x, '{o} declined your supply deal.', { o: to.name }, 'biz')); return ok('Declined'); }
      acceptDeal(s, d); return ok('Deal agreed');
    },
    cancelDeal(s, p, a) {
      const d = DEALS(s)[a.dealId]; if (!d || !['offered', 'active'].includes(d.status)) return no('Not possible'); const a1 = s.orgs[d.seller], b1 = s.orgs[d.buyer]; if (!canManage(p, a1) && !canManage(p, b1)) return no('Not allowed');
      const wasActive = d.status === 'active'; d.status = 'cancelled'; d.until = s.day;
      [a1, b1].forEach((o) => o && humansOf(s, o).forEach((x) => { if (x !== p.id) note(s, x, '{n} cancelled the supply deal between {a} and {b}.', { n: p.name, a: a1.name, b: b1.name }, 'biz'); }));
      return ok(wasActive ? 'Deal cancelled.' : 'Offer withdrawn.');
    },
  };
  Object.assign(ACTIONS, NEW412);
  // AI players do what human players do and deal with human players and their businesses
  function ai412Daily(s) {
    if (s.day < 3) return; const R = () => rng(s); const isAIo = (o) => o.owners.length && o.owners.every((x) => s.players[x] && s.players[x].isBot);
    s.cids.forEach((c) => {
      const firms = orgsOf(s, c, (o) => o.kind === 'firm' && o.open && !o.system); if (!firms.length) return;
      firms.forEach((o) => {
        if (!isAIo(o) || (s.day + o.id.length) % 9) return; const bot = s.players[o.owners[0]];
        // supply deals: offer to sell to a company that uses this product, or to buy an input in bulk
        if (R() < 0.35 && !Object.values(DEALS(s)).some((d) => (d.seller === o.id || d.buyer === o.id) && ['offered', 'active'].includes(d.status))) {
          const buyers = firms.filter((b) => b.id !== o.id && o.market && dealMarkets(b).includes(o.market));
          const sellers = firms.filter((g) => g.id !== o.id && g.market && dealMarkets(o).includes(g.market));
          const human = (x) => !isAIo(x); const pickF = (L) => (L.filter(human)[0] || L[Math.floor(R() * L.length)]); // prefer dealing with players
          const sell = buyers.length && (!sellers.length || R() < 0.5);
          const partner = sell ? pickF(buyers) : sellers.length ? pickF(sellers) : null;
          if (partner) { const out = (sell ? o.lastOut || o.cap : partner.lastOut || partner.cap) || 1; actInner(s, bot.id, { type: 'proposeDeal', orgId: o.id, partnerId: partner.id, side: sell ? 'sell' : 'buy', qty: Math.max(30, r0(out * MONTH * 0.25)), disc: 8 + Math.floor(R() * 10), months: 2 + Math.floor(R() * 4) }); }
        }
        // adverts when there is spare cash
        if (R() < 0.12 && !(o.ad && o.ad.until > s.day) && o.cash > adQuote(s, o, 'local', 30).total * 6) actInner(s, bot.id, { type: 'advertise', orgId: o.id, scope: s.cids.length > 1 && R() < 0.3 ? 'both' : 'local' });
      });
      // AI citizens with savings offer to invest in players' companies, and buy market reports before investing
      if (s.day % 5 === 0) s.countries[c].pop.forEach((id) => { const q = s.players[id]; if (!q || !q.isBot || q.removed || q.jail || q.moving || R() > 0.04) return;
        const target = firms.filter((o) => !isAIo(o) && o.legal !== 'sole' && o.owners.length < 5 && !o.owners.includes(q.id) && !(o.joinRequests || []).some((r) => r.pid === q.id) && (o.lastProfitM || 0) > 0)[0];
        const stake = r0(Math.min(q.cash * 0.3, 5e6 * s.countries[c].cpi / 100) / 1000) * 1000;
        if (target && stake >= 100000 && q.cash > stake * 2) actInner(s, q.id, { type: 'joinOrg', orgId: target.id, capital: stake });
        else if (q.cash > 2e7 && !(q.mreports || []).some((r) => s.day - r.day < 60) && R() < 0.3) { const ind = pick(s, Object.keys(IND)); const Q = mrQuote(s, q, c); const src = Q.local ? 'local' : Q.foreign ? 'foreign' : R() < 0.15 ? 'black' : 'gov'; actInner(s, q.id, { type: 'marketReport', ind, country: c, source: src }); }
      });
    });
  }
  function lifeStatement(s, o, withCurrent) {
    const L = { life: true, from: o.createdDay || 0, to: s.day, month: null, rev: 0, vatOut: 0, vatIn: 0, inputs: 0, over: 0, wages: 0, dep: 0, interest: 0, profit: 0, tax: 0, net: 0, declared: 1 };
    (o.fsHist || []).forEach((m) => ['rev', 'vatOut', 'vatIn', 'inputs', 'over', 'wages', 'dep', 'interest', 'profit', 'tax', 'net'].forEach((k) => { L[k] += m[k] || 0; }));
    if (withCurrent) { const pr = (o.revM || 0) - (o.inputsM || 0) - (o.wagesM || 0); L.rev += o.revM || 0; L.inputs += o.inputsM || 0; L.over += o.overM || 0; L.wages += o.wagesM || 0; L.profit += pr; L.net += pr; }
    else if (o.fsHist && o.fsHist.length) L.to = o.createdDay + o.fsHist.length * MONTH;
    Object.keys(L).forEach((k) => { if (typeof L[k] === 'number' && k !== 'from' && k !== 'to') L[k] = r0(L[k]); });
    return L;
  }
  function failBank(s, b) {
    const c = b.country; b.open = false;
    s.countries[c].pop.forEach((pid) => { const p = s.players[pid]; if (p.bankId === b.id) { const g = Math.min(p.deposit, 7500000 * s.countries[c].cpi / 100); p.cash += g; govOut(s, c, g, 'Deposit insurance'); const lost = p.deposit; p.deposit = 0; bankTx(s, p, -lost, 'Bank closed: account paid out (deposit insurance {x})', { x: money(g) }, 'fail'); p.deposit = lost; note(s, pid, '{b} failed. Deposit insurance paid you {x} of your {y}.', { b: b.name, x: money(g), y: money(p.deposit) }, 'bank'); p.deposit = 0; p.bankId = null; } });
    news(s, c, 'BANK FAILURE: {b} is closed by the Central Bank. Deposits are insured up to 7.5 million.', { b: b.name }, 'shock');
  }

  // ------------------------------------------------------------------ institution actions (by role)
  function instAction(s, p, a, C) {
    const t = a.inst; const o = instOf(s, p.country, t); if (!o || !o.staff.some((e) => e.pid === p.id)) return no('You do not work at this institution');
    const need = (perm) => hasPerm(s, p, t, perm);
    const say = (txt, prm) => { log(s, p.country, p.name, txt, prm); news(s, p.country, txt, prm, 'policy'); };
    const pctv = (v, lo, hi) => clamp(Number(v) / 100, lo, hi);
    switch (t + '.' + a.op) {
      case 'bot.rate': if (!need('rate')) return no('Your role cannot do this'); C.bot.rate = pctv(a.rate, 0, 0.6); if (a.target != null) C.bot.target = pctv(a.target, 0, 0.3); orgsOf(s, p.country, (b) => b.kind === 'bank' && b.lendRate < C.bot.rate).forEach((b) => (b.lendRate = C.bot.rate + 0.01)); say('Central Bank sets the policy rate at {r}%', { r: (C.bot.rate * 100).toFixed(2) }); return ok('Policy announced');
      case 'bot.supervise': if (!need('supervise')) return no('Your role cannot do this'); if (a.rr != null) { C.bot.rr = pctv(a.rr, 0, 0.5); say('Reserve requirement set at {r}%', { r: (C.bot.rr * 100).toFixed(1) }); } if (a.closeBank) { const b = s.orgs[a.closeBank]; if (b && b.kind === 'bank' && !b.system && b.country === p.country) { liquidate(s, b, 'Licence revoked by the Central Bank'); } } return ok('Supervision decision applied');
      case 'bot.fx': if (!need('fx')) return no('Your role cannot do this'); C.bot.intervene = numf(a.intervene) || 0; if (a.govLendLimit != null) C.bot.govLendLimit = num(a.govLendLimit); say('Central Bank FX operations: {x} reserves per day', { x: money(C.bot.intervene) }); return ok('FX policy set');
      case 'bot.payments': if (!need('payments')) return no('Your role cannot do this'); C.bot.mmFee = pctv(a.mmFee, 0, 0.05); return ok('Mobile money fee cap set');
      case 'mof.tax': if (!need('tax')) return no('Your role cannot do this'); ['vat', 'corp', 'presumptive', 'rentalTax', 'sdl'].forEach((k) => { if (a[k] != null) C.fiscal[k] = pctv(a[k], 0, 0.6); }); if (a.payeMult != null) C.fiscal.payeMult = clamp(numf(a.payeMult), 0, 2); say('New tax rates: VAT {v}%, corporate {c}%, PAYE scale ×{p}', { v: r0(C.fiscal.vat * 100), c: r0(C.fiscal.corp * 100), p: C.fiscal.payeMult }); return ok('Tax rates updated');
      case 'mof.budget': if (!need('budget')) return no('Your role cannot do this'); Object.keys(C.fiscal.budget).forEach((k) => { if (a[k] != null) C.fiscal.budget[k] = num(a[k]); }); say('Budget reallocated by the Ministry of Finance', null); return ok('Budget approved');
      case 'mof.pay': if (!need('pay')) return no('Your role cannot do this'); C.fiscal.payMult = clamp(numf(a.payMult), 0.3, 3); if (a.eduSubsidy != null) C.fiscal.eduSubsidy = pctv(a.eduSubsidy, 0, 1); say('Public pay scale set at ×{x}', { x: C.fiscal.payMult }); return ok('Pay scale updated');
      case 'mof.debt': if (!need('debt')) return no('Your role cannot do this'); C.fiscal.botFinShare = pctv(a.botFinShare, 0, 1); return ok('Financing plan updated');
      case 'tra.admin': if (!(need('admin') || need('services'))) return no('Your role cannot do this'); if (a.audit != null && need('admin')) C.tra.audit = pctv(a.audit, 0, 1); if (a.campaign != null) C.tra.campaign = pctv(a.campaign, 0, 1); return ok('Tax administration updated');
      case 'tra.audit': { if (!need('audit')) return no('Your role cannot do this'); const f = s.orgs[a.orgId]; if (!f || f.country !== p.country || f.system) return no('Choose a business'); if ((f.lastAudit || -999) > s.day - 30) return no('Audited recently'); f.lastAudit = s.day; const comp = orgComp(s, o);
        const owner = s.players[f.owners[0]]; const cr = owner && owner.crimes.find((x) => !x.detected && x.orgId === f.id && /Tax|Smuggling/.test(x.crime));
        if ((f.declared < 1 || f.evaded > 0 || cr) && rng(s) < 0.4 + 0.55 * comp) { const back = f.evaded * 2; const x = Math.min(Math.max(0, f.cash), back); f.cash -= x; govIn(s, p.country, x, 'Fines'); f.evaded = 0; f.declared = 1; if (cr) { cr.detected = true; fileCase(s, p.country, { accusedType: 'player', accused: owner.id, accusedName: owner.name, crime: cr.crime, sev: cr.sev, evidence: Math.max(cr.evidence, 0.8), gain: cr.gain, filedBy: 'Revenue Authority', crimeId: cr.id, orgId: f.id }); } say('Revenue Authority audit of {o} recovers {x}', { o: f.name, x: money(x) }); return ok('Evasion found. Recovered {x}.', { x: money(x) }); }
        return ok(f.declared < 1 ? 'Audit inconclusive: your team could not prove evasion.' : 'Audit complete: the books are clean.'); }
      case 'tra.enforce': { if (!need('enforce')) return no('Your role cannot do this'); const f = s.orgs[a.orgId]; if (!f || f.country !== p.country) return no('Choose a business'); return enforceStep(s, f, a.step, p.name); }
      case 'tra.customs': if (!need('customs')) return no('Your role cannot do this'); C.tra.customs = pctv(a.customs, 0, 1); return ok('Customs inspection intensity set');
      case 'edu.loans': if (!need('loans')) return no('Your role cannot do this'); C.edu.loanCover = pctv(a.loanCover, 0, 1); say('Student loans will cover {x}% of fees', { x: r0(C.edu.loanCover * 100) }); return ok('Student loan policy set');
      case 'edu.quality': if (!need('quality')) return no('Your role cannot do this'); C.univ.extraSeats = clamp(num(a.extraSeats), 0, 50); return ok('Extra university seats funded');
      case 'univ.seats': if (!need('seats')) return no('Your role cannot do this'); C.univ.extraSeats = clamp(num(a.extraSeats), 0, 50); return ok('Seats updated');
      case 'health.fees': if (!need('fees')) return no('Your role cannot do this'); C.health.fee = clamp(num(a.fee), 0, 1e6); say('National Hospital fee set at {x} per day', { x: money(C.health.fee) }); return ok('Hospital fee set');
      case 'trade.tariff': if (!need('tariff')) return no('Your role cannot do this'); if (a.tariff != null) C.fiscal.tariff = pctv(a.tariff, 0, 2); if (a.embargo) { const k = p.country + '>' + a.embargo; s.embargo[k] = !s.embargo[k]; say(s.embargo[k] ? '{c} imposes an embargo on imports from {d}' : '{c} lifts its embargo on {d}', { c: C.name, d: s.countries[a.embargo].name }); } else say('Import tariff set at {x}%', { x: r0(C.fiscal.tariff * 100) }); return ok('Trade policy updated');
      case 'trade.blocs': { if (!need('blocs')) return no('Your role cannot do this');
        if (a.acceptId) { const pr = s.proposals[a.acceptId]; if (!pr || !pr.members.includes(p.country)) return no('No such proposal'); pr.accepted[p.country] = true; tryBloc(s, pr); return ok('Accepted'); }
        if (a.leave) { s.blocs.forEach((b) => (b.members = b.members.filter((x) => x !== p.country))); s.blocs = s.blocs.filter((b) => b.members.length > 1); say('{c} leaves its trade bloc', { c: C.name }); return ok('Left the bloc'); }
        const mem = (Array.isArray(a.members) ? a.members : String(a.members || '').split(',')).filter((x) => s.countries[x]); if (!mem.includes(p.country)) mem.push(p.country); if (mem.length < 2) return no('Choose at least one partner');
        const id = nid(s, 'pr'); s.proposals[id] = { id, type: ['fta', 'cu', 'cm'].includes(a.btype) ? a.btype : 'fta', name: String(a.name || 'Trade agreement').slice(0, 40), cet: pctv(a.cet || 25, 0, 1), members: mem, accepted: { [p.country]: true }, by: p.country };
        mem.forEach((c2) => { if (c2 !== p.country) news(s, c2, '{c} proposes a {t} "{n}". Trade ministers must accept.', { c: C.name, t: BLOC_NAMES[s.proposals[id].type], n: s.proposals[id].name }, 'policy'); });
        tryBloc(s, s.proposals[id]); return ok('Proposal sent'); }
      case 'trade.standards': { if (!need('standards')) return no('Your role cannot do this'); const f = s.orgs[a.orgId]; if (!f || f.country !== p.country) return no('Choose a business'); if (f.fake && rng(s) < 0.5 + 0.5 * orgComp(s, o)) { f.fake = false; const x = Math.min(Math.max(0, f.cash), Math.max(1e6, f.lastRevM * 0.5)); f.cash -= x; govIn(s, p.country, x, 'Fines'); const ow = s.players[f.owners[0]]; const cr = ow && ow.crimes.find((y) => !y.detected && /counterfeit/i.test(y.crime)); if (cr) { cr.detected = true; fileCase(s, p.country, { accusedType: 'player', accused: ow.id, accusedName: ow.name, crime: cr.crime, sev: cr.sev, evidence: 0.85, gain: cr.gain, filedBy: 'Standards inspectors', crimeId: cr.id }); } say('Counterfeit goods seized at {o}', { o: f.name }); return ok('Counterfeits found and seized'); } return ok('Inspection found no problems'); }
      case 'trade.registry': { if (!need('registry')) return no('Your role cannot do this'); const f = s.orgs[a.orgId]; if (!f || f.country !== p.country || f.system) return no('Choose a company'); if (f.dues.some((d) => d.overdue) || f.lastRevM === 0) { liquidate(s, f, 'Struck off the register'); return ok('Company struck off'); } return no('Only dormant or non-compliant companies can be struck off'); }
      case 'agri.reserve': { if (!need('reserve')) return no('Your role cannot do this'); const x = numf(a.amount) || 0; if (x > 0) { govOut(s, p.country, x, 'Food reserve purchases'); demandAdd(s, p.country, 'food', x); C.agri.reserve += x / C.prices.food; say('Food reserve buys {x} worth of grain', { x: money(x) }); } else if (x < 0) { const units = Math.min(C.agri.reserve, -x / C.prices.food); C.agri.reserve -= units; C.agri.release = (C.agri.release || 0) + units; say('Food reserve releases grain to markets', null); } return ok('Food reserve operation done'); }
      case 'agri.subsidy': if (!need('subsidy')) return no('Your role cannot do this'); C.agri.subsidy = pctv(a.subsidy, 0, 0.8); say('Fertiliser subsidy set at {x}%', { x: r0(C.agri.subsidy * 100) }); return ok('Subsidy set');
      case 'works.infra': if (!need('infra')) return no('Your role cannot do this'); return ok('Infrastructure spending is set in the budget by the Ministry of Finance.');
      case 'works.tariffs': if (!need('tariffs')) return no('Your role cannot do this'); C.works.powerTariff = clamp(numf(a.powerTariff), 0.3, 3); C.works.waterTariff = clamp(numf(a.waterTariff), 0.3, 3); s.orgs['S' + p.country + 'energy'].price = MARKETS.energy.p0 * C.works.powerTariff * C.cpi / 100; s.orgs['S' + p.country + 'water'].price = MARKETS.water.p0 * C.works.waterTariff * C.cpi / 100; say('New electricity and water tariffs approved', null); return ok('Utility tariffs set');
      case 'works.fares': if (!need('fares')) return no('Your role cannot do this'); C.works.fareCap = num(a.fareCap); return ok('Fare cap set');
      case 'labour.wage': if (!need('wage')) return no('Your role cannot do this'); C.labour.minWage = clamp(num(a.minWage), 50000, 5e6); say('Minimum wage set at {x} per month', { x: money(C.labour.minWage) }); return ok('Minimum wage set');
      case 'labour.inspect': { if (!need('inspect')) return no('Your role cannot do this'); const f = s.orgs[a.orgId]; if (!f || f.country !== p.country) return no('Choose a business'); const under = f.staff.some((e) => e.wage < C.labour.minWage); if (f.forcedCut && f.staff.some((e) => e.forced) && labourCase(s, f, 0.9)) return ok('Case filed'); if (f.arrearsMonths >= 1 || under) { fileCase(s, p.country, { accusedType: 'org', accused: f.id, accusedName: f.name, crime: under ? 'Paying below the minimum wage' : 'Unpaid salaries', kind: 'labour', sev: 1, evidence: 0.9, filedBy: 'Labour inspector' }); return ok('Case filed'); } return ok('No labour violations found'); }
      case 'labour.fund': if (!need('fund')) return no('Your role cannot do this'); C.labour.fundLend = pctv(a.lend, 0, 1); return ok('Social security fund investment set');
      case 'court.decide': { if (!need('decide')) return no('Your role cannot do this'); const k = s.cases[a.caseId]; if (!k || k.country !== p.country || k.status !== 'pending') return no('No such case'); if (k.accused === p.id) return no('You cannot judge your own case'); decideCase(s, k, !!a.guilty, p.name, a.jailDays != null ? clamp(num(a.jailDays), 0, 1800) : null, a.fine != null ? num(a.fine) : null); return ok('Judgement delivered'); }
      case 'court.prosecute': { if (!need('prosecute')) return no('Your role cannot do this'); const k = s.cases[a.caseId]; if (!k) return no('No such case'); k.evidence = clamp(k.evidence + 0.1, 0, 1); k.hearing = Math.min(k.hearing, s.day + 3); return ok('Prosecution strengthened'); }
      case 'police.investigate': { if (!need('investigate')) return no('Your role cannot do this'); const q = s.players[a.pid]; if (!q || q.country !== p.country) return no('Choose a person'); govOut(s, p.country, 300000, 'Investigations'); const cr = q.crimes.find((x) => !x.detected); if (cr && rng(s) < 0.35 + 0.6 * orgComp(s, o)) { cr.detected = true; fileCase(s, p.country, { accusedType: 'player', accused: q.id, accusedName: q.name, crime: cr.crime, sev: cr.sev, evidence: clamp(cr.evidence + 0.1, 0, 1), gain: cr.gain, filedBy: 'Police & Anti-Corruption Bureau', crimeId: cr.id, orgId: cr.orgId }); return ok('Evidence found. Case filed in court.'); } return ok('Investigation found nothing'); }
      case 'immig.fees': if (!need('fees')) return no('Your role cannot do this'); C.immig.visa = num(a.visa); C.immig.permit = num(a.permit); C.immig.citizenship = num(a.citizenship); return ok('Immigration fees set');
      case 'immig.permits': { if (!need('permits')) return no('Your role cannot do this'); const q = s.players[a.pid]; if (!q || q.country !== p.country) return no('No such person'); if (a.op2 === 'citizen' && q.citApp) { q.citizen = p.country; q.citApp = null; note(s, q.id, 'You are now a citizen of {c}.', { c: C.name }, 'info'); return ok('Citizenship granted'); } if (q.permit && q.permit.status === 'pending') { q.permit.status = a.reject ? 'rejected' : 'granted'; note(s, q.id, a.reject ? 'Your work permit was refused.' : 'Your work permit was granted.', null, 'info'); return ok('Decided'); } return no('Nothing to decide'); }
      case 'tcra.caps': if (!need('caps')) return no('Your role cannot do this'); C.tcra.cap = num(a.cap); return ok('Monthly bundle price cap set');
      case 'tcra.license': if (!need('license')) return no('Your role cannot do this'); C.tcraLicense = !a.suspend; return ok(a.suspend ? 'New telecom licences suspended' : 'Telecom licensing open');
      default: return no('Unknown decision');
    }
  }
  const BLOC_NAMES = { fta: 'Free trade area', cu: 'Customs union', cm: 'Common market' };
  function tryBloc(s, pr) {
    // members whose trade ministry is system-run accept automatically
    pr.members.forEach((c) => { const t = instOf(s, c, 'trade'); if (!t.staff.some((e) => s.players[e.pid] && !s.players[e.pid].isBot)) pr.accepted[c] = true; });
    if (pr.members.every((c) => pr.accepted[c])) {
      s.blocs.forEach((b) => (b.members = b.members.filter((x) => !pr.members.includes(x)))); s.blocs = s.blocs.filter((b) => b.members.length > 1);
      s.blocs.push({ id: pr.id, name: pr.name, type: pr.type, cet: pr.cet, members: pr.members.slice(), by: 'Trade ministers (' + ((s.countries[pr.by] || {}).name || '') + ')', day: s.day }); delete s.proposals[pr.id];
      pr.members.forEach((c) => news(s, c, 'Trade bloc formed: {n} ({t})', { n: pr.name, t: BLOC_NAMES[pr.type] }, 'policy'));
    }
  }
  function enforceStep(s, f, step, who) {
    const due = f.dues.filter((d) => d.overdue).reduce((a, d) => a + d.amount, 0) + f.penalties; if (due < 1) return no('This business has no overdue taxes');
    if (step === 'notice') { f.enforce = Math.max(f.enforce, 1); f.owners.forEach((x) => note(s, x, 'DEMAND NOTICE: {o} owes {x} in overdue taxes. Pay now to avoid enforcement.', { o: f.name, x: money(due) }, 'tax')); return ok('Demand notice issued'); }
    if (step === 'garnish') { f.enforce = Math.max(f.enforce, 2); let got = Math.min(Math.max(0, f.cash), due); f.cash -= got; f.owners.forEach((id) => { const q = s.players[id]; if (q && q.deposit > 0 && got < due) { const x = Math.min(q.deposit, due - got); q.deposit -= x; const b = s.orgs[q.bankId]; if (b) b.cash -= x; got += x; } }); applyPayment(s, f, got); f.owners.forEach((x) => note(s, x, 'AGENCY NOTICE: the Revenue Authority took {x} from {o}\'s accounts for overdue taxes.', { x: money(got), o: f.name }, 'tax')); return ok('Collected {x}', { x: money(got) }); }
    if (step === 'case') { if (Object.values(s.cases).some((k) => k.accused === f.id && k.status === 'pending')) return no('A case is already pending'); f.enforce = 3; fileCase(s, f.country, { accusedType: 'org', accused: f.id, accusedName: f.name, crime: 'Failure to pay taxes', kind: 'tax', sev: 2, evidence: 0.95, filedBy: who || 'Revenue Authority' }); return ok('Case filed in court'); }
    return no('Unknown step');
  }
  function applyPayment(s, f, amt) { f.dues.forEach((d) => { const x = Math.min(amt, d.amount); d.amount -= x; amt -= x; govIn(s, f.country, x, d.line); }); f.dues = f.dues.filter((d) => d.amount > 1); const x = Math.min(amt, f.penalties); f.penalties -= x; govIn(s, f.country, x, 'Penalties & interest'); }

  // ------------------------------------------------------------------ financial statements and audits
  function balanceSheet(s, o) {
    const C = s.countries[o.country]; const pk = C.prices.construction / MARKETS.construction.p0;
    const equip = (o.K || 0) * 1e6 * pk; const stock = (o.inv || 0) * (o.price || 0);
    let loansOut = 0; if (o.kind === 'bank') for (const l of Object.values(s.loans)) if (l.bankId === o.id && l.status === 'active') loansOut += l.balance;
    const houses = Object.values(s.houses).filter((h) => h.owner === o.id && h.ready).reduce((a, h) => a + houseValue(s, h), 0);
    const deposits = o.kind === 'bank' ? bankDeposits(s, o.id) + (o.cbDebt || 0) : 0;
    const borrow = debtOf(s, 'org', o.id); const taxes = o.dues.reduce((a, d) => a + d.amount, 0) + (o.penalties || 0); const wages = o.staff.reduce((a, e) => a + (e.arrears || 0) * (e.wage || 0), 0);
    const assets = { cash: r0(o.cash), stock: r0(stock), equipment: r0(equip), loans: r0(loansOut), property: r0(houses) };
    const liab = { borrowing: r0(borrow), deposits: r0(deposits), taxes: r0(taxes), wages: r0(wages) };
    const A = Object.values(assets).reduce((a, x) => a + x, 0), L = Object.values(liab).reduce((a, x) => a + x, 0);
    return { assets, liab, totalA: r0(A), totalL: r0(L), equity: r0(A - L) };
  }
  function auditFindings(s, f, skill) {
    const out = []; const hit = (p) => rng(s) < p;
    if ((f.declared < 1 || f.evaded > 1) && hit(skill)) out.push({ k: 'evasion', t: 'Profits or sales under-declared to the Revenue Authority (about {x} of tax).', p: { x: money(f.evaded || 0) }, serious: true, crime: 'Tax evasion' });
    if (f.fake && hit(skill * 0.9)) out.push({ k: 'fake', t: 'Counterfeit or substandard inputs in production.', serious: true, crime: 'Selling counterfeit or substandard goods' });
    if (f.smuggle > s.day && hit(skill * 0.8)) out.push({ k: 'smuggle', t: 'Supplies imported without paying customs duty.', serious: true, crime: 'Smuggling and customs fraud' });
    const overdue = f.dues.filter((d) => d.overdue).reduce((a, d) => a + d.amount, 0) + (f.penalties || 0); if (overdue > 1) out.push({ k: 'overdue', t: 'Overdue taxes and penalties of {x}.', p: { x: money(overdue) } });
    if (f.staff.some((e) => e.arrears > 0)) out.push({ k: 'arrears', t: 'Unpaid staff salaries.' });
    const bs = balanceSheet(s, f); if (bs.equity < 0) out.push({ k: 'concern', t: 'Liabilities exceed assets: the company may not survive (going-concern doubt).' });
    return out;
  }
  // a report by the system (administrator or Revenue Authority) or by an audit firm; files serious findings with the authorities
  function fileAuditFindings(s, f, findings, by) {
    let filed = 0;
    findings.filter((x) => x.serious).forEach((x) => {
      const ow = s.players[f.owners[0]];
      const cr = ow && ow.crimes.find((y) => !y.detected && y.orgId === f.id && y.crime === x.crime);
      if (cr) { cr.detected = true; fileCase(s, f.country, { accusedType: 'player', accused: ow.id, accusedName: ow.name, crime: cr.crime, sev: cr.sev, evidence: 0.85, gain: cr.gain, filedBy: by, crimeId: cr.id, orgId: f.id }); filed++; }
      else if (!Object.values(s.cases).some((k) => k.accused === f.id && k.status === 'pending' && k.crime === x.crime)) { fileCase(s, f.country, { accusedType: 'org', accused: f.id, accusedName: f.name, kind: 'audit', crime: x.crime, sev: 2, evidence: 0.8, gain: x.k === 'evasion' ? (f.evaded || 0) : (f.lastRevM || 0) * 0.1, filedBy: by, orgId: f.id }); filed++; }
    });
    return filed;
  }
  function performAuditCore(s, f, skill, by, honest) {
    const findings = auditFindings(s, f, skill);
    const serious = findings.some((x) => x.serious);
    const opinion = !findings.length ? 'Unqualified (clean)' : (honest ? (serious || findings.some((x) => x.k === 'concern') ? 'Adverse' : 'Qualified') : 'Unqualified (clean)');
    const filed = honest ? fileAuditFindings(s, f, findings, by) : 0;
    return { day: s.day, by, opinion, findings: honest ? findings : [], filed, fs: f.fs || null, bs: balanceSheet(s, f) };
  }

  // ------------------------------------------------------------------ admin
  function adminAct(s, a, now) {
    now = now || Date.now();
    const c = a.country; const C = s.countries[c];
    switch (a.op) {
      case 'start': return start(s, now);
      case 'pause': pause(s, now); return ok('Paused');
      case 'resume': resume(s, now); return ok('Resumed');
      case 'end': endGame(s, now); return ok('Ended');
      case 'extend': { const m = clamp(numf(a.minutes) || 30, 1, 100000); if (s.phase === 'ended') { s.phase = 'running'; s.lastTickAt = now; s.endsAt = now + m * 60000; s.endedAt = null; } else if (s.endsAt) s.endsAt += m * 60000; else s.endsAt = now + m * 60000; newsAll(s, 'The administrator extended the simulation by {m} minutes.', { m }, 'policy'); return ok('Extended'); }
      case 'unlimited': s.endsAt = null; s.cfg.durationMin = 0; return ok('No time limit');
      case 'shock': { const k = a.kind; if (!SHOCKS[k]) return no('Unknown shock'); (c === 'all' ? s.cids : [c]).forEach((x) => applyShock(s, x, k)); return ok('Shock applied'); }
      case 'set': { if (!C) return no('Choose a country'); const path = String(a.path); const v = numf(a.value); const map = { rate: ['bot', 'rate', 0.01], rr: ['bot', 'rr', 0.01], target: ['bot', 'target', 0.01], vat: ['fiscal', 'vat', 0.01], corp: ['fiscal', 'corp', 0.01], tariff: ['fiscal', 'tariff', 0.01], minWage: ['labour', 'minWage', 1], payMult: ['fiscal', 'payMult', 1], hospitalFee: ['health', 'fee', 1], visa: ['immig', 'visa', 1] }; const m = map[path]; if (!m || !isFinite(v)) return no('Unknown setting'); C[m[0]][m[1]] = v * m[2]; log(s, c, 'Administrator', 'set {k} = {v}', { k: path, v: a.value }); return ok('Updated'); }
      case 'money': { const x = numf(a.amount) || 0; if (a.pid) { const p = s.players[a.pid]; if (!p) return no('No player'); p.cash = Math.max(0, p.cash + x); note(s, p.id, 'The administrator adjusted your money by {x}.', { x: money(x) }, 'money'); } else if (C) { if (x >= 0) govIn(s, c, x, 'Administrator transfer'); else govOut(s, c, -x, 'Administrator transfer'); } return ok('Done'); }
      case 'jail': { const p = s.players[a.pid]; if (!p) return no('No player'); jailPlayer(s, p, clamp(num(a.days) || 60, 1, 5000), 'Order of the administrator'); return ok('Jailed'); }
      case 'release': { const p = s.players[a.pid]; if (!p) return no('No player'); p.jail = 0; p.status = 'seeking'; note(s, p.id, 'You have been released from prison.', null, 'law'); return ok('Released'); }
      case 'closeOrg': { const o = s.orgs[a.orgId]; if (!o || o.system) return no('Choose a company'); liquidate(s, o, 'Closed by the administrator'); return ok('Closed'); }
      case 'audit': { const o = s.orgs[a.orgId]; if (!o || o.kind === 'inst') return no('Choose a company'); const rep = performAuditCore(s, o, 0.95, 'Special audit (administrator)', true); (o.auditReports || (o.auditReports = [])).unshift(Object.assign({ auditor: 'Special audit (administrator)' }, rep)); o.auditReports = o.auditReports.slice(0, 6); o.lastAudit = s.day; o.owners.forEach((x) => note(s, x, 'Audit report on {o} by {a}: {r}.', { o: o.name, a: 'Special audit', r: rep.opinion }, rep.filed ? 'law' : 'biz')); return ok(rep.filed ? 'Wrongdoing found; case filed' : (rep.findings.length ? 'Audit done: {n} findings' : 'Nothing found'), { n: rep.findings.length, report: rep }); }
      case 'tempt': { let ids = a.pid ? [a.pid] : Object.values(s.players).filter((p) => (!c || c === 'all' || p.country === c) && !p.jail).map((p) => p.id); let n = 0; ids.forEach((id) => { const p = s.players[id]; const kinds = a.kind ? [a.kind] : eligibleKinds(s, p); if (!kinds.length) return; if (!a.pid && rng(s) > 0.35) return; if (spawnOffer(s, id, a.kind || pick(s, kinds))) n++; }); return ok('{n} temptations sent', { n }); }
      case 'announce': { const t = String(a.text || '').slice(0, 300); (c && c !== 'all' ? [c] : s.cids).forEach((x) => news(s, x, '📢 {t}', { t }, 'admin')); s.msgs.push({ id: nid(s, 'm'), d: s.day, at: Date.now(), from: 'admin', fromName: 'Administrator', to: c && c !== 'all' ? 'C:' + c : 'W', text: t, lang: 'admin', tr: null }); return ok('Announced'); }
      case 'bloc': { const mem = (Array.isArray(a.members) ? a.members : String(a.members || '').split(',')).filter((x) => s.countries[x]); if (mem.length < 2) return no('Choose at least two countries'); s.blocs.forEach((b) => (b.members = b.members.filter((x) => !mem.includes(x)))); s.blocs = s.blocs.filter((b) => b.members.length > 1); s.blocs.push({ id: nid(s, 'bl'), name: String(a.name || 'Trade bloc').slice(0, 40), type: ['fta', 'cu', 'cm'].includes(a.btype) ? a.btype : 'fta', cet: clamp(Number(a.cet || 25) / 100, 0, 1), members: mem, by: 'Administrator', day: s.day }); mem.forEach((x) => news(s, x, 'Trade bloc formed: {n} ({t})', { n: a.name || 'Trade bloc', t: BLOC_NAMES[a.btype] || BLOC_NAMES.fta }, 'policy')); return ok('Bloc created'); }
      case 'dissolve': { const b = s.blocs.find((x) => x.id === a.id); s.blocs = s.blocs.filter((x) => x.id !== a.id); if (b) b.members.forEach((c2) => news(s, c2, 'Trade bloc {n} has been dissolved', { n: b.name }, 'policy')); return ok('Bloc dissolved'); }
      case 'editBloc': {
        const b = s.blocs.find((x) => x.id === a.id); if (!b) return no('No such bloc');
        const mem = (Array.isArray(a.members) ? a.members : String(a.members || '').split(',')).filter((x) => s.countries[x]); if (mem.length < 2) return no('Choose at least two countries');
        s.blocs.forEach((o2) => { if (o2 !== b) o2.members = o2.members.filter((x) => !mem.includes(x)); }); s.blocs = s.blocs.filter((o2) => o2.members.length > 1 || o2 === b);
        if (a.name) b.name = String(a.name).slice(0, 60); if (BLOC_NAMES[a.btype]) b.type = a.btype; if (a.cet !== undefined && a.cet !== '') b.cet = clamp(numf(a.cet) / 100, 0, 1); b.members = mem;
        b.members.forEach((c2) => news(s, c2, 'Trade bloc {n} was changed: {t}, members {m}', { n: b.name, t: BLOC_NAMES[b.type], m: b.members.map((x) => s.countries[x].name).join(', ') }, 'policy'));
        return ok('Bloc updated');
      }
      case 'blocShock': { const b = s.blocs.find((x) => x.id === a.id); if (!b) return no('No such bloc'); if (!BLOC_SHOCKS[a.kind]) return no('Unknown shock'); return applyBlocShock(s, b, a.kind, Array.isArray(a.culprits) ? a.culprits : String(a.culprits || '').split(',').filter(Boolean)); }
      case 'endBlocShock': { const x = (s.blocShocks || []).find((y) => y.id === a.id); if (x) x.days = 0; return ok('Updated'); }
      case 'names': {
        const n = cleanNames(a.names); const N = NM(s);
        Object.keys(n.inst).forEach((c2) => { N.inst[c2] = Object.assign(N.inst[c2] || {}, n.inst[c2]); Object.keys(n.inst[c2]).forEach((t) => { const o = s.orgs['I' + c2 + t]; if (o) o.name = n.inst[c2][t]; }); });
        if (a.names && a.names.firms) Object.keys(IND).forEach((k) => { if (k in a.names.firms) { if (n.firms[k]) N.firms[k] = n.firms[k]; else delete N.firms[k]; } });
        if (a.names && a.names.cfirms) Object.keys(a.names.cfirms).forEach((c2) => { if (!s.countries[c2]) return; const src = a.names.cfirms[c2] || {}; const cur = N.cfirms[c2] || (N.cfirms[c2] = {}); Object.keys(IND).forEach((k) => { if (k in src) { const l = (n.cfirms[c2] || {})[k]; if (l) cur[k] = l; else delete cur[k]; } }); });
        if (a.names && a.names.countries) Object.keys(a.names.countries).forEach((c2) => { const v = String(a.names.countries[c2] || '').trim().slice(0, 30); if (v && s.countries[c2]) s.countries[c2].name = v; });
        return ok('Names saved');
      }
      case 'speed': { const v = clamp(numf(a.secPerDay) || 2.5, 1, 60); if (s.phase === 'running') { s.lastTickAt = now; } s.cfg.secPerDay = v; s.cfg.minutesPerYear = v * YEAR / 60; return ok('One simulation day now lasts {x} seconds', { x: v }); }
      case 'statement': { const o = s.orgs[a.orgId]; if (!o) return no('Choose a company'); return ok('Done', { fs: o.fs || null, hist: o.fsHist || [], bs: balanceSheet(s, o) }); }
      case 'sue': { const o = s.orgs[a.orgId]; if (!o || o.system) return no('Choose a company'); const crime = String(a.crime || 'Tax evasion').slice(0, 80); fileCase(s, o.country, { accusedType: 'org', accused: o.id, accusedName: o.name, kind: 'audit', crime, sev: 2, evidence: clamp(numf(a.evidence) || 0.7, 0.1, 1), gain: o.evaded || 0, filedBy: 'Administrator', orgId: o.id }); return ok('Case filed in court'); }
      case 'embargo': { const k = a.from + '>' + a.to; if (!s.countries[a.from] || !s.countries[a.to]) return no('Choose countries'); s.embargo[k] = !s.embargo[k]; news(s, a.from, s.embargo[k] ? '{c} imposes an embargo on imports from {d}' : '{c} lifts its embargo on {d}', { c: s.countries[a.from].name, d: s.countries[a.to].name }, 'policy'); return ok('Updated'); }
      case 'autopilot': s.cfg.autopilot = !!a.on; return ok('Autopilot ' + (a.on ? 'on' : 'off'));
      case 'temptations': s.cfg.temptations = !!a.on; return ok('Random temptations ' + (a.on ? 'on' : 'off'));
      case 'cfg': {
        const G = s.cfg; const b = (v) => v === true || v === 'true' || v === '1' || v === 1 || v === 'on';
        if (a.startCash != null && a.startCash !== '') G.startCash = clamp(numf(a.startCash), 100000, 1e12);
        if (a.maxPerCountry != null && a.maxPerCountry !== '') G.maxPerCountry = clamp(Math.round(numf(a.maxPerCountry)), 1, 1000);
        ['temptations', 'autopilot', 'citizenSupply', 'allowReset', 'approve', 'autoNames', 'aiAuto'].forEach((k) => { if (k in a) G[k] = b(a[k]); });
        if (a.govProvide != null) { G.govProvide = (Array.isArray(a.govProvide) ? a.govProvide : String(a.govProvide).split(',')).map((x) => String(x).trim()).filter((k) => k in SERVICES); s.cids.forEach((c) => { s.countries[c]._cov = null; }); }
        if (a.deathMode) G.deathMode = a.deathMode === 'revive' ? 'revive' : 'heir';
        if (a.timeLeft != null && a.timeLeft !== '') { const m = numf(a.timeLeft); if (s.phase === 'lobby' || s.phase === 'setup') G.durationMin = Math.max(0, m); else if (m <= 0) { s.endsAt = null; G.durationMin = 0; } else { s.endsAt = (s.phase === 'paused' ? s.pausedAt : now) + m * 60000; if (s.phase === 'ended') { s.phase = 'running'; s.lastTickAt = now; s.endedAt = null; } } }
        if (a.secPerDay != null && a.secPerDay !== '') { const v = clamp(numf(a.secPerDay) || 2.5, 1, 60); if (s.phase === 'running') s.lastTickAt = now; G.secPerDay = v; G.minutesPerYear = v * YEAR / 60; }
        s.cids.forEach((x) => { const v = a['max_' + x]; if (v != null && v !== '') s.countries[x].maxPlayers = clamp(Math.round(numf(v)), 0, 1000); });
        if (a.title) s.title = String(a.title).slice(0, 80);
        if (a.sw_w != null && a.sw_w !== '') { G.scoreW = { w: clamp(numf(a.sw_w) || 0, 0, 100), h: clamp(numf(a.sw_h) || 0, 0, 100), b: clamp(numf(a.sw_b) || 0, 0, 100), s: clamp(numf(a.sw_s) || 0, 0, 100) }; if (!(G.scoreW.w + G.scoreW.h + G.scoreW.b + G.scoreW.s > 0)) G.scoreW = { w: 50, h: 20, b: 15, s: 15 }; }
        if (a.aiUntil != null && a.aiUntil !== '') G.aiUntil = clamp(Math.round(numf(a.aiUntil)) || 0, 0, 100000);
        if (a.viewers && ['off', 'open', 'approve'].includes(a.viewers)) G.viewers = a.viewers;
        log(s, s.cids[0], 'Administrator', 'changed the simulation settings'); return ok('Settings saved');
      }
      case 'addAI': return aiAdd(s, a);
      case 'removeAI': { const cc = a.country && a.country !== 'all' ? a.country : null; if (s.phase === 'lobby') { let n = 0; (cc ? [cc] : s.cids).forEach((c) => { n += s.countries[c].ai || 0; s.countries[c].ai = 0; }); s.cfg.aiPerCountry = 0; return ok('{n} AI citizens removed.', { n }); } const n = removeAI(s, cc, 'The administrator removed the AI citizens'); s.seq += 1; return ok('{n} AI citizens removed.', { n }); }
      case 'aiReq': return aiDecide(s, a);
      case 'renameOrg': { const o = s.orgs[a.orgId]; if (!o || o.kind === 'inst') return no('Choose a business'); const nm = String(a.name || '').trim().slice(0, 50); if (nm.length < 2) return no('Enter a name'); if (Object.values(s.orgs).some((x) => x.id !== o.id && x.country === o.country && x.name.toLowerCase() === nm.toLowerCase())) return no('That name is already used in this country'); const old = o.name; o.name = nm; NM(s).used[nm.toLowerCase()] = 1; (s.adminNotes || []).forEach((x) => { if (x.orgId === o.id) x.done = true; }); o.owners.forEach((x) => note(s, x, 'The administrator named your business {n} (it was {o}).', { n: nm, o: old }, 'biz')); return ok('Renamed to {n}', { n: nm }); }
      case 'noteDone': { (s.adminNotes || []).forEach((x) => { if (!a.id || x.id === a.id) x.done = true; }); return ok('Done'); }
      case 'viewer': return viewerDecide(s, a);
      case 'policy': return applyPolicy(s, a);
      case 'kick': { const p = s.players[a.pid]; if (!p) return no('No player'); if (p.job) release(s, p.id, null); leaveHome(s, p); const Cc = s.countries[p.country]; Cc.pop = Cc.pop.filter((x) => x !== p.id); p.removed = true; return ok('Removed'); }
      default: return no('Unknown command');
    }
  }
  function applyShock(s, c, k) {
    const C = s.countries[c]; const S = SHOCKS[k];
    C.shocks[k] = S.days;
    const gdpM = (C.last.gdpD || 1e6) * MONTH;
    if (k === 'fdi') { const ind = pick(s, ['manufacturing', 'foodproc', 'cement', 'beverages']); newOrg(s, { kind: 'firm', ind, market: IND[ind].market, country: c, name: 'Global ' + IND[ind].name + ' Ltd (foreign)', foreign: true, owners: [], cash: 50e6, K: 80, casual: 40, price: C.prices[IND[ind].market] }); }
    if (k === 'grant') { govIn(s, c, gdpM * 0.24, 'Grants'); C.gov.debt *= 0.9; }
    if (k === 'railway') { C.infraStock *= 1.12; }
    if (k === 'techleap') { C.mods.tech *= 1.08; }
    if (k === 'remittances') C.pop.forEach((id) => { const p = s.players[id]; const x = 300000 * C.cpi / 100; p.cash += x; earn(p, 'remittances', x); note(s, id, 'Relatives abroad sent you {x}.', { x: money(x) }, 'money'); });
    if (k === 'floods') { orgsOf(s, c, (o) => o.kind === 'firm').forEach((o) => propertyLoss(s, o, 0.1, 0.3, S.name)); C.infraStock *= 0.95; }
    if (k === 'marketfire') orgsOf(s, c, (o) => o.kind === 'firm' && ['retail', 'goods', 'food'].includes(o.market) && !o.system).forEach((o) => propertyLoss(s, o, 0.05, 0.4, S.name));
    if (k === 'cyclone') { orgsOf(s, c, (o) => o.kind === 'firm' && ['fishing', 'hotel', 'restaurant'].includes(o.ind)).forEach((o) => propertyLoss(s, o, 0.1, 0.2, S.name)); C.infraStock *= 0.97; }
    if (k === 'currencycrisis') C.fx *= 1.2;
    if (k === 'gasfind') govIn(s, c, gdpM * 0.05, 'Gas royalties');
    if (k === 'aidproject') { C.infraStock *= 1.05; demandAdd(s, c, 'construction', gdpM * 0.02); }
    if (k === 'stockcrash' || k === 'investorrush') { const M = mkt(s, c); Object.values(M.listed).forEach((L) => { L.prev = L.price; L.price = Math.max(1, r0(L.price * (k === 'stockcrash' ? 0.75 : 1.15) * 100) / 100); }); if (k === 'investorrush') C.fx *= 0.95; }
    if (S.sign < 0) interruptionClaims(s, c, k);
    if (k === 'bankrun') C.pop.forEach((id) => { const p = s.players[id]; if (p.deposit > 0 && !p.isAdmin) { const x = p.deposit * 0.3; p.deposit -= x; p.cash += x; const b = s.orgs[p.bankId]; if (b) b.cash -= x; bankTx(s, p, -x, 'Withdrawal during the banking panic', null, 'wd'); } });
    if (k === 'scandal') { C.fx *= 1.05; C.bot.credibility *= 0.8; }
    if (k === 'inflationsurge') { Object.keys(C.prices).forEach((m) => { C.prices[m] *= 1.08; }); C.cpi *= 1.08; C.piE = clamp(C.piE + 0.03, -0.1, 1.5); }
    if (k === 'deflation') { Object.keys(C.prices).forEach((m) => { C.prices[m] *= 0.94; }); C.cpi *= 0.94; C.piE = clamp(C.piE - 0.03, -0.1, 1.5); }
    if (k === 'creditcrunch') { C.bot.rate = clamp(C.bot.rate + 0.03, 0.005, 0.5); C.bot.rr = clamp(C.bot.rr + 0.03, 0, 0.5); }
    if (k === 'capitalflight') { C.fx *= 1.15; C.bot.reserves *= 0.8; }
    if (k === 'debtcrisis') { C.gov.debt += (C.last.gdpD || 1e6) * YEAR * 0.1; C.bot.credibility *= 0.9; }
    if (k === 'taxshortfall') govOut(s, c, gdpM * 0.12, 'Revenue shortfall');
    if (k === 'foodprices') C.prices.food *= 1.3;
    if (k === 'wagepush') C.wageIdx = clamp(wIdx(C) * 1.15, 0.4, 2);
    if (k === 'productivityboom') C.mods.tech *= 1.05;
    if (k === 'exportban') C.worldDemand = (C.worldDemand || 1) * 0.75;
    if (k === 'consumerboom') C.pop.forEach((id) => { const p = s.players[id]; p.wellbeing = clamp(p.wellbeing + 8, 0, 100); });
    if (k === 'joblosses') orgsOf(s, c, (o) => o.kind === 'firm' && !o.system && o.staff.length >= 2 && o.owners.every((q) => s.players[q] && s.players[q].isBot)).forEach((o) => { const e = o.staff[o.staff.length - 1]; release(s, e.pid, 'You lost your job in a wave of layoffs at {o}.', { o: o.name }); });
    if (k === 'exportboom') s.world.price = 1.3; if (k === 'tradedeal') C.worldDemand = 1.4; if (k === 'recession') C.worldDemand = 0.6;
    news(s, c, 'SHOCK: {n}. {d}', { n: S.name, d: S.desc }, S.sign > 0 ? 'good' : 'shock');
    log(s, c, 'Shock', '{n}', { n: S.name });
    // groups with companies in several countries: a shock where one company works spills over to the others
    Object.values(s.orgs).forEach((o) => {
      if (!o.open || !o.parentId) return; const par = s.orgs[o.parentId]; if (!par || !par.open || par.country === o.country) return;
      if (o.country === c) { const hit = S.sign < 0 ? r0(Math.max(0, par.cash) * 0.02) : 0; par.cash -= hit; par.owners.forEach((q) => note(s, q, S.sign < 0 ? 'Shock abroad: {n} in {c} hits your branch {b}; {o} loses {x} supporting it.' : 'Good news abroad: {n} in {c} helps your branch {b}.', { n: S.name, c: C.name, b: o.name, o: par.name, x: money(hit) }, S.sign < 0 ? 'shock' : 'good')); }
      else if (par.country === c && S.sign < 0) { const hit = r0(Math.max(0, o.cash) * 0.02); o.cash -= hit; o.owners.forEach((q) => note(s, q, 'Shock at home: {n} in {c} hits {o}; its branch {b} abroad sends {x} to help.', { n: S.name, c: C.name, o: par.name, b: o.name, x: money(hit) }, 'shock')); par.cash += hit * xr(s, o.country, par.country); }
    });
  }

  // property cover pays for destroyed equipment and stock; business interruption cover pays for lost sales during shocks
  function propertyLoss(s, o, kFrac, invFrac, what) {
    const C = s.countries[o.country]; const lk = o.K * kFrac, li = o.inv * invFrac; o.K -= lk; o.inv -= li; const value = lk * 1e6 * C.prices.construction / MARKETS.construction.p0 + li * (o.price || 0);
    const po = o.bizPolicy && s.policies[o.bizPolicy];
    if (po && po.active && value > 0) { const ins = s.orgs[po.insurerId]; const x = value * 0.9; ins.cash -= x * claimLoad(s, ins); ins.claims = (ins.claims || 0) + x; o.cash += x; o.owners.forEach((q) => note(s, q, '{w}: {o} lost {x}. Your insurer paid {y}.', { w: what, o: o.name, x: money(value), y: money(x) }, 'shock')); }
    else if (value > 0) o.owners.forEach((q) => note(s, q, '{w}: {o} lost {x}. The business was not insured.', { w: what, o: o.name, x: money(value) }, 'shock'));
  }
  const BI_HIT = { drought: ['farm', 'livestock', 'fishing'], locusts: ['farm'], cropdisease: ['farm'], floods: '*', cyclone: ['fishing', 'hotel', 'restaurant', 'transport'], pandemic: ['hotel', 'restaurant', 'transport', 'retail'], cholera: ['hotel', 'restaurant', 'foodproc'], oil: ['transport', 'manufacturing'], fuelshortage: ['transport', 'manufacturing', 'farm'], rationing: '*', cyber: ['telecom'], strike: ['transport', 'retail'], recession: ['mining', 'hotel'], marketfire: ['retail'] };
  function interruptionClaims(s, c, k) {
    const hit = BI_HIT[k]; if (!hit) return; const S = SHOCKS[k];
    orgsOf(s, c, (o) => o.kind === 'firm' && o.biPolicy && (hit === '*' || hit.includes(o.ind))).forEach((o) => {
      const po = s.policies[o.biPolicy]; if (!po || !po.active) return; const ins = s.orgs[po.insurerId]; if (!ins || !ins.open) return;
      const x = r0(Math.max(o.lastRevM || 0, 300000) * 0.3 * clamp(S.days / 30, 0.5, 3)); ins.cash -= x * claimLoad(s, ins); ins.claims = (ins.claims || 0) + x; o.cash += x;
      o.owners.forEach((q) => note(s, q, '{w}: your business interruption cover paid {o} {x}.', { w: S.name, o: o.name, x: money(x) }, 'shock'));
    });
  }

  // ------------------------------------------------------------------ lifecycle
  function start(s, now) {
    if (s.phase !== 'lobby') return no('Already started');
    s.cids.forEach((c) => { const nAI = s.countries[c].ai != null ? s.countries[c].ai : s.cfg.aiPerCountry; for (let i = 0; i < nAI; i++) { const q = addPlayer(s, { country: c, isBot: true, name: botName(s), lang: rng(s) < 0.5 ? 'sw' : 'en' }); aiSpec(s, q, Object.assign({ until: s.cfg.aiUntil || 0 }, s.countries[c].aiSpec || {})); } });
    if (s.cids.some((c) => !s.countries[c].pop.length)) return no('Every country needs at least one player (or add AI citizens)');
    setupSystem(s);
    s.phase = 'setup'; s.startedAt = now; s.setupEndsAt = now + s.cfg.setupMinutes * 60000; s.v44 = true; s.cjobs = {};
    newsAll(s, 'The economy opens! You have {m} minutes to make your first decision.', { m: s.cfg.setupMinutes }, 'policy');
    Object.values(s.players).forEach((p) => note(s, p.id, 'Welcome to {c}. You have {x} {cur}.', { c: s.countries[p.country].name, x: money(s.cfg.startCash), cur: s.countries[p.country].currency }));
    recordHist(s, true);
    return ok('Simulation started');
  }
  const dayMs = (s) => (s.cfg.secPerDay ? s.cfg.secPerDay * 1000 : s.cfg.minutesPerYear * 60000 / YEAR);
  const BOT_FIRST = ['Amani', 'Baraka', 'Neema', 'Zawadi', 'Juma', 'Rehema', 'Imani', 'Tumaini', 'Faraja', 'Upendo', 'Hamisi', 'Saida', 'Kassim', 'Mwajuma', 'Daudi', 'Asha', 'Bakari', 'Halima', 'Salim', 'Furaha', 'Omari', 'Pendo', 'Rashidi', 'Subira', 'Yusufu', 'Mosi', 'Nuru', 'Shabani', 'Tatu', 'Zuberi', 'Grace', 'Joseph', 'Lucy', 'Peter', 'Esther'];
  function botName(s) { return pick(s, BOT_FIRST) + ' ' + pick(s, 'MKJSLNHRAT'.split('')) + '. (AI)'; }
  function advance(s, now) {
    if (s.phase === 'setup' && now >= s.setupEndsAt) {
      s.phase = 'running'; s.lastTickAt = now; s.endsAt = s.cfg.durationMin > 0 ? now + s.cfg.durationMin * 60000 : null;
      Object.values(s.players).forEach((p) => { if (!p.decided && !p.isBot) { p.status = 'seeking'; p.decided = true; note(s, p.id, 'You did not decide in time, so you joined the labour market as a job seeker.', null, 'job'); } });
      runBots(s, true); s.cids.forEach((c) => intake(s, c));
      newsAll(s, 'The clock is running. One simulation day lasts {x} seconds.', { x: (dayMs(s) / 1000).toFixed(1) }, 'info');
    }
    if (s.phase !== 'running') return 0;
    let n = 0; const ms = dayMs(s);
    while (now - s.lastTickAt >= ms && n < 60) { tick(s); s.lastTickAt += ms; n++; }
    if (now - s.lastTickAt > ms * 60) s.lastTickAt = now; // never fall far behind
    if (s.endsAt && now >= s.endsAt) endGame(s, now);
    if (s.cfg.autopilot && s.phase === 'running' && s.day >= s.autoNext) { s.autoNext = s.day + 60 + Math.floor(rng(s) * 60); const k = pick(s, Object.keys(SHOCKS)); applyShock(s, pick(s, s.cids), k); }
    return n;
  }
  function pause(s, now) { if (s.phase === 'running') { s.phase = 'paused'; s.pausedAt = now; } }
  function resume(s, now) { if (s.phase !== 'paused') return; const d = now - s.pausedAt; if (s.endsAt) s.endsAt += d; s.lastTickAt += d; s.phase = 'running'; s.pausedAt = null; }
  function endGame(s, now) { if (s.phase === 'ended') return; s.phase = 'ended'; s.endedAt = now || Date.now(); trackNetWorth(s); s.final = report(s); s.final.dossiers = dossiers(s); newsAll(s, 'The simulation has ended. See the final report.', null, 'policy'); }

  // ------------------------------------------------------------------ daily tick
  function tick(s) {
    s._inTick = true; try { tickInner(s); } finally { s._inTick = false; }
  }
  function tickInner(s) {
    s.day += 1; const monthEnd = s.day % MONTH === 0; migrate44(s); migrate46(s); aiDaily(s); moneyReqDaily(s); s._cjOrg = {}; if (s.day % 10 === 0) cjClean(s);
    s.cids.forEach((c) => { const C = s.countries[c]; C._humans = C.pop.some((id) => !s.players[id].isBot); });
    s.cids.forEach((c) => { const C = s.countries[c]; C.dem = {}; C.demP = {}; C.gov.revD = {}; C.gov.expD = {}; C.flow = { exp: 0, imp: 0, gdp: 0, unmet: {}, demand: {}, sold: {} }; const nd = C.nextDem || {}; C.nextDem = {}; Object.keys(nd).forEach((m) => (C.dem[m] = (C.dem[m] || 0) + nd[m])); });
    (s.blocShocks || []).forEach((x) => { x.days -= 1; }); if (s.blocShocks) s.blocShocks = s.blocShocks.filter((x) => x.days > 0 || s.day - x.day < 60);
    runBots(s, false);
    managedRun(s, monthEnd); dilemmasDaily(s); marketsDaily(s, monthEnd);
    s._travel = Object.values(s.players).filter((p) => p.moving);
    s.cids.forEach((c) => { shocksDaily(s, c); education(s, c); institutions(s, c); crimesAndCourts(s, c); migrationDaily(s, c); servicesDaily(s, c); distressDaily(s, c); });
    s.cids.forEach((c) => casualDaily(s, c));
    s.cids.forEach((c) => production(s, c));
    s.cids.forEach((c) => payrollDaily(s, c, monthEnd));
    if (monthEnd) Object.values(s.players).forEach((p) => { p.restM = p.rest ? MONTH : 0; });
    restDaily(s);
    s.cids.forEach((c) => householdDemand(s, c));
    s.cids.forEach((c) => npcAndGovDemand(s, c));
    MK.forEach((m) => { if (m === 'minerals') return; s.cids.forEach((c) => sellMarket(s, c, m)); });
    s.cids.forEach((c) => { sellMinerals(s, c); tourism(s, c); });
    s.cids.forEach((c) => { pricing(s, c); firmAccounts(s, c, monthEnd); finance(s, c, monthEnd); insurance(s, c, monthEnd); housing(s, c, monthEnd); healthDaily(s, c); fiscal(s, c, monthEnd); });
    if (!s.cfg.closed && s.cids.length > 0) exchangeRates(s);
    s.cids.forEach((c) => labourMarket(s, c));
    if (s.pyramids && s.pyramids.length) s.pyramids = s.pyramids.filter((y) => { if (s.day < y.day) return true; const p = s.players[y.pid]; if (p) { if (rng(s) < 0.25) { p.cash += y.x * 1.5; note(s, p.id, 'The scheme paid you {x}. (Most people who joined later lost everything.)', { x: money(y.x * 1.5) }, 'money'); } else note(s, p.id, 'The get-rich-quick scheme collapsed. Your {x} is gone.', { x: money(y.x) }, 'money'); } return false; });
    if (s.cfg.temptations && (s.day % 30 === 15 || s.day % 30 === 0)) Object.values(s.players).forEach((p) => { if (p.jail || p.removed || p.rest) return; if (rng(s) < (p.isBot ? 0.06 : 0.14)) { const k = eligibleKinds(s, p); if (k.length) spawnOffer(s, p.id, pick(s, k)); } });
    Object.values(s.offers).forEach((o) => { if (o.status === 'open' && s.day > o.expires) o.status = 'expired'; });
    if (monthEnd) s.cids.forEach((c) => { const C = s.countries[c]; C.gov.lastRevM = C.gov.revM; C.gov.lastExpM = C.gov.expM; C.gov.revM = {}; C.gov.expM = {}; C.pop.forEach((id) => { const p = s.players[id]; p.lastSpentM = p.spentM; p.spentM = {}; p.lastIncomeM = p.incomeM; p.incomeM = 0; p.lastWork = { gigM: r0(p.earnGigM || 0), gigCommuteM: r0(p.gigCommuteM || 0), cjEarnM: r0(p.cjEarnM || 0) }; p.earnGigM = 0; p.gigCommuteM = 0; p.cjEarnM = 0; }); publishStats(s, c); });
    if (s.day % 7 === 0) recordHist(s, false);
    booksDaily(s); trackNetWorth(s); aiJoinDaily(s); leads48Daily(s); deals48Daily(s); officesDaily(s); ai412Daily(s); aiReqDaily(s); famDaily(s); if (monthEnd) monthArchive(s);
  }

  function shocksDaily(s, c) {
    const C = s.countries[c];
    Object.keys(C.shocks).forEach((k) => { C.shocks[k] -= 1; if (C.shocks[k] <= 0) { delete C.shocks[k]; if (k === 'exportboom') s.world.price = 1; if (k === 'tradedeal' || k === 'recession') C.worldDemand = 1; } });
    // illness and accidents
    const sickP = 0.0006 * (C.shocks.pandemic ? 5 : 1) * (C.shocks.cholera ? 3 : 1) / clamp(C.healthQ, 0.5, 1.5);
    C.pop.forEach((id) => { const p = s.players[id]; if (p.jail || p.moving) return; if (rng(s) < sickP) { p.health = Math.max(5, p.health - 20 - rng(s) * 20); note(s, id, 'You fell ill. Eat well and see a doctor if it gets worse.', null, 'health'); } });
    orgsOf(s, c, (o) => o.kind === 'firm' && !o.system).forEach((o) => {
      if (rng(s) < 0.0004 * (C.shocks.floods ? 6 : 1)) {
        const loss = o.K * 0.25; const lossInv = o.inv * 0.5; const value = loss * 1e6 + lossInv * o.price; o.K -= loss; o.inv -= lossInv;
        const po = o.bizPolicy && s.policies[o.bizPolicy];
        if (po && po.active) { const ins = s.orgs[po.insurerId]; const x = value * 0.9; ins.cash -= x * claimLoad(s, ins); ins.claims = (ins.claims || 0) + x; o.cash += x; o.owners.forEach((q) => note(s, q, 'Fire/accident at {o}: losses {x}. Your insurer paid {y}.', { o: o.name, x: money(value), y: money(x) }, 'shock')); }
        else o.owners.forEach((q) => note(s, q, 'Fire/accident at {o}: uninsured losses of {x}.', { o: o.name, x: money(value) }, 'shock'));
      }
    });
  }
  const claimLoad = (s, i) => (i.system ? 1.1 : 1.3 - 0.3 * clamp(orgComp(s, i), 0, 1));

  // ---- education
  function seats(s, c, lv) { const C = s.countries[c]; const n = C.pop.length; const u = instOf(s, c, 'univ'); const lect = u ? u.staff.length : 0; return Math.max(lv >= 3 ? 1 : 2, Math.round(n * [0, 0.12, 0.15, 0.08, 0.05][lv])) + lect * 2 + (C.univ.extraSeats || 0); }
  function intake(s, c) {
    const C = s.countries[c];
    for (let lv = 1; lv <= 4; lv++) {
      const ready = C.pop.map((id) => s.players[id]).filter((p) => p.applied && p.applied.level === lv && !p.study && (p.applied.score != null || p.isBot || lv >= 3));
      ready.forEach((p) => { const prior = p.edu.gpa != null ? p.edu.gpa : 0.5; const ent = p.applied.score != null ? p.applied.score : (p.isBot ? p.ability : 0.3); p._rank = lv >= 3 ? 0.7 * prior + 0.3 * ent : ent + rng(s) * 0.01; });
      const failed = ready.filter((p) => !p.isBot && p.applied.score != null && p.applied.score < PASS);
      failed.forEach((p) => { eduLog(s, p, 'Not admitted: entrance test {x}% (pass mark 50%)', { x: r0(p.applied.score * 100) }); note(s, p.id, 'Not admitted: your entrance test score ({x}%) is below the 50% pass mark. You can apply again for the next intake.', { x: r0(p.applied.score * 100) }, 'edu'); p.applied = null; if (!p.job && !p.owns.length) p.status = 'seeking'; });
      for (let i = ready.length - 1; i >= 0; i--) if (failed.includes(ready[i])) ready.splice(i, 1);
      ready.sort((a, b) => b._rank - a._rank); const k = Math.max(seats(s, c, lv), ready.length); // everyone who reaches the entry mark gets a place
      ready.forEach((p, i) => {
        if (i < k) {
          const part = p.applied.part; const L = COURSE[lv]; const k = part ? 1.5 : 1;
          p.study = { level: lv, field: p.applied.field, part, start: s.day, len: r0(L.len * k), wins: L.wins.map((w) => [s.day + r0(w[0] * k), s.day + r0(w[1] * k)]), daysLeft: r0(L.len * k), exams: [], heslb: p.applied.heslb, paid2: false, scholar: p.scholarFor === lv };
          if (p.scholarFor === lv) { p.scholarFor = null; note(s, p.id, 'Your government scholarship pays the full tuition for this {l}.', { l: LEVELS[lv] }, 'edu'); }
          if (!part && p.job) release(s, p.id, null); if (!part) p.status = 'student';
          p.study.stipend = p.applied && p.applied.stipend || 0; p.study.tLoan = p.applied && p.applied.tLoan != null ? p.applied.tLoan : null; p.applied = null; if (chargeFees(s, p)) { note(s, p.id, 'Admitted: {l} in {f}{m}!', { l: LEVELS[lv], f: FIELDS[p.study.field], m: part ? ' (evening programme)' : '' }, 'edu'); eduLog(s, p, 'Admitted to {l} in {f}', { l: LEVELS[lv], f: FIELDS[p.study.field] }); }
        } else { note(s, p.id, 'Not admitted this intake (only {k} seats). Reapply next intake or look for work.', { k }, 'edu'); p.applied = null; if (!p.job && !p.owns.length) p.status = 'seeking'; }
      });
      if (ready.length) news(s, c, 'University intake: {a} admitted to {l} ({b} applied, {k} seats)', { a: Math.min(k, ready.length), l: LEVELS[lv], b: ready.length, k }, 'edu');
    }
    C.univ.nextIntake = s.day === 0 ? 10 : s.day + 15;
  }
  function chargeFees(s, p) {
    const C = s.countries[p.country]; const fee = PROG[p.study.level].fee / 2 * C.cpi / 100; const sub = p.study.scholar ? fee : fee * C.fiscal.eduSubsidy; let due = fee - sub;
    let loan = 0; if (p.study.heslb) { const cap = due * clamp(Math.max(C.edu.loanCover, 0.5), 0, 1) * clamp(budgetFactor(s, p.country, 'heslb'), 0.5, 1); loan = p.study.tLoan != null ? Math.min(p.study.tLoan, due, Math.max(cap, due * 0.5)) : (p.study.level <= 2 ? cap : 0); due -= loan; p.heslb += loan; govOut(s, p.country, loan, 'Student loans'); }
    const paid = pay(s, p, due); spend(p, 'fees', paid); govOut(s, p.country, sub, 'Tuition subsidy'); govIn(s, p.country, (paid + sub + loan) * 0.3, 'University fees');
    if (paid < due - 1) { eduLog(s, p, 'Discontinued: could not pay fees of {x}', { x: money(due) }); note(s, p.id, 'You could not pay your fees ({x}) and were discontinued. Apply for a student loan next time.', { x: money(due) }, 'edu'); p.study = null; p.status = p.job ? 'employed' : 'seeking'; return false; }
    note(s, p.id, 'Fees (half of the programme): you paid {x}; student loan {y}; subsidy {z}.', { x: money(paid), y: money(loan), z: money(sub) }, 'edu'); return true;
  }
  function education(s, c) {
    const C = s.countries[c];
    if (s.day >= C.univ.nextIntake) intake(s, c);
    C.pop.forEach((id) => {
      const p = s.players[id];
      if (p.quiz && p.quiz.due < s.day) { const k = p.quiz.kind; finishQuiz(s, p, 0); if (k !== 'interview') note(s, id, 'Your test expired unanswered and scored 0.', null, 'edu'); else note(s, id, 'Your interview expired unanswered, so the application ended.', null, 'job'); }
      const sc = p.edu.school;
      if (sc && !p.isBot && !p.quiz && !p.rest) {
        if (sc.pri && s.day >= sc.pri.examDay) { p.quiz = { kind: 'psle', qids: pickQ(s, 'psle', 1, 5, false, p).map((q) => q.id), due: Math.max(sc.pri.close, s.day + realDays(s, 90)) }; note(s, id, 'The PSLE examination is open. Answer it in the Study tab. Pass mark 50%.', null, 'edu'); }
        else if (sc.sec && s.day >= sc.sec.examDay) { p.quiz = { kind: 'csee', qids: pickQ(s, 'csee', 1, 5, false, p).map((q) => q.id), due: Math.max(sc.sec.close || s.day + 10, s.day + realDays(s, 90)) }; note(s, id, 'The CSEE examination is open. Answer it in the Study tab. Pass mark 50%.', null, 'edu'); }
      }
      if (!p.study || p.jail) return; const st = p.study;
      if (p.rest) { st.start += 1; st.wins = st.wins.map((w) => [w[0] + 1, w[1] + 1]); return; }
      st.daysLeft = Math.max(0, st.start + st.len - s.day);
      st.wins.forEach((w, i) => {
        if (st.exams.length > i || st['open' + i]) return; if (s.day < w[0]) return;
        if (p.isBot) { st.exams.push(clamp(p.ability * (0.85 + 0.2 * C.eduQ) + (rng(s) - 0.5) * 0.25 - (p.health < 30 ? 0.15 : 0), 0, 1)); return; }
        if (p.quiz) return; // another test is open; the exam opens as soon as it is done
        st['open' + i] = true; const qs = pickQ(s, st.field, st.level, 5, false, p); p.quiz = { kind: 'exam', qids: qs.map((q) => q.id), due: Math.max(w[1], s.day + realDays(s, 90)) };
        note(s, id, st.wins.length > 1 && i === st.wins.length - 1 ? 'Final examination is open. Answer it in the Study tab.' : 'Semester examination is open. Answer it in the Study tab.', null, 'edu');
      });
      if (!st.paid2 && s.day >= st.start + Math.floor(st.len / 2)) { st.paid2 = true; chargeFees(s, p); }
      if (p.study && s.day >= st.start + st.len && !(p.quiz && p.quiz.kind === 'exam')) graduate(s, p);
    });
    const sch = instOf(s, c, 'edu'); const t = sch.staff.reduce((a, e) => a + competence(s.players[e.pid], INST.edu.fit), 0);
    C.eduQ = 0.85 + 0.15 * budgetFactor(s, c, 'edu') + 0.2 * clamp(t / Math.max(1, C.pop.length / 30), 0, 1);
  }
  function graduate(s, p) {
    const st = p.study; const ex = st.exams.slice(); while (ex.length < (st.wins ? st.wins.length : 1)) ex.push(0);
    const gpa = ex.reduce((a, b) => a + b, 0) / ex.length; p.study = null; p.status = p.job ? 'employed' : 'seeking';
    if (gpa < PASS) { note(s, p.id, 'You failed your {l} (average {x}%; pass mark 50%). No award.', { l: LEVELS[st.level], x: r0(gpa * 100) }, 'edu'); return; }
    const cls = gpa >= GRADE_A ? 'First Class' : gpa >= 0.6 ? 'Upper Second' : 'Lower Second';
    p.edu.awards.push({ level: st.level, field: st.field, gpa, cls, day: s.day }); if (st.level >= p.edu.level) { p.edu.level = st.level; p.edu.field = st.field; p.edu.gpa = gpa; }
    note(s, p.id, 'Congratulations! You graduated: {l} in {f}, {c}.', { l: LEVELS[st.level], f: FIELDS[st.field], c: cls }, 'edu');
    if (gpa >= GRADE_A && !p.isBot) note(s, p.id, 'Grade A! With an A you get jobs without an interview and a 10% grade allowance.', null, 'edu');
    if (cls === 'First Class') news(s, p.country, 'Top graduate: {n} earns a First Class {l} in {f}', { n: p.name, l: LEVELS[st.level], f: FIELDS[st.field] }, 'edu');
    afterGraduate(s, p, st, cls);
  }

  // ---- institutions: vacancies, appointments, caretaker rules, ministry effects
  function institutions(s, c) {
    const C = s.countries[c];
    if (s.day % 7 === 0) {
      const byJob = appsByJob(s);
      Object.keys(INST).forEach((t) => {
        const o = instOf(s, c, t); const used = o.staff.map((e) => e.role);
        const open = Object.values(s.jobs).filter((j) => j.orgId === o.id && j.open);
        const capI = clamp(Math.round(C.pop.length / 25), 1, 5);
        INST[t].roles.forEach((R, i) => {
          if (i >= capI || used.includes(i) || open.some((j) => j.role === i)) return;
          const id = nid(s, 'j'); s.jobs[id] = { id, orgId: o.id, country: c, role: i, kind: 'prof', title: R.t, wage: publicWage(s, c, R.lv, i), minLevel: R.lv, field: null, slots: 1, open: true, day: s.day, inst: true };
        });
        // the system recruits until a human head is in post; then the head recruits
        const head = o.staff.find((e) => e.role === 0); const humanHead = head && !s.players[head.pid].isBot;
        if (!humanHead && s.day % 28 === 0) open.forEach((j) => {
          const apps = (byJob[j.id] || []).filter((a) => a.interview != null && s.day - j.day >= 14); if (!apps.length) return;
          apps.forEach((a) => { const q = s.players[a.pid]; a._s = 0.65 * competence(q, INST[t].fit) + 0.35 * a.interview + (q.experience > 360 ? 0.05 : 0); });
          apps.sort((x, y) => y._s - x._s); for (const a of apps) { if (hireApp(s, a)) break; }
        });
        o.staff.forEach((e) => { const q = s.players[e.pid]; if (q && q.job) { e.wage = r0(publicWage(s, c, Math.max(q.edu.level, INST[t].roles[e.role].lv), e.role) * (q.job.gradeA ? 1.1 : 1)); q.job.wage = e.wage; } });
      });
    }
    // caretaker policies
    const bot = instOf(s, c, 'bot'); const botHuman = bot.staff.some((e) => !s.players[e.pid].isBot) || C.manualBot;
    const comp = orgComp(s, bot); C.bot.credibility = clamp(comp * (C.shocks.scandal ? 0.8 : 1), 0.05, 1);
    if (!botHuman && s.day % 30 === 0) {
      const gap = C.trend ? (C.last.real / C.trend - 1) : 0; const pi = 0.5 * C.infl + 0.5 * C.infl13;
      let r = 0.02 + pi + 0.5 * (pi - C.bot.target) + 0.3 * gap; r += (1 - clamp(comp, 0, 1)) * (rng(s) - 0.5) * 0.05;
      C.bot.rate = clamp(C.bot.rate + 0.35 * (clamp(r, 0.02, 0.30) - C.bot.rate), 0.01, 0.4);
    }
    const mof = instOf(s, c, 'mof'); const mofHuman = mof.staff.some((e) => !s.players[e.pid].isBot) || C.manualMof;
    if (!mofHuman && s.day % 90 === 0 && s.day > 0) {
      const gdpY = (C.last.gdpD || 1) * YEAR; const def = -(C.last.balD || 0) * YEAR / gdpY; const debtR = (C.gov.debt + C.gov.debtCB) / gdpY;
      const k = def > 0.04 || debtR > 0.6 ? 0.96 : def < 0.01 ? 1.04 : 1; Object.keys(C.fiscal.budget).forEach((x) => (C.fiscal.budget[x] = r0(C.fiscal.budget[x] * k)));
    }
    const lab = instOf(s, c, 'labour'); const labHuman = lab.staff.some((e) => !s.players[e.pid].isBot);
    if (s.day % MONTH === 0 && s.day > 0) wageIndex(s, c, labHuman);
    if (s.day % YEAR === 0) C.cpiLastYear = C.cpi;
    // ministry effects
    C.healthQ = 0.7 + 0.25 * budgetFactor(s, c, 'health') + 0.3 * instComp(s, c, 'health');
    const mofC = instComp(s, c, 'mof'); const worksC = instComp(s, c, 'works');
    const inf = (C.fiscal.budget.works || 0) / MONTH * C.cpi / 100; C.infraStock = C.infraStock * (1 - 0.15 / YEAR) + inf / (defaultBudget(Math.max(1, C.pop.length)).works / MONTH) * (0.15 / YEAR) * (0.4 + 0.3 * mofC + 0.3 * worksC) * (C.shocks.floods ? 0.5 : 1);
    C.infra = clamp(Math.pow(Math.max(0.2, C.infraStock), 0.25), 0.7, 1.5);
    C.agriQ = (0.85 + 0.15 * budgetFactor(s, c, 'agri') + 0.15 * instComp(s, c, 'agri')) * (1 + 0.25 * C.agri.subsidy);
    // immigration permits processed automatically if no human officer
    const im = instOf(s, c, 'immig'); const imHuman = im.staff.some((e) => !s.players[e.pid].isBot);
    if (!imHuman) C.pop.forEach((id) => { const q = s.players[id]; if (q.permit && q.permit.status === 'pending' && s.day - q.permit.day > 7) { q.permit.status = 'granted'; note(s, id, 'Your work permit was granted.', null, 'info'); } if (q.citApp && s.day - q.citApp > 30) { q.citizen = c; q.citApp = null; note(s, id, 'You are now a citizen of {c}.', { c: C.name }, 'info'); } });
  }
  function publicWage(s, c, lv, role) { const C = s.countries[c]; return r0(PUBLIC_PAY[clamp(lv, 0, 4)] * (role === 0 ? 2.2 : role === 1 ? 1.5 : 1) * C.fiscal.payMult * wIdx(C) * C.cpi / 100); }
  // salaries follow the economy: how many people take part, growth, unemployment (prices are in the CPI)
  const wIdx = (C) => (C.wageIdx == null ? 1 : C.wageIdx);
  const mktWage = (C, lv) => r0(MARKET_WAGE[clamp(lv, 0, 4)] * wIdx(C) * C.cpi / 100 / 1000) * 1000;
  function wageIndex(s, c, labHuman) {
    const C = s.countries[c]; const n = Math.round(C.pop.filter((id) => !s.players[id].isBot).length + 0.5 * C.pop.filter((id) => s.players[id].isBot).length);
    const sizeF = clamp(0.6 + 0.4 * Math.log(1 + n) / Math.log(41), 0.6, 1);
    const g = (score(s, c).growth || 0) / 100; const L = C.hist[C.hist.length - 1] || {}; const u = (L.unemp == null ? 10 : L.unemp) / 100;
    const gw = s.day >= 90 ? clamp(g, -0.15, 0.2) * 0.8 : 0; const target = clamp(sizeF * (1 + gw) * (1 - clamp(u - 0.08, -0.1, 0.3)), 0.55, 1.6);
    const old = wIdx(C); C.wageIdx = +(old + 0.2 * (target - old)).toFixed(3); C.wageWhy = { n, growth: +(g * 100).toFixed(1), unemp: +(u * 100).toFixed(1), target: +target.toFixed(2) };
    if (!labHuman) { const mw = r0(200000 * C.wageIdx * C.cpi / 100 / 1000) * 1000; if (Math.abs(mw - C.labour.minWage) >= 5000) { C.labour.minWage = Math.max(50000, mw); news(s, c, 'Minimum wage adjusted to {x} per month', { x: money(C.labour.minWage) }, 'policy'); } }
    if (Math.abs(C.wageIdx - old) >= 0.03) news(s, c, 'Salaries in {c} are {d}: the economy has {n} workers, growth {g}% and unemployment {u}%.', { c: C.name, d: C.wageIdx > old ? 'rising' : 'falling', n, g: C.wageWhy.growth, u: C.wageWhy.unemp }, 'info');
  }

  function migrationDaily(s, c) {
    (s._travel || []).forEach((p) => {
      if (!p.moving || p.moving.to !== c || s.day < p.moving.arrive) return;
      const from = p.country; const F = s.countries[from], T = s.countries[c];
      p.cash = p.cash * xr(s, from, c) * 0.98; F.pop = F.pop.filter((x) => x !== p.id); T.pop.push(p.id); p.country = c; p.lostH = Math.min(16, p.moving.hours || 0); p.moving = null; p.status = 'seeking'; p.arrived = s.day; p.prov = {};
      F.emig += 1; T.immigr += 1;
      if (!freeMovement(s, from, c) && p.citizen !== c) { const fee = T.immig.permit; pay(s, p, fee); govIn(s, c, fee, 'Immigration fees'); p.permit = { status: 'pending', day: s.day }; }
      note(s, p.id, 'Welcome to {c}. Your money was converted to {cur}.', { c: T.name, cur: T.currency }, 'info');
      news(s, c, '{n} has immigrated from {c}', { n: p.name, c: F.name }, 'info');
    });
  }

  // ---- production
  function production(s, c) {
    const C = s.countries[c]; const sh = C.shocks; const endow = ENDOW[C.endow] || {};
    const powerF = sh.rationing ? 0.75 : 1;
    orgsOf(s, c, (o) => o.kind === 'firm').forEach((o) => {
      const ind = IND[o.ind]; const m = o.market; const p0 = MARKETS[m].p0;
      let shockF = 1;
      if (['farm', 'livestock', 'fishing'].includes(o.ind)) shockF *= (sh.drought ? 0.6 : 1) * (sh.bumper ? 1.35 : 1) * (sh.locusts && o.ind === 'farm' ? 0.7 : 1) * (sh.cropdisease && o.ind === 'farm' ? 0.75 : 1) * (sh.cyclone && o.ind === 'fishing' ? 0.5 : 1) * (C.agriQ || 1);
      if (sh.fuelshortage && m !== 'energy') shockF *= m === 'transport' ? 0.8 : 0.9; if (sh.strike && m === 'transport') shockF *= 0.5; if (sh.fintech) shockF *= m === 'telecom' ? 1.2 : 1.03; if (sh.gasfind && m === 'energy') shockF *= 1.3; if (sh.cholera && m === 'hospitality') shockF *= 0.8;
      if (o.ind === 'mining' && sh.minerals) shockF *= 2;
      if (m !== 'energy') shockF *= powerF;
      shockF *= (endow[o.ind] || 1);
      let Y;
      if (o.system) {
        const sold = o.lastSold == null ? o.cap : o.lastSold; const want = m === 'minerals' ? o.cap : sold + (o.lastUnmet || 0);
        const target = clamp(want + (1.5 * want - o.inv) * 0.3, o.cap * 0.1, o.cap * 1.5);
        Y = target * (1 + 0.01 * o.staff.length) * clamp(C.infra, 0.85, 1.2) * shockF; o.cap = o.cap + (clamp(want, o.cap * 0.5, o.cap * 2) - o.cap) * 0.01;
        o.wageBillD = Y * o.price * 0.55; // background workers of state enterprises
      } else {
        const comp = orgComp(s, o); let L = (o.casual + ((s._cjOrg || {})[o.id] || 0)) * 0.8 * C.eduQ; let mkt = 0;
        const work = (q, r) => { const sickF = q.health < 30 ? 0.5 : 1; const tf = TRANSPORT[effTr(s, q)].prod * (q.hf == null ? 1 : q.hf); const R = FIRM_ROLES[r] || FIRM_ROLES.worker;
          if (R.kind === 'manual') L += C.eduQ * (1 + 0.15 * q.edu.level) * sickF * tf; else L += (1 + 1.5 * competence(q, ind.fit)) * sickF * tf * (r === 'specialist' ? 1 : 0.6);
          if (r === 'marketing') mkt += competence(q, { bus: 1, lang: 0.6 }); };
        o.staff.forEach((e) => { const q = s.players[e.pid]; if (!q || q.hospital || q.jail) return; rolesOf(e).forEach((r) => work(q, r)); });
        Object.keys(o.self || {}).forEach((r) => { const q = activeHolder(s, o, o.self[r]); if (q && o.owners.includes(q.id)) work(q, r); });
        o.mkt = 1 + Math.min(0.4, mkt * 0.25);
        const A = 22000 * ind.A * C.infra * C.mods.tech * (0.6 + 0.8 * clamp(comp, 0, 1)) * shockF * (o.foreign ? 1.3 : 1);
        Y = L > 0 ? A * Math.pow(Math.max(o.K, 0.1), 0.35) * Math.pow(L, 0.65) / p0 : 0;
        o.core = coreFilled(s, o); Y *= EFF[o.core];
        if (o.utilGap) { const n = Object.keys(o.utilGap).filter((m) => s.day - o.utilGap[m] <= 2).length; if (n) Y *= 1 - 0.07 * n; }
        if (o.fake) Y *= 1.25;
      }
      o.lastOut = Y; o.inv += Y; o.K *= 1 - 0.1 / YEAR;
    });
  }
  // casual workers are paid daily; staff monthly
  function payrollDaily(s, c, monthEnd) {
    const C = s.countries[c]; const F = C.fiscal; const casualW = C.labour.minWage / MONTH;
    orgsOf(s, c).forEach((o) => {
      if (o.kind === 'firm' && !o.system && o.casual > 0) {
        const bill = o.casual * casualW; if (o.cash >= bill) { o.cash -= bill; o.wagesM += bill; o.wageBillD = bill; C.npcWageD = (C.npcWageD || 0) + bill; }
        else { const keep = Math.max(0, Math.floor(o.cash / casualW)); if (keep < o.casual) { o.owners.forEach((x) => note(s, x, '{o} could not pay casual workers and laid off {n} of them.', { o: o.name, n: o.casual - keep }, 'biz')); o.casual = keep; } o.cash -= keep * casualW; }
      }
      if (!monthEnd) return;
      if (o.kind === 'inst') {
        o.staff.forEach((e) => { const q = s.players[e.pid]; if (!q) return; govOut(s, c, e.wage * 1.15, 'Public wages'); paySalary(s, q, e.wage, c, o.name); });
        return;
      }
      if (o.system) return;
      const humanOwned = o.owners.some((id) => s.players[id] && !s.players[id].isBot);
      if (o.staff.length) {
        const holdM = o.autoRun && o.mgrPow && o.mgrPow.mode === 'full' && o.mgrPow.profitTarget > 0;
        o.staff.forEach((e) => { const q = s.players[e.pid]; if (!q) return; if (holdM && e.role === 'manager') { e.held = (e.held || 0) + e.wage; return; } e.owed = (e.owed || 0) + e.wage; e.arrears = (e.arrears || 0) + 1; });
        if (humanOwned && !o.autoSalary && (!o.autoRun || !can(o, 'pay'))) {
          const tot = o.staff.reduce((t, e) => t + (e.owed || 0), 0);
          o.owners.forEach((id) => note(s, id, 'Salaries are due at {o}: {n} employee(s), {x} in total. Pay them in the Business tab under Staff. After 3 unpaid months the company is taken to court.', { o: o.name, n: o.staff.length, x: money(tot) }, 'biz'));
          o.staff.forEach((e) => { if (s.players[e.pid]) note(s, e.pid, 'Your salary from {o} is due: {x} for {m} month(s). Your employer must pay it.', { o: o.name, x: money(e.owed), m: e.arrears }, 'job'); });
        } else o.staff.slice().forEach((e) => payStaff(s, o, e, true));
      }
      o.arrearsMonths = o.staff.reduce((m, e) => Math.max(m, e.arrears || 0), 0);
      if (o.arrearsMonths >= 3 && !Object.values(s.cases).some((k) => k.accused === o.id && k.status === 'pending')) { fileCase(s, c, { accusedType: 'org', accused: o.id, accusedName: o.name, crime: 'Unpaid salaries for 3 months', kind: 'labour', sev: 1, evidence: 0.95, filedBy: 'Labour Commissioner' }); o.owners.forEach((id) => note(s, id, '{o} has been taken to court for 3 months of unpaid salaries. If the court rules against it, the company is dissolved: its assets pay the workers, the court takes its charges and you get what remains.', { o: o.name }, 'law')); }
    });
  }
  function paySalary(s, q, gross, c, from) {
    if (q.restM > 0) { gross = gross * Math.max(0, 1 - q.restM / MONTH); }
    if (pupil(q)) gross *= 0.5;
    if (q.hfN > 0) { gross *= clamp(q.hfS / q.hfN, 0, 1); } q.hfS = 0; q.hfN = 0;
    if (q.hungryM > 0) { gross *= 1 - 0.3 * Math.min(1, q.hungryM / MONTH); } q.hungryM = 0;
    const C = s.countries[c]; const tax = paye(gross) * C.fiscal.payeMult * (0.9 + 0.1 * traEff(s, c)); const nssf = gross * C.fiscal.nssf;
    let net = gross - tax - nssf; govIn(s, c, tax, 'PAYE (income tax)');
    if (q.heslb > 0 && !q.study) { const r = Math.min(q.heslb, gross * 0.15); q.heslb -= r; net -= r; govIn(s, c, r, 'Student loan repayments'); }
    const qb = s.orgs[q.bankId]; if (qb && qb.open && qb.country === q.country) { q.deposit += net; qb.cash += net; bankTx(s, q, net, 'Salary from {o}', { o: from || '' }, 'sal'); } else q.cash += net;
    earn(q, 'salary', net); if (q.job) q.job.earned = (q.job.earned || 0) + net; q.experience += MONTH;
  }
  function traEff(s, c) {
    const C = s.countries[c]; if (C._te && C._te.d === s.day) return C._te.v;
    const o = instOf(s, c, 'tra'); const comp = orgComp(s, o); const staff = o.staff.length ? clamp(o.staff.length / 5, 0.3, 1) : 0.8;
    const v = clamp(comp * (0.6 + 0.4 * staff) * (0.75 + 0.25 * C.tra.audit + 0.1 * C.tra.campaign) * (C.shocks.scandal ? 0.85 : 1), 0.05, 1); C._te = { d: s.day, v }; return v;
  }

  // ---- demand
  function householdDemand(s, c) {
    const C = s.countries[c]; const pr = C.prices; const late = after7(s); const cov = late ? covMap(s, c) : null; const minD = C.labour.minWage / MONTH;
    const gapN = late ? Object.keys(cov).filter((k) => !cov[k]).length : 0;
    C.pop.forEach((id) => {
      const p = s.players[id]; if (p.moving) return;
      p.informal = !!(p.cj && cjList(s)[p.cj] && cjList(s)[p.cj].worker === p.id && !p.rest); const ownM = {}; p.owns.forEach((oid) => { const o = s.orgs[oid]; if (o && o.open && o.kind === 'firm' && o.country === c) { ownM[o.market] = o; if (o.ind === 'restaurant' || o.ind === 'hotel') ownM.food = o; } }); // owners always get their own goods and services free
      p.hungry = late && !cov.food && !ownM.food; p.gapN = gapN;
      hoursDaily(s, p);
      const RK = p.rest ? 0.2 : 1; const h0 = p.health;
      // self-employed casual work: on days without a job, or in free hours next to a job
      const busy = p.rest || p.jail || p.hospital || (p.study && !p.study.part) || (pupil(p) && !p.halfPay && !p.isBot);
      const ownsHere = p.owns.some((o) => s.orgs[o] && s.orgs[o].open && s.orgs[o].country === c);
      if (!busy && !p.cj && (p.job ? p.gigPlus && p.gig : !ownsHere)) {
        const g = p.gig || 'vibarua'; const G = GIGS[g] || { pay: 0.55 };
        if (freeGigs(s) || p.isBot || gigSelfOk(p, g)) {
          const gm = G.pay * (0.85 + 0.3 * rng(s)) * gigShock(C, g);
          if (G.risky && rng(s) < 0.0015) { p.health = Math.max(5, p.health - 25); note(s, id, 'Accident at work: you were injured. See a doctor if your health is low.', null, 'health'); }
          if (G.health) p.health = Math.max(5, p.health + G.health);
          const x = minD * gm * (p.health < 30 ? 0.5 : 1) * TRANSPORT[effTr(s, p)].prod * (p.hf == null ? 1 : p.hf) * (pupil(p) ? 0.5 : 1); p.cash += x; earn(p, 'casual work', x); p.earnGigM = (p.earnGigM || 0) + x; p.informal = true; if (G.market) demandAdd(s, c, G.market, x * 0.05);
        }
      }
      if (p.jail) { govOut(s, c, 3000, 'Prisons'); demandAdd(s, c, 'food', 3000); p.health = Math.min(80, p.health + 0.1); return; }
      const fd = FOOD[p.food], trK = effTr(s, p), tr = TRANSPORT[trK], lf = LIFE[p.life];
      if (p.hospital) { p.afford = 1; return; } // patients are fed by the hospital
      if (p.study && p.study.heslb) { const al = p.study.stipend != null && p.study.stipend > 0 ? p.study.stipend / MONTH : (p.study.level <= 2 && !p.study.part && p.study.stipend == null ? 8500 * C.cpi / 100 * C.edu.loanCover : 0); if (al > 0) { p.cash += al; p.heslb += al; earn(p, 'student stipend (loan)', al, true); govOut(s, c, al, 'Student loans'); } }
      // daily travel: hired transport is paid per trip, own vehicles burn fuel
      const sc = p.edu.school || {}; const goes = !p.rest && !!(p.job || p.informal || p.study || sc.pri || sc.sec || ownsHere);
      let trCost = 0, fuel = 0, crew = 0;
      if (goes) { if (tr.hire) trCost = tr.u * pr.transport * (C.shocks.oil ? 1.2 : 1) * (C.shocks.fuelshortage ? 1.2 : 1); else if (tr.own) { fuel = tr.u * 1000 * pr.energy / MARKETS.energy.p0 * (C.shocks.oil ? 1.5 : 1); if (tr.own === 'jet') crew = 40000 * C.cpi / 100; } }
      const items = { food: fd.u * pr.food * (p.food === 'cheap' ? 0.8 : 1), transport: trCost, energy: lf.energy * pr.energy + fuel, water: lf.water * pr.water, retail: lf.retail * pr.retail, hospitality: ((lf.hospitality || 0) + (fd.hosp || 0)) * pr.hospitality, professional: crew };
      if (RK < 1) Object.keys(items).forEach((m) => { items[m] *= RK; });
      // shortages: nothing to buy where no citizen supplies the service
      if (late) Object.keys(items).forEach((m) => { if (m in cov && !cov[m] && !ownM[m]) items[m] = 0; });
      const govM = late && C._cov ? C._cov.gov || {} : {}; Object.keys(govM).forEach((m) => { if (items[m] > 0 && !ownM[m]) items[m] *= GOV_PREM; });
      // owners use their own company's goods and services free of charge (taken from its stock)
      Object.keys(items).forEach((m) => { const o = ownM[m]; if (!o || !(items[m] > 0)) return; const q = Math.min(Math.max(0, o.inv), items[m] / Math.max(0.01, o.price || pr[m] || 1)); o.inv -= q; o.ownUse = (o.ownUse || 0) + q; items[m] = 0; });
      const viaRest = late && C._cov && C._cov.viaRest;
      // a chosen provider sells at its own price
      const prov = {}; Object.keys(items).forEach((m) => { const f = p.prov && s.orgs[p.prov[m]]; if (items[m] > 0 && f && f.open && f.market === m && f.country === c && f.inv > 0.01 && !(late && f.system)) { prov[m] = f; items[m] *= f.price / Math.max(0.01, pr[m]); } });
      const sendTo = (m, amt) => {
        if (amt <= 0) return; if (govM[m] && !prov[m]) { const pm = amt * (GOV_PREM - 1) / GOV_PREM; govIn(s, c, pm, 'State service premium'); amt -= pm; } const f = prov[m]; if (f) { const q = Math.min(f.inv, amt / f.price); f.inv -= q; f.soldD = (f.soldD || 0) + q; f.revD = (f.revD || 0) + q * f.price; amt -= q * f.price; if (amt <= 0.5) return; }
        if (m === 'food' && viaRest) m = 'hospitality'; // no food sellers: meals are bought at restaurants
        if (late && cov[m]) { const D = C.demP || (C.demP = {}); D[m] = (D[m] || 0) + amt; } else demandAdd(s, c, m, amt);
      };
      if (pupil(p) && !p.isBot) { let tot = 0; Object.keys(items).forEach((m) => { tot += items[m]; }); const basic = (FOOD.standard ? FOOD.standard.u : fd.u) * pr.food + (LIFE.basic ? LIFE.basic.energy * pr.energy + LIFE.basic.water * pr.water + LIFE.basic.retail * pr.retail : 0) + trCost + fuel; const g = Math.min(tot, basic * 1.2); if (g > 0) { p.cash += g; earn(p, 'government school support', g, true); govOut(s, c, g, 'School pupils support'); } }
      // food first, then transport, utilities and the rest
      let foodK = 1, restK = 1;
      if (p.hungry) { foodK = 0; p.hungryM = (p.hungryM || 0) + 1; }
      else { const fpaid = pay(s, p, items.food); foodK = items.food > 0 ? fpaid / items.food : 1; if (fpaid > 0) { sendTo('food', fpaid); spend(p, 'food', fpaid); } }
      let rest = 0; Object.keys(items).forEach((m) => { if (m !== 'food') rest += items[m]; });
      const rpaid = pay(s, p, rest); restK = rest > 0 ? rpaid / rest : 1;
      Object.keys(items).forEach((m) => { if (m === 'food' || items[m] <= 0) return; const x = items[m] * restK; sendTo(m, x);
        if (m === 'energy' && fuel > 0) { const fu = Math.min(x, fuel * restK * (prov.energy ? prov.energy.price / Math.max(0.01, pr.energy) : 1)); spend(p, 'fuel', fu); if (x - fu > 0) spend(p, 'energy', x - fu); }
        else spend(p, m === 'retail' ? 'shopping' : m === 'hospitality' ? 'eating out' : m === 'professional' ? 'jet crew' : m, x); });
      const travelPaid = (trCost + fuel + crew) * restK; if (travelPaid > 0) { if (p.job) p.job.commute = (p.job.commute || 0) + travelPaid; else if (p.informal) p.gigCommuteM = (p.gigCommuteM || 0) + travelPaid; }
      p.afford = (foodK + restK) / 2;
      // health dynamics from food, water and home
      let tgt = foodK < 0.5 ? 0 : fd.h; if (trK === 'walk') tgt -= 3; if (p.home === 'family') tgt -= 3; if (p.life === 'basic') tgt -= 3;
      const speed = tgt === 0 ? 0.03 : tgt < p.health ? 0.006 : 0.02;
      if (!p.hospital) p.health = clamp(p.health + (tgt - p.health) * speed - (tgt === 0 ? 1.5 : 0), 0, 100);
      if (late && !cov.water) p.health = Math.max(0, p.health - 0.12);
      if (RK < 1 && p.health < h0) p.health = h0 - (h0 - p.health) * RK;
    });
  }
  function npcAndGovDemand(s, c) {
    const C = s.countries[c]; const F = C.fiscal; const n = Math.max(1, C.pop.length); const npc = n * s.cfg.npcPerPlayer;
    const avgLend = avg(orgsOf(s, c, (o) => o.kind === 'bank').map((b) => b.lendRate), 0.16);
    const realRate = C.bot.rate - C.piE; const creditMult = clamp(1 - 1.0 * (realRate - 0.02) - 0.5 * (avgLend - C.bot.rate - 0.08), 0.75, 1.25);
    const save = clamp(0.08 + 0.6 * (avg(orgsOf(s, c, (o) => o.kind === 'bank').map((b) => b.depRate), 0.04) - 0.03), 0.02, 0.3);
    const realG = clamp(Math.pow(C.realIdx || 1, 0.25), 0.6, 2);
    const hum = avg(C.pop.map((id) => s.players[id].edu.level), 0);
    C.prodIdx = Math.pow(clamp(C.infra, 0.5, 2), 0.7) * C.mods.tech * (1 + 0.3 * hum) * Math.pow(C.eduQ, 0.5) * (C.shocks.pandemic ? 0.95 : 1);
    let hh = npc * 12000 * C.M * C.prodIdx * (1 - save) * creditMult * (1 - 0.6 * (F.payeMult - 1) * 0.15) * (C.shocks.pandemic ? 0.92 : 1);
    C.flow.creditMult = creditMult; govIn(s, c, hh * 0.05 * (0.85 + 0.15 * traEff(s, c)) * C.fiscal.payeMult, 'PAYE (income tax)');
    Object.keys(NPC_W).forEach((m) => { if (m === 'housing') { C.npcRent = hh * NPC_W.housing; return; } demandAdd(s, c, m, hh * NPC_W[m]); });
    // background investment
    const inv = npc * 1500 * C.M * C.prodIdx * creditMult * creditMult; demandAdd(s, c, 'construction', inv * 0.55); demandAdd(s, c, 'goods', inv * 0.3); demandAdd(s, c, 'materials', inv * 0.15);
    // government purchases (monthly budgets spread daily, at today's prices)
    const B = F.budget; const px = C.cpi / 100; const d = (k) => (B[k] || 0) / MONTH * px;
    const g = { construction: d('works') * 0.8, materials: d('works') * 0.2, professional: d('goods') * 0.3 + d('agri') * 0.1, retail: d('goods') * 0.3, goods: d('goods') * 0.2 + d('health') * 0.3, transport: d('goods') * 0.2, health: d('health') * 0.7, education: d('edu') * 0.6, food: d('agri') * 0.3 + d('edu') * 0.1 };
    Object.keys(g).forEach((m) => { demandAdd(s, c, m, g[m]); });
    govOut(s, c, d('works'), 'Infrastructure'); govOut(s, c, d('goods'), 'Goods & services'); govOut(s, c, d('health'), 'Health'); govOut(s, c, d('edu'), 'Education'); govOut(s, c, d('agri'), 'Agriculture');
    govOut(s, c, d('police'), 'Police & security'); demandAdd(s, c, 'goods', d('police') * 0.4); demandAdd(s, c, 'transport', d('police') * 0.2); demandAdd(s, c, 'food', d('police') * 0.1);
    govOut(s, c, d('courts'), 'Courts'); demandAdd(s, c, 'professional', d('courts') * 0.3);
    // social transfers to the poorest players
    const social = d('social'); const poor = C.pop.map((id) => s.players[id]).filter((p) => !p.jail && (p.health < 45 || (!p.job && !p.owns.length && p.cash + p.deposit < 200000)));
    if (poor.length && social > 0) { poor.forEach((p) => { p.cash += social / poor.length; earn(p, 'government support', social / poor.length); }); govOut(s, c, social, 'Social cash transfers'); }
    else C.nextDem.food = (C.nextDem.food || 0) + 0;
    // student loans budget is drawn when fees are paid; utilities subsidy for agriculture
    if (C.agri.release > 0) { const u = Math.min(C.agri.release, (C.dem.food || 0) / C.prices.food * 0.2); C.agri.release -= u; C.dem.food -= u * C.prices.food; govIn(s, c, u * C.prices.food, 'Food reserve sales'); }
    if (C.agri.subsidy > 0) { const x = d('agri') * C.agri.subsidy; govOut(s, c, x, 'Fertiliser subsidy'); demandAdd(s, c, 'materials', x); }
  }
  const avg = (a, d) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : d);

  // ---- markets (domestic + regional imports + world)
  function sellMarket(s, c, m) {
    const C = s.countries[c]; let spendAmt = C.dem[m] || 0; const pAmt = (C.demP || {})[m] || 0; C.flow.demand[m] = spendAmt + pAmt; if (spendAmt + pAmt <= 0) { C.flow.unmet[m] = 0; return; }
    const M = MARKETS[m];
    if (!s.cfg.closed && m === 'energy') { // imported fuel
      const imp = spendAmt * 0.3 * (C.shocks.oil ? 1.5 : 1); spendAmt -= imp; govIn(s, c, imp * 0.1, 'Fuel levy'); C.flow.imp += imp * 0.9; C.flow.impW = (C.flow.impW || 0) + imp * 0.9 / C.fx;
    }
    // imports from the rest of the world (manufactured goods, materials)
    if (!s.cfg.closed && (m === 'goods' || m === 'materials')) {
      const pw = M.p0 * s.world.price * (C.fx / FX0) * (1 + C.fiscal.tariff) * 1.15 * (C.shocks.oil ? 1.15 : 1);
      const share = clamp(0.2 * Math.pow(C.prices[m] / pw, 2), 0.03, 0.6); const imp = spendAmt * share; spendAmt -= imp;
      const of = blocVictim(s, c, 'origin');
      if (of) { const extra = Math.min(spendAmt * 0.25, imp * 0.8); spendAmt -= extra; C.flow.imp += extra; C.flow.impW = (C.flow.impW || 0) + extra / C.fx; of.x.culprits.forEach((x) => { const X = s.countries[x]; X.flow.expW = (X.flow.expW || 0) + extra * 0.15 / C.fx / of.x.culprits.length; }); }
      const duty = imp * C.fiscal.tariff / (1 + C.fiscal.tariff); govIn(s, c, duty * (0.6 + 0.4 * traEff(s, c)) * (smugglingFactor(s, c)), 'Import duty');
      C.flow.imp += imp - duty; C.flow.impW = (C.flow.impW || 0) + (imp - duty) / C.fx;
    }
    // sellers: domestic firms + firms of trading partners
    let sellers = [];
    orgsOf(s, c, (o) => o.kind === 'firm' && o.market === m && o.inv > 0.01).forEach((o) => sellers.push({ o, k: 1, t: 0, home: true }));
    if (M.tradable && !s.cfg.closed) s.cids.forEach((x) => {
      if (x === c) return; const tf = tariff(s, c, x); if (tf == null) return; const k = xr(s, x, c);
      orgsOf(s, x, (o) => o.kind === 'firm' && o.market === m && o.inv > 0.01).forEach((o) => sellers.push({ o, k, t: tf, home: false, from: x }));
    });
    if (!sellers.length) { spendAmt += pAmt; C.flow.unmet[m] = spendAmt; const so = s.orgs['S' + c + m]; if (so) so.lastUnmet = (so.lastUnmet || 0) * 0.7 + spendAmt / Math.max(1, so.price) * 0.3; return; }
    const dump = blocVictim(s, c, 'dumping'); const corr = blocVictim(s, c, 'corridor');
    sellers.forEach((z) => { if (z.home) return; const bl = blocOf(s, c, z.from); z.dump = !!(dump && bl && dump.bl.id === bl.id && dump.x.culprits.includes(z.from)); z.corr = !!(corr && bl && corr.bl.id === bl.id); });
    const eff = (z) => z.o.price * z.k * (1 + z.t) * (z.home ? 1 : (z.corr ? 1.0 : 1.08)) * (z.dump ? 0.8 : 1);
    let pbar = 0, tot = 0; sellers.forEach((z) => { pbar += eff(z) * z.o.inv; tot += z.o.inv; }); pbar = tot ? pbar / tot : M.p0;
    let unmet = 0;
    // citizens' household spending goes only to citizen-owned sellers; what they cannot supply falls to everyone
    const alloc = (amt, list) => { const keep = spendAmt; spendAmt = amt; run(list); const left = spendAmt; spendAmt = keep; return left; };
    const run = (list) => { for (let round = 0; round < 3 && spendAmt > 1; round++) {
      const live = list.filter((z) => z.o.inv > 0.01); if (!live.length) break;
      let W = 0; live.forEach((z) => { const e = eff(z); z.w = Math.min(z.o.inv * e, spendAmt) * Math.pow(e / pbar, -6) * (z.home ? 1 : (z.corr ? 0.8 : 0.6)) * (z.o.mkt || 1) * adK(s, z.o, c) * (z.o.fake ? 0.85 : 1); W += z.w; });
      let left = 0;
      live.forEach((z) => {
        const sp = spendAmt * z.w / W; const e = eff(z); const q = Math.min(z.o.inv, sp / e); const paid = q * e;
        z.o.inv -= q; z.o.soldD = (z.o.soldD || 0) + q; left += sp - paid;
        const revLocal = q * z.o.price; z.o.revD = (z.o.revD || 0) + revLocal;
        if (!z.home) { const duty = paid - paid / (1 + z.t) ; govIn(s, c, duty * (0.6 + 0.4 * traEff(s, c)), 'Import duty'); C.flow.imp += paid - duty; const X = s.countries[z.from]; X.flow.exp += revLocal; z.o.expD = (z.o.expD || 0) + revLocal; if (z.dump) govOut(s, z.from, revLocal * 0.25, 'Export subsidies'); }
      });
      spendAmt = left;
    } };
    if (pAmt > 0) spendAmt += alloc(pAmt, sellers.filter((z) => !z.o.system));
    run(sellers);
    unmet += spendAmt; C.flow.unmet[m] = unmet;
    const soe = s.orgs['S' + c + m]; if (soe) soe.lastUnmet = (soe.lastUnmet || 0) * 0.7 + (unmet / Math.max(1, soe.price)) * 0.3;
  }
  const smugglingFactor = (s, c) => { const n = orgsOf(s, c, (o) => o.smuggle > s.day).length; return clamp(1 - n * 0.04, 0.6, 1) * (blocVictim(s, c, 'smuggling') ? 0.65 : 1); };
  function sellMinerals(s, c) {
    const C = s.countries[c];
    orgsOf(s, c, (o) => o.market === 'minerals').forEach((o) => {
      const q = o.inv; if (q <= 0) return; const priceLocal = (s.cfg.closed ? 0.6 : 1) * MARKETS.minerals.p0 * s.world.price * (C.fx / FX0) * (C.worldDemand || 1);
      o.inv = 0; const rev = q * priceLocal; o.soldD = q; o.revD = (o.revD || 0) + rev; o.price = priceLocal; C.flow.exp += rev; C.flow.expW = (C.flow.expW || 0) + rev / C.fx;
      govIn(s, c, rev * 0.06, 'Mining royalties'); o.cash -= rev * 0.06;
    });
  }
  function tourism(s, c) {
    if (s.cfg.closed) return; const C = s.countries[c]; const e = C.endow === 'tourism' ? 1.8 : 1;
    const w = Math.max(1, C.pop.length) * 0.6 * e * (C.shocks.tourism ? 2 : 1) * (C.shocks.afcon ? 2 : 1) * (C.shocks.cyclone ? 0.5 : 1) * (C.shocks.cholera ? 0.6 : 1) * (C.shocks.pandemic ? 0.3 : 1) * (C.worldDemand || 1); // world units per day
    const spendLocal = w * C.fx; C.flow.exp += 0; C.dem.hospitality = 0; // hospitality already sold; tourists buy separately
    const firms = orgsOf(s, c, (o) => o.market === 'hospitality' && o.inv > 0.01); if (!firms.length) return;
    let W = 0; firms.forEach((o) => { o._w = o.inv * Math.pow(o.price / C.prices.hospitality, -3) * (o.mkt || 1) * (o.ad && o.ad.until >= s.day ? 1 + Math.max(o.ad.local || 0, o.ad.abroad || 0) : 1); W += o._w; });
    firms.forEach((o) => { const sp = spendLocal * o._w / W; const q = Math.min(o.inv, sp / o.price); o.inv -= q; o.soldD = (o.soldD || 0) + q; o.revD = (o.revD || 0) + q * o.price; C.flow.exp += q * o.price; C.flow.expW = (C.flow.expW || 0) + q * o.price / C.fx; });
  }

  function pricing(s, c) {
    const C = s.countries[c];
    orgsOf(s, c, (o) => o.kind === 'firm').forEach((f) => {
      const sold = f.soldD || 0; const avail = sold + f.inv; f.lastSold = f.lastSold == null ? sold : f.lastSold * 0.8 + sold * 0.2;
      f.inv *= f.market === 'food' ? 0.98 : 0.997;
      if (!f.system) { const over = (f.legal === 'limited' ? 6000 : 2000) * C.cpi / 100 + (f.revD || 0) * 0.01; const dep = (f.K || 0) * 1e6 * (C.prices.construction / MARKETS.construction.p0) * 0.1 / YEAR; const staff = f.staff.reduce((t, e) => t + (e.wage || 0), 0) / MONTH; f.unitCost = f.lastOut > 0 ? (((f.wageBillD || 0) + (f.revD || 0) * inputShare(f)) + over + dep + staff) / f.lastOut : 0; }
      if (f.market === 'minerals') return;
      if (f.system && (f.market === 'energy' || f.market === 'water')) { const tf = f.market === 'energy' ? C.works.powerTariff : C.works.waterTariff; f.price = MARKETS[f.market].p0 * tf * C.M * (C.shocks.oil && f.market === 'energy' ? 1.25 : 1); return; }
      if (!f.autoPrice) return;
      if (f.system) {
        const unm = (C.flow.unmet[f.market] || 0) / Math.max(1, C.flow.demand[f.market] || 1);
        const anchor = MARKETS[f.market].p0 * C.M * (C.shocks.oil && f.market === 'transport' ? 1.3 : 1) * (C.shocks.drought && f.market === 'food' ? 1.25 : 1) * (C.shocks.locusts && f.market === 'food' ? 1.15 : 1) * (C.shocks.cropdisease && f.market === 'food' ? 1.12 : 1) * (C.shocks.fuelshortage && f.market === 'transport' ? 1.2 : 1) * (1 + 0.6 * clamp(unm, 0, 0.5));
        f.price = clamp(f.price * (1 + clamp(Math.log(anchor / f.price) * 0.03, -0.004, 0.006)), MARKETS[f.market].p0 * 0.05, MARKETS[f.market].p0 * 1000);
        if (f.market === 'transport' && C.works.fareCap) f.price = Math.min(f.price, C.works.fareCap);
        return;
      }
      const st = avail > 0 ? sold / avail : 0; const unmetR = (C.flow.unmet[f.market] || 0) / Math.max(1, C.flow.demand[f.market] || 1);
      let ch = C.piE / YEAR + 0.01 * unmetR; const hi = f.system ? 0.6 : 0.9, lo = f.system ? 0.4 : 0.45;
      if (st > hi) ch += 0.003; else if (st < lo) ch -= 0.004 * (lo - st) / lo;
      const unitCost = f.lastOut > 0 ? ((f.wageBillD || 0) + (f.revD || 0) * inputShare(f)) / f.lastOut : 0;
      let p = f.price * (1 + (f.system ? clamp(ch, -0.004, 0.006) : clamp(ch, -0.012, 0.015)));
      if (!f.system && unitCost > 0) p = Math.max(p, Math.min(unitCost * 1.02, f.price * 1.01));
      if (f.market === 'transport' && C.works.fareCap) p = Math.min(p, C.works.fareCap);
      if (C.shocks.oil && (f.market === 'transport')) p *= 1 + 0.002;
      f.price = clamp(p, MARKETS[f.market].p0 * 0.05, MARKETS[f.market].p0 * 1000);
    });
    // market average prices
    MK.forEach((m) => { const fs = orgsOf(s, c, (o) => o.kind === 'firm' && o.market === m); let r = 0, q = 0; fs.forEach((f) => { r += (f.revD || 0); q += (f.soldD || 0); }); if (q > 0 && m !== 'minerals') C.prices[m] = C.prices[m] * 0.7 + (r / q) * 0.3; });
  }
  function inputShare(f) { if (f.system) return 0; const ins = (IND[f.ind] || {}).inputs || {}; let t = 0; Object.values(ins).forEach((x) => (t += x)); return t * (f.fake ? 0.75 : 1); }

  function firmAccounts(s, c, monthEnd) {
    const C = s.countries[c]; const F = C.fiscal; const eff = traEff(s, c);
    orgsOf(s, c, (o) => o.kind === 'firm').forEach((f) => {
      const rev = f.revD || 0; f.cash += rev; f.revM += rev; C.flow.gdp += rev;
      if (f.system) {
        const vat = rev * C.fiscal.vat / (1 + C.fiscal.vat) * (0.55 + 0.45 * eff); govIn(s, c, vat, 'VAT');
        const cost = rev * 0.74; f.cash -= cost + vat; C.npcWageD = (C.npcWageD || 0) + cost * 0.6;
        if (f.cash > f.cap * f.price * 120) { const x = f.cash - f.cap * f.price * 90; f.cash -= x; govIn(s, c, x, 'State enterprise dividends'); }
        if (f.cash < 0) { govOut(s, c, -f.cash + f.cap * f.price * 30, 'State enterprise support'); f.cash = f.cap * f.price * 30; }
        f.revD = 0; f.soldD = 0; f.expD = 0; return;
      }
      // pay for inputs (becomes demand in other markets tomorrow)
      const ins = (IND[f.ind] || {}).inputs || {}; let inp = 0;
      Object.keys(ins).forEach((m) => { const x = rev * ins[m] * (f.fake ? 0.75 : 1); inp += b2bBuy(s, c, f, m, x); });
      // overheads: office rent, utilities (electricity, water, internet), statutory audit for limited companies
      const over0 = (f.legal === 'limited' ? 6000 : 2000) * C.cpi / 100 + rev * 0.01;
      const uE = b2bBuy(s, c, f, 'energy', over0 * 0.3), uW = b2bBuy(s, c, f, 'water', over0 * 0.1), uT = b2bBuy(s, c, f, 'telecom', over0 * 0.2);
      C.nextDem.professional = (C.nextDem.professional || 0) + over0 * 0.2; govIn(s, c, over0 * 0.2, 'Office rent (NHC)');
      const over = uE + uW + uT + over0 * 0.4; f.utilM = f.utilM || { energy: 0, water: 0, telecom: 0 }; f.utilM.energy += uE; f.utilM.water += uW; f.utilM.telecom += uT;
      if (f.smuggle > s.day) inp *= 0.92;
      f.cash -= inp + over; f.inputsM += inp + over; f.overM = (f.overM || 0) + over;
      f.revD = 0; f.soldD = 0; f.expD = 0;
      if (!monthEnd) return;
      // monthly accounts and taxes
      const pk = C.prices.construction / MARKETS.construction.p0;
      const vatOut = f.legal === 'limited' ? f.revM * F.vat / (1 + F.vat) : 0; const vatIn = f.legal === 'limited' ? f.inputsM * F.vat / (1 + F.vat) * 0.7 : 0;
      const interest = f.interestM || 0;
      const profit = f.revM - vatOut + vatIn - f.inputsM - f.wagesM - f.K * 1e6 * pk * 0.1 / 12 - interest;
      f.lastProfitM = profit; f.lastRevM = f.revM; if (f.mgrPow && f.mgrPow.mode === 'full') mgrVerdict(s, f, profit);
      { const corpT = f.legal === 'limited' && profit > 0 ? profit * F.corp : 0; const presT = f.legal !== 'limited' ? f.revM * F.presumptive : 0; const dep = f.K * 1e6 * pk * 0.1 / 12;
        const st = { month: Math.round(s.day / MONTH), rev: r0(f.revM), vatOut: r0(vatOut), vatIn: r0(vatIn), inputs: r0(f.inputsM), over: r0(f.overM || 0), wages: r0(f.wagesM), dep: r0(dep), interest: r0(interest), profit: r0(profit), tax: r0(corpT + presT), net: r0(profit - corpT - presT), declared: f.declared, repRev: r0(f.legal === 'limited' ? f.revM : f.revM * f.declared), repProfit: r0(f.legal === 'limited' ? profit * (profit > 0 ? f.declared : 1) : profit - f.revM * (1 - f.declared)), repTax: r0((corpT + presT) * f.declared) };
        f.fs = st; f.cumRev = (f.cumRev || 0) + st.rev; f.cumNet = (f.cumNet || 0) + st.net; f.months = (f.months || 0) + 1; (f.fsHist || (f.fsHist = [])).push(st); if (f.fsHist.length > 60) f.fsHist.shift(); } f.revHist.push(r0(f.revM)); if (f.revHist.length > 24) f.revHist.shift();
      let tax = 0; const lines = [];
      if (f.legal === 'limited') { const v = Math.max(0, vatOut - vatIn); lines.push({ line: 'VAT', amount: v }); if (profit > 0) { const t = profit * F.corp; const decl = t * f.declared; f.evaded = (f.evaded || 0) + (t - decl); lines.push({ line: 'Corporate tax', amount: decl }); } }
      else { const t = f.revM * F.presumptive; const decl = t * f.declared; f.evaded = (f.evaded || 0) + (t - decl); lines.push({ line: 'Presumptive business tax', amount: decl }); }
      lines.forEach((l) => { if (l.amount > 1) f.dues.push({ line: l.line, amount: l.amount, due: s.day + 20, month: s.day / MONTH, overdue: false }); });
      const costsM = f.inputsM + f.wagesM; f.lossM = profit < 0 ? (f.lossM || 0) + 1 : 0;
      if (profit < 0 && (f.price < (f.unitCost || 0) || f.cash < 0)) startDistress(s, f, costsM);
      f.revM = 0; f.inputsM = 0; f.wagesM = 0; f.interestM = 0; f.overM = 0; f.utilLastM = f.utilM || null; f.utilM = { energy: 0, water: 0, telecom: 0 }; f.dealRevM = 0;
      // automatic payment for compliant firms (an accountant makes it reliable)
      const hasAcc = f.staff.some((e) => e.role === 'accountant');
      if (f.taxAuto && (hasAcc || rng(s) < 0.9)) { const due = f.dues.reduce((a, d) => a + d.amount, 0); if (f.cash >= due) applyPayment(s, f, due); else if (f.cash > 0) applyPayment(s, f, f.cash * 0.8); }
      // random audits
      if (f.evaded > 1 && rng(s) < C.tra.audit * eff * 0.25) {
        const fine = f.evaded * 2; const x = Math.min(Math.max(0, f.cash), fine); f.cash -= x; govIn(s, c, x, 'Fines'); f.evaded = 0;
        const ow = s.players[f.owners[0]]; const cr = ow && ow.crimes.find((y) => !y.detected && y.orgId === f.id);
        if (cr) { cr.detected = true; fileCase(s, c, { accusedType: 'player', accused: ow.id, accusedName: ow.name, crime: cr.crime, sev: cr.sev, evidence: 0.85, gain: cr.gain, filedBy: 'Revenue Authority', crimeId: cr.id, orgId: f.id }); }
        f.owners.forEach((x2) => note(s, x2, 'Tax audit found under-declared profits at {o}. Penalty {x}.', { o: f.name, x: money(x) }, 'tax'));
      }
    });
    // overdue taxes: penalties, interest and automatic enforcement
    orgsOf(s, c, (o) => !o.system && o.dues && o.dues.length).forEach((f) => {
      f.dues.forEach((d) => { if (!d.overdue && s.day > d.due) { d.overdue = true; d.overdueDay = s.day; f.penalties += d.amount * 0.1; f.owners.forEach((x) => note(s, x, 'Late payment: {l} for {o} is overdue. 10% penalty added; interest accrues daily.', { l: d.line, o: f.name }, 'tax')); } });
      const od = f.dues.filter((d) => d.overdue); if (!od.length) return;
      f.penalties += od.reduce((a, d) => a + d.amount, 0) * 0.015 / MONTH;
      const traHuman = instOf(s, c, 'tra').staff.some((e) => !s.players[e.pid].isBot);
      if (!traHuman) { const age = s.day - Math.min(...od.map((d) => d.overdueDay)); if (age > 30 && f.enforce < 1) enforceStep(s, f, 'notice'); else if (age > 60 && f.enforce < 2) enforceStep(s, f, 'garnish'); else if (age > 90 && f.enforce < 3) enforceStep(s, f, 'case', 'Revenue Authority'); }
    });
    // telecom and translator firms receive daily network revenue through markets; auto-close firms deep in losses with nothing left
    orgsOf(s, c, (o) => o.kind === 'firm' && !o.system && o.cash < -1e5).forEach((f) => { if (f.cash < -((IND[f.ind] || {}).minCap || 5e6) * 3) liquidate(s, f, 'Insolvent'); else startDistress(s, f, Math.max(-f.cash, (f.lastRevM || 0) * 0.5)); });
  }

  // ---- banks and loans
  function finance(s, c, monthEnd) {
    const C = s.countries[c];
    C.pop.forEach((id) => {
      const p = s.players[id]; if (!p.bankId) return; const b = s.orgs[p.bankId]; if (!b || !b.open) return;
      if (p.deposit > 0) p.intAcc = (p.intAcc || 0) + p.deposit * b.depRate / YEAR;
      if (!monthEnd) return;
      const i = p.intAcc || 0; p.intAcc = 0;
      if (i >= 1) { p.deposit += i; b.cash -= i; b.intExp = (b.intExp || 0) + i; bankTx(s, p, i, 'Interest received ({r}% a year)', { r: +(b.depRate * 100).toFixed(2) }, 'int'); const wht = r0(i * 0.1); p.deposit -= wht; govIn(s, c, wht, 'Withholding tax'); bankTx(s, p, -wht, 'Withholding tax on interest (10%)', null, 'tax'); earn(p, 'interest', i - wht); }
      if (p.deposit > 0) { const fee = Math.min(p.deposit, bankFee(s, p, 1500)); p.deposit -= fee; b.cash += fee; b.feeInc = (b.feeInc || 0) + fee; bankTx(s, p, -fee, 'Monthly account fee', null, 'charge'); spend(p, 'bank charges', fee); }
    });
    Object.values(s.loans).forEach((l) => {
      if (l.country !== c || l.status !== 'active') return; const b = s.orgs[l.bankId]; const r = l.rate / YEAR;
      const interest = l.balance * r; l.balance += interest; l.accrued = (l.accrued || 0) + interest;
      if (s.day < l.nextDue) return; l.nextDue = s.day + MONTH;
      const n = Math.max(1, l.months - Math.floor((s.day - l.start) / MONTH) + l.grace); const rm = l.rate / 12;
      const pmt = rm > 0 ? l.balance * rm / (1 - Math.pow(1 + rm, -n)) : l.balance / n;
      let paid; if (l.btype === 'org') { const o = s.orgs[l.bid]; paid = Math.min(Math.max(0, o.cash), pmt); o.cash -= paid; o.interestM = (o.interestM || 0) + Math.min(paid, l.accrued); } else { const p = s.players[l.bid]; paid = p ? pay(s, p, pmt) : 0; if (p) spend(p, 'loan repayments', paid); }
      b.cash += paid; b.intInc = (b.intInc || 0) + Math.min(paid, l.accrued); l.accrued = 0; l.balance -= paid;
      if (paid < pmt * 0.99) { l.missed += 1; note(s, l.by, 'You missed a loan payment to {b} ({n} missed).', { b: b.name, n: l.missed }, 'bank'); } else l.missed = Math.max(0, l.missed - 0.5);
      if (l.missed >= 3) {
        l.status = 'default'; b.writeOff = (b.writeOff || 0) + l.balance;
        if (l.btype === 'player') { const p = s.players[l.bid]; if (p) { p.credit = Math.max(0.1, p.credit * 0.4); const take = Math.min(p.deposit, l.balance); p.deposit -= take; if (p.bankId === b.id) b.cash += take; else { const ob = s.orgs[p.bankId]; if (ob) ob.cash -= take; b.cash += take; } if (take > 0) bankTx(s, p, -take, 'Taken by {b} for a loan in default', { b: b.name }, 'seize'); } note(s, l.by, 'Your loan from {b} is in default. Your credit rating has fallen.', { b: b.name }, 'bank'); }
        else { const o = s.orgs[l.bid]; if (o && o.open) fileCase(s, c, { accusedType: 'org', accused: o.id, accusedName: o.name, crime: 'Insolvency petition by ' + b.name, kind: 'insolvency', sev: 1, evidence: 0.95, filedBy: b.name }); }
        news(s, c, '{b} writes off a bad loan of {x}', { b: b.name, x: money(l.balance) }, 'bank');
      }
      if (l.balance <= 1) { l.status = 'repaid'; l.balance = 0; }
    });
    orgsOf(s, c, (o) => o.kind === 'bank').forEach((b) => {
      const dep = bankDeposits(s, b.id); const req = C.bot.rr * dep;
      if (b.cash < req) { const need = req - b.cash; b.cbDebt += need; b.cash += need; }
      if (b.cbDebt > 0) { const i = b.cbDebt * (C.bot.rate + 0.02) / YEAR; b.cash -= i; govIn(s, c, i * 0.8, 'Central bank profits'); if (b.cash > req * 1.5) { const rp = Math.min(b.cbDebt, b.cash - req * 1.2); b.cbDebt -= rp; b.cash -= rp; } }
      const comp = b.system ? 0.6 : orgComp(s, b); b.cash -= (dep * 0.02 / YEAR + 3000) * (1.3 - 0.5 * clamp(comp, 0, 1)) * C.cpi / 100;
      if (b.system) { b.lendRate = clamp(C.bot.rate + 0.10, 0.03, 0.6); b.depRate = clamp(C.bot.rate - 0.025, 0.005, 0.5); if (b.cash < 0) { govOut(s, c, -b.cash + 1e6, 'State bank recapitalisation'); b.cash = 1e6; } return; }
      let lo = 0; for (const l of Object.values(s.loans)) if (l.bankId === b.id && l.status === 'active') lo += l.balance;
      b.equity = b.cash + lo - dep - b.cbDebt;
      if (b.equity < -dep * 0.1 && dep > 0) liquidate(s, b, 'Bank insolvent');
    });
    const fund = s.orgs['F' + c]; if (fund && monthEnd && fund.cash > 0) { govIn(s, c, fund.cash, 'Business loan repayments'); fund.cash = 0; }
    // pending loans at bot-owned banks
    if (s.day % 3 === 0) Object.values(s.loans).forEach((l) => { if (l.country !== c || l.status !== 'pending') return; const b = s.orgs[l.bankId]; if (!b || !b.open) { l.status = 'rejected'; return; } const human = b.owners.some((o) => s.players[o] && !s.players[o].isBot); if (!human || s.day - l.day > 60) autoLoan(s, l); });
  }
  const biPremium = (o, i) => Math.max(15000, (o.lastRevM || 0) * i.bizRate * 6);
  function insurance(s, c, monthEnd) {
    if (!monthEnd) return;
    Object.values(s.policies).forEach((po) => {
      if (!po.active) return; const i = s.orgs[po.insurerId]; if (!i || i.country !== c) return; if (!i.open) { po.active = false; return; }
      if (po.kind === 'health') { const prem = po.premium || i.healthPremium; const p = s.players[po.holder]; const paid = p ? pay(s, p, prem) : 0; if (p) spend(p, 'insurance', paid); i.cash += paid; i.premiums = (i.premiums || 0) + paid; if (paid < prem) { po.active = false; if (p) { p.healthPolicy = null; note(s, p.id, 'Your health cover lapsed (premium unpaid).', null, 'health'); } } }
      else { const o = s.orgs[po.holder]; if (!o || !o.open) { po.active = false; return; } const prem = po.kind === 'bi' ? biPremium(o, i) : (o.K * 1e6 + o.inv * o.price) * i.bizRate; const x = Math.min(Math.max(0, o.cash), prem); o.cash -= x; i.cash += x; i.premiums = (i.premiums || 0) + x; if (x < prem * 0.99) { po.active = false; if (po.kind === 'bi') o.biPolicy = null; else o.bizPolicy = null; o.owners.forEach((q) => note(s, q, 'Insurance for {o} lapsed: the premium was not paid.', { o: o.name }, 'biz')); } }
    });
    orgsOf(s, c, (o) => o.kind === 'insurer').forEach((i) => { if (i.system && i.cash < 0) { govOut(s, c, -i.cash + 5e5, 'State insurer support'); i.cash = 5e5; } else if (!i.system && i.cash < 0) liquidate(s, i, 'Insurer insolvent'); });
  }
  // ---- housing and rent
  function housing(s, c, monthEnd) {
    const C = s.countries[c];
    Object.values(s.houses).forEach((h) => { if (h.country === c && !h.ready && s.day >= h.readyDay) { h.ready = true; ownerNote(s, h, 'Your {t} is complete. Set the rent and find a tenant.', { t: HOUSE[h.type].name }); } });
    // background households rent vacant houses that are fairly priced
    const rentPool = C.npcRent || 0; govIn(s, c, rentPool * 0.4, 'Housing corporation rents'); demandAdd(s, c, 'construction', rentPool * 0.2); demandAdd(s, c, 'retail', rentPool * 0.4);
    if (!monthEnd) return;
    Object.values(s.houses).forEach((h) => {
      if (h.country !== c || !h.ready) return;
      if (!h.tenant && h.rent <= marketRent(s, h) * 1.15 && rng(s) < 0.35) h.tenant = 'npc';
      if (h.tenant === 'npc' && h.rent > marketRent(s, h) * 1.3) h.tenant = null;
      if (!h.tenant) return;
      let paid = 0;
      if (h.tenant === 'npc') paid = h.rent;
      else { const p = s.players[h.tenant]; if (!p || p.country !== c || p.jail) { h.tenant = null; return; } if (h.ownerType === 'player' && h.owner === p.id) return; paid = pay(s, p, h.rent); spend(p, 'rent', paid); if (paid < h.rent - 1) { note(s, p.id, 'You could not pay rent and were evicted. You now live with relatives.', null, 'home'); leaveHome(s, p); } }
      const tax = paid * C.fiscal.rentalTax; govIn(s, c, tax, 'Rental income tax');
      if (h.ownerType === 'org') { const o = s.orgs[h.owner]; if (o) { o.cash += paid - tax; o.revM += paid - tax; } } else { const q = s.players[h.owner]; if (q) { q.cash += (paid - tax) * xr(s, c, q.country); earn(q, 'rent received', (paid - tax) * xr(s, c, q.country)); } }
    });
    // state housing rent
    C.pop.forEach((id) => { const p = s.players[id]; if (!p.home || !p.home.startsWith('state:')) return; const t = p.home.split(':')[1]; const r = HOUSE[t].rent * C.cpi / 100 * 1.1 * (p.restM ? Math.max(0.2, 1 - 0.8 * p.restM / MONTH) : 1); const paid = pay(s, p, r); spend(p, 'rent', paid); govIn(s, c, paid, 'Housing corporation rents'); if (paid < r - 1) { leaveHome(s, p); note(s, id, 'You could not pay rent and were evicted. You now live with relatives.', null, 'home'); } });
  }
  // ---- health, hospital, death, jail, wellbeing
  function healthDaily(s, c) {
    const C = s.countries[c];
    C.pop.forEach((id) => {
      const p = s.players[id];
      if (p.jail > 0) { p.jail -= 1; if (p.jail === 0) { p.status = p.job ? 'employed' : p.study ? 'student' : p.owns.length ? 'owner' : 'seeking'; note(s, id, 'You have been released from prison.', null, 'law'); } }
      if (!p.hospital && p.health < 15 && !p.jail) { p.hospital = true; if (p.job && !p.isBot) { /* keeps job while in hospital */ } note(s, id, 'You collapsed and were admitted to hospital. Daily fees apply.', null, 'health'); }
      if (p.hospital) {
        p.hospD = (p.hospD || 0) + 1; if (p.hospD > MONTH && p.job) release(s, p.id, 'You were dismissed after more than a month in hospital.');
        const ownClinic = p.owns.some((oid) => { const o = s.orgs[oid]; return o && o.open && o.kind === 'firm' && o.market === 'health' && o.country === c; });
        const fee = ownClinic ? 0 : C.health.fee * C.cpi / 100 * (govSvc(s, c, 'health') ? GOV_PREM : 1); const po = !ownClinic && p.healthPolicy && s.policies[p.healthPolicy];
        let cover = 0; if (po && po.active) { const ins = s.orgs[po.insurerId]; cover = fee * 0.8; ins.cash -= cover * claimLoad(s, ins); ins.claims = (ins.claims || 0) + cover; }
        const paid = pay(s, p, fee - cover); spend(p, 'hospital', paid); demandAdd(s, c, 'health', paid + cover);
        p.health += (paid >= fee - cover - 1 ? 1.5 : 0.5) * C.healthQ * (p.food === 'skip' ? 0 : p.food === 'cheap' ? 0.6 : p.food === 'good' ? 1.3 : 1) * (lacks(s, c, 'health') ? 0.6 : 1);
        if (p.health >= 40) { p.hospital = false; p.hospD = 0; note(s, id, 'You have recovered and left hospital.', null, 'health'); }
      }
      if (p.health <= 0) die(s, p);
      // wellbeing
      const a = p.afford == null ? 1 : p.afford; const fd = FOOD[p.food], tr = TRANSPORT[effTr(s, p)], lf = LIFE[p.life];
      const homeW = p.home === 'family' ? -8 - (p.fam && p.fam.since != null ? Math.min(10, Math.floor((s.day - p.fam.since) / MONTH) * 1.5) : 0) : s.houses[p.home] ? HOUSE[s.houses[p.home].type].w : p.home && p.home.startsWith('state:') ? HOUSE[p.home.split(':')[1]].w : 0;
      const sl = p.sleep || SLEEP0; let target = 45 + 25 * Math.min(a, 1) + fd.w * 0.5 + tr.w + lf.w + homeW - 3 * (p.gapN || 0) + (p.helpD === s.day ? 4 : 0) - (sl < SLEEP0 ? 2 * (SLEEP0 - sl) : sl > 10 ? 2 : 0) + (p.job || p.study || p.owns.length ? 10 : -6) + (p.health - 70) * 0.3 - (p.jail ? 25 : 0) - (p.hospital ? 15 : 0);
      p.wellbeing = clamp(p.wellbeing + 0.05 * (clamp(target, 0, 100) - p.wellbeing), 0, 100);
      if (p.bundle && p.bundle.until <= s.day && p.autoBundle && p.providerId) { const r = ACTIONS.buyBundle(s, p, { providerId: p.providerId, scope: p.bundle.scope, period: p.bundle.period, auto: true }, C); if (!r.ok) p.autoBundle = false; }
    });
  }
  function die(s, p) {
    const C = s.countries[p.country]; C.deaths += 1; p.deaths += 1;
    news(s, p.country, '{n} has died. Causes: poor nutrition and untreated illness.', { n: p.name }, 'shock');
    if (s.cfg.deathMode === 'revive') { p.health = 40; p.hospital = false; note(s, p.id, 'You nearly died but were revived. Look after your health.', null, 'health'); return; }
    // estate passes to an heir (the player continues as the heir)
    if (p.job) release(s, p.id, null); p.study = null; p.applied = null; p.quiz = null;
    const estate = (p.cash + p.deposit); const fees = estate * 0.1; govIn(s, p.country, fees, 'Estate duties & legal fees');
    if (p.deposit) { const b = s.orgs[p.bankId]; if (b) b.cash -= p.deposit; p.deposit = 0; p.bankId = null; }
    p.cash = estate - fees; p.health = 75; p.hospital = false; p.edu = { level: 0, field: null, gpa: null, awards: [] }; p.experience = 0; p.status = 'seeking'; p.food = 'standard';
    const old = p.name.replace(/ \(heir.*$/, ''); p.name = old + ' (heir ' + (p.deaths + 1) + ')';
    note(s, p.id, 'Your character died. You continue as the heir: you inherit {x} plus any houses and company shares, but must study again.', { x: money(p.cash) }, 'health');
  }

  // ---- government finance and money
  function fiscal(s, c, monthEnd) {
    const C = s.countries[c]; const G = C.gov;
    const gdpY = Math.max(1, (C.last.gdpD || 1) * YEAR);
    C.bondRate = C.bot.rate + 0.03 + Math.max(0, (G.debt + G.debtCB) / gdpY - 0.6) * 0.05;
    if (!isFinite(G.debt)) G.debt = 0; if (!isFinite(G.debtCB)) G.debtCB = 0;
    const interest = G.debt * C.bondRate / YEAR; govOut(s, c, interest, 'Interest on public debt');
    // social security fund lends to government
    if (C.labour.fundLend == null) C.labour.fundLend = 0.5; const nssfLoan = G.nssf * C.labour.fundLend; if (nssfLoan > 0 && G.cash < 0) { const x = Math.min(nssfLoan, -G.cash); G.cash += x; G.nssf -= x; G.debt += x; }
    if (G.cash < 0) {
      const gap = -G.cash; let fromCB = Math.min(gap * C.fiscal.botFinShare, Math.max(0, C.bot.govLendLimit - G.debtCB));
      G.debtCB += fromCB; G.debt += gap - fromCB; G.cash = 0;
      if (fromCB > 0) { C.printed = (C.printed || 0) + fromCB; C.M += fromCB / (Math.max(1, C.pop.length) * s.cfg.npcPerPlayer * 12000 * 180); C.piE += clamp(fromCB / gdpY, 0, 0.01); }
    } else if (G.cash > gdpY * 0.02 && G.debt > 0) { const rp = Math.min(G.debt, G.cash - gdpY * 0.01); G.debt -= rp; G.cash -= rp; }
    const neutral = C.bot.target + 0.02; const gM = clamp(C.bot.target + 0.03 - 0.8 * (C.bot.rate - neutral), -0.08, 0.25);
    C.M *= 1 + gM / YEAR; C.gM = gM;
    const rev = Object.values(G.revD).reduce((a, b) => a + b, 0), exp = Object.values(G.expD).reduce((a, b) => a + b, 0); C.last.balD = rev - exp;
    // CPI and expectations daily
    let cpi = 0; Object.keys(CPI_W).forEach((k) => { cpi += CPI_W[k] * (k === 'housing' ? C.cpi / 100 : C.prices[k] / MARKETS[k].p0); }); C.cpi = C.cpi * 0.9 + cpi * 100 * 0.1;
  }
  function exchangeRates(s) {
    const wInfl = 0.03, wRate = 0.05;
    s.cids.forEach((c) => {
      const C = s.countries[c]; const gdp = Math.max(1, C.flow.gdp);
      const tb = (C.flow.imp - C.flow.exp) / gdp; const q = C.fx / FX0 * 100 / C.cpi;
      let d = 0.03 * tb + 0.6 * (C.infl - wInfl) / YEAR - 0.8 * ((C.bot.rate - C.piE) - (wRate - wInfl)) / YEAR - 0.004 * Math.log(q) + (rng(s) - 0.5) * 0.001;
      const iv = clamp(C.bot.intervene, -Math.max(1, C.pop.length) * 400, Math.min(C.bot.reserves, Math.max(1, C.pop.length) * 400));
      if (iv) { C.bot.reserves -= iv; d -= iv * C.fx / gdp * 0.3 * (0.5 + 0.5 * C.bot.credibility); }
      if (C.bot.reserves <= 0 && C.bot.intervene > 0) { C.bot.intervene = 0; news(s, c, 'The Central Bank has run out of foreign reserves.', null, 'shock'); }
      C.bot.reserves = Math.max(0, C.bot.reserves + ((C.flow.expW || 0) - (C.flow.impW || 0)) * 0.1);
      C.fx = clamp(C.fx * Math.exp(clamp(d, -0.004, 0.004)), FX0 * 0.05, FX0 * 100);
    });
  }

  // ---- labour market (system employers, bots)
  function appsByJob(s) { const m = {}; for (const a of Object.values(s.apps)) if (a.status === 'pending') (m[a.jobId] = m[a.jobId] || []).push(a); return m; }
  function labourMarket(s, c) {
    if (s.day % 3 !== 0) return; const C = s.countries[c];
    const openBy = {}; Object.values(s.jobs).forEach((j) => { if (j.open) openBy[j.orgId] = j; });
    if (!after7(s)) orgsOf(s, c, (o) => o.system && o.kind === 'firm' && !['minerals'].includes(o.market)).forEach((o) => {
      const maxW = Math.min(5, Math.ceil(C.pop.length * 0.04)); const j = openBy[o.id]; const w = r0(C.labour.minWage * 1.05);
      if (o.staff.length < maxW && !j) { const id = nid(s, 'j'); s.jobs[id] = { id, orgId: o.id, country: c, role: 'worker', kind: 'manual', title: IND[o.ind].worker, wage: w, minLevel: 0, field: null, slots: 1, open: true, day: s.day }; }
      if (j) j.wage = w; o.staff.forEach((e) => { if (e.wage < w) { e.wage = w; const q = s.players[e.pid]; if (q && q.job) q.job.wage = w; } });
    });
    // system enterprises pay staff wages monthly (from their revenue)
    if (s.day % MONTH === 0) orgsOf(s, c, (o) => o.system && o.kind !== 'inst').forEach((o) => o.staff.forEach((e) => { const q = s.players[e.pid]; if (q) { o.cash -= e.wage; paySalary(s, q, e.wage, c, o.name); } }));
    const byJob = appsByJob(s);
    Object.values(s.jobs).forEach((j) => {
      if (!j.open || j.country !== c) return; const o = s.orgs[j.orgId]; if (!o || !o.open) { j.open = false; return; } if (o.kind === 'inst') return;
      const human = o.owners.some((id) => s.players[id] && !s.players[id].isBot); if (human) return;
      const apps = (byJob[j.id] || []).filter((a) => a.interview != null); const fit = fitOf(o);
      apps.forEach((a) => { a._s = (j.kind === 'prof' ? 0.5 * competence(s.players[a.pid], fit) : 0) + 0.5 * a.interview + rng(s) * 0.1; });
      apps.sort((x, y) => y._s - x._s); for (const a of apps) { if (!j.open) break; hireApp(s, a); }
    });
    if (s.day % 30 === 0) { Object.values(s.apps).forEach((a) => { if (a.status === 'pending' && s.day - a.day > 120) a.status = 'expired'; }); Object.keys(s.apps).forEach((k) => { const a = s.apps[k]; if (a.status !== 'pending' && s.day - a.day > 150) delete s.apps[k]; }); Object.keys(s.jobs).forEach((k) => { const j = s.jobs[k]; if (!j.open && s.day - j.day > 150) delete s.jobs[k]; }); Object.keys(s.offers).forEach((k) => { if (s.offers[k].status !== 'open' && s.day - s.offers[k].day > 120) delete s.offers[k]; }); Object.keys(s.cases).forEach((k) => { if (s.cases[k].status !== 'pending' && s.day - s.cases[k].day > 720) delete s.cases[k]; }); }
  }

  // ------------------------------------------------------------------ bots
  function runBots(s, first) {
    const openJobs = {}; s.cids.forEach((c) => (openJobs[c] = [])); Object.values(s.jobs).forEach((j) => { if (j.open) openJobs[j.country].push(j); });
    Object.values(s.players).forEach((p) => {
      if (!p.isBot || p.removed || p.jail || p.moving) return;
      if (!first && (s.day + p.id.length * 7) % 5 !== 0) return;
      const C = s.countries[p.country];
      if (!p.plan) p.plan = pick(s, ['study', 'study', 'study', 'study', 'work', 'work', 'work', 'firm', 'firm', 'finance']);
      // life choices follow income
      const inc = p.job ? p.job.wage : 0; const rich = p.cash + p.deposit;
      const daily = 2000 * C.prices.food / MARKETS.food.p0;
      p.food = rich > daily * 3.5 * 60 || inc > 700000 ? (p.health < 50 && rich > daily * 4 * 90 ? 'good' : 'standard') : 'cheap';
      p.transport = inc > 2.5e6 ? (vehOf(p).car ? 'car' : 'taxi') : (inc > 300000 || rich > 1e6) && !p.study ? 'daladala' : 'walk';
      p.life = inc > 1.8e6 ? 'comfortable' : inc > 500000 || (rich > 3e6 && !p.study) ? 'standard' : 'basic';
      if (p.home === 'family' && !p.study && (inc > 500000 || rich > 6e6)) { const vac = Object.values(s.houses).find((h) => h.country === p.country && h.ready && !h.tenant && h.rent <= Math.max(inc * 0.3, 100000)); if (vac) actInner(s, p.id, { type: 'chooseHome', houseId: vac.id }); else actInner(s, p.id, { type: 'chooseHome', houseId: 'state', htype: inc > 1.2e6 ? 'apartment' : 'room' }); }
      if (p.health < 50 && !p.healthPolicy && rich > 300000) { const i = orgsOf(s, p.country, (o) => o.kind === 'insurer').sort((a, b) => a.healthPremium - b.healthPremium)[0]; if (i) actInner(s, p.id, { type: 'buyHealth', insurerId: i.id }); }
      // offers: accept depending on integrity
      Object.values(s.offers).forEach((o) => { if (o.pid === p.id && o.status === 'open') actInner(s, p.id, { type: 'respondOffer', offerId: o.id, accept: rng(s) > 0.55 + 0.45 * p.integrity }); });
      botManage(s, p);
      if (p.study || p.applied) return;
      const yearsLeft = s.endsAt ? 99 : 99;
      if (p.plan === 'study' && p.edu.level < 4 && (p.edu.level < 2 || p.ability > 0.6)) {
        const lv = p.edu.level === 0 ? (rng(s) < 0.3 ? 1 : 2) : p.edu.level === 1 ? 2 : p.edu.level + 1;
        const fld = p.edu.field || pick(s, Object.keys(FIELDS));
        actInner(s, p.id, { type: 'applyStudy', level: lv, field: fld, heslb: lv <= 2, mode: p.job && lv >= 3 ? 'part' : 'full' });
        if (p.quiz) finishQuiz(s, p, clamp(p.ability + (rng(s) - 0.5) * 0.3, 0, 1));
        if (p.edu.level >= 2 && rng(s) < 0.5) p.plan = 'work'; return;
      }
      // AI citizens fill services that nobody supplies yet, with a government loan if needed
      if (cs(s) && !p.owns.length && p.cash > 1.5e6 && s.day >= 2 && rng(s) < 0.35) {
        const cov = covMap(s, p.country); const gaps = Object.keys(SERVICES).filter((k) => !cov[k]).sort(() => rng(s) - 0.5);
        for (const k of gaps) { const ind = SERVICE_IND[k]; const minCap = r0(IND[ind].minCap * C.cpi / 100); const own = Math.min(r0(p.cash * 0.7), minCap); const gl = Math.max(0, minCap - own); if (gl > minCap * 0.8) continue;
          const r = actInner(s, p.id, { type: 'startOrg', ind, legal: 'limited', name: (freeNames(s, ind, p.country)[0] || ''), capital: minCap, govLoan: gl, plan: 'Supply ' + SERVICES[k] + ' to the country', govMonths: 84, govGrace: 6 });
          if (r.ok) { if (IND[ind].market) { const o = s.orgs[p.owns[p.owns.length - 1]]; if (o) o.casual = 4; } return; } }
      }
      if ((p.plan === 'firm' || p.plan === 'finance') && !p.owns.length && p.cash > 3e6) {
        const fld = p.edu.field; const pref = { agri: 'farm', eng: pick(s, ['manufacturing', 'construction', 'cement']), bus: pick(s, ['retail', 'restaurant', 'transport']), law: 'legal', acc: 'audit', econ: 'consulting', plan: 'consulting', med: 'clinic', edu: 'school', lang: 'translation', ict: 'telecom', fin: 'microfinance', bank: 'microfinance', ins: 'insurer' };
        let ind = p.plan === 'finance' ? pick(s, ['microfinance', 'insurer', 'realestate']) : (pref[fld] || pick(s, ['farm', 'retail', 'restaurant', 'transport', 'livestock', 'construction', 'farm']));
        const capital = Math.max(IND[ind].minCap, r0(p.cash * 0.7)); if (p.cash < capital + 400000) ind = 'farm';
        const legal = IND[ind].fin || rng(s) < 0.5 ? 'limited' : 'sole';
        actInner(s, p.id, { type: 'startOrg', ind, legal, name: (freeNames(s, ind, p.country)[0] || ''), capital: Math.min(r0(p.cash * 0.8), Math.max(IND[ind].minCap, r0(p.cash * 0.7))) }); return;
      }
      if (!p.job && !p.owns.length && !p.cj && after7(s) && rng(s) < 0.3) { const j = (cjIndex(s).free[p.country] || []).find((x) => !x.worker && x.open && s.day - x.day >= 3 && !GIGS[x.gig].needSchool); if (j) actInner(s, p.id, { type: 'takeCasual', id: j.id }); }
      if (!p.job && !p.owns.length) {
        p.decided = true; p.status = 'seeking';
        const mine = p.apps.map((id) => s.apps[id]).filter(Boolean); const appl = {}; mine.forEach((a) => (appl[a.jobId] = 1));
        if (mine.filter((a) => a.status === 'pending').length < 4) {
          const jobs = openJobs[p.country].filter((j) => j.open && p.edu.level >= j.minLevel && !appl[j.id] && !(s.orgs[j.orgId].kind === 'inst' && (p.citizen !== p.country || p.record.length)));
          jobs.sort((a, b) => b.wage - a.wage); const pk = jobs.slice(0, 2); const man = jobs.filter((j) => j.kind === 'manual')[0]; if (man && !pk.includes(man)) pk.push(man);
          pk.forEach((j) => actInner(s, p.id, { type: 'applyJob', jobId: j.id }));
        }
      }
      if (p.cash > 2e6 && rng(s) < 0.15) { const b = orgsOf(s, p.country, (o) => o.kind === 'bank').sort((a, b2) => b2.depRate - a.depRate)[0]; if (b && (!p.bankId || p.bankId === b.id)) actInner(s, p.id, { type: 'deposit', bankId: b.id, amount: r0(p.cash - 800000) }); }
      if (p.cash > 40e6 && rng(s) < 0.1) { const con = orgsOf(s, p.country, (o) => o.market === 'construction').sort((a, b) => a.price - b.price)[0]; if (con) actInner(s, p.id, { type: 'buildHouse', htype: 'room', contractorId: con.id }); }
      Object.values(s.houses).forEach((h) => { if (h.owner === p.id && h.ready && !h.tenant && rng(s) < 0.3) h.rent = r0(marketRent(s, h) * (0.9 + rng(s) * 0.2)); });
    });
  }
  // companies with an open vacancy (refreshed whenever new records are created)
  function openJobOrgs(s) { if (s._joI && s._joI.d === s.day) return s._joI.m; const m = {}; for (const j of Object.values(s.jobs)) if (j.open) m[j.orgId] = 1; s._joI = { d: s.day, m }; return m; }
  function botManage(s, p) {
    const C = s.countries[p.country];
    p.owns.forEach((oid) => {
      const o = s.orgs[oid]; if (!o || !o.open || o.owners[0] !== p.id) return; if (o.owners.some((id) => !s.players[id].isBot)) return;
      if (o.distress) { if (p.cash + p.deposit > o.distress.need * 1.2) actInner(s, p.id, { type: 'fund', orgId: o.id, amount: o.distress.need }); else if (o.distress.until - s.day < 10) { actInner(s, p.id, { type: 'closeOrg', orgId: o.id }); return; } else o.autoPrice = true; }
      if (o.kind === 'firm') {
        const st = (o.lastSold || 0) / Math.max(0.01, (o.lastSold || 0) + o.inv / 10); const daily = C.labour.minWage / MONTH;
        // advertise casual work for citizens
        const gk = GIG_BY_IND[o.ind]; if (gk && o.cash > daily * 60 && C._humans && !(cjIndex(s).byOrg[o.id] >= 1)) actInner(s, p.id, { type: 'postCasual', orgId: o.id, gig: gk, wage: r0(daily * 0.6) });
        if (o.cash > daily * 90 * (o.casual + 2) && st > 0.6 && o.casual < 60) o.casual += 1 + Math.floor(rng(s) * 2);
        if ((st < 0.3 || o.cash < daily * o.casual * 15) && o.casual > 0) o.casual = Math.max(0, o.casual - 2);
        if (o.staff.length < 5 && o.cash > 1.5e6 && st > 0.5 && !openJobOrgs(s)[o.id]) {
          const prof = o.staff.filter((e) => FIRM_ROLES[e.role] && FIRM_ROLES[e.role].kind === 'prof').length;
          if (o.cash > 4e6 && prof < 2) actInner(s, p.id, { type: 'postJob', orgId: o.id, role: prof ? 'accountant' : 'specialist', wage: mktWage(C, 2), minLevel: 1 });
          else actInner(s, p.id, { type: 'postJob', orgId: o.id, role: 'worker', wage: r0(C.labour.minWage * 1.15) });
        }
        if (o.cash > 15e6 && st > 0.7) actInner(s, p.id, { type: 'invest', orgId: o.id, amount: r0(o.cash * 0.25) });
        if (o.cash > 8e6 && s.day % 90 === 0) actInner(s, p.id, { type: 'dividend', orgId: o.id, amount: r0(o.cash * 0.2) });
        if (o.dues.length) actInner(s, p.id, { type: 'payTax', orgId: o.id });
        if (!o.bizPolicy && o.cash > 2e6 && s.day % 60 === 0) { const i = orgsOf(s, p.country, (x) => x.kind === 'insurer').sort((a, b) => a.bizRate - b.bizRate)[0]; if (i) actInner(s, p.id, { type: 'buyBiz', orgId: o.id, insurerId: i.id }); }
        if (o.cash < 300000 && o.casual + o.staff.length > 0 && s.day % 30 === 0 && !Object.values(s.loans).some((l) => l.bid === o.id && ['active', 'pending'].includes(l.status))) actInner(s, p.id, { type: 'applyLoan', orgId: o.id, bankId: 'B' + p.country, amount: 3e6, months: 24 });
      } else if (o.kind === 'bank') { o.lendRate = clamp(C.bot.rate + 0.07 + (1 - p.ability) * 0.03 + (IND[o.ind].micro ? 0.1 : 0), C.bot.rate, 0.6); o.depRate = clamp(C.bot.rate - 0.015, 0.005, o.lendRate - 0.02); }
      else if (o.kind === 'insurer') { o.healthPremium = r0(28000 * C.cpi / 100 * (0.9 + 0.3 * rng(s))); o.bizRate = 0.002 + 0.001 * rng(s); }
      else if (o.kind === 'realestate') { if (o.cash > 10e6) { const con = orgsOf(s, p.country, (x) => x.market === 'construction').sort((a, b) => a.price - b.price)[0]; if (con) actInner(s, p.id, { type: 'buildHouse', htype: o.cash > 40e6 ? 'apartment' : 'room', contractorId: con.id, orgId: o.id }); } Object.values(s.houses).forEach((h) => { if (h.owner === o.id && h.ready && !h.tenant) h.rent = r0(marketRent(s, h)); }); }
    });
  }

  // ------------------------------------------------------------------ v4.4: services citizens must supply
  const cs = (s) => !!s.cfg.citizenSupply;
  const after7 = (s) => cs(s) && s.day >= OPEN_DAYS;
  function covMap(s, c) {
    const C = s.countries[c]; if (C._cov && C._cov.d === s.day && C._cov.v === s.seq) return C._cov.m;
    const m = {}; Object.keys(SERVICES).forEach((k) => (m[k] = false)); let rest = false;
    orgList(s, c).forEach((o) => { if (!o.open || o.system) return; if (o.kind === 'bank') m.bank = true; else if (o.kind === 'firm' && o.market in m) m[o.market] = true; if (o.kind === 'firm' && o.ind === 'restaurant') rest = true; });
    const viaRest = !m.food && rest; if (viaRest) m.food = true; // people can eat at restaurants
    const gov = {}; govList(s).forEach((k) => { if (k in m && !m[k]) { m[k] = true; gov[k] = true; } }); // the state steps in, at a higher price
    C._cov = { d: s.day, v: s.seq, m, viaRest, gov }; return m;
  }
  const lacks = (s, c, m) => after7(s) && !covMap(s, c)[m];
  function servicesDaily(s, c) {
    if (!cs(s)) return; const C = s.countries[c]; const cov = covMap(s, c); const gaps = Object.keys(SERVICES).filter((k) => !cov[k]);
    const humans = C.pop.filter((id) => !s.players[id].isBot);
    if (s.day === WARN_DAY && gaps.length) {
      humans.forEach((id) => note(s, id, 'Nobody in {c} offers these services yet: {m}. If no citizen starts them by day 7, everyone in the country will suffer from the shortage. Tap to open one.', { c: C.name, m: gaps.map((k) => SERVICES[k]).join(', ') }, 'shock', { tab: 'biz', ind: SVC_IND[gaps[0]], c }));
      news(s, c, 'Warning: {n} services have no citizen provider yet: {l}. Shortages start on day 7.', { n: gaps.length, l: gaps.map((k) => SERVICES[k]).join(', ') }, 'shock');
    }
    if (s.day === OPEN_DAYS) {
      news(s, c, 'From today citizens supply the economy: state enterprises only serve other households, jobs are advertised by business owners, and casual work needs an employer or your own equipment.', null, 'policy');
      Object.values(s.jobs).forEach((j) => { const o = s.orgs[j.orgId]; if (j.open && j.country === c && o && o.system && o.kind !== 'inst') j.open = false; });
      if (gaps.length) humans.forEach((id) => note(s, id, 'SHORTAGES in {c}: nobody supplies {m}. Tap to open one of these businesses.', { c: C.name, m: gaps.map((k) => SERVICES[k]).join(', ') }, 'shock', { tab: 'biz', ind: SVC_IND[gaps[0]], c }));
      const gv = Object.keys((C._cov || {}).gov || {}); if (gv.length) news(s, c, 'The government provides {l} at higher prices until citizens open their own.', { l: gv.map((k) => SERVICES[k]).join(', ') }, 'policy');
      humans.forEach((id) => { const p = s.players[id]; if (!p.cj && p.gig && !gigSelfOk(p, p.gig)) note(s, id, 'From now on {g} work must be advertised by an employer. Take a casual vacancy in the Jobs tab, or buy your own equipment.', { g: (GIGS[p.gig] || {}).name || '' }, 'job'); });
    }
    if (s.day > OPEN_DAYS && s.day % 7 === 0 && gaps.length) news(s, c, 'Shortages continue: no citizen supplies {l}.', { l: gaps.map((k) => SERVICES[k]).join(', ') }, 'shock');
    if (s.day >= WARN_DAY && (s.day - WARN_DAY) % 14 === 0) inviteAbroad(s, c);
  }
  const GAP_EFFECT = { food: 'People go hungry: health falls fast, work suffers and salaries are cut.', water: 'Without clean water health falls every day.', energy: 'Without power, wellbeing and productivity fall.', retail: 'There are no shops: wellbeing falls.', transport: 'There is no hired transport: people walk unless they own a vehicle.', telecom: 'There is no network: no data bundles or chat, and applications must be delivered by hand.', health: 'There is no private clinic: patients recover more slowly.', hospitality: 'There are no restaurants or hotels.', construction: 'There is no construction company: nobody can build houses.', bank: 'There is no bank: nobody can save or borrow.' };

  // ------------------------------------------------------------------ v4.4: communication is needed to apply
  // telecom networks a player can use to send an application; after the first week only citizen-owned networks
  function networks(s, c) { return orgsOf(s, c, (o) => o.kind === 'firm' && o.market === 'telecom' && (!after7(s) || !o.system || govSvc(s, c, 'telecom'))); }
  function sendVia(s, p, via, what) {
    const C = s.countries[p.country]; const nets = networks(s, p.country);
    if (via === 'hand' || !nets.length) { const fare = r0(2 * C.prices.transport); if (p.cash + p.deposit < fare) return no('You need {x} to deliver the application by hand.', { x: money(fare) }); pay(s, p, fare); spend(p, 'transport', fare); demandAdd(s, p.country, 'transport', fare); p.lostH = (p.lostH || 0) + 2; return ok('Delivered by hand'); }
    const o = s.orgs[via] && nets.includes(s.orgs[via]) ? s.orgs[via] : null; if (!o) return no('Choose the network to send your {w} with.', { w: what });
    if (C.shocks.cyber) return no('Networks are down (cyber attack). Deliver it by hand.');
    const fee = o.owners.includes(p.id) ? 0 : r0(Math.max(500, (o.bundlePrices.local.day || 1000) * 0.5) * (C.cpi / 100)); if (p.cash + p.deposit < fee) return no('Not enough money for the message ({x}).', { x: money(fee) });
    pay(s, p, fee); spend(p, 'communication', fee); o.cash += fee; o.revM += fee; return ok('Sent');
  }

  // ------------------------------------------------------------------ v4.4: hours in a day, sleep and rest
  const MAX_WORK_H = 8; // employees work at most 8 hours a day in any one company (owners working in their own business are exempt); a person may work in several, as long as the whole day (with sleep and travel) fits in 24 hours
  const selfH = (s, o, pid) => Object.keys(o.self || {}).reduce((t, r) => t + (o.self[r] === pid ? ROLE_H[r] || 0 : 0), 0);
  const jobHours = (p) => (!p.job ? 0 : p.job.inst ? 8 : Math.min(MAX_WORK_H, [p.job.role].concat(p.job.extra || []).reduce((t, r) => t + (ROLE_H[r] || 6), 0)));
  const gigHours = (g) => ((GIGS[g] || {}).h || 6);
  function studyHours(p) { if (p.study) return p.study.part ? 4 : 8; const sc = p.edu && p.edu.school; return sc && (sc.pri || sc.sec) ? 3 : 0; }
  function effTr(s, p) { let t = TRANSPORT[p.transport] ? p.transport : 'daladala'; const T = TRANSPORT[t]; if (T.own && !(vehOf(p)[T.own] > 0)) t = 'daladala'; if (TRANSPORT[t].hire && lacks(s, p.country, 'transport')) t = 'walk'; return t; }
  function hourPlan(s, p, o) {
    o = o || {}; const sleep = o.sleep != null ? o.sleep : (p.sleep || SLEEP0); const job = o.job != null ? o.job : jobHours(p);
    const study = o.study != null ? o.study : studyHours(p); const working = o.gigOn != null ? o.gigOn : (job ? !!p.gigPlus && !!(p.cj || p.gig) : !!(p.cj || p.gig));
    const gig = o.gig != null ? o.gig : (working && !p.isBot ? gigHours(p.gig || 'vibarua') : 0);
    const own = o.own != null ? o.own : ownerHours(s, p);
    const tr = TRANSPORT[o.transport || effTr(s, p)] || TRANSPORT.daladala; const commute = job || gig || study || own ? tr.ch : 0;
    const J = +job.toFixed(2), G = +gig.toFixed(2), O = +own.toFixed(2);
    const used = sleep + commute + J + G + O + study; return { sleep, commute, job: J, gig: G, study, own: O, used: +used.toFixed(2), free: +(24 - used).toFixed(2),  };
  }
  function hoursOk(s, p, o) {
    if (p.isBot) return null; const h = hourPlan(s, p, o); if (h.free >= -0.01) return null;
    return no('Not enough hours in your day: rest {r} h + travel {t} h + work {w} h + study {st} h = {n} h, but a day has 24. Rest less, choose faster transport or stop studying part-time.', { n: h.used, r: h.sleep, t: h.commute, w: +(h.job + h.gig + (h.own || 0)).toFixed(1), st: h.study });
  }
  function hoursDaily(s, p) {
    // share of the needed working hours that the player really has today
    const h = hourPlan(s, p); const need = h.job + h.gig + (h.own || 0); const avail = 24 - h.sleep - h.commute - h.study - (p.lostH || 0);
    let hf = need > 0 ? clamp(avail / need, 0, 1) : 1; if (need > 0 && p.hungry) hf *= 0.7; if (need > 0 && lacks(s, p.country, 'energy')) hf *= 0.95;
    p.hf = hf; if (p.job) { p.hfS = (p.hfS || 0) + hf; p.hfN = (p.hfN || 0) + 1; } p.lostH = 0;
    const sl = p.sleep || SLEEP0; if (!p.isBot && !p.hospital && !p.jail) { if (sl < SLEEP0) p.health = Math.max(1, p.health - 0.2 * (SLEEP0 - sl)); if (need > avail + 0.01) p.health = Math.max(1, p.health - 0.3); }
  }

  // ------------------------------------------------------------------ v4.4: vehicles and small business equipment
  function vehOf(p) { return p.veh || (p.veh = {}); }
  function assetsOf(p) { return p.assets || (p.assets = {}); }
  const assetOwned = (p, a) => (VEHICLES[a] ? vehOf(p)[a] || 0 : assetsOf(p)[a] || 0);
  function assetUsed(s, p, a) { let n = 0; if (p.gig && !p.cj && (GIGS[p.gig] || {}).asset === a) n++; Object.values(s.cjobs || {}).forEach((j) => { if (j.by === p.id && !j.org && j.open && (GIGS[j.gig] || {}).asset === a) n++; }); return n; }
  const gigSelfOk = (p, g) => { const G = GIGS[g]; return !!G && (G.self || (G.asset && assetOwned(p, G.asset) > 0)); };
  const freeGigs = (s) => !after7(s);
  const GIG_BY_IND = {}; Object.keys(GIGS).forEach((g) => { if (!GIGS[g].asset) (GIGS[g].emp || []).forEach((i) => { if (i !== 'player' && !GIG_BY_IND[i]) GIG_BY_IND[i] = g; }); });

  // ------------------------------------------------------------------ v4.4: casual vacancies advertised by firms and by owners of equipment
  function cjList(s) { return s.cjobs || (s.cjobs = {}); }
  // open casual posts by company, by player and free posts by country (rebuilt after any change)
  function cjIndex(s) {
    if (s._cjI) return s._cjI; const I = { byOrg: {}, byP: {}, free: {} };
    Object.values(cjList(s)).forEach((j) => { if (!j.open) return; if (j.org) I.byOrg[j.org] = (I.byOrg[j.org] || 0) + 1; else I.byP[j.by] = (I.byP[j.by] || 0) + 1; if (!j.worker) (I.free[j.country] || (I.free[j.country] = [])).push(j); });
    return (s._cjI = I);
  }
  function cjClean(s) { const L = cjList(s); Object.keys(L).forEach((k) => { const j = L[k]; if (!j.open || (!j.worker && s.day - j.day > 60)) delete L[k]; }); s._cjI = null; }
  function cjPub(s, j) { const U = CAS_UNIT[j.gig] || ['units', 10]; const units = j.units || U[1]; return { id: j.id, gig: j.gig, wage: j.wage, units, unit: U[0], rate: j.rate != null ? j.rate : +(j.wage / units).toFixed(2), hours: j.hours || (GIGS[j.gig] || {}).h || 6, last: j.lastUnits != null ? j.lastUnits : null, worker: j.worker ? (s.players[j.worker] || {}).name : null }; }
  function casualDaily(s, c) {
    const C = s.countries[c]; const minD = C.labour.minWage / MONTH; s._cjOrg = s._cjOrg || {};
    Object.values(cjList(s)).forEach((j) => {
      if (j.country !== c || !j.open || !j.worker) return; const w = s.players[j.worker]; const G = GIGS[j.gig];
      if (!w || w.cj !== j.id || w.country !== c) { j.worker = null; s._cjI = null; return; }
      if (w.rest || w.jail || w.hospital || w.moving || w.study && !w.study.part) return;
      const units = j.units || (CAS_UNIT[j.gig] || [0, 10])[1]; const rate = j.rate != null ? j.rate : j.wage / units;
      const prod = clamp((w.hf == null ? 1 : w.hf) * (w.health < 30 ? 0.5 : 1) * TRANSPORT[effTr(s, w)].prod * (0.85 + 0.3 * rng(s)), 0, 1.15); const made = Math.round(units * prod);
      j.lastUnits = made; j.unitsM = (j.unitsM || 0) + made; w.cjUnitsM = (w.cjUnitsM || 0) + made;
      const wpay = made * rate * (pupil(w) ? 0.5 : 1);
      const end = (why) => { note(s, w.id, 'Your casual work ended: {r}.', { r: why }, 'job'); w.cj = null; j.worker = null; s._cjI = null; };
      if (j.org) {
        const o = s.orgs[j.org]; if (!o || !o.open) { j.open = false; end('the employer closed'); return; }
        if (o.cash < wpay) { end('the employer could not pay'); o.owners.forEach((q) => note(s, q, '{o} could not pay a casual worker, who left.', { o: o.name }, 'biz')); return; }
        o.cash -= wpay; o.wagesM += wpay; o.cjD = (o.cjD || 0) + 1; s._cjOrg[o.id] = (s._cjOrg[o.id] || 0) + made / units;
      } else {
        const q = s.players[j.by]; if (!q) { j.open = false; end('the employer left'); return; }
        let rev = 0; if (!G.household) { let gm = G.pay * 1.4 * gigShock(C, j.gig); rev = minD * gm * made / units; if (G.market) demandAdd(s, c, G.market, rev * 0.05); }
        const net = rev - wpay; if (net < 0 && q.cash + q.deposit < -net) { end('the employer could not pay'); note(s, q.id, 'You could not pay your casual worker {n}, who left.', { n: w.name }, 'job'); return; }
        if (net >= 0) { q.cash += net; earn(q, 'casual business', net); } else { pay(s, q, -net); spend(q, 'casual wages', -net); }
        if (G.household) { q.helpD = s.day; if (j.gig === 'housegirl') q.health = Math.min(100, q.health + 0.05); }
        q.cjEarnM = (q.cjEarnM || 0) + net;
      }
      w.cash += wpay; earn(w, 'casual work', wpay); w.earnGigM = (w.earnGigM || 0) + wpay; w.informal = true;
      if (G.health) w.health = Math.max(5, w.health + G.health);
      if (G.risky && rng(s) < 0.0015) { w.health = Math.max(5, w.health - 25); note(s, w.id, 'Accident at work: you were injured. See a doctor if your health is low.', null, 'health'); }
    });
  }
  function gigShock(C, g) {
    const G = GIGS[g] || {}; const sh = C.shocks; let k = 1;
    if (G.market === 'food' && (sh.drought || sh.locusts || sh.cropdisease)) k *= 0.6; if (G.market === 'transport' && (sh.strike || sh.fuelshortage)) k *= 0.5; if (G.market === 'hospitality' && (sh.cholera || sh.pandemic)) k *= 0.6; if (g === 'mpesa' && sh.cyber) k = 0; if (g === 'fisher' && sh.cyclone) k *= 0.3; if (G.market === 'hospitality' && sh.afcon) k *= 1.4;
    return k;
  }

  // ------------------------------------------------------------------ v4.4: daily books (income and spending by day) and bank statement reconciliation
  function booksDaily(s) {
    Object.values(s.players).forEach((p) => {
      if (p.removed) return; const f = flowOf(p); const tot = p.cash + p.deposit;
      if (p.w0 != null) { let rec = 0; Object.values(f.i).forEach((x) => (rec += x)); Object.values(f.o).forEach((x) => (rec -= x)); const res = tot - p.w0 - rec; if (res > 1) f.i.other = (f.i.other || 0) + res; else if (res < -1) f.o.other = (f.o.other || 0) - res; }
      const rd = (o) => Object.keys(o).reduce((a, k) => { if (o[k] >= 1) a[k] = r0(o[k]); return a; }, {});
      if (!p.isBot) { (p.flh || (p.flh = [])).push({ d: s.day, i: rd(f.i), o: rd(f.o) }); if (p.flh.length > 31) p.flh.shift(); }
      p.fl = { i: {}, o: {} }; p.w0 = tot;
      if (!p.isBot && (p.bankId || p.bst)) bankTx(s, p, 0);
    });
  }
  function flowSums(p) {
    const H = p.flh || []; const sum = (n) => { const i = {}, o = {}; H.slice(-n).forEach((d) => { Object.keys(d.i || {}).forEach((k) => (i[k] = (i[k] || 0) + d.i[k])); Object.keys(d.o || {}).forEach((k) => (o[k] = (o[k] || 0) + d.o[k])); }); return { i, o, days: Math.min(n, H.length) }; };
    return { day: sum(1), week: sum(7), month: sum(30), hist: H.slice(-30).map((d) => { let a = 0, b = 0; Object.values(d.i || {}).forEach((x) => (a += x)); Object.values(d.o || {}).forEach((x) => (b += x)); return [d.d, r0(a), r0(b)]; }) };
  }
  function statementView(s, p) {
    const st = p.stmt; if (!st) return null; const L = (p.bst || []).filter((x) => x.d <= st.d);
    const before = L.filter((x) => x.d < st.from); const lines = L.filter((x) => x.d >= st.from);
    const open = before.length ? before[before.length - 1].b : (lines.length ? lines[0].b - lines[0].x : 0);
    const t = { int: 0, tax: 0, charge: 0, in: 0, out: 0 }; lines.forEach((x) => { if (x.k === 'int') t.int += x.x; if (x.k === 'tax') t.tax -= x.x; if (x.k === 'charge') t.charge -= x.x; if (x.x > 0) t.in += x.x; else t.out -= x.x; });
    const ch = {}; lines.filter((x) => x.k === 'charge').forEach((x) => (ch[x.t] = (ch[x.t] || 0) - x.x));
    return { d: st.d, from: st.from, days: st.days, bank: st.bank, open: r0(open), close: lines.length ? lines[lines.length - 1].b : r0(open), lines: lines.slice(-150), totals: t, charges: ch };
  }

  // ------------------------------------------------------------------ v4.4: losses, reinvestment or confiscation
  function distressDaily(s, c) {
    orgsOf(s, c, (o) => o.distress && !o.system).forEach((o) => {
      const d = o.distress;
      if (s.day >= d.until) { o.owners.forEach((q) => note(s, q, 'The court confiscated {o}: it made losses for 3 months and the owners neither added money nor closed it.', { o: o.name }, 'law')); news(s, c, 'Court confiscates {o} after three months of losses without new capital', { o: o.name }, 'law'); fileCase(s, c, { accusedType: 'org', accused: o.id, accusedName: o.name, crime: 'Operating at a loss without recapitalisation', kind: 'confiscate', sev: 1, evidence: 1, filedBy: 'Registrar of Companies' }).status = 'decided'; liquidate(s, o, 'Confiscated after 3 months of losses', true); return; }
      if ((s.day - d.since) % 30 === 0 && s.day > d.since) o.owners.forEach((q) => note(s, q, '{o} still makes losses. Add at least {x} or close it within {d} days, or the court will confiscate it.', { o: o.name, x: money(d.need), d: d.until - s.day }, 'biz'));
    });
  }
  function startDistress(s, o, costs) {
    if (o.distress || o.system || !o.open) return; const need = r0(Math.max(costs, -o.cash + costs * 0.5, 200000));
    o.distress = { since: s.day, until: s.day + 3 * MONTH, need };
    o.owners.forEach((q) => note(s, q, '{o} is selling below cost and making losses. Add at least {x} of your own money, or close it. If you do nothing for 3 months the court will confiscate it.', { o: o.name, x: money(need) }, 'biz'));
  }

  // ------------------------------------------------------------------ v4.4: government business development fund (cheap loans to start big businesses)
  function govFund(s, c) { const id = 'F' + c; return s.orgs[id] || newOrg(s, { id, kind: 'fund', country: c, system: true, name: 'Government Business Development Fund', cash: 0 }); }
  const govRate = (s, c) => Math.max(0.03, s.countries[c].bot.rate - 0.02);

  // ------------------------------------------------------------------ v4.4: first-time setup of fields added in this version
  function migrate44(s) {
    if (s.v44) return; s.v44 = true; s.cjobs = s.cjobs || {};
    Object.values(s.players).forEach((p) => {
      if (p.transport === 'car' && !vehOf(p).car) p.transport = 'taxi'; if (!TRANSPORT[p.transport]) p.transport = 'daladala'; if (!p.sleep) p.sleep = SLEEP0;
      const G = GIGS[p.gig]; if (G && G.asset && G.cost && !assetOwned(p, G.asset)) { if (VEHICLES[G.asset]) vehOf(p)[G.asset] = 1; else assetsOf(p)[G.asset] = 1; }
      if (p.study && p.study.start == null) { const L = COURSE[p.study.level] || COURSE[2]; p.study.start = s.day; p.study.len = r0(L.len * (p.study.part ? 1.5 : 1)); p.study.daysLeft = p.study.len; }
      if (p.healthPolicy && s.policies[p.healthPolicy] && !s.policies[p.healthPolicy].premium) { const i = s.orgs[s.policies[p.healthPolicy].insurerId]; if (i) s.policies[p.healthPolicy].premium = i.healthPremium; }
    });
  }
  function healthQuote(i, p) { return r0(i.healthPremium * (1 + 1.5 * (100 - clamp(p.health, 0, 100)) / 100) / 100) * 100; }

  // ------------------------------------------------------------------ rest mode (taking a break)
  function restDaily(s) {
    Object.values(s.players).forEach((p) => {
      if (!p.rest) return; p.restDays = (p.restDays || 0) + 1; p.restM = (p.restM || 0) + 1;
      if (p.quiz) p.quiz.due += 1; if (p.dilemma) p.dilemma.due += 1; if (p.dlmNext != null) p.dlmNext += 1;
      if (p.rest.until && s.day >= p.rest.until) { p.rest = null; note(s, p.id, 'Your break is over. Welcome back!', null, 'info'); }
    });
  }
  const restPenalty = (s, p) => clamp(0.5 * (p.restDays || 0) / Math.max(30, s.day), 0, 0.5);
  // ------------------------------------------------------------------ hired managers run companies
  // a manager with full authority: sends the owners their share of the profit, keeps next month's costs, reinvests the rest, asks for money when short
  const MGR_PERMS = ['hire', 'casual', 'pay', 'ops', 'invest', 'money'];
  const can = (o, k) => !o.mgrPow || o.mgrPow.mode === 'full' || !!(o.mgrPow.perms || {})[k];
  function nextMonthCosts(s, o) { const f = o.fs || {}; const dues = (o.dues || []).reduce((t, d) => t + d.amount, 0) + (o.penalties || 0); return r0((f.inputs || o.inputsM || 0) + (f.wages || 0) + o.staff.reduce((t, e) => t + (e.owed || 0), 0) + (f.interest || 0) + dues); }
  function managerMonth(s, o, mp) {
    if (!can(o, 'money')) return;
    const need = nextMonthCosts(s, o); const share = (o.ownerShare != null ? o.ownerShare : 50) / 100; const profit = o.lastProfitM || 0;
    if (profit > 0 && share > 0 && o.cash > need) {
      const x = r0(Math.min(o.cash - need, profit * share)); if (x > 0) { o.cash -= x; o.divPaid = (o.divPaid || 0) + x; const each = x / o.owners.length;
        o.owners.forEach((id) => { const q = s.players[id]; if (!q) return; if (q.bankId && s.orgs[q.bankId] && s.orgs[q.bankId].open) { q.deposit += each * xr(s, o.country, q.country); s.orgs[q.bankId].cash += each; bankTx(s, q, each, 'Profit share from {o}', { o: o.name }, 'in'); } else q.cash += each * xr(s, o.country, q.country); earn(q, 'profit share', each * xr(s, o.country, q.country)); note(s, id, 'Your manager {m} sent you {x}: {p}% of the profit of {o}. The rest stays in the business as reinvestment.', { m: mp.name, x: money(each), p: Math.round(share * 100), o: o.name }, 'biz'); }); }
    }
    if (o.cash < need && !Object.values(s.moneyReqs || {}).some((r) => r.orgId === o.id && r.status === 'pending')) {
      s.moneyReqs = s.moneyReqs || {}; const id = nid(s, 'mr'); const amt = Math.max(1000, Math.ceil((need - o.cash) * 1.1 / 1000) * 1000);
      s.moneyReqs[id] = { id, orgId: o.id, by: mp.id, amount: amt, day: s.day, due: s.day + 3 * MONTH, status: 'pending' };
      o.owners.forEach((q) => note(s, q, '{m}, the manager of {o}, asks you for {x} to cover next month\'s costs. Answer on your Home tab. If you do not answer within 3 months the company is taken to court and may be dissolved.', { m: mp.name, o: o.name, x: money(amt) }, 'biz'));
    }
  }
  function moneyReqDaily(s) {
    Object.values(s.moneyReqs || {}).forEach((r) => { if (r.status !== 'pending') return; const o = s.orgs[r.orgId]; if (!o || !o.open) { r.status = 'closed'; return; }
      if (s.day >= r.due) { r.status = 'expired'; if (!Object.values(s.cases).some((k) => k.accused === o.id && k.status === 'pending')) { fileCase(s, o.country, { accusedType: 'org', accused: o.id, accusedName: o.name, crime: 'The owner did not answer the manager\'s request for money for 3 months', kind: 'labour', sev: 1, evidence: 0.95, filedBy: 'Labour Commissioner' }); o.owners.forEach((q) => note(s, q, '{o} has been taken to court because you did not answer your manager\'s request for money for 3 months.', { o: o.name }, 'law')); } } });
  }
  // goals: monthly sales and production targets set by the owner
  function mgrGoals(s, o, mp) {
    const P = o.mgrPow, G = o.mgrPM || { sold: 0, prod: 0 }; o.mgrPM = { sold: 0, prod: 0 };
    if (!(P.salesGoal > 0) && !(P.prodGoal > 0)) return;
    const okS = !(P.salesGoal > 0) || G.sold >= P.salesGoal, okP = !(P.prodGoal > 0) || G.prod >= P.prodGoal;
    P.last = { day: s.day, sold: r0(G.sold), prod: r0(G.prod), okS, okP };
    const t = 'Goals at {o} this month: sold {a} of {b} units, produced {c} of {d} units.';
    const pr = { o: o.name, a: money(G.sold), b: P.salesGoal > 0 ? money(P.salesGoal) : '-', c: money(G.prod), d: P.prodGoal > 0 ? money(P.prodGoal) : '-' };
    o.owners.concat([mp.id]).forEach((q) => note(s, q, t, pr, 'biz'));
  }
  // full control: the manager is paid only when the month's profit reaches the target; 3 misses in a row and he is replaced
  function mgrVerdict(s, o, profit) {
    const P = o.mgrPow; if (!o.autoRun || !(P.profitTarget > 0)) return; const e = o.staff.find((x) => x.role === 'manager'); if (!e) return; const mp = s.players[e.pid];
    const met = profit >= P.profitTarget; (P.hist = P.hist || []).push({ day: s.day, profit: r0(profit), met }); if (P.hist.length > 12) P.hist.shift();
    if (met) { P.missed = 0; e.owed = (e.owed || 0) + (e.held || 0); e.held = 0; if (can(o, 'pay')) payStaff(s, o, e, true); if (mp) note(s, mp.id, 'You reached the profit target at {o} ({p} against {t}). Your salary is paid.', { o: o.name, p: money(profit), t: money(P.profitTarget) }, 'job'); return; }
    const lost = e.held || 0; e.held = 0; P.missed = (P.missed || 0) + 1;
    if (mp) note(s, mp.id, '{o} made {p}, below the profit target of {t}. You are not paid this month ({x}). Missed months in a row: {n} of 3.', { o: o.name, p: money(profit), t: money(P.profitTarget), x: money(lost), n: P.missed }, 'job');
    o.owners.forEach((q) => note(s, q, '{m} missed the profit target at {o} ({p} against {t}) and was not paid. Missed months in a row: {n} of 3.', { m: mp ? mp.name : '', o: o.name, p: money(profit), t: money(P.profitTarget), n: P.missed }, 'biz'));
    if (P.missed >= 3) replaceManager(s, o, e);
  }
  function replaceManager(s, o, e) {
    const old = s.players[e.pid]; const P = o.mgrPow; P.missed = 0;
    release(s, e.pid, 'You were dismissed as manager of {o} after missing the profit target for 3 months.', { o: o.name });
    news(s, o.country, '{o} replaces its manager after three months below target', { o: o.name }, 'biz');
    const C = s.countries[o.country]; const wage = Math.max(e.wage, C.labour.minWage);
    // a keen replacement: the best qualified job seeker among the citizens the administrator added; otherwise a job advert
    const cand = C.pop.map((id) => s.players[id]).filter((q) => q && q.isBot && !q.removed && !q.job && !q.jail && !q.moving && q.id !== (old || {}).id).sort((a, b) => competence(b, fitOf(o)) - competence(a, fitOf(o)))[0];
    if (cand) {
      o.staff.push({ pid: cand.id, role: 'manager', wage, since: s.day, arrears: 0, keen: true });
      cand.job = { orgId: o.id, wage, title: 'General manager', role: 'manager', since: s.day, earned: 0, commute: 0 }; cand.status = 'employed';
      o.owners.forEach((q) => note(s, q, '{m} was dismissed after 3 months below target. {n}, a keen and punctual manager, now runs {o}.', { m: old ? old.name : '', n: cand.name, o: o.name }, 'biz'));
    } else {
      P.pend = true; const owner = s.players[o.owners[0]];
      if (owner && !Object.values(s.jobs).some((j) => j.orgId === o.id && j.open && j.role === 'manager')) actInner(s, owner.id, { type: 'postJob', orgId: o.id, role: 'manager', wage });
      o.owners.forEach((q) => note(s, q, '{m} was dismissed after 3 months below target. A job advert for a new manager is out; the new manager will take over with the same powers.', { m: old ? old.name : '', o: o.name }, 'biz'));
    }
  }
  function mgrOf(s, o) { const m = o.staff.find((e) => e.role === 'manager'); return m ? s.players[m.pid] : null; }
  function managedRun(s, monthEnd) {
    Object.values(s.orgs).forEach((o) => {
      if (!o.open || !o.autoRun || o.system || o.kind === 'inst') return;
      const mp = mgrOf(s, o); const owner = s.players[o.owners[0]];
      if (!mp && owner && o.mgrPow && !o.mgrPow.pend) { // the manager left: find a new one the same way
        o.mgrPow.pend = true; o.mgrPow.pendDay = s.day; const wage = Math.max(s.countries[o.country].labour.minWage, mktWage(s.countries[o.country], 3));
        const cand = s.countries[o.country].pop.map((id) => s.players[id]).filter((q) => q && q.isBot && !q.removed && !q.job && !q.jail && !q.moving).sort((x, y) => competence(y, fitOf(o)) - competence(x, fitOf(o)))[0];
        if (cand) { o.staff.push({ pid: cand.id, role: 'manager', wage, since: s.day, arrears: 0, keen: true }); cand.job = { orgId: o.id, wage, title: 'General manager', role: 'manager', since: s.day, earned: 0, commute: 0 }; cand.status = 'employed'; }
        else if (!Object.values(s.jobs).some((j) => j.orgId === o.id && j.open && j.role === 'manager')) actInner(s, owner.id, { type: 'postJob', orgId: o.id, role: 'manager', wage });
        o.owners.forEach((q) => note(s, q, cand ? 'The manager of {o} left. {n}, a keen and punctual manager, now runs it with the same powers.' : 'The manager of {o} left. A job advert for a new manager is out; the new manager will take over with the same powers.', { o: o.name, n: cand ? cand.name : '' }, 'biz'));
        return; }
      if (!mp && owner && o.mgrPow && o.mgrPow.pend) { // the system hires the best applicant for the manager job (owners may also hire one themselves)
        const aps = Object.values(s.apps).filter((ap) => ap.status === 'pending' && s.jobs[ap.jobId] && s.jobs[ap.jobId].orgId === o.id && s.jobs[ap.jobId].role === 'manager' && s.players[ap.pid]).sort((x, y) => competence(s.players[y.pid], fitOf(o)) - competence(s.players[x.pid], fitOf(o)));
        if (aps.length && s.day - (o.mgrPow.pendDay || s.day) >= 2) hireApp(s, aps[0]); else if (!o.mgrPow.pendDay) o.mgrPow.pendDay = s.day; return; }
      if (mp && o.mgrPow && o.mgrPow.pend) { o.mgrPow.pend = false; o.mgrPow.pendDay = 0; const e0 = o.staff.find((e) => e.role === 'manager'); if (e0) e0.keen = true; o.owners.forEach((q) => note(s, q, '{m} is the new manager of {o}: keen and punctual, and runs it with the powers you gave.', { m: mp.name, o: o.name }, 'biz')); }
      if (mp && o.mgrPow) { const G = o.mgrPM || (o.mgrPM = { sold: 0, prod: 0 }); G.sold += o.lastSold || 0; G.prod += o.lastOut || 0; }
      if (!mp || !owner) { o.autoRun = false; o.owners.forEach((q) => note(s, q, '{o} has no general manager any more, so you run it yourself again.', { o: o.name }, 'biz')); return; }
      const C = s.countries[o.country];
      if (monthEnd) { o.owners.forEach((q) => note(s, q, 'Manager report from {m} at {o}: sales {r}, profit {p}, cash {c}.', { m: mp.name, o: o.name, r: money(o.lastRevM || 0), p: money(o.lastProfitM || 0), c: money(o.cash) }, 'biz')); managerMonth(s, o, mp); }
      if (monthEnd && o.mgrPow) mgrGoals(s, o, mp);
      if (can(o, 'pay')) { o.payAuto = true; if (o.staff.some((e) => e.owed > 0)) o.staff.forEach((e) => payStaff(s, o, e, false)); }
      if ((s.day + o.id.length) % 3 !== 0) return;
      const keen = (o.staff.find((e) => e.role === 'manager') || {}).keen;
      const skill = clamp(competence(mp, fitOf(o)) + 0.3, keen ? 0.85 : 0.35, 1);
      if (rng(s) > skill) return;
      if (can(o, 'ops')) { o.taxAuto = true; if (o.dues.length && o.cash > o.dues.reduce((a, d) => a + d.amount, 0) + o.penalties) actInner(s, owner.id, { type: 'payTax', orgId: o.id }); }
      const MP = o.mgrPow || {}; const maxC = MP.mode === 'select' ? MP.maxCasual || 0 : 80; const maxS = MP.mode === 'select' ? MP.maxStaff || 0 : 5;
      const did = [];
      if (o.kind === 'firm') {
        if (can(o, 'ops')) o.autoPrice = true;
        const st = (o.lastSold || 0) / Math.max(0.01, (o.lastSold || 0) + o.inv / 10); const daily = C.labour.minWage / MONTH;
        const behind = MP.prodGoal > 0 && (o.mgrPM || {}).prod < MP.prodGoal * ((s.day % MONTH) / MONTH);
        if (can(o, 'casual') && o.cash > daily * 90 * (o.casual + 2) && (st > 0.6 || behind) && o.casual < maxC) { o.casual = Math.min(maxC, o.casual + 1 + Math.floor(rng(s) * 2)); did.push({ t: 'hired casual workers' }); }
        if (can(o, 'casual') && o.casual > maxC) { o.casual = maxC; did.push({ t: 'reduced casual workers' }); }
        if (can(o, 'casual') && (st < 0.3 || o.cash < daily * o.casual * 15) && o.casual > 0) { o.casual = Math.max(0, o.casual - 2); did.push({ t: 'reduced casual workers' }); }
        if (can(o, 'hire') && o.staff.length < maxS && o.cash > 2e6 && st > 0.5 && !Object.values(s.jobs).some((j) => j.orgId === o.id && j.open)) { const r = actInner(s, owner.id, { type: 'postJob', orgId: o.id, role: o.staff.some((e) => e.role === 'accountant') ? 'worker' : 'accountant', wage: r0(o.staff.some((e) => e.role === 'accountant') ? C.labour.minWage * 1.2 : mktWage(C, 2)), minLevel: 1 }); if (r.ok) did.push({ t: 'advertised a vacancy' }); }
        if (can(o, 'invest') && o.cash > 15e6 && st > 0.7 && skill > 0.55) { const x = r0(o.cash * 0.2); if (actInner(s, owner.id, { type: 'invest', orgId: o.id, amount: x }).ok) did.push({ t: 'bought equipment' }); }
        if (can(o, 'ops') && !o.bizPolicy && o.cash > 2e6 && s.day % 30 < 3) { const i = orgsOf(s, o.country, (x) => x.kind === 'insurer').sort((a, b) => a.bizRate - b.bizRate)[0]; if (i && actInner(s, owner.id, { type: 'buyBiz', orgId: o.id, insurerId: i.id }).ok) did.push({ t: 'insured the business' }); }
      } else if (o.kind === 'bank') { o.lendRate = clamp(C.bot.rate + 0.06 + (1 - skill) * 0.04 + (IND[o.ind].micro ? 0.1 : 0), C.bot.rate, 0.6); o.depRate = clamp(C.bot.rate - 0.015, 0.005, o.lendRate - 0.02); Object.values(s.loans).filter((l) => l.status === 'pending' && l.bankId === o.id).forEach((l) => { const good = (l.btype === 'org' ? true : ((s.players[l.bid] || {}).credit || 1) >= 0.5) && l.principal < o.cash * 0.5; actInner(s, owner.id, { type: 'decideLoan', loanId: l.id, accept: good ? '1' : '' }); did.push({ t: 'decided loan applications' }); }); }
      else if (o.kind === 'insurer') { o.healthPremium = Math.max(o.healthPremium, r0(26000 * C.cpi / 100)); }
      else if (o.kind === 'realestate') Object.values(s.houses).forEach((h) => { if (h.owner === o.id && h.ready && !h.tenant) h.rent = r0(marketRent(s, h)); });
      // hire the best applicant for each open vacancy
      const seen = {}; Object.values(s.apps).filter((a) => a.status === 'pending' && s.jobs[a.jobId] && s.jobs[a.jobId].orgId === o.id && a.interview != null)
        .sort((a, b) => competence(s.players[b.pid], fitOf(o)) + (b.interview || 0) * 0.3 - competence(s.players[a.pid], fitOf(o)) - (a.interview || 0) * 0.3)
        .forEach((a) => { if (seen[a.jobId] || s.day - a.day < 2) return; seen[a.jobId] = 1; const nm = (s.players[a.pid] || {}).name; const t = s.jobs[a.jobId].title; if (hireApp(s, a)) { did.push({ t: 'hired {n}', p: { n: nm } }); o.owners.forEach((q) => note(s, q, 'Your manager {m} hired {n} as {t} at {o}.', { m: mp.name, n: nm, t, o: o.name }, 'biz')); } });
      if (did.length) o.mgrLast = { d: s.day, a: did.slice(0, 3) };
    });
  }

  // ------------------------------------------------------------------ regular economic decisions for players
  function dlmGap(s) { return Math.max(4, Math.ceil(80000 / dayMs(s))); }
  function bestBank(s, c) { return orgsOf(s, c, (o) => o.kind === 'bank' && o.open).sort((a, b) => b.depRate - a.depRate)[0]; }
  function dilemmaOptions(s, p) {
    const C = s.countries[p.country]; const L = []; const wealth = p.cash + p.deposit;
    const add = (kind, t, prm, opts, def, org) => L.push({ kind, t, p: prm, opts, def, org: org || null });
    const bb = bestBank(s, p.country);
    if (p.cash > 1.2e6 && bb) add('save', 'You have {x} in your wallet. Inflation is {i}% and {b} pays {r}% a year on deposits. What do you do with your savings?', { x: money(p.cash), i: (C.infl * 100).toFixed(1), b: bb.name, r: (bb.depRate * 100).toFixed(1) }, [{ k: 'deposit', l: 'Deposit half in {b}', p: { b: bb.name } }, { k: 'spend', l: 'Spend some on a better life' }, { k: 'keep', l: 'Keep it as cash' }], 'keep');
    if ((C.prices.food / MARKETS.food.p0 > 1.12 || C.infl > 0.09) && p.food !== 'skip') add('food', 'Food prices are {x}% above normal. Your household spends more every day. What do you do?', { x: Math.round((C.prices.food / MARKETS.food.p0 - 1) * 100) }, [{ k: 'cheap', l: 'Switch to cheaper food' }, { k: 'keep', l: 'Keep eating as now' }, { k: 'transport', l: 'Walk to save transport money instead' }], 'keep');
    const ins = orgsOf(s, p.country, (o) => o.kind === 'insurer').sort((a, b) => a.healthPremium - b.healthPremium)[0];
    if (!p.healthPolicy && ins && wealth > 400000) add('health', 'You have no health insurance. {o} offers cover for {x} a month and pays 80% of hospital bills. Buy cover?', { o: ins.name, x: money(ins.healthPremium) }, [{ k: 'buy', l: 'Buy health cover' }, { k: 'skip', l: 'Take the risk' }], 'skip');
    if (wealth > 300000) { const x = r0(clamp(wealth * 0.03, 20000, 400000) / 1000) * 1000; add('family', 'Relatives in the village ask you for {x} to pay school fees and a hospital bill.', { x: money(x), amt: x }, [{ k: 'give', l: 'Send the money' }, { k: 'part', l: 'Send half' }, { k: 'refuse', l: 'Refuse politely' }], 'refuse'); }
    if (wealth > 500000) { const x = r0(clamp(wealth * 0.02, 30000, 500000) / 1000) * 1000; add('wedding', 'A friend\'s wedding committee asks you for a contribution (michango) of {x}. Guests who give are honoured at the wedding.', { x: money(x), amt: x }, [{ k: 'give', l: 'Contribute in full' }, { k: 'part', l: 'Give half' }, { k: 'refuse', l: 'Say you have nothing this month' }], 'refuse'); }
    if (wealth > 200000 && p.job && rng(s) < 0.5) { const x = r0(clamp(wealth * 0.01, 20000, 200000) / 1000) * 1000; add('funeral', 'A colleague lost a parent. The office is collecting a funeral contribution (rambirambi); most people give about {x}.', { x: money(x), amt: x }, [{ k: 'give', l: 'Give {x}', p: { x: money(x) } }, { k: 'refuse', l: 'Give nothing' }], 'refuse'); }
    if (!p.owns.length && !(p.study && !p.study.part)) { const opts = ['farm', 'retail', 'restaurant', 'transport'].filter((k) => IND[k] && wealth >= IND[k].minCap + REG_FEES.sole + 200000); if (opts.length) add('start', 'You have {x}. A friend says small businesses in {c} are doing well. Start your own business?', { x: money(wealth), c: C.name }, opts.slice(0, 2).map((k) => ({ k: 'start:' + k, l: 'Start a {i} business with {m}', p: { i: IND[k].name, m: money(IND[k].minCap) } })).concat([{ k: 'no', l: 'Not now' }]), 'no'); }
    if (!p.edu.awards.length && !p.study && !p.applied) { if (hasSchool(p, 'csee')) add('study', 'Employers prefer workers with a certificate. A Diploma takes 2 years and a student loan can pay the fees.', {}, [{ k: 'study', l: 'Apply to university', tab: 'study' }, { k: 'no', l: 'Keep working' }], 'no'); else if (!schoolOf(p).sec) add('study', 'Without a secondary school certificate you cannot go to university. Evening classes prepare you for the CSEE in about four months.', {}, [{ k: 'study', l: 'Go to the school examinations', tab: 'study' }, { k: 'no', l: 'Keep working' }], 'no'); }
    const better = s.cids.filter((c) => c !== p.country).map((c) => s.countries[c]).filter((X) => X.labour.minWage / X.fx > C.labour.minWage / C.fx * 1.25)[0];
    if (better && !Object.values(s.loans).some((l) => l.btype === 'player' && l.bid === p.id && ['active', 'default'].includes(l.status))) add('move', 'Wages in {c} are much higher than at home once converted. Many people are emigrating. Will you consider it?', { c: better.name }, [{ k: 'look', l: 'Look at moving', tab: 'life' }, { k: 'stay', l: 'Stay at home' }], 'stay');
    p.owns.map((id) => s.orgs[id]).filter((o) => o && o.open && !o.autoRun).forEach((o) => {
      if (o.kind === 'firm' && o.market !== 'minerals') {
        const sold = Math.max(0.1, o.lastSold || 0);
        if (o.inv > sold * 12) add('stock', '{o} has {d} days of unsold stock. Goods are piling up.', { o: o.name, d: Math.round(o.inv / sold) }, [{ k: 'cut', l: 'Cut the price by 10%' }, { k: 'fewer', l: 'Reduce casual workers' }, { k: 'keep', l: 'Wait and see' }], 'keep', o.id);
        else if (o.lastSold > 0 && o.inv < sold * 2) add('sellout', '{o} is selling out: customers want more than you produce.', { o: o.name }, [{ k: 'raise', l: 'Raise the price by 8%' }, { k: 'expand', l: 'Hire 3 more casual workers' }].concat(o.cash > 1.5e6 ? [{ k: 'invest', l: 'Buy equipment with 20% of cash' }] : []).concat([{ k: 'keep', l: 'No change' }]), 'keep', o.id);
      }
      const st = o.staff.filter((e) => !o.owners.includes(e.pid));
      if (st.length) add('payrise', 'Staff at {o} ask for a 10% pay rise because prices are rising.', { o: o.name }, [{ k: 'accept', l: 'Give the rise' }, { k: 'refuse', l: 'Refuse' }], 'refuse', o.id);
      if (o.cash > 10e6) add('cash', '{o} has {x} in cash. What should the company do with it?', { o: o.name, x: money(o.cash) }, [{ k: 'dividend', l: 'Pay owners a dividend (20%)' }].concat(o.kind === 'firm' ? [{ k: 'invest', l: 'Buy equipment (25%)' }] : []).concat([{ k: 'keep', l: 'Keep it in the company' }]), 'keep', o.id);
      const due = o.dues.reduce((a, d) => a + d.amount, 0) + o.penalties;
      if (due > 0 && o.cash < due) add('tax', '{o} owes {x} in taxes but has only {c} in cash.', { o: o.name, x: money(due), c: money(o.cash) }, [{ k: 'fund', l: 'Put in my own money' }, { k: 'loan', l: 'Borrow from the bank' }, { k: 'wait', l: 'Wait (penalties grow)' }], 'wait', o.id);
      if (!mgrOf(s, o) && (p.job || p.owns.length > 1 || p.study) && !Object.values(s.jobs).some((j) => j.orgId === o.id && j.open && j.role === 'manager')) add('manager', 'You are busy and {o} needs daily attention. Hire a general manager who can run it for you?', { o: o.name }, [{ k: 'agency', l: 'Ask for an AI manager (starts in 3 days if no player is hired)' }, { k: 'post', l: 'Advertise the job to other players' }, { k: 'no', l: 'I will run it myself' }], 'no', o.id);
    });
    return L;
  }
  function dilemmasDaily(s) {
    if (s.phase !== 'running') return; const gap = dlmGap(s);
    Object.values(s.players).forEach((p) => {
      if (p.isBot || p.removed || p.jail > 0 || p.moving || p.rest) return;
      if (p.dilemma && s.day > p.dilemma.due) { const d = p.dilemma; const r = resolveDilemma(s, p, d, d.def); note(s, p.id, 'You did not decide in time, so nothing was done for you.', null, 'info'); if (r && r.msg) note(s, p.id, r.msg, r.p, 'info'); p.dilemma = null; p.dlmNext = s.day + gap; }
      if (p.dilemma) return;
      if (p.dlmNext == null) p.dlmNext = s.day + Math.ceil(gap / 2) + (p.id.length % 3);
      if (s.day < p.dlmNext) return;
      const recent = p.dlmRecent || []; let L = dilemmaOptions(s, p).filter((x) => !recent.includes(x.kind)); if (!L.length) L = dilemmaOptions(s, p).filter((x) => x.kind !== p.dlmLast); if (!L.length) { p.dlmNext = s.day + gap; return; }
      const biz = L.filter((x) => x.org); const pk = biz.length && rng(s) < 0.6 ? pick(s, biz) : pick(s, L);
      p.dilemma = Object.assign({ id: nid(s, 'q'), day: s.day, due: s.day + Math.max(3, Math.ceil(gap * 1.5)) }, pk); p.dlmLast = pk.kind; p.dlmRecent = recent.concat([pk.kind]).slice(-3);
    });
  }
  const T0 = (r) => (r && r.msg ? (r.p ? r.msg.replace(/\{(\w+)\}/g, (m, k) => (r.p[k] != null ? r.p[k] : m)) : r.msg) : '');
  function resolveDilemma(s, p, d, k) {
    const C = s.countries[p.country]; const o = d.org ? s.orgs[d.org] : null;
    const A = (a) => actInner(s, p.id, a);
    if (d.org && (!o || !o.open)) return ok('The company is closed.');
    switch (d.kind) {
      case 'save': if (k === 'deposit') { const b = bestBank(s, p.country); return A({ type: 'deposit', bankId: b.id, amount: r0(p.cash / 2) }); } if (k === 'spend') { const x = r0(p.cash * 0.1); pay(s, p, x); demandAdd(s, p.country, 'hospitality', x * 0.6); demandAdd(s, p.country, 'goods', x * 0.4); p.wellbeing = clamp(p.wellbeing + 6, 0, 100); return ok('You spent {x} on a better life. Wellbeing rises.', { x: money(x) }); } return ok('You keep your money as cash. Inflation reduces its value.');
      case 'food': if (k === 'cheap') { p.food = 'cheap'; return ok('You switched to cheaper food. Your health may suffer over time.'); } if (k === 'transport') { p.transport = 'walk'; return ok('You now walk to save money.'); } return ok('You keep your current food.');
      case 'health': if (k === 'buy') { const ins = orgsOf(s, p.country, (x) => x.kind === 'insurer').sort((a, b) => a.healthPremium - b.healthPremium)[0]; return ins ? A({ type: 'buyHealth', insurerId: ins.id }) : no('No insurer'); } return ok('You stay uninsured.');
      case 'wedding': case 'funeral': { const x = k === 'give' ? d.p.amt : k === 'part' ? r0(d.p.amt / 2) : 0; p.helpAsk = (p.helpAsk || 0) + 1; if (x) { const paid = pay(s, p, x); p.helpYes = (p.helpYes || 0) + (k === 'give' ? 1 : 0.6); p.given = (p.given || 0) + paid; demandAdd(s, p.country, d.kind === 'wedding' ? 'hospitality' : 'food', paid * 0.7); demandAdd(s, p.country, 'transport', paid * 0.3); p.wellbeing = clamp(p.wellbeing + (k === 'give' ? 5 : 2), 0, 100); return ok(d.kind === 'wedding' ? 'You contributed {x}. Your name was read out with thanks at the wedding.' : 'You gave {x}. The family thanked the office for standing with them.', { x: money(paid) }); } p.wellbeing = clamp(p.wellbeing - 3, 0, 100); return ok(d.kind === 'wedding' ? 'You gave nothing. People noticed your name was missing from the list.' : 'You gave nothing. Some colleagues are cold towards you.'); }
      case 'family': { const x = k === 'give' ? d.p.amt : k === 'part' ? r0(d.p.amt / 2) : 0; p.helpAsk = (p.helpAsk || 0) + 1; if (x) { const paid = pay(s, p, x); p.helpYes = (p.helpYes || 0) + (k === 'give' ? 1 : 0.6); p.given = (p.given || 0) + paid; p.givenFam = (p.givenFam || 0) + paid; demandAdd(s, p.country, 'food', paid * 0.6); demandAdd(s, p.country, 'retail', paid * 0.4); p.wellbeing = clamp(p.wellbeing + (k === 'give' ? 6 : 3), 0, 100); return ok('You sent {x} to your relatives. Your family is grateful.', { x: money(paid) }); } p.wellbeing = clamp(p.wellbeing - 4, 0, 100); return ok('You refused. Your relatives are disappointed.'); }
      case 'start': if (k.startsWith('start:')) { const ind = k.slice(6); if (!IND[ind]) return no('Unknown'); return A({ type: 'startOrg', ind, legal: 'sole', name: (freeNames(s, ind, p.country)[0] || ''), capital: IND[ind].minCap }); } return ok('You decided not to start a business now.');
      case 'study': return ok(k === 'study' ? 'Open the Study tab to choose a programme and take the entrance test.' : 'You keep working.');
      case 'move': return ok(k === 'look' ? 'The Life tab shows the costs of moving to each country.' : 'You stay at home.');
      case 'stock': if (k === 'cut') return A({ type: 'setPrice', orgId: o.id, price: r0(o.price * 0.9) }); if (k === 'fewer') return A({ type: 'setCasual', orgId: o.id, count: Math.floor(o.casual / 2) }); return ok('You wait and see.');
      case 'sellout': if (k === 'raise') return A({ type: 'setPrice', orgId: o.id, price: r0(o.price * 1.08) }); if (k === 'expand') return A({ type: 'setCasual', orgId: o.id, count: o.casual + 3 }); if (k === 'invest') return A({ type: 'invest', orgId: o.id, amount: r0(o.cash * 0.2) }); return ok('No change.');
      case 'payrise': if (k === 'accept') { o.staff.forEach((e) => { if (!o.owners.includes(e.pid)) e.wage = r0(e.wage * 1.1); }); return ok('Staff at {o} got a 10% rise.', { o: o.name }); } { const st = o.staff.filter((e) => !o.owners.includes(e.pid)); if (st.length && rng(s) < 0.35) { const e = pick(s, st); const nm = (s.players[e.pid] || {}).name; release(s, e.pid, 'You resigned from {o} after a pay rise was refused.', { o: o.name }); return ok('{n} resigned after you refused the pay rise.', { n: nm }); } return ok('You refused. Staff are unhappy but stay.'); }
      case 'cash': if (k === 'dividend') return A({ type: 'dividend', orgId: o.id, amount: r0(o.cash * 0.2) }); if (k === 'invest') return A({ type: 'invest', orgId: o.id, amount: r0(o.cash * 0.25) }); return ok('The cash stays in the company.');
      case 'tax': { const due = o.dues.reduce((a, x) => a + x.amount, 0) + o.penalties; if (k === 'fund') { const r = A({ type: 'fund', orgId: o.id, amount: r0(Math.min(p.cash, due - o.cash + 10000)) }); A({ type: 'payTax', orgId: o.id }); return r; } if (k === 'loan') { const b = bestBank(s, p.country); return A({ type: 'applyLoan', orgId: o.id, bankId: b ? b.id : 'B' + p.country, amount: r0(Math.max(1e6, due * 1.5)), months: 12, purpose: 'Taxes and working capital' }); } return ok('Penalties and interest keep growing.'); }
      case 'manager': if (k === 'agency') return A({ type: 'hireManager', orgId: o.id, autoRun: '1' }); if (k === 'post') return A({ type: 'postJob', orgId: o.id, role: 'manager', wage: mktWage(C, 2), minLevel: 2, field: 'bus' }); return ok('You run the company yourself.');
    }
    return ok('Noted');
  }

  // ------------------------------------------------------------------ securities exchange (DSE): shares, bonds, forex, futures, options, predictions
  const BROKER = 0.01, SPREAD = 0.005, SHARES = 1000000;
  const UNDER = { food: { name: 'Maize (food price index)', vol: 0.35 }, energy: { name: 'Fuel (energy price index)', vol: 0.45 }, usd: { name: 'US dollar exchange rate', vol: 0.15 }, gold: { name: 'Gold (world price)', vol: 0.3 } };
  const BONDS = { tbill: { name: '91-day Treasury bill', days: 91, add: 0.005 }, bond2: { name: '2-year Treasury bond', days: 720, add: 0 }, bond5: { name: '5-year Treasury bond', days: 1800, add: 0.012 } };
  function mkt(s, c) { if (!s.mk) s.mk = {}; return s.mk[c] || (s.mk[c] = { listed: {}, preds: [], idx: 1000, idxBase: null, hist: [] }); }
  const portOf = (h) => h.port || (h.port = { sh: {}, bonds: [], fx: {}, fut: [], opt: [], bets: [] });
  function holderOf(s, p, a) { if (a && a.as) { const o = s.orgs[a.as]; if (!o || !canManage(p, o) || o.kind === 'inst') return null; return { h: o, c: o.country, org: o, pay: (x) => { if (o.cash < x) return 0; o.cash -= x; return x; }, get: (x) => { o.cash += x; }, cash: () => o.cash }; } return { h: p, c: p.country, org: null, pay: (x) => (p.cash + p.deposit >= x ? pay(s, p, x) : 0), get: (x) => { p.cash += x; p.incomeM += 0; }, cash: () => p.cash + p.deposit }; }
  function orgEquity(s, o) { const C = s.countries[o.country]; let v; if (o.kind === 'bank') { let lo = 0; for (const l of Object.values(s.loans)) if (l.bankId === o.id && l.status === 'active') lo += l.balance; v = o.cash + lo - bankDeposits(s, o.id) - (o.cbDebt || 0); } else v = o.cash + (o.K || 0) * 1e6 * C.prices.construction / MARKETS.construction.p0 + (o.inv || 0) * (o.price || 0) - debtOf(s, 'org', o.id) - (o.penalties || 0); return v + portValue(s, o, o.country); }
  function fairPrice(s, o) { const eq = Math.max(0, orgEquity(s, o)); const earn = Math.max(0, (o.lastProfitM || 0) * 12 * 7); return Math.max(10, (earn > 0 ? 0.55 * eq + 0.45 * earn : 0.8 * eq) / SHARES); }
  function spot(s, c, u) { const C = s.countries[c]; if (u === 'food') return C.prices.food; if (u === 'energy') return C.prices.energy; if (u === 'usd') return C.fx; if (u === 'gold') return r0(3800000 * (s.world.price || 1) * C.fx / FX0); if (u && u.startsWith('sh:')) { const L = mkt(s, c).listed[u.slice(3)]; return L ? L.price : 0; } return 0; }
  const normCdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)); const d = 0.3989423 * Math.exp(-x * x / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
  function optPrice(S, K, T, vol, call) { if (T <= 0) return Math.max(0, call ? S - K : K - S); const v = vol * Math.sqrt(T); const d1 = (Math.log(S / K) + v * v / 2) / v, d2 = d1 - v; return call ? S * normCdf(d1) - K * normCdf(d2) : K * normCdf(-d2) - S * normCdf(-d1); }
  const volOf = (u) => (UNDER[u] ? UNDER[u].vol : 0.4);
  function listOrg(s, o, pct) {
    const M = mkt(s, o.country); const price = r0(fairPrice(s, o) * 100) / 100; const fl = Math.round(SHARES * pct);
    M.listed[o.id] = { id: o.id, price, prev: price, open: price, shares: SHARES, float: fl, treasury: o.system || o.foreign || !o.owners.length ? 0 : fl, held: 0, flow: 0, day: s.day, hist: [price] };
    return M.listed[o.id];
  }
  function portValue(s, h, c) {
    const P = h.port; if (!P) return 0; let v = 0;
    Object.keys(P.sh).forEach((oid) => { const o = s.orgs[oid]; if (!o) return; const L = mkt(s, o.country).listed[oid]; if (L) v += L.price * P.sh[oid] * xr(s, o.country, c); });
    P.bonds.forEach((b) => { v += bondValue(s, b) * xr(s, b.c, c); });
    Object.keys(P.fx).forEach((k) => { v += fxValue(s, k, P.fx[k], c); });
    P.fut.forEach((f) => { v += Math.max(0, f.margin + futPnl(s, f)) * xr(s, f.c, c); });
    P.opt.forEach((o) => { v += optValue(s, o) * xr(s, o.c, c); });
    P.bets.forEach((b) => { v += b.stake * xr(s, b.c, c); });
    return v;
  }
  function fxValue(s, k, amt, c) { if (k === 'USD') return amt * s.countries[c].fx; return s.countries[k] ? amt * xr(s, k, c) : 0; }
  function bondValue(s, b) { const C = s.countries[b.c]; const cur = C.bot.rate + BONDS[b.type].add + (b.type === 'tbill' ? 0 : (C.bondRate || C.bot.rate + 0.03) - C.bot.rate); const yrs = Math.max(0, (b.mat - s.day) / YEAR); return b.face * clamp(1 + (b.rate - cur) * yrs, 0.7, 1.3); }
  function futPnl(s, f) { return f.units * (spot(s, f.c, f.u) - f.p0) * (f.side === 'long' ? 1 : -1); }
  function optValue(s, o) { const S = spot(s, o.c, o.u); return o.units * optPrice(S, o.K, Math.max(0, o.exp - s.day) / YEAR, volOf(o.u), o.call); }
  const predQs = {
    infl: { t: 'Will inflation in {c} be above {x}% in 30 days?', m: (s, c) => s.countries[c].infl * 100 },
    rate: { t: 'Will the central bank rate in {c} be higher than {x}% in 30 days?', m: (s, c) => s.countries[c].bot.rate * 100 },
    idx: { t: 'Will the share index in {c} be above {x} in 30 days?', m: (s, c) => mkt(s, c).idx },
    food: { t: 'Will the food price index in {c} be above {x} in 30 days?', m: (s, c) => s.countries[c].prices.food },
    usd: { t: 'Will one US dollar cost more than {x} {cur} in 30 days?', m: (s, c) => s.countries[c].fx },
    unemp: { t: 'Will unemployment in {c} be below {x}% in 30 days?', m: (s, c) => (s.countries[c].last.unemp || 0) * 100, below: true },
  };
  function marketsDaily(s, monthEnd) {
    if (s.phase !== 'running') return;
    s.cids.forEach((c) => {
      const M = mkt(s, c); const C = s.countries[c];
      // listing: large firms, banks and insurers that are limited companies, and the state firms
      if (s.day % 30 === 1 || M.idxBase == null) orgsOf(s, c, (o) => o.open && o.kind !== 'inst' && !M.listed[o.id] && (o.system || o.foreign || (o.legal === 'limited' && !o.owners.some((q) => s.players[q] && !s.players[q].isBot) && (o.K || 0) >= 8))).slice(0, 12 - Object.keys(M.listed).length).forEach((o) => listOrg(s, o, o.system || o.foreign ? 0.3 : 0.3));
      let cap = 0, cap0 = 0;
      Object.values(M.listed).forEach((L) => {
        const o = s.orgs[L.id]; if (!o || !o.open) { delist(s, c, L.id); return; }
        const fair = fairPrice(s, o); const flow = clamp(L.flow / Math.max(1, L.price * L.shares) * 8, -0.06, 0.06); L.flow = 0;
        let drift = 0.03 * Math.log(fair / L.price) + flow + (C.shocks.recession ? -0.002 : 0) + (C.shocks.scandal ? -0.0015 : 0) + (C.shocks.stockcrash ? -0.004 : 0) + (C.shocks.tradedeal || C.shocks.exportboom ? 0.001 : 0);
        L.prev = L.price; L.vol = L.volT || 0; L.volT = 0; L.price = Math.max(1, r0(clamp(L.price * Math.exp(drift + 0.012 * gauss(s)), L.prev * 0.9, L.prev * 1.1) * 100) / 100); L.limit = L.price >= L.prev * 1.0999 ? 'up' : L.price <= L.prev * 0.9001 ? 'down' : null;
        if (s.day % 5 === 0) { L.hist.push(L.price); if (L.hist.length > 24) L.hist.shift(); }
        // the public buys the remaining shares of a new listing over time, which pays the company
        if (L.treasury > 0 && L.price <= fair * 1.15 && rng(s) < 0.5) { const q = Math.min(L.treasury, Math.ceil(L.float * 0.02)); L.treasury -= q; o.cash += q * L.price * (1 - BROKER); }
        cap += L.price * L.shares; cap0 += L.open * L.shares;
      });
      if (M.idxBase == null && cap0 > 0) M.idxBase = cap0;
      if (M.idxBase) M.idx = +(1000 * cap / M.idxBase * (M.idxAdj || 1)).toFixed(1);
      // dividends to public shareholders every month
      if (monthEnd) Object.values(M.listed).forEach((L) => { const o = s.orgs[L.id]; if (!o || (o.lastProfitM || 0) <= 0) return; const pubShares = Math.max(0, L.float - L.treasury); if (!pubShares) return; let dps = (o.lastProfitM * 0.3) / L.shares; if (!o.system && !o.foreign) dps = Math.min(dps, Math.max(0, o.cash) * 0.3 / pubShares); if (dps <= 0) return; if (!o.system && !o.foreign) o.cash -= dps * pubShares; Object.values(s.players).concat(Object.values(s.orgs)).forEach((h) => { const q = h.port && h.port.sh[L.id]; if (!q) return; const x = dps * q * xr(s, c, h.country || c); h.cash += x; if (!h.kind) note(s, h.id, 'Dividend from {o}: {x}.', { o: o.name, x: money(x) }, 'money'); }); });
      if (s.day % 5 === 0) { M.hist.push(M.idx); if (M.hist.length > 36) M.hist.shift(); }
      // prediction questions
      M.preds.forEach((q) => { if (!q.done && s.day >= q.end) resolvePred(s, c, q); });
      M.preds = M.preds.filter((q) => !q.done || s.day - q.end < 30);
      if (M.preds.filter((q) => !q.done).length < 3 && (s.day % 10 === 0)) { const k = pick(s, Object.keys(predQs).filter((x) => !M.preds.some((q) => !q.done && q.k === x) && (x !== 'idx' || Object.keys(M.listed).length) && (x !== 'usd' || true))); if (k) { const m = predQs[k].m(s, c); const x = k === 'idx' || k === 'food' || k === 'usd' ? r0(m) : +m.toFixed(1); M.preds.push({ id: nid(s, 'pr'), k, x, start: s.day, end: s.day + 30, yes: 0, no: 0, done: false }); } }
    });
    // futures margin calls, expiry of futures, options and bonds
    const holders = Object.values(s.players).concat(Object.values(s.orgs));
    holders.forEach((h) => {
      const P = h.port; if (!P) return; const isOrg = !!h.kind; const give = (x, c) => { const v = x * xr(s, c, h.country || c); h.cash += v; return v; };
      P.fut = P.fut.filter((f) => { const pnl = futPnl(s, f); if (f.margin + pnl <= f.margin * 0.1) { if (!isOrg) note(s, h.id, 'Margin call: your {u} futures position was closed. You lost your margin.', { u: UNDER[f.u] ? UNDER[f.u].name : f.u }, 'money'); journal(s, h, { k: 'futMargin', ok: true, m: 'Margin call: your {u} futures position was closed. You lost your margin.', p: { u: UNDER[f.u] ? UNDER[f.u].name : f.u }, flow: 0, pl: -(f.margin + f.N * 0.003) }); return false; } if (s.day >= f.exp) { const v = give(Math.max(0, f.margin + pnl), f.c); if (!isOrg) note(s, h.id, 'Your {u} futures expired: you received {x} (profit {p}).', { u: UNDER[f.u] ? UNDER[f.u].name : f.u, x: money(v), p: money(pnl) }, 'money'); journal(s, h, { k: 'futExpire', ok: true, m: 'Your {u} futures expired: you received {x} (profit {p}).', p: { u: UNDER[f.u] ? UNDER[f.u].name : f.u, x: money(v), p: money(pnl) }, flow: v, pl: v - f.margin - f.N * 0.003 }); return false; } return true; });
      P.opt = P.opt.filter((o) => { if (s.day < o.exp) return true; const S = spot(s, o.c, o.u); const pay0 = o.units * Math.max(0, o.call ? S - o.K : o.K - S); const v = pay0 > 0 ? give(pay0, o.c) : 0; if (!isOrg) note(s, h.id, v > 0 ? 'Your option was exercised: you received {x}.' : 'Your option expired worthless.', { x: money(v) }, 'money'); journal(s, h, { k: 'optExpire', ok: true, m: v > 0 ? 'Your option was exercised: you received {x}.' : 'Your option expired worthless.', p: { x: money(v) }, flow: v, pl: v - o.paid }); return false; });
      P.bonds = P.bonds.filter((b) => { const G = s.countries[b.c].gov; if (b.type !== 'tbill' && monthEnd) { const cpn = b.face * b.rate / 12; govOut(s, b.c, cpn, 'Interest on public debt'); b.cpn = (b.cpn || 0) + give(cpn, b.c); } if (s.day < b.mat) return true; const amt = b.type === 'tbill' ? b.face * (1 + b.rate * BONDS.tbill.days / YEAR) : b.face; govOut(s, b.c, amt - b.face, 'Interest on public debt'); G.cash -= b.face; G.debt = Math.max(0, G.debt - b.face); const v = give(amt, b.c); if (!isOrg) note(s, h.id, 'Your {b} matured: you received {x}.', { b: BONDS[b.type].name, x: money(v) }, 'money'); journal(s, h, { k: 'bondMature', ok: true, m: 'Your {b} matured: you received {x}.', p: { b: BONDS[b.type].name, x: money(v) }, flow: v, pl: v - b.face + (b.cpn || 0) }); return false; });
    });
    // companies that invest automatically put part of last month's profit into equipment or Treasury bills
    if (monthEnd) Object.values(s.orgs).forEach((o) => { if (!o.open || !o.autoInvest || (o.lastProfitM || 0) <= 0) return; const owner = s.players[o.owners[0]]; if (!owner) return; const x = r0(o.lastProfitM * o.autoInvest); if (x < 50000 || x > o.cash) return; const r = o.autoInvestTo === 'bonds' ? MKT_ACTIONS.bondBuy(s, owner, { as: o.id, btype: 'tbill', amount: x }) : o.kind === 'firm' ? ACTIONS.invest(s, owner, { orgId: o.id, amount: x }, s.countries[o.country]) : null; if (r && r.ok) o.owners.forEach((q) => note(s, q, 'Automatic investment at {o}: {x} into {t}.', { o: o.name, x: money(x), t: o.autoInvestTo === 'bonds' ? 'Treasury bills' : 'equipment' }, 'biz')); });
    // AI citizens invest part of their savings
    if (monthEnd) Object.values(s.players).forEach((p) => { if (!p.isBot || p.cash + p.deposit < 3e6 || rng(s) > 0.25) return; const M = mkt(s, p.country); const Ls = Object.values(M.listed); const x = r0((p.cash + p.deposit) * 0.08); if (Ls.length && rng(s) < 0.6) { const L = pick(s, Ls); const q = Math.floor(x / (L.price * (1 + SPREAD + BROKER))); if (q > 0) MKT_ACTIONS.dseBuy(s, p, { orgId: L.id, qty: q }, s.countries[p.country]); } else MKT_ACTIONS.bondBuy(s, p, { btype: pick(s, ['tbill', 'bond2']), amount: x }, s.countries[p.country]); });
  }
  function gauss(s) { return Math.sqrt(-2 * Math.log(Math.max(1e-9, rng(s)))) * Math.cos(2 * Math.PI * rng(s)); }
  function delist(s, c, oid) {
    const M = mkt(s, c); const o = s.orgs[oid]; delete M.listed[oid];
    Object.values(s.players).concat(Object.values(s.orgs)).forEach((h) => { if (h.port && h.port.sh[oid]) { delete h.port.sh[oid]; if (!h.kind) note(s, h.id, '{o} closed and was removed from the stock exchange. Your shares are worthless.', { o: o ? o.name : '' }, 'money'); } });
  }
  function resolvePred(s, c, q) {
    q.done = true; const m = predQs[q.k].m(s, c); const yes = predQs[q.k].below ? m < q.x : m > q.x; q.result = yes ? 'yes' : 'no'; q.final = +(+m).toFixed(1);
    Object.values(s.players).forEach((p) => { const P = p.port; if (!P) return; P.bets = P.bets.filter((b) => { if (b.q !== q.id) return true; if (b.side === q.result) { const x = b.stake * b.odds; p.cash += x * xr(s, c, p.country); note(s, p.id, 'Your prediction was right! You won {x}.', { x: money(x) }, 'money'); p.predWins = (p.predWins || 0) + 1; journal(s, p, { k: 'predWin', ok: true, m: 'Your prediction was right! You won {x}.', p: { x: money(x) }, flow: x, pl: x - b.stake }); } else { note(s, p.id, 'Your prediction was wrong. You lost {x}.', { x: money(b.stake) }, 'money'); journal(s, p, { k: 'predLose', ok: true, m: 'Your prediction was wrong. You lost {x}.', p: { x: money(b.stake) }, flow: 0, pl: -b.stake }); } return false; }); });
  }
  const MKT_ACTIONS = {
    dseBuy(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const o = s.orgs[a.orgId]; const M = o && mkt(s, o.country); const L = M && M.listed[a.orgId]; if (!L) return no('Choose a listed company');
      if (o.country !== H.c) return no('You can only trade on the exchange of the country where you live.');
      const q = Math.floor(num(a.qty)); if (q <= 0) return no('Enter the number of shares');
      const owned = Object.values(s.players).concat(Object.values(s.orgs)).reduce((t, h) => t + ((h.port && h.port.sh[L.id]) || 0), 0); if (owned + q > L.float) return no('Only {n} shares are available to the public.', { n: fmtN(L.float - owned) });
      if (H.org && H.org.id === L.id) return no('A company cannot buy its own shares here.');
      const imp = Math.min(0.08, 0.5 * q / Math.max(1, L.float)); const cost = L.price * q * (1 + SPREAD + imp); const fee = cost * BROKER; if (H.pay(cost + fee) < cost + fee - 1) return no('Not enough money: {x} needed including the 1% brokerage fee.', { x: money(cost + fee) });
      govIn(s, o.country, fee * 0.2, 'Capital markets fees'); demandAdd(s, o.country, 'professional', fee * 0.8);
      if (L.treasury > 0) { const t = Math.min(L.treasury, q); L.treasury -= t; o.cash += t * L.price; }
      L.flow += L.price * q; L.volT = (L.volT || 0) + q; const P = portOf(H.h); P.sh[L.id] = (P.sh[L.id] || 0) + q;
      return ok('Bought {n} shares of {o} at {p} each (fee {f}).', { n: fmtN(q), o: o.name, p: money(cost / q), f: money(fee) });
    },
    dseSell(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const o = s.orgs[a.orgId]; const L = o && mkt(s, o.country).listed[a.orgId]; if (!L) return no('Choose a listed company');
      const P = portOf(H.h); const have = P.sh[L.id] || 0; const q = Math.min(have, Math.floor(num(a.qty)) || have); if (q <= 0) return no('You have no shares of this company');
      const imp = Math.min(0.08, 0.5 * q / Math.max(1, L.float)); const got = L.price * q * (1 - SPREAD - imp) * (1 - BROKER); L.volT = (L.volT || 0) + q; P.sh[L.id] = have - q; if (!P.sh[L.id]) delete P.sh[L.id]; L.flow -= L.price * q; H.get(got * xr(s, o.country, H.c));
      return ok('Sold {n} shares of {o} for {x}.', { n: fmtN(q), o: o.name, x: money(got) });
    },
    ipo(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id)) return no('Only owners can list a company'); if (o.legal !== 'limited') return no('Only limited companies can be listed on the stock exchange.');
      const M = mkt(s, o.country); if (M.listed[o.id]) return no('Already listed'); if (s.day - (o.createdDay || 0) < 60) return no('A company must trade for at least 60 days before listing.');
      if (orgEquity(s, o) <= 0) return no('The company must have positive equity to list.');
      const pct = clamp(numf(a.pct) / 100 || 0.25, 0.1, 0.49); const fee = r0(orgEquity(s, o) * 0.005); if (o.cash < fee) return no('The listing fee is {x}.', { x: money(fee) }); o.cash -= fee; govIn(s, o.country, fee, 'Capital markets fees');
      const L = listOrg(s, o, pct); news(s, o.country, 'IPO: {o} lists {p}% of its shares on the stock exchange at {x} per share', { o: o.name, p: Math.round(pct * 100), x: money(L.price) }, 'biz');
      return ok('{o} is listed. {n} new shares are offered to investors at {x}; the company receives the money as they are bought.', { o: o.name, n: fmtN(L.float), x: money(L.price) });
    },
    bondBuy(s, p, a, C) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const B = BONDS[a.btype]; if (!B) return no('Choose a government security'); const x = num(a.amount); if (x < 100000) return no('Minimum investment is {x}.', { x: money(100000) });
      const Cc = s.countries[H.c]; if (H.pay(x) < x - 1) return no('Not enough money');
      const rate = Cc.bot.rate + B.add + (a.btype === 'tbill' ? 0 : (Cc.bondRate || Cc.bot.rate + 0.03) - Cc.bot.rate);
      portOf(H.h).bonds.push({ id: nid(s, 'bd'), type: a.btype, c: H.c, face: x, rate, start: s.day, mat: s.day + B.days });
      Cc.gov.cash += x; Cc.gov.debt += x;
      return ok('You lent {x} to the government: {b} at {r}% a year.', { x: money(x), b: B.name, r: (rate * 100).toFixed(1) });
    },
    bondSell(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const P = portOf(H.h); const i = P.bonds.findIndex((b) => b.id === a.bondId); if (i < 0) return no('Not found');
      const b = P.bonds[i]; const v = bondValue(s, b) * 0.995; P.bonds.splice(i, 1); const G = s.countries[b.c].gov; G.cash -= v; G.debt = Math.max(0, G.debt - b.face); H.get(v * xr(s, b.c, H.c));
      return ok('Sold for {x}.', { x: money(v) });
    },
    fxBuy(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const k = a.cur === 'USD' ? 'USD' : s.countries[a.cur] ? a.cur : null; if (!k || k === H.c) return no('Choose a foreign currency');
      const x = num(a.amount); if (x <= 0) return no('Enter an amount'); if (H.pay(x) < x - 1) return no('Not enough money');
      const got = (k === 'USD' ? x / s.countries[H.c].fx : x * xr(s, H.c, k)) * 0.99; const P = portOf(H.h); P.fx[k] = (P.fx[k] || 0) + got;
      return ok('Bought {y} {c}.', { y: fmtN(got, 2), c: k === 'USD' ? 'USD' : s.countries[k].currency });
    },
    fxSell(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const P = portOf(H.h); const k = a.cur; const have = P.fx[k] || 0; if (have <= 0) return no('You hold none of this currency');
      const q = Math.min(have, numf(a.qty) || have); const v = fxValue(s, k, q, H.c) * 0.99; P.fx[k] = have - q; if (P.fx[k] < 0.01) delete P.fx[k]; H.get(v);
      return ok('Exchanged for {x}.', { x: money(v) });
    },
    futOpen(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const u = a.u; if (!UNDER[u] && !(u && u.startsWith('sh:') && mkt(s, H.c).listed[u.slice(3)])) return no('Choose what to trade');
      const N = num(a.amount); if (N < 100000) return no('Minimum contract size is {x}.', { x: money(100000) }); const margin = r0(N * 0.2); const fee = r0(N * 0.003);
      if (H.pay(margin + fee) < margin + fee - 1) return no('You need {x} as margin (20%) plus the fee.', { x: money(margin + fee) });
      const S = spot(s, H.c, u); if (S <= 0) return no('No price available');
      portOf(H.h).fut.push({ id: nid(s, 'ft'), u, c: H.c, side: a.side === 'short' ? 'short' : 'long', units: N / S, p0: S, margin, exp: s.day + 30, N });
      return ok('{s} {u} futures for {x}, expiring in 30 days. Margin {m}.', { s: a.side === 'short' ? 'Short (sell)' : 'Long (buy)', u: UNDER[u] ? UNDER[u].name : (s.orgs[u.slice(3)] || {}).name, x: money(N), m: money(margin) });
    },
    futClose(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const P = portOf(H.h); const i = P.fut.findIndex((f) => f.id === a.posId); if (i < 0) return no('Not found');
      const f = P.fut[i]; const pnl = futPnl(s, f); P.fut.splice(i, 1); const v = Math.max(0, f.margin + pnl - f.N * 0.003); H.get(v * xr(s, f.c, H.c));
      return ok('Position closed: profit {p}, you received {x}.', { p: money(pnl), x: money(v) });
    },
    optBuy(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const u = a.u; if (!UNDER[u] && !(u && u.startsWith('sh:') && mkt(s, H.c).listed[u.slice(3)])) return no('Choose what to trade');
      const call = a.kind !== 'put'; const S = spot(s, H.c, u); if (S <= 0) return no('No price available'); const K = r0(S * (a.strike === 'otm' ? (call ? 1.1 : 0.9) : 1) * 100) / 100;
      const N = num(a.amount); if (N < 50000) return no('Minimum premium is {x}.', { x: money(50000) }); const unit = optPrice(S, K, 30 / YEAR, volOf(u), call) * 1.03; if (unit <= 0) return no('No price available'); const units = N / unit;
      if (H.pay(N) < N - 1) return no('Not enough money');
      portOf(H.h).opt.push({ id: nid(s, 'op'), u, c: H.c, call, K, units, exp: s.day + 30, paid: N });
      return ok('Bought a {k} option on {u}: strike {x}, expires in 30 days. If the price ends {d} the strike, you gain.', { k: call ? 'call' : 'put', u: UNDER[u] ? UNDER[u].name : (s.orgs[u.slice(3)] || {}).name, x: fmtN(K, 2), d: call ? 'above' : 'below' });
    },
    optSell(s, p, a) {
      const H = holderOf(s, p, a); if (!H) return no('Not allowed'); const P = portOf(H.h); const i = P.opt.findIndex((o) => o.id === a.posId); if (i < 0) return no('Not found');
      const o = P.opt[i]; const v = optValue(s, o) * 0.97; P.opt.splice(i, 1); H.get(v * xr(s, o.c, H.c)); return ok('Option sold for {x}.', { x: money(v) });
    },
    setAutoInvest(s, p, a) { const o = s.orgs[a.orgId]; if (!o || !canManage(p, o)) return no('Not allowed'); const pct = clamp(numf(a.pct) / 100 || 0, 0, 0.8); o.autoInvest = pct; o.autoInvestTo = a.to === 'bonds' ? 'bonds' : 'equipment'; return ok(pct ? 'Each month {o} invests {p}% of its profit in {t}.' : 'Automatic investment is off.', { o: o.name, p: Math.round(pct * 100), t: o.autoInvestTo === 'bonds' ? 'Treasury bills' : 'equipment' }); },
    predBet(s, p, a) {
      const M = mkt(s, p.country); const q = M.preds.find((x) => x.id === a.qId && !x.done); if (!q) return no('This question is closed.'); if (s.day > q.end - 5) return no('Betting closes 5 days before the result.');
      const x = num(a.amount); if (x < 1000) return no('Enter an amount'); const cap = Math.max(100000, wealth(s, p) * 0.2); if (x > cap) return no('Maximum stake is {x}.', { x: money(cap) });
      const side = a.side === 'no' ? 'no' : 'yes'; if (pay(s, p, x) < x - 1) return no('Not enough money'); govIn(s, p.country, x * 0.02, 'Gaming tax');
      q[side] += x; portOf(p).bets.push({ q: q.id, side, stake: x, odds: 1.9, c: p.country });
      return ok('Prediction placed: {s}. If you are right you receive {x}.', { s: side === 'yes' ? 'YES' : 'NO', x: money(x * 1.9) });
    },
  };
  Object.assign(ACTIONS, MKT_ACTIONS);
  // DSE journal: every market decision with its money flow and, when a position is closed, the profit or loss
  function journal(s, h, e) { if (!h || (h.isBot && !h.kind)) return; const L = h.dseLog || (h.dseLog = []); L.push(Object.assign({ d: s.day }, e, { flow: r0(e.flow || 0), pl: e.pl == null ? null : r0(e.pl) })); if (L.length > 300) L.splice(0, L.length - 300); }
  Object.keys(MKT_ACTIONS).forEach((k) => {
    const f = ACTIONS[k]; if (['setAutoInvest', 'ipo'].includes(k)) return;
    ACTIONS[k] = (s, p, a, C) => {
      const H = holderOf(s, p, a); const h = H && H.h; const P = h && portOf(h); const mon = () => (h.kind ? h.cash : h.cash + h.deposit); const before = h ? mon() : 0; let pre = null;
      if (P) { if (k === 'dseSell') pre = { have: P.sh[a.orgId] || 0, cost: (P.cost || {})[a.orgId] || 0 }; if (k === 'fxSell') pre = { have: P.fx[a.cur] || 0, cost: (P.fxc || {})[a.cur] || 0 }; if (k === 'futClose') pre = P.fut.find((x) => x.id === a.posId); if (k === 'optSell') pre = P.opt.find((x) => x.id === a.posId); if (k === 'bondSell') pre = P.bonds.find((x) => x.id === a.bondId); }
      const r = f(s, p, a, C); if (!h || !r.ok) return r; const flow = mon() - before; let pl = null;
      if (k === 'dseBuy') { P.cost = P.cost || {}; P.cost[a.orgId] = (P.cost[a.orgId] || 0) - flow; }
      if (k === 'dseSell' && pre) { const sold = pre.have - (P.sh[a.orgId] || 0); const basis = pre.have ? pre.cost * sold / pre.have : 0; pl = flow - basis; P.cost = P.cost || {}; P.cost[a.orgId] = pre.cost - basis; if (!P.sh[a.orgId]) delete P.cost[a.orgId]; }
      if (k === 'fxBuy') { P.fxc = P.fxc || {}; P.fxc[a.cur === 'USD' ? 'USD' : a.cur] = (P.fxc[a.cur] || 0) - flow; }
      if (k === 'fxSell' && pre) { const sold = pre.have - (P.fx[a.cur] || 0); const basis = pre.have ? pre.cost * sold / pre.have : 0; pl = flow - basis; P.fxc = P.fxc || {}; P.fxc[a.cur] = pre.cost - basis; }
      if (k === 'futClose' && pre) pl = flow - pre.margin - pre.N * 0.003;
      if (k === 'optSell' && pre) pl = flow - pre.paid;
      if (k === 'bondSell' && pre) pl = flow - pre.face + (pre.cpn || 0);
      journal(s, h, { k, ok: true, m: r.msg, p: r.p || null, flow, pl });
      return r;
    };
  });
  // ------------------------------------------------------------------ v4.4 actions
  const realDays = (s, sec) => Math.ceil(sec * 1000 / dayMs(s));
  function gradeA(p, lv) {
    if (p.isBot) return false; const aw = p.edu.awards.filter((x) => !x.forged && x.gpa >= GRADE_A);
    if (aw.some((x) => x.level >= Math.max(1, lv))) return true; if (lv === 0) return (schoolOf(p).csee || 0) >= GRADE_A || aw.length > 0; return false;
  }
  function soePrice(s, o) {
    const C = s.countries[o.country]; const pk = C.prices.construction / MARKETS.construction.p0; let v;
    if (o.kind === 'bank') v = Math.max(0, o.cash - bankDeposits(s, o.id) - (o.cbDebt || 0)) * 0.5 + 20e6;
    else if (o.kind === 'insurer') v = Math.max(0, o.cash) * 0.5 + 10e6;
    else v = (o.K || 0) * 1e6 * pk * 0.6 + (o.inv || 0) * (o.price || 0) * 0.5;
    return r0(Math.max(v, ((IND[o.ind] || {}).minCap || 5e6) * 1.5 * C.cpi / 100) / 1000) * 1000;
  }
  function resetPlayer(s, p) {
    if (p.job) release(s, p.id, null); if (p.cj) { const j = cjList(s)[p.cj]; if (j) j.worker = null; p.cj = null; }
    s._cjI = null; Object.values(cjList(s)).forEach((j) => { if (j.by === p.id && !j.org && j.open) { j.open = false; const w = s.players[j.worker]; if (w) w.cj = null; j.worker = null; } });
    p.owns.slice().forEach((id) => { const o = s.orgs[id]; if (!o || !o.open) return; if (o.owners.length > 1) o.owners = o.owners.filter((x) => x !== p.id); else liquidate(s, o, 'The owner started afresh'); });
    Object.values(s.loans).forEach((l) => { if (l.btype === 'player' && l.bid === p.id && (l.status === 'active' || l.status === 'pending')) { const b = s.orgs[l.bankId]; if (b && l.status === 'active') b.writeOff = (b.writeOff || 0) + l.balance; l.status = 'written off'; l.balance = 0; } });
    if (p.deposit) { const b = s.orgs[p.bankId]; if (b) b.cash -= p.deposit; }
    Object.values(s.houses).forEach((h) => { if (h.ownerType !== 'org' && h.owner === p.id) { if (h.tenant && h.tenant !== 'npc' && h.tenant !== p.id) { const q = s.players[h.tenant]; if (q) leaveHome(s, q); } delete s.houses[h.id]; } });
    leaveHome(s, p); if (p.healthPolicy && s.policies[p.healthPolicy]) s.policies[p.healthPolicy].active = false;
    Object.values(s.offers).forEach((o) => { if (o.pid === p.id && o.status === 'open') o.status = 'expired'; });
    Object.values(s.apps).forEach((a) => { if (a.pid === p.id && a.status === 'pending') a.status = 'withdrawn'; });
    Object.assign(p, { cash: s.cfg.startCash, deposit: 0, bankId: null, status: 'new', decided: false, edu: { level: 0, field: null, gpa: null, awards: [], school: { psle: null, csee: null } }, study: null, applied: null, heslb: 0, job: null, owns: [], member: null, food: 'standard', transport: 'daladala', life: 'standard', home: 'family', health: 85, wellbeing: 60, sick: 0, hospital: false, healthPolicy: null, experience: 0, credit: 1, record: [], crimes: [], bundle: null, autoBundle: false, providerId: null, translatorFee: 0, quiz: null, notes: [], apps: [], spentM: {}, lastSpentM: {}, incomeM: 0, lastIncomeM: 0, moving: null, gig: null, cj: null, gigPlus: false, rest: null, restDays: 0, restM: 0, dilemma: null, veh: {}, assets: {}, port: null, prov: {}, sleep: SLEEP0, flh: [], fl: { i: {}, o: {} }, w0: null, bst: [], bstB: null, stmt: null, jobHist: [], intAcc: 0, autoPay: 0, hospD: 0, resets: (p.resets || 0) + 1 });
    note(s, p.id, 'You started afresh in {c} with {x}.', { c: s.countries[p.country].name, x: money(p.cash) }, 'info');
    log(s, p.country, p.name, 'started afresh');
  }
  const NEW_ACTIONS = {
    setSleep(s, p, a) { const h0 = numf(a.hours); if (!isFinite(h0) || String(a.hours).trim() === '') return no('Choose hours'); const h = clamp(Math.round(h0 * 2) / 2, 0, 24); const e = hoursOk(s, p, { sleep: h }); if (e) return e; p.sleep = h; return ok(h < SLEEP0 ? 'Rest set to {h} hours a day. Less than 8 hours harms your health.' : h > SLEEP0 ? 'Rest set to {h} hours a day. You have less time for work.' : 'Rest set to 8 hours a day: the healthy amount.', { h }); },
    setGigPlus(s, p, a) { if (!a.on) { p.gigPlus = false; return ok('You only do casual work on days without a job.'); } if (!p.job) return no('You have no job: you already do casual work full time.'); const e = hoursOk(s, p, { gigOn: true, gig: gigHours(p.gig || 'vibarua') }); if (e) return e; p.gigPlus = true; return ok('You now do casual work in your free hours as well as your job.'); },
    buyVehicle(s, p, a, C) { const V = VEHICLES[a.kind]; if (!V) return no('Choose a vehicle'); const cost = r0(V.cost * C.prices.goods / MARKETS.goods.p0); if (p.cash + p.deposit < cost) return no('You need {x}.', { x: money(cost) }); pay(s, p, cost); spend(p, 'vehicles', cost); demandAdd(s, p.country, 'goods', cost * 0.6); govIn(s, p.country, cost * 0.25, 'Import duty'); vehOf(p)[a.kind] = (vehOf(p)[a.kind] || 0) + 1; p.decided = true; return ok('You bought a {v} for {x}. Choose it as your transport in the Life tab.', { v: V.name, x: money(cost) }); },
    sellVehicle(s, p, a, C) { const V = VEHICLES[a.kind]; if (!V || !(vehOf(p)[a.kind] > 0)) return no('You do not own this'); if (a.kind === 'moto' && assetUsed(s, p, 'moto') >= vehOf(p).moto) return no('Stop using it for bodaboda work first.'); const val = r0(V.cost * 0.55 * C.prices.goods / MARKETS.goods.p0); vehOf(p)[a.kind] -= 1; p.cash += val; earn(p, 'sales of property', val, true); if (TRANSPORT[p.transport].own === a.kind && !vehOf(p)[a.kind]) p.transport = 'daladala'; return ok('Sold for {x}.', { x: money(val) }); },
    buyAsset(s, p, a, C) { const A = ASSETS[a.kind]; if (!A) return no('Choose equipment'); const cost = r0(A.cost * C.cpi / 100); if (p.cash + p.deposit < cost) return no('You need {x}.', { x: money(cost) }); pay(s, p, cost); spend(p, 'business equipment', cost); demandAdd(s, p.country, 'goods', cost * 0.5); demandAdd(s, p.country, 'retail', cost * 0.5); assetsOf(p)[a.kind] = (assetsOf(p)[a.kind] || 0) + 1; p.decided = true; return ok('You bought: {a}. Work it yourself or advertise for a worker.', { a: A.name }); },
    postCasual(s, p, a, C) {
      const G = GIGS[a.gig]; if (!G) return no('Choose the type of work'); const U = CAS_UNIT[a.gig] || ['units', 10];
      const units = clamp(Math.round(numf(a.units) || U[1]), 1, 10000); const rate = a.rate != null && a.rate !== '' ? num(a.rate) : num(a.wage) / units; const wage = r0(units * rate);
      const minD = r0(C.labour.minWage / MONTH * 0.4); if (!(rate > 0)) return no('Set the pay for each unit.'); if (wage < minD) return no('At the daily target the pay must be at least {x} a day: {u} {n} × rate.', { x: money(minD), u: units, n: U[0] });
      let org = null; if (a.orgId) { org = s.orgs[a.orgId]; if (!canManage(p, org) || org.kind !== 'firm') return no('Not allowed'); if (!(G.emp || []).includes(org.ind)) return no('{o} cannot employ this type of casual worker.', { o: org.name }); }
      else if (G.asset) { if (assetOwned(p, G.asset) - assetUsed(s, p, G.asset) < 1) return no('You need a free {a} for this worker. Buy one first.', { a: (ASSETS[G.asset] || VEHICLES[G.asset]).name }); }
      else if (!(G.emp || []).includes('player')) return no('Only a company in the right industry can advertise this work.');
      const mine = org ? cjIndex(s).byOrg[org.id] || 0 : cjIndex(s).byP[p.id] || 0; if (mine >= 10) return no('You already advertise 10 casual posts.');
      const id = nid(s, 'cj'); const cj = cjList(s)[id] = { id, country: org ? org.country : p.country, by: p.id, org: org ? org.id : null, gig: a.gig, wage, units, rate: +rate.toFixed(2), hours: G.h || 6, worker: null, open: true, day: s.day };
      const I = s._cjI; if (I) { if (org) I.byOrg[org.id] = (I.byOrg[org.id] || 0) + 1; else I.byP[p.id] = (I.byP[p.id] || 0) + 1; (I.free[cj.country] || (I.free[cj.country] = [])).push(cj); }
      return ok('Casual vacancy advertised: {g}, {u} {n} a day at {r} each ({h} hours a day).', { g: G.name, u: units, n: U[0], r: money(rate), h: G.h || 6 });
    },
    closeCasual(s, p, a) { const j = cjList(s)[a.id]; if (!j || !(j.org ? canManage(p, s.orgs[j.org]) : j.by === p.id)) return no('Not allowed'); if (j.worker) { const w = s.players[j.worker]; if (w) { w.cj = null; note(s, w.id, 'Your casual work as {g} was ended by the employer.', { g: GIGS[j.gig].name }, 'job'); } } j.open = false; j.worker = null; s._cjI = null; return ok('Casual post closed'); },
    takeCasual(s, p, a) {
      const j = cjList(s)[a.id]; if (!j || !j.open || j.worker) return no('This casual work is taken'); if (j.country !== p.country) return no('Not in your country'); if (j.by === p.id && !j.org) return no('You advertised this yourself.');
      if (p.study && !p.study.part) return no('Full-time students cannot take jobs.'); if (pupil(p) && !p.halfPay) return no('Pupils in primary and secondary school may not work. To work at half pay, tick "Work at half pay" in the Study tab.'); if (GIGS[j.gig].needSchool && !hasSchool(p, 'csee')) return no('This work needs the secondary school certificate (CSEE).');
      if (p.cj) return no('Leave your current casual work first.');
      const plus = !!p.job; if (plus) { const e = hoursOk(s, p, { gigOn: true, gig: gigHours(j.gig) }); if (e) return e; }
      j.worker = p.id; p.cj = j.id; p.gig = j.gig; if (plus) p.gigPlus = true; p.decided = true; if (!p.job && p.status === 'new') p.status = 'seeking';
      const by = j.org ? s.orgs[j.org] : s.players[j.by]; if (j.org) by.owners.forEach((q) => note(s, q, '{n} took your casual post ({g}) at {o}.', { n: p.name, g: GIGS[j.gig].name, o: by.name }, 'biz')); else note(s, j.by, '{n} took your casual post ({g}).', { n: p.name, g: GIGS[j.gig].name }, 'job');
      return ok('You now work as {g} for {o} at {x} a day.', { g: GIGS[j.gig].name, o: by ? by.name : '', x: money(j.wage) });
    },
    leaveCasual(s, p) { const j = cjList(s)[p.cj]; if (!j) { p.cj = null; return no('You have no casual work'); } j.worker = null; p.cj = null; s._cjI = null; if (j.org) (s.orgs[j.org] || { owners: [] }).owners.forEach((q) => note(s, q, '{n} left a casual post at {o}.', { n: p.name, o: s.orgs[j.org].name }, 'biz')); else note(s, j.by, '{n} left your casual post.', { n: p.name }, 'job'); return ok('You left the casual work.'); },
    setProvider(s, p, a) {
      const m = a.market; if (!PROV_M.includes(m)) return no('Choose a service');
      const pr = p.prov || (p.prov = {}); if (!a.orgId) { delete pr[m]; return ok('You buy {m} from whoever is cheapest.', { m: MARKETS[m].name }); }
      const o = s.orgs[a.orgId]; if (!o || !o.open || o.kind !== 'firm' || o.market !== m || o.country !== p.country) return no('Choose a company'); if (after7(s) && o.system && !govSvc(s, p.country, m)) return no('State enterprises no longer sell to citizens. Choose a company owned by a citizen.');
      pr[m] = o.id; if (m === 'telecom') p.providerId = o.id; return ok('You now buy {m} from {o}.', { m: MARKETS[m].name, o: o.name });
    },
    buySOE(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.system || !o.open || !['firm', 'bank', 'insurer'].includes(o.kind) || o.country !== p.country) return no('Choose a state enterprise');
      const price = soePrice(s, o); if (p.cash + p.deposit < price) return no('The government asks {x} for {o}.', { x: money(price), o: o.name });
      pay(s, p, price); spend(p, 'investment', price); govIn(s, o.country, price, 'Privatisation');
      if (o.kind === 'firm') { govIn(s, o.country, Math.max(0, o.cash), 'Privatisation'); o.cash = 0; o.casual = Math.max(o.casual || 0, 5); }
      o.system = false; o.owners = [p.id]; o.autoPrice = true; o.taxAuto = true; o.privatised = s.day; o.legal = 'limited'; p.owns.push(o.id); s.seq += 1;
      Object.values(s.jobs).forEach((j) => { if (j.orgId === o.id) j.open = false; });
      news(s, o.country, 'Privatisation: {n} bought {o} from the government for {x}', { n: p.name, o: o.name, x: money(price) }, 'biz'); log(s, o.country, p.name, 'bought the state enterprise {o}', { o: o.name });
      return ok('You now own {o}. It runs like any other company: set prices, hire workers and pay taxes.', { o: o.name });
    },
    remit(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.owners.includes(p.id) || !o.open) return no('Not an owner'); const to = s.orgs[a.to]; const x = num(a.amount); if (x <= 0 || x > o.cash) return no('Not enough cash in the company');
      if (!to || !to.open || !to.owners.includes(p.id) || to.id === o.id) return no('Choose one of your companies');
      const wht = o.country !== to.country ? r0(x * 0.1) : 0; o.cash -= x; if (wht) govIn(s, o.country, wht, 'Withholding tax'); to.cash += (x - wht) * xr(s, o.country, to.country);
      return ok('Moved {x} to {t}. Withholding tax: {w}.', { x: money(x), t: to.name, w: money(wht) });
    },
    resetMe(s, p) { if (!s.cfg.allowReset) return no('The administrator does not allow starting afresh in this simulation.'); resetPlayer(s, p); return ok('You start afresh with a new life in {c}.', { c: s.countries[p.country].name }); },
  };
  const PROV_M = ['food', 'retail', 'transport', 'energy', 'water', 'hospitality', 'telecom'];
  Object.assign(ACTIONS, NEW_ACTIONS);

  // ================================================================== 4.6
  // ---- company posts: every company has five posts with working hours; the three core posts make it efficient
  const ROLE_H = { manager: 4, accountant: 3, marketing: 3, specialist: 5, worker: 6 };
  const CORE = ['manager', 'specialist', 'worker'];
  const EFF = [0.55, 0.7, 0.85, 1];
  const rolesOf = (e) => [e.role].concat(e.extra || []);
  const roleTitle = (o, r) => (r === 'specialist' ? (IND[o.ind] || {}).spec || 'Specialist' : r === 'worker' ? (IND[o.ind] || {}).worker || 'Worker' : (FIRM_ROLES[r] || {}).title || r);
  const pupil = (p) => { const sc = p && p.edu && p.edu.school; return !!(sc && (sc.pri || sc.sec)); };
  function eduLog(s, p, t, prm) { if (!p || p.isBot) return; const L = p.eduLog || (p.eduLog = []); L.push({ d: s.day, t, p: prm || null }); if (L.length > 40) L.shift(); }
  function activeHolder(s, o, pid) { const q = s.players[pid]; return q && !q.removed && !q.jail && !q.hospital && !q.moving && q.country === o.country && !(q.study && !q.study.part) && !q.rest ? q : null; }
  function postsOf(s, o) {
    const m = {}; Object.keys(FIRM_ROLES).forEach((r) => (m[r] = []));
    o.staff.forEach((e) => rolesOf(e).forEach((r) => { if (m[r]) m[r].push({ pid: e.pid, self: false }); }));
    Object.keys(o.self || {}).forEach((r) => { const pid = o.self[r]; if (m[r] && pid && o.owners.includes(pid)) m[r].push({ pid, self: true }); });
    return m;
  }
  function coreFilled(s, o) { const m = postsOf(s, o); return CORE.filter((r) => m[r].some((x) => activeHolder(s, o, x.pid))).length; }
  function ownerHours(s, p) { let h = 0; if (p.isBot) return 0; (p.owns || []).forEach((id) => { const o = s.orgs[id]; if (!o || !o.open || !o.self || o.country !== p.country) return; Object.keys(o.self).forEach((r) => { if (o.self[r] === p.id) h += ROLE_H[r] || 0; }); }); return h; }
  function autoSelf(s, o, p) {
    o.self = o.self || {}; if (o.kind === 'inst') return;
    ['manager', 'worker', 'specialist'].forEach((r) => { if (o.self[r]) return; const h = hourPlan(s, p, { own: ownerHours(s, p) + ROLE_H[r] }); if (h.free >= 0) o.self[r] = p.id; });
  }
  function payStaff(s, o, e, auto) {
    const q = s.players[e.pid]; if (!q || !(e.owed > 0)) return true; const C = s.countries[o.country]; const F = C.fiscal; const g = e.owed; const cost = g * (1 + F.nssf + F.sdl + 0.005);
    if (o.cash < cost) { if (auto) note(s, q.id, '{o} did not pay your salary this month.', { o: o.name }, 'job'); return false; }
    o.cash -= cost; o.wagesM += cost; govIn(s, o.country, g * (F.sdl + 0.005), 'Skills levy & WCF'); C.gov.nssf += g * F.nssf * 2; paySalary(s, q, g, o.country, o.name); e.owed = 0; e.arrears = 0; return true;
  }
  // ---- AI citizens: only when the administrator adds them; each leaves on its own day
  const AI_LEVELS = { none: 0, psle: 0, csee: 0, 1: 1, 2: 2, 3: 3, 4: 4 };
  function aiSpec(s, q, sp) {
    sp = sp || {}; const lv = sp.level != null && sp.level !== '' ? String(sp.level) : null;
    if (sp.cash != null && sp.cash !== '' && isFinite(num(sp.cash))) q.cash = num(sp.cash);
    if (lv != null) {
      const sc = schoolOf(q); q.edu.awards = []; q.edu.level = 0; q.edu.gpa = null; q.edu.field = null;
      sc.psle = lv === 'none' ? null : 0.7; sc.csee = lv === 'none' || lv === 'psle' ? null : 0.62;
      const L = AI_LEVELS[lv] || 0; const fld = FIELDS[sp.field] ? sp.field : pick(s, Object.keys(FIELDS));
      for (let k = 1; k <= L; k++) { const gpa = 0.55 + rng(s) * 0.3; q.edu.awards.push({ level: k, field: fld, gpa, cls: gpa >= 0.7 ? 'First Class' : 'Upper Second', day: s.day }); q.edu.level = k; q.edu.field = fld; q.edu.gpa = gpa; }
      q.ability = 0.45 + 0.1 * L + rng(s) * 0.3;
    }
    q.aiUntil = sp.until != null && sp.until !== '' ? Math.max(0, Math.round(numf(sp.until)) || 0) : (s.cfg.aiUntil > s.day ? s.cfg.aiUntil : 0);
    return q;
  }
  function makeAI(s, c, sp) { const q = addPlayer(s, { country: c, isBot: true, name: botName(s), lang: rng(s) < 0.5 ? 'sw' : 'en' }); q.decided = true; q.status = 'seeking'; aiSpec(s, q, sp); return q; }
  function aiAdd(s, a) {
    const n = clamp(Math.round(numf(a.n) || 0), 1, 500); const cs0 = a.country === 'all' || !a.country ? s.cids : [a.country].filter((x) => s.countries[x]); if (!cs0.length) return no('Choose a country');
    const sp = { level: a.level, field: a.field, cash: a.cash, until: a.until };
    if (s.phase === 'lobby') { cs0.forEach((c) => { const C = s.countries[c]; C.ai = (C.ai || 0) + n; C.aiSpec = sp; }); return ok('{n} AI citizens will join each chosen country when the simulation starts.', { n }); }
    cs0.forEach((c) => { for (let i = 0; i < n; i++) makeAI(s, c, sp); news(s, c, '{n} new citizens arrived in {c}.', { n, c: s.countries[c].name }, 'info'); });
    log(s, cs0[0], 'Administrator', 'added {n} AI citizens', { n: n * cs0.length });
    return ok('{n} AI citizens added.', { n: n * cs0.length });
  }
  function removeAI(s, c, why) {
    let n = 0; const gone = {};
    Object.values(s.players).forEach((p) => { if (!p.isBot || p.removed || (c && p.country !== c)) return; gone[p.id] = 1; });
    Object.keys(gone).forEach((id) => {
      const p = s.players[id]; n++;
      if (p.job) release(s, id, null);
      if (p.cj && cjList(s)[p.cj]) { const j = cjList(s)[p.cj]; if (j.worker === id) j.worker = null; p.cj = null; }
      Object.values(cjList(s)).forEach((j) => { if (j.by === id && !j.org && j.open) { j.open = false; const w = s.players[j.worker]; if (w && w.cj === j.id) { w.cj = null; note(s, w.id, 'Your casual work ended: {r}.', { r: 'the employer left' }, 'job'); } j.worker = null; } });
      p.owns.slice().forEach((oid) => { const o = s.orgs[oid]; if (!o || !o.open) return; const humans = o.owners.filter((q) => !gone[q] && s.players[q] && !s.players[q].isBot);
        if (humans.length) { o.owners = o.owners.filter((q) => !gone[q]); Object.keys(o.self || {}).forEach((r) => { if (gone[o.self[r]]) delete o.self[r]; }); } else liquidate(s, o, 'its AI owner left the simulation'); });
      Object.values(s.houses).forEach((h) => { if (h.owner === id) h.owner = 'H' + h.country; });
      leaveHome(s, p);
      Object.values(s.loans).forEach((l) => { if (l.btype === 'player' && l.bid === id && (l.status === 'active' || l.status === 'pending')) { const b = s.orgs[l.bankId]; if (b && l.balance > 0) b.writeOff = (b.writeOff || 0) + l.balance; l.balance = 0; l.status = 'closed'; } });
      if (p.bankId && s.orgs[p.bankId]) s.orgs[p.bankId].cash -= Math.min(p.deposit, Math.max(0, s.orgs[p.bankId].cash)); p.deposit = 0;
      p.apps.forEach((aid) => { const x = s.apps[aid]; if (x && x.status === 'pending') x.status = 'withdrawn'; });
      const Cc = s.countries[p.country]; Cc.pop = Cc.pop.filter((x) => x !== id); p.removed = true; p.removedDay = s.day;
    });
    Object.values(s.orgs).forEach((o) => { if (o.self) Object.keys(o.self).forEach((r) => { if (gone[o.self[r]]) delete o.self[r]; }); });
    if (n) { s.seq += 1; s._cjI = null; (c ? [c] : s.cids).forEach((x) => news(s, x, 'All AI citizens have left {c}. From now on the citizens run their own economy.', { c: s.countries[x].name }, 'policy')); log(s, c || s.cids[0], 'Administrator', why || 'AI citizens removed', null); }
    return n;
  }
  // ---- 4.13: education pays: pay scale, professional start-up discount, a place to go after graduating
  const DISC_LV = [0, 0.15, 0.25, 0.3, 0.35];
  function eduFloor(s, q, c) { const lv = (q && q.edu && q.edu.level) || 0; return lv ? mktWage(s.countries[c], lv) : 0; }
  function profDisc(p, ind) {
    const I = IND[ind]; let best = { d: 0, fee: 0, lv: 0, f: null }; if (!I || !p || !p.edu) return best;
    (p.edu.awards || []).forEach((w) => { const fit = (I.fit || {})[w.field] || 0; const d = fit >= 0.9 ? DISC_LV[w.level] : fit >= 0.6 ? DISC_LV[w.level] / 2 : 0; if (d > best.d) best = { d, fee: fit >= 0.9 ? 0.5 : 0.25, lv: w.level, f: w.field }; });
    return best;
  }
  const gradFits = (o, f) => (fitOf(o)[f] || 0) >= 0.8;
  function afterGraduate(s, p, st, cls) {
    if (cls === 'First Class' && st.level < 4) { p.scholarFor = st.level + 1; note(s, p.id, 'First Class! The government offers you a full scholarship for a {l}. Apply in Study.', { l: LEVELS[st.level + 1] }, 'edu', { tab: 'study' }); }
    if (p.isBot) return; const c = p.country; const lv = p.edu.level, f = p.edu.field;
    // a pay rise for an employee who earned a higher qualification
    if (p.job) { const o = s.orgs[p.job.orgId]; const e = o && o.staff.find((x) => x.pid === p.id);
      if (o && e) { const fl = o.kind === 'inst' ? publicWage(s, o.country, lv, e.role) : (FIRM_ROLES[e.role] || {}).kind === 'prof' ? eduFloor(s, p, o.country) : 0;
        if (fl > e.wage) { e.wage = fl; p.job.wage = fl; note(s, p.id, 'Your new {l} raised your salary at {o} to {x}/month.', { l: LEVELS[lv], o: o.name, x: money(fl) }, 'job'); o.owners.forEach((id) => note(s, id, '{n} earned a {l}. By the pay scale, the salary at {o} rose to {x}/month.', { n: p.name, l: LEVELS[lv], o: o.name, x: money(fl) }, 'biz')); } } }
    if (p.job && (p.job.inst || (FIRM_ROLES[p.job.role] || {}).kind === 'prof')) return;
    // make sure a graduate has a place to go: a company in the field posts a graduate post
    const fits = (j) => j.open && j.country === c && j.kind === 'prof' && (j.minLevel || 0) <= lv && (j.field === f || (s.orgs[j.orgId] && gradFits(s.orgs[j.orgId], f)));
    if (Object.values(s.jobs).some(fits)) { note(s, p.id, 'Graduate vacancies in {f} are open now. See Jobs, or open a business in your field at a professional discount.', { f: FIELDS[f] }, 'job', { tab: 'jobs' }); return; }
    const cand = orgsOf(s, c, (o) => o.open && o.kind !== 'inst' && !o.system && o.owners.length && o.owners.every((x) => s.players[x] && s.players[x].isBot) && gradFits(o, f) && o.staff.length + openSlots(s, o) < 5)
      .sort((a, b) => (fitOf(b)[f] || 0) - (fitOf(a)[f] || 0) || b.cash - a.cash)[0];
    if (cand) { const wage = eduFloor(s, p, c); const id = nid(s, 'j'); s.jobs[id] = { id, orgId: cand.id, country: c, role: 'specialist', kind: 'prof', title: ('Graduate ' + FIELDS[f] + ' officer').slice(0, 40), wage, minLevel: lv, field: f, slots: 1, open: true, day: s.day, grad: true }; s._joI = null;
      note(s, p.id, 'A place for you: {o} is hiring a graduate {f} officer at {x}/month. Apply in Jobs.', { o: cand.name, f: FIELDS[f], x: money(wage) }, 'job', { tab: 'jobs' }); return; }
    note(s, p.id, 'No company in {f} is hiring yet. Open your own business in the field at a professional discount, study further, or apply to public institutions in Jobs.', { f: FIELDS[f] }, 'job', { tab: 'biz' });
  }

  // ---- 4.13: living with relatives is free but not for ever: contributions, incidents, an ultimatum, then a framed court case
  const FAM_GRACE = 30; // days before relatives start asking for a contribution
  const FAM_INC = [
    ['chores', 'Your relatives make you do the house chores and run their errands every evening. You sleep less and feel used.'],
    ['borrow', 'A cousin "borrowed" {x} from your wallet and says he will repay when he can.'],
    ['things', 'Your phone charger, shoes and clothes disappeared in the crowded house. Replacing them cost {x}.'],
    ['insult', 'An uncle shamed you in front of guests for still living in his house at your age.'],
    ['sick', 'Ten people share two rooms. You caught the flu that is going round the house.'],
    ['guests', 'Relatives from the village arrived and you were moved to sleep on the floor of the sitting room.'],
  ];
  function famAskAmt(s, p) { const C = s.countries[p.country]; return Math.max(r0(60000 * C.cpi / 100 / 1000) * 1000, Math.min(r0((p.lastIncomeM || 0) * 0.15 / 1000) * 1000, 800000)); }
  function famDaily(s) {
    if (s.phase !== 'running') return;
    Object.values(s.players).forEach((p) => {
      if (p.isBot || p.removed) return; const F = p.fam || (p.fam = { since: null, t: 0 });
      if (p.home !== 'family') { if (F.since != null) { F.since = null; F.ask = null; F.warn = null; F.t = Math.max(0, F.t - 30); } return; }
      if (pupil(p) || p.jail > 0 || p.moving || p.hospital) return;
      if (F.since == null) { F.since = s.day; F.frameAt = s.day + 150 + Math.floor(rng(s) * 61); F.t = Math.max(F.t || 0, F.ban && s.day < F.ban ? 60 : 0); note(s, p.id, 'Your relatives take you in, but not for ever. After a month they will ask you to contribute, and after about five to seven months they want you out. Rent a room or build a house before then.', null, 'home', { tab: 'life' }); return; }
      const stay = s.day - F.since; if (stay < FAM_GRACE) return;
      const stud = p.study && !p.study.part; const idle = !p.job && !p.owns.length && !p.study; const rich = p.cash + p.deposit > 5e6;
      F.t = clamp(F.t + (0.25 + (idle ? 0.25 : 0) + (rich ? 0.3 : 0)) * (stud ? 0.5 : 1), 0, 100);
      // a monthly contribution
      if (F.ask && s.day > F.ask.due) { F.t = clamp(F.t + 15, 0, 100); p.wellbeing = clamp(p.wellbeing - 5, 0, 100); note(s, p.id, 'You did not give your relatives the {x} they asked for. The house is angry with you.', { x: money(F.ask.amt) }, 'home'); F.ask = null; }
      if (!F.ask && stay % MONTH === 0) { const amt = famAskAmt(s, p); F.ask = { amt, due: s.day + 5 }; note(s, p.id, 'Your relatives ask you for {x} this month for food, water and electricity. Answer on the Home page within 5 days.', { x: money(amt) }, 'home', { tab: 'home' }); }
      // incidents in a crowded house, more often when tension is high
      if (stay >= 2 * MONTH && s.day % 7 === (p.id.length % 7) && rng(s) < 0.25 + F.t / 200) {
        const [k, t] = pick(s, FAM_INC); let x = 0;
        if (k === 'borrow') { x = r0(Math.min(Math.max(0, p.cash) * 0.06, 300000 * s.countries[p.country].cpi / 100)); if (x < 1000) return; p.cash -= x; spend(p, 'family', x); demandAdd(s, p.country, 'food', x); }
        else if (k === 'things') { x = r0(Math.min(Math.max(0, p.cash) * 0.04, 150000 * s.countries[p.country].cpi / 100)); if (x < 1000) return; p.cash -= x; spend(p, 'goods', x); demandAdd(s, p.country, 'retail', x); }
        else if (k === 'chores') { p.health = clamp(p.health - 3, 0, 100); p.wellbeing = clamp(p.wellbeing - 3, 0, 100); }
        else if (k === 'sick') p.health = clamp(p.health - 8, 0, 100);
        else p.wellbeing = clamp(p.wellbeing - (k === 'insult' ? 8 : 5), 0, 100);
        F.last = { k, d: s.day, x }; note(s, p.id, t, { x: money(x) }, 'home', { tab: 'life' });
      }
      // the ultimatum, then the frame-up
      if (!F.warn && s.day >= F.frameAt) { F.warn = s.day + 10; note(s, p.id, 'Your relatives give you 10 days to leave. If you are still in their house on {d}, they say they will go to the police.', { d: { day: F.warn } }, 'home', { tab: 'life' }); news(s, p.country, 'Family quarrel: relatives order {n} out of their house', { n: p.name }, 'social'); }
      if (F.warn && s.day >= F.warn && !F.framed) famFrame(s, p);
    });
  }
  function famFrame(s, p) {
    const F = p.fam; const C = s.countries[p.country]; const theft = rng(s) < 0.45;
    const comp = Math.max(1.1e6, r0((1.2e6 + rng(s) * 1.8e6) * C.cpi / 100 / 1000) * 1000); const jd = 10 + Math.floor(rng(s) * 11);
    F.framed = s.day; F.ban = s.day + 90; F.ask = null;
    fileCase(s, p.country, { kind: 'family', sub: theft ? 'theft' : 'trespass', accusedType: 'player', accused: p.id, accusedName: p.name, crime: theft ? 'Theft of household property from relatives (accused by the family)' : 'Refusing to leave relatives\' home (trespass)', sev: 1, evidence: 0.75, gain: 0, comp, jailD: jd, filedBy: 'Relatives' });
    note(s, p.id, theft ? 'Your relatives went to the police and accuse you of stealing from their house. If the court finds you guilty you must pay them {x}. They also changed the locks.' : 'Your relatives went to the police and accuse you of trespassing in their house. If the court finds you guilty you go to prison for {j} days. They also changed the locks.', { x: money(comp), j: jd }, 'law', { tab: 'home' });
    famOut(s, p);
  }
  // thrown out: an emergency room from the Housing Corporation, if you can pay for it
  function famOut(s, p) {
    if (p.home !== 'family') return; const r = actInner(s, p.id, { type: 'chooseHome', houseId: 'state', htype: 'room' });
    if (r && r.ok) note(s, p.id, 'You had to leave your relatives\' home. The Housing Corporation gave you a room at its rent. Your relatives will not take you back before {d}.', { d: { day: p.fam.ban } }, 'home', { tab: 'life' });
    else { p.fam.since = s.day - FAM_GRACE; p.fam.warn = null; p.fam.framed = null; p.fam.frameAt = s.day + 60; p.fam.t = 80; note(s, p.id, 'You could not pay for a room, so you are back on your relatives\' floor. They are furious: rent or build a house as soon as you can.', null, 'home', { tab: 'life' }); }
  }
  function famVerdict(s, k, guilty) {
    const p = s.players[k.accused]; if (!p) return; const C = s.countries[k.country];
    if (!guilty) { note(s, p.id, 'Court verdict: NOT GUILTY of {c}. Your relatives still do not want you back.', { c: k.crime }, 'law'); news(s, k.country, '{n} found not guilty of {c}', { n: p.name, c: k.crime }, 'law'); return; }
    C.convictions += 1; p.record.push({ crime: k.crime, day: s.day });
    if (k.sub === 'theft') {
      const paid = pay(s, p, k.comp); p.givenFam = (p.givenFam || 0) + paid; demandAdd(s, k.country, 'food', paid * 0.6); demandAdd(s, k.country, 'retail', paid * 0.4);
      if (paid < k.comp - 1) { const d = 10 + Math.floor(rng(s) * 6); famJail(s, p, d); note(s, p.id, 'Court verdict: GUILTY. You paid your relatives {x} but could not pay the rest, so you go to prison for {d} days.', { x: money(paid), d }, 'law'); }
      else note(s, p.id, 'Court verdict: GUILTY of {c}. You must pay your relatives {x}.', { c: k.crime, x: money(paid) }, 'law');
      news(s, k.country, '{n} ordered to pay relatives {x} for theft', { n: p.name, x: money(paid) }, 'law');
    } else { famJail(s, p, k.jailD || 15); note(s, p.id, 'Court verdict: GUILTY of {c}. Prison for {d} days. You keep your job and studies, but you are not paid while inside.', { c: k.crime, d: k.jailD || 15 }, 'law'); news(s, k.country, '{n} jailed {d} days for refusing to leave relatives\' home', { n: p.name, d: k.jailD || 15 }, 'law'); }
  }
  // a short sentence: the job and studies are kept
  function famJail(s, p, d) { p.jail = d; p.quiz = null; p.status = 'prison'; if (p.job) { const o = s.orgs[p.job.orgId]; if (o) o.owners.forEach((x) => { if (x !== p.id) note(s, x, '{n}, who works at {o}, is in prison for {d} days and cannot work.', { n: p.name, o: o.name, d }, 'biz'); }); } }
  function fam413View(s, p) {
    const F = p.fam; if (!F || p.home !== 'family' || F.since == null) return F && F.ban && s.day < F.ban ? { ban: F.ban } : null;
    return { since: F.since, days: s.day - F.since, t: Math.round(F.t || 0), ask: F.ask ? { amt: F.ask.amt, due: F.ask.due } : null, warn: F.warn || null, framed: F.framed || null, grace: FAM_GRACE, last: F.last && s.day - F.last.d < 10 ? F.last : null, rentRoom: r0(HOUSE.room.rent * s.countries[p.country].cpi / 100 * 1.1) };
  }
  // what a player sees about education: pay scale, discounts and next steps after graduating
  function me413(s, p, c) {
    const C = s.countries[c]; const scale = [1, 2, 3, 4].map((l) => mktWage(C, l)); const pub = [1, 2, 3, 4].map((l) => publicWage(s, c, l, 2));
    const disc = {}; Object.keys(IND).forEach((k) => { const d = profDisc(p, k); if (d.d > 0) disc[k] = { d: d.d, fee: d.fee, lv: d.lv, f: d.f }; });
    const aw = (p.edu.awards || []).slice().sort((a, b) => b.day - a.day)[0]; let career = null;
    if (aw && !(p.study && !p.study.part) && (!p.job || (FIRM_ROLES[p.job.role] || {}).kind !== 'prof' && !p.job.inst || s.day - aw.day < 30)) {
      const lv = p.edu.level, f = p.edu.field;
      const jobs = Object.values(s.jobs).filter((j) => j.open && j.country === c && j.kind === 'prof' && (j.minLevel || 0) <= lv && (j.field === f || (s.orgs[j.orgId] && (fitOf(s.orgs[j.orgId])[f] || 0) >= 0.8))).sort((a, b) => { const ia = (s.orgs[a.orgId] || {}).kind === 'inst' ? 1 : 0, ib = (s.orgs[b.orgId] || {}).kind === 'inst' ? 1 : 0; return ia - ib || Math.abs((a.minLevel || 1) - lv) - Math.abs((b.minLevel || 1) - lv) || b.wage - a.wage; }).slice(0, 5)
        .map((j) => ({ id: j.id, title: j.title, org: (s.orgs[j.orgId] || {}).name, wage: Math.max(j.wage, eduFloor(s, p, c)), applied: p.apps.some((id) => s.apps[id] && s.apps[id].jobId === j.id && s.apps[id].status === 'pending') }));
      const inds = Object.keys(disc).sort((a, b) => disc[b].d - disc[a].d).slice(0, 4);
      career = { lv, f, cls: aw.cls, jobs, inds, next: lv < 4 ? lv + 1 : null, scholar: p.scholarFor || null, floor: eduFloor(s, p, c) };
    }
    return { scale, pub, disc, career, scholar: p.scholarFor || null, fam: fam413View(s, p) };
  }
  function aiDaily(s) {
    let due = false; Object.values(s.players).forEach((p) => { if (p.isBot && !p.removed && p.aiUntil > 0 && s.day >= p.aiUntil) due = true; });
    if (!due) return;
    const keep = {}; Object.values(s.players).forEach((p) => { if (p.isBot && !p.removed && !(p.aiUntil > 0 && s.day >= p.aiUntil)) { keep[p.id] = 1; p.isBot = false; } });
    removeAI(s, null, 'AI citizens left on the planned day');
    Object.keys(keep).forEach((id) => { s.players[id].isBot = true; });
  }
  // a business owner asks for an AI professional when no player with the right qualification applies
  function requestAI0(s, p, a, C) {
    const o = s.orgs[a.orgId]; if (!o || !o.open || !o.owners.includes(p.id) || o.kind === 'inst') return no('Only owners can decide this');
    const role = FIRM_ROLES[a.role] ? a.role : 'manager'; const R = FIRM_ROLES[role];
    if (o.staff.length >= 5) return no('An organisation can employ at most 5 players (hire casual workers for more labour).');
    const wage = Math.max(C.labour.minWage, R.kind === 'prof' ? mktWage(C, 2) : r0(C.labour.minWage * 1.2 / 1000) * 1000);
    if (!Object.values(s.jobs).some((j) => j.orgId === o.id && j.open && j.role === role)) { const jid = nid(s, 'j'); s.jobs[jid] = { id: jid, orgId: o.id, country: o.country, role, kind: R.kind, title: roleTitle(o, role), wage, minLevel: R.kind === 'prof' ? 2 : 0, field: R.field || null, slots: 1, open: true, day: s.day }; if (s._joI && s._joI.d === s.day) s._joI.m[o.id] = 1; }
    if (p.isBot) return ok('Vacancy advertised');
    s.aiReqs = s.aiReqs || {}; if (Object.values(s.aiReqs).some((x) => x.orgId === o.id && x.role === role && x.status === 'pending')) return no('You already asked for an AI worker for this post.');
    const auto = aiAuto(s); const id = nid(s, 'ar'); s.aiReqs[id] = { id, orgId: o.id, role, by: p.id, day: s.day, due: s.day + AI_WAIT, wage, status: 'pending', country: o.country, approved: auto };
    log(s, o.country, p.name, 'asked for an AI {t} at {o}', { t: roleTitle(o, role), o: o.name });
    if (auto) return ok('The post of {t} is advertised to the players for 3 days. If no player is hired by {d}, an AI {t} accepts and starts work at once.', { t: roleTitle(o, role), d: { day: s.day + AI_WAIT } });
    return ok('The post of {t} is advertised to the players for 3 days. The administrator must approve the AI {t}; once approved, it starts on {d} if no player has been hired.', { t: roleTitle(o, role), d: { day: s.day + AI_WAIT } });
  }
  const AI_WAIT = 3; // days a request for an AI worker waits for a real player
  const isDemo = (s) => !!(s.cfg.demo || s.name === 'DEMO');
  const aiAuto = (s) => isDemo(s) || !!s.cfg.aiAuto;
  // start the AI worker a request asked for (the request is approved and no player was hired)
  function hireAIReq(s, r) {
    const o = s.orgs[r.orgId]; const R = FIRM_ROLES[r.role]; const a = r.params || {};
    if (!o || !o.open) { r.status = 'closed'; return false; }
    if (o.staff.length >= 5) { r.status = 'rejected'; o.owners.forEach((id) => note(s, id, 'No AI {t} could start at {o}: the company already has 5 employees.', { t: roleTitle(o, r.role), o: o.name }, 'biz')); return false; }
    const C = s.countries[o.country]; const lvD = R.kind === 'prof' ? (r.role === 'manager' ? '3' : '2') : 'csee';
    const q = makeAI(s, o.country, { level: a.level != null && a.level !== '' ? a.level : lvD, field: a.field || R.field || Object.keys(fitOf(o))[0], cash: a.cash != null && a.cash !== '' ? a.cash : 600000, until: a.until });
    q.plan = 'work'; q.integrity = 0.6 + rng(s) * 0.4; q.keen = true;
    const wage = a.wage != null && a.wage !== '' ? Math.max(C.labour.minWage, num(a.wage)) : r.wage;
    let j = Object.values(s.jobs).find((x) => x.orgId === o.id && x.open && x.role === r.role);
    if (!j) { const jid = nid(s, 'j'); j = s.jobs[jid] = { id: jid, orgId: o.id, country: o.country, role: r.role, kind: R.kind, title: roleTitle(o, r.role), wage, minLevel: 0, field: R.field || null, slots: 1, open: true, day: s.day }; }
    j.wage = wage; const aid = nid(s, 'a'); s.apps[aid] = { id: aid, jobId: j.id, pid: q.id, day: s.day, interview: 0.7, status: 'pending' }; q.apps.push(aid);
    if (!hireApp(s, s.apps[aid])) { r.status = 'rejected'; return false; }
    const e = o.staff.find((x) => x.pid === q.id); if (e && r.role === 'manager') e.keen = true;
    if (r.role === 'manager' && a.autoRun) o.autoRun = true;
    r.status = 'approved'; r.hired = q.id; r.start = s.day; s._joI = null;
    o.owners.forEach((id) => note(s, id, 'No player took the post, so {n} ({q}), an AI {t}, accepted and started work at {o} today at {x}/month.', { t: roleTitle(o, r.role), o: o.name, n: q.name, q: qualLabel(q), x: money((q.job || {}).wage || wage) }, 'biz', { tab: 'biz' }));
    log(s, o.country, q.name, 'started as AI {t} at {o}', { t: roleTitle(o, r.role), o: o.name });
    return true;
  }
  function aiDecide(s, a) {
    const r = (s.aiReqs || {})[a.id]; if (!r || r.status !== 'pending') return no('This request was already handled.'); const o = s.orgs[r.orgId];
    if (!a.accept || !o || !o.open) { r.status = 'rejected'; if (o) o.owners.forEach((id) => note(s, id, 'The administrator did not allow an AI {t} at {o}. Hire a player from the applicants.', { t: roleTitle(o, r.role), o: o.name }, 'biz')); return ok('Request rejected'); }
    if (o.staff.length >= 5) { r.status = 'rejected'; return no('The company already has 5 employees.'); }
    r.approved = true; r.params = { level: a.level, field: a.field, cash: a.cash, wage: a.wage, until: a.until, autoRun: a.autoRun };
    if (a.now || s.day >= r.due) { if (!hireAIReq(s, r)) return no('Could not hire'); return ok('AI worker hired'); }
    o.owners.forEach((id) => note(s, id, 'The administrator approved an AI {t} for {o}. Players can still apply until {d}; if none is hired by then, the AI {t} starts work.', { t: roleTitle(o, r.role), o: o.name, d: { day: r.due } }, 'biz'));
    return ok('Approved. The AI worker starts on {d} unless a player is hired first.', { d: { day: r.due } });
  }
  // requests for AI workers wait 3 days for a real player; then an approved AI worker accepts and starts
  function aiReqDaily(s) {
    Object.values(s.aiReqs || {}).forEach((r) => {
      if (r.status !== 'pending') return; const o = s.orgs[r.orgId];
      if (!o || !o.open) { r.status = 'closed'; return; }
      if (r.due == null) r.due = r.day + AI_WAIT;
      if (aiAuto(s)) r.approved = true;
      const filled = o.staff.some((e) => e.role === r.role && s.players[e.pid] && !s.players[e.pid].isBot);
      if (filled) { r.status = 'filled'; o.owners.forEach((id) => note(s, id, 'A player now holds the post of {t} at {o}, so no AI worker is needed.', { t: roleTitle(o, r.role), o: o.name }, 'biz')); return; }
      if (s.day < r.due) return;
      const j = Object.values(s.jobs).find((x) => x.orgId === o.id && x.open && x.role === r.role);
      const humans = j ? Object.values(s.apps).filter((ap) => ap.jobId === j.id && ap.status === 'pending' && s.players[ap.pid] && !s.players[ap.pid].isBot) : [];
      if (humans.length && !r.ext) { r.ext = 1; r.due = s.day + 2; o.owners.forEach((id) => note(s, id, '{n} player(s) applied for {t} at {o}. Hire one in the business page within 2 days, or the AI {t} starts work.', { n: humans.length, t: roleTitle(o, r.role), o: o.name }, 'biz', { tab: 'biz' })); return; }
      if (r.approved) { hireAIReq(s, r); return; }
      if (!r.told) { r.told = 1; o.owners.forEach((id) => note(s, id, 'No player applied for {t} at {o}. The AI {t} starts as soon as the administrator approves.', { t: roleTitle(o, r.role), o: o.name }, 'biz')); }
    });
    // a vacancy at a human-owned company with no applicants for 3 days: suggest an AI worker
    if (s.day % 1 === 0) Object.values(s.jobs).forEach((j) => {
      if (!j.open || j.aiHint || s.day - j.day < AI_WAIT) return; const o = s.orgs[j.orgId]; if (!o || !o.open || o.kind === 'inst' || o.system) return;
      const hs = humansOf(s, o); if (!hs.length) return; if (Object.values(s.aiReqs || {}).some((r) => r.orgId === o.id && r.role === j.role && r.status === 'pending')) { j.aiHint = 1; return; }
      if (Object.values(s.apps).some((ap) => ap.jobId === j.id && ap.status === 'pending')) return;
      j.aiHint = 1; hs.forEach((id) => note(s, id, 'Nobody has applied for {t} at {o} in 3 days. In the business page you can ask for an AI worker instead.', { t: j.title, o: o.name }, 'biz', { tab: 'biz' }));
    });
  }
  // ---- daily records: highest and lowest net worth
  // companies owned only by AI citizens answer requests to invest: they accept a fair price for an equal share of the owners' rights
  const minStake = (s, o) => Math.max(100000, r0(Math.max(0, orgEquity(s, o)) / Math.max(1, o.owners.length) * 0.5 / 1000) * 1000);
  function aiJoinDaily(s) {
    Object.values(s.orgs).forEach((o) => {
      if (!o.open || !o.joinRequests || !o.joinRequests.length || !o.owners.length || !o.owners.every((x) => s.players[x] && s.players[x].isBot)) return;
      o.joinRequests.slice().forEach((r) => { const q = s.players[r.pid]; if (!q) { o.joinRequests = o.joinRequests.filter((x) => x !== r); return; } if (r.day != null && r.day >= s.day) return;
        const need = minStake(s, o); const bot = o.owners[0];
        if (o.owners.length >= 5) { o.joinRequests = o.joinRequests.filter((x) => x !== r); note(s, q.id, 'The owners of {o} declined: the company already has 5 owners.', { o: o.name }, 'biz'); return; }
        if (r.capital < need) { o.joinRequests = o.joinRequests.filter((x) => x !== r); note(s, q.id, 'The owners of {o} declined your offer of {x}. For an equal share of the profits they ask at least {y}.', { o: o.name, x: money(r.capital), y: money(need) }, 'biz'); return; }
        if (q.cash + q.deposit < r.capital) { o.joinRequests = o.joinRequests.filter((x) => x !== r); note(s, q.id, 'Your offer to invest in {o} lapsed: you no longer have {x}.', { o: o.name, x: money(r.capital) }, 'biz'); return; }
        ACTIONS.approveJoin(s, s.players[bot], { orgId: o.id, pid: q.id, accept: 1 });
      });
    });
  }
  function trackNetWorth(s) {
    if (s.phase === 'lobby') return; const ix = buildIx(s);
    Object.values(s.players).forEach((p) => { if (p.removed || p.isBot) return; const w = wealth(s, p, ix); p.nw = w; if (p.nwMax == null || w > p.nwMax) { p.nwMax = w; p.nwMaxD = s.day; } if (p.nwMin == null || w < p.nwMin) { p.nwMin = w; p.nwMinD = s.day; } });
  }
  function migrate46(s) {
    if (s.v46) return; s.v46 = true; s.aiReqs = s.aiReqs || {}; s.viewers = s.viewers || {}; if (s.cfg.viewers == null) s.cfg.viewers = 'off'; if (s.cfg.aiUntil == null) s.cfg.aiUntil = 0;
    Object.values(s.orgs).forEach((o) => {
      if (o.system || o.kind === 'inst' || !o.open) return; if (o.capIn == null) o.capIn = Math.max(0, orgEquity(s, o));
      o.staff.forEach((e) => { if (e.owed == null) e.owed = (e.arrears || 0) * e.wage; });
      if (!o.self) { const q = s.players[o.owners[0]]; o.self = {}; if (q && q.isBot) o.self = { manager: q.id, specialist: q.id, worker: q.id }; else if (q && !q.job) autoSelf(s, o, q); }
    });
  }
  // ---- individual report of one player (for PDF reports)
  function orgResult(s, o) { const eq = o.open ? orgEquity(s, o) : 0; return r0(eq + (o.divPaid || 0) - (o.capIn || 0)); }
  function dossier(s, p, ix) {
    ix = ix || buildIx(s); const C = s.countries[p.country]; const w = r0(wealth(s, p, ix)); const SCM = Math.max(1, ...Object.values(s.players).filter((q) => !q.isBot && !q.removed).map((q) => (q.id === p.id ? w : q.nw || 0))); const sc = scoreParts(s, p, w, SCM);
    const orgs = Object.values(s.orgs).filter((o) => !o.system && o.kind !== 'inst' && (o.owners.includes(p.id) || o.founder === p.id));
    return {
      id: p.id, name: p.name, email: p.email, phone: p.phone, country: C.name, currency: C.currency, citizen: s.countries[p.citizen].name, lives: (p.deaths || 0) + 1, deaths: p.deaths || 0,
      score: sc, weights: scoreW(s).raw, given: r0(p.given || 0), givenFam: r0(p.givenFam || 0), givenNeedy: r0(p.givenNeedy || 0), helpAsk: p.helpAsk || 0, helpYes: +(p.helpYes || 0).toFixed(1), earned: r0(p.earnedT || 0),
      netWorth: w, nwMax: r0(p.nwMax != null ? Math.max(p.nwMax, w) : w), nwMaxD: p.nwMaxD || s.day, nwMin: r0(p.nwMin != null ? Math.min(p.nwMin, w) : w), nwMinD: p.nwMinD || 0,
      cash: r0(p.cash), deposit: r0(p.deposit), debt: r0(ix.debt['player:' + p.id] || 0), health: r0(p.health), wellbeing: r0(p.wellbeing), role: roleLabel(s, p), qual: qualLabel(p), record: p.record.length, restDays: p.restDays || 0, heslb: r0(p.heslb || 0), credit: +(p.credit || 0).toFixed(2),
      incomeM: r0(p.lastIncomeM || 0), spentM: r0(Object.values(p.lastSpentM || {}).reduce((t, x) => t + x, 0)),
      companies: orgs.map((o) => { const f = o.fs || null; return { name: o.name, ind: (IND[o.ind] || {}).name || o.kind, legal: LEGAL_FORMS[o.legal] || o.legal, country: s.countries[o.country].name, currency: s.countries[o.country].currency, opened: o.createdDay || 0, open: o.open, closed: o.closedReason || null, staff: o.staff.length, casual: o.casual || 0,
        last: f ? { month: f.month, rev: f.rev, inputs: f.inputs, wages: f.wages, dep: f.dep, interest: f.interest, tax: f.tax, profit: f.profit, net: f.net } : null,
        cum: { months: o.months || 0, rev: r0(o.cumRev || 0), net: r0(o.cumNet || 0) }, capIn: r0(o.capIn || 0), divPaid: r0(o.divPaid || 0), equity: r0(o.open ? orgEquity(s, o) : 0), result: orgResult(s, o), cash: r0(o.cash) }; }),
      job: p.job ? { title: p.job.title, org: (s.orgs[p.job.orgId] || {}).name || '', since: p.job.since, wage: p.job.wage, earned: r0(p.job.earned || 0), commute: r0(p.job.commute || 0), roles: [p.job.role].concat(p.job.extra || []).filter((r) => typeof r === 'string') } : null,
      jobs: (p.jobHist || []).slice(-10),
      apps: (p.appLog || []).slice(-20).map((x) => { const a = s.apps[x.id]; return { d: x.d, t: x.t, o: x.o, w: x.w, st: a ? a.status : (x.st || 'closed'), iv: a && a.interview != null ? r0(a.interview * 100) : null }; }),
      edu: { level: p.edu.level, qual: qualLabel(p), gpa: p.edu.gpa == null ? null : r0(p.edu.gpa * 100), awards: p.edu.awards.map((x) => ({ level: LEVELS[x.level], field: FIELDS[x.field], cls: x.cls, gpa: r0(x.gpa * 100), d: x.day, forged: !!x.forged })),
        school: { psle: schoolOf(p).psle != null ? r0(schoolOf(p).psle * 100) : null, csee: schoolOf(p).csee != null ? r0(schoolOf(p).csee * 100) : null },
        study: p.study ? { level: LEVELS[p.study.level], field: FIELDS[p.study.field], part: !!p.study.part, start: p.study.start, len: p.study.len, exams: p.study.exams.map((x) => r0(x * 100)), stipend: r0(p.study.stipend || 0) } : null,
        log: (p.eduLog || []).slice(-20) },
      temptations: (p.tempLog || []).slice(-20).map((x) => { const o = s.offers[x.id]; return { d: x.d, name: (TEMPTATIONS[x.k] || {}).name || x.k, amount: x.amount, st: o ? (o.status === 'open' ? 'open' : o.status === 'rejected' ? 'refused' : o.status === 'expired' ? 'ignored' : 'accepted') : x.st }; }),
      loans: Object.values(s.loans).filter((l) => l.btype === 'player' && l.bid === p.id && l.status !== 'rejected').slice(-8).map((l) => ({ bank: (s.orgs[l.bankId] || {}).name || '', principal: r0(l.principal), balance: r0(l.balance), status: l.status })),
      crimes: p.record.slice(-8),
    };
  }
  function dossiers(s) { const ix = buildIx(s); const out = {}; Object.values(s.players).forEach((p) => { if (!p.isBot && !p.removed) out[p.id] = dossier(s, p, ix); }); return out; }
  // all players ranked by net worth (scores sheet and reports)
  function ranking(s) {
    const ix = buildIx(s); const L0 = Object.values(s.players).filter((p) => !p.removed); const WS = {}; L0.forEach((p) => { WS[p.id] = r0(wealth(s, p, ix)); }); const SCM = Math.max(1, ...L0.filter((p) => !p.isBot).map((p) => WS[p.id])); return L0.map((p) => { const w = WS[p.id]; const sc = scoreParts(s, p, w, SCM); return { score: sc.total, parts: sc, wellbeing: r0(p.wellbeing || 0), given: r0(p.given || 0), givenFam: r0(p.givenFam || 0), givenNeedy: r0(p.givenNeedy || 0), earned: r0(p.earnedT || 0), cash: r0(p.cash), deposit: r0(p.deposit), businesses: p.owns.filter((id) => s.orgs[id] && s.orgs[id].open).length, citizen: s.countries[p.citizen].name, id: p.id, name: p.name, email: p.email, phone: p.phone, country: s.countries[p.country].name, isBot: !!p.isBot, netWorth: w, nwMax: r0(p.nwMax != null ? Math.max(p.nwMax, w) : w), nwMin: r0(p.nwMin != null ? Math.min(p.nwMin, w) : w), lives: (p.deaths || 0) + 1, role: roleLabel(s, p), qual: qualLabel(p), health: r0(p.health), record: p.record.length, restDays: p.restDays || 0 }; }).sort((a, b) => b.score - a.score || b.netWorth - a.netWorth).map((x, i) => Object.assign(x, { rank: i + 1 }));
  }
  // ---- viewers: people who watch the simulation (competitions)
  function viewerJoin(s, o) {
    const mode = s.cfg.viewers || 'off'; if (mode === 'off') return no('This simulation does not accept viewers.');
    const email = String(o.email || '').trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return no('Enter a valid email address.');
    if (!o.pwH) return no('Choose a password.');
    s.viewers = s.viewers || {}; let v = Object.values(s.viewers).find((x) => x.email === email);
    if (v) { if (v.pwH !== o.pwH) return no('Wrong password for this email.'); if (v.status === 'rejected') return no('The administrator did not accept you as a viewer.'); return { ok: true, v }; }
    if (!String(o.name || '').trim()) return no('Enter your full name.');
    const id = nid(s, 'v'); v = s.viewers[id] = { id, email, name: String(o.name).trim().slice(0, 40), phone: String(o.phone || '').replace(/[^0-9+]/g, '').slice(0, 16), pwH: o.pwH, status: mode === 'open' ? 'ok' : 'pending', at: Date.now() };
    log(s, s.cids[0], v.name, mode === 'open' ? 'joined as a viewer' : 'asked to watch as a viewer', null);
    return { ok: true, v };
  }
  function viewerDecide(s, a) { const v = (s.viewers || {})[a.vid]; if (!v) return no('No such viewer'); v.status = a.accept ? 'ok' : 'rejected'; return ok(a.accept ? 'Viewer accepted' : 'Viewer rejected'); }
  function watchView(s, now, focus, cache) {
    const out = { t: 'watch', clock: clock(s, now), title: s.title, name: s.name, phase: s.phase };
    if (s.phase === 'lobby') { out.countries = s.cids.map((c) => ({ id: c, name: s.countries[c].name, currency: s.countries[c].currency })); out.players = []; out.events = []; return out; }
    cache = cache || makeCache(s); const ix = cache.ix;
    out.countries = s.cids.map((c) => { const C = s.countries[c]; const sc = score(s, c); const L = C.hist[C.hist.length - 1] || {}; return { id: c, name: C.name, currency: C.currency, score: sc.total, growth: sc.growth, infl: L.infl, unemp: L.unemp, gdp: L.real, rate: L.rate, fx: L.fx, humans: C.pop.filter((id) => !s.players[id].isBot).length, ai: C.pop.filter((id) => s.players[id].isBot).length, shocks: Object.keys(C.shocks).map((k) => ({ k, name: (SHOCKS[k] || {}).name || k, days: C.shocks[k] })), hist: C.hist.filter((h, i) => i % 2 === 0 || i === C.hist.length - 1).slice(-60).map((h) => ({ d: h.d, real: h.real, infl: h.infl, unemp: h.unemp })), policies: (C.policyLog || []).slice(-12) }; }).sort((a, b) => b.score - a.score);
    const ev = []; s.cids.forEach((c) => s.countries[c].news.slice(0, 40).forEach((n) => { if (['shock', 'policy', 'good'].includes(n.k)) ev.push({ d: n.d, c: s.countries[c].name, t: n.t, p: n.p, k: n.k }); }));
    out.events = ev.sort((a, b) => b.d - a.d).slice(0, 40);
    const pl = Object.values(s.players).filter((p) => !p.removed && !p.isBot).map((p) => ({ id: p.id, name: p.name, c: p.country, country: s.countries[p.country].name, w: r0(wealth(s, p, ix)), role: roleLabel(s, p), health: r0(p.health), lives: (p.deaths || 0) + 1, jail: p.jail > 0, last: p.acts && p.acts.length ? p.acts[p.acts.length - 1] : null, score: ((cache.scores || {}).by || {})[p.id] ? cache.scores.by[p.id].total : 0 })).sort((a, b) => b.score - a.score || b.w - a.w);
    pl.forEach((x, i) => { x.rank = i + 1; }); out.players = pl;
    const feed = []; Object.values(s.players).forEach((p) => { if (p.isBot || p.removed) return; (p.acts || []).slice(-6).forEach((x) => feed.push(Object.assign({ n: p.name, id: p.id, c: s.countries[p.country].name }, x))); (p.tempLog || []).slice(-2).forEach((x) => feed.push({ n: p.name, id: p.id, c: s.countries[p.country].name, d: x.d, k: 'temptation', tk: (TEMPTATIONS[x.k] || {}).name || x.k, st: x.st })); });
    out.feed = feed.sort((a, b) => b.d - a.d).slice(0, 60);
    const f = focus && s.players[focus] && !s.players[focus].isBot ? s.players[focus] : null;
    if (f) out.focus = Object.assign(dossier(s, f, ix), { acts: (f.acts || []).slice(-40).reverse(), notes: f.notes.slice(0, 12), food: f.food, transport: f.transport, sleep: f.sleep || SLEEP0, hospital: !!f.hospital, jail: f.jail || 0, study: f.study ? LEVEL_SHORT[f.study.level] + ' ' + FIELDS[f.study.field] : null });
    return out;
  }
  // ---- policy changes the administrator can introduce in a country
  const bump = (o, k, x, lo, hi) => { o[k] = clamp((o[k] || 0) + x, lo, hi); };
  const mul = (o, k, x, lo, hi) => { o[k] = clamp((o[k] || 0) * x, lo, hi); };
  const budg = (C, keys, x) => { const B = C.fiscal.budget || (C.fiscal.budget = {}); keys.forEach((k) => { B[k] = Math.max(0, (B[k] || 0) * x); }); };
  const POLICIES = {
    monetary: { name: 'Monetary policy', opts: [
      ['Raise the policy rate by 0.5 points', (C) => bump(C.bot, 'rate', 0.005, 0.005, 0.5)], ['Raise the policy rate by 1 point', (C) => bump(C.bot, 'rate', 0.01, 0.005, 0.5)], ['Raise the policy rate by 2 points', (C) => bump(C.bot, 'rate', 0.02, 0.005, 0.5)],
      ['Cut the policy rate by 0.5 points', (C) => bump(C.bot, 'rate', -0.005, 0.005, 0.5)], ['Cut the policy rate by 1 point', (C) => bump(C.bot, 'rate', -0.01, 0.005, 0.5)], ['Cut the policy rate by 2 points', (C) => bump(C.bot, 'rate', -0.02, 0.005, 0.5)],
      ['Raise bank reserve requirements by 2 points', (C) => bump(C.bot, 'rr', 0.02, 0, 0.5)], ['Lower bank reserve requirements by 2 points', (C) => bump(C.bot, 'rr', -0.02, 0, 0.5)],
      ['Print money (quantitative easing, +5% money supply)', (C) => { C.M *= 1.05; C.piE = clamp(C.piE + 0.01, -0.1, 1); }], ['Tighten the money supply (−3%)', (C) => { C.M *= 0.97; C.piE = clamp(C.piE - 0.005, -0.1, 1); }]] },
    tax: { name: 'Fiscal policy: taxes', opts: [
      ['Raise VAT by 2 points', (C) => bump(C.fiscal, 'vat', 0.02, 0, 0.4)], ['Cut VAT by 2 points', (C) => bump(C.fiscal, 'vat', -0.02, 0, 0.4)], ['Raise corporate tax by 5 points', (C) => bump(C.fiscal, 'corp', 0.05, 0, 0.6)], ['Cut corporate tax by 5 points', (C) => bump(C.fiscal, 'corp', -0.05, 0, 0.6)],
      ['Raise income tax (PAYE) by 10%', (C) => mul(C.fiscal, 'payeMult', 1.1, 0, 3)], ['Cut income tax (PAYE) by 10%', (C) => mul(C.fiscal, 'payeMult', 0.9, 0, 3)], ['Raise the small business (presumptive) tax by 1 point', (C) => bump(C.fiscal, 'presumptive', 0.01, 0, 0.2)],
      ['Cut the small business (presumptive) tax by 1 point', (C) => bump(C.fiscal, 'presumptive', -0.01, 0, 0.2)], ['Raise the rental income tax by 5 points', (C) => bump(C.fiscal, 'rentalTax', 0.05, 0, 0.5)], ['Cut the rental income tax by 5 points', (C) => bump(C.fiscal, 'rentalTax', -0.05, 0, 0.5)]] },
    spend: { name: 'Fiscal policy: government spending', opts: [
      ['Raise the whole budget by 10%', (C) => budg(C, Object.keys(C.fiscal.budget || {}), 1.1)], ['Cut the whole budget by 10% (austerity)', (C) => budg(C, Object.keys(C.fiscal.budget || {}), 0.9)], ['Raise education spending by 25%', (C) => budg(C, ['edu'], 1.25)],
      ['Raise health spending by 25%', (C) => budg(C, ['health'], 1.25)], ['Raise infrastructure spending by 25%', (C) => budg(C, ['works'], 1.25)], ['Raise police and courts spending by 25%', (C) => budg(C, ['police', 'courts'], 1.25)],
      ['Double social protection (cash transfers)', (C) => budg(C, ['social'], 2)], ['Raise agriculture spending by 25%', (C) => budg(C, ['agri'], 1.25)], ['Raise government purchases of goods by 20%', (C) => budg(C, ['goods'], 1.2)], ['Cut government purchases of goods by 20%', (C) => budg(C, ['goods'], 0.8)]] },
    trade: { name: 'Trade and exchange rate', opts: [
      ['Raise import tariffs by 5 points', (C) => bump(C.fiscal, 'tariff', 0.05, 0, 1)], ['Cut import tariffs by 5 points', (C) => bump(C.fiscal, 'tariff', -0.05, 0, 1)], ['Remove all import tariffs (free trade)', (C) => { C.fiscal.tariff = 0; }], ['Protect local industry (tariffs +15 points)', (C) => bump(C.fiscal, 'tariff', 0.15, 0, 1)],
      ['Devalue the currency by 10%', (C) => { C.fx *= 1.1; }], ['Revalue the currency by 8%', (C) => { C.fx *= 0.92; }], ['Export promotion campaign (+10% foreign demand)', (C) => { C.worldDemand = (C.worldDemand || 1) * 1.1; }],
      ['Ban most imports (tariffs set to 60%)', (C) => { C.fiscal.tariff = 0.6; }], ['Build up foreign reserves (+10%)', (C) => { C.bot.reserves *= 1.1; C.fx *= 1.02; }], ['Lower port and customs charges', (C) => { bump(C.fiscal, 'tariff', -0.02, 0, 1); C.worldDemand = (C.worldDemand || 1) * 1.03; }]] },
    labour: { name: 'Labour and social security', opts: [
      ['Raise the minimum wage by 10%', (C) => { C.labour.minWage = r0(C.labour.minWage * 1.1); }], ['Raise the minimum wage by 25%', (C) => { C.labour.minWage = r0(C.labour.minWage * 1.25); }], ['Cut the minimum wage by 10%', (C) => { C.labour.minWage = r0(C.labour.minWage * 0.9); }],
      ['Raise social security (NSSF) contributions by 2 points', (C) => bump(C.fiscal, 'nssf', 0.02, 0, 0.3)], ['Cut social security (NSSF) contributions by 2 points', (C) => bump(C.fiscal, 'nssf', -0.02, 0, 0.3)], ['Cut the skills levy by 1 point', (C) => bump(C.fiscal, 'sdl', -0.01, 0, 0.1)], ['Raise the skills levy by 1 point', (C) => bump(C.fiscal, 'sdl', 0.01, 0, 0.1)],
      ['Raise public sector wages by 10%', (C) => mul(C.fiscal, 'payMult', 1.1, 0.3, 3)], ['Cut public sector wages by 10%', (C) => mul(C.fiscal, 'payMult', 0.9, 0.3, 3)], ['Public works jobs programme', (C) => { budg(C, ['works'], 1.3); budg(C, ['social'], 1.2); }]] },
    social: { name: 'Education and health', opts: [
      ['Subsidise university tuition by 25 points', (C) => bump(C.fiscal, 'eduSubsidy', 0.25, 0, 1)], ['Remove tuition subsidies', (C) => { C.fiscal.eduSubsidy = 0; }], ['Student loans cover 20 points more', (C) => bump(C.edu, 'loanCover', 0.2, 0, 1)], ['Student loans cover 20 points less', (C) => bump(C.edu, 'loanCover', -0.2, 0, 1)],
      ['Add 5 university places per programme', (C) => bump(C.univ, 'extraSeats', 5, 0, 1000)], ['Halve hospital fees', (C) => { C.health.fee = r0(C.health.fee * 0.5); }], ['Raise hospital fees by 50%', (C) => { C.health.fee = r0(C.health.fee * 1.5); }],
      ['Invest in hospitals (health quality +10%)', (C) => { C.healthQ = clamp(C.healthQ * 1.1, 0.3, 2); }], ['Train teachers (education quality +5%)', (C) => { C.eduQ = clamp(C.eduQ * 1.05, 0.3, 2); }], ['National vaccination campaign', (C) => { C.healthQ = clamp(C.healthQ * 1.05, 0.3, 2); budg(C, ['health'], 1.1); }]] },
    business: { name: 'Business and financial regulation', opts: [
      ['Stronger tax enforcement (more audits)', (C) => bump(C.tra, 'audit', 0.1, 0, 1)], ['Fewer tax audits', (C) => bump(C.tra, 'audit', -0.1, 0, 1)], ['Tax amnesty: penalties cancelled', (C, s, c) => { orgsOf(s, c, (o) => o.kind !== 'inst').forEach((o) => { o.penalties = 0; o.enforce = 0; o.dues.forEach((d) => { d.overdue = false; d.due = Math.max(d.due, s.day + 20); }); }); }],
      ['Cut red tape (productivity +2%)', (C) => { C.mods.tech *= 1.02; }], ['Credit guarantee scheme (government lending limit +50%)', (C) => { C.bot.govLendLimit *= 1.5; }], ['Stricter bank rules (reserves +1 point)', (C) => bump(C.bot, 'rr', 0.01, 0, 0.5)],
      ['Halve mobile money fees', (C) => { C.bot.mmFee = +(C.bot.mmFee * 0.5).toFixed(4); }], ['Cap telecom prices', (C) => { C.tcra.cap = 1; }], ['Remove the telecom price cap', (C) => { C.tcra.cap = 0; }], ['Anti-corruption drive (police and courts stronger)', (C) => { C.police = clamp(C.police + 0.1, 0, 1); C.courtQ = clamp(C.courtQ + 0.05, 0, 1); }]] },
    sectors: { name: 'Agriculture, energy, infrastructure and migration', opts: [
      ['Fertiliser subsidy for farmers (+10 points)', (C) => bump(C.agri, 'subsidy', 0.1, 0, 1)], ['Release the national food reserve', (C) => { C.agri.reserve = Math.max(0, (C.agri.reserve || 0) * 0.5); C.prices.food *= 0.95; }], ['Cut electricity tariffs by 20%', (C) => mul(C.works, 'powerTariff', 0.8, 0.2, 5)], ['Raise electricity tariffs by 20%', (C) => mul(C.works, 'powerTariff', 1.2, 0.2, 5)],
      ['Cut water tariffs by 20%', (C) => mul(C.works, 'waterTariff', 0.8, 0.2, 5)], ['Cap transport fares at today\'s price', (C) => { C.works.fareCap = r0(C.prices.transport); }], ['Big infrastructure project (roads, ports, power)', (C, s, c) => { C.infraStock = (C.infraStock || 1) * 1.05; govOut(s, c, 20e6 * C.cpi / 100, 'Infrastructure project'); }],
      ['Halve visa fees', (C) => { C.immig.visa = r0(C.immig.visa * 0.5); }], ['Halve work permit fees', (C) => { C.immig.permit = r0(C.immig.permit * 0.5); }], ['Raise citizenship fees by 50%', (C) => { C.immig.citizenship = r0(C.immig.citizenship * 1.5); }]] },
  };
  POLICIES.targets = { name: 'Policies aimed at one indicator', opts: [
    ['Fight inflation (policy rate +2, money supply −3%)', (C) => { bump(C.bot, 'rate', 0.02, 0.005, 0.5); C.M *= 0.97; C.piE = clamp(C.piE - 0.01, -0.1, 1.5); }],
    ['Cut unemployment (public works and a hiring subsidy)', (C) => { budg(C, ['works', 'social'], 1.25); C.wageIdx = clamp(wIdx(C) * 0.97, 0.4, 2); }],
    ['Boost growth (tax cut and infrastructure spending)', (C) => { bump(C.fiscal, 'vat', -0.01, 0, 0.4); budg(C, ['works'], 1.2); C.mods.tech *= 1.01; }],
    ['Defend the currency (rate +1, sell reserves)', (C) => { bump(C.bot, 'rate', 0.01, 0.005, 0.5); C.bot.reserves *= 0.9; C.fx *= 0.95; }],
    ['Cut the budget deficit (spending −10%, VAT +1)', (C) => { budg(C, Object.keys(C.fiscal.budget || {}), 0.9); bump(C.fiscal, 'vat', 0.01, 0, 0.4); }],
    ['Reduce public debt (sell state assets, repay 5%)', (C, s, c) => { const x = C.gov.debt * 0.05; C.gov.debt -= x; govOut(s, c, x, 'Debt repayment'); }],
    ['Reduce inequality (higher top income tax, cash transfers)', (C) => { mul(C.fiscal, 'payeMult', 1.08, 0, 3); budg(C, ['social'], 1.5); }],
    ['Improve the trade balance (export promotion, tariffs +5)', (C) => { C.worldDemand = (C.worldDemand || 1) * 1.08; bump(C.fiscal, 'tariff', 0.05, 0, 1); }],
    ['Raise wellbeing (culture, sport and recreation)', (C, s, c) => { budg(C, ['goods'], 1.1); C.pop.forEach((id) => { const p = s.players[id]; p.wellbeing = clamp(p.wellbeing + 4, 0, 100); }); }],
    ['Raise health (free clinics for a month)', (C, s, c) => { C.health.fee = r0(C.health.fee * 0.5); C.healthQ = clamp(C.healthQ * 1.05, 0.3, 2); budg(C, ['health'], 1.15); }]] };
  // players who lead a public institution can introduce the policies of their field
  const POLICY_INST = { bot: ['monetary', 'targets'], mof: ['tax', 'spend', 'trade', 'labour', 'targets'], tra: ['tax', 'business'], edu: ['social'], health: ['social'], trade: ['trade', 'business'], agri: ['sectors'], works: ['sectors'], labour: ['labour'], immig: ['sectors'], tcra: ['business'] };
  function policyCats(s, p) { const o = p.member ? null : null; const out = []; Object.keys(POLICY_INST).forEach((t) => { const io = instOf(s, p.country, t); const e = io && io.staff.find((x) => x.pid === p.id); if (e && e.role <= 1) POLICY_INST[t].forEach((k) => { if (!out.includes(k)) out.push(k); }); }); return out; }
  function applyPolicy(s, a) {
    const cs0 = a.country === 'all' ? s.cids : [a.country].filter((x) => s.countries[x]); if (!cs0.length) return no('Choose a country');
    const P = POLICIES[a.cat]; const o = P && P.opts[numf(a.opt)]; if (!o) return no('Choose a policy');
    cs0.forEach((c) => { const C = s.countries[c]; o[1](C, s, c); (C.policyLog || (C.policyLog = [])).push({ d: s.day, cat: P.name, t: o[0], by: a.by || null }); if (C.policyLog.length > 40) C.policyLog.shift(); s.seq += 1;
      news(s, c, a.by ? 'POLICY CHANGE in {c} by {b}: {t}' : 'POLICY CHANGE in {c}: {t}', { c: C.name, t: o[0], b: a.by }, 'policy'); log(s, c, a.by || 'Administrator', 'policy change: {t}', { t: o[0] }); });
    return ok('Policy introduced: {t}', { t: o[0] });
  }
  // ---- the winner: a combination of wealth, health, wellbeing and how the player lives with others
  const scoreW = (s) => { const W = Object.assign({ w: 50, h: 20, b: 15, s: 15 }, s.cfg.scoreW || {}); const t = W.w + W.h + W.b + W.s || 1; return { w: W.w / t, h: W.h / t, b: W.b / t, s: W.s / t, raw: W }; };
  function socialScore(p) { const share = (p.given || 0) / Math.max(1, p.earnedT || 0); const g = clamp(share / 0.05, 0, 1); const asked = p.helpAsk || 0; return r0(asked ? 60 * g + 40 * clamp((p.helpYes || 0) / asked, 0, 1) : 100 * g); }
  function scoreParts(s, p, w, maxW) {
    const ws = maxW > 0 ? 100 * Math.log10(1 + Math.max(0, w) / 1000) / Math.log10(1 + maxW / 1000) : 0; const W = scoreW(s);
    const parts = { wealth: r0(ws), health: r0(p.health || 0), wellbeing: r0(p.wellbeing || 0), social: socialScore(p) };
    const pen = Math.min(20, 5 * (p.record || []).length) + 100 * restPenalty(s, p) * 0.2;
    parts.total = +clamp(W.w * parts.wealth + W.h * parts.health + W.b * parts.wellbeing + W.s * parts.social - pen, 0, 100).toFixed(1); parts.penalty = r0(pen); return parts;
  }
  function scoreAll(s) { const L = Object.values(s.players).filter((p) => !p.removed); const maxW = Math.max(1, ...L.filter((p) => !p.isBot).map((p) => p.nw || 0)); const out = {}; L.forEach((p) => { out[p.id] = scoreParts(s, p, p.nw || 0, maxW); }); return { maxW, by: out }; }
  // monthly archive of each player's income, spending, net worth and decisions (statements since the start)
  function monthArchive(s) {
    Object.values(s.players).forEach((p) => { if (p.isBot || p.removed) return; const M = p.mf || { i: {}, o: {} }; const R = (o) => { const x = {}; Object.keys(o).forEach((k) => { x[k] = r0(o[k]); }); return x; };
      const inc = Object.values(M.i).reduce((t, x) => t + x, 0), sp = Object.values(M.o).reduce((t, x) => t + x, 0);
      (p.monthly || (p.monthly = [])).push({ m: Math.round(s.day / MONTH), d: s.day, i: R(M.i), o: R(M.o), inc: r0(inc), sp: r0(sp), nw: r0(p.nw || 0), cash: r0(p.cash), dep: r0(p.deposit), health: r0(p.health), wb: r0(p.wellbeing), acts: (p.actM || []).slice() });
      p.mf = { i: {}, o: {} }; p.actM = []; });
  }
  function historyView(s, p) {
    const cur = p.mf || { i: {}, o: {} }; const R = (o) => { const x = {}; Object.keys(o).forEach((k) => { x[k] = r0(o[k]); }); return x; };
    const now = { m: Math.floor(s.day / MONTH) + 1, d: s.day, cur: true, i: R(cur.i), o: R(cur.o), inc: r0(Object.values(cur.i).reduce((t, x) => t + x, 0)), sp: r0(Object.values(cur.o).reduce((t, x) => t + x, 0)), nw: r0(p.nw || 0), cash: r0(p.cash), dep: r0(p.deposit), health: r0(p.health), wb: r0(p.wellbeing), acts: (p.actM || []).slice() };
    return { months: (p.monthly || []).concat([now]).reverse(), companies: Object.values(s.orgs).filter((o) => !o.system && o.kind !== 'inst' && (o.owners.includes(p.id) || o.founder === p.id)).map((o) => ({ id: o.id, name: o.name, open: o.open, hist: (o.fsHist || []).slice().reverse() })) };
  }
  const NEW46 = {
    requestAI: requestAI0,
    setSelfRole(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.open || !o.owners.includes(p.id) || o.kind === 'inst') return no('Only owners can decide this'); const r = a.role; if (!FIRM_ROLES[r]) return no('Choose a post');
      o.self = o.self || {};
      if (!a.on) { if (o.self[r] === p.id) delete o.self[r]; return ok('You no longer work as {t} in {o}.', { t: roleTitle(o, r), o: o.name }); }
      if (o.self[r] && o.self[r] !== p.id) return no('Another owner already holds this post.');
      if (o.self[r] === p.id) return no('You already hold this post.');
            const e = hoursOk(s, p, { own: ownerHours(s, p) + ROLE_H[r] }); if (e) return e;
      o.self[r] = p.id; return ok('You now work as {t} in {o} ({h} hours a day).', { t: roleTitle(o, r), o: o.name, h: ROLE_H[r] });
    },
    addRole(s, p, a, C) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst') return no('Not allowed'); const r = a.role; if (!FIRM_ROLES[r]) return no('Choose a post');
      const e = o.staff.find((x) => x.pid === a.pid); if (!e) return no('Not an employee'); const q = s.players[e.pid]; if (rolesOf(e).includes(r)) return no('{n} already holds this post.', { n: q.name });
      const R = FIRM_ROLES[r]; if (R.kind === 'prof' && q.edu.level < 1) return no('{n} does not have the qualification for this post (a diploma or higher is needed).', { n: q.name });
      if (!q.isBot) { const raw = [q.job.role].concat(q.job.extra || []).reduce((t, x) => t + (ROLE_H[x] || 6), 0) + ROLE_H[r]; if (raw > MAX_WORK_H) return no('{n} would work more than 8 hours a day in this company with another post.', { n: q.name }); const h = hourPlan(s, q, { job: jobHours(q) + ROLE_H[r] }); if (h.free < 0) return no('{n} does not have enough hours in the day for another post.', { n: q.name }); }
      const extra = num(a.wage); e.extra = (e.extra || []).concat(r); e.wage += extra; if (q.job) { q.job.extra = e.extra.slice(); q.job.wage = e.wage; }
      note(s, q.id, '{o} gave you a second post: {t} (+{x}/month).', { o: o.name, t: roleTitle(o, r), x: money(extra) }, 'job');
      return ok('{n} now also works as {t}.', { n: q.name, t: roleTitle(o, r) });
    },
    removeRole(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); const e = o.staff.find((x) => x.pid === a.pid); if (!e || !(e.extra || []).includes(a.role)) return no('Not found');
      e.extra = e.extra.filter((x) => x !== a.role); const q = s.players[e.pid]; if (q && q.job) q.job.extra = e.extra.slice(); return ok('Post removed');
    },
    paySalaries(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst') return no('Not allowed');
      const list = o.staff.filter((e) => e.owed > 0 && (!a.pid || e.pid === a.pid)); if (!list.length) return no('No salaries are due.');
      const F = s.countries[o.country].fiscal; const need = list.reduce((t, e) => t + e.owed * (1 + F.nssf + F.sdl + 0.005), 0);
      if (o.cash < need) return no('{o} needs {x} to pay these salaries (including social security and levies) but has {y}. Add money to the company first.', { o: o.name, x: money(need), y: money(o.cash) });
      let n = 0, tot = 0; list.forEach((e) => { tot += e.owed; if (payStaff(s, o, e, false)) n++; }); o.arrearsMonths = o.staff.reduce((m, e) => Math.max(m, e.arrears || 0), 0);
      return ok('Paid {n} salary(ies): {x} gross.', { n, x: money(tot) });
    },
    setAutoSalary(s, p, a) { const o = s.orgs[a.orgId]; if (!canManage(p, o)) return no('Not allowed'); o.autoSalary = !!a.on; return ok(a.on ? 'Salaries are now paid automatically at the end of each month when the company has the cash.' : 'You pay salaries yourself with the Pay button.'); },
    giveHelp(s, p, a, C) {
      const x = num(a.amount); if (!(x > 0)) return no('Enter an amount.'); if (p.cash + p.deposit < x) return no('Not enough money.');
      const to = a.to || 'family'; let msg;
      if (to === 'family') { const paid = pay(s, p, x); demandAdd(s, p.country, 'food', paid * 0.6); demandAdd(s, p.country, 'retail', paid * 0.4); p.givenFam = (p.givenFam || 0) + paid; p.wellbeing = clamp(p.wellbeing + Math.min(6, 2 + paid / 100000), 0, 100); msg = 'You sent {x} to your relatives. Your family is grateful.'; }
      else if (to === 'needy') {
        const poor = C.pop.map((id) => s.players[id]).filter((q) => q && q.id !== p.id && !q.removed && !q.jail).sort((a, b) => (a.cash + a.deposit) - (b.cash + b.deposit)).slice(0, 3);
        const paid = pay(s, p, x); if (poor.length) poor.forEach((q) => { const y = paid / poor.length; q.cash += y; earn(q, 'help from a well-wisher', y, true); note(s, q.id, '{n} gave you {x} to support you.', { n: p.name, x: money(y) }, 'money'); }); else govIn(s, p.country, paid, 'Donations for the needy');
        p.givenNeedy = (p.givenNeedy || 0) + paid; p.wellbeing = clamp(p.wellbeing + 4, 0, 100); msg = 'You gave {x} to support citizens in need.';
      } else {
        const q = s.players[to]; if (!q || q.removed || q.id === p.id) return no('Choose who to help.'); const paid = pay(s, p, x); q.cash += paid; earn(q, 'help from ' + p.name, paid, true); note(s, q.id, '{n} gave you {x} to support you.', { n: p.name, x: money(paid) }, 'money'); p.wellbeing = clamp(p.wellbeing + 3, 0, 100); msg = 'You gave {x} to ' + q.name + '.';
      }
      p.given = (p.given || 0) + x; spend(p, 'help to others', x); log(s, p.country, p.name, 'helped others with {x}', { x: money(x) }); return ok(msg, { x: money(x) });
    },
    answerMoneyReq(s, p, a) {
      const r = (s.moneyReqs || {})[a.id]; if (!r || r.status !== 'pending') return no('This request was already handled.'); const o = s.orgs[r.orgId]; if (!o || !o.owners.includes(p.id)) return no('Not allowed');
      if (!a.accept) { r.status = 'refused'; return ok('You refused. The manager must manage with the cash the company has; unpaid salaries can still take it to court.'); }
      const x = a.amount != null && a.amount !== '' ? num(a.amount) : r.amount; if (!(x > 0)) return no('Enter an amount.');
      const src = String(a.from || 'wallet'); let paid = 0, fromTxt = '';
      if (src === 'wallet') { if (p.cash < x) return no('Your wallet has only {x}. Choose your bank or another business.', { x: money(p.cash) }); p.cash -= x; paid = x; fromTxt = 'your wallet'; spend(p, 'money for my company', paid); }
      else if (src === 'bank') { if (p.deposit < x) return no('Your bank savings are only {x}.', { x: money(p.deposit) }); const b = s.orgs[p.bankId]; p.deposit -= x; if (b) b.cash -= x; bankTx(s, p, x, 'To {o}', { o: o.name }, 'out'); paid = x; fromTxt = 'your bank savings'; spend(p, 'money for my company', paid); }
      else if (src.startsWith('org:')) { const g = s.orgs[src.slice(4)]; if (!g || !g.open || g.id === o.id || !g.owners.includes(p.id) || g.kind === 'inst') return no('Choose one of your other businesses'); const need2 = x * xr(s, p.country, g.country); if (g.cash < need2) return no('{g} has only {x} in cash.', { g: g.name, x: money(g.cash) }); g.cash -= need2; g.capOut = (g.capOut || 0) + need2; paid = x; fromTxt = g.name; }
      else return no('Choose where the money comes from');
      o.cash += paid * xr(s, p.country, o.country); o.capIn = (o.capIn || 0) + paid; r.status = 'paid'; r.paid = r0(paid);
      const m = s.players[r.by]; if (m) note(s, m.id, '{n} sent {x} to {o}.', { n: p.name, x: money(paid), o: o.name }, 'biz'); return ok('You sent {x} to {o} from {f}.', { x: money(paid), o: o.name, f: fromTxt });
    },
    instPolicy(s, p, a) {
      const cats = policyCats(s, p); if (!cats.includes(a.cat)) return no('Only the heads of the right institution can introduce this policy.');
      const C = s.countries[p.country]; const last = (C.policyBy || {})[p.id] || -99; if (s.day - last < 7) return no('Your institution can introduce one policy change a week. Next on {d}.', { d: 'D' + (last + 7) });
      const r = applyPolicy(s, { country: p.country, cat: a.cat, opt: a.opt, by: p.name }); if (r.ok) (C.policyBy || (C.policyBy = {}))[p.id] = s.day; return r;
    },
    showHistory(s, p, a) { p.showHist = !!a.on; return ok(a.on ? 'Your statements since the start are shown in the Money tab.' : 'Statements closed.'); },
    setHalfPay(s, p, a) {
      if (!pupil(p)) return no('Only pupils in primary or secondary school need this.');
      if (!a.on) { p.halfPay = false; if (p.job) release(s, p.id, 'You left your job to concentrate on school.'); if (p.cj && cjList(s)[p.cj]) { cjList(s)[p.cj].worker = null; p.cj = null; s._cjI = null; } return ok('You concentrate on school. The government pays your daily costs.'); }
      p.halfPay = true; return ok('You may work while at school, but you receive only half of the pay.');
    },
  };
  Object.assign(ACTIONS, NEW46);
  // school enrolment: pupils stop working unless they agree to half pay
  ['sitPSLE', 'enrolSecondary'].forEach((k) => { const f = ACTIONS[k]; ACTIONS[k] = (s, p, a, C) => { const r = f(s, p, a, C); if (r.ok && !p.isBot) { if (a.halfPay) p.halfPay = true; else if (p.job || p.cj) { p.halfPay = false; if (p.job) release(s, p.id, null); if (p.cj && cjList(s)[p.cj]) { cjList(s)[p.cj].worker = null; p.cj = null; s._cjI = null; } r.msg += ' ' + 'You left your work for school. The government pays your daily costs while you study.'; } } return r; }; });
  // 4.13 relatives: a contribution answer; no return during a ban; banks want a fixed address
  ACTIONS.famAnswer = (s, p, a) => {
    const F = p.fam; if (!F || !F.ask) return no('Your relatives are not asking for anything now.');
    const amt = F.ask.amt; F.ask = null;
    if (a.pay) { const paid = pay(s, p, amt); if (paid < amt - 1) { F.t = clamp(F.t + 8, 0, 100); return ok('You could give only {x}. Your relatives grumble.', { x: money(paid) }); } spend(p, 'family', paid); p.givenFam = (p.givenFam || 0) + paid; demandAdd(s, p.country, 'food', paid * 0.6); demandAdd(s, p.country, 'energy', paid * 0.2); demandAdd(s, p.country, 'water', paid * 0.2); F.t = clamp(F.t - 20, 0, 100); F.paidN = (F.paidN || 0) + 1; return ok('You gave your relatives {x}. The house is calmer, but they still expect you to move out soon.', { x: money(paid) }); }
    F.t = clamp(F.t + 15, 0, 100); p.wellbeing = clamp(p.wellbeing - 4, 0, 100); return ok('You refused. Your relatives are angry and talk about you behind your back.');
  };
  { const f = ACTIONS.chooseHome; ACTIONS.chooseHome = (s, p, a, C) => { if (a.houseId === 'family' && p.fam && p.fam.ban && s.day < p.fam.ban && p.home !== 'family') return no('Your relatives will not take you back before {d}. Rent a room or build a house.', { d: { day: p.fam.ban } }); return f(s, p, a, C); }; }
  { const f = ACTIONS.applyLoan; ACTIONS.applyLoan = (s, p, a, C) => { const F = p.fam; if (!p.isBot && p.home === 'family' && F && F.since != null && s.day - F.since > 3 * MONTH && num(a.amount) > 2e6 * C.cpi / 100) return no('Banks lend large amounts only to people with a fixed address. You have lived on your relatives\' floor for months: rent or build a house first.'); return f(s, p, a, C); }; }
  // professional posts pay at least the pay scale for the education they ask for
  { const f = ACTIONS.postJob; ACTIONS.postJob = (s, p, a, C) => { const had = new Set(Object.keys(s.jobs)); const r = f(s, p, a, C); if (!r.ok) return r; const j = Object.values(s.jobs).find((x) => !had.has(x.id));
    if (j && j.kind === 'prof') { const fl = mktWage(C, Math.max(1, j.minLevel || 1)); if (j.wage < fl) { j.wage = fl; return ok('Vacancy advertised. The salary was raised to the pay scale for a {l}: {x}/month.', { l: LEVELS[Math.max(1, j.minLevel || 1)], x: money(fl) }); } } return r; }; }
  // study application: stipend and tuition loan the student asks the government for
  { const f = ACTIONS.applyStudy; ACTIONS.applyStudy = (s, p, a, C) => { const r = f(s, p, a, C); if (r.ok && p.applied) { const mw = s.countries[p.country].labour.minWage; if (a.heslb) { p.applied.stipend = a.stipend != null && a.stipend !== '' ? clamp(num(a.stipend), 0, r0(mw * 1.5)) : null; p.applied.tLoan = a.tuitionLoan != null && a.tuitionLoan !== '' ? num(a.tuitionLoan) : null; } } return r; }; }
  // fire: salaries owed must be paid first
  { const f = ACTIONS.fire; ACTIONS.fire = (s, p, a, C) => { const o = s.orgs[a.orgId]; const e = o && o.staff.find((x) => x.pid === a.pid); if (e && e.owed > 0 && canManage(p, o)) { if (!payStaff(s, o, e, false)) return no('Pay the salary you owe ({x}) before laying off this person.', { x: money(e.owed) }); } return f(s, p, a, C); }; }


  const fmtN = (x, d) => Number(x).toLocaleString('en-US', { maximumFractionDigits: d || 0 });
  function heldMap(s, ix) { if (ix && ix.held) return ix.held; const m = {}; for (const h of Object.values(s.players)) if (h.port) for (const k in h.port.sh) m[k] = (m[k] || 0) + h.port.sh[k]; for (const h of Object.values(s.orgs)) if (h.port) for (const k in h.port.sh) m[k] = (m[k] || 0) + h.port.sh[k]; if (ix) ix.held = m; return m; }
  function dseView(s, p, ix) {
    const c = p.country; const M = mkt(s, c); const C = s.countries[c]; const P = portOf(p);
    const HM = heldMap(s, ix); const L = Object.values(M.listed).map((x) => { const o = s.orgs[x.id]; const held = HM[x.id] || 0; return { id: x.id, name: o ? o.name : '?', ind: o ? (IND[o.ind] || {}).name || o.kind : '', price: x.price, chg: x.prev ? +((x.price / x.prev - 1) * 100).toFixed(2) : 0, avail: Math.max(0, x.float - held), cap: r0(x.price * x.shares), hist: x.hist.slice(-12), pe: o && o.lastProfitM > 0 ? +((x.price * x.shares) / (o.lastProfitM * 12)).toFixed(1) : null, mine: P.sh[x.id] || 0, ipo: x.treasury > 0, bid: +(x.price * (1 - SPREAD)).toFixed(2), ask: +(x.price * (1 + SPREAD)).toFixed(2), vol: x.vol || 0, volT: x.volT || 0, limit: x.limit || null, dy: o && o.lastProfitM > 0 ? +((o.lastProfitM * 0.3 * 12) / (x.price * x.shares) * 100).toFixed(1) : 0 }; }).sort((a, b) => b.cap - a.cap);
    const rates = Object.keys(BONDS).map((k) => ({ k, name: BONDS[k].name, days: BONDS[k].days, rate: +((C.bot.rate + BONDS[k].add + (k === 'tbill' ? 0 : (C.bondRate || C.bot.rate + 0.03) - C.bot.rate)) * 100).toFixed(2) }));
    const fx = [{ k: 'USD', name: 'US dollar', rate: C.fx }].concat(s.cids.filter((x) => x !== c).map((x) => ({ k: x, name: s.countries[x].currency, rate: +(1 / xr(s, c, x)).toFixed(3) })));
    const und = Object.keys(UNDER).map((k) => ({ k, name: UNDER[k].name, spot: +spot(s, c, k).toFixed(2) }));
    const posOf = (P) => ({ sh: Object.keys(P.sh).map((id) => ({ id, name: (s.orgs[id] || {}).name, qty: P.sh[id], value: r0((mkt(s, (s.orgs[id] || {}).country || c).listed[id] || {}).price * P.sh[id] || 0) })), bonds: P.bonds.map((b) => ({ id: b.id, name: BONDS[b.type].name, face: b.face, rate: +(b.rate * 100).toFixed(2), mat: b.mat, value: r0(bondValue(s, b)) })), fx: Object.keys(P.fx).map((k) => ({ k, name: k === 'USD' ? 'USD' : s.countries[k].currency, amt: +P.fx[k].toFixed(2), value: r0(fxValue(s, k, P.fx[k], c)) })), fut: P.fut.map((f) => ({ id: f.id, u: UNDER[f.u] ? UNDER[f.u].name : (s.orgs[f.u.slice(3)] || {}).name, side: f.side, N: f.N, p0: +f.p0.toFixed(2), now: +spot(s, f.c, f.u).toFixed(2), pnl: r0(futPnl(s, f)), margin: f.margin, exp: f.exp })), opt: P.opt.map((o) => ({ id: o.id, u: UNDER[o.u] ? UNDER[o.u].name : (s.orgs[o.u.slice(3)] || {}).name, call: o.call, K: o.K, now: +spot(s, o.c, o.u).toFixed(2), paid: r0(o.paid), value: r0(optValue(s, o)), exp: o.exp })), bets: P.bets.map((b) => ({ q: b.q, side: b.side, stake: b.stake, odds: b.odds })) }); const pos = posOf(P);
    const preds = M.preds.map((q) => ({ id: q.id, t: predQs[q.k].t, p: { c: C.name, x: q.x, cur: C.currency }, end: q.end, done: q.done, result: q.result || null, final: q.final != null ? q.final : null, open: !q.done && s.day <= q.end - 5 }));
    const orgsP = p.owns.concat(p.job && p.job.role === 'manager' && s.orgs[p.job.orgId] ? [p.job.orgId] : []).map((id) => s.orgs[id]).filter((o) => o && o.open && o.kind !== 'inst').map((o) => ({ id: o.id, name: o.name, cash: r0(o.cash), port: r0(portValue(s, o, o.country)), listed: !!M.listed[o.id], legal: o.legal, canList: o.owners.includes(p.id) && o.legal === 'limited' && !M.listed[o.id], age: s.day - (o.createdDay || 0), autoInvest: o.autoInvest || 0, pos: posOf(portOf(o)) }));
    return { name: c === s.cids[0] && /tanzania|kilima/i.test(C.name) ? 'Dar es Salaam Stock Exchange (DSE)' : C.name + ' Stock Exchange', idx: M.idx, hist: M.hist.slice(-24), listed: L, rates, fx, und, pos, preds, orgs: orgsP, total: r0(portValue(s, p, c)) };
  }

  // ------------------------------------------------------------------ statistics
  // more macroeconomic indicators (weekly)
  function extraInd(s, c, C, pl, lf, ws, real) {
    const gdpY = Math.max(1, C.last.gdpD * YEAR); const emp = pl.filter((p) => p.job); const rev = Object.values(C.gov.lastRevM || {}).reduce((t, x) => t + x, 0);
    let credit = 0; Object.values(s.loans).forEach((l) => { const b = s.orgs[l.bankId]; if (l.status === 'active' && b && b.country === c) credit += l.balance || 0; });
    const M = mkt(s, c); const cap = Object.values(M.listed || {}).reduce((t, L) => t + L.price * (L.shares || 0), 0); if (!C.dseBase && cap > 0) C.dseBase = cap;
    const poorLine = C.labour.minWage * 2; const m0 = C.mHist && C.mHist.length ? C.mHist[0] : C.M; (C.mHist || (C.mHist = [])).push(C.M); if (C.mHist.length > 52) C.mHist.shift();
    return {
      gdpPc: r0(real * YEAR / Math.max(1, pl.length)), tradeBal: r0(((C.flow.exp || 0) - (C.flow.imp || 0)) * YEAR), budGdp: +((rev - Object.values(C.gov.lastExpM || {}).reduce((t, x) => t + x, 0)) * 12 / gdpY * 100).toFixed(1), taxGdp: +(rev * 12 / gdpY * 100).toFixed(1),
      m2g: m0 ? +((C.M / m0 - 1) * 100).toFixed(1) : 0, credit: r0(credit), creditGdp: +(credit / gdpY * 100).toFixed(1), deposits: r0(pl.reduce((t, p) => t + (p.deposit || 0), 0)),
      avgWage: r0(emp.length ? emp.reduce((t, p) => t + (p.job.wage || 0), 0) / emp.length : 0), minWage: r0(C.labour.minWage), wageIdx: +wIdx(C).toFixed(2), poverty: +(ws.filter((w) => w < poorLine).length / Math.max(1, ws.length) * 100).toFixed(1),
      lfp: +(lf.length / Math.max(1, pl.length) * 100).toFixed(1), dse: C.dseBase ? +(cap / C.dseBase * 100).toFixed(1) : 100, lending: +(C.bot.rate * 100 + 4).toFixed(1), resM: +(C.bot.reserves * C.fx / Math.max(1, (C.flow.imp || 0) * MONTH)).toFixed(1), food: +(C.prices.food || 0).toFixed(0),
    };
  }
  function recordHist(s, initial) {
    s._hix = buildIx(s);
    s.cids.forEach((c) => {
      const C = s.countries[c];
      const prev = C.hist.length ? C.hist[C.hist.length - 1].cpi : 100;
      const yearAgo = C.hist.length >= 52 ? C.hist[C.hist.length - 52].cpi : (C.hist[0] ? C.hist[0].cpi : 100); const span = Math.min(52, Math.max(1, C.hist.length));
      C.infl = initial ? 0.04 : Math.pow(C.cpi / yearAgo, 52 / span) - 1;
      const q13 = C.hist.length >= 13 ? C.hist[C.hist.length - 13].cpi : (C.hist[0] ? C.hist[0].cpi : 100); C.infl13 = initial ? 0.04 : clamp(Math.pow(C.cpi / q13, 52 / Math.min(13, span)) - 1, -0.5, 5);
      if (!initial && s.day > 30) C.piE = clamp(C.piE + 0.1 * (C.infl - C.piE) + 0.15 * C.bot.credibility * (C.bot.target - C.piE), -0.05, 1.5);
      const pub = Object.values(C.gov.lastExpM)['Public wages'] || 0;
      const gdpD = initial ? Math.max(1, C.pop.length) * s.cfg.npcPerPlayer * 12000 * 1.4 : (C.flow.gdp + (C.gov.expD['Public wages'] || 0) + (C.npcRent || 0));
      C.last.gdpD = C.last.gdpD ? C.last.gdpD * 0.5 + gdpD * 0.5 : gdpD;
      const real = C.last.gdpD / (C.cpi / 100); C.last.real = real; if (!C.realBase || s.day === 28) C.realBase = real;
      C.trend = C.trend ? C.trend * 0.97 + real * 0.03 : real; C.realIdx = initial ? 1 : clamp((C.realIdx || 1) * 0.9 + (real / C.realBase) * 0.1, 0.5, 3);
      const pl = C.pop.map((id) => s.players[id]); const lf = pl.filter((p) => !(p.study && !p.study.part) && p.status !== 'applicant' && !p.jail && !p.moving);
      const unemp = lf.filter((p) => !p.job && !p.cj && !p.owns.some((o) => s.orgs[o] && s.orgs[o].open)).length;
      const ws = pl.map((p) => Math.max(0, wealth(s, p, s._hix))).sort((a, b) => a - b);
      const G = C.gov;
      C.hist.push({
        d: s.day, gdp: r0(C.last.gdpD * YEAR), real: r0(real * YEAR), cpi: +C.cpi.toFixed(2), infl: +(C.infl * 100).toFixed(2), unemp: initial ? 0 : +(lf.length ? unemp / lf.length * 100 : 0).toFixed(1),
        fx: +C.fx.toFixed(1), rate: +(C.bot.rate * 100).toFixed(2), debt: r0(G.debt + G.debtCB), debtGdp: +((G.debt + G.debtCB) / Math.max(1, C.last.gdpD * YEAR) * 100).toFixed(1), reserves: r0(C.bot.reserves),
        health: +avg(pl.map((p) => p.health), 0).toFixed(1), wellbeing: +avg(pl.map((p) => p.wellbeing), 0).toFixed(1), human: +avg(pl.map((p) => p.edu.level), 0).toFixed(2), gini: +gini(ws).toFixed(3),
        firms: orgsOf(s, c, (o) => !o.system && o.kind !== 'inst').length, exports: r0((C.flow.exp || 0) * YEAR), imports: r0((C.flow.imp || 0) * YEAR), deaths: C.deaths, crimes: C.crimes, convictions: C.convictions,
        pop: C.pop.length, piE: +(C.piE * 100).toFixed(2), infra: +C.infra.toFixed(3), bal: r0((C.last.balD || 0) * YEAR),
        ...(initial ? {} : extraInd(s, c, C, pl, lf, ws, real)),
      });
      if (C.hist.length > 3000) C.hist.shift();
    });
  }
  function gini(a) { const n = a.length; if (!n) return 0; const t = a.reduce((x, y) => x + y, 0); if (!t) return 0; let g = 0; a.forEach((v, i) => (g += (2 * (i + 1) - n - 1) * v)); return g / (n * t); }
  function publishStats(s, c) {
    const C = s.countries[c]; const h = C.hist[C.hist.length - 1]; if (!h) return;
    const comp = instComp(s, c, 'nbs'); const noise = (k, sc) => +(h[k] + (1 - clamp(comp, 0, 1)) * (rng(s) - 0.5) * sc).toFixed(2);
    C.stats = { d: s.day, infl: noise('infl', 6), unemp: noise('unemp', 8), real: r0(h.real * (1 + (1 - clamp(comp, 0, 1)) * (rng(s) - 0.5) * 0.1)), quality: comp >= 0.7 ? 'high' : comp >= 0.45 ? 'medium' : 'low' };
  }
  function score(s, c) {
    const C = s.countries[c]; const h = C.hist; if (h.length < 2) return { total: 0, parts: {}, weights: {} };
    const last = h[h.length - 1]; const first = h[Math.min(4, h.length - 1)]; const yrs = Math.max(0.25, (last.d - first.d) / YEAR);
    const tail = (k, n) => avg(h.slice(-n).map((x) => x[k]), 0);
    const g = Math.pow(Math.max(1, tail('real', 8)) / Math.max(1, first.real), 1 / yrs) - 1;
    const parts = {
      growth: clamp(50 + g * 100 * 8, 0, 100), inflation: clamp(100 - Math.abs(tail('infl', 13) - C.bot.target * 100) * 5, 0, 100), employment: clamp(100 - tail('unemp', 13) * 2.5, 0, 100),
      currency: s.cfg.closed ? 50 : clamp(60 - Math.log((last.fx / FX0) / (last.cpi / 100) * Math.pow(1.03, yrs)) * 60, 0, 100), debt: clamp(100 - Math.max(0, last.debtGdp - 40) * 1.2, 0, 100),
      human: clamp(last.human / 2.5 * 100, 0, 100), health: clamp(last.health, 0, 100), wellbeing: clamp(last.wellbeing, 0, 100), equality: clamp((1 - last.gini) * 100, 0, 100),
      lawOrder: clamp(100 - (C.crimes - C.convictions) * 30 / Math.max(5, C.pop.length) - C.deaths * 60 / Math.max(5, C.pop.length), 0, 100),
    };
    const W = s.cfg.closed ? { growth: 25, inflation: 15, employment: 15, currency: 0, debt: 10, human: 10, health: 7, wellbeing: 8, equality: 5, lawOrder: 5 } : { growth: 22, inflation: 13, employment: 13, currency: 10, debt: 9, human: 9, health: 7, wellbeing: 7, equality: 5, lawOrder: 5 };
    let total = 0; Object.keys(W).forEach((k) => (total += parts[k] * W[k] / 100));
    return { total: +total.toFixed(1), parts, weights: W, growth: +(g * 100).toFixed(2) };
  }
  function report(s) {
    const ix = buildIx(s); const SCM = Math.max(1, ...Object.values(s.players).filter((p) => !p.isBot && !p.removed).map((p) => wealth(s, p, ix)));
    const out = { title: s.title, day: s.day, years: +(s.day / YEAR).toFixed(1), countries: {}, ranking: [], weights: scoreW(s).raw };
    s.cids.forEach((c) => {
      const C = s.countries[c]; const pl = C.pop.map((id) => s.players[id]);
      out.countries[c] = {
        name: C.name, currency: C.currency, players: pl.length, humans: pl.filter((p) => !p.isBot).length, score: score(s, c), last: C.hist[C.hist.length - 1], first: C.hist[0],
        top: pl.map((p) => { const w = r0(wealth(s, p, ix)); const pen = restPenalty(s, p); const sc = scoreParts(s, p, w, SCM); return { id: p.id, name: p.name, email: p.email, isBot: p.isBot, wealth: w, restDays: p.restDays || 0, perf: r0(Math.max(0, w) * (1 - pen) * (0.7 + 0.3 * (p.health || 0) / 100)), qual: qualLabel(p), role: roleLabel(s, p), health: r0(p.health), record: p.record.length, nwMax: r0(p.nwMax != null ? Math.max(p.nwMax, w) : w), nwMin: r0(p.nwMin != null ? Math.min(p.nwMin, w) : w), lives: (p.deaths || 0) + 1, score: sc.total, parts: sc, given: r0(p.given || 0) }; }).sort((a, b) => b.score - a.score || b.wealth - a.wealth),
        institutions: Object.keys(INST).map((t) => { const o = instOf(s, c, t); return { t, name: o.name, comp: +orgComp(s, o).toFixed(2), caretaker: !o.staff.length, staff: o.staff.map((e) => ({ name: s.players[e.pid].name, title: INST[t].roles[e.role].t, qual: qualLabel(s.players[e.pid]), fit: +competence(s.players[e.pid], INST[t].fit).toFixed(2) })) }; }),
      };
    });
    out.ranking = s.cids.slice().sort((a, b) => out.countries[b].score.total - out.countries[a].score.total);
    return out;
  }
  const qualLabel = (p) => (p.edu.level ? LEVEL_SHORT[p.edu.level] + ' ' + FIELDS[p.edu.field] : 'No certificate');
  function roleLabel(s, p) {
    if (p.jail) return 'In prison'; if (p.moving) return 'Travelling'; if (p.hospital) return 'In hospital';
    if (p.job) { const o = s.orgs[p.job.orgId]; return p.job.title + ', ' + (o ? o.name : ''); }
    if (p.study) return 'Student (' + LEVEL_SHORT[p.study.level] + ' ' + FIELDS[p.study.field] + ')';
    const liveO = p.owns.map((id) => s.orgs[id]).filter((o) => o && o.open); if (liveO.length) return 'Owner, ' + (liveO.length > 2 ? liveO.slice(0, 2).map((o) => o.name).join(', ') + ' +' + (liveO.length - 2) : liveO.map((o) => o.name).join(', '));
    if (p.applied) return 'University applicant';
    return p.status === 'new' ? 'Undecided' : 'Job seeker';
  }

  // ------------------------------------------------------------------ views
  function pubOrg(s, o, full, ix) {
    const b = { id: o.id, kind: o.kind, ind: o.ind, indName: o.ind && IND[o.ind] ? IND[o.ind].name : '', market: o.market, name: o.name, legal: o.legal, system: o.system, open: o.open, country: o.country, price: +(o.price || 0).toFixed(2), owners: o.owners.map((id) => (s.players[id] || {}).name), staffN: o.staff.length, casual: o.casual, lastRevM: r0(o.lastRevM || 0), foreign: !!o.foreign };
    if (o.kind === 'bank') Object.assign(b, { lendRate: +(o.lendRate * 100).toFixed(2), depRate: +(o.depRate * 100).toFixed(2) });
    if (o.kind === 'insurer') Object.assign(b, { healthPremium: o.healthPremium, bizRatePct: +(o.bizRate * 100).toFixed(3) });
    if ((IND[o.ind] || {}).telecom) b.bundlePrices = o.bundlePrices;
    if (!full) return b;
    const C = s.countries[o.country]; const fit = fitOf(o);
    Object.assign(b, {
      cash: r0(o.cash), K: +o.K.toFixed(2), capitalValue: r0(o.K * 1e6 * C.prices.construction / MARKETS.construction.p0), inv: r0(o.inv), lastOut: +(o.lastOut || 0).toFixed(1), lastSold: +(o.lastSold || 0).toFixed(1), lastProfitM: r0(o.lastProfitM || 0), revM: r0(o.revM), autoPrice: o.autoPrice, declared: o.declared, taxAuto: o.taxAuto, fake: o.fake,
      competence: +orgComp(s, o).toFixed(2), revHist: o.revHist.slice(-12), insured: !!(o.bizPolicy && s.policies[o.bizPolicy] && s.policies[o.bizPolicy].active), insurer: o.bizPolicy && s.policies[o.bizPolicy] && s.policies[o.bizPolicy].active ? (s.orgs[s.policies[o.bizPolicy].insurerId] || {}).name : null, biInsurer: o.biPolicy && s.policies[o.biPolicy] && s.policies[o.biPolicy].active ? (s.orgs[s.policies[o.biPolicy].insurerId] || {}).name : null, autoInvest: Math.round((o.autoInvest || 0) * 100), autoInvestTo: o.autoInvestTo || 'equipment', listed: !!(s.mk && s.mk[o.country] && s.mk[o.country].listed[o.id]),  marketPrice: o.market ? +C.prices[o.market].toFixed(2) : 0,
      dues: o.dues.map((d) => ({ line: d.line, amount: r0(d.amount), due: d.due, overdue: d.overdue })), penalties: r0(o.penalties), enforce: o.enforce, arrearsMonths: o.arrearsMonths, closedReason: o.closedReason,
      fs: !o.open ? (o.final ? o.final.life : lifeStatement(s, o, false)) : o.fs || null, fsHist: (o.fsHist || []).slice(-6), bs: !o.open ? (o.final ? o.final.bs : null) : balanceSheet(s, o), final: o.final ? { opened: o.final.opened, closed: o.final.closed, capIn: o.final.capIn } : null, auditReports: o.auditReports || [], auditJobs: o.ind === 'audit' ? Object.values(s.audits).filter((x) => x.auditor === o.id).slice(-15).map((x) => { const f = s.orgs[x.client] || {}; return { id: x.id, client: f.name, clientInd: (IND[f.ind] || {}).name, fee: x.fee, status: x.status, day: x.day, fs: f.fs || null, bs: f.id ? balanceSheet(s, f) : null, opinion: x.report ? x.report.opinion : null }; }) : [], auditPending: Object.values(s.audits).some((x) => x.client === o.id && x.status === 'requested'),
      distress: o.distress ? { until: o.distress.until, need: r0(o.distress.need) } : null, parentId: o.parentId || null, parentName: o.parentId ? (s.orgs[o.parentId] || {}).name : null, foreignOwned: !!o.foreignOwned, currency: C.currency, countryName: C.name, unitCost: +(o.unitCost || 0).toFixed(2), branches: Object.values(s.orgs).filter((x) => x.parentId === o.id && x.open).map((x) => ({ id: x.id, name: x.name, country: x.country })),
      perf: o.fs ? { last: true, rev: o.fs.rev, inputs: o.fs.inputs - (o.fs.over || 0), over: o.fs.over || 0, wages: o.fs.wages, interest: o.fs.interest, dep: o.fs.dep, tax: o.fs.tax, profit: o.fs.profit, net: o.fs.net } : { last: false, rev: r0(o.revM), inputs: r0((o.inputsM || 0) - (o.overM || 0)), over: r0(o.overM || 0), wages: r0(o.wagesM || 0), interest: r0(o.interestM || 0), dep: 0, tax: 0, profit: r0(o.revM - (o.inputsM || 0) - (o.wagesM || 0) - (o.interestM || 0)), net: r0(o.revM - (o.inputsM || 0) - (o.wagesM || 0) - (o.interestM || 0)) },
      cjPosts: Object.values(cjList(s)).filter((j) => j.org === o.id && j.open).map((j) => cjPub(s, j)),
      autoRun: !!o.autoRun, mgrPow: o.mgrPow ? { mode: o.mgrPow.mode, perms: o.mgrPow.perms, maxStaff: o.mgrPow.maxStaff, maxCasual: o.mgrPow.maxCasual, salesGoal: o.mgrPow.salesGoal, prodGoal: o.mgrPow.prodGoal, profitTarget: o.mgrPow.profitTarget, missed: o.mgrPow.missed || 0, hist: (o.mgrPow.hist || []).slice(-6), last: o.mgrPow.last || null, pend: !!o.mgrPow.pend, sofar: o.mgrPM || null } : null, mgrKeen: !!(o.staff.find((e) => e.role === 'manager') || {}).keen, ownerShare: o.ownerShare != null ? o.ownerShare : 50, nextCosts: o.system ? 0 : nextMonthCosts(s, o), manager: (mgrOf(s, o) || {}).name || null, mgrLast: o.mgrLast || null, mgrJob: Object.values(s.jobs).some((j) => j.orgId === o.id && j.open && j.role === 'manager'), age: s.day - (o.createdDay || 0), ownerIds: o.owners.slice(), staff: o.staff.map((e) => { const q = s.players[e.pid] || { edu: { awards: [], level: 0 } }; return { pid: e.pid, name: q.name, role: e.role, title: o.kind === 'inst' ? INST[o.inst].roles[e.role].t : (q.job || {}).title, wage: e.wage, qual: qualLabel(q), fit: +competence(q, fit).toFixed(2), arrears: e.arrears || 0, owed: r0(e.owed || 0), roles: o.kind === 'inst' ? [] : rolesOf(e), health: r0(q.health || 0), hoursFree: q.isBot ? 0 : hourPlan(s, q).free }; }),
      posts: o.kind === 'inst' ? null : ((m) => Object.keys(FIRM_ROLES).map((r) => ({ r, title: roleTitle(o, r), hours: ROLE_H[r], core: CORE.includes(r), kind: FIRM_ROLES[r].kind, holders: m[r].map((x) => ({ pid: x.pid, name: (s.players[x.pid] || {}).name, self: x.self, active: !!activeHolder(s, o, x.pid) })), vacancy: (ix ? (ix.jobsByOrg[o.id] || []) : Object.values(s.jobs).filter((j) => j.orgId === o.id && j.open)).some((j) => j.open && j.role === r), aiReq: Object.values(s.aiReqs || {}).some((x) => x.orgId === o.id && x.role === r && x.status === 'pending'), aiInfo: ((x) => (x ? { due: x.due != null ? x.due : x.day + AI_WAIT, approved: !!x.approved || aiAuto(s) } : null))(Object.values(s.aiReqs || {}).find((x) => x.orgId === o.id && x.role === r && x.status === 'pending')) })))(postsOf(s, o)), core: o.kind === 'inst' ? 3 : (o._cf = coreFilled(s, o)), eff: o.kind === 'inst' ? 1 : EFF[o._cf], autoSalary: !!o.autoSalary, owedTotal: r0(o.staff.reduce((t, e) => t + (e.owed || 0), 0)), cum: { rev: r0(o.cumRev || 0), net: r0(o.cumNet || 0), months: o.months || 0 }, capIn: r0(o.capIn || 0), divPaid: r0(o.divPaid || 0), result: o.kind === 'inst' || o.system ? 0 : orgResult(s, o),
      jobs: (ix ? (ix.jobsByOrg[o.id] || []) : Object.values(s.jobs).filter((j) => j.orgId === o.id && j.open)),
      applicants: (ix ? (ix.appsByOrg[o.id] || []) : Object.values(s.apps).filter((a) => a.status === 'pending' && s.jobs[a.jobId] && s.jobs[a.jobId].orgId === o.id)).map((a) => { const q = s.players[a.pid]; const j = s.jobs[a.jobId]; return { appId: a.id, job: j.title, name: q.name, qual: qualLabel(q), msg: a.msg || null, gradeA: !!a.gradeA, gpa: q.edu.gpa == null ? null : r0(q.edu.gpa * 100), interview: a.interview == null ? null : r0(a.interview * 100), fit: +competence(q, fit).toFixed(2), experience: Math.floor(q.experience / MONTH), record: q.record.length, citizen: q.citizen === o.country }; }),
      joinRequests: o.joinRequests.map((r) => ({ pid: r.pid, name: (s.players[r.pid] || {}).name, capital: r.capital })),
      loans: (ix ? (ix.loansByOrg[o.id] || []) : Object.values(s.loans).filter((l) => l.btype === 'org' && l.bid === o.id)).filter((l) => l.status !== 'rejected').map(pubLoan.bind(null, s)),
      houses: (ix ? (ix.houses[o.id] || []) : Object.values(s.houses).filter((h) => h.owner === o.id)).map((h) => pubHouse(s, h)),
    });
    if (o.kind === 'bank') { const dep = ix ? (ix.dep[o.id] || 0) : bankDeposits(s, o.id); Object.assign(b, { deposits: r0(dep), required: r0(dep * C.bot.rr), cbDebt: r0(o.cbDebt), equity: r0(o.equity || o.cash), intInc: r0(o.intInc || 0), intExp: r0(o.intExp || 0), writeOff: r0(o.writeOff || 0), loanBook: Object.values(s.loans).filter((l) => l.bankId === o.id && l.status !== 'rejected').slice(-40).map(pubLoan.bind(null, s)) }); }
    if (o.kind === 'insurer') Object.assign(b, { premiums: r0(o.premiums || 0), claims: r0(o.claims || 0), policies: Object.values(s.policies).filter((x) => x.insurerId === o.id && x.active).length });
    return b;
  }
  function pubLoan(s, l) { return { id: l.id, bank: (s.orgs[l.bankId] || {}).name, borrower: borrowerName(s, l), principal: r0(l.principal), balance: r0(l.balance), rate: +(l.rate * 100).toFixed(2), months: l.months, status: l.status, purpose: l.purpose, missed: Math.round(l.missed), grace: l.grace }; }
  function pubHouse(s, h) { return { id: h.id, type: h.type, typeName: HOUSE[h.type].name, rent: h.rent, market: r0(marketRent(s, h)), ready: h.ready, readyDay: h.readyDay, tenant: h.tenant === 'npc' ? 'A local family' : h.tenant ? (s.players[h.tenant] || {}).name : null, value: r0(houseValue(s, h)), owner: h.ownerType === 'org' ? (s.orgs[h.owner] || {}).name : (s.players[h.owner] || {}).name }; }
  function countryView(s, c, hn, full) {
    const C = s.countries[c]; const h = C.hist.slice(-(hn || 80));
    const v = { id: c, name: C.name, currency: C.currency, endow: C.endow, pop: C.pop.length, fx: +C.fx.toFixed(2), prices: Object.keys(C.prices).reduce((a, k) => ((a[k] = +C.prices[k].toFixed(2)), a), {}), cpi: +C.cpi.toFixed(2), infl: +(C.infl * 100).toFixed(2), piE: +(C.piE * 100).toFixed(2),
      bot: { rate: +(C.bot.rate * 100).toFixed(2), rr: +(C.bot.rr * 100).toFixed(1), target: +(C.bot.target * 100).toFixed(1), reserves: r0(C.bot.reserves), intervene: C.bot.intervene, govLendLimit: C.bot.govLendLimit, credibility: +C.bot.credibility.toFixed(2), mmFee: +(C.bot.mmFee * 100).toFixed(2) },
      fiscal: { vat: +(C.fiscal.vat * 100).toFixed(1), corp: +(C.fiscal.corp * 100).toFixed(1), presumptive: +(C.fiscal.presumptive * 100).toFixed(1), rentalTax: +(C.fiscal.rentalTax * 100).toFixed(1), sdl: +(C.fiscal.sdl * 100).toFixed(2), payeMult: C.fiscal.payeMult, tariff: +(C.fiscal.tariff * 100).toFixed(1), payMult: C.fiscal.payMult, eduSubsidy: +(C.fiscal.eduSubsidy * 100).toFixed(0), botFinShare: +(C.fiscal.botFinShare * 100).toFixed(0), budget: Object.assign({}, C.fiscal.budget) },
      labour: { minWage: C.labour.minWage, fundLend: C.labour.fundLend, wageIdx: wIdx(C), why: C.wageWhy || null, guide: [0, 1, 2, 3, 4].map((lv) => mktWage(C, lv)) }, health: { fee: C.health.fee, quality: +C.healthQ.toFixed(2) }, edu: { loanCover: r0(C.edu.loanCover * 100), quality: +C.eduQ.toFixed(2) }, immig: Object.assign({}, C.immig), tcra: { cap: C.tcra.cap }, works: Object.assign({}, C.works), agri: { subsidy: r0(C.agri.subsidy * 100), reserve: r0(C.agri.reserve) }, tra: { audit: r0(C.tra.audit * 100), campaign: r0(C.tra.campaign * 100), efficiency: +traEff(s, c).toFixed(2) },
      gov: { cash: r0(C.gov.cash), debt: r0(C.gov.debt), debtCB: r0(C.gov.debtCB), nssf: r0(C.gov.nssf), revM: rnd(C.gov.lastRevM), expM: rnd(C.gov.lastExpM), bondRate: +((C.bondRate || 0) * 100).toFixed(2) },
      instNames: Object.keys(INST).reduce((acc, t) => { const o = s.orgs['I' + c + t]; acc[t] = o ? o.name : INST[t].name; return acc; }, {}),
      shocks: Object.keys(C.shocks).map((k) => ({ k, name: SHOCKS[k].name, days: C.shocks[k], sign: SHOCKS[k].sign })), infra: +C.infra.toFixed(3),
      seats: { 1: seats(s, c, 1), 2: seats(s, c, 2), 3: seats(s, c, 3), 4: seats(s, c, 4) }, nextIntake: C.univ.nextIntake, stats: C.stats,
      hist: h, news: C.news.slice(0, full ? 60 : 15), policyLog: (C.policyLog || []).slice(-15), score: score(s, c), deaths: C.deaths, crimes: C.crimes, convictions: C.convictions };
    if (!full) { const n = h.length; v.hist = h.map((x, i) => (i >= n - 5 ? x : { d: x.d, real: x.real, infl: x.infl, unemp: x.unemp, fx: x.fx, rate: x.rate, wellbeing: x.wellbeing, health: x.health })); } // the last weeks carry every indicator
    return v;
  }
  const rnd = (o) => Object.keys(o || {}).reduce((a, k) => ((a[k] = r0(o[k])), a), {});

  function makeCache(s) {
    if (s.phase === 'lobby') return null;
    const k = { byPid: {} }; const ix = buildIx(s); k.ix = ix;
    k.scores = scoreAll(s); const SC = (q) => (k.scores.by[q.id] || {}).total || 0;
    k.rank = {}; s.cids.forEach((c) => { const L = s.countries[c].pop.map((id) => s.players[id]).filter((q) => q && !q.removed && !q.isBot).sort((a, b) => SC(b) - SC(a)); L.forEach((q, i) => { k.rank[q.id] = { pos: i + 1, of: L.length, ahead: i > 0 ? +(SC(L[i - 1]) - SC(q)).toFixed(1) : 0, leader: L[0] ? L[0].name : '', score: k.scores.by[q.id] }; }); });
    s.cids.forEach((c) => {
      k[c] = {
        cv: countryView(s, c, 60, false),
        firms: ((all) => { const key = (o) => o.system || o.kind !== 'firm' || ['audit', 'legal', 'translation', 'telecom', 'construction'].includes(o.ind); return all.filter(key).concat(all.filter((o) => !key(o)).sort((a, b) => (b.lastRevM || 0) - (a.lastRevM || 0)).slice(0, 40)); })(orgsOf(s, c, (o) => o.kind !== 'inst' && o.open)).map((o) => { const b = pubOrg(s, o); delete b.owners; delete b.country; delete b.foreign; b.nOwners = o.owners.length; b.aiOwned = o.owners.length > 0 && o.owners.every((x) => s.players[x] && s.players[x].isBot); if (b.aiOwned) b.minStake = minStake(s, o); return b; }),
        jobs: Object.values(s.jobs).filter((j) => j.open && j.country === c && !(after7(s) && s.orgs[j.orgId] && s.orgs[j.orgId].system && s.orgs[j.orgId].kind !== 'inst')).sort((a, b) => (b.inst ? 1 : 0) - (a.inst ? 1 : 0) || b.wage - a.wage).slice(0, 70).map((j) => ({ id: j.id, org: (s.orgs[j.orgId] || {}).name, orgKind: (s.orgs[j.orgId] || {}).kind, title: j.title, kind: j.kind, wage: j.wage, minLevel: j.minLevel, field: j.field, inst: !!j.inst, role: j.role })),
        houses: Object.values(s.houses).filter((h) => h.country === c && h.ready && !h.tenant).slice(0, 40).map((h) => pubHouse(s, h)),
        svc: cs(s) ? { on: true, list: ((m) => { const gv = (s.countries[c]._cov || {}).gov || {}; return Object.keys(SERVICES).map((k) => ({ k, name: SERVICES[k], ok: m[k], gov: !!gv[k] && after7(s), ind: SVC_IND[k] })); })(covMap(s, c)) } : { on: false, list: [] },
        cjobs: Object.values(cjList(s)).filter((j) => j.country === c && j.open && !j.worker).sort((a, b) => b.wage - a.wage).slice(0, 60).map((j) => ({ id: j.id, gig: j.gig, wage: j.wage, units: j.units || (CAS_UNIT[j.gig] || [0, 10])[1], unit: (CAS_UNIT[j.gig] || ['units'])[0], rate: j.rate != null ? j.rate : +(j.wage / ((CAS_UNIT[j.gig] || [0, 10])[1])).toFixed(2), hours: (GIGS[j.gig] || {}).h || 6, by: j.org ? (s.orgs[j.org] || {}).name : (s.players[j.by] || {}).name, byId: j.by, org: j.org, day: j.day })),
        soes: orgsOf(s, c, (o) => o.system && ['firm', 'bank', 'insurer'].includes(o.kind)).map((o) => ({ id: o.id, name: o.name, kind: o.kind, market: o.market, price: soePrice(s, o) })),
        people: s.countries[c].pop.map((id) => s.players[id]).filter((p) => !p.removed && !p.isBot).concat(s.countries[c].pop.map((id) => s.players[id]).filter((p) => p.isBot).slice(0, 30)).slice(0, 250).map((p) => ({ id: p.id, n: p.name, l: p.lang, c: p.country })),
        cases: Object.values(s.cases).filter((x) => x.country === c).sort((a, b) => b.day - a.day).slice(0, 30).map((x) => ({ id: x.id, crime: x.crime, accused: x.accusedName, filedBy: x.filedBy, status: x.status, verdict: x.verdict, day: x.day, hearing: x.hearing, evidence: r0(x.evidence * 100), lawyer: x.lawyer ? (s.orgs[x.lawyer] || {}).name : null, decidedBy: x.decidedBy, accusedId: x.accused, accusedType: x.accusedType })),
      };
    });
    k.offersBy = {}; Object.values(s.offers).forEach((o) => { if (o.status === 'open') (k.offersBy[o.pid] = k.offersBy[o.pid] || []).push(o); });
    k.casesBy = {}; Object.values(s.cases).forEach((x) => (k.casesBy[x.accused] = k.casesBy[x.accused] || []).push(x));
    k.msgsBy = {}; s.msgs.slice(-1500).forEach((m) => { (k.msgsBy[m.to] = k.msgsBy[m.to] || []).push(m); if (m.from !== 'admin' && !m.to.startsWith('C:') && m.to !== 'W') (k.msgsBy[m.from] = k.msgsBy[m.from] || []).push(m); });
    k.translators = Object.values(s.players).filter((p) => p.translatorFee > 0 && !p.removed).map((p) => ({ id: p.id, name: p.name, fee: p.translatorFee, c: p.country }));
    s.cids.forEach((c) => orgsOf(s, c, (o) => (IND[o.ind] || {}).translator).forEach((o) => k.translators.push({ id: o.id, name: o.name, fee: Math.max(2000, o.price || 5000), c, firm: true })));
    k.world = { blocShocks: (s.blocShocks || []).map((x) => ({ id: x.id, bloc: x.bloc, blocName: x.blocName, kind: x.kind, name: (BLOC_SHOCKS[x.kind] || {}).name, culprits: x.culprits, days: Math.max(0, x.days), day: x.day })), blocs: s.blocs, embargo: s.embargo, proposals: Object.values(s.proposals), fx: s.cids.reduce((a, c) => ((a[c] = +s.countries[c].fx.toFixed(1)), a), {}), countries: s.cids.map((c) => ({ id: c, name: s.countries[c].name, currency: s.countries[c].currency, tariff: +(s.countries[c].fiscal.tariff * 100).toFixed(1), score: score(s, c).total })) };
    return k;
  }
  function clock(s, now) { now = now || Date.now(); return { phase: s.phase, day: s.day, year: Math.floor(s.day / YEAR) + 1, month: Math.floor((s.day % YEAR) / MONTH) + 1, dom: s.day % MONTH + 1, setupLeft: s.phase === 'setup' ? Math.max(0, s.setupEndsAt - now) : 0, timeLeft: s.endsAt ? Math.max(0, s.endsAt - (s.phase === 'paused' ? s.pausedAt : now)) : null, dayMs: dayMs(s), closed: s.cfg.closed }; }

  function viewFor(s, pid, now, cache) {
    const p = s.players[pid]; if (!p || p.removed) return null;
    if (s.phase === 'lobby') { const L = s.countries[p.country]; return { t: 'state', clock: clock(s, now), lobby: true, me: { id: p.id, name: p.name, lang: p.lang, country: p.country, role: 'waiting to start', jail: 0, offers: [], cases: [], notes: [], decided: true, isAdmin: p.isAdmin }, country: { id: p.country, name: L.name, currency: L.currency }, others: [], myOrgs: [], jobs: [], firms: [], people: [], msgs: [] }; } const c = p.country; cache = cache || makeCache(s); const C = s.countries[c];
    const bank = QB();
    const quiz = p.quiz ? { kind: p.quiz.kind, due: p.quiz.due, qs: p.quiz.qids.map((id) => { const q = bank.find((x) => x.id === id) || {}; return { id, q: q.q, o: q.o }; }) } : null;
    const inst = p.member ? s.orgs[p.member] : null;
    let instView = null;
    if (inst) {
      const e = inst.staff.find((x) => x.pid === p.id); const R = INST[inst.inst].roles[e.role];
      instView = Object.assign(pubOrg(s, inst, true, cache.ix), { inst: inst.inst, policyCats: policyCats(s, p), myRole: e.role, myTitle: R.t, perms: R.perms, roles: INST[inst.inst].roles.map((r, i) => ({ t: r.t, lv: r.lv, filled: inst.staff.some((x) => x.role === i) })) });
      if (inst.inst === 'tra' || inst.inst === 'labour' || inst.inst === 'trade') instView.taxpayers = orgsOf(s, c, (o) => !o.system && o.kind !== 'inst').map((o) => ({ id: o.id, name: o.name, ind: (IND[o.ind] || {}).name, revM: r0(o.lastRevM), profitM: r0(o.lastProfitM), overdue: r0(o.dues.filter((d) => d.overdue).reduce((a, d) => a + d.amount, 0) + o.penalties), enforce: o.enforce, risk: o.declared < 1 || o.evaded > 0 ? 'high' : 'normal', arrears: o.arrearsMonths, underMin: o.staff.some((x) => x.wage < C.labour.minWage), fake: inst.inst === 'trade' && o.fake && instComp(s, c, 'trade') > 0.6 ? 'suspected' : '' }));
      if (inst.inst === 'bot') instView.banks = orgsOf(s, c, (o) => o.kind === 'bank').map((o) => ({ id: o.id, name: o.name, system: o.system, lendRate: +(o.lendRate * 100).toFixed(2), depRate: +(o.depRate * 100).toFixed(2), deposits: r0(bankDeposits(s, o.id)), cbDebt: r0(o.cbDebt), equity: r0(o.equity || o.cash) }));
      if (inst.inst === 'police' || inst.inst === 'immig') instView.people = C.pop.map((id) => s.players[id]).map((q) => ({ id: q.id, name: q.name, role: roleLabel(s, q), citizen: q.citizen === c, permit: q.permit ? q.permit.status : null, citApp: !!q.citApp, wealthJump: q.crimes.some((x) => !x.detected) && instComp(s, c, 'police') > 0.5 ? 'unexplained wealth' : '' }));
      if (inst.inst === 'univ') instView.students = C.pop.map((id) => s.players[id]).filter((q) => q.study).map((q) => ({ name: q.name, prog: LEVEL_SHORT[q.study.level] + ' ' + FIELDS[q.study.field] + (q.study.part ? ' (evening)' : ''), avg: q.study.exams.length ? r0(avg(q.study.exams, 0) * 100) : null }));
    }
    const myHouses = (cache.ix.houses[p.id] || []).map((h) => pubHouse(s, h));
    const home = p.home && s.houses[p.home] ? Object.assign(pubHouse(s, s.houses[p.home]), { own: s.houses[p.home].owner === p.id }) : null;
    const msgs = [].concat(cache.msgsBy.W || [], cache.msgsBy['C:' + c] || [], cache.msgsBy[p.id] || []).sort((a, b) => a.at - b.at).slice(-60).map((m) => ({ id: m.id, from: m.fromName, fromId: m.from, fromC: m.fromC, to: m.to, toName: m.to.startsWith('C:') ? 'country' : m.to === 'W' ? 'world' : (s.players[m.to] || {}).name, text: (m.lang === p.lang || m.lang === 'admin' || m.tr || m.from === p.id) ? m.text : null, lang: m.lang, tr: m.tr, d: m.d }));
    return {
      t: 'state', clock: clock(s, now), me: {
        id: p.id, name: p.name, email: p.email, phone: p.phone, lang: p.lang, country: c, citizen: p.citizen, citizenName: s.countries[p.citizen].name, permit: p.permit, cash: r0(p.cash), deposit: r0(p.deposit), bankId: p.bankId, wealth: r0(wealth(s, p, cache.ix)), status: p.status, role: roleLabel(s, p), decided: p.decided,
        edu: { level: p.edu.level, field: p.edu.field, gpa: p.edu.gpa == null ? null : r0(p.edu.gpa * 100), awards: p.edu.awards.map((a) => ({ level: a.level, field: a.field, cls: a.cls, gpa: r0(a.gpa * 100) })) }, heslb: r0(p.heslb),
        study: p.study ? { level: p.study.level, field: p.study.field, part: p.study.part, daysLeft: p.study.daysLeft, start: p.study.start, len: p.study.len, wins: p.study.wins || [], paid2: !!p.study.paid2, years: PROG[p.study.level].years, exams: p.study.exams.map((x) => r0(x * 100)), feeSem: r0(PROG[p.study.level].fee / 2 * C.cpi / 100) } : null, school: { psle: schoolOf(p).psle != null ? r0(schoolOf(p).psle * 100) : null, csee: schoolOf(p).csee != null ? r0(schoolOf(p).csee * 100) : null, pslePass: hasSchool(p, 'psle'), cseePass: hasSchool(p, 'csee'), sec: schoolOf(p).sec || null, pri: schoolOf(p).pri || null, fees: { psle: r0(SCHOOL.psle.fee * C.cpi / 100), csee: r0((SCHOOL.csee.enrol + SCHOOL.csee.fee) * C.cpi / 100), resit: r0(SCHOOL.csee.fee * C.cpi / 100) } },
        applied: p.applied ? { level: p.applied.level, field: p.applied.field, score: p.applied.score == null ? null : r0(p.applied.score * 100) } : null,
        job: p.job ? Object.assign({}, p.job, { org: (s.orgs[p.job.orgId] || {}).name }) : null,
        food: p.food, transport: p.transport, life: p.life, home: p.home, homeView: home, health: r0(p.health), wellbeing: r0(p.wellbeing), hospital: p.hospital, jail: p.jail, moving: p.moving, record: p.record, credit: +p.credit.toFixed(2),
        healthCover: p.healthPolicy && s.policies[p.healthPolicy] ? (s.orgs[s.policies[p.healthPolicy].insurerId] || {}).name : null,
        spent: rnd(p.spentM), lastSpent: rnd(p.lastSpentM), incomeM: r0(p.incomeM), lastIncomeM: r0(p.lastIncomeM),
        loans: Object.values(s.loans).filter((l) => l.btype === 'player' && l.bid === p.id && l.status !== 'rejected').map(pubLoan.bind(null, s)),
        apps: (cache.byApps ? [] : p.apps).map((id) => s.apps[id]).filter(Boolean).map((a) => { const j = s.jobs[a.jobId] || {}; return { job: j.title, org: (s.orgs[j.orgId] || {}).name, status: a.status, interview: a.interview == null ? null : r0(a.interview * 100) }; }),
        notes: p.notes.slice(0, 25), bundle: p.bundle, autoBundle: p.autoBundle, translatorFee: p.translatorFee,
        offers: (cache.offersBy[p.id] || []).map((o) => ({ id: o.id, kind: o.kind, name: TEMPTATIONS[o.kind].name, text: TEMPTATIONS[o.kind].text, amount: o.amount, expires: o.expires })),
        cases: (cache.casesBy[p.id] || []).concat(...p.owns.map((o) => cache.casesBy[o] || [])).map((k) => ({ id: k.id, crime: k.crime, status: k.status, verdict: k.verdict, hearing: k.hearing, lawyer: k.lawyer ? (s.orgs[k.lawyer] || {}).name : k.advocate ? (s.players[k.advocate] || {}).name : null, early: !!k.early })),
        houses: myHouses, competence: Object.keys(INST).reduce((a, k) => ((a[k] = +competence(p, INST[k].fit).toFixed(2)), a), {}), indComp: Object.keys(IND).reduce((a, k) => ((a[k] = +competence(p, IND[k].fit).toFixed(2)), a), {}),
        sleep: p.sleep || SLEEP0, hours: hourPlan(s, p), hf: +(p.hf == null ? 1 : p.hf).toFixed(2), trUsed: effTr(s, p), gigPlus: !!p.gigPlus, veh: Object.assign({}, p.veh || {}), assets: Object.assign({}, p.assets || {}), prov: Object.assign({}, p.prov || {}),
        flows: flowSums(p), stmt: statementView(s, p), mini: (p.bst || []).slice(-6).reverse(), hungry: !!p.hungry,
        loanBasis: ((w) => { const fh = (p.flh || []).slice(-30); let inc = 0; fh.forEach((d) => { ['salary', 'casual work', 'casual business', 'rent received', 'dividends'].forEach((k) => (inc += (d.i || {})[k] || 0)); }); inc = fh.length ? inc * 30 / fh.length : 0; const debt = cache.ix.debt['player:' + p.id] || 0; return { income: r0(Math.max(inc, p.job ? p.job.wage * 0.8 : 0)), collateral: r0(Math.max(0, w + debt - p.cash - p.deposit)), savings: r0(p.deposit), credit: p.credit }; })(wealth(s, p, cache.ix)),
        cj: p.cj && cjList(s)[p.cj] ? Object.assign(cjPub(s, cjList(s)[p.cj]), { by: ((j) => j.org ? (s.orgs[j.org] || {}).name : (s.players[j.by] || {}).name)(cjList(s)[p.cj]), unitsM: p.cjUnitsM || 0 }) : null,
        cjPosts: Object.values(cjList(s)).filter((j) => j.by === p.id && !j.org && j.open).map((j) => cjPub(s, j)),
        work: { last: p.lastWork || null, gigM: r0(p.earnGigM || 0), gigCommuteM: r0(p.gigCommuteM || 0), cjEarnM: r0(p.cjEarnM || 0), hist: (p.jobHist || []).slice(-8) }, healthPremium: p.healthPolicy && s.policies[p.healthPolicy] ? r0(s.policies[p.healthPolicy].premium || 0) : 0,
        healthQuotes: orgsOf(s, c, (o) => o.kind === 'insurer').reduce((acc, i) => ((acc[i.id] = healthQuote(i, p)), acc), {}), allowReset: !!s.cfg.allowReset, govRate: +(govRate(s, c) * 100).toFixed(2), late: after7(s), cs: cs(s), gradeA: gradeA(p, 0),
        lives: (p.deaths || 0) + 1, deaths: p.deaths || 0, halfPay: !!p.halfPay, pupil: pupil(p), nwMax: r0(p.nwMax || 0), nwMin: r0(p.nwMin || 0), ownH: ownerHours(s, p), history: p.showHist ? historyView(s, p) : null, moneyReqs: Object.values(s.moneyReqs || {}).filter((r) => r.status === 'pending' && s.orgs[r.orgId] && s.orgs[r.orgId].owners.includes(p.id)).map((r) => ({ id: r.id, org: s.orgs[r.orgId].name, by: (s.players[r.by] || {}).name, amount: r.amount, day: r.day, due: r.due, others: p.owns.map((id) => s.orgs[id]).filter((g) => g && g.open && g.id !== r.orgId && g.kind !== 'inst').map((g) => ({ id: g.id, name: g.name, cash: r0(g.cash * xr(s, g.country, p.country)) })) })), given: r0(p.given || 0), weights: scoreW(s).raw, dseLog: (p.dseLog || []).slice(-80).reverse(), dsePL: r0((p.dseLog || []).reduce((t, e) => t + (e.pl || 0), 0)), rank: cache.rank ? cache.rank[p.id] || null : null,
        isAdmin: p.isAdmin, rest: p.rest ? { since: p.rest.since, until: p.rest.until } : null, restDays: p.restDays || 0, restPen: Math.round(restPenalty(s, p) * 100), gig: p.gig || 'vibarua', bizCovers: p.owns.reduce((t, id) => { const o = s.orgs[id]; return t + (o && o.open ? (o.bizPolicy && s.policies[o.bizPolicy] && s.policies[o.bizPolicy].active ? 1 : 0) + (o.biPolicy && s.policies[o.biPolicy] && s.policies[o.biPolicy].active ? 1 : 0) : 0); }, 0), dilemma: p.dilemma ? { id: p.dilemma.id, kind: p.dilemma.kind, t: p.dilemma.t, p: p.dilemma.p, opts: p.dilemma.opts, due: p.dilemma.due, org: p.dilemma.org } : null, decisions: p.decisions || 0,
      },
      final: s.phase === 'ended' && s.final ? finalFor(s, p) : null,
      quiz, dse: dseView(s, p, cache.ix), myOrgs: p.owns.concat(p.job && p.job.role === 'manager' && s.orgs[p.job.orgId] && s.orgs[p.job.orgId].kind !== 'inst' && !p.owns.includes(p.job.orgId) ? [p.job.orgId] : []).map((id) => s.orgs[id]).filter(Boolean).map((o) => Object.assign(pubOrg(s, o, true, cache.ix), { mine: o.owners.includes(p.id) }, v48Org(s, o, p))), inst: instView,
      country: cache[c].cv, others: s.cids.filter((x) => x !== c).map((x) => { const v = cache[x].cv; return { id: v.id, name: v.name, currency: v.currency, pop: v.pop, fx: v.fx, cpi: v.cpi, infl: v.infl, bot: { rate: v.bot.rate }, labour: v.labour ? { minWage: v.labour.minWage } : null, fiscal: { tariff: v.fiscal.tariff, vat: v.fiscal.vat, corp: v.fiscal.corp }, prices: v.prices, immig: v.immig, score: { total: v.score.total }, hist: v.hist.filter((h, i) => i % 2 === 0), shocks: v.shocks }; }),
      jobs: cache[c].jobs.map((j) => (p.apps.some((id) => s.apps[id] && s.apps[id].jobId === j.id) ? Object.assign({}, j, { applied: true }) : j)),
      firms: cache[c].firms, houses: cache[c].houses, svc: cache[c].svc, cjobs: cache[c].cjobs.filter((j) => j.byId !== p.id || j.org), soes: cache[c].soes, people: cache[c].people.concat(...s.cids.filter((x) => x !== c).map((x) => cache[x].people.slice(0, 40))).filter((q) => q.id !== p.id), translators: cache.translators, cases: (inst && (inst.inst === 'court' || inst.inst === 'police')) ? cache[c].cases : [],
      msgs, world: cache.world, firmNames: s.cids.reduce((acc, cc) => { const m = {}; Object.keys(IND).forEach((k) => { const f = freeNames(s, k, cc); if (f.length) m[k] = f; }); acc[cc] = m; return acc; }, {}), v48: me48(s, p, c, cache), mr: mr48View(s, p), v413: me413(s, p, c),
    };
  }
  // what a player sees (and prints) when the simulation is over
  function finalFor(s, p) {
    const F = s.final; const mine = F.countries[p.country] || F.countries[s.cids[0]]; const i = mine.top.findIndex((x) => x.id === p.id); const strip = (x) => ({ name: x.name, isBot: x.isBot, wealth: x.wealth, perf: x.perf, restDays: x.restDays, qual: x.qual, role: x.role, health: x.health, record: x.record, nwMax: x.nwMax, nwMin: x.nwMin, lives: x.lives, score: x.score, parts: x.parts, given: x.given });
    return { title: s.title, name: s.name, day: F.day, years: F.years, endedAt: s.endedAt, country: mine.name, currency: mine.currency, rank: i + 1, of: mine.top.length, me: i >= 0 ? strip(mine.top[i]) : null, top: mine.top.slice(0, 10).map(strip), score: mine.score, last: mine.last, first: mine.first,
      ranking: F.ranking.map((c) => ({ id: c, name: F.countries[c].name, score: F.countries[c].score.total, last: F.countries[c].last })), dossier: (F.dossiers || {})[p.id] || null };
  }
  function adminView(s, now) {
    if (s.phase === 'lobby') return { t: 'admin', lobby: true, clock: clock(s, now), id: s.id, title: s.title, name: s.name, cfg: s.cfg, cids: s.cids, countries: s.cids.reduce((a, c) => ((a[c] = { id: c, name: s.countries[c].name, currency: s.countries[c].currency, key: s.countries[c].key, ai: s.countries[c].ai, maxPlayers: s.countries[c].maxPlayers, hist: [], cases: [] }), a), {}), players: Object.values(s.players).filter((p) => !p.removed).map((p) => ({ id: p.id, name: p.name, email: p.email, phone: p.phone, lang: p.lang, country: p.country, citizen: p.citizen, isBot: p.isBot, isAdmin: p.isAdmin })), orgs: [], log: s.log.slice(0, 50), invited: s.invited, world: { blocs: [] }, report: null, msgs: [], audits: [], adminNotes: (s.adminNotes || []).filter((x) => !x.done).slice(0, 30), names: NM(s), adminPid: s.admin.pid, constants: CONST, aiReqs: [], viewers: Object.values(s.viewers || {}).map((v) => ({ id: v.id, name: v.name, email: v.email, phone: v.phone, status: v.status, at: v.at })) };
    const cache = makeCache(s);
    return {
      t: 'admin', clock: clock(s, now), id: s.id, title: s.title, name: s.name, cfg: s.cfg, cids: s.cids,
      countries: s.cids.reduce((a, c) => ((a[c] = Object.assign(countryView(s, c, 3000, true), { key: s.countries[c].key, ai: s.countries[c].ai, maxPlayers: s.countries[c].maxPlayers, cases: cache[c].cases })), a), {}),
      aiReqs: Object.values(s.aiReqs || {}).filter((x) => x.status === 'pending').map((x) => { const o = s.orgs[x.orgId] || {}; return { id: x.id, org: o.name, country: x.country, role: x.role, title: o.ind ? roleTitle(o, x.role) : x.role, by: (s.players[x.by] || {}).name, wage: x.wage, day: x.day, due: x.due != null ? x.due : x.day + AI_WAIT, approved: !!x.approved }; }), viewers: Object.values(s.viewers || {}).map((v) => ({ id: v.id, name: v.name, email: v.email, phone: v.phone, status: v.status, at: v.at })),
      players: Object.values(s.players).filter((p) => !p.removed).map((p) => ({ id: p.id, name: p.name, email: p.email, phone: p.phone, lang: p.lang, country: p.country, citizen: p.citizen, isBot: p.isBot, isAdmin: p.isAdmin, lives: (p.deaths || 0) + 1, nwMax: r0(p.nwMax || 0), nwMin: r0(p.nwMin || 0), aiUntil: p.aiUntil || 0, cash: r0(p.cash + p.deposit), wealth: r0(wealth(s, p, cache.ix)), role: roleLabel(s, p), qual: qualLabel(p), health: r0(p.health), wellbeing: r0(p.wellbeing), jail: p.jail, record: p.record.length, crimes: p.crimes.length })),
      orgs: Object.values(s.orgs).filter((o) => o.kind !== 'inst').map((o) => Object.assign(pubOrg(s, o), o.system ? {} : { fs: o.fs || null, fsHist: (o.fsHist || []).slice(-6), bs: balanceSheet(s, o), auditReports: o.auditReports || [], declared: o.declared, evaded: r0(o.evaded || 0), fake: !!o.fake, smuggle: o.smuggle > s.day, cash: r0(o.cash), lastProfitM: r0(o.lastProfitM || 0) })), audits: Object.values(s.audits).slice(-60).map((x) => ({ id: x.id, client: (s.orgs[x.client] || {}).name, auditor: (s.orgs[x.auditor] || {}).name, fee: x.fee, status: x.status, day: x.day, opinion: x.report ? x.report.opinion : null, filed: x.report ? x.report.filed : 0, signedBy: x.signedBy })), adminNotes: (s.adminNotes || []).filter((x) => !x.done).slice(0, 30), names: NM(s), log: s.log.slice(0, 200), invited: s.invited, world: cache.world,
      report: s.phase === 'ended' ? Object.assign({}, s.final, { dossiers: undefined }) : s.phase === 'lobby' ? null : report(s), msgs: s.msgs.slice(-80), adminPid: s.admin.pid, constants: CONST,
    };
  }

  // ------------------------------------------------------------------ v4.8: adverts, offers from businesses, lawyers, pay cuts, state services
  const SVC_IND = { food: 'farm', water: 'water', energy: 'power', retail: 'retail', transport: 'transport', telecom: 'telecom', health: 'clinic', hospitality: 'restaurant', construction: 'construction', bank: 'bank' };
  const GOV_PREM = 1.3; // the state charges 30% more than a private provider would
  const AD_BASE = 250000; // a 30-day local campaign before the price level
  const yes48 = (v) => v === true || v === 'true' || v === '1' || v === 1 || v === 'on' || v === 'yes';
  const govList = (s) => (Array.isArray(s.cfg.govProvide) ? s.cfg.govProvide : []);
  function govSvc(s, c, k) { if (!after7(s) || !govList(s).includes(k)) return false; covMap(s, c); return !!((s.countries[c]._cov || {}).gov || {})[k]; }
  const humansOf = (s, f) => Array.from(new Set(f.owners.concat(((m) => (m ? [m.id] : []))(mgrOf(s, f))))).filter((id) => s.players[id] && !s.players[id].isBot);
  const isLawyer = (p) => !!(p && p.edu && p.edu.awards.some((x) => x.field === 'law'));
  const adK = (s, o, c) => { const A = o.ad; if (!A || A.until < s.day) return 1; if (o.country === c) return 1 + (A.local || 0); return (A.cs || []).includes(c) ? 1 + (A.abroad || 0) : 1; };

  // ---- adverts: through a marketing agency, else a mobile network, else state media (dearer and weaker)
  function adChannel(s, c, agencyId) {
    const live = (f) => f.open && !f.system && f.country === c; const C = s.countries[c];
    const ag = orgsOf(s, c, (f) => f.kind === 'firm' && f.ind === 'marketingco' && live(f));
    if (ag.length) { const f = ag.find((x) => x.id === agencyId) || ag.slice().sort((x, y) => x.price - y.price)[0]; return { via: 'agency', f, k: clamp((f.price || 1) / Math.max(1, C.prices.professional || f.price || 1), 0.6, 1.6), boost: 0.35, opts: ag }; }
    const tc = orgsOf(s, c, (f) => f.kind === 'firm' && f.market === 'telecom' && live(f));
    if (tc.length) { const f = tc.find((x) => x.id === agencyId) || tc[0]; return { via: 'telecom', f, k: 0.8, boost: 0.25, opts: tc }; }
    return { via: 'state', f: null, k: 1.4, boost: 0.15, opts: [] };
  }
  function adQuote(s, o, scope, days, agencyId) {
    days = clamp(Math.round(days || 30), 7, 90); const parts = [];
    const one = (c, intl) => { const X = s.countries[c]; const ch = adChannel(s, c, c === o.country ? agencyId : null); const amt = AD_BASE * X.cpi / 100 * ch.k * days / 30 * (intl ? 1.2 : 1); parts.push({ c, via: ch.via, to: ch.f ? ch.f.id : null, name: ch.f ? ch.f.name : 'state media', amt: r0(amt), home: r0(amt * xr(s, c, o.country)), boost: ch.boost }); };
    if (scope !== 'abroad') one(o.country, false);
    if (scope !== 'local' && !s.cfg.closed) s.cids.forEach((c) => { if (c !== o.country) one(c, true); });
    return { days, parts, total: r0(parts.reduce((t, x) => t + x.home, 0)) };
  }
  function runAd(s, o, q, text, fixed) {
    if (!q.parts.length) return no('There are no other countries to advertise in.');
    const total = fixed != null ? r0(fixed) : q.total; if (o.cash < total) return no('{o} needs {x} in cash for this campaign.', { o: o.name, x: money(total) });
    o.cash -= total; o.inputsM = (o.inputsM || 0) + total; o.overM = (o.overM || 0) + total; o.adSpent = (o.adSpent || 0) + total;
    q.parts.forEach((x) => { const share = q.total > 0 ? total * x.home / q.total : 0; const local = share * xr(s, o.country, x.c); const f = x.to && s.orgs[x.to];
      if (f) { f.cash += local; f.revM += local; if (f.id !== o.id) humansOf(s, f).forEach((id) => note(s, id, 'New client: {o} paid {x} to {f} for adverts.', { o: o.name, f: f.name, x: money(local) }, 'biz')); }
      else govIn(s, x.c, local, 'State media adverts'); });
    const L = q.parts.find((x) => x.c === o.country); const X = q.parts.filter((x) => x.c !== o.country);
    o.ad = { from: s.day, until: s.day + q.days, text: String(text || '').slice(0, 120), local: L ? L.boost : 0, abroad: X.length ? X.reduce((t, x) => t + x.boost, 0) / X.length : 0, cs: X.map((x) => x.c), via: Array.from(new Set(q.parts.map((x) => x.name))), cost: total };
    log(s, o.country, o.name, 'started an advert campaign');
    return ok('Your advert runs until {d}. Players in the countries you chose see it on their Home page, and your sales there get a boost.', { d: { day: o.ad.until } });
  }
  function adsIn(s, c) {
    const out = []; Object.values(s.orgs).forEach((o) => { const A = o.ad; if (!A || !o.open || A.until < s.day) return; if (o.country === c ? !A.local : !(A.cs || []).includes(c)) return;
      out.push({ id: o.id, name: o.name, ind: o.ind, indName: (IND[o.ind] || {}).name || '', market: o.market, kind: o.kind, text: A.text, country: o.country, countryName: s.countries[o.country].name, abroad: o.country !== c, until: A.until, price: o.market ? +(o.price || 0).toFixed(2) : 0, from: A.from }); });
    return out.sort((a, b) => b.from - a.from).slice(0, 8);
  }

  // ---- leads: someone needs a service; providers are told and the first to answer gets to make an offer
  const LEADS = {
    bank: { w: 'a bank to keep their savings', prov: (o) => o.kind === 'bank', priced: false },
    health: { w: 'health insurance', prov: (o) => o.kind === 'insurer', priced: false },
    telecom: { w: 'a mobile network', prov: (o) => o.kind === 'firm' && o.market === 'telecom', priced: false },
    marketing: { w: 'adverts for their new business', prov: (o) => o.kind === 'firm' && o.ind === 'marketingco', priced: true },
    legal: { w: 'a lawyer for a court case', prov: (o) => o.kind === 'firm' && !!(IND[o.ind] || {}).legal, priced: true },
  };
  const LS = (s) => s.leads || (s.leads = {});
  function legalStd(s, k) { return r0(500000 * s.countries[k.country].cpi / 100 * (1 + (k.sev || 1) * 0.5)); }
  function leadStd(s, L) {
    if (L.kind === 'legal') { const k = s.cases[L.caseId]; return k ? legalStd(s, k) : 0; }
    if (L.kind === 'marketing') { const o = s.orgs[L.forOrg]; return o ? adQuote(s, o, 'local', 30).total : 0; }
    return 0;
  }
  function leadProviders(s, L) { return orgsOf(s, L.country, (o) => o.open && !o.system && LEADS[L.kind].prov(o) && o.id !== L.forOrg && !o.owners.some((x) => L.who.includes(x))); }
  function leadLawyers(s, L) { return s.countries[L.country].pop.map((id) => s.players[id]).filter((q) => q && !q.isBot && !q.removed && !q.jail && isLawyer(q) && !L.who.includes(q.id)); }
  function openLead(s, o) {
    const id = nid(s, 'L'); const L = LS(s)[id] = Object.assign({ id, day: s.day, open: s.day, status: 'open', offer: null, tries: 0, asked: null }, o);
    if (L.open <= s.day) solicit(s, L); return L;
  }
  function solicit(s, L) {
    L.asked = s.day; const k = L.kind === 'legal' ? s.cases[L.caseId] : null;
    const t = L.kind === 'legal' ? 'Legal lead: {n} has been summoned to court ({c}). The first law firm or advocate to send an offer is shown to them. Open Business > Leads.' : 'Business lead: {n} needs {w}. The first business to send an offer gets to talk to them. Open Business > Leads.';
    const pr = { n: L.name, w: LEADS[L.kind].w, c: k ? k.crime : '' }; const sent = {};
    leadProviders(s, L).forEach((f) => humansOf(s, f).forEach((x) => { if (!sent[x]) { sent[x] = 1; note(s, x, t, pr, 'lead', { tab: 'biz', to: 'leads' }); } }));
    if (L.kind === 'legal') leadLawyers(s, L).forEach((q) => { if (!sent[q.id]) { sent[q.id] = 1; note(s, q.id, t, pr, 'lead', { tab: 'biz', to: 'leads' }); } });
  }
  // a short message costs money: through a marketing agency, a mobile network, or (dearer) the state post office
  function commSend(s, c, f, p) {
    const C = s.countries[c]; const base = 20000 * C.cpi / 100; const ch = adChannel(s, c, null); let fee = base * (ch.via === 'agency' ? 1 : ch.via === 'telecom' ? 0.6 : 1.5); const to = ch.f;
    if (to && f && to.owners.some((x) => f.owners.includes(x))) fee = 0; // your own agency or network
    if (f) { if (f.cash < fee) return no('{o} needs {x} to send the offer.', { o: f.name, x: money(fee) }); f.cash -= fee; f.inputsM = (f.inputsM || 0) + fee; f.overM = (f.overM || 0) + fee; }
    else { if (p.cash + p.deposit < fee) return no('You need {x} to send the offer.', { x: money(fee) }); const paid = pay(s, p, fee); spend(p, 'communication', paid); }
    if (fee > 0) { if (to) { to.cash += fee; to.revM += fee; } else govIn(s, c, fee, 'Post and state media'); }
    return ok('', { fee: r0(fee), via: ch.via });
  }
  function makeOffer(s, L, f, adv, price, text, ai) {
    L.status = 'offered'; L.offer = { by: f ? f.id : null, adv: adv ? adv.id : null, byName: f ? f.name : adv.name, price: r0(price), text: String(text || '').slice(0, 140), day: s.day, until: s.day + 5, ai: !!ai, counter: null };
    const w = LEADS[L.kind].priced ? 'Offer from {b}: {w} for {x}. Answer on your Home page within 5 days.' : price > 0 ? 'Offer from {b}: {w} with {d}% off. Answer on your Home page within 5 days.' : 'Offer from {b}: {w}. Answer on your Home page within 5 days.';
    L.who.forEach((id) => note(s, id, w, { b: L.offer.byName, w: LEADS[L.kind].w, x: money(L.offer.price), d: price }, 'lead', { tab: 'home' }));
  }
  function acceptLead(s, p, L) {
    const O = L.offer; const f = O.by ? s.orgs[O.by] : null; const adv = O.adv ? s.players[O.adv] : null;
    if (O.by && (!f || !f.open)) { L.status = 'expired'; return no('That business has closed.'); }
    let r;
    if (L.kind === 'legal') {
      const k = s.cases[L.caseId]; if (!k || k.status !== 'pending') { L.status = 'expired'; return no('The case is closed.'); }
      const payer = k.accusedType === 'org' ? s.orgs[k.accused] : null; const fee = O.price;
      if (payer) { if (payer.cash < fee) return no('{o} needs {x} in cash for the legal fees.', { o: payer.name, x: money(fee) }); payer.cash -= fee; payer.inputsM = (payer.inputsM || 0) + fee; payer.overM = (payer.overM || 0) + fee; }
      else { if (p.cash + p.deposit < fee) return no('Legal fees are {x}', { x: money(fee) }); const paid = pay(s, p, fee); spend(p, 'legal fees', paid); }
      if (f) { f.cash += fee; f.revM += fee; } else if (adv) { adv.cash += fee; earn(adv, 'legal fees', fee); }
      k.lawyer = f ? f.id : null; k.advocate = adv ? adv.id : null; k.legalFee = fee; k.legalStd = legalStd(s, k); k.early = s.day - O.day <= 2;
      (f ? humansOf(s, f) : [adv.id]).forEach((x) => note(s, x, 'New client: {n} accepted your offer for the case "{c}". Fee received: {x}.', { n: L.name, c: k.crime, x: money(fee) }, 'law'));
      r = ok('{b} will represent you in court.{e}', { b: O.byName, e: k.early ? ' ' + 'Agreeing early gives your lawyer more time to prepare.' : '' });
    } else if (L.kind === 'marketing') {
      const o = s.orgs[L.forOrg]; if (!o || !o.open) { L.status = 'expired'; return no('The business has closed.'); }
      if (o.ad && o.ad.until > s.day) return no('An advert is already running until {d}.', { d: { day: o.ad.until } });
      const q = adQuote(s, o, 'local', 30, f.id); if (q.parts[0] && q.parts[0].to !== f.id) { q.parts[0].to = f.id; q.parts[0].name = f.name; q.parts[0].via = 'agency'; q.parts[0].boost = 0.35; }
      r = runAd(s, o, q, '', O.price);
    } else if (L.kind === 'bank') {
      if (p.bankId === f.id) r = ok('You already bank with {b}.', { b: f.name });
      else if (p.deposit > 0) { const old = s.orgs[p.bankId]; if (old) old.cash -= p.deposit; f.cash += p.deposit; p.bankId = f.id; r = ok('Your savings ({x}) moved to {b}.', { x: money(p.deposit), b: f.name }); }
      else { const amt = r0(p.cash * 0.2); r = amt > 0 ? ACTIONS.deposit(s, p, { bankId: f.id, amount: amt }) : no('You have no money to save yet.'); }
    } else if (L.kind === 'health') {
      r = ACTIONS.buyHealth(s, p, { insurerId: f.id }); if (r.ok && O.price > 0 && s.policies[p.healthPolicy]) { const po = s.policies[p.healthPolicy]; po.premium = r0(po.premium * (1 - O.price / 100)); }
    } else if (L.kind === 'telecom') r = ACTIONS.setProvider(s, p, { market: 'telecom', orgId: f.id });
    if (r && r.ok) { L.status = 'accepted'; if (L.kind !== 'legal' && f) humansOf(s, f).forEach((x) => note(s, x, '{n} accepted your offer.', { n: L.name }, 'lead')); }
    return r || no('Not possible');
  }
  const NEW48 = {
    advertise(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst' || o.system) return no('Not allowed');
      if (o.ad && o.ad.until > s.day) return no('An advert is already running until {d}.', { d: { day: o.ad.until } });
      const scope = ['local', 'abroad', 'both'].includes(a.scope) ? a.scope : 'local';
      if (scope !== 'local' && (s.cfg.closed || s.cids.length < 2)) return no('There are no other countries to advertise in.');
      return runAd(s, o, adQuote(s, o, scope, num(a.days) || 30, a.agencyId), a.text);
    },
    offerLead(s, p, a) {
      const L = LS(s)[a.leadId]; if (!L || L.status !== 'open' || L.asked == null) return no('Someone else answered first, or this lead has closed.');
      if (L.who.includes(p.id)) return no('You cannot send an offer to yourself.');
      let f = null; if (a.orgId) { f = s.orgs[a.orgId]; if (!canManage(p, f) || f.system || f.country !== L.country || !LEADS[L.kind].prov(f)) return no('Choose one of your businesses that offers this service'); if (f.owners.some((x) => L.who.includes(x))) return no('You cannot send an offer to yourself.'); }
      else if (!(L.kind === 'legal' && isLawyer(p) && p.country === L.country)) return no('Choose one of your businesses that offers this service');
      const std = leadStd(s, L); let price = LEADS[L.kind].priced ? num(a.price) || std : clamp(Math.round(num(a.price) || 0), 0, 30);
      if (LEADS[L.kind].priced && !(price > 0)) return no('Enter your price');
      const c = commSend(s, L.country, f, p); if (!c.ok) return c;
      makeOffer(s, L, f, f ? null : p, price, a.text, false);
      return ok('You answered first. Your offer was delivered to {n} and stays open for 5 days.{f}', { n: L.name, f: c.p.fee > 0 ? ' (' + money(c.p.fee) + ')' : '' });
    },
    answerLead(s, p, a) {
      const L = LS(s)[a.leadId]; if (!L || L.status !== 'offered' || !L.who.includes(p.id)) return no('This offer is no longer open');
      if (a.counter != null && a.counter !== '') {
        if (!LEADS[L.kind].priced) return no('Not possible'); const c = num(a.counter); if (!(c > 0) || c >= L.offer.price) return no('Ask for less than {x}', { x: money(L.offer.price) });
        if (L.offer.counter || L.offer.asked) return no('You can ask for a lower price only once.'); L.offer.counter = r0(c); L.offer.asked = true; L.offer.cDay = s.day;
        if (L.offer.by) humansOf(s, s.orgs[L.offer.by]).forEach((x) => note(s, x, '{n} asks you to lower your price to {x}. Answer in Business > Leads.', { n: L.name, x: money(c) }, 'lead', { tab: 'biz', to: 'leads' }));
        else if (L.offer.adv) note(s, L.offer.adv, '{n} asks you to lower your price to {x}. Answer in Business > Leads.', { n: L.name, x: money(c) }, 'lead', { tab: 'biz', to: 'leads' });
        return ok('Your request was sent. You will hear back soon.');
      }
      if (!yes48(a.accept)) { L.status = 'declined'; const tell = L.offer.by ? humansOf(s, s.orgs[L.offer.by] || { owners: [] }) : [L.offer.adv]; tell.forEach((x) => x && note(s, x, '{n} declined your offer.', { n: L.name }, 'lead')); if (L.kind === 'legal') { L.status = 'open'; L.offer = null; L.asked = null; L.tries++; } return ok('You declined the offer.'); }
      return acceptLead(s, p, L);
    },
    answerCounter(s, p, a) {
      const L = LS(s)[a.leadId]; if (!L || L.status !== 'offered' || !L.offer.counter) return no('Nothing to answer');
      const f = L.offer.by ? s.orgs[L.offer.by] : null; if (f ? !canManage(p, f) : L.offer.adv !== p.id) return no('Not allowed');
      const c = L.offer.counter; L.offer.counter = null;
      if (!yes48(a.accept)) { L.who.forEach((x) => note(s, x, '{b} keeps the price at {x}. You can still accept on your Home page.', { b: L.offer.byName, x: money(L.offer.price) }, 'lead', { tab: 'home' })); return ok('You kept your price.'); }
      L.offer.price = c; const q = s.players[L.who[0]]; const r = q ? acceptLead(s, q, L) : no('');
      if (r.ok) { L.who.forEach((x) => note(s, x, '{b} agreed to {x}. The deal is done.', { b: L.offer.byName, x: money(c) }, 'lead')); return ok('Deal done at {x}.', { x: money(c) }); }
      L.who.forEach((x) => note(s, x, '{b} agreed to {x}. Accept on your Home page.', { b: L.offer.byName, x: money(c) }, 'lead', { tab: 'home' })); return ok('Price lowered to {x}. The client still has to accept.', { x: money(c) });
    },
    proposePayCut(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || o.kind === 'inst') return no('Not allowed');
      if (!underperf(s, o)) return no('You can ask for a pay cut only when last month\'s profit is below 10% of the money invested.');
      if (o.cut && o.cut.status === 'asking') return no('You are already waiting for answers.');
      const pct = clamp(Math.round(num(a.pct) || 10), 5, 30); const C = s.countries[o.country];
      const staff = o.staff.filter((e) => e.wage > C.labour.minWage && e.pid !== p.id); if (!staff.length) return no('Nobody earns above the minimum wage.');
      o.cut = { pct, day: s.day, until: s.day + 5, status: 'asking', ans: {} };
      staff.forEach((e) => { o.cut.ans[e.pid] = null; note(s, e.pid, '{o} is not making enough profit and asks you to accept a {p}% pay cut (from {a} to {b} a month). Answer on your Home page within 5 days.', { o: o.name, p: pct, a: money(e.wage), b: money(Math.max(C.labour.minWage, e.wage * (1 - pct / 100))) }, 'job', { tab: 'home' }); });
      return ok('Your request was sent to {n} employees. They have 5 days to answer.', { n: staff.length });
    },
    answerPayCut(s, p, a) {
      const o = s.orgs[a.orgId]; if (!o || !o.cut || o.cut.status !== 'asking' || !(p.id in o.cut.ans) || o.cut.ans[p.id]) return no('Nothing to answer');
      const y = yes48(a.accept); o.cut.ans[p.id] = y ? 'yes' : 'no'; if (y) cutWage(s, o, p.id, o.cut.pct, false);
      humansOf(s, o).forEach((x) => note(s, x, y ? '{n} accepted the pay cut at {o}.' : '{n} refused the pay cut at {o}.', { n: p.name, o: o.name }, 'job'));
      return ok(y ? 'You accepted the pay cut.' : 'You refused the pay cut.');
    },
    forcePayCut(s, p, a) {
      const o = s.orgs[a.orgId]; if (!canManage(p, o) || !o.cut) return no('Not allowed'); if (o.cut.status === 'asking') return no('Wait for the answers first.');
      const ref = Object.keys(o.cut.ans).filter((id) => o.cut.ans[id] === 'no' && o.staff.some((e) => e.pid === id)); if (!ref.length || o.cut.status === 'forced') return no('Nobody refused.');
      ref.forEach((id) => cutWage(s, o, id, o.cut.pct, true)); o.cut.status = 'forced';
      return ok('Salaries cut for {n} employees without their consent. The labour association may find out and take {o} to court.', { n: ref.length, o: o.name });
    },
    // open several businesses at once (for example every missing service), each at its minimum capital
    startMany(s, p, a) {
      const host = s.countries[a.country] ? a.country : p.country; const list = Array.from(new Set((Array.isArray(a.inds) ? a.inds : String(a.inds || '').split(',')).filter((k) => IND[k]))); if (!list.length) return no('Tick at least one business');
      const done = [], fail = [];
      list.forEach((k) => { const H = s.countries[host]; const r = actInner(s, p.id, { type: 'startOrg', ind: k, legal: IND[k].fin ? 'limited' : 'sole', capital: Math.ceil(IND[k].minCap * H.cpi / 100 * 1.001 / 1000) * 1000, name: freeNames(s, k, host)[0] || '', country: host }); if (r.ok) done.push(r.p && r.p.n ? r.p.n : IND[k].name); else fail.push(IND[k].name); });
      if (!done.length) return no('None could be opened: {l}. Check that you have enough money.', { l: fail.join(', ') });
      return ok(fail.length ? 'Opened {n}: {l}. Not opened (not enough money): {f}.' : 'Opened {n}: {l}. Set prices and workers in the Business tab.', { n: done.length, l: done.join(', '), f: fail.join(', ') });
    },
    reportPayCut(s, p, a) {
      const o = p.job && s.orgs[p.job.orgId]; const e = o && o.staff.find((x) => x.pid === p.id); if (!e || !e.forced) return no('Your salary was not cut without your consent.');
      if (e.reported) return no('You already reported it.'); e.reported = true;
      if (!labourCase(s, o, 0.85)) return ok('The labour association already has the case.');
      return ok('The labour association took {o} to court.', { o: o.name });
    },
  };
  Object.assign(ACTIONS, NEW48);
  function underperf(s, o) { if (!o || o.kind === 'inst' || o.system || !o.open) return false; if (s.day - (o.createdDay || 0) < MONTH) return false; return (o.lastProfitM || 0) < 0.1 * Math.max(1, o.capIn || 0); }
  function cutWage(s, o, pid, pct, forced) {
    const e = o.staff.find((x) => x.pid === pid); if (!e) return; const C = s.countries[o.country]; const from = e.wage; const to = Math.max(C.labour.minWage, r0(from * (1 - pct / 100))); if (to >= from) return;
    e.wage = to; const q = s.players[pid]; if (q && q.job && q.job.orgId === o.id) q.job.wage = to;
    if (forced) { e.forced = { from: (e.forced || {}).from || from, to, day: (e.forced || {}).day || s.day }; o.forcedCut = true; if (q) { q.wellbeing = Math.max(0, q.wellbeing - 5); note(s, pid, '{o} cut your salary to {x} without your consent. You can report it to the labour association from your Home page.', { o: o.name, x: money(to) }, 'job', { tab: 'home' }); } }
    else if (q) note(s, pid, 'Your salary at {o} is now {x}.', { o: o.name, x: money(to) }, 'job');
  }
  function labourCase(s, o, ev) {
    if (Object.values(s.cases).some((k) => k.accused === o.id && k.kind === 'paycut' && k.status === 'pending')) return null;
    news(s, o.country, 'The labour association takes {o} to court for cutting salaries without consent', { o: o.name }, 'law');
    return fileCase(s, o.country, { accusedType: 'org', accused: o.id, accusedName: o.name, crime: 'Salaries cut without the consent of the workers', kind: 'paycut', sev: 1, evidence: ev || 0.75, filedBy: 'Labour association' });
  }
  function paycutVerdict(s, k, guilty) {
    const o = s.orgs[k.accused]; if (!o) return; const C = s.countries[o.country]; let back = 0;
    o.staff.forEach((e) => { if (!e.forced) return; const q = s.players[e.pid];
      if (guilty) { const owe = (e.forced.from - e.forced.to) * Math.max(1, s.day - e.forced.day) / MONTH * 1.5; const paid = Math.min(Math.max(0, o.cash), owe); o.cash -= paid; back += paid; e.wage = e.forced.from; if (q) { q.cash += paid; earn(q, 'salary', paid); if (q.job && q.job.orgId === o.id) q.job.wage = e.wage; note(s, q.id, 'The court restored your salary at {o} and ordered back pay of {x}.', { o: o.name, x: money(paid) }, 'law'); } }
      delete e.forced; });
    o.forcedCut = false;
    if (guilty) { const fine = 1e6 * C.cpi / 100; const take = Math.min(Math.max(0, o.cash), fine); o.cash -= take; govIn(s, o.country, take, 'Fines'); humansOf(s, o).forEach((x) => note(s, x, 'Court: {o} must restore salaries, pay back pay of {x} and a fine of {f}.', { o: o.name, x: money(back), f: money(take) }, 'law')); }
    else humansOf(s, o).forEach((x) => note(s, x, 'Court: {o} was cleared over the pay cut.', { o: o.name }, 'law'));
  }
  function legalStrength(s, k) {
    let comp; if (k.lawyer && s.orgs[k.lawyer]) comp = orgComp(s, s.orgs[k.lawyer]); else if (k.advocate && s.players[k.advocate]) comp = competence(s.players[k.advocate], { law: 1 }); else return 0;
    const std = k.legalStd || legalStd(s, k); const feeK = clamp((k.legalFee || std) / Math.max(1, std), 0.5, 2);
    return clamp(0.3 * comp * (0.7 + 0.3 * feeK) * (k.early ? 1.25 : 1), 0, 0.55);
  }
  // daily: new leads, lawyers told on the 3rd day, AI answers, expiry; pay-cut answers; labour association checks
  function leads48Daily(s) {
    const LL = LS(s); const cpi = (c) => s.countries[c].cpi / 100;
    if (s.day >= 3) Object.values(s.players).forEach((p) => {
      if (p.isBot || p.removed || p.moving || p.jail || p.rest) return; const lt = p.leadAt || (p.leadAt = {}); const c = p.country;
      if (s.day - (p.leadLast || -99) < 6) return;
      const fresh = (k) => s.day - (lt[k] || -999) >= 60; const has = (pred) => orgsOf(s, c, (o) => o.open && !o.system && pred(o) && !o.owners.includes(p.id)).length > 0;
      const go = (kind, extra) => { lt[kind] = s.day; p.leadLast = s.day; openLead(s, Object.assign({ kind, country: c, pid: p.id, who: [p.id], name: p.name }, extra || {})); };
      const nw = p.owns.map((id) => s.orgs[id]).find((o) => o && o.open && o.kind === 'firm' && o.ind !== 'marketingco' && !o.mktLead && s.day - (o.createdDay || 0) >= 2 && o.country === c);
      if (nw && has(LEADS.marketing.prov)) { nw.mktLead = 1; go('marketing', { forOrg: nw.id, name: nw.name, who: humansOf(s, nw) }); return; }
      if (fresh('bank') && !(p.deposit > 0) && p.cash > 300000 * cpi(c) && has(LEADS.bank.prov)) return go('bank');
      if (fresh('health') && !p.healthPolicy && p.cash > 150000 * cpi(c) && has(LEADS.health.prov)) return go('health');
      if (fresh('telecom') && !(p.prov || {}).telecom && has(LEADS.telecom.prov)) return go('telecom');
    });
    Object.values(LL).forEach((L) => {
      const k = L.kind === 'legal' ? s.cases[L.caseId] : null;
      if (k && k.status !== 'pending') { if (['open', 'offered'].includes(L.status)) L.status = 'closed'; }
      if (L.status === 'open') {
        if (L.asked == null && s.day >= L.open) solicit(s, L);
        else if (L.asked != null && s.day >= L.asked + (L.kind === 'legal' ? 2 : 1)) { // nobody answered: an AI-owned provider does
          const ai = leadProviders(s, L).filter((f) => f.owners.every((x) => s.players[x] && s.players[x].isBot)).sort((a, b) => orgComp(s, b) - orgComp(s, a))[0];
          if (ai) { const std = leadStd(s, L); makeOffer(s, L, ai, null, LEADS[L.kind].priced ? std * (0.9 + 0.3 * rng(s)) : Math.round(rng(s) * 10), '', true); }
          else if (L.kind !== 'legal' && s.day > L.asked + 10) L.status = 'expired';
        }
      }
      if (L.status === 'offered') {
        const O = L.offer;
        if (O.counter && O.ai) { const c = O.counter; O.counter = null; if (c >= O.price * 0.8) { O.price = c; const q = s.players[L.who[0]]; const r = q ? acceptLead(s, q, L) : null; L.who.forEach((x) => note(s, x, r && r.ok ? '{b} agreed to {x}. The deal is done.' : '{b} agreed to {x}. Accept on your Home page.', { b: O.byName, x: money(c) }, 'lead', { tab: 'home' })); } else L.who.forEach((x) => note(s, x, '{b} keeps the price at {x}. You can still accept on your Home page.', { b: O.byName, x: money(O.price) }, 'lead', { tab: 'home' })); }
        else if (O.counter && s.day - O.cDay >= 3) O.counter = null;
        const tgt = s.players[L.who[0]];
        if (L.status === 'offered' && L.who.every((x) => s.players[x] && s.players[x].isBot) && tgt) { const r = acceptLead(s, tgt, L); if (!r.ok) L.status = 'declined'; }
        else if (L.status === 'offered' && s.day > O.until) {
          if (k && k.status === 'pending' && k.hearing - s.day >= 2 && L.tries < 2) { L.status = 'open'; L.offer = null; L.asked = null; L.tries++; L.open = s.day; }
          else L.status = 'expired';
          L.who.forEach((x) => note(s, x, 'The offer from {b} has expired.', { b: O.byName }, 'lead'));
        }
      }
      if (!['open', 'offered'].includes(L.status) && s.day - L.day > 40) delete LL[L.id];
    });
    // pay cuts: AI workers answer, the window closes, the labour association may find forced cuts
    Object.values(s.orgs).forEach((o) => {
      if (o.cut && o.cut.status === 'asking') {
        Object.keys(o.cut.ans).forEach((id) => { const q = s.players[id]; if (o.cut.ans[id] || !q || !q.isBot || s.day < o.cut.day + 1) return; const C = s.countries[o.country]; const y = rng(s) < 0.45 + (C.hist.length ? (C.hist[C.hist.length - 1].unemp || 0) : 0.1); o.cut.ans[id] = y ? 'yes' : 'no'; if (y) cutWage(s, o, id, o.cut.pct, false); });
        const all = Object.values(o.cut.ans).every((x) => x);
        if (all || s.day >= o.cut.until) { Object.keys(o.cut.ans).forEach((id) => { if (!o.cut.ans[id]) o.cut.ans[id] = 'no'; }); o.cut.status = 'done'; const nY = Object.values(o.cut.ans).filter((x) => x === 'yes').length, nN = Object.values(o.cut.ans).length - nY;
          humansOf(s, o).forEach((x) => note(s, x, 'Pay cut at {o}: {y} accepted, {n} refused.{f}', { o: o.name, y: nY, n: nN, f: nN ? ' ' + 'You can keep their pay or force the cut in the business page.' : '' }, 'biz', { tab: 'biz', to: 'org-' + o.id })); }
      }
      if (o.forcedCut && o.open) { const n = o.staff.filter((e) => e.forced).length; if (!n) o.forcedCut = false; else if (rng(s) < (0.006 + 0.004 * n) * (0.3 + instComp(s, o.country, 'labour'))) labourCase(s, o, 0.75); }
    });
  }
  // invitations: services missing (or run by the state) in a country are advertised to investors at home and abroad
  function inviteAbroad(s, c) {
    if (s.cfg.closed || s.cids.length < 2) return; const C = s.countries[c]; const cov = covMap(s, c); const gov = (C._cov || {}).gov || {};
    const need = Object.keys(SERVICES).filter((k) => !cov[k] || gov[k]); if (!need.length) return;
    s.cids.forEach((x) => { if (x === c) return; s.countries[x].pop.forEach((id) => { const q = s.players[id]; if (!q || q.isBot || q.removed || s.day - (q.invAt == null ? -99 : q.invAt) < 14) return; q.invAt = s.day;
      note(s, id, 'Invitation to invest in {c}: nobody there supplies {m}. Tap to open one as a foreign investor.', { c: C.name, m: need.map((k) => SERVICES[k]).join(', ') }, 'invest', { tab: 'biz', ind: SVC_IND[need[0]], c }); }); });
  }
  // names: lists per country and industry; when a list runs out the owner's name is used and the administrator is told
  const nameList = (s, ind, c) => { const N = NM(s); return ((N.cfirms || {})[c] || {})[ind] || N.firms[ind] || []; };
  function adminNote(s, o) { const A = s.adminNotes || (s.adminNotes = []); A.unshift({ id: nid(s, 'an'), d: s.day, orgId: o.id, c: o.country, ind: o.ind, name: o.name, done: false }); if (A.length > 60) A.length = 60; }
  function v48Org(s, o, p) {
    if (o.kind === 'inst' || o.system) return {}; const C = s.countries[o.country]; const x = {};
    x.ad = o.ad && o.ad.until >= s.day ? { until: o.ad.until, text: o.ad.text, cs: (o.ad.cs || []).map((c) => s.countries[c].name), via: o.ad.via, cost: o.ad.cost } : null;
    const ql = adQuote(s, o, 'local', 30); x.adQ = { local: ql.total, via: ql.parts[0] ? ql.parts[0].via : 'state', name: ql.parts[0] ? ql.parts[0].name : '', agencies: adChannel(s, o.country, null).opts.map((f) => ({ id: f.id, name: f.name })) };
    if (!s.cfg.closed && s.cids.length > 1) { x.adQ.abroad = adQuote(s, o, 'abroad', 30).total; x.adQ.both = adQuote(s, o, 'both', 30).total; }
    x.under = underperf(s, o); x.profitPct = o.capIn > 0 ? +((o.lastProfitM || 0) / o.capIn * 100).toFixed(1) : null;
    x.cut = o.cut ? { pct: o.cut.pct, status: o.cut.status, until: o.cut.until, yes: Object.keys(o.cut.ans).filter((id) => o.cut.ans[id] === 'yes').map((id) => (s.players[id] || {}).name), no: Object.keys(o.cut.ans).filter((id) => o.cut.ans[id] === 'no').map((id) => (s.players[id] || {}).name), wait: Object.keys(o.cut.ans).filter((id) => !o.cut.ans[id]).length } : null;
    x.forced = o.staff.filter((e) => e.forced).length; x.minWage = C.labour.minWage;
    if (o.kind === 'firm') {
      const others = orgsOf(s, o.country, (f) => f.kind === 'firm' && f.open && !f.system && f.id !== o.id && !f.owners.some((q) => o.owners.includes(q)));
      x.dealSell = o.market ? others.filter((f) => dealMarkets(f).includes(o.market)).slice(0, 30).map((f) => ({ id: f.id, name: f.name })) : [];
      x.dealBuy = others.filter((f) => f.market && dealMarkets(o).includes(f.market)).slice(0, 30).map((f) => ({ id: f.id, name: f.name, m: f.market, price: +(f.price || 0).toFixed(2) }));
      x.deals = Object.values(s.deals || {}).filter((d) => (d.seller === o.id || d.buyer === o.id) && ['offered', 'active'].includes(d.status)).map((d) => Object.assign(dealView(s, d), { mine: d.by === o.id, side: d.seller === o.id ? 'sell' : 'buy' }));
      x.util = UTIL_M.map((m) => { const ch = (o.util || {})[m] || ''; const best = bestSupplier(s, o.country, m, o.id); const opts = orgsOf(s, o.country, (f) => f.kind === 'firm' && f.open && f.market === m && f.id !== o.id && (!f.system || !after7(s) || govSvc(s, o.country, m))).sort((a, b) => a.price - b.price).slice(0, 12).map((f) => ({ id: f.id, name: f.name, price: +(f.price * (f.system && after7(s) ? GOV_PREM : 1)).toFixed(2) }));
        return { m, name: MARKETS[m].name, chosen: ch, from: ((o.utilFrom || {})[m] && s.orgs[o.utilFrom[m]] || {}).name || null, best: best ? best.o.name : null, gap: !!(o.utilGap && s.day - (o.utilGap[m] || -99) <= 2), spent: r0(((o.utilM || {})[m]) || 0), opts }; });
    }
    return x;
  }
  function leadsView(s, p) {
    const out = { inbox: [], open: [], mine: [] }; const L = s.leads; if (!L) return out;
    const myF = p.owns.concat(p.job && p.job.role === 'manager' ? [p.job.orgId] : []).map((id) => s.orgs[id]).filter((f) => f && f.open && !f.system && canManage(p, f));
    Object.values(L).forEach((x) => {
      const k = x.kind === 'legal' ? s.cases[x.caseId] : null; const base = { id: x.id, kind: x.kind, w: LEADS[x.kind].w, name: x.name, priced: LEADS[x.kind].priced, crime: k ? k.crime : null, hearing: k ? k.hearing : null };
      if (x.status === 'offered' && x.who.includes(p.id)) out.inbox.push(Object.assign(base, { offer: { byName: x.offer.byName, price: x.offer.price, text: x.offer.text, until: x.offer.until, counter: x.offer.counter, asked: !!x.offer.asked }, std: leadStd(s, x) }));
      if (x.who.includes(p.id)) return;
      if (x.status === 'open' && x.asked != null) { const fs = myF.filter((f) => f.country === x.country && LEADS[x.kind].prov(f) && !f.owners.some((o) => x.who.includes(o))); const adv = x.kind === 'legal' && isLawyer(p) && p.country === x.country;
        if (fs.length || adv) out.open.push(Object.assign(base, { orgs: fs.map((f) => ({ id: f.id, name: f.name })), adv, std: leadStd(s, x), asked: x.asked })); }
      if (x.status === 'offered' && ((x.offer.adv === p.id) || (x.offer.by && myF.some((f) => f.id === x.offer.by)))) out.mine.push(Object.assign(base, { offer: { byName: x.offer.byName, price: x.offer.price, until: x.offer.until, counter: x.offer.counter } }));
    });
    return out;
  }
  function me48(s, p, c, cache) {
    const o = p.job && s.orgs[p.job.orgId]; const e = o && o.staff ? o.staff.find((x) => x.pid === p.id) : null;
    return {
      leads: leadsView(s, p), lawyer: isLawyer(p),
      payCut: o && o.cut && o.cut.status === 'asking' && (p.id in o.cut.ans) && !o.cut.ans[p.id] ? { orgId: o.id, org: o.name, pct: o.cut.pct, from: e ? e.wage : 0, to: e ? Math.max(s.countries[o.country].labour.minWage, r0(e.wage * (1 - o.cut.pct / 100))) : 0, until: o.cut.until } : null,
      forced: e && e.forced ? { org: o.name, from: e.forced.from, to: e.forced.to, reported: !!e.reported } : null,
      ads: (cache.ads || (cache.ads = {}))[c] || (cache.ads[c] = adsIn(s, c)),
    };
  }

  // ------------------------------------------------------------------ v4.10: market analysis reports before opening a business
  // who can write one: a consulting firm or an economist (economics degree) in the country; else one abroad (dearer); else government officials (dearest);
  // or a leaked copy from a corrupt official (cheapest, but it may be wrong and the buyer may be prosecuted)
  const MR_BASE = { local: 150000, foreign: 400000, gov: 1000000, black: 50000 };
  let MRC = null; // per-view cache of writers by country
  function mrWriters(s, c, me) {
    if (MRC && MRC.g === s && MRC.seq === s.seq && MRC.day === s.day && MRC[c]) return MRC[c].filter((w) => w.pid !== me && !(w.org && s.orgs[w.org].owners.includes(me)));
    const all = mrWritersAll(s, c); if (!MRC || MRC.g !== s || MRC.seq !== s.seq || MRC.day !== s.day) MRC = { g: s, seq: s.seq, day: s.day }; MRC[c] = all; return all.filter((w) => w.pid !== me && !(w.org && s.orgs[w.org].owners.includes(me)));
  }
  function mrWritersAll(s, c) { const me = null;
    const firms = orgsOf(s, c, (o) => o.kind === 'firm' && o.ind === 'consulting' && o.open && !o.system && !o.owners.includes(me)).sort((a, b) => (a.price || 0) - (b.price || 0));
    const people = s.countries[c].pop.map((id) => s.players[id]).filter((q) => q && q.id !== me && !q.removed && !q.jail && !q.moving && q.edu && q.edu.awards.some((x) => x.field === 'econ')).sort((a, b) => (a.isBot ? 1 : 0) - (b.isBot ? 1 : 0));
    return firms.map((f) => ({ org: f.id, name: f.name, c })).concat(people.map((q) => ({ pid: q.id, name: q.name, c })));
  }
  function mrQuote(s, p, c) {
    const C = s.countries[c]; const k = (x) => xr(s, x, p.country); const out = {};
    const loc = mrWriters(s, c, p.id)[0]; if (loc) out.local = { by: loc.name, price: r0(MR_BASE.local * C.cpi / 100 * k(c)), w: loc };
    if (!loc) { let best = null; s.cids.forEach((x) => { if (x === c || best) return; const w = mrWriters(s, x, p.id)[0]; if (w) best = { by: w.name, from: s.countries[x].name, price: r0(MR_BASE.foreign * s.countries[x].cpi / 100 * k(x)), w }; }); if (best && !s.cfg.closed) out.foreign = best; }
    if (!out.local && !out.foreign) out.gov = { by: 'Government statistics officials', price: r0(MR_BASE.gov * C.cpi / 100 * k(c)) };
    out.black = { by: 'A government official (leaked copy)', price: r0(MR_BASE.black * C.cpi / 100 * k(c)) };
    return out;
  }
  // the report itself: demand and supply in quantities, from the latest day of trading in that country
  function mrData(s, c, ind, err) {
    const C = s.countries[c]; const I = IND[ind]; const m = I.market; const e = () => (err ? 1 + (rng(s) * 2 - 1) * err : 1); const R = (x) => Math.max(0, r0(x * e()));
    const rivals = Object.values(s.orgs).filter((o) => o.open && o.country === c && o.kind !== 'inst' && (m ? o.market === m : o.ind === ind || (I.fin && IND[o.ind] && IND[o.ind].fin === I.fin)));
    const citizens = rivals.filter((o) => !o.system); const pop = C.pop.filter((id) => s.players[id] && !s.players[id].removed);
    const d = { ind, indName: I.name, c, cname: C.name, day: s.day, firms: citizens.length, state: rivals.some((o) => o.system), cur: C.currency };
    if (m) {
      const P = Math.max(0.01, C.prices[m] || 1); const dem = (C.flow.demand || {})[m] || 0, un = (C.flow.unmet || {})[m] || 0;
      const qd = dem / P, qOf = (o) => (o.system ? o.cap : o.lastOut != null ? Math.max(o.lastOut, o.lastSold || 0) : o.cap) || 0, qs = rivals.reduce((t, o) => t + qOf(o), 0), qc = citizens.reduce((t, o) => t + qOf(o), 0), qu = un / P;
      Object.assign(d, { kind: 'market', unit: 'units', price: +(P * e()).toFixed(2), qd: R(qd * 30), qs: R(qs * 30), qc: R(qc * 30), qu: R(qu * 30), gap: R(Math.max(0, qd - (cs(s) ? qc : qs)) * 30 + qu * 30 * 0.5), citizenOnly: cs(s), spend: R(dem * 30),
        top: citizens.slice().sort((a, b) => (b.lastSold || 0) - (a.lastSold || 0)).slice(0, 4).map((o) => ({ name: o.name, share: qd > 0 ? Math.min(100, Math.round((o.lastSold || 0) / Math.max(qd, 1e-9) * 100 * e())) : 0, price: +((o.price || P) * e()).toFixed(2) })),
        minCap: r0(I.minCap * C.cpi / 100) });
      d.margin = d.gap > 0 ? R(d.gap * P * 0.25) : 0; // rough monthly profit if a new firm served the gap at a 25% margin
    } else {
      const ps = pop.map((id) => s.players[id]);
      if (I.fin === 'bank') Object.assign(d, { kind: 'bank', unit: 'customers', qd: R(ps.filter((q) => (q.cash || 0) > 100000 * C.cpi / 100).length), qs: R(ps.filter((q) => q.deposit > 0 && q.bankId && s.orgs[q.bankId] && !s.orgs[q.bankId].system).length), qu: R(ps.filter((q) => !(q.deposit > 0)).length), loans: R(ps.reduce((t, q) => t + (q.loan || 0), 0)), deposits: R(ps.reduce((t, q) => t + (q.deposit || 0), 0)), rate: +(((C.bot || {}).rate || 0.1) * 100 * e()).toFixed(1) });
      else if (I.fin === 'insurer') Object.assign(d, { kind: 'insurer', unit: 'people', qd: R(ps.length), qs: R(ps.filter((q) => q.healthPolicy).length), qu: R(ps.filter((q) => !q.healthPolicy).length), sick: R(ps.filter((q) => q.sick > 0 || q.health < 50).length) });
      else Object.assign(d, { kind: 'housing', unit: 'households', qd: R(ps.length), qs: R(Object.values(s.houses || {}).filter((h) => h.country === c).length), qu: R(ps.filter((q) => !q.home || q.home === 'family' || String(q.home).startsWith('state:')).length) });
      d.gap = d.qu; d.minCap = r0(I.minCap * C.cpi / 100);
    }
    d.verdict = d.gap > 0 && d.firms < 3 ? 'good' : d.gap > 0 ? 'fair' : 'crowded';
    return d;
  }
  const NEW410 = {
    marketReport(s, p, a) {
      const ind = IND[a.ind] ? a.ind : null; if (!ind) return no('Choose a type of business'); const c = s.countries[a.country] ? a.country : p.country; if (s.cfg.closed && c !== p.country) return no('Not allowed');
      const Q = mrQuote(s, p, c); const src = ['local', 'foreign', 'gov', 'black'].includes(a.source) ? a.source : (Q.local ? 'local' : Q.foreign ? 'foreign' : 'gov'); const q = Q[src];
      if (!q) return no('That kind of report is not available now. Choose another option.');
      if (p.cash + p.deposit < q.price) return no('The report costs {x}', { x: money(q.price) });
      const paid = pay(s, p, q.price); spend(p, 'market report', paid);
      const err = src === 'black' ? 0.3 : src === 'gov' ? 0.05 : 0.08; const data = mrData(s, c, ind, err);
      if (q.w) { const W = q.w; const local = paid * xr(s, p.country, W.c);
        if (W.org) { const f = s.orgs[W.org]; f.cash += local; f.revM += local; humansOf(s, f).forEach((x) => note(s, x, 'New client: {n} paid {f} {x} for a market report on {i}.', { n: p.name, f: f.name, x: money(local), i: IND[ind].name }, 'biz')); }
        else { const w = s.players[W.pid]; w.cash += local; earn(w, 'consulting fees', local); note(s, w.id, '{n} paid you {x} for a market report on {i}.', { n: p.name, x: money(local), i: IND[ind].name }, 'job'); } }
      else if (src === 'gov') govIn(s, c, paid * xr(s, p.country, c), 'Statistics fees');
      const rep = { id: nid(s, 'mr'), day: s.day, ind, c, src, by: q.by, from: q.from || null, price: r0(paid), data };
      (p.mreports || (p.mreports = [])).unshift(rep); if (p.mreports.length > 12) p.mreports.length = 12;
      if (src === 'black') { // the leak may be discovered: then the buyer is prosecuted for receiving a stolen government document
        const risk = clamp(0.25 + 0.35 * instComp(s, c, 'police'), 0.2, 0.6);
        if (rng(s) < risk) { const C = s.countries[c]; p.crimes.push({ id: nid(s, 'cr'), crime: 'Buying a leaked government report', sev: 1, evidence: 0.8, gain: 0, day: s.day });
          fileCase(s, p.country, { accusedType: 'player', accused: p.id, accusedName: p.name, crime: 'Buying a leaked government report', kind: 'leak', sev: 1, evidence: 0.8, gain: 1e6 * C.cpi / 100, crimeId: p.crimes[p.crimes.length - 1].id });
          news(s, p.country, 'Police uncover a leaked government market report sold to {n}', { n: p.name }, 'law'); rep.caught = true;
          return ok('You got the report, but the police found out about the leak. You have been summoned to court. Its figures may also be wrong.'); }
        return ok('You got a leaked copy. Nobody noticed this time, but leaked figures can be wrong by up to 30%.');
      }
      return ok('Market report on {i} in {c} is ready. See it under Market reports in the Business tab.', { i: IND[ind].name, c: s.countries[c].name });
    },
  };
  Object.assign(ACTIONS, NEW410);
  function mr48View(s, p) {
    return { quotes: s.cids.reduce((acc, c) => { const Q = mrQuote(s, p, c); acc[c] = {}; Object.keys(Q).forEach((k) => { acc[c][k] = { by: Q[k].by, from: Q[k].from || null, price: Q[k].price }; }); return acc; }, {}), reports: (p.mreports || []).map((r) => ({ id: r.id, day: r.day, ind: r.ind, c: r.c, src: r.src, by: r.by, from: r.from, price: r.price, caught: !!r.caught, data: r.data })) };
  }

  const CONST = { CAS_UNIT, POLICIES: Object.keys(POLICIES).map((k) => ({ k, name: POLICIES[k].name, opts: POLICIES[k].opts.map((o) => o[0]) })), ROLE_H, CORE, EFF, GAP_EFFECT, SERVICES, TRAVEL, VEHICLES, ASSETS, COURSE, SLEEP0, OPEN_DAYS, WARN_DAY, MARKETS, GIGS, SCHOOL, BLOC_SHOCKS, FIELDS, FIRM_ROLES, IND, LEGAL_FORMS, REG_FEES, INST: Object.keys(INST).reduce((a, k) => ((a[k] = { name: INST[k].name, roles: INST[k].roles.map((r) => ({ t: r.t, lv: r.lv, perms: r.perms })) }), a), {}), SHOCKS, TEMPTATIONS, LEVELS, LEVEL_SHORT, PROG, FOOD, TRANSPORT, LIFE, HOUSE, BUNDLE, MARKET_WAGE, PUBLIC_PAY, BLOC_NAMES, ENDOW: Object.keys(ENDOW), MONTH, YEAR };

  const api = { createGame, addPlayer, act, adminAct, start, advance, tick, pause, resume, endGame, viewFor, adminView, report, makeCache, score, competence, paye, CONST, fill, applyShock, spawnOffer, pinHash, loanTerms, loanMisses, viewerJoin, watchView, dossier, dossiers, ranking, removeAI, pickQ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EcoEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
