/*
 * Money Spread: random sample people.
 * makePerson(seed) invents a person (city, job, income, rent, habits) and a year of their
 * transactions, written out as real bank exports (Chase + Amex for US cities, TD + RBC Visa for
 * Toronto) so the same CSV reader that handles real uploads reads them.
 * Everything is fictional. Same seed, same person.
 */
(function () {
  'use strict';

  const CITIES = {
    'New York': {
      country: 'US', rent: [2600, 5200], hood: ['BROOKLYN NY', 'NEW YORK NY'],
      transit: ['MTA*NYCT PAYGO NEW YORK NY', 2.9],
      coffee: ['BLUE BOTTLE COFFEE NEW YORK NY', 'JOE COFFEE COMPANY NEW YORK NY', 'LA COLOMBE COFFEE BROOKLYN NY', 'STARBUCKS STORE 11842 NEW YORK NY'],
      lunch: ['SWEETGREEN FLATIRON NEW YORK NY', 'CAVA 0187 NEW YORK NY', 'LOS TACOS NO 1 NEW YORK NY', 'JOE\'S PIZZA BROADWAY NEW YORK NY', 'CHIPOTLE 2789 NEW YORK NY'],
      grocery: ['TRADER JOE\'S #558 BROOKLYN NY', 'WHOLE FOODS MARKET 10260 NEW YORK NY', 'KEY FOOD #1183 BROOKLYN NY'],
      corner: 'SQ *BEDFORD DELI & GROCERY BROOKLYN NY',
      dinner: ['TST* LILIA BROOKLYN NY', 'TST* VIA CAROTA NEW YORK NY', 'TST* DON ANGIE NEW YORK NY', 'TST* KIKI\'S NEW YORK NY', 'TST* WU\'S WONTON KING NEW YORK NY', 'TST* PIZZA LOVES EMILY BROOKLYN NY'],
      bars: ['TST* BAR GOTO NEW YORK NY', 'BARCADE WILLIAMSBURG BROOKLYN NY', 'TST* THE ROSEMONT BAR BROOKLYN NY'],
      liquor: 'ASTOR WINES & SPIRITS NEW YORK NY', pharmacy: 'CVS/PHARMACY #02931 NEW YORK NY',
      gym: ['EQUINOX #133 NEW YORK NY', 295], cheapGym: ['BLINK FITNESS GYM', 34.99],
      bills: [['CON ED OF NY INTELL CK', 70, 170], ['SPECTRUM', 79.99], ['VERIZON WIRELESS PAYMENTS', 85]],
      events: ['TICKETMASTER *MSG', 'TELECHARGE.COM BROADWAY', 'TICKETMASTER *BROOKLYN STEEL'],
    },
    Toronto: {
      country: 'CA', rent: [1900, 3400], hood: ['TORONTO ON'],
      transit: ['PRESTO FARE/K7X2 TORONTO ON', 3.3],
      coffee: ['PILOT COFFEE ROASTERS TORONTO', 'BALZAC\'S COFFEE TORONTO ON', 'TIM HORTONS #2291 TORONTO ON', 'STARBUCKS #4412 TORONTO ON'],
      lunch: ['FRESHII #112 TORONTO ON', 'OSMOW\'S SHAWARMA TORONTO ON', 'SQ *SMOKE\'S POUTINERIE TORONTO', 'BURRITO BOYZ TORONTO ON', 'PIZZA PIZZA #33 TORONTO ON'],
      grocery: ['NO FRILLS #3421 TORONTO ON', 'LOBLAWS #1012 TORONTO ON', 'FARM BOY #18 TORONTO ON'],
      corner: 'SQ *QUEEN WEST CONVENIENCE GROCER',
      dinner: ['TST-PAI NORTHERN THAI TORONTO ON', 'TST-SEOUL SHAKAS TORONTO ON', 'TST-BAR ISABEL TORONTO ON', 'TST-GUSTO 101 TORONTO ON', 'TST-RASA TORONTO ON', 'TST-LA PALMA TORONTO ON'],
      bars: ['TST-BAR RAVAL TORONTO ON', 'BELLWOODS BREWERY TORONTO ON', 'TST-THE CAMERON HOUSE PUB'],
      liquor: 'LCBO/RAO #0217 TORONTO ON', pharmacy: 'SHOPPERS DRUG MART #0820 TORONTO',
      gym: ['GOODLIFE FITNESS CLUBS', 69.99], cheapGym: ['FIT4LESS TORONTO', 19.99],
      bills: [['TORONTO HYDRO-ELECTRIC', 55, 120], ['ROGERS ******4421', 95], ['ENBRIDGE GAS', 40, 140]],
      events: ['TICKETMASTER CANADA TORONTO', 'TICKETMASTER *SCOTIABANK ARENA', 'CINEPLEX #9122 TORONTO ON'],
    },
    Chicago: {
      country: 'US', rent: [1500, 3000], hood: ['CHICAGO IL'],
      transit: ['CTA VENTRA CHICAGO IL', 2.5],
      coffee: ['INTELLIGENTSIA COFFEE CHICAGO IL', 'DOLLOP COFFEE CO CHICAGO IL', 'STARBUCKS STORE 2210 CHICAGO IL', 'METRIC COFFEE CHICAGO IL'],
      lunch: ['SWEETGREEN FULTON MARKET CHICAGO', 'CHIPOTLE 1150 CHICAGO IL', 'PORTILLO\'S HOT DOGS CHICAGO IL', 'CAVA 0402 CHICAGO IL', 'LA TAQUERIA CHICAGO IL'],
      grocery: ['JEWEL OSCO 3443 CHICAGO IL', 'MARIANO\'S #8512 CHICAGO IL', 'TRADER JOE\'S #702 CHICAGO IL'],
      corner: 'SQ *WICKER PARK FOOD MART',
      dinner: ['TST* AU CHEVAL CHICAGO IL', 'TST* GIRL & THE GOAT CHICAGO IL', 'PEQUOD\'S PIZZA CHICAGO IL', 'TST* AVEC CHICAGO IL', 'TST* LULA CAFE RESTAURANT CHICAGO IL'],
      bars: ['TST* THE VIOLET HOUR BAR CHICAGO', 'MAP ROOM BAR CHICAGO IL', 'TST* WEEGEE\'S LOUNGE CHICAGO'],
      liquor: 'BINNY\'S BEVERAGE DEPOT CHICAGO', pharmacy: 'WALGREENS #3189 CHICAGO IL',
      gym: ['EQUINOX LINCOLN PARK CHICAGO', 245], cheapGym: ['PLANET FITNESS CHICAGO', 24.99],
      bills: [['COMED ELECTRIC PAYMENT', 50, 150], ['XFINITY INTERNET', 75], ['T-MOBILE AUTOPAY', 70]],
      events: ['TICKETMASTER *UNITED CENTER', 'TICKETMASTER *METRO CHICAGO', 'TICKETMASTER *WRIGLEY FIELD'],
    },
    'San Francisco': {
      country: 'US', rent: [2700, 4800], hood: ['SAN FRANCISCO CA'],
      transit: ['CLIPPER MUNI BART SAN FRANCISCO', 2.85],
      coffee: ['BLUE BOTTLE COFFEE SAN FRANCISCO', 'SIGHTGLASS COFFEE SAN FRANCISCO', 'RITUAL COFFEE ROASTERS SF', 'PHILZ COFFEE SAN FRANCISCO'],
      lunch: ['SWEETGREEN SOMA SAN FRANCISCO', 'SQ *LA TAQUERIA SAN FRANCISCO', 'CAVA 0311 SAN FRANCISCO', 'SPECIALTY\'S CAFE AND BAKERY', 'SQ *DIG INN SF'],
      grocery: ['TRADER JOE\'S #236 SAN FRANCISCO', 'BI-RITE MARKET SAN FRANCISCO', 'SAFEWAY #995 SAN FRANCISCO'],
      corner: 'SQ *MISSION CORNER GROCERY',
      dinner: ['TST* FLOUR + WATER SAN FRANCISCO', 'TST* NOPA RESTAURANT SAN FRANCISCO', 'TST* STATE BIRD PROVISIONS SF', 'TST* BURMA SUPERSTAR SF', 'TST* DELFINA PIZZERIA SF'],
      bars: ['TST* TRICK DOG BAR SAN FRANCISCO', 'TST* ZEITGEIST BAR SF', 'TST* SMUGGLER\'S COVE BAR SF'],
      liquor: 'K&L WINE MERCHANTS SF', pharmacy: 'WALGREENS #1327 SAN FRANCISCO',
      gym: ['EQUINOX SPORTS CLUB SF', 285], cheapGym: ['CRUNCH FITNESS SF', 29.99],
      bills: [['PG&E WEB ONLINE PAYMENT', 60, 160], ['SONIC INTERNET', 50], ['VERIZON WIRELESS PAYMENTS', 80]],
      events: ['TICKETMASTER *CHASE CENTER', 'TICKETMASTER *THE FILLMORE', 'AXS.COM *GREEK THEATRE'],
    },
  };

  const JOBS = [
    ['Software engineer', 150000, 230000], ['Product designer', 95000, 150000], ['Nurse', 75000, 110000],
    ['High school teacher', 55000, 82000], ['Corporate lawyer', 170000, 260000], ['Marketing manager', 82000, 125000],
    ['Data scientist', 120000, 185000], ['Barista and grad student', 30000, 42000], ['Architect', 70000, 105000],
    ['Account executive', 90000, 160000],
  ];
  const NAMES = ['Priya', 'Marcus', 'Dana', 'Leo', 'Amara', 'Theo', 'Sofia', 'Jordan', 'Mei', 'Kwame', 'Ines', 'Noah', 'Zara', 'Mateo', 'Hana', 'Ruth', 'Omar', 'Elena', 'Kai', 'Yara'];
  const DELIVERY = ['UBER EATS', 'DOORDASH*THAI EXPRESS', 'SEAMLESS*SUSHI PLACE', 'SKIPTHEDISHES*PHO HUNG', 'CAVIAR*KOREATOWN'];
  const STREAMING = [['NETFLIX.COM', 18.99], ['SPOTIFY P2B6A9', 11.99], ['APPLE.COM/BILL', 2.99], ['DISNEY PLUS', 13.99], ['NYTIMES*NYTDIGITALSUB', 25], ['YOUTUBE PREMIUM', 13.99], ['CLAUDE.AI SUBSCRIPTION', 20], ['AUDIBLE*MEMBERSHIP', 14.95], ['DUOLINGO PLUS', 12.99]];
  const SHOPS = ['UNIQLO', 'EVERLANE', 'ZARA', 'H&M', 'IKEA', 'LULULEMON', 'SEPHORA', 'MUJI', 'BEST BUY', 'NIKE STORE', 'APPLE STORE'];
  const TRIPS = [
    ['Lisbon', ['DELTA AIR LINES', 'AIRBNB * HMQ4ZK2'], ['TIME OUT MARKET LISBOA', 'PASTEIS DE BELEM LISBOA', 'UBER *TRIP LISBOA', 'CERVEJARIA RAMIRO LISBOA']],
    ['Mexico City', ['AEROMEXICO', 'AIRBNB * HM8RT21'], ['UBER *TRIP CDMX', 'CONTRAMAR CDMX RESTAURANT', 'EL TIZONCITO TACO CDMX', 'CAFE DE NADIE CDMX']],
    ['Tokyo', ['UNITED AIRLINES', 'HOTEL GRACERY SHINJUKU'], ['LAWSON TOKYO', 'ICHIRAN RAMEN TOKYO', 'SUICA TRANSIT TOKYO', 'BEAMS HARAJUKU SHOP']],
    ['Montreal', ['PORTER AIRLINES', 'HOTEL WILLIAM GRAY'], ['SCHWARTZ\'S DELI MONTREAL', 'OLIVE ET GOURMANDO CAFE', 'SAQ MONTREAL', 'STM TRANSIT MONTREAL']],
    ['Paris', ['AIR FRANCE', 'AIRBNB * HM2PX88'], ['LE COMPTOIR RESTAURANT PARIS', 'RATP TRANSIT PARIS', 'SHAKESPEARE AND CO SHOP PARIS', 'CAFE DE FLORE PARIS']],
    ['a cabin weekend', ['AIRBNB * HMCB991'], ['SQ *GENERAL STORE', 'TST* LAKESIDE TAVERN', 'SHELL OIL 5741']],
  ];

  function makePerson(seed) {
    seed = (seed >>> 0) || 1;
    let s = seed;
    const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const between = (lo, hi) => lo + rnd() * (hi - lo);
    const pick = list => list[Math.floor(rnd() * list.length)];
    const chance = p => rnd() < Math.min(1, p);
    const cents = n => Math.round(n * 100) / 100;

    const cityName = pick(Object.keys(CITIES));
    const city = CITIES[cityName];
    const [job, lo, hi] = pick(JOBS);
    const gross = Math.round(between(lo, hi) / 1000) * 1000;
    const taxRate = gross > 150000 ? .36 : gross > 90000 ? .31 : gross > 50000 ? .25 : .18;
    const retire = gross > 70000 ? gross * between(.04, .1) : 0;
    const takeHome = gross * (1 - taxRate) - retire;
    const roommates = gross < 70000 || chance(.25);
    const rent = Math.round(Math.min(between(...city.rent) * (roommates ? .55 : 1), takeHome / 12 * .45) / 25) * 25;
    const wealth = Math.sqrt(gross / 120000);
    const h = {                       // habit multipliers
      coffee: between(.2, 1.6), lunch: between(.3, 1.4), delivery: between(.1, 1.8), dining: between(.3, 1.6) * wealth,
      bars: between(.1, 1.6), rides: between(.1, 1.5) * wealth, shopping: between(.3, 1.6) * wealth, transit: between(.5, 1.3),
    };
    const hybrid = job === 'Nurse' ? [1, 3, 5] : job.includes('teacher') ? [1, 2, 3, 4, 5] : job.includes('student') ? [2, 4, 6] : [2, 3, 4];
    const gym = gross > 110000 && chance(.6) ? city.gym : chance(.45) ? city.cheapGym : null;
    const subs = STREAMING.filter(() => chance(.45));
    const trips = [];
    const nTrips = gross > 140000 ? 2 + (chance(.5) ? 1 : 0) : gross > 70000 ? 1 + (chance(.4) ? 1 : 0) : chance(.5) ? 1 : 0;
    for (let i = 0; i < nTrips; i++) {
      const [where, booking, local] = pick(TRIPS);
      const start = 20 + Math.floor(rnd() * 300);
      trips.push({ where, booking, local, start, len: where === 'a cabin weekend' ? 3 : 5 + Math.floor(rnd() * 6) });
    }

    // Data runs Jan 1 to yesterday; in January/February use all of last year instead.
    const now = new Date();
    const year = now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear();
    const end = now.getMonth() < 2 ? new Date(year, 11, 31) : new Date(year, now.getMonth(), now.getDate() - 1);
    const doy = d => Math.round((d - new Date(year, 0, 1)) / 864e5);
    const tripOn = d => trips.find(t => doy(d) >= t.start && doy(d) < t.start + t.len);

    const card = [], bank = [];
    const charge = (d, desc, amt) => card.push({ date: new Date(d), desc, amt: cents(amt) });
    const move = (d, desc, amt) => bank.push({ date: new Date(d), desc, amt: cents(amt) });
    const local = d => `${d} ${pick(city.hood)}`;

    for (let d = new Date(year, 0, 1); d <= end; d.setDate(d.getDate() + 1)) {
      const dow = d.getDay(), dom = d.getDate(), weekend = dow === 0 || dow === 6, work = hybrid.includes(dow);
      if (gym && dom === 1) charge(d, gym[0], gym[1]);
      subs.forEach(([name, price], i) => { if (dom === 3 + i * 3) charge(d, name, price); });
      for (const t of trips) {
        if (doy(d) === t.start - 45) { charge(d, t.booking[0], between(380, 1300) * wealth); if (t.booking[1]) charge(d, t.booking[1], between(500, 1600) * wealth); }
      }
      const trip = tripOn(d);
      if (trip) { for (let i = 0; i < 2 + Math.floor(rnd() * 4); i++) charge(d, pick(trip.local), between(6, 90) * wealth); continue; }

      const rides = work ? 2 : (chance(.55 * h.transit) ? 1 + Math.floor(rnd() * 2) : 0);
      for (let i = 0; i < rides; i++) charge(d, city.transit[0], city.transit[1]);
      if (chance((work ? .8 : .4) * h.coffee)) charge(d, pick(city.coffee), between(4.5, 8.5));
      if (work && chance(.7 * h.lunch)) charge(d, pick(city.lunch), between(11, 20));
      if (chance(.15)) charge(d, city.corner, between(4, 15));
      if (chance((dow === 0 ? .35 : .15) * h.delivery)) charge(d, local(pick(DELIVERY)), between(24, 58));
      if (dow === 0 && chance(.85)) charge(d, pick(city.grocery), between(45, 140) * (roommates ? .8 : 1));
      if (chance((dow === 5 || dow === 6 ? .4 : dow === 4 ? .2 : .06) * h.dining)) charge(d, pick(city.dinner), between(38, 170) * wealth);
      if (chance((dow >= 4 && dow <= 6 ? .3 : .03) * h.bars)) charge(d, pick(city.bars), between(20, 90));
      if (chance((weekend ? .22 : .05) * h.rides)) charge(d, pick(['UBER *TRIP HELP.UBER.COM', 'LYFT *RIDE']), between(12, 42));
      if (chance(.1 * h.shopping)) charge(d, 'AMAZON MKTPL*2K4H71 Amzn.com/bill', between(10, 110));
      if (chance(.03 * h.shopping)) charge(d, local(pick(SHOPS)), between(30, 240) * wealth);
      if (chance(.04)) charge(d, city.pharmacy, between(6, 40));
      if (chance(.05 * h.bars)) charge(d, city.liquor, between(18, 70));
      if (chance(.012)) charge(d, pick(city.events), between(60, 260));
    }

    // Checking: pay, rent, bills, savings, friends, card payments.
    const perCheque = takeHome / 26;
    const bonus = gross > 100000 && chance(.6) ? gross * between(.05, .15) * (1 - taxRate) : 0;
    const invest = Math.max(0, Math.round((takeHome / 12 - rent - 2600 * wealth) * between(.2, .5) / 25) * 25);
    for (let d = new Date(year, 0, 1); d <= end; d.setDate(d.getDate() + 1)) {
      const dom = d.getDate();
      if (d.getDay() === 5 && Math.round((d - new Date(year, 0, 9)) / 864e5) % 14 === 0) move(d, 'EMPLOYER INC PAYROLL PPD DIR DEP', perCheque);
      if (bonus && d.getMonth() === 2 && dom === 13) move(d, 'EMPLOYER INC PAYROLL BONUS DIR DEP', bonus);
      if (dom === 1) move(d, city.country === 'CA' ? 'RENT PAYMENT - PROPERTY MGMT' : 'CLICKPAY RENT PAYMENT', -rent);
      city.bills.forEach(([name, a, b], i) => { if (dom === 8 + i * 5) move(d, name, -(b ? between(a, b) : a)); });
      if (invest && dom === 16) move(d, city.country === 'CA' ? 'WEALTHSIMPLE INVEST TFSA' : 'VANGUARD BUY INVESTMENT', -invest);
      if (!tripOn(d)) {
        if (chance(.05)) move(d, city.country === 'CA' ? `SEND E-TFR ${pick(NAMES).toUpperCase()}` : `Zelle payment to ${pick(NAMES)}`, -between(15, 120));
        if (chance(.01)) move(d, 'ATM WITHDRAWAL', -pick([40, 60, 80, 100]));
      }
    }
    for (let m = 1; m <= end.getMonth(); m++) {
      const owed = cents(card.filter(t => t.amt > 0 && t.date.getMonth() === m - 1).reduce((a, t) => a + t.amt, 0));
      const due = new Date(year, m, 22);
      if (due > end) break;
      card.push({ date: due, desc: city.country === 'CA' ? 'PAYMENT - THANK YOU / PAIEMENT - MERCI' : 'AUTOPAY PAYMENT - THANK YOU', amt: -owed });
      move(due, city.country === 'CA' ? 'ONLINE BANKING PAYMENT - VISA' : 'AMERICAN EXPRESS ACH PMT', -owed);
    }

    // Write in each bank's export format.
    const byDate = (a, b) => a.date - b.date;
    bank.sort(byDate); card.sort(byDate);
    const mdy = d => `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}/${d.getFullYear()}`;
    const q = x => `"${x.replace(/"/g, '""')}"`;
    let balance = between(2000, 15000) * wealth;
    let files;
    if (city.country === 'CA') {
      const td = bank.map(t => { balance += t.amt; return [mdy(t.date), q(t.desc), t.amt < 0 ? (-t.amt).toFixed(2) : '', t.amt > 0 ? t.amt.toFixed(2) : '', balance.toFixed(2)].join(','); });
      const rbc = ['"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"']
        .concat(card.map(t => ['Visa', '4500XXXXXXXX1234', `${t.date.getMonth() + 1}/${t.date.getDate()}/${t.date.getFullYear()}`, '', q(t.desc), '', (-t.amt).toFixed(2), ''].join(',')));
      files = [{ name: `td-chequing-${year}.csv`, text: td.join('\n') }, { name: `rbc-visa-${year}.csv`, text: rbc.join('\n') }];
    } else {
      const chase = bank.map(t => { balance += t.amt; return [t.amt < 0 ? 'DEBIT' : 'CREDIT', mdy(t.date), q(t.desc), t.amt.toFixed(2), t.amt < 0 ? 'ACH_DEBIT' : 'ACH_CREDIT', balance.toFixed(2), ''].join(','); }).reverse();
      const amex = card.slice().reverse().map(t => [mdy(t.date), q(t.desc), 'SAMPLE CARDHOLDER', '-41007', t.amt.toFixed(2)].join(','));
      files = [
        { name: `chase-checking-${year}.csv`, text: ['Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #'].concat(chase).join('\n') },
        { name: `amex-${year}.csv`, text: ['Date,Description,Card Member,Account #,Amount'].concat(amex).join('\n') },
      ];
    }

    const name = pick(NAMES);
    return {
      seed, files,
      profile: { name, age: 23 + Math.floor(rnd() * 22), job, city: cityName, gross, currency: city.country === 'CA' ? 'CAD' : 'USD', roommates, year },
    };
  }

  window.MoneySpreadPeople = { makePerson };
})();
