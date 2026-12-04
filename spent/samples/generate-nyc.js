#!/usr/bin/env node
/*
 * Generates a fictional year of transactions for a New York tech worker
 * earning about $200k gross (about $114k take-home after tax and 401k).
 * Writes two exports in real bank formats so the parser is exercised:
 *   nyc-tech-checking-2026.csv  Chase-style checking (signed amounts, running balance)
 *   nyc-tech-amex-2026.csv      Amex-style card (charges positive, payments negative)
 * Deterministic: same seed, same files.  Run: node samples/generate-nyc.js
 */
const fs = require('fs');
const path = require('path');

const YEAR = 2026;
const END = new Date(YEAR, 11, 3);
let seed = 2026200;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const chance = p => rnd() < p;
const between = (lo, hi) => lo + rnd() * (hi - lo);
const pick = list => list[Math.floor(rnd() * list.length)];
const day = (m, d) => new Date(YEAR, m, d);
const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const card = [];   // { date, desc, amt }  amt > 0 = charge
const bank = [];   // { date, desc, amt }  amt < 0 = money out
const charge = (date, desc, amt) => card.push({ date: new Date(date), desc, amt: Math.round(amt * 100) / 100 });
const move = (date, desc, amt) => bank.push({ date: new Date(date), desc, amt: Math.round(amt * 100) / 100 });
const from = (date, [desc, lo, hi]) => charge(date, desc, between(lo, hi));

/* ---------- Merchants: [description, min, max] ---------- */
const COFFEE = [
  ['BLUE BOTTLE COFFEE NEW YORK NY', 5.75, 8.5], ['BLUE BOTTLE COFFEE NEW YORK NY', 5.75, 8.5], ['BLUE BOTTLE COFFEE NEW YORK NY', 5.75, 8.5],
  ['JOE COFFEE COMPANY NEW YORK NY', 5.25, 7.75], ['LA COLOMBE COFFEE BROOKLYN NY', 5.5, 8], ['STARBUCKS STORE 12345 NEW YORK NY', 5.45, 7.95],
  ['DEVOCION BROOKLYN NY', 6, 9],
];
const LUNCH = [
  ['SWEETGREEN FLATIRON NEW YORK NY', 15.5, 19.8], ['SWEETGREEN FLATIRON NEW YORK NY', 15.5, 19.8], ['SWEETGREEN FLATIRON NEW YORK NY', 15.5, 19.8],
  ['DIG INN 23RD ST NEW YORK NY', 14, 18], ['CAVA 0187 NEW YORK NY', 14.5, 18.5], ['CHIPOTLE 2789 NEW YORK NY', 13.5, 17],
  ['LOS TACOS NO 1 NEW YORK NY', 12, 22], ['JOE\'S PIZZA BROADWAY NEW YORK NY', 8, 14],
];
const DELIVERY = [
  ['SEAMLESS*THAI SON NEW YORK NY', 28, 52], ['UBER EATS NEW YORK NY', 26, 58], ['UBER EATS NEW YORK NY', 26, 58],
  ['DOORDASH*XI\'AN FAMOUS FOOD', 24, 46], ['CAVIAR*KOREATOWN', 34, 64],
];
const DINNER = [
  ['TST* LILIA BROOKLYN NY', 95, 210], ['TST* VIA CAROTA NEW YORK NY', 70, 160], ['TST* FOUR HORSEMEN BROOKLYN NY', 90, 190],
  ['TST* KIKI\'S NEW YORK NY', 60, 140], ['TST* DON ANGIE NEW YORK NY', 110, 230], ['SQ *L\'INDUSTRIE PIZZERIA BROOKLYN NY', 9, 24],
  ['TST* WU\'S WONTON KING NEW YORK NY', 45, 95], ['TST* PIZZA LOVES EMILY BROOKLYN NY', 40, 85],
];
const BARS = [
  ['TST* BAR GOTO NEW YORK NY', 38, 96], ['BARCADE WILLIAMSBURG BROOKLYN NY', 22, 60], ['TST* MAISON PREMIERE OYSTER BAR BROOKLYN NY', 55, 140],
  ['TST* THE ROSEMONT BAR BROOKLYN NY', 24, 70],
];
const SHOPS = [
  ['UNIQLO SOHO NEW YORK NY', 40, 160], ['EVERLANE NEW YORK NY', 60, 190], ['J.CREW 0425 NEW YORK NY', 70, 220],
  ['AESOP BLEECKER NEW YORK NY', 45, 120], ['MUJI CHELSEA NEW YORK NY', 20, 80],
];
const FUN = [['AMC 34TH STREET 14 NEW YORK NY', 19, 38], ['ALAMO DRAFTHOUSE BROOKLYN NY', 24, 52], ['COMEDY CELLAR NEW YORK NY', 26, 55]];
const LISBON = [
  ['TIME OUT MARKET LISBOA', 18, 65], ['PASTEIS DE BELEM LISBOA', 6, 18], ['UBER *TRIP LISBOA', 7, 22],
  ['CERVEJARIA RAMIRO LISBOA', 60, 140], ['A VIDA PORTUGUESA LISBOA', 25, 90], ['PINK FLAMINGO BAR LISBOA', 20, 60],
];

