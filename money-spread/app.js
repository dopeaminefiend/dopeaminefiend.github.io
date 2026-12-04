'use strict';
/* =============================================================
   Money Spread: client-side bank CSV → year-in-spending story
   ============================================================= */

const $ = s => document.querySelector(s);
const EMBED = new URLSearchParams(location.search).has('embed');
if (EMBED) document.documentElement.classList.add('embed');
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONTHS_LONG = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOWS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
// Currency symbol for the loaded statements: £ or € when the files say so, $ otherwise.
let CUR = '$';
const money = (v, cents) => (v < 0 ? '-' : '') + CUR + new Intl.NumberFormat('en-US', { maximumFractionDigits: cents ? 2 : 0, minimumFractionDigits: cents ? 2 : 0 }).format(Math.abs(v));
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
    const textCols = re => h.map((c, i) => re.test(c) && !/date|account|amount|type|number|member|category/.test(c) ? i : -1).filter(i => i >= 0);
    s.desc = textCols(/desc|merchant|payee|narrat|particular/);
    if (!s.desc.length) s.desc = textCols(/name|memo|detail|transaction$|^transaction |reference/);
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
  const currency = /£|,GBP,/.test(text) ? 'GBP' : /€|,EUR,/.test(text) ? 'EUR' : null;
  // Signed single-column exports: whichever sign is more common is spending.
  let flip = false;
  if (s.debit < 0) {
    const neg = txns.filter(t => t.raw < 0).length;
    flip = neg > txns.length - neg;
  }
  return { name, txns, flip, currency, mode: s.debit >= 0 ? 'debit / credit columns' : 'single amount column' };
}

