'use strict';
/* =============================================================
   SPENT — client-side bank CSV → year-in-spending story
   ============================================================= */

const $ = s => document.querySelector(s);
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOWS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const money = (v, cents) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 }).format(v);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => `${MONTHS_LONG[d.getMonth()]} ${d.getDate()}`;

/* ---------- CSV ---------- */
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const count = ch => firstLine.split(ch).length - 1;
  const delim = count(';') > count(',') ? ';' : count('\t') > count(',') ? '\t' : ',';
  const rows = [];
  let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); rows.push(row); row = []; f = '';
    } else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows.map(r => r.map(c => c.trim())).filter(r => r.some(c => c !== ''));
}

function num(s) {
  if (s == null) return NaN;
  s = String(s).trim();
  if (!s || !/\d/.test(s)) return NaN;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (/-\s*$/.test(s)) { neg = true; s = s.replace(/-\s*$/, ''); }
  if (/^\s*-/.test(s) || /^[^\d]*-/.test(s)) neg = true;
  s = s.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(s) && !/\.\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const v = parseFloat(s);
  if (isNaN(v)) return NaN;
  return neg ? -v : v;
}

/* ---------- Dates ---------- */
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const yr = s => { s = +s; return s < 100 ? 2000 + s : s; };
function dateParts(s) {
  s = (s || '').trim();
  let m;
  if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/))) return { y: +m[1], mo: +m[2], d: +m[3], fixed: true };
  if ((m = s.match(/^(\d{4})(\d{2})(\d{2})$/))) return { y: +m[1], mo: +m[2], d: +m[3], fixed: true };
  if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{2,4})\b/))) return { y: yr(m[3]), a: +m[1], b: +m[2], fixed: false };
  if ((m = s.match(/^(\d{1,2})[ \-]([A-Za-z]{3})[A-Za-z]*\.?[ \-,]+(\d{2,4})\b/)) && MON[m[2].toLowerCase()]) return { y: yr(m[3]), mo: MON[m[2].toLowerCase()], d: +m[1], fixed: true };
  if ((m = s.match(/^([A-Za-z]{3})[A-Za-z]*\.?[ \-](\d{1,2}),?[ \-](\d{2,4})\b/)) && MON[m[1].toLowerCase()]) return { y: yr(m[3]), mo: MON[m[1].toLowerCase()], d: +m[2], fixed: true };
  return null;
}
function makeDateParser(samples) {
  // Ambiguous a/b/yyyy: day-first if any first part exceeds 12, otherwise month-first (Canadian/US banks).
  const dmy = samples.some(s => { const p = dateParts(s); return p && !p.fixed && p.a > 12; });
  return s => {
    const p = dateParts(s);
    if (!p) return null;
    const mo = p.fixed ? p.mo : dmy ? p.b : p.a;
    const d = p.fixed ? p.d : dmy ? p.a : p.b;
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || p.y < 1990 || p.y > 2100) return null;
    return new Date(p.y, mo - 1, d);
  };
}

/* ---------- Column detection ---------- */
function detect(rows) {
  const isDate = s => !!dateParts(s);
  const isNum = s => !isNaN(num(s)) && !isDate(s) && /^[\s$€£\-+(]*[\d.,]+\s*[)\-]?\s*(CR|DR)?$/i.test(s.replace(/[A-Z]{3}\s*$/, ''));
  let hIdx = -1;
  for (let i = 0; i < Math.min(20, rows.length); i++) {
    const r = rows[i];
    if (r.some(c => /date/i.test(c)) && !r.some(isDate)) { hIdx = i; break; }
  }
  const data = rows.slice(hIdx + 1).filter(r => r.some(isDate));
  const ncol = Math.max(0, ...data.slice(0, 100).map(r => r.length));
  const s = { date: -1, desc: [], amount: -1, debit: -1, credit: -1 };

  if (hIdx >= 0) {
    const h = rows[hIdx].map(c => c.toLowerCase());
    const find = (re, ex) => h.findIndex(c => re.test(c) && !(ex && ex.test(c)));
    s.date = find(/trans.*date|^date$/);
    if (s.date < 0) s.date = find(/date/, /post/);
    if (s.date < 0) s.date = find(/date/);
    s.desc = h.map((c, i) => /desc|merchant|payee|name|memo|detail|narrat|particular|transaction$|^transaction |reference/.test(c) && !/date|account|amount|type|number/.test(c) ? i : -1).filter(i => i >= 0);
    s.debit = find(/debit|withdraw|money out|paid out|outflow/, /credit/);
    s.credit = find(/credit|deposit|money in|paid in|inflow/, /card|debit/);
    s.amount = find(/amount|^cad|value/, /usd|balance/);
    if (s.debit >= 0 && s.credit < 0) { s.amount = s.amount >= 0 && s.amount !== s.debit ? s.amount : -1; if (s.amount >= 0) s.debit = -1; }
    if (s.debit >= 0) s.amount = -1;
  }

  const stats = [...Array(ncol)].map((_, i) => {
    const vals = data.slice(0, 300).map(r => r[i] ?? '');
    const ne = vals.filter(v => v !== '');
    const n = ne.length || 1;
    return { i, date: ne.filter(isDate).length / n, num: ne.filter(isNum).length / n, fill: ne.length / (vals.length || 1), len: ne.reduce((a, v) => a + v.length, 0) / n };
  });
  if (s.date < 0) { const c = stats.filter(c => c.date > .8).sort((a, b) => b.date - a.date)[0]; if (c) s.date = c.i; }
  if (!s.desc.length) {
    const c = stats.filter(c => c.i !== s.date && c.num < .5 && c.date < .5 && c.fill > .5).sort((a, b) => b.len - a.len)[0];
    if (c) s.desc = [c.i];
  }
  if (s.amount < 0 && s.debit < 0) {
    const nums = stats.filter(c => c.i !== s.date && !s.desc.includes(c.i) && c.num > .8);
    if (nums.length >= 2 && nums[0].fill < .98 && nums[1].fill < .98 && nums[0].fill + nums[1].fill > .9) { s.debit = nums[0].i; s.credit = nums[1].i; }
    else if (nums.length) s.amount = nums[0].i;
  }
  return { s, data, header: hIdx >= 0 };
}