/* ---------- Calendar ---------- */
const trips = [
  { from: day(4, 22), to: day(4, 25), kind: 'wedding' },
  { from: day(7, 8), to: day(7, 17), kind: 'lisbon' },
  { from: day(10, 25), to: day(10, 29), kind: 'home' },
];
const tripOn = d => trips.find(t => d >= t.from && d <= t.to);

const monthly = [
  [1, 'EQUINOX #133 NEW YORK NY', 295], [4, 'SPOTIFY USA', 11.99], [9, 'NETFLIX.COM', 24.99],
  [12, 'NYTIMES*NYTDIGITALSUB', 25], [15, 'APPLE.COM/BILL', 9.99], [20, 'CLAUDE.AI SUBSCRIPTION', 20],
];
const oneOff = [
  [day(0, 10), 'ONE MEDICAL MEMBERSHIP', 199],
  [day(1, 14), 'TST* LE BERNARDIN NEW YORK NY', 486.4],
  [day(2, 6), 'TICKETMASTER *BROOKLYN STEEL', 186.5],
  [day(3, 12), 'CITI BIKE ANNUAL MEMBERSHIP', 219.99],
  [day(4, 14), 'DELTA AIR LINES ATLANTA', 1184.6],
  [day(4, 18), 'ZOLA*WEDDING REGISTRY', 250],
  [day(4, 22), 'AMTRAK .COM', 148],
  [day(4, 23), 'HOTEL TIVOLI HUDSON NY', 612.88],
  [day(5, 2), 'AIRBNB * HMQ4ZK2', 1460.12],
  [day(5, 20), 'TICKETMASTER *GOVERNORS BALL', 241.75],
  [day(6, 3), 'HAMPTON JITNEY', 66],
  [day(6, 6), 'HAMPTON JITNEY', 66],
  [day(8, 19), 'APPLE STORE R095 NEW YORK NY', 1199],
  [day(9, 3), 'JETBLUE AIRWAYS 2792', 412.3],
  [day(9, 24), 'TELECHARGE.COM BROADWAY', 298],
  [day(10, 12), 'TICKETMASTER *MSG KNICKS', 310],
  [day(11, 2), 'AMAZON MKTPL*BF41K Amzn.com/bill WA', 84.12],
];

/* ---------- Card: day by day ---------- */
let haircutGap = 0, laundryGap = 0;
for (let d = day(0, 1); d <= END; d.setDate(d.getDate() + 1)) {
  const dow = d.getDay(), weekend = dow === 0 || dow === 6, office = dow >= 2 && dow <= 4;
  for (const [dom, desc, amt] of monthly) if (d.getDate() === dom) charge(d, desc, amt);
  for (const [date, desc, amt] of oneOff) if (same(date, d)) charge(d, desc, amt);

  const trip = tripOn(d);
  if (trip) {
    if (trip.kind === 'lisbon') for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) from(d, pick(LISBON));
    if (trip.kind === 'wedding') if (chance(.6)) charge(d, pick(['SQ *HUDSON VALLEY COFFEE', 'TST* FISH & GAME HUDSON NY']), between(8, 140));
    continue;
  }

  // Subway: OMNY pay-per-ride
  const rides = office ? 2 : weekend ? (chance(.7) ? 1 + Math.floor(rnd() * 3) : 0) : (chance(.45) ? 2 : 0);
  for (let i = 0; i < rides; i++) charge(d, 'MTA*NYCT PAYGO NEW YORK NY', 2.9);

  if (chance(office ? .85 : weekend ? .6 : .45)) from(d, pick(COFFEE));
  if (office ? chance(.8) : (!weekend && chance(.25))) from(d, pick(LUNCH));
  if (chance(.22)) from(d, ['SQ *BEDFORD DELI & GROCERY BROOKLYN NY', 4, 14]);
  if (chance(dow === 0 ? .4 : office ? .14 : .24)) from(d, pick(DELIVERY));
  if (dow === 0 && chance(.85)) from(d, ['TRADER JOE\'S #558 BROOKLYN NY', 55, 128]);
  if (chance(.06)) from(d, ['WHOLE FOODS MARKET 10260 BROOKLYN NY', 22, 85]);
  if (chance(dow === 5 || dow === 6 ? .5 : dow === 4 ? .28 : .08)) from(d, pick(DINNER));
  if (chance(dow >= 4 && dow <= 6 ? .33 : .04)) from(d, pick(BARS));
  if (chance(dow === 5 || dow === 6 ? .28 : .05)) charge(d, pick(['UBER *TRIP HELP.UBER.COM', 'UBER *TRIP HELP.UBER.COM', 'LYFT *RIDE']), between(16, 44));
  if (chance(.12)) from(d, ['AMAZON MKTPL*2K4H71 Amzn.com/bill WA', 11, 115]);
  if (chance(.035)) from(d, pick(SHOPS));
  if (chance(.05)) from(d, ['CVS/PHARMACY #02931 NEW YORK NY', 6, 38]);
  if (chance(.06)) from(d, ['ASTOR WINES & SPIRITS NEW YORK NY', 24, 72]);
  if (chance(.03)) from(d, pick(FUN));
  if (dow === 4 && Math.floor((d - day(0, 1)) / 864e5 / 7) % 2 === 0) charge(d, 'HEADWAY THERAPY COPAY', 30);
  if (dow === 6 && ++haircutGap >= 4) { haircutGap = 0; charge(d, 'SQ *FELLOW BARBER NEW YORK NY', 68); }
  if (dow === 1 && ++laundryGap >= 2) { laundryGap = 0; from(d, ['SQ *SUDS WASH & FOLD BROOKLYN NY', 32, 46]); }
}