/* ---------- Categories & merchants ---------- */
const RULES = [
  ['Savings', /WEALTHSIMPLE|QUESTRADE|\bTFSA\b|\bRRSP\b|\bFHSA\b|\bRESP\b|INVESTMENT|BROKERAGE|ROBINHOOD|VANGUARD|FIDELITY|BETTERMENT|SCHWAB|MUTUAL FUND|TO SAV|TO SAVINGS|\bHYSA\b|MARCUS BY|\bISA\b/],
  ['Transfers', /PAYMENT.{0,12}THANK|PAYMENT RECEIVED|PAIEMENT|AUTOPAY|AUTO PAY|TFR-(TO|FR)|TRANSFER (TO|FROM)|INTERNET TRANSFER|ONLINE TRANSFER|CREDIT CARD PAYMENT|(VISA|MASTERCARD|\bMC\b|AMEX|CARD) PA?YME?NT|\bPYMT\b|MB-CREDIT CARD|ONLINE BANKING PAYMENT.*(VISA|MASTERCARD|AMEX)|ACH PMT|EPAYMENT|(?<!E-)\bTFR\b/],
  ['Income', /PAYROLL|DIRECT DEP|SALARY|\bPAY\b.*DEPOSIT|CRA\b|GST CREDIT|CANADA CHILD|EI CANADA|TAX REFUND|IRS TREAS/],
  ['Delivery', /UBER ?EATS|DOORDASH|SKIP ?THE ?DISHES|SKIPTHEDISHES|GRUBHUB|INSTACART|FOODORA|DELIVEROO|JUST ?EAT|FANTUAN|SEAMLESS|CAVIAR/],
  ['Coffee', /STARBUCKS|TIM HORTON|BALZAC|SECOND CUP|PILOT COFFEE|DINEEN|COFFEE|\bCAFE|CAFÉ|ESPRESSO|DUNKIN|BLUE BOTTLE|\bPRET\b|BREKA|DAVIDSTEA|BUBBLE TEA|CHATIME|COCO FRESH|LA COLOMBE|DEVOCION|GREGORYS/],
  ['Groceries', /LOBLAW|NO ?FRILLS|SOBEYS|\bMETRO\b|FRESHCO|FOOD BASICS|FARM BOY|LONGO|WHOLE ?FOODS|\bT ?& ?T\b|SUPERSTORE|COSTCO|YOUR INDEPENDENT|ZEHRS|FORTINOS|SAFEWAY|TRADER JOE|KROGER|GROCER|SUPERMARKET|ALDI|TESCO|SAINSBURY|GALLERIA|NATIONS FRESH|ADONIS|PUSATERI|SUMMERHILL MARKET|BULK BARN|WEGMANS|KEY FOOD|MORTON WILLIAMS|WESTSIDE MARKET|GRISTEDES|FAIRWAY|H MART|BI-RITE|WAITROSE|\bLIDL\b|M ?& ?S SIMPLY|M ?& ?S FOOD|CO-OP FOOD|MINI ?MARKET/],
  ['Transport', /PRESTO|\bTTC\b|GO ?TRANSIT|UP EXPRESS|\bUBER\b|\bLYFT\b|BIKE ?SHARE|GREEN ?P\b|IMPARK|PARKING|\bTRANSIT\b|METROLINX|407 ETR|TAXI|COMMUNAUTO|ZIPCAR|EVO CAR|\bOPUS\b|COMPASS|\bMTA\b|NYCT|OMNY|CITI ?BIKE|\bLIRR\b|METRO-NORTH|NJ TRANSIT|HAMPTON JITNEY|\bREVEL\b|VENTRA|\bCTA\b|CLIPPER|\bMUNI\b|\bBART\b|SUICA|\bRATP\b|\bSTM\b|\bTFL\b|\bBOLT\b|FREE ?NOW|\bGWR\b|TRAINLINE/],
  ['Fuel', /PETRO|\bESSO\b|\bSHELL\b|PIONEER|ULTRAMAR|HUSKY|CHEVRON|CIRCLE K|\bGAS BAR\b|\bFUEL\b|MOBIL\b/],
  ['Subscriptions', /SPOTIFY|NETFLIX|DISNEY|CRAVE|PRIME VIDEO|AMAZON PRIME|AMZN PRIME|APPLE\.COM|APPLE MUSIC|ICLOUD|YOUTUBE|GOOGLE ?\*|GOOGLE STORAGE|GOOGLE ONE|PATREON|SUBSTACK|ADOBE|DROPBOX|CHATGPT|OPENAI|ANTHROPIC|CLAUDE\.AI|NOTION|AUDIBLE|\bHBO|PARAMOUNT|\bGYM\b|GOODLIFE|FIT4LESS|EQUINOX|PELOTON|CLASSPASS|\bFITNESS\b|PUREGYM|THIRD SPACE|DUOLINGO|NYTIMES|FT\.COM|GLOBE ?AND ?MAIL|TORONTO STAR|MICROSOFT|XBOX GAME PASS|PLAYSTATION PLUS|NINTENDO ONLINE|TWITCH|\bMUBI\b|TIDAL|SIRIUSXM/],
  ['Bills', /ROGERS|\bBELL\b|TELUS|\bFIDO\b|KOODO|VIRGIN PLUS|VIRGIN MOBILE|FREEDOM MOBILE|PUBLIC MOBILE|CHATR|HYDRO|ENBRIDGE|INSURANCE|\bINSUR|INTACT|BELAIR|STATE FARM|DESJARDINS INS|SONNET|TEKSAVVY|START\.CA|UTILIT|WATER BILL|PROPERTY TAX|CITY OF|ALECTRA|ENERCARE|RELIANCE|CON ?ED|SPECTRUM|VERIZON|T-MOBILE|AT&T|LEMONADE|OPTIMUM|COMED|XFINITY|PG&E|SONIC INTERNET|OCTOPUS ENERGY|BRITISH GAS|HYPEROPTIC|\bEE LIMITED\b|THAMES WATER|VIRGIN MEDIA/],
  ['Housing', /\bRENT\b|MORTGAGE|PROPERTY M(GMT|ANAGEMENT)|\bCONDO\b|STRATA|LANDLORD|APARTMENTS|CLICKPAY|BILT RENT|COUNCIL TAX|LETTINGS/],
  ['Travel', /AIR CANADA|WESTJET|PORTER AIR|\bFLAIR\b|AIRBNB|EXPEDIA|BOOKING\.COM|HOTEL|MARRIOTT|HILTON|HYATT|VIA RAIL|AIRLINE|AIRWAYS|AIRPORT|HOSTEL|DELTA AIR|UNITED AIR|AMERICAN AIR|SUNWING|AIR TRANSAT|VRBO|BILLY BISHOP|PEARSON|JETBLUE|AMTRAK|LISBOA|LISBON|AEROMEXICO|AIR FRANCE|CDMX|TOKYO|SHINJUKU|HARAJUKU|PARIS|MONTREAL|EASYJET|RYANAIR|EUROSTAR/],
  ['Entertainment', /CINEPLEX|TICKETMASTER|LIVE NATION|STUBHUB|EVENTBRITE|THEATRE|THEATER|CINEMA|\bSTEAM\b|STEAMGAMES|PLAYSTATION|NINTENDO|MUSEUM|\bROM\b|\bAGO\b|BOWLING|CONCERT|ARENA|ROGERS CENTRE|\bTIFF\b|MASSEY HALL|DANFORTH MUSIC|HISTORY TO|MEOW WOLF|GOLF|KARAOKE|ESCAPE ROOM|RIPLEY|TELECHARGE|BROADWAY|ALAMO DRAFT|NATIONAL THEATRE|BARBICAN|\bAMC\b|COMEDY|\bMSG\b|BARCLAYS CENTER/],
  ['Health', /SHOPPERS|REXALL|PHARM|DRUG MART|DENTAL|DENTIST|CLINIC|PHYSIO|MASSAGE|OPTOM|HOSPITAL|MEDICAL|LONDON DRUGS|WELL\.CA|CHIRO|THERAP|PSYCH|OPTICAL|LENSCRAFTERS|WALGREENS|\bBOOTS\b|SUPERDRUG/],
  ['Bars', /\bBAR\b|\bPUB\b|TAVERN|BREWERY|BREWING|\bLCBO\b|BEER STORE|WINE RACK|\bSAQ\b|LOUNGE|SPIRITS|\bBEVERAGE|CIDERY|DISTILL|BARCADE|WINES|\bWINE\b|LIQUOR/],
  ['Dining', /RESTAURANT|RESTO|GRILL|KITCHEN|PIZZA|PIZZERIA|SUSHI|BURGER|MCDONALD|\bA ?& ?W\b|WENDY|SUBWAY|CHIPOTLE|\bPHO\b|RAMEN|TACO|THAI|NOODLE|DINER|BISTRO|EATERY|POPEYES|\bKFC\b|HARVEY|OSMOW|FRESHII|BURRITO|SHAWARMA|POUTIN|\bBBQ\b|DOMINO|PANERA|NANDO|ST-HUBERT|EARLS|\bJOEY\b|CACTUS CLUB|KELSEY|MILESTONES|^TST[-* ]|BAKERY|BAGEL|DUMPLING|POKE|CHICKEN|DONUT|DOUGHNUT|GELATO|ICE CREAM|TIM HORTON|FAST FOOD|BENTO|DIM SUM|PATTY|JERK|ROTI|SWEETGREEN|\bDIG\b|\bCAVA\b|SHAKE SHACK|TAQUERIA|DISHOOM|PADELLA|\bBAO\b|\bKILN\b|SMOKING GOAT|\bBRAT\b|\bITSU\b|\bLEON\b|WASABI|FOOD/],
  ['Shopping', /AMAZON|AMZN|WALMART|WAL-MART|TARGET|CANADIAN TIRE|BEST BUY|\bIKEA\b|WINNERS|HOMESENSE|MARSHALLS|\bH ?& ?M\b|\bZARA\b|UNIQLO|SIMONS|HUDSON'?S BAY|THE BAY|SPORT ?CHEK|\bNIKE\b|ADIDAS|LULULEMON|APPLE STORE|INDIGO|CHAPTERS|DOLLARAMA|SEPHORA|ARITZIA|\bEBAY\b|\bETSY\b|SHEIN|\bTEMU\b|ALIEXPRESS|\bSHOP\b|SHOPIFY|HOME DEPOT|\bLOWE|STAPLES|\bMEC\b|\bROOTS\b|\bGAP\b|OLD NAVY|ARDENE|SSENSE|\bALDO\b|STORE|BOUTIQUE|APPAREL|CLOTHING|HARDWARE|MUJI|STRUCTUBE|EB GAMES|LEGO|EVERLANE|J\.? ?CREW|AESOP|ZOLA/],
  ['Cash', /\bATM\b|\bABM\b|CASH WITHDRAWAL|CASH ADV/],
  ['E-Transfers', /E-?TRANSFER|E-?TFR|\bINTERAC\b|FASTER PAYMENT|ZELLE|VENMO|CASH ?APP|PAYPAL/],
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
  [/CRAVE/, 'Crave'], [/\bMTA\b|NYCT|OMNY/, 'MTA Subway'], [/SWEETGREEN/, 'Sweetgreen'], [/TRADER JOE/, "Trader Joe's"],
  [/WHOLE ?FOODS/, 'Whole Foods'], [/SEAMLESS/, 'Seamless'], [/BLUE BOTTLE/, 'Blue Bottle'], [/EQUINOX/, 'Equinox'], [/CON ?ED/, 'Con Edison'],
  [/VERIZON/, 'Verizon'], [/SPECTRUM/, 'Spectrum'], [/CLICKPAY|BILT RENT/, 'Rent'], [/NYTIMES/, 'New York Times'], [/CITI ?BIKE/, 'Citi Bike'], [/\bTFL\b/, 'TfL'], [/\bEE LIMITED\b/, 'EE'], [/FT\.COM/, 'Financial Times'], [/PRET A MANGER/, 'Pret A Manger'], [/SAINSBURY/, "Sainsbury's"], [/TESCO/, 'Tesco'], [/M ?& ?S/, 'M&S Food'], [/DELIVEROO/, 'Deliveroo'],
  [/\bCVS\b/, 'CVS'], [/JOE COFFEE/, 'Joe Coffee'], [/LA COLOMBE/, 'La Colombe'], [/DELTA AIR/, 'Delta'], [/JETBLUE/, 'JetBlue'], [/YOUTUBE/, 'YouTube'], [/OPENAI|CHATGPT/, 'ChatGPT'], [/ANTHROPIC|CLAUDE\.AI/, 'Claude'],
];
const CITIES = /\s+(TORONTO|TORONT|TORONTO ON|MISSISSAUGA|NORTH YORK|SCARBOROUGH|ETOBICOKE|YORK|EAST YORK|VAUGHAN|MARKHAM|BRAMPTON|RICHMOND HILL|OAKVILLE|HAMILTON|OTTAWA|MONTREAL|VANCOUVER|CALGARY|EDMONTON|WINNIPEG|HALIFAX|LONDON|WATERLOO|KITCHENER|TOR|NEW YORK|BROOKLYN|QUEENS|LONG ISLAND CITY|JERSEY CITY|HUDSON|CHICAGO|SAN FRANCISCO|SF|CDMX|TOKYO|PARIS|MONTREAL)$/;
const titleCase = s => s.toLowerCase().replace(/\b([a-z])([a-z']*)/g, (_, a, b) => a.toUpperCase() + b).replace(/\b(Ttc|Lcbo|Atm|Abm|Usa|Bbq|Kfc|Mec|Hmv)\b/g, w => w.toUpperCase());
function cleanMerchant(desc) {
  let s = desc.toUpperCase();
  for (const [re, name] of ALIASES) if (re.test(s)) return name;
  s = s.replace(/^((POS|OPOS|FPOS|APOS|IDP|VISA DEBIT|DEBIT CARD|INTERAC|CONTACTLESS|POINT OF SALE|RETAIL|C-IDP|MB|PURCHASE|PURCH)\s*(PURCHASE|PURCH)?\s*[-:]?\s*)+/, '');
  s = s.replace(/^(SQ ?\*|TST[-* ]+|SP ?\*|PAYPAL ?\*|PP ?\*|IN ?\*|CKO ?\*|DD ?\*|LS |FS ?\*|PY ?\*|ZTL\*|WWW\.)/, '');
  s = s.split(/\s{2,}/)[0];
  s = s.replace(/\s*[#*]\s*[\w-]*\d.*$/, '');
  s = s.replace(/\s+\d[\d\-]{2,}.*$/, '');
  s = s.replace(/\s+(ON|QC|BC|AB|MB|SK|NS|NB|NL|PE|CA|CAN|US|USA|NY|NJ|WA|IL|GB|GBR|UK)$/, '');
  s = s.replace(CITIES, '');
  s = s.replace(/\.(COM|CA|NET)\b.*$/, '');
  s = s.replace(/[^\w&' .-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length < 2) s = desc.trim().slice(0, 28) || 'Unknown';
  return titleCase(s);
}

/* ---------- Analysis ---------- */
function analyse(all, year) {
  const cur = state.files.find(f => f.currency)?.currency;
  CUR = cur === 'GBP' ? '£' : cur === 'EUR' ? '€' : '$';
  const yearTx = all.filter(t => t.date.getFullYear() === year);
  const spend = yearTx.filter(t => t.amt > 0 && !EXCLUDE.has(t.cat));
  if (!spend.length) return null;
  spend.sort((a, b) => a.date - b.date);
  const total = spend.reduce((a, t) => a + t.amt, 0);
  const first = spend[0].date, last = spend[spend.length - 1].date;
  const days = Math.max(1, Math.round((last - first) / 864e5) + 1);

  // Rent is the biggest line for most people but says little about lifestyle,
  // so merchant, day and single-purchase stats use everything except Housing.
  const life = spend.some(t => t.cat !== 'Housing') ? spend.filter(t => t.cat !== 'Housing') : spend;
  const lifeTotal = life.reduce((a, t) => a + t.amt, 0);
  const group = (key, list = spend) => {
    const m = new Map();
    for (const t of list) {
      const k = key(t);
      const g = m.get(k) || { name: k, total: 0, count: 0, tx: [] };
      g.total += t.amt; g.count++; g.tx.push(t);
      m.set(k, g);
    }
    return [...m.values()];
  };
  const cats = group(t => t.cat).sort((a, b) => b.total - a.total);
  const merchants = group(t => t.merchant, life).sort((a, b) => b.total - a.total);
  const frequent = merchants.slice().sort((a, b) => b.count - a.count || b.total - a.total);

  const months = Array(12).fill(0);
  const dows = Array(7).fill(0);
  const dayTotals = new Map();
  for (const t of spend) {
    months[t.date.getMonth()] += t.amt;
    if (t.cat === 'Housing' && life !== spend) continue;
    dows[t.date.getDay()] += t.amt;
    const k = t.date.toDateString();
    const d = dayTotals.get(k) || { date: t.date, total: 0, count: 0 };
    d.total += t.amt; d.count++;
    dayTotals.set(k, d);
  }
  const activeMonths = months.map((v, i) => ({ i, v })).filter(m => m.v > 0);
  const topMonth = activeMonths.reduce((a, b) => (b.v > a.v ? b : a));
  // Quietest month only counts months the data fully covers (a 3-day December isn't "quiet").
  const full = activeMonths.filter(m => new Date(year, m.i, 1) >= new Date(first.getFullYear(), first.getMonth(), first.getDate() > 3 ? 1 : 0) && new Date(year, m.i + 1, 0) <= last && !(m.i === first.getMonth() && first.getDate() > 3));
  const lowMonth = (full.length ? full : activeMonths).reduce((a, b) => (b.v < a.v ? b : a));
  const topDow = dows.indexOf(Math.max(...dows));
  const bigDay = [...dayTotals.values()].sort((a, b) => b.total - a.total)[0];
  const biggest = life.reduce((a, b) => (b.amt > a.amt ? b : a));
  const small = spend.filter(t => t.amt < 15);
  const smallTotal = small.reduce((a, t) => a + t.amt, 0);
  const weekend = life.filter(t => t.date.getDay() === 0 || t.date.getDay() === 6).reduce((a, t) => a + t.amt, 0);

  // Recurring charges: same merchant, same-ish amount, in 3+ separate months.
  const NOT_SUBS = new Set(['Groceries', 'Dining', 'Coffee', 'Delivery', 'Transport', 'Fuel', 'Bars', 'Shopping', 'Cash', 'E-Transfers', 'Health', 'Travel', 'Entertainment']);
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

  return { year, spend, total, lifeTotal, days, first, last, cats, merchants, frequent, months, dows, topMonth, lowMonth, topDow, bigDay, biggest, small, smallTotal, weekend, subs, saved };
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

/* ---------- Story: palette & generative shapes ---------- */
const C = {
  ink: '#0b0b0f', paper: '#f6f1e7', acid: '#e6ff3d', pink: '#ff5cb8', orange: '#ff8a1a',
  violet: '#5b12d6', green: '#16e07a', red: '#ff2d2d', blue: '#2f5bff', lilac: '#c9a8ff',
};
let uid = 0;
const gid = p => `${p}${++uid}`;
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const r1 = n => Math.round(n * 10) / 10;
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);

// Nested, stepped frames receding into a gradient.
function tunnel(cls, cols = [C.pink, C.red, '#1a0008']) {
  const id = gid('t');
  let rects = '';
  for (let i = 0; i < 7; i++) {
    const w = 560 - i * 72, h = 300 - i * 38;
    rects += `<rect x="${-w / 2}" y="${-h / 2 + i * 4}" width="${w}" height="${h}" fill="url(#${id}${i % 2})" transform="rotate(${i * 2.5})"/>`;
  }
  const grad = (n, y1, y2) => `<linearGradient id="${id}${n}" x1="0" y1="${y1}" x2="0" y2="${y2}"><stop offset="0" stop-color="${cols[0]}"/><stop offset=".55" stop-color="${cols[1]}"/><stop offset="1" stop-color="${cols[2]}"/></linearGradient>`;
  return `<svg class="shape tunnel ${cls}" viewBox="-300 -200 600 400" aria-hidden="true"><defs>${grad(0, 0, 1)}${grad(1, 1, 0)}</defs><g transform="rotate(-26)">${rects}</g></svg>`;
}

// The headline number repeated in colour bands, cropped top and bottom.
function bands(txt) {
  const rows = [[C.orange, C.ink], [C.pink, C.ink], [C.violet, C.acid], [C.green, C.ink]];
  return `<div class="bands rise" aria-hidden="true">${rows.map(([bg, fg], i) => `<div style="background:${bg};color:${fg}"><span style="--i:${i}">${esc(txt)}</span></div>`).join('')}</div>`;
}

// Smooth random closed blob.
function blob(seed, c1, c2, cls = '') {
  const r = rng(seed), n = 9, pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, rad = 120 + r() * 80; pts.push([Math.cos(a) * rad, Math.sin(a) * rad]); }
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += ` C${r1(p1[0] + (p2[0] - p0[0]) / 6)},${r1(p1[1] + (p2[1] - p0[1]) / 6)} ${r1(p2[0] - (p3[0] - p1[0]) / 6)},${r1(p2[1] - (p3[1] - p1[1]) / 6)} ${r1(p2[0])},${r1(p2[1])}`;
  }
  const id = gid('b');
  return `<svg class="shape blob ${cls}" viewBox="-220 -220 440 440" aria-hidden="true"><defs><radialGradient id="${id}" cx=".3" cy=".25" r=".95"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><path d="${d}" fill="url(#${id})"/></svg>`;
}

// Petal bloom: outer ring + offset inner ring, radial gradients.
function flower(n, c1, c2, cls = '') {
  const id = gid('f');
  let p = '';
  for (let i = 0; i < n; i++) p += `<ellipse cx="0" cy="-98" rx="${300 / n + 12}" ry="94" fill="url(#${id}a)" transform="rotate(${(i * 360) / n})"/>`;
  for (let i = 0; i < n; i++) p += `<ellipse cx="0" cy="-48" rx="${150 / n + 8}" ry="48" fill="url(#${id}b)" transform="rotate(${(i * 360) / n + 180 / n})"/>`;
  return `<svg class="shape flower ${cls}" viewBox="-200 -200 400 400" aria-hidden="true"><defs>
    <radialGradient id="${id}a" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="192"><stop offset=".15" stop-color="${c2}"/><stop offset=".8" stop-color="${c1}"/></radialGradient>
    <radialGradient id="${id}b" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="96"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></radialGradient>
  </defs><g class="spin">${p}</g></svg>`;
}

// Four-point glints scattered around a box.
function sparkles(seed, color, count = 4) {
  const r = rng(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const s = 14 + r() * 22;
    out += `<svg class="glint" style="left:${r1(6 + r() * 82)}%;top:${r1(4 + r() * 86)}%;width:${s}px;animation-delay:${r1(r() * 2)}s" viewBox="-1 -1 2 2" aria-hidden="true"><path d="M0,-1C.12,-.12 .12,-.12 1,0C.12,.12 .12,.12 0,1C-.12,.12 -.12,.12 -1,0C-.12,-.12 -.12,-.12 0,-1Z" fill="${color}"/></svg>`;
  }
  return out;
}

function burst(spikes, c1, c2) {
  const id = gid('s');
  const pts = [];
  for (let i = 0; i < spikes * 2; i++) { const a = (i / (spikes * 2)) * Math.PI * 2, rad = i % 2 ? 150 : 190; pts.push(`${r1(Math.cos(a) * rad)},${r1(Math.sin(a) * rad)}`); }
  return `<svg class="shape burst" viewBox="-200 -200 400 400" aria-hidden="true"><defs><radialGradient id="${id}"><stop offset=".2" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs><polygon points="${pts.join(' ')}" fill="url(#${id})"/></svg>`;
}

function rings(n, color) {
  let c = '';
  for (let i = 1; i <= n; i++) c += `<circle r="${i * (200 / n)}" fill="none" stroke="${color}" stroke-width="${1 + (n - i) * .4}" style="animation-delay:${i * -0.4}s"/>`;
  return `<svg class="shape rings" viewBox="-200 -200 400 400" aria-hidden="true">${c}</svg>`;
}

function confetti(items, seed) {
  const r = rng(seed), cols = [C.pink, C.orange, C.violet, C.green, C.blue, C.red];
  const max = Math.max(...items.map(t => t.amt));
  let c = '';
  items.slice(0, 420).forEach((t, i) => {
    let x, y;
    do { x = r() * 400; y = r() * 720; } while (y > 200 && y < 540 && x > 30 && x < 370);
    const rad = 3 + Math.sqrt(t.amt / max) * 10;
    c += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rad)}" fill="${cols[i % cols.length]}" style="animation-delay:${Math.min(i * 4, 1400)}ms"/>`;
  });
  return `<svg class="shape confetti" viewBox="0 0 400 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${c}</svg>`;
}

/* ---------- Story: slides ---------- */
const pct = (v, t) => `${Math.round((v / t) * 100)}%`;
const count = (v, fmt) => `<span data-count="${v}" data-fmt="${fmt}">${fmt === 'money' ? money(0) : 0}</span>`;
const PERSONA_LOOKS = [
  { card: C.green, back: [C.orange, C.pink], petals: [C.acid, C.orange] },
  { card: C.violet, back: [C.pink, C.acid], petals: [C.pink, C.acid], light: true },
  { card: C.orange, back: [C.violet, C.pink], petals: [C.acid, C.red] },
  { card: C.blue, back: [C.acid, C.pink], petals: [C.lilac, C.pink], light: true },
  { card: C.pink, back: [C.green, C.orange], petals: [C.acid, C.violet] },
];
const MESH = `radial-gradient(circle at 12% 18%, ${C.pink} 0, transparent 42%), radial-gradient(circle at 92% 8%, ${C.orange} 0, transparent 38%), radial-gradient(circle at 75% 92%, ${C.green} 0, transparent 42%), linear-gradient(160deg, ${C.violet}, ${C.blue})`;

function buildSlides(a) {
  uid = 0;
  const S = [];
  const add = (bg, fg, html, cls = '') => S.push({ bg, fg, html, cls });
  const [pName, pDesc, pCat] = persona(a);
  const look = PERSONA_LOOKS[Math.abs(hash(pCat)) % PERSONA_LOOKS.length];
  const catShare = a.cats.find(c => c.name === pCat);

  add(C.ink, C.paper, `
    <div class="art">${tunnel('top')}${tunnel('bottom')}</div>
    <div class="kicker rise">${a.year}</div>
    <h2 class="xl rise">Your year<br>in money</h2>
    <p class="sub rise">Every tap, swipe and auto-renew from ${fmtDate(a.first)} to ${fmtDate(a.last)}.</p>
    <div class="foot">Tap to begin</div>`);

  add(C.acid, C.ink, `
    ${bands(money(a.total))}
    <div class="label rise">Total spent</div>
    <div class="big rise">${count(a.total, 'money')}</div>
    <p class="sub rise">${a.spend.length.toLocaleString()} purchases. <b>${money(a.total / a.days)}</b> a day, every day.</p>`);

  const maxM = Math.max(...a.months);
  add(`radial-gradient(90% 60% at 10% 0%, ${C.pink} 0%, transparent 60%), radial-gradient(80% 55% at 100% 100%, ${C.orange} 0%, transparent 60%), linear-gradient(170deg, ${C.violet}, ${C.blue})`, C.paper, `
    <div class="kicker rise">Month by month</div>
    <h2 class="rise">${MONTHS_LONG[a.topMonth.i]} ran loudest</h2>
    <div class="pills rise">${a.months.map((v, i) => `<div><span class="b ${i === a.topMonth.i ? 'hi' : ''}" data-h="${maxM ? (v / maxM) * 100 : 0}"></span><em>${MONTHS[i][0]}</em></div>`).join('')}</div>
    <p class="sub rise">${money(a.topMonth.v)} in ${MONTHS_LONG[a.topMonth.i]}. Quietest was ${MONTHS_LONG[a.lowMonth.i]} at ${money(a.lowMonth.v)}.</p>`);

  const cols = [C.pink, C.acid, C.orange, C.green, C.lilac, '#3a3a44'];
  const segs = a.cats.slice(0, 5).map(c => ({ name: c.name, v: c.total }));
  const rest = a.total - segs.reduce((s, c) => s + c.v, 0);
  if (rest > 0) segs.push({ name: 'Everything else', v: rest });
  let acc = 0;
  const conic = segs.map((s, i) => { const from = acc; acc += (s.v / a.total) * 100; return `${cols[i]} ${r1(from)}% ${r1(acc)}%`; }).join(', ');
  add(C.ink, C.paper, `
    <div class="kicker rise">Where it went</div>
    <div class="donut rise" style="--conic:conic-gradient(${conic})"><div><b>${pct(segs[0].v, a.total)}</b><span>${esc(segs[0].name)}</span></div></div>
    <ul class="legend rise">${segs.map((s, i) => `<li><i style="background:${cols[i]}"></i><span>${esc(s.name)}</span><b>${money(s.v)}</b></li>`).join('')}</ul>`);

  add(C.ink, C.paper, `
    <div class="kicker rise">The big one</div>
    <div class="hero rise">${burst(18, C.acid, C.pink)}<div class="big on-burst">${count(a.biggest.amt, 'money')}</div></div>
    <h2 class="rise">${esc(a.biggest.merchant)}</h2>
    <p class="sub rise">${fmtDate(a.biggest.date)}. Your single largest purchase.</p>`);

  const maxD = Math.max(...a.dows);
  const order = [1, 2, 3, 4, 5, 6, 0];
  add(`linear-gradient(180deg, ${C.pink} 0%, ${C.orange} 100%)`, C.ink, `
    <div class="kicker rise">Weekly rhythm</div>
    <h2 class="rise">${DOWS[a.topDow]}s cost the most</h2>
    <div class="orbs rise">${order.map(i => `<div><span class="${i === a.topDow ? 'hi' : ''}" style="--s:${r1(Math.sqrt(a.dows[i] / maxD) * 100)}%"></span><em>${DOWS[i].slice(0, 2)}</em></div>`).join('')}</div>
    <p class="sub rise">Weekends were ${pct(a.weekend, a.lifeTotal)} of your day-to-day spending, in 2 days out of 7.</p>`);

  if (a.small.length >= 10) {
    add(C.paper, C.ink, `
      <div class="art">${confetti(a.small, 42)}</div>
      <div class="kicker rise">The small stuff</div>
      <div class="big rise">${count(a.small.length, 'int')}</div>
      <h2 class="rise">purchases under ${money(15)}</h2>
      <p class="sub rise">None of them felt like anything. Together: <b>${money(a.smallTotal)}</b>.</p>`);
  }

  if (a.subs.length) {
    const yearly = a.subs.reduce((s, x) => s + x.yearly, 0);
    add(`radial-gradient(80% 50% at 100% 0%, ${C.lilac} 0%, transparent 60%), ${C.blue}`, C.paper, `
      <div class="kicker rise">On autopilot</div>
      <h2 class="rise">${a.subs.length} recurring ${a.subs.length === 1 ? 'charge' : 'charges'}</h2>
      <div class="stack rise"><i style="background:${C.pink}"></i><i style="background:${C.orange}"></i>
        <div class="front" style="background:${C.acid};color:${C.ink}">
          <ol class="rank">${a.subs.slice(0, 6).map((s, i) => `<li><span class="n">${i + 1}</span><b>${esc(s.name)}</b><span class="amt">${money(s.monthly, true)}</span></li>`).join('')}</ol>
        </div></div>
      <p class="sub rise"><b>${money(yearly)}</b> a year before you buy anything at all.</p>`);
  }

  add(`radial-gradient(circle at 50% 46%, #ff4a2a 0%, ${C.red} 22%, ${C.violet} 62%, #12032b 100%)`, C.paper, `
    <div class="art">${rings(9, 'rgba(255,255,255,.22)')}</div>
    <div class="kicker rise">Biggest day</div>
    <h2 class="rise">${fmtDate(a.bigDay.date)}</h2>
    <div class="big rise">${count(a.bigDay.total, 'money')}</div>
    <p class="sub rise">${a.bigDay.count} ${a.bigDay.count === 1 ? 'purchase' : 'purchases'} in one ${DOWS[a.bigDay.date.getDay()]}.</p>`);

  if (a.saved > 0) {
    add(`linear-gradient(160deg, ${C.green}, ${C.acid})`, C.ink, `
      <div class="art">${blob(11, C.acid, C.green, 'corner')}</div>
      <div class="kicker rise">Meanwhile</div>
      <p class="sub rise">You also moved</p>
      <div class="big rise">${count(a.saved, 'money')}</div>
      <h2 class="rise">into savings &amp; investments</h2>`);
  }

  add(C.acid, C.ink, `
    <div class="kicker rise">Your spending personality</div>
    <div class="stack persona rise"><i style="background:${look.back[0]}"></i><i style="background:${look.back[1]}"></i>
      <div class="front" style="background:${look.card};color:${look.light ? C.paper : C.ink}">
        <div class="bloom">${flower(6 + (Math.abs(hash(pName)) % 4), ...look.petals)}${sparkles(hash(pName), look.light ? C.acid : C.paper)}</div>
        <h3>${esc(pName)}</h3>
        <p>${esc(pDesc)}</p>
        <span class="chip">${esc(pCat)} · ${catShare ? pct(catShare.total, a.total) : ''}</span>
      </div></div>`);

  add(C.ink, C.paper, `
    <div class="card rise" style="background:${MESH}">
      ${flower(8, C.acid, C.orange, 'mini')}
      <div class="top">Money Spread<span>${a.year}</span></div>
      <div class="grid">
        <div class="wide"><div class="k">Total spent</div><div class="v xl">${money(a.total)}</div></div>
        <div><div class="k">Purchases</div><div class="v">${a.spend.length.toLocaleString()}</div></div>
        <div><div class="k">Per day</div><div class="v">${money(a.total / a.days)}</div></div>
        <div><div class="k">Top category</div><div class="v">${esc(a.cats[0].name)}</div></div>
        <div><div class="k">Loudest month</div><div class="v">${MONTHS_LONG[a.topMonth.i]}</div></div>
        <div class="wide"><div class="k">Top spots</div><ol>${a.merchants.slice(0, 5).map(m => `<li>${esc(m.name)}</li>`).join('')}</ol></div>
        <div class="wide"><div class="k">Personality</div><div class="v">${esc(pName)}</div></div>
      </div>
    </div>
    <div class="row-actions rise">
      <button class="btn" data-act="save">Save image</button>
      <button class="btn btn--ghost" data-act="restart">Replay</button>
      ${EMBED ? '<button class="btn btn--ghost" data-act="new">New person</button>' : '<button class="btn btn--ghost" data-act="close">Done</button>'}
    </div>`, 'summary');

  return S;
}

/* ---------- Story: player ---------- */
const story = { slides: [], i: 0, a: null };

function openStory(a) {
  story.a = a;
  story.slides = buildSlides(a);
  $('#slides').innerHTML = story.slides.map((s, i) => `<section class="slide ${s.cls}" data-i="${i}" hidden>${s.html}</section>`).join('');
  $('#bars').innerHTML = story.slides.map(() => '<i></i>').join('');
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
  const stage = $('#stage');
  stage.style.background = s.bg;
  stage.style.color = s.fg;
  document.querySelectorAll('.slide').forEach(el => {
    const on = +el.dataset.i === story.i;
    el.hidden = !on;
    el.classList.remove('live');
    if (on) {
      el.querySelectorAll('.rise').forEach((r, k) => (r.style.animationDelay = `${k * 130}ms`));
      void el.offsetWidth;
      el.classList.add('live');
      animate(el);
    }
  });
  document.querySelectorAll('#bars i').forEach((b, j) => b.classList.toggle('on', j <= story.i));
}
function animate(el) {
  el.querySelectorAll('[data-h]').forEach(b => { b.style.height = '0'; setTimeout(() => (b.style.height = Math.max(4, +b.dataset.h) + '%'), 300); });
  el.querySelectorAll('.dots i').forEach((d, k) => (d.style.animationDelay = `${300 + Math.min(k * 9, 1600)}ms`));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.querySelectorAll('[data-count]').forEach(n => {
    const to = +n.dataset.count, fmt = n.dataset.fmt, t0 = performance.now(), dur = 1400;
    const out = v => (n.textContent = fmt === 'money' ? money(v) : Math.round(v).toLocaleString());
    const step = now => {
      const p = reduce ? 1 : Math.min(1, (now - t0) / dur);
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
    if (act.dataset.act === 'close') closeStory();
    if (act.dataset.act === 'new') loadRandom().then(openFirstYear);
    return;
  }
  if (e.target.closest('#close')) return closeStory();
  if (story.slides[story.i].cls === 'summary') return;
  const r = $('#stage').getBoundingClientRect();
  show(e.clientX - r.left < r.width * .3 ? story.i - 1 : story.i + 1);
});
document.addEventListener('keydown', e => {
  if ($('#story').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(story.i + 1); }
  if (e.key === 'ArrowLeft') show(story.i - 1);
  if (e.key === 'Escape') closeStory();
});

/* ---------- Shareable image ---------- */
async function saveImage(a) {
  const D = '"Bricolage Grotesque", system-ui, sans-serif', M = '"Space Mono", ui-monospace, monospace';
  await Promise.all([document.fonts.load(`800 100px ${D}`), document.fonts.load(`700 30px ${M}`)]).catch(() => {});
  const W = 1080, H = 1920, P = 96;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  const [pName] = persona(a);

  // Mesh background
  const lg = x.createLinearGradient(0, 0, W * .6, H);
  lg.addColorStop(0, C.violet); lg.addColorStop(1, C.blue);
  x.fillStyle = lg; x.fillRect(0, 0, W, H);
  const glow = (cx, cy, r, col) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  glow(120, 300, 820, C.pink); glow(1000, 120, 700, C.orange); glow(820, 1800, 900, C.green);

  // Bloom
  const bloom = (cx, cy, R, n, c1, c2) => {
    const ring = (dist, rx, ry, off, rad) => {
      for (let i = 0; i < n; i++) {
        x.save(); x.translate(cx, cy); x.rotate(((i * 360) / n + off) * Math.PI / 180);
        const g = x.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(.15, c2); g.addColorStop(.8, c1);
        x.fillStyle = g; x.beginPath(); x.ellipse(0, -dist, rx, ry, 0, 0, Math.PI * 2); x.fill(); x.restore();
      }
    };
    ring(R * .49, R * (1.5 / n + .06), R * .47, 0, R * .96);
    ring(R * .24, R * (.75 / n + .04), R * .24, 180 / n, R * .48);
  };
  bloom(1010, 110, 330, 8, C.acid, C.orange);

  // Grain
  const n = document.createElement('canvas'); n.width = n.height = 256;
  const nx = n.getContext('2d'), img = nx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 34; }
  nx.putImageData(img, 0, 0);
  x.fillStyle = x.createPattern(n, 'repeat'); x.fillRect(0, 0, W, H);

  x.fillStyle = C.paper;
  const fit = (t, size, maxW, w = 800) => { let s = size; do { x.font = `${w} ${s}px ${D}`; s -= 4; } while (x.measureText(t).width > maxW && s > 28); };
  const label = (t, px, y) => { x.font = `700 28px ${M}`; x.globalAlpha = .85; x.fillText(t.toUpperCase(), px, y); x.globalAlpha = 1; };

  fit('Money Spread', 150, W - P * 2); x.fillText('Money Spread', P - 4, 330);
  x.font = `700 40px ${M}`; x.fillText(String(a.year), P, 400);

  label('Total spent', P, 600);
  fit(money(a.total), 190, W - P * 2); x.fillText(money(a.total), P, 770);

  const col = (k, v, cx, y) => { label(k, cx, y); fit(v, 66, 420); x.fillText(v, cx, y + 76); };
  col('Purchases', a.spend.length.toLocaleString(), P, 890);
  col('Per day', money(a.total / a.days), W / 2 + 20, 890);
  col('Top category', a.cats[0].name, P, 1060);
  col('Loudest month', MONTHS_LONG[a.topMonth.i], W / 2 + 20, 1060);

  label('Top spots', P, 1230);
  a.merchants.slice(0, 5).forEach((m, i) => {
    x.font = `700 40px ${M}`; x.fillText(String(i + 1), P, 1300 + i * 66);
    fit(m.name, 54, W - P * 2 - 70, 700); x.fillText(m.name, P + 56, 1302 + i * 66);
  });

  label('Spending personality', P, 1680);
  fit(pName, 100, W - P * 2); x.fillText(pName, P, 1790);

  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], `money-spread-${a.year}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try { await navigator.share({ files: [file], title: `Money Spread ${a.year}` }); return; } catch (_) { /* fall back to download */ }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = file.name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Fictional NYC tech worker: checking + card exports served from samples/.
async function loadNYC() {
  state.files = state.files.filter(f => !f.sample);
  for (const name of ['nyc-tech-checking-2026.csv', 'nyc-tech-amex-2026.csv']) {
    const text = await (await fetch(`samples/${name}`)).text();
    const f = ingest(name, text);
    f.sample = true;
    f.minD = new Date(Math.min(...f.txns.map(t => t.date)));
    f.maxD = new Date(Math.max(...f.txns.map(t => t.date)));
    state.files.push(f);
  }
  renderFiles();
}
$('#demoNyc').addEventListener('click', () => loadNYC().catch(e => alert(`Could not load sample: ${e.message}`)));

// A made-up person with a random year of spending (random-person.js).
let person = null;
async function loadRandom(seed) {
  person = MoneySpreadPeople.makePerson(seed ?? Math.floor(Math.random() * 2 ** 31));
  state.files = state.files.filter(f => !f.sample);
  for (const { name, text } of person.files) {
    const f = ingest(name, text);
    f.sample = true;
    f.minD = new Date(Math.min(...f.txns.map(t => t.date)));
    f.maxD = new Date(Math.max(...f.txns.map(t => t.date)));
    state.files.push(f);
  }
  renderFiles();
  announce();
}
// Tell the host page (the portfolio) who this is. It also asks with money-spread:hello once it is listening.
function announce() {
  if (EMBED && person && window.parent !== window) window.parent.postMessage({ type: 'money-spread:person', profile: person.profile, seed: person.seed }, location.origin);
}
function openFirstYear() {
  const a = analyse(allTxns(), +$('#year').value);
  if (a) openStory(a);
}
$('#demoRandom').addEventListener('click', () => loadRandom());

// ?demo opens the Toronto sample, ?demo=nyc the NYC one, ?demo=random a made-up person.
// ?embed (with optional &seed=) is the portfolio version: straight into a random person's story.
(async () => {
  const params = new URLSearchParams(location.search);
  const demo = params.get('demo');
  if (EMBED) {
    window.addEventListener('message', e => {
      if (e.origin !== location.origin) return;
      if (e.data?.type === 'money-spread:new') loadRandom().then(openFirstYear);
      if (e.data?.type === 'money-spread:restart') show(0);
      if (e.data?.type === 'money-spread:hello') announce();
    });
    await loadRandom(params.has('seed') ? Number(params.get('seed')) : undefined);
    return openFirstYear();
  }
  if (demo === null) return;
  if (demo === 'nyc') await loadNYC(); else if (demo === 'random') await loadRandom(); else $('#demo').click();
  openFirstYear();
})();

window.MoneySpread = { loadRandom, get person() { return person; }, ingest, analyse, categorise, cleanMerchant, sampleCSV, allTxns, state, openStory, show };