function ingest(name, text) {
  const rows = parseCSV(text);
  const { s, data } = detect(rows);
  if (s.date < 0) throw new Error('No date column found.');
  if (!s.desc.length) throw new Error('No description column found.');
  if (s.amount < 0 && s.debit < 0) throw new Error('No amount column found.');
  const pd = makeDateParser(data.slice(0, 400).map(r => r[s.date] || ''));
  const txns = [];
  for (const r of data) {
    const date = pd(r[s.date] || '');
    if (!date) continue;
    const desc = s.desc.map(i => r[i] || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    let raw;
    if (s.debit >= 0) {
      const de = num(r[s.debit]), cr = s.credit >= 0 ? num(r[s.credit]) : NaN;
      raw = !isNaN(de) && de !== 0 ? Math.abs(de) : !isNaN(cr) && cr !== 0 ? -Math.abs(cr) : NaN;
    } else raw = num(r[s.amount]);
    if (isNaN(raw) || raw === 0) continue;
    txns.push({ date, desc, raw });
  }
  if (!txns.length) throw new Error('No transactions could be read.');
  // Signed single-column exports: whichever sign is more common is spending.
  let flip = false;
  if (s.debit < 0) {
    const neg = txns.filter(t => t.raw < 0).length;
    flip = neg > txns.length - neg;
  }
  return { name, txns, flip, mode: s.debit >= 0 ? 'debit / credit columns' : 'single amount column' };
}

/* ---------- Categories & merchants ---------- */
const RULES = [
  ['Transfers', /PAYMENT.{0,12}THANK|PAYMENT RECEIVED|PAIEMENT|AUTOPAY|AUTO PAY|TFR-(TO|FR)|TRANSFER (TO|FROM)|INTERNET TRANSFER|ONLINE TRANSFER|CREDIT CARD PAYMENT|(VISA|MASTERCARD|\bMC\b|AMEX|CARD) PA?YME?NT|\bPYMT\b|MB-CREDIT CARD|ONLINE BANKING PAYMENT.*(VISA|MASTERCARD|AMEX)|SAVINGS TRANSFER|\bTFR\b(?!.*E-?TFR)/],
  ['Savings', /WEALTHSIMPLE|QUESTRADE|\bTFSA\b|\bRRSP\b|\bFHSA\b|\bRESP\b|INVESTMENT|BROKERAGE|ROBINHOOD|VANGUARD|MUTUAL FUND/],
  ['Income', /PAYROLL|DIRECT DEP|SALARY|\bPAY\b.*DEPOSIT|CRA\b|GST CREDIT|CANADA CHILD|EI CANADA|TAX REFUND/],
  ['Delivery', /UBER ?EATS|DOORDASH|SKIP ?THE ?DISHES|SKIPTHEDISHES|GRUBHUB|INSTACART|FOODORA|DELIVEROO|JUST ?EAT|FANTUAN/],
  ['Coffee', /STARBUCKS|TIM HORTON|BALZAC|SECOND CUP|PILOT COFFEE|DINEEN|COFFEE|\bCAFE|CAFÉ|ESPRESSO|DUNKIN|BLUE BOTTLE|\bPRET\b|BREKA|DAVIDSTEA|BUBBLE TEA|CHATIME|COCO FRESH/],
  ['Groceries', /LOBLAW|NO ?FRILLS|SOBEYS|\bMETRO\b|FRESHCO|FOOD BASICS|FARM BOY|LONGO|WHOLE ?FOODS|\bT ?& ?T\b|SUPERSTORE|COSTCO|YOUR INDEPENDENT|ZEHRS|FORTINOS|SAFEWAY|TRADER JOE|KROGER|GROCER|SUPERMARKET|ALDI|TESCO|SAINSBURY|GALLERIA|NATIONS FRESH|ADONIS|PUSATERI|SUMMERHILL MARKET|BULK BARN/],
  ['Transport', /PRESTO|\bTTC\b|GO ?TRANSIT|UP EXPRESS|\bUBER\b|\bLYFT\b|BIKE ?SHARE|GREEN ?P\b|IMPARK|PARKING|\bTRANSIT\b|METROLINX|407 ETR|TAXI|COMMUNAUTO|ZIPCAR|EVO CAR|\bOPUS\b|COMPASS/],
  ['Fuel', /PETRO|\bESSO\b|\bSHELL\b|PIONEER|ULTRAMAR|HUSKY|CHEVRON|CIRCLE K|\bGAS BAR\b|\bFUEL\b|MOBIL\b/],
  ['Subscriptions', /SPOTIFY|NETFLIX|DISNEY|CRAVE|PRIME VIDEO|AMAZON PRIME|AMZN PRIME|APPLE\.COM|APPLE MUSIC|ICLOUD|YOUTUBE|GOOGLE ?\*|GOOGLE STORAGE|GOOGLE ONE|PATREON|SUBSTACK|ADOBE|DROPBOX|CHATGPT|OPENAI|ANTHROPIC|CLAUDE\.AI|NOTION|AUDIBLE|\bHBO|PARAMOUNT|\bGYM\b|GOODLIFE|FIT4LESS|EQUINOX|PELOTON|CLASSPASS|DUOLINGO|NYTIMES|GLOBE ?AND ?MAIL|TORONTO STAR|MICROSOFT|XBOX GAME PASS|PLAYSTATION PLUS|NINTENDO ONLINE|TWITCH|\bMUBI\b|TIDAL|SIRIUSXM/],
  ['Bills', /ROGERS|\bBELL\b|TELUS|\bFIDO\b|KOODO|VIRGIN PLUS|VIRGIN MOBILE|FREEDOM MOBILE|PUBLIC MOBILE|CHATR|HYDRO|ENBRIDGE|INSURANCE|\bINSUR|INTACT|BELAIR|STATE FARM|DESJARDINS INS|SONNET|TEKSAVVY|START\.CA|UTILIT|WATER BILL|PROPERTY TAX|CITY OF|ALECTRA|ENERCARE|RELIANCE/],
  ['Housing', /\bRENT\b|MORTGAGE|PROPERTY M(GMT|ANAGEMENT)|\bCONDO\b|STRATA|LANDLORD|APARTMENTS/],
  ['Travel', /AIR CANADA|WESTJET|PORTER AIR|\bFLAIR\b|AIRBNB|EXPEDIA|BOOKING\.COM|HOTEL|MARRIOTT|HILTON|HYATT|VIA RAIL|AIRLINE|AIRWAYS|AIRPORT|HOSTEL|DELTA AIR|UNITED AIR|AMERICAN AIR|SUNWING|AIR TRANSAT|VRBO|BILLY BISHOP|PEARSON/],
  ['Entertainment', /CINEPLEX|TICKETMASTER|LIVE NATION|STUBHUB|EVENTBRITE|THEATRE|THEATER|CINEMA|\bSTEAM\b|STEAMGAMES|PLAYSTATION|NINTENDO|MUSEUM|\bROM\b|\bAGO\b|BOWLING|CONCERT|ARENA|ROGERS CENTRE|\bTIFF\b|MASSEY HALL|DANFORTH MUSIC|HISTORY TO|MEOW WOLF|GOLF|KARAOKE|ESCAPE ROOM|RIPLEY/],
  ['Health', /SHOPPERS|REXALL|PHARM|DRUG MART|DENTAL|DENTIST|CLINIC|PHYSIO|MASSAGE|OPTOM|HOSPITAL|MEDICAL|LONDON DRUGS|WELL\.CA|CHIRO|THERAP|PSYCH|OPTICAL|LENSCRAFTERS/],
  ['Bars', /\bBAR\b|\bPUB\b|TAVERN|BREWERY|BREWING|\bLCBO\b|BEER STORE|WINE RACK|\bSAQ\b|LOUNGE|SPIRITS|\bBEVERAGE|CIDERY|DISTILL/],
  ['Dining', /RESTAURANT|RESTO|GRILL|KITCHEN|PIZZA|SUSHI|BURGER|MCDONALD|\bA ?& ?W\b|WENDY|SUBWAY|CHIPOTLE|\bPHO\b|RAMEN|TACO|THAI|NOODLE|DINER|BISTRO|EATERY|POPEYES|\bKFC\b|HARVEY|OSMOW|FRESHII|BURRITO|SHAWARMA|POUTIN|\bBBQ\b|DOMINO|PANERA|NANDO|ST-HUBERT|EARLS|\bJOEY\b|CACTUS CLUB|KELSEY|MILESTONES|^TST[-* ]|BAKERY|BAGEL|DUMPLING|POKE|CHICKEN|DONUT|DOUGHNUT|GELATO|ICE CREAM|TIM HORTON|FAST FOOD|BENTO|DIM SUM|PATTY|JERK|ROTI|FOOD/],
  ['Shopping', /AMAZON|AMZN|WALMART|WAL-MART|TARGET|CANADIAN TIRE|BEST BUY|\bIKEA\b|WINNERS|HOMESENSE|MARSHALLS|\bH ?& ?M\b|\bZARA\b|UNIQLO|SIMONS|HUDSON'?S BAY|THE BAY|SPORT ?CHEK|\bNIKE\b|ADIDAS|LULULEMON|APPLE STORE|INDIGO|CHAPTERS|DOLLARAMA|SEPHORA|ARITZIA|\bEBAY\b|\bETSY\b|SHEIN|\bTEMU\b|ALIEXPRESS|\bSHOP\b|SHOPIFY|HOME DEPOT|\bLOWE|STAPLES|\bMEC\b|\bROOTS\b|\bGAP\b|OLD NAVY|ARDENE|SSENSE|\bALDO\b|STORE|BOUTIQUE|APPAREL|CLOTHING|HARDWARE|MUJI|STRUCTUBE|EB GAMES|LEGO/],
  ['Cash', /\bATM\b|\bABM\b|CASH WITHDRAWAL|CASH ADV/],
  ['E-Transfers', /E-?TRANSFER|E-?TFR|\bINTERAC\b|ZELLE|VENMO|CASH ?APP|PAYPAL/],
  ['Fees', /\bFEE\b|\bFEES\b|INTEREST CHARGE|PURCHASE INTEREST|SERVICE CHARGE|OVERDRAFT|\bNSF\b|MONTHLY PLAN|ANNUAL FEE/],
];
const EXCLUDE = new Set(['Transfers', 'Savings', 'Income']);
const categorise = desc => { const u = desc.toUpperCase(); for (const [c, re] of RULES) if (re.test(u)) return c; return 'Other'; };

const ALIASES = [
  [/UBER ?EATS/, 'Uber Eats'], [/\bUBER\b/, 'Uber'], [/AMAZON PRIME|AMZN PRIME/, 'Amazon Prime'], [/AMZN|AMAZON/, 'Amazon'],
  [/TIM HORTON/, 'Tim Hortons'], [/STARBUCKS/, 'Starbucks'], [/APPLE\.COM|ITUNES/, 'Apple'], [/DOORDASH/, 'DoorDash'],
  [/SKIP ?THE ?DISHES/, 'SkipTheDishes'], [/MCDONALD/, "McDonald's"], [/NETFLIX/, 'Netflix'], [/SPOTIFY/, 'Spotify'],
  [/PRESTO/, 'PRESTO'], [/\bLCBO\b/, 'LCBO'], [/NO ?FRILLS/, 'No Frills'], [/SHOPPERS/, 'Shoppers Drug Mart'],
  [/COSTCO/, 'Costco'], [/WALMART|WAL-MART/, 'Walmart'], [/LOBLAW/, 'Loblaws'], [/CANADIAN TIRE/, 'Canadian Tire'],
  [/DOLLARAMA/, 'Dollarama'], [/GOOGLE/, 'Google'], [/\bLYFT\b/, 'Lyft'], [/INSTACART/, 'Instacart'], [/CINEPLEX/, 'Cineplex'],
  [/WINNERS/, 'Winners'], [/FARM BOY/, 'Farm Boy'], [/BEST BUY/, 'Best Buy'], [/\bTTC\b/, 'TTC'], [/AIRBNB/, 'Airbnb'],
  [/BALZAC/, "Balzac's"], [/PILOT COFFEE/, 'Pilot Coffee'], [/SOBEYS/, 'Sobeys'], [/\bMETRO\b/, 'Metro'], [/FRESHCO/, 'FreshCo'],
  [/LULULEMON/, 'Lululemon'], [/SEPHORA/, 'Sephora'], [/\bIKEA\b/, 'IKEA'], [/TICKETMASTER/, 'Ticketmaster'],
  [/ROGERS/, 'Rogers'], [/\bBELL\b/, 'Bell'], [/TELUS/, 'Telus'], [/TORONTO HYDRO/, 'Toronto Hydro'], [/ENBRIDGE/, 'Enbridge'],
  [/AIR CANADA/, 'Air Canada'], [/WESTJET/, 'WestJet'], [/PORTER AIR/, 'Porter'], [/GOODLIFE/, 'GoodLife Fitness'],
  [/CHIPOTLE/, 'Chipotle'], [/OSMOW/, "Osmow's"], [/A ?& ?W\b/, 'A&W'], [/POPEYES/, 'Popeyes'], [/DISNEY/, 'Disney+'],
  [/CRAVE/, 'Crave'], [/YOUTUBE/, 'YouTube'], [/OPENAI|CHATGPT/, 'ChatGPT'], [/ANTHROPIC|CLAUDE\.AI/, 'Claude'],
];
const CITIES = /\s+(TORONTO|TORONT|TORONTO ON|MISSISSAUGA|NORTH YORK|SCARBOROUGH|ETOBICOKE|YORK|EAST YORK|VAUGHAN|MARKHAM|BRAMPTON|RICHMOND HILL|OAKVILLE|HAMILTON|OTTAWA|MONTREAL|VANCOUVER|CALGARY|EDMONTON|WINNIPEG|HALIFAX|LONDON|WATERLOO|KITCHENER|TOR)$/;
const titleCase = s => s.toLowerCase().replace(/\b([a-z])([a-z']*)/g, (_, a, b) => a.toUpperCase() + b).replace(/\b(Ttc|Lcbo|Atm|Abm|Usa|Bbq|Kfc|Mec|Hmv)\b/g, w => w.toUpperCase());
function cleanMerchant(desc) {
  let s = desc.toUpperCase();
  for (const [re, name] of ALIASES) if (re.test(s)) return name;
  s = s.replace(/^((POS|OPOS|FPOS|APOS|IDP|VISA DEBIT|DEBIT CARD|INTERAC|CONTACTLESS|POINT OF SALE|RETAIL|C-IDP|MB|PURCHASE|PURCH)\s*(PURCHASE|PURCH)?\s*[-:]?\s*)+/, '');
  s = s.replace(/^(SQ ?\*|TST[-* ]+|SP ?\*|PAYPAL ?\*|PP ?\*|IN ?\*|CKO ?\*|DD ?\*|LS |FS ?\*|PY ?\*|ZTL\*|WWW\.)/, '');
  s = s.split(/\s{2,}/)[0];
  s = s.replace(/\s*[#*]\s*[\w-]*\d.*$/, '');
  s = s.replace(/\s+\d[\d\-]{2,}.*$/, '');
  s = s.replace(/\s+(ON|QC|BC|AB|MB|SK|NS|NB|NL|PE|CA|CAN|US|USA)$/, '');
  s = s.replace(CITIES, '');
  s = s.replace(/\.(COM|CA|NET)\b.*$/, '');
  s = s.replace(/[^\w&' .-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 2) s = desc.trim().slice(0, 28) || 'Unknown';
  return titleCase(s);
}

/* ---------- Analysis ---------- */
function analyse(all, year) {
  const yearTx = all.filter(t => t.date.getFullYear() === year);
  const spend = yearTx.filter(t => t.amt > 0 && !EXCLUDE.has(t.cat));
  if (!spend.length) return null;
  spend.sort((a, b) => a.date - b.date);
  const total = spend.reduce((a, t) => a + t.amt, 0);
  const first = spend[0].date, last = spend[spend.length - 1].date;
  const days = Math.max(1, Math.round((last - first) / 864e5) + 1);

  const group = key => {
    const m = new Map();
    for (const t of spend) {
      const k = key(t);
      const g = m.get(k) || { name: k, total: 0, count: 0, tx: [] };
      g.total += t.amt; g.count++; g.tx.push(t);
      m.set(k, g);
    }
    return [...m.values()];
  };
  const cats = group(t => t.cat).sort((a, b) => b.total - a.total);
  const merchants = group(t => t.merchant).sort((a, b) => b.total - a.total);
  const frequent = merchants.slice().sort((a, b) => b.count - a.count || b.total - a.total);

  const months = Array(12).fill(0);
  const dows = Array(7).fill(0);
  const dayTotals = new Map();
  for (const t of spend) {
    months[t.date.getMonth()] += t.amt;
    dows[t.date.getDay()] += t.amt;
    const k = t.date.toDateString();
    const d = dayTotals.get(k) || { date: t.date, total: 0, count: 0 };
    d.total += t.amt; d.count++;
    dayTotals.set(k, d);
  }
  const activeMonths = months.map((v, i) => ({ i, v })).filter(m => m.v > 0);
  const topMonth = activeMonths.reduce((a, b) => (b.v > a.v ? b : a));
  const lowMonth = activeMonths.reduce((a, b) => (b.v < a.v ? b : a));
  const topDow = dows.indexOf(Math.max(...dows));
  const bigDay = [...dayTotals.values()].sort((a, b) => b.total - a.total)[0];
  const biggest = spend.reduce((a, b) => (b.amt > a.amt ? b : a));
  const small = spend.filter(t => t.amt < 15);
  const smallTotal = small.reduce((a, t) => a + t.amt, 0);
  const weekend = spend.filter(t => t.date.getDay() === 0 || t.date.getDay() === 6).reduce((a, t) => a + t.amt, 0);

  // Recurring charges: same merchant, same-ish amount, in 3+ separate months.
  const NOT_SUBS = new Set(['Groceries', 'Dining', 'Coffee', 'Delivery', 'Transport', 'Fuel', 'Bars', 'Shopping', 'Cash', 'E-Transfers', 'Health', 'Travel']);
  const subs = [];
  for (const m of merchants) {
    const cat = m.tx[0].cat;
    if (NOT_SUBS.has(cat) && cat !== 'Subscriptions') continue;
    const monthsSeen = new Set(m.tx.map(t => t.date.getMonth()));
    if (monthsSeen.size < 3) continue;
    const amts = m.tx.map(t => t.amt).sort((a, b) => a - b);
    const med = amts[Math.floor(amts.length / 2)];
    const close = amts.filter(a => Math.abs(a - med) <= Math.max(1, med * .15)).length;
    if (close / amts.length < .7 || med > 400) continue;
    if (cat !== 'Subscriptions' && monthsSeen.size < 6) continue;
    subs.push({ name: m.name, monthly: med, yearly: med * 12, cat });
  }
  subs.sort((a, b) => b.yearly - a.yearly);

  const saved = yearTx.filter(t => t.cat === 'Savings' && t.amt > 0).reduce((a, t) => a + t.amt, 0);

  return { year, spend, total, days, first, last, cats, merchants, frequent, months, dows, topMonth, lowMonth, topDow, bigDay, biggest, small, smallTotal, weekend, subs, saved };
}

const PERSONAS = {
  Delivery: ['The Couch Commander', 'Your kitchen was mostly decorative. The app knew your order before you did.'],
  Dining: ['The Regular', 'You treated the city like your dining room, and the city kept a seat for you.'],
  Coffee: ['Caffeine-Powered', 'Your year ran on espresso and the small ritual of the walk to get it.'],
  Groceries: ['The Home Cook', 'Carts over cartons. You fed yourself, mostly, and it shows on the receipts.'],
  Shopping: ['The Cart Closer', 'Add to cart, checkout, repeat. The courier knows your buzzer code.'],
  Transport: ['Always Moving', 'Fares, rides and tap-ins. You spent the year getting somewhere.'],
  Fuel: ['Open Road', 'Tank after tank. The car did a lot of the living this year.'],
  Travel: ['The Escape Artist', 'Flights, stays and departures. The year happened somewhere else.'],
  Entertainment: ['Front Row', 'Tickets, screens and stages. You paid to be in the room.'],
  Bars: ['Last Call', 'Rounds, bottles and one more. The night was a line item.'],
  Subscriptions: ['Auto-Renew', 'Small monthly charges, quietly stacking. You are everybody\'s favourite customer.'],
  Health: ['Self-Maintenance', 'Prescriptions, appointments and upkeep. An investment in the hardware.'],
  'E-Transfers': ['The Banker', 'Money moving between people. Splitting bills, paying friends back, keeping it even.'],
  Cash: ['Off The Books', 'Cash out, no trail. Even this report can\'t follow you.'],
  Other: ['The Wildcard', 'Your spending resists categories. Which is, in its own way, a category.'],
};
function persona(a) {
  const essential = new Set(['Housing', 'Bills', 'Fees']);
  const c = a.cats.find(c => !essential.has(c.name)) || a.cats[0];
  return PERSONAS[c.name] ? [...PERSONAS[c.name], c.name] : [...PERSONAS.Other, c.name];
}

/* ---------- State & upload UI ---------- */
const state = { files: [] };

function allTxns() {
  const out = [];
  for (const f of state.files) {
    if (!f.txns) continue;
    for (const t of f.txns) {
      const amt = f.flip ? -t.raw : t.raw;
      if (!t.cat) { t.cat = categorise(t.desc); t.merchant = cleanMerchant(t.desc); }
      out.push({ ...t, amt });
    }
  }
  return out;
}

function renderFiles() {
  const box = $('#files');
  box.hidden = !state.files.length;
  box.innerHTML = state.files.map((f, i) => `
    <div class="file">
      <span class="name">${esc(f.name)}</span>
      ${f.error ? `<button data-rm="${i}">remove</button><span class="err">${esc(f.error)}</span>` : `
      <label><input type="checkbox" data-flip="${i}" ${f.flip ? 'checked' : ''}> flip</label>
      <span class="meta">${f.txns.length} transactions · ${esc(f.mode)} · ${fmtDate(f.minD)} ${f.minD.getFullYear()} to ${fmtDate(f.maxD)} ${f.maxD.getFullYear()} · <button data-rm="${i}">remove</button></span>`}
    </div>`).join('');
  const all = allTxns();
  const ok = all.length > 0;
  $('#ready').hidden = !ok;
  if (!ok) return;
  const counts = {};
  for (const t of all) if (t.amt > 0) counts[t.date.getFullYear()] = (counts[t.date.getFullYear()] || 0) + 1;
  const years = Object.keys(counts).map(Number).sort((a, b) => b - a);
  const sel = $('#year');
  const prev = +sel.value;
  const best = years.includes(prev) ? prev : years.slice().sort((a, b) => counts[b] - counts[a])[0];
  sel.innerHTML = years.map(y => `<option value="${y}" ${y === best ? 'selected' : ''}>${y} (${counts[y]} purchases)</option>`).join('');
  updatePreview();
}

function updatePreview() {
  const a = analyse(allTxns(), +$('#year').value);
  $('#go').disabled = !a;
  $('#preview').textContent = a
    ? `${a.spend.length} purchases, ${money(a.total)} spent, ${fmtDate(a.first)} to ${fmtDate(a.last)}. Card payments and transfers between your own accounts are left out.`
    : 'No spending found for this year. Try flipping the sign on a file.';
}

async function addFiles(list) {
  for (const file of list) {
    const text = await file.text();
    try {
      const f = ingest(file.name, text);
      f.minD = new Date(Math.min(...f.txns.map(t => t.date)));
      f.maxD = new Date(Math.max(...f.txns.map(t => t.date)));
      state.files.push(f);
    } catch (e) {
      state.files.push({ name: file.name, error: e.message });
    }
  }
  renderFiles();
}

$('#file').addEventListener('change', e => { addFiles([...e.target.files]); e.target.value = ''; });
const drop = $('#drop');
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => addFiles([...e.dataTransfer.files]));
$('#files').addEventListener('click', e => {
  const rm = e.target.closest('[data-rm]');
  if (rm) { state.files.splice(+rm.dataset.rm, 1); renderFiles(); }
});
$('#files').addEventListener('change', e => {
  const fl = e.target.closest('[data-flip]');
  if (fl) { state.files[+fl.dataset.flip].flip = fl.checked; renderFiles(); }
});
$('#year').addEventListener('change', updatePreview);
$('#go').addEventListener('click', () => {
  const a = analyse(allTxns(), +$('#year').value);
  if (a) openStory(a);
});

/* ---------- Sample data ---------- */
function sampleCSV(year) {
  let seed = 20261;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.floor(rnd() * a.length)];
  // [description, chance per day, min, max]
  const daily = [
    ['STARBUCKS #4412 TORONTO ON', .30, 4.5, 8.9], ['TIM HORTONS #2291 TORONTO ON', .18, 2.2, 6.8], ['PILOT COFFEE ROASTERS TORONTO', .08, 5, 9],
    ['UBER EATS HELP.UBER.COM ON', .16, 18, 52], ['DOORDASH*THAI EXPRESS TORONTO', .05, 22, 48],
    ['PRESTO FARE/K7X2 TORONTO ON', .45, 3.3, 3.3], ['UBER CANADA/UBERTRIP TORONTO', .07, 11, 34],
    ['TST-PAI NORTHERN THAI TORONTO ON', .03, 38, 96], ['TST-BAR RAVAL TORONTO ON', .025, 42, 130], ['SQ *SMOKE\'S POUTINERIE TORONTO', .03, 12, 19],
    ['LCBO/RAO #0217 TORONTO ON', .06, 16, 64], ['NO FRILLS #3421 TORONTO ON', .12, 24, 110], ['LOBLAWS #1012 TORONTO ON', .06, 30, 140],
    ['FARM BOY #18 TORONTO ON', .05, 18, 75], ['AMZN Mktp CA*2K8L19 WWW.AMAZON.CA ON', .10, 14, 160],
    ['SHOPPERS DRUG MART #0820 TORONTO', .06, 8, 55], ['DOLLARAMA #1123 TORONTO ON', .03, 4, 22], ['CINEPLEX #9122 TORONTO ON', .015, 16, 42],
    ['WINNERS #224 TORONTO ON', .02, 20, 120], ['OSMOW\'S SHAWARMA TORONTO ON', .03, 14, 22],
  ];
  const monthly = [
    [1, 'NETFLIX.COM 866-579-7172 ON', 20.99], [3, 'SPOTIFY P2B6A9 STOCKHOLM', 11.99], [5, 'APPLE.COM/BILL 866-712-7753 ON', 3.99],
    [9, 'ROGERS ******4421', 85.0], [12, 'TORONTO HYDRO-ELECTRIC', 62.4], [14, 'GOODLIFE FITNESS CLUBS', 59.99], [20, 'CRAVE TORONTO ON', 9.99],
    [28, 'ANTHROPIC CLAUDE.AI SAN FRANCISCO', 28.0],
  ];
  const rows = ['"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"'];
  const add = (d, desc, amt) => rows.push(`Visa,4500XXXXXXXX1234,${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()},,"${desc}",,${amt.toFixed(2)},`);
  const end = new Date(year, 10, 30);
  for (let d = new Date(year, 0, 1); d <= end; d.setDate(d.getDate() + 1)) {
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    const summer = d.getMonth() >= 5 && d.getMonth() <= 7;
    for (const [desc, p, lo, hi] of daily) {
      let pp = p * (weekend && /TST|LCBO|UBER EATS|CINEPLEX|BAR/.test(desc) ? 1.9 : 1) * (summer && /TST|BAR|LCBO/.test(desc) ? 1.4 : 1);
      if (/PRESTO/.test(desc) && weekend) pp *= .4;
      if (rnd() < pp) add(new Date(d), desc, -(lo + rnd() * (hi - lo)));
    }
    for (const [day, desc, amt] of monthly) if (d.getDate() === day) add(new Date(d), desc, -amt);
    if (d.getDate() === 15) add(new Date(d), 'PAYMENT - THANK YOU / PAIEMENT - MERCI', 2400 + rnd() * 600);
  }
  add(new Date(year, 6, 11), 'PORTER AIRLINES TORONTO ON', -612.4);
  add(new Date(year, 6, 11), 'AIRBNB * HM4K2ZQ SAN FRANCISCO', -884.15);
  add(new Date(year, 2, 22), 'BEST BUY #0931 TORONTO ON', -1349.99);
  add(new Date(year, 8, 6), 'TICKETMASTER CANADA TORONTO', -248.6);
  add(new Date(year, 11 - 1, 28), 'IKEA ETOBICOKE ON', -412.77);
  for (let i = 0; i < 6; i++) add(new Date(year, Math.floor(rnd() * 11), 1 + Math.floor(rnd() * 27)), pick(['TST-ALO RESTAURANT TORONTO', 'TST-BAR ISABEL TORONTO']), -(140 + rnd() * 160));
  return rows.join('\n');
}
$('#demo').addEventListener('click', () => {
  const y = new Date().getFullYear();
  state.files = state.files.filter(f => !f.sample);
  const f = ingest(`sample-visa-${y}.csv`, sampleCSV(y));
  f.sample = true;
  f.minD = new Date(Math.min(...f.txns.map(t => t.date)));
  f.maxD = new Date(Math.max(...f.txns.map(t => t.date)));
  state.files.push(f);
  renderFiles();
});

/* ---------- Story: palette & thermal auras ---------- */
const T = {
  ink: '#121212', paper: '#f4f1ea', lime: '#cdf564', salmon: '#f7958a', peri: '#a7a3f5', cyan: '#9ef0ee',
  ice: '#e9fbff', violet: '#7d78f2', red: '#ff4b3a', green: '#3f9b2b', moss: '#16240f', deep: '#4b2fd6',
};
let uid = 0;
const gid = p => `${p}${++uid}`;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const r1 = n => Math.round(n * 10) / 10;
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

// [offset, colour, opacity]
const HEAT = [[0, T.ice], [.15, T.cyan], [.3, T.violet], [.46, T.red], [.62, T.green], [.8, T.moss], [1, T.ink, 0]];
const HEAT_RING = [[0, T.ink, 0], [.52, T.ink, 0], [.6, T.violet], [.68, T.red], [.77, T.green], [.86, T.cyan], [.94, T.violet, .6], [1, T.ink, 0]];
const stops = list => list.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
const cssHeat = (x, y) => `radial-gradient(circle at ${x}% ${y}%, ${T.ice} 0%, ${T.cyan} 12%, ${T.violet} 26%, ${T.red} 42%, ${T.green} 60%, ${T.moss} 82%, #0d0d0d 100%)`;

/* Blurred, noise-warped heat-map shapes. kind: edges | corner | ring | map | pill */
function aura(seed, kind, fit = 'xMidYMid slice') {
  const id = gid('a'), r = rng(seed);
  const ell = (cx, cy, rx, ry, rot, g = 'h') => `<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" transform="rotate(${r1(rot)} ${r1(cx)} ${r1(cy)})" fill="url(#${id}${g})"/>`;
  let shapes = '', warp = 110, blur = 14;
  if (kind === 'edges') shapes = ell(250 + r() * 80, -10, 360, 240, -14 + r() * 28) + ell(120 + r() * 80, 820, 370, 250, -14 + r() * 28);
  if (kind === 'corner') shapes = ell(390, 20, 280, 210, 32) + ell(10, 790, 280, 220, 32);
  if (kind === 'ring') { shapes = ell(200, 400, 360, 560, 0, 'r'); warp = 50; }
  if (kind === 'map') { for (let i = 0; i < 6; i++) shapes += ell(30 + r() * 340, 560 + r() * 220, 50 + r() * 90, 35 + r() * 55, r() * 180); warp = 140; blur = 9; }
  if (kind === 'pill') {
    const rect = (w, c, o = 1) => `<rect x="52" y="120" width="296" height="580" rx="148" fill="none" stroke="${c}" stroke-width="${w}" opacity="${o}"/>`;
    shapes = rect(260, T.green, .85) + rect(120, T.red) + rect(40, T.violet) + `<rect x="66" y="134" width="268" height="552" rx="134" fill="${T.ink}"/>`;
    warp = 26; blur = 12;
  }
  return `<svg class="aura" viewBox="0 0 400 800" preserveAspectRatio="${fit}" aria-hidden="true"><defs>
    <radialGradient id="${id}h">${stops(HEAT)}</radialGradient>
    <radialGradient id="${id}r">${stops(HEAT_RING)}</radialGradient>
    <filter id="${id}f" x="-30%" y="-30%" width="160%" height="160%">
      <feTurbulence type="fractalNoise" baseFrequency=".007 .012" numOctaves="2" seed="${seed % 1000}"/>
      <feDisplacementMap in="SourceGraphic" scale="${warp}" xChannelSelector="R" yChannelSelector="G"/>
      <feGaussianBlur stdDeviation="${blur}"/>
    </filter></defs><g filter="url(#${id}f)">${shapes}</g></svg>`;
}

// Generated "cover art" for a merchant.
function tile(name, size) {
  const r = rng(hash(name));
  const letter = (name.match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase();
  return `<div class="tile" style="width:${size}px;height:${size}px;background:${cssHeat(r1(r() * 100), r1(r() * 100))}"><span style="font-size:${Math.round(size * .5)}px">${esc(letter)}</span></div>`;
}

/* ---------- Story: slides ---------- */
const pct = (v, t) => `${Math.round((v / t) * 100)}%`;
const count = (v, fmt) => `<span data-count="${v}" data-fmt="${fmt}">${fmt === 'money' ? money(0) : 0}</span>`;

function buildSlides(a) {
  const S = [];
  const add = (accent, html, cls = '') => S.push({ accent, html, cls });
  const art = (seed, kind) => `<div class="art">${aura(seed, kind)}</div>`;
  const top = a.merchants[0];
  const freq = a.frequent[0];
  const [pName, pDesc, pCat] = persona(a);
  const catShare = a.cats.find(c => c.name === pCat);
  const yr = a.year;

  add(T.lime, `${art(yr, 'edges')}
    <h2 class="rise">Let's open the receipts</h2>
    <p class="sub rise">Your ${yr}, itemised.</p>`);

  add(T.lime, `${art(yr + 1, 'map')}
    <h2 class="rise">You kept the card warm this year</h2>
    <p class="sub rise">Every tap, counted.</p>`);

  add(T.salmon, `${art(yr + 2, 'corner')}
    <h2 class="sm rise">Deep breath.</h2>
    <div class="giant glow rise">${count(a.total, 'money')}</div>
    <h2 class="rise">spent in ${yr}</h2>
    <p class="note-under rise">${a.spend.length.toLocaleString()} purchases. That's <b>${money(a.total / a.days)}</b> a day, every day.</p>`);

  const maxM = Math.max(...a.months);
  add(T.peri, `${art(yr + 3, 'ring')}
    <h2 class="rise">${MONTHS_LONG[a.topMonth.i]} was a lot</h2>
    <div class="gbars rise">${a.months.map((v, i) => `<div><span class="b ${i === a.topMonth.i ? 'hi' : ''}" data-h="${maxM ? (v / maxM) * 100 : 0}"></span><em>${MONTHS[i][0]}</em></div>`).join('')}</div>
    <p class="note-under rise"><b>${money(a.topMonth.v)}</b> in ${MONTHS_LONG[a.topMonth.i]}. ${MONTHS_LONG[a.lowMonth.i]} was the quiet one at ${money(a.lowMonth.v)}.</p>`);

  const c5 = a.cats.slice(0, 5);
  const spots = [[30, 32], [72, 38], [22, 78], [50, 80], [78, 80]];
  const maxC = c5[0].total;
  add(T.peri, `
    <h2 class="rise">Where it went</h2>
    <div class="panel rise">
      <div class="bubbles">${c5.map((c, i) => { const r = rng(hash(c.name)); const d = Math.round((i < 2 ? 70 : 52) + Math.sqrt(c.total / maxC) * (i < 2 ? 70 : 34)); return `<span class="bubble" style="left:${spots[i][0]}%;top:${spots[i][1]}%;width:${d}px;height:${d}px;background:${cssHeat(r1(r() * 100), r1(r() * 100))};animation-delay:${300 + i * 110}ms"></span>`; }).join('')}</div>
      <ol class="ranked">${c5.map((c, i) => `<li><span>${i + 1}</span>${esc(c.name)}<em>${pct(c.total, a.total)}</em></li>`).join('')}</ol>
    </div>`);

  add(T.salmon, `${art(yr + 5, 'corner')}
    <h2 class="rise">Your top spots</h2>
    <ol class="chart rise">${a.merchants.slice(0, 5).map((m, i) => `<li><span class="n">${i + 1}</span>${tile(m.name, 96 - i * 9)}<div class="who"><b>${esc(m.name)}</b><span>${money(m.total)} · ${m.count} ${m.count === 1 ? 'visit' : 'visits'}</span></div></li>`).join('')}</ol>`);

  if (freq && freq.count >= 5) {
    const every = a.days / freq.count;
    add(T.lime, `${art(yr + 6, 'pill')}
      <h2 class="rise">There's one place you just kept going back to</h2>
      <p class="sub rise">They might know your name by now.</p>`);
    add(T.cyan, `${art(yr + 7, 'edges')}
      <div class="dots rise">${'<i></i>'.repeat(Math.min(freq.count, 260))}</div>
      <div class="giant glow rise">${count(freq.count, 'int')}</div>
      <h2 class="rise">visits to ${esc(freq.name)}</h2>
      <p class="note-under rise">${every < 1.5 ? 'More than once a day.' : `About once every ${every.toFixed(1)} days.`} ${money(freq.total / freq.count, true)} a pop.</p>`);
  }

  add(T.salmon, `${art(yr + 8, 'ring')}
    <h2 class="sm rise">The big one</h2>
    <div class="giant glow rise">${count(a.biggest.amt, 'money')}</div>
    <h2 class="rise">${esc(a.biggest.merchant)}</h2>
    <p class="note-under rise">${fmtDate(a.biggest.date)}. Your single largest purchase.</p>`);

  const maxD = Math.max(...a.dows);
  const order = [1, 2, 3, 4, 5, 6, 0];
  add(T.lime, `${art(yr + 9, 'edges')}
    <h2 class="rise">${DOWS[a.topDow]}s hit the hardest</h2>
    <div class="gbars rise" style="height:160px">${order.map(i => `<div><span class="b ${i === a.topDow ? 'hi' : ''}" data-h="${maxD ? (a.dows[i] / maxD) * 100 : 0}"></span><em>${DOWS[i].slice(0, 3)}</em></div>`).join('')}</div>
    <p class="note-under rise">Weekends took ${pct(a.weekend, a.total)} of your spending. Two days out of seven.</p>`);

  if (a.small.length >= 10) {
    add(T.peri, `${art(yr + 10, 'map')}
      <h2 class="sm rise">The small stuff</h2>
      <div class="giant glow rise">${count(a.small.length, 'int')}</div>
      <h2 class="rise">purchases under $15</h2>
      <p class="note-under rise">None of them felt like anything. Together: <b>${money(a.smallTotal)}</b>.</p>`);
  }

  if (a.subs.length) {
    const yearly = a.subs.reduce((s, x) => s + x.yearly, 0);
    add(T.lime, `${art(yr + 11, 'corner')}
      <h2 class="rise">On autopilot</h2>
      <div class="glass rise"><ol>${a.subs.slice(0, 6).map((s, i) => `<li><span>${i + 1}</span><b>${esc(s.name)}</b><span>${money(s.monthly, true)}</span></li>`).join('')}</ol></div>
      <p class="note-under rise"><b>${money(yearly)}</b> a year before you buy a single thing.</p>`);
  }

  add(T.salmon, `${art(yr + 12, 'edges')}
    <h2 class="sm rise">Your biggest day</h2>
    <div class="giant glow rise">${count(a.bigDay.total, 'money')}</div>
    <h2 class="rise">${fmtDate(a.bigDay.date)}</h2>
    <p class="note-under rise">${a.bigDay.count} ${a.bigDay.count === 1 ? 'purchase' : 'purchases'} in one ${DOWS[a.bigDay.date.getDay()]}.</p>`);

  if (a.saved > 0) {
    add(T.lime, `${art(yr + 13, 'ring')}
      <h2 class="sm rise">Plot twist</h2>
      <div class="giant glow rise">${count(a.saved, 'money')}</div>
      <h2 class="rise">moved into savings</h2>`);
  }

  add(T.lime, `${art(yr + 14, 'pill')}
    <h2 class="rise">We worked out your spending personality</h2>
    <p class="sub rise">No refunds.</p>`);

  add(T.lime, `
    <h2 class="sm rise">Your spending personality</h2>
    <div class="pcard rise">${aura(Math.abs(hash(pName)), 'edges', 'none')}
      <h3 class="glow">${esc(pName)}</h3>
      <p>${esc(pDesc)}</p>
      <span class="chip">${esc(pCat)}${catShare ? ` · ${pct(catShare.total, a.total)}` : ''}</span>
    </div>`);

  add(T.lime, `
    <div class="scard rise">${aura(yr + 15, 'corner', 'none')}
      <div class="head">SPENT ${yr}</div>
      <div class="grid">
        <div class="wide-cell"><div class="k">Total spent</div><div class="v xl">${money(a.total)}</div></div>
        <div><div class="k">Purchases</div><div class="v">${a.spend.length.toLocaleString()}</div></div>
        <div><div class="k">Per day</div><div class="v">${money(a.total / a.days)}</div></div>
        <div><div class="k">Top category</div><div class="v">${esc(a.cats[0].name)}</div></div>
        <div><div class="k">Loudest month</div><div class="v">${MONTHS_LONG[a.topMonth.i]}</div></div>
        <div class="wide-cell"><div class="k">Top spots</div><ol>${a.merchants.slice(0, 5).map(m => `<li>${esc(m.name)}</li>`).join('')}</ol></div>
        <div class="wide-cell"><div class="k">Personality</div><div class="v" style="color:${T.lime}">${esc(pName)}</div></div>
      </div>
    </div>
    <div class="row-actions rise">
      <button class="btn" data-act="save">Share your year</button>
      <button class="btn btn--ghost" data-act="restart">Replay</button>
    </div>`, 'summary');

  return S;
}

/* ---------- Story: player ---------- */
const story = { slides: [], i: 0, a: null };

function openStory(a) {
  story.a = a;
  story.slides = buildSlides(a);
  $('#slides').innerHTML = story.slides.map((s, i) => `<section class="slide ${s.cls}" data-i="${i}" hidden>${s.html}</section>`).join('');
  $('#pillText').textContent = `SPENT ${a.year}`;
  $('#story').hidden = false;
  document.body.style.overflow = 'hidden';
  show(0);
}
function closeStory() {
  $('#story').hidden = true;
  document.body.style.overflow = '';
}
function show(i) {
  story.i = Math.max(0, Math.min(story.slides.length - 1, i));
  const s = story.slides[story.i];
  $('#stage').style.color = s.accent;
  $('#back').disabled = story.i === 0;
  $('#nextWrap').hidden = story.i === story.slides.length - 1;
  document.querySelectorAll('.slide').forEach(el => {
    const on = +el.dataset.i === story.i;
    el.hidden = !on;
    el.classList.remove('live');
    if (on) {
      el.querySelectorAll('.rise').forEach((r, k) => (r.style.animationDelay = `${150 + k * 170}ms`));
      void el.offsetWidth;
      el.classList.add('live');
      animate(el);
    }
  });
}
function animate(el) {
  el.querySelectorAll('[data-h]').forEach(b => { b.style.height = '0'; setTimeout(() => (b.style.height = Math.max(4, +b.dataset.h) + '%'), 450); });
  el.querySelectorAll('.dots i').forEach((d, k) => (d.style.animationDelay = `${400 + Math.min(k * 9, 1500)}ms`));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelectorAll('[data-count]').forEach(n => {
    const to = +n.dataset.count, fmt = n.dataset.fmt, dur = 1500;
    const out = v => (n.textContent = fmt === 'money' ? money(v) : Math.round(v).toLocaleString());
    let t0 = null;
    const step = now => {
      if (t0 === null) t0 = now + 350;
      const p = reduce ? 1 : Math.max(0, Math.min(1, (now - t0) / dur));
      out(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1 && story.i === +el.dataset.i) requestAnimationFrame(step); else out(to);
    };
    requestAnimationFrame(step);
  });
}

$('#stage').addEventListener('click', e => {
  const act = e.target.closest('[data-act]');
  if (act) {
    if (act.dataset.act === 'save') saveImage(story.a);
    if (act.dataset.act === 'restart') show(0);
    return;
  }
  if (e.target.closest('#close')) return closeStory();
  if (e.target.closest('#back')) return show(story.i - 1);
  if (e.target.closest('#next')) return show(story.i + 1);
  if (e.target.closest('.chrome, .next-wrap')) return;
  if (story.slides[story.i].cls === 'summary') return;
  const r = $('#stage').getBoundingClientRect();
  show(e.clientX - r.left < r.width * .3 ? story.i - 1 : story.i + 1);
});
document.addEventListener('keydown', e => {
  if ($('#story').hidden) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); show(story.i + 1); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') show(story.i - 1);
  if (e.key === 'Escape') closeStory();
});

/* ---------- Shareable image ---------- */
async function saveImage(a) {
  const W = 1080, H = 1920, P = 96;
  const D = 'Archivo, "Arial Black", sans-serif', B = 'Figtree, system-ui, sans-serif';
  await Promise.all([document.fonts.load(`900 100px Archivo`), document.fonts.load(`600 30px Figtree`)]).catch(() => {});
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const [pName] = persona(a);

  x.fillStyle = T.ink; x.fillRect(0, 0, W, H);
  const heat = (cx, cy, rx, ry, rot) => {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.scale(rx / ry, 1);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, ry);
    HEAT.forEach(([o, col, al = 1]) => g.addColorStop(o, al === 1 ? col : col + '00'));
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, ry, 0, Math.PI * 2); x.fill(); x.restore();
  };
  if ('filter' in x) x.filter = 'blur(30px)';
  heat(900, 40, 820, 520, -.25);
  heat(160, 1900, 880, 560, -.2);
  x.filter = 'none';

  const n = document.createElement('canvas'); n.width = n.height = 256;
  const nx = n.getContext('2d'), img = nx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 30; }
  nx.putImageData(img, 0, 0);
  x.fillStyle = x.createPattern(n, 'repeat'); x.fillRect(0, 0, W, H);

  if ('fontStretch' in x) x.fontStretch = 'ultra-expanded';
  const fit = (t, size, maxW, w = 800) => { let s = size; do { x.font = `${w} ${s}px ${D}`; s -= 3; } while (x.measureText(t).width > maxW && s > 26); };
  const label = (t, px, y) => { x.font = `600 32px ${B}`; x.globalAlpha = .8; x.fillStyle = T.paper; x.fillText(t, px, y); x.globalAlpha = 1; };

  x.fillStyle = T.lime; x.shadowColor = 'rgba(205,245,100,.45)'; x.shadowBlur = 40;
  fit(`SPENT ${a.year}`, 120, W - P * 2, 900); x.fillText(`SPENT ${a.year}`, P, 470);
  x.shadowBlur = 0;

  label('Total spent', P, 620);
  x.fillStyle = T.salmon; x.shadowColor = 'rgba(247,149,138,.45)'; x.shadowBlur = 50;
  fit(money(a.total), 170, W - P * 2, 900); x.fillText(money(a.total), P, 790);
  x.shadowBlur = 0;

  const col = (k, v, cx, y) => { label(k, cx, y); x.fillStyle = T.paper; fit(v, 58, 420); x.fillText(v, cx, y + 70); };
  col('Purchases', a.spend.length.toLocaleString(), P, 910);
  col('Per day', money(a.total / a.days), W / 2 + 10, 910);
  col('Top category', a.cats[0].name, P, 1070);
  col('Loudest month', MONTHS_LONG[a.topMonth.i], W / 2 + 10, 1070);

  label('Top spots', P, 1230);
  a.merchants.slice(0, 5).forEach((m, i) => {
    x.fillStyle = T.paper;
    x.font = `400 44px ${B}`; x.fillText(String(i + 1), P, 1300 + i * 64);
    fit(m.name, 48, W - P * 2 - 70, 800); x.fillText(m.name, P + 56, 1300 + i * 64);
  });

  label('Spending personality', P, 1680);
  x.fillStyle = T.lime; fit(pName, 84, W - P * 2, 900); x.fillText(pName, P, 1775);

  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], `spent-${a.year}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: `SPENT ${a.year}` }); return; } catch (_) { /* fall back to download */ }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = file.name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---------- Boot ---------- */
document.body.insertAdjacentHTML('afterbegin', `<div class="page-aura" aria-hidden="true">${aura(7, 'edges')}</div>`);
if (new URLSearchParams(location.search).has('demo')) {
  $('#demo').click();
  const a = analyse(allTxns(), +$('#year').value);
  if (a) openStory(a);
}

window.SPENT = { ingest, analyse, categorise, cleanMerchant, sampleCSV, allTxns, state, openStory, show };