/* ---------- Checking ---------- */
// Pay statement balance on the 25th for the previous month's charges.
for (let m = 1; m <= 11; m++) {
  const due = day(m, 25);
  if (due > END) break;
  const owed = card.filter(t => t.amt > 0 && t.date.getMonth() === m - 1).reduce((a, t) => a + t.amt, 0);
  card.push({ date: due, desc: 'AUTOPAY PAYMENT - THANK YOU', amt: -Math.round(owed * 100) / 100 });
  move(due, 'AMERICAN EXPRESS ACH PMT', -Math.round(owed * 100) / 100);
}
for (let d = day(0, 1); d <= END; d.setDate(d.getDate() + 1)) {
  const dom = d.getDate();
  const payday = d.getDay() === 5 && Math.round((d - day(0, 9)) / 864e5) % 14 === 0;
  if (payday) move(d, 'ACME CLOUD INC PAYROLL PPD ID: 9811', 4380.42);
  if (same(d, day(2, 13))) move(d, 'ACME CLOUD INC PAYROLL BONUS PPD ID: 9811', 9240.18);
  if (dom === 1) move(d, 'CLICKPAY RENT PAYMENT 88 N 9TH ST', -4400);
  if (dom === 3) move(d, 'LEMONADE INSURANCE', -14.25);
  if (dom === 8) move(d, 'SPECTRUM', -79.99);
  if (dom === 16) move(d, 'VANGUARD BUY INVESTMENT', -583.33);
  if (dom === 18) move(d, 'VERIZON WIRELESS PAYMENTS', -85);
  if (dom === 20) { const m = d.getMonth(); move(d, 'CON ED OF NY INTELL CK', -(m >= 5 && m <= 8 ? between(140, 190) : between(68, 110))); }
  if (dom === 28) move(d, 'ONLINE TRANSFER TO SAV ...4417', -1000);
  if (!tripOn(d)) {
    if (chance(.07)) move(d, `Zelle payment to ${pick(['Priya S', 'Marcus T', 'Dana K', 'Leo R'])}`, -between(18, 140));
    if (chance(.03)) move(d, `Zelle payment from ${pick(['Priya S', 'Marcus T', 'Dana K'])}`, between(20, 90));
    if (chance(.05)) move(d, 'VENMO PAYMENT', -between(12, 75));
    if (chance(.012)) move(d, 'ATM WITHDRAWAL 000123 BEDFORD AVE', -pick([40, 60, 80, 100]));
  }
}
move(day(6, 5), 'Zelle payment to Marcus T', -540); // share of a July 4th house

/* ---------- Write ---------- */
const mdy = d => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
const q = s => `"${s.replace(/"/g, '""')}"`;
const byDate = (a, b) => a.date - b.date;

bank.sort(byDate);
let balance = 18250;
const checking = ['Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #'];
for (const t of bank) {
  balance += t.amt;
  const type = /Zelle|VENMO/.test(t.desc) ? 'QUICKPAY' : /PAYROLL/.test(t.desc) ? 'ACH_CREDIT' : /ATM/.test(t.desc) ? 'ATM' : t.amt < 0 ? 'ACH_DEBIT' : 'ACH_CREDIT';
  checking.push([t.amt < 0 ? 'DEBIT' : 'CREDIT', mdy(t.date), q(t.desc), t.amt.toFixed(2), type, balance.toFixed(2), ''].join(','));
}
checking.reverse(); // Chase exports newest first
checking.unshift(checking.pop());

card.sort(byDate);
const amex = ['Date,Description,Card Member,Account #,Amount'];
for (const t of card.slice().reverse()) amex.push([mdy(t.date), q(t.desc), 'SAMPLE CARDHOLDER', '-41007', t.amt.toFixed(2)].join(','));

fs.writeFileSync(path.join(__dirname, 'nyc-tech-checking-2026.csv'), checking.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, 'nyc-tech-amex-2026.csv'), amex.join('\n') + '\n');

const spent = card.filter(t => t.amt > 0).reduce((a, t) => a + t.amt, 0);
const income = bank.filter(t => /PAYROLL/.test(t.desc)).reduce((a, t) => a + t.amt, 0);
console.log(`checking: ${bank.length} rows, ending balance $${balance.toFixed(0)}, take-home $${income.toFixed(0)}`);
console.log(`amex:     ${card.length} rows, charges $${spent.toFixed(0)}`);
