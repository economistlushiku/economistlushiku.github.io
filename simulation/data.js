/* EcoSim data: markets, industries, institutions and roles, shocks, temptations.
 * Amounts are in each country's shilling (all countries start at Tanzanian price levels). */
(function (root) {
  'use strict';
  // Consumer and business markets. p0 = starting price per unit.
  const MARKETS = {
    food: { name: 'Food', unit: 'meal', p0: 2000, tradable: true },
    retail: { name: 'Shops & retail', unit: 'basket', p0: 20000 },
    goods: { name: 'Manufactured goods', unit: 'item', p0: 15000, tradable: true },
    materials: { name: 'Building materials', unit: 'bag', p0: 20000, tradable: true },
    construction: { name: 'Construction', unit: 'm²', p0: 400000 },
    energy: { name: 'Electricity & fuel', unit: 'kWh', p0: 350 },
    water: { name: 'Water', unit: 'm³', p0: 2500 },
    telecom: { name: 'Telecom & internet', unit: 'pack', p0: 1000 },
    transport: { name: 'Transport', unit: 'trip', p0: 1000 },
    health: { name: 'Health care', unit: 'visit', p0: 30000 },
    hospitality: { name: 'Hotels & restaurants', unit: 'meal/night', p0: 15000 },
    professional: { name: 'Professional services', unit: 'hour', p0: 100000 },
    education: { name: 'Private schooling', unit: 'pupil-day', p0: 5000 },
    minerals: { name: 'Minerals (exports)', unit: 'gram', p0: 200000, exportOnly: true },
  };

  // Fields of study (15)
  const FIELDS = {
    econ: 'Economics', fin: 'Finance', bank: 'Banking', tax: 'Taxation', ins: 'Insurance', acc: 'Accounting',
    plan: 'Planning & Policy', edu: 'Education', agri: 'Agriculture', eng: 'Engineering', bus: 'Business Management',
    law: 'Law', med: 'Medicine & Health', lang: 'Languages & Linguistics', ict: 'ICT',
  };

  // Common job roles inside firms. kind: manual or prof(essional). effect describes what the role does.
  const FIRM_ROLES = {
    manager: { title: 'General manager', kind: 'prof', field: 'bus', effect: 'manage' },
    accountant: { title: 'Accountant', kind: 'prof', field: 'acc', effect: 'books' },
    marketing: { title: 'Sales & marketing officer', kind: 'prof', field: 'bus', effect: 'sales' },
    specialist: { title: 'Specialist', kind: 'prof', field: null, effect: 'produce' },
    worker: { title: 'Worker', kind: 'manual', field: null, effect: 'produce' },
  };

  // Industries a company can register in (at the business registry).
  // A = productivity, inputs = share of revenue spent on other markets, minCap = minimum capital.
  const IND = {
    farm: { sfx: 'Farms', name: 'Crop farming', market: 'food', A: 0.9, fit: { agri: 1, bus: 0.6, econ: 0.5 }, inputs: { materials: 0.04, energy: 0.02 }, minCap: 2e6, spec: 'Agronomist', worker: 'Farm hand' },
    livestock: { sfx: 'Dairy & Livestock', name: 'Livestock & dairy', market: 'food', A: 0.95, fit: { agri: 1, med: 0.5, bus: 0.6 }, inputs: { food: 0.1, energy: 0.03 }, minCap: 3e6, spec: 'Veterinary officer', worker: 'Herder' },
    fishing: { sfx: 'Fisheries', name: 'Fishing', market: 'food', A: 1.0, fit: { agri: 0.9, eng: 0.5, bus: 0.6 }, inputs: { energy: 0.12 }, minCap: 3e6, spec: 'Boat captain', worker: 'Fisher' },
    foodproc: { sfx: 'Food Processors', name: 'Food processing', market: 'food', A: 1.45, fit: { eng: 0.9, agri: 0.9, bus: 0.7 }, inputs: { food: 0.4, energy: 0.06 }, minCap: 8e6, spec: 'Food technologist', worker: 'Machine operator' },
    mining: { sfx: 'Mining Company', name: 'Mining', market: 'minerals', A: 1.3, fit: { eng: 1, bus: 0.6, econ: 0.5 }, inputs: { energy: 0.12, materials: 0.05 }, minCap: 10e6, spec: 'Mining engineer', worker: 'Miner' },
    manufacturing: { sfx: 'Industries', name: 'Manufacturing', market: 'goods', A: 1.2, fit: { eng: 1, bus: 0.7, acc: 0.5 }, inputs: { energy: 0.1, materials: 0.08 }, minCap: 8e6, spec: 'Production engineer', worker: 'Factory worker' },
    textiles: { sfx: 'Textiles', name: 'Textiles & garments', market: 'goods', A: 1.1, fit: { eng: 0.9, bus: 0.8 }, inputs: { food: 0.1, energy: 0.08 }, minCap: 6e6, spec: 'Designer', worker: 'Tailor' },
    beverages: { sfx: 'Beverages', name: 'Beverages', market: 'goods', A: 1.25, fit: { eng: 0.9, bus: 0.8, agri: 0.6 }, inputs: { food: 0.2, energy: 0.08, water: 0.04 }, minCap: 10e6, spec: 'Brewer', worker: 'Bottling worker' },
    pharma: { sfx: 'Pharmaceuticals', name: 'Pharmaceuticals', market: 'goods', A: 1.3, fit: { med: 1, eng: 0.8 }, inputs: { energy: 0.08, goods: 0.1 }, minCap: 12e6, spec: 'Pharmacist', worker: 'Lab assistant' },
    cement: { sfx: 'Cement', name: 'Cement & building materials', market: 'materials', A: 1.2, fit: { eng: 1, bus: 0.6 }, inputs: { energy: 0.18 }, minCap: 12e6, spec: 'Plant engineer', worker: 'Plant worker' },
    construction: { sfx: 'Construction Company', name: 'Construction', market: 'construction', A: 1.0, fit: { eng: 1, plan: 0.6, bus: 0.6 }, inputs: { materials: 0.4, energy: 0.03 }, minCap: 6e6, spec: 'Site engineer', worker: 'Mason' },
    power: { sfx: 'Power Company', name: 'Power generation', market: 'energy', A: 1.3, fit: { eng: 1, econ: 0.5 }, inputs: { materials: 0.05 }, minCap: 20e6, spec: 'Electrical engineer', worker: 'Technician' },
    water: { sfx: 'Water Services', name: 'Water supply', market: 'water', A: 1.1, fit: { eng: 1, plan: 0.6 }, inputs: { energy: 0.15 }, minCap: 10e6, spec: 'Water engineer', worker: 'Plumber' },
    retail: { sfx: 'Supermarket', name: 'Retail & wholesale trade', market: 'retail', A: 1.5, fit: { bus: 1, acc: 0.7, econ: 0.6 }, inputs: { goods: 0.55, energy: 0.02 }, minCap: 2e6, spec: 'Store supervisor', worker: 'Shop attendant' },
    transport: { sfx: 'Transporters', name: 'Transport (bus, daladala, trucks)', market: 'transport', A: 1.05, fit: { eng: 0.8, bus: 0.8 }, inputs: { energy: 0.3 }, minCap: 5e6, spec: 'Fleet manager', worker: 'Driver' },
    hotel: { sfx: 'Hotel & Tours', name: 'Hotel & tourism', market: 'hospitality', A: 1.1, fit: { bus: 1, lang: 0.8 }, inputs: { food: 0.3, energy: 0.05, water: 0.03 }, minCap: 8e6, spec: 'Tour guide', worker: 'Cook' },
    restaurant: { sfx: 'Restaurant', name: 'Restaurant & catering', market: 'hospitality', A: 1.0, fit: { bus: 0.9 }, inputs: { food: 0.4, energy: 0.05 }, minCap: 2e6, spec: 'Chef', worker: 'Cook' },
    telecom: { sfx: 'Telecom', name: 'Mobile network & internet', market: 'telecom', A: 1.6, fit: { ict: 1, eng: 0.9, bus: 0.6 }, inputs: { energy: 0.1 }, minCap: 20e6, spec: 'Network engineer', worker: 'Agent', telecom: true },
    consulting: { sfx: 'Consulting', name: 'Consulting firm', market: 'professional', A: 1.0, fit: { econ: 1, plan: 1, fin: 0.8, bus: 0.8 }, inputs: { telecom: 0.03 }, minCap: 2e6, spec: 'Consultant', worker: 'Office assistant' },
    legal: { sfx: 'Advocates', name: 'Law firm', market: 'professional', A: 1.0, fit: { law: 1 }, inputs: { telecom: 0.03 }, minCap: 2e6, spec: 'Advocate', worker: 'Clerk', legal: true },
    audit: { sfx: 'Auditors & Accountants', name: 'Audit & accounting firm', market: 'professional', A: 1.0, fit: { acc: 1, fin: 0.8, tax: 0.8 }, inputs: { telecom: 0.03 }, minCap: 2e6, spec: 'Auditor', worker: 'Clerk' },
    marketingco: { sfx: 'Media & Marketing', name: 'Marketing & media agency', market: 'professional', A: 0.95, fit: { bus: 1, lang: 0.7, ict: 0.7 }, inputs: { telecom: 0.05 }, minCap: 2e6, spec: 'Media officer', worker: 'Assistant' },
    translation: { sfx: 'Translation Services', name: 'Translation services', market: 'professional', A: 0.9, fit: { lang: 1 }, inputs: { telecom: 0.03 }, minCap: 1e6, spec: 'Translator', worker: 'Assistant', translator: true },
    school: { sfx: 'Academy', name: 'Private school', market: 'education', A: 1.0, fit: { edu: 1 }, inputs: { food: 0.05, energy: 0.03 }, minCap: 5e6, spec: 'Teacher', worker: 'Matron' },
    clinic: { sfx: 'Clinic & Pharmacy', name: 'Private clinic & pharmacy', market: 'health', A: 1.1, fit: { med: 1 }, inputs: { goods: 0.15, energy: 0.03 }, minCap: 6e6, spec: 'Doctor', worker: 'Nurse aide' },
    bank: { sfx: 'Commercial Bank', name: 'Commercial bank', fin: 'bank', fit: { bank: 1, fin: 1, acc: 0.8, econ: 0.7 }, minCap: 20e6, spec: 'Loan officer', worker: 'Teller' },
    microfinance: { sfx: 'Microfinance', name: 'Microfinance institution', fin: 'bank', micro: true, fit: { bank: 1, fin: 0.9, bus: 0.7 }, minCap: 5e6, spec: 'Credit officer', worker: 'Field agent' },
    insurer: { sfx: 'Insurance', name: 'Insurance company', fin: 'insurer', fit: { ins: 1, fin: 0.8, acc: 0.7 }, minCap: 10e6, spec: 'Underwriter', worker: 'Claims clerk' },
    realestate: { sfx: 'Properties', name: 'Real estate developer', fin: 'realestate', fit: { eng: 0.8, bus: 0.9, fin: 0.7 }, minCap: 10e6, spec: 'Property manager', worker: 'Caretaker' },
  };
  const LEGAL_FORMS = { sole: 'Sole proprietorship', partnership: 'Partnership', limited: 'Limited company' };
  const REG_FEES = { sole: 50000, partnership: 150000, limited: 400000 };

  // Institutions (each employs up to 5 people). perms: what each role may decide. '*' = everything.
  const INST = {
    bot: { name: 'Central Bank', fit: { econ: 1, bank: 1, fin: 0.9, plan: 0.6, acc: 0.5 }, roles: [
      { t: 'Governor', lv: 2, perms: ['*'] }, { t: 'Deputy Governor (Economic Policy)', lv: 2, perms: ['rate'] },
      { t: 'Director of Banking Supervision', lv: 2, perms: ['supervise'] }, { t: 'Director of Financial Markets', lv: 2, perms: ['fx'] },
      { t: 'Director of Payment Systems', lv: 2, perms: ['payments'] }] },
    mof: { name: 'Ministry of Finance & Planning', fit: { econ: 1, plan: 1, fin: 0.8, tax: 0.6, acc: 0.6 }, roles: [
      { t: 'Minister for Finance', lv: 2, perms: ['*'] }, { t: 'Permanent Secretary', lv: 2, perms: ['budget', 'pay'] },
      { t: 'Commissioner for Tax Policy', lv: 2, perms: ['tax'] }, { t: 'Commissioner for Budget', lv: 2, perms: ['budget'] },
      { t: 'Accountant General', lv: 2, perms: ['debt'] }] },
    tra: { name: 'Revenue Authority', fit: { tax: 1, acc: 0.9, econ: 0.6, fin: 0.6, law: 0.6 }, roles: [
      { t: 'Commissioner General', lv: 2, perms: ['*'] }, { t: 'Commissioner for Domestic Revenue', lv: 2, perms: ['admin', 'enforce'] },
      { t: 'Commissioner for Customs', lv: 2, perms: ['customs'] }, { t: 'Tax Investigation Officer', lv: 2, perms: ['audit', 'enforce'] },
      { t: 'Taxpayer Services Officer', lv: 1, perms: ['services'] }] },
    edu: { name: 'Ministry of Education', fit: { edu: 1, plan: 0.7, econ: 0.6 }, roles: [
      { t: 'Minister for Education', lv: 2, perms: ['*'] }, { t: 'Director of Higher Education Loans', lv: 2, perms: ['loans'] },
      { t: 'Chief Education Officer', lv: 2, perms: ['quality'] }, { t: 'Teacher', lv: 1, perms: [] }, { t: 'Teacher', lv: 1, perms: [] }] },
    univ: { name: 'National University', fit: { econ: 1, fin: 1, bank: 1, tax: 1, ins: 1, acc: 1, plan: 1, edu: 1, agri: 1, eng: 1, bus: 1, law: 1, med: 1, lang: 1, ict: 1 }, roles: [
      { t: 'Vice Chancellor', lv: 3, perms: ['*'] }, { t: 'Deputy VC (Academics)', lv: 2, perms: ['seats'] },
      { t: 'Senior Lecturer', lv: 3, perms: [] }, { t: 'Lecturer', lv: 3, perms: [] }, { t: 'Examinations Officer', lv: 2, perms: [] }] },
    health: { name: 'Ministry of Health & National Hospital', fit: { med: 1, plan: 0.5 }, roles: [
      { t: 'Minister for Health', lv: 2, perms: ['*'] }, { t: 'Chief Medical Officer', lv: 2, perms: ['fees'] },
      { t: 'Doctor', lv: 2, perms: [] }, { t: 'Nurse', lv: 1, perms: [] }, { t: 'Pharmacist', lv: 2, perms: [] }] },
    trade: { name: 'Ministry of Industry, Trade & Business Registry', fit: { econ: 1, bus: 0.9, law: 0.7, plan: 0.7 }, roles: [
      { t: 'Minister for Industry & Trade', lv: 2, perms: ['*'] }, { t: 'Trade Policy Officer', lv: 2, perms: ['tariff', 'blocs'] },
      { t: 'Registrar of Companies', lv: 2, perms: ['registry'] }, { t: 'Standards Officer', lv: 1, perms: ['standards'] },
      { t: 'Investment Promotion Officer', lv: 2, perms: [] }] },
    agri: { name: 'Ministry of Agriculture', fit: { agri: 1, econ: 0.6, plan: 0.6 }, roles: [
      { t: 'Minister for Agriculture', lv: 2, perms: ['*'] }, { t: 'Food Reserve Manager', lv: 2, perms: ['reserve'] },
      { t: 'Director of Crop Development', lv: 2, perms: ['subsidy'] }, { t: 'Extension Officer', lv: 1, perms: [] }, { t: 'Extension Officer', lv: 1, perms: [] }] },
    works: { name: 'Ministry of Works, Transport & Energy', fit: { eng: 1, plan: 0.7, econ: 0.5 }, roles: [
      { t: 'Minister for Works & Energy', lv: 2, perms: ['*'] }, { t: 'Chief Engineer', lv: 2, perms: ['infra'] },
      { t: 'Energy & Water Regulator', lv: 2, perms: ['tariffs'] }, { t: 'Transport Regulator', lv: 2, perms: ['fares'] }, { t: 'Project Officer', lv: 1, perms: [] }] },
    labour: { name: 'Ministry of Labour & Social Security', fit: { law: 0.8, econ: 0.8, plan: 0.7, bus: 0.6 }, roles: [
      { t: 'Minister for Labour', lv: 2, perms: ['*'] }, { t: 'Labour Commissioner', lv: 2, perms: ['wage'] },
      { t: 'Labour Inspector', lv: 1, perms: ['inspect'] }, { t: 'Labour Inspector', lv: 1, perms: ['inspect'] }, { t: 'Social Security Fund Manager', lv: 2, perms: ['fund'] }] },
    court: { name: 'Judiciary', fit: { law: 1 }, roles: [
      { t: 'Chief Justice', lv: 2, perms: ['*'] }, { t: 'Judge', lv: 2, perms: ['decide'] }, { t: 'Judge', lv: 2, perms: ['decide'] },
      { t: 'Registrar of the Court', lv: 2, perms: [] }, { t: 'State Attorney', lv: 2, perms: ['prosecute'] }] },
    police: { name: 'Police & Anti-Corruption Bureau', fit: { law: 1, acc: 0.6, econ: 0.5 }, roles: [
      { t: 'Director General', lv: 2, perms: ['*'] }, { t: 'Fraud Investigator', lv: 1, perms: ['investigate'] },
      { t: 'Anti-Corruption Officer', lv: 1, perms: ['investigate'] }, { t: 'Police Officer', lv: 0, perms: [] }, { t: 'Police Officer', lv: 0, perms: [] }] },
    immig: { name: 'Immigration Department', fit: { law: 0.8, lang: 0.7, econ: 0.4 }, roles: [
      { t: 'Commissioner of Immigration', lv: 2, perms: ['*'] }, { t: 'Visa Officer', lv: 1, perms: ['fees'] },
      { t: 'Permits & Citizenship Officer', lv: 1, perms: ['permits'] }, { t: 'Border Officer', lv: 0, perms: [] }, { t: 'Border Officer', lv: 0, perms: [] }] },
    tcra: { name: 'Communications Regulatory Authority', fit: { ict: 1, eng: 0.7, econ: 0.6, law: 0.5 }, roles: [
      { t: 'Director General', lv: 2, perms: ['*'] }, { t: 'Licensing Officer', lv: 2, perms: ['license'] },
      { t: 'Consumer Protection Officer', lv: 2, perms: ['caps'] }, { t: 'Network Engineer', lv: 1, perms: [] }, { t: 'Network Engineer', lv: 1, perms: [] }] },
    nbs: { name: 'National Bureau of Statistics', fit: { econ: 1, plan: 0.8, ict: 0.6 }, roles: [
      { t: 'Statistician General', lv: 2, perms: ['*'] }, { t: 'Senior Statistician', lv: 2, perms: [] },
      { t: 'Statistician', lv: 2, perms: [] }, { t: 'Statistician', lv: 1, perms: [] }, { t: 'Data Clerk', lv: 1, perms: [] }] },
  };

  // 10 positive and 10 negative shocks the administrator (or autopilot) can impose.
  // Shocks that hit a trade bloc. "culprits" are the member countries that cause it; the others are victims.
  const BLOC_SHOCKS = {
    origin: { name: 'Rules-of-origin fraud', desc: 'Traders in the chosen members relabel goods from outside the bloc as local and send them duty-free to partners. Partners lose duty revenue and their factories lose sales.', days: 120, culprits: true },
    nontariff: { name: 'Non-tariff barriers', desc: 'The chosen members delay partners\' trucks at the border with permits, checks and fees. Trade inside the bloc falls.', days: 90, culprits: true },
    dumping: { name: 'Subsidised dumping', desc: 'The chosen members subsidise their exporters, who undercut partners\' firms. Their governments pay the subsidy.', days: 120, culprits: true },
    smuggling: { name: 'Cross-border smuggling ring', desc: 'A smuggling network run from the chosen members moves goods past customs. Partners lose import duty.', days: 120, culprits: true },
    default: { name: 'Payment default on bloc trade', desc: 'The chosen members stop paying for imports from partners. Partners lose foreign reserves and confidence falls.', days: 1, culprits: true },
    corridor: { name: 'Bloc transport corridor opens', desc: 'A shared road and rail corridor cuts transport costs. Trade inside the bloc rises and infrastructure improves.', days: 180, culprits: false, sign: 1 },
  };
  const SHOCKS = {
    bumper: { sign: 1, name: 'Bumper harvest', desc: 'Farm, livestock and fishing output +35%', days: 90 },
    minerals: { sign: 1, name: 'Mineral discovery', desc: 'Mining productivity doubles; mineral exports surge', days: 360 },
    tourism: { sign: 1, name: 'Tourism boom', desc: 'Foreign tourist spending doubles', days: 180 },
    fdi: { sign: 1, name: 'Foreign investor arrives', desc: 'A foreign-owned factory opens and hires workers', days: 1 },
    grant: { sign: 1, name: 'Donor grant / debt relief', desc: 'Government receives a grant worth ~2% of GDP and debt is reduced', days: 1 },
    exportboom: { sign: 1, name: 'Export price boom', desc: 'World prices for food, minerals and goods rise 30%', days: 180 },
    railway: { sign: 1, name: 'New railway and port open', desc: 'Infrastructure jumps; transport costs fall', days: 1 },
    techleap: { sign: 1, name: 'Technology leap', desc: 'Every firm becomes 8% more productive (permanent)', days: 1 },
    remittances: { sign: 1, name: 'Diaspora remittance surge', desc: 'Every household receives money from relatives abroad', days: 1 },
    tradedeal: { sign: 1, name: 'Favourable trade deal', desc: 'Foreign demand for exports +40%', days: 270 },
    drought: { sign: -1, name: 'Drought', desc: 'Farm, livestock and fishing output −40%', days: 90 },
    floods: { sign: -1, name: 'Floods', desc: 'Roads and farms destroyed; firms lose capital', days: 30 },
    pandemic: { sign: -1, name: 'Pandemic', desc: 'People fall sick far more often; tourism collapses', days: 120 },
    oil: { sign: -1, name: 'Global oil price spike', desc: 'Fuel, power and transport costs jump', days: 150 },
    rationing: { sign: -1, name: 'Power rationing', desc: 'Firms lose 25% of production hours', days: 60 },
    bankrun: { sign: -1, name: 'Banking panic', desc: 'Depositors rush to withdraw 30% of deposits', days: 1 },
    locusts: { sign: -1, name: 'Locust invasion', desc: 'Crop output −30%', days: 60 },
    cyber: { sign: -1, name: 'Cyber attack on mobile money', desc: 'Transfers and chat stop; telecom firms lose revenue', days: 10 },
    scandal: { sign: -1, name: 'Corruption scandal', desc: 'Trust in institutions falls; currency weakens; investors leave', days: 120 },
    recession: { sign: -1, name: 'Trading partners in recession', desc: 'Foreign demand for exports and tourism −40%', days: 180 },
    cholera: { sign: -1, name: 'Cholera outbreak', desc: 'Illness rises sharply; hotels, restaurants and food vendors lose customers', days: 60 },
    fuelshortage: { sign: -1, name: 'Fuel shortage', desc: 'Fuel and transport prices +20%; firms lose 10% of output', days: 30 },
    currencycrisis: { sign: -1, name: 'Currency crisis', desc: 'The currency loses 20% of its value at once; imports become expensive', days: 1 },
    strike: { sign: -1, name: 'Transport strike', desc: 'Buses and trucks stop: transport output −50%, shops sell less', days: 14 },
    marketfire: { sign: -1, name: 'Fire at the main market', desc: 'Traders lose 40% of their stock; insured businesses are compensated', days: 1 },
    stockcrash: { sign: -1, name: 'Stock market crash', desc: 'Share prices fall 25% at once and keep sliding', days: 60 },
    cropdisease: { sign: -1, name: 'Crop disease', desc: 'Crop output −25%', days: 90 },
    cyclone: { sign: -1, name: 'Cyclone on the coast', desc: 'Fishing and tourism −50%; buildings and equipment damaged', days: 30 },
    gasfind: { sign: 1, name: 'Natural gas discovery', desc: 'Power becomes cheaper and the government earns royalties', days: 360 },
    afcon: { sign: 1, name: 'Hosting a continental football tournament', desc: 'Visitors double tourism; hotels and transport boom', days: 60 },
    fintech: { sign: 1, name: 'Mobile money boom', desc: 'Telecom firms grow; every business becomes 3% more productive', days: 180 },
    aidproject: { sign: 1, name: 'Donor road and water project', desc: 'Infrastructure improves 5%; construction firms get orders', days: 1 },
    investorrush: { sign: 1, name: 'Foreign investors buy shares', desc: 'Share prices +15%; the currency strengthens 5%', days: 30 },
    // 4.7: shocks aimed at one indicator, to see how players react
    inflationsurge: { sign: -1, name: 'Imported inflation surge', desc: 'All prices jump 8% and people expect more inflation', days: 60, ind: 'Inflation' },
    deflation: { sign: -1, name: 'Falling prices (deflation)', desc: 'Prices fall 6% and people delay spending', days: 60, ind: 'Inflation' },
    creditcrunch: { sign: -1, name: 'Credit crunch', desc: 'Banks stop lending: policy rate +3 points and reserves +3 points', days: 90, ind: 'Interest rates and credit' },
    capitalflight: { sign: -1, name: 'Capital flight', desc: 'Investors pull money out: the currency loses 15% and reserves fall 20%', days: 60, ind: 'Exchange rate and reserves' },
    debtcrisis: { sign: -1, name: 'Public debt crisis', desc: 'Hidden government debt equal to 10% of GDP is found', days: 90, ind: 'Public debt' },
    taxshortfall: { sign: -1, name: 'Tax revenue shortfall', desc: 'The government loses a month of tax revenue', days: 30, ind: 'Budget balance' },
    foodprices: { sign: -1, name: 'Food price spike', desc: 'Food prices rise 30%', days: 90, ind: 'Food prices and poverty' },
    wagepush: { sign: -1, name: 'Wage-push pressure', desc: 'Unions win higher pay: salaries in the economy rise 15%', days: 90, ind: 'Wages and employment' },
    productivityboom: { sign: 1, name: 'Productivity boom', desc: 'New technology lifts productivity 5%', days: 180, ind: 'Real GDP growth' },
    exportban: { sign: -1, name: 'Export ban by trade partners', desc: 'Foreign demand for exports falls 25%', days: 120, ind: 'Trade balance' },
    consumerboom: { sign: 1, name: 'Consumer confidence boom', desc: 'Households feel richer and spend more: wellbeing rises', days: 60, ind: 'Wellbeing and consumption' },
    joblosses: { sign: -1, name: 'Wave of job losses', desc: 'Companies owned by AI citizens lay off workers', days: 30, ind: 'Unemployment' },
  };

  // Temptations: chances to break the law. gain = multiple of monthly income or a computed amount.
  const TEMPTATIONS = {
    bribeTax: { who: 'tra', name: 'Bribe to waive a tax penalty', text: 'A business owner offers you {amount} to quietly cancel their tax penalties.', crime: 'Corruption (receiving a bribe)', severity: 2 },
    bribeJudge: { who: 'court', name: 'Bribe to fix a court case', text: 'Someone facing trial offers you {amount} to find them not guilty.', crime: 'Corruption (perverting justice)', severity: 3 },
    embezzle: { who: 'inst', name: 'Divert public funds', text: 'You can divert {amount} of your institution\'s budget to your own account through a fake supplier.', crime: 'Embezzlement of public funds', severity: 3 },
    kickback: { who: 'mof', name: 'Kickback on a road contract', text: 'A contractor offers you {amount} to award an inflated road contract.', crime: 'Corruption (kickback)', severity: 3 },
    loanFraud: { who: 'bankowner', name: 'Self-approved fake loan', text: 'You can approve a {amount} loan to a fake company and keep the money.', crime: 'Bank fraud', severity: 3 },
    evade: { who: 'owner', name: 'Hide income from the tax authority', text: 'A "consultant" offers to hide half of your company\'s profits from the Revenue Authority. You would save about {amount} a month.', crime: 'Tax evasion', severity: 2 },
    fakegoods: { who: 'producer', name: 'Sell counterfeit goods', text: 'You can cut costs by 25% by selling counterfeit or substandard products. Extra profit about {amount} a month.', crime: 'Selling counterfeit or substandard goods', severity: 2 },
    smuggle: { who: 'owner', name: 'Smuggle goods past customs', text: 'A clearing agent offers to bring your supplies through the border without duty. You keep about {amount}.', crime: 'Smuggling and customs fraud', severity: 2 },
    ghost: { who: 'inst', name: 'Ghost workers on the payroll', text: 'You can add two ghost workers to the payroll and collect {amount} a month.', crime: 'Payroll fraud', severity: 2 },
    theft: { who: 'employee', name: 'Steal from your employer', text: 'The cash box at work is unguarded. You could take {amount}.', crime: 'Theft by servant', severity: 1 },
    insider: { who: 'anyone', name: 'Insider tip on shares', text: 'A friend at a listed company tells you its secret results before they are published. Trading on it now could earn you about {amount}.', crime: 'Insider trading', severity: 2 },
    fakecert: { who: 'anyone', name: 'Buy a forged certificate', text: 'A fixer offers you a forged Diploma certificate for {amount}. Employers would treat you as a graduate.', crime: 'Forgery of academic certificates', severity: 2 },
    tenderrig: { who: 'owner', name: 'Rigged government tender', text: 'An official offers your company a government contract with {amount} profit if you pay him a 10% "facilitation fee".', crime: 'Bribery in public procurement', severity: 3 },
    dumpwaste: { who: 'producer', name: 'Dump waste in the river', text: 'You can dump your waste in the river instead of paying for safe disposal and save about {amount}.', crime: 'Environmental pollution', severity: 2 },
    trafficbribe: { who: 'anyone', name: 'Bribe a traffic officer', text: 'A traffic officer stops you and offers to ignore a {amount} fine if you give him something small.', crime: 'Bribing a public officer', severity: 1 },
    pyramid: { who: 'anyone', name: 'Get-rich-quick scheme', text: 'A neighbour invites you to a scheme that "doubles your money in 30 days". You would pay in {amount} and recruit friends.', crime: null, severity: 0 },
    betting: { who: 'anyone', name: 'A "sure win" bet', text: 'A tipster says tonight\'s match is fixed. Stake {amount} and win five times as much, he says.', crime: null, severity: 0 },
  };

  // Casual (informal) work: pay is a multiple of the minimum daily wage; some need tools or a certificate.
  const GIGS = {
    vibarua: { name: 'Construction labourer (kibarua)', pay: 0.6, health: -0.03, market: 'construction', h: 8, emp: ['construction', 'realestate', 'cement'], desc: 'Carry bricks and mix cement on building sites. Steady but tiring.' },
    porter: { name: 'Market porter (kuli)', pay: 0.55, health: -0.04, market: 'retail', h: 6, emp: ['retail', 'manufacturing', 'foodproc', 'beverages'], desc: 'Carry goods for traders at the market.' },
    farmhand: { name: 'Farm labourer', pay: 0.5, health: -0.02, market: 'food', h: 6, emp: ['farm', 'livestock'], desc: 'Weeding and harvesting. Pay falls in a drought.' },
    housegirl: { name: 'Domestic worker', pay: 0.5, health: 0, market: null, h: 8, emp: ['player', 'hotel', 'restaurant'], household: true, desc: 'Cleaning, cooking and childcare for a household. Very stable.' },
    carwash: { name: 'Car wash attendant', pay: 0.55, health: -0.01, market: 'transport', h: 6, asset: 'kit', emp: ['transport'], desc: 'Wash cars and motorcycles by the road. Needs a car wash kit.' },
    machinga: { name: 'Street vendor (machinga)', pay: 0.7, health: -0.02, market: 'retail', cost: 100000, h: 6, asset: 'stock', emp: ['retail'], desc: 'Sell small goods on the street. Needs 100,000 of stock.' },
    mamalishe: { name: 'Food vendor (mama/baba lishe)', pay: 0.75, health: -0.01, market: 'hospitality', cost: 150000, h: 7, asset: 'stall', emp: ['restaurant'], desc: 'Cook and sell meals to workers. Needs 150,000 for pots and a stall.' },
    fisher: { name: 'Fishing crew', pay: 0.7, health: -0.03, market: 'food', cost: 1200000, h: 8, asset: 'canoe', emp: ['fishing'], desc: 'Go out with fishing boats. Good days and bad days. Needs a canoe and nets.', risky: true },
    bodaboda: { name: 'Motorcycle taxi rider (bodaboda)', pay: 0.95, health: -0.05, market: 'transport', cost: 2800000, h: 8, asset: 'moto', emp: ['transport'], desc: 'Carry passengers. Pays well but accidents happen. Needs a motorcycle.', risky: true },
    tailor: { name: 'Tailor (fundi cherehani)', pay: 0.8, health: 0, market: 'goods', cost: 250000, h: 6, asset: 'sewing', emp: ['textiles'], desc: 'Sew and repair clothes. Needs a 250,000 sewing machine.' },
    mpesa: { name: 'Mobile money agent', pay: 0.85, health: 0, market: 'telecom', cost: 500000, h: 8, asset: 'kiosk', emp: ['telecom'], desc: 'Run a mobile money kiosk. Needs 500,000 float; stops during a cyber attack.' },
    tutor: { name: 'Private tutor', pay: 0.9, health: 0, market: 'education', needSchool: true, h: 3, self: true, emp: ['player', 'school'], desc: 'Teach school pupils after class. Needs the secondary school certificate.' },
  };

  // Small business equipment that casual workers need (owners can work it themselves or advertise for a worker)
  const ASSETS = {
    stock: { name: 'Street vendor stock', cost: 100000 },
    stall: { name: 'Food stall with pots', cost: 150000 },
    sewing: { name: 'Sewing machine', cost: 250000 },
    kit: { name: 'Car wash kit (pump and hose)', cost: 300000 },
    kiosk: { name: 'Mobile money kiosk and float', cost: 500000 },
    canoe: { name: 'Fishing canoe and nets', cost: 1200000 },
  };
  const VEHICLES = { moto: { name: 'Motorcycle', cost: 2800000 }, car: { name: 'Car', cost: 28000000 }, jet: { name: 'Private jet', cost: 9000000000 } };

  root.EcoData = { MARKETS, FIELDS, FIRM_ROLES, IND, LEGAL_FORMS, REG_FEES, INST, SHOCKS, BLOC_SHOCKS, TEMPTATIONS, GIGS, ASSETS, VEHICLES };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.EcoData;
})(typeof window !== 'undefined' ? window : globalThis);
