'use strict';
// Where things are bought. What was bought is in items.js: an entry has a "sub" (the item), a "shop" (who sold it) and,
// when it was ordered through an app, a "via": Kacchi, Sultan's Dine, foodpanda.
SUB_PICS.push(...Object.values(ITEMS).flatMap(l => Object.values(l).flat()).map(slug).filter(s => !SUB_PICS.includes(s)));   // so such a file is a picture, not a company logo
// what has a picture or a drawn icon of its own gets one of these when the person chose Emoji
const LOOK = Object.fromEntries('food:🍽️|house-rent:🏠|transport:🚌|utilities:💡|education:🎓|health:❤️|shopping:🛍️|instalments:📅|loan-dps-emi:📅|tax:🧾|zakat:🌙|gifts:🎁|gifts-donations:🎁|vacation:🏖️|home-maintenance:🔧|other:📦|games:🎮|subscriptions:🔁|internet:📶|mobile-recharge:📱|mobile:📱|entertainment:🎬|bank-charges:🏦|sent-to-someone:📤|received-from-someone:📥|salary:💼|business:🏪|freelancing:💻|investment:📈|interest:💹|other-income:💰|groceries:🛒|eating-out:🍴|electricity:⚡|gas:🔥|water:💧|fuel:⛽|bus:🚌|cng:🛺|bus-cng:🛺|rickshaw:🚲|taxi:🚕|car:🚗|motorcycle:🏍️|bicycle:🚲|train:🚆|metro-rail:🚇|launch:🛳️|flight:✈️|truck:🚚|parking:🅿️|toll:🚧|transfer-fee:💸|service-charge:🧾|card-fee:💳|account-maintenance:🏦|excise-duty:🧾|cash:💵|bank:🏦|card:💳|transfer:🔄|goal:🎯|savings-goals:🎯|in:📥|out:📤|networth:💎'.split('|').map(x => x.split(':')));
const ownEmoji = name => { const s = slug(name || ''); return Object.hasOwn(EMOJI, s) ? EMOJI[s] : useEmoji() && Object.hasOwn(LOOK, s) ? LOOK[s] : ''; }, emojiOf = name => ownEmoji(name) || ownEmoji(wasName(name));

// ---------- changing a name ----------
// A new name is written into every entry. db.was keeps the first name of it ('cat|meals': 'Food'), so its picture and its rules stay.
// db.renames lists the changes, so another device can make them in entries it added with the old name.
const wasOf = (kind, name) => { const k = kind + '|' + lowName(name); return db?.was && Object.hasOwn(db.was, k) ? db.was[k] : ''; };
const baseCat = c => wasOf('cat', c) || c, baseShop = n => wasOf('shop', n) || n, wasName = n => wasOf('sub', n) || wasOf('cat', n);
// the app writes these names itself
const ownCats = () => [CHARGES, ...Object.values(PEOPLE).map(p => p[1]).filter(Boolean)], isFixed = (c, s) => s ? c === CHARGES && CHARGE_SUBS.slice(0, 2).includes(s) : ownCats().includes(c);
// changes one name in any set of data. x: { kind: 'shop' | 'sub' | 'cat', type, cat, from, to }. When "to" is there already, the two become one.
function renameIn(d, x) {
  const { kind, type = 'expense', cat, from, to } = x, low = lowName, is = (a, b) => low(a) === low(b), uses = [...d.tx, ...d.recurring, ...d.bills], kindOf = t => t.type || 'expense', lists = [d.cats, ...(d.imports || []).map(i => i.cats)];
  let joined = false;
  if (kind === 'shop') {
    for (const t of uses) for (const k of ['shop', 'via']) if (t[k] && is(t[k], from)) t[k] = to;
    const list = d.places || [], old = list.find(p => is(p.name, from)), other = list.find(p => p !== old && is(p.name, to)); joined = !!other;
    if (old) d.places = other ? list.filter(p => p !== old) : list.map(p => p === old ? { ...p, id: placeId(to), name: to } : p);
    if (old && other && old.cats && other.cats) other.cats = [...new Set([...other.cats, ...old.cats])];
  }
  if (kind === 'sub') {
    for (const t of uses) if (kindOf(t) === type && t.category === cat && t.sub === from) t.sub = to;
    const list = d.cats[type]?.[cat]; joined = !!list?.some(s => s !== from && is(s, to));
    if (list?.includes(from)) d.cats[type][cat] = joined ? list.filter(s => s !== from) : list.map(s => s === from ? to : s);
    for (const i of d.imports || []) { const c = i.cats?.[type]?.[cat]; if (c?.subs) c.subs = joined ? c.subs.filter(s => s !== from) : c.subs.map(s => s === from ? to : s); }
  }
  if (kind === 'cat') {
    for (const t of uses) if (kindOf(t) === type && t.category === from) t.category = to;
    const all = d.cats[type]; joined = from !== to && Object.hasOwn(all, to);
    if (Object.hasOwn(all, from)) { const next = {}, lo = l => new Set(l.map(low)); for (const [c, l] of Object.entries(all)) if (c === from) { if (!joined) next[to] = l; } else next[c] = c === to ? [...l, ...all[from].filter(s => !lo(l).has(low(s)))] : l; d.cats[type] = next; }
    if (type === 'expense') {
      if (Object.hasOwn(d.budgets, from)) { const v = d.budgets[from]; if (from !== to) { d.budgets = Object.fromEntries(Object.entries(d.budgets).filter(([c]) => c !== from || !Object.hasOwn(d.budgets, to)).map(([c, n]) => c === from ? [to, n] : c === to ? [c, Math.round((n + v) * 100) / 100] : [c, n])); } }
      for (const p of d.places || []) if (p.cats?.includes(from)) p.cats = [...new Set(p.cats.map(c => c === from ? to : c))];
    }
    for (const i of d.imports || []) for (const o of [i.cats?.[type], type === 'expense' && i.budgets]) if (o && from !== to && Object.hasOwn(o, from)) { if (!joined) o[to] ??= o[from]; delete o[from]; }
  }
  const key = n => kind + '|' + low(n), first = d.was?.[key(from)] || from; d.was = { ...d.was }; if (!is(from, to)) delete d.was[key(from)];
  if (first === to) delete d.was[key(to)]; else if (!joined) d.was[key(to)] = first; if (!Object.keys(d.was).length) delete d.was;
  d.renames = [...(d.renames || []).filter(o => o.id !== x.id), x].slice(-300);
}
// what an older name is called now, or '' when it was never changed or is gone
function nowCalled(kind, type, name, has) { let n = name; for (const x of db.renames || []) if (x.kind === kind && (kind === 'shop' || x.type === type) && lowName(x.from) === lowName(n)) n = x.to; return lowName(n) !== lowName(name) && has(n) ? n : ''; }
// for a new name that is used already: may the two be put together?
const joinAsk = (from, to) => sure(`You already have ${to}. Put ${from} and ${to} together?\n\nAll entries of ${from} will then say ${to}. Afterwards they cannot be told apart.`);
let lastChange = null;   // for Undo, until something else is changed or the app is closed
const usesOf = x => [...db.tx, ...db.recurring, ...db.bills].filter(t => x.kind === 'shop' ? [t.shop, t.via].some(n => n && lowName(n) === lowName(x.from)) : (t.type || 'expense') === x.type && t.category === (x.kind === 'cat' ? x.from : x.cat) && (x.kind === 'cat' || t.sub === x.from)).length;
function rename(x, before = JSON.stringify(db)) {
  const n = usesOf(x); renameIn(db, { id: uid(), at: Math.max(Date.now(), ...(db.renames || []).map(o => (o.at || 0) + 1)), ...x });
  if (filter.cat === x.from && x.kind === 'cat') filter.cat = x.to; if (filter.shop && x.kind === 'shop' && lowName(filter.shop) === lowName(x.from)) filter.shop = x.to;
  if (x.kind === 'cat' && catsOpen.delete(x.type + '|' + x.from)) catsOpen.add(x.type + '|' + x.to);
  lastChange = { before, text: `${x.from} is now ${x.to}. ${n} ${n === 1 ? 'entry was' : 'entries were'} changed.` };
}
const undoBox = () => { if (!lastChange) return ''; lastChange.after ??= JSON.stringify(db); if (lastChange.after !== JSON.stringify(db) && !Sync.same(JSON.parse(lastChange.after), db)) { lastChange = null; return ''; } return `<div class="undo" role="status"><span>${esc(lastChange.text)}</span>${btn('undo-name', 'Undo', '', 'link')}</div>`; };

// ---------- shops ----------
const [MEALS, STREET, DRY, SPICES, FRESH, GREENS, DAIRY, DRINKS, SNACKS] = ['Meals','Street food','Rice, dal, flour','Oil, spices','Fish, meat, eggs','Vegetables, fruits','Milk, bakery','Drinks','Snacks, sweets'].map(h => inGroup('Food', h));
const PACKED = ['Groceries', ...DRY, ...SPICES, ...DAIRY, 'Tea','Coffee','Drinking water','Soft drinks','Juice','Energy drinks', ...SNACKS.filter(s => s !== 'Sweets'), 'Baby food','Frozen food'], CLEAN = ['Household items','Cleaning supplies','Detergent','Tissue','Mosquito repellent'], WASH = ['Soap','Shampoo','Hair oil','Toothpaste','Toothbrush','Skin care','Deodorant','Shaving items','Sanitary pads'];
const SUPER = { Food:[...PACKED, ...FRESH, ...GREENS], Shopping:[...CLEAN, 'Kitchen items','Crockery','Cosmetics','Toys','Stationery','Batteries','Light bulbs'], 'Personal care':WASH, Children:['Diapers','Baby items'] };
const food = (...l) => ({ Food:l }), BURGERS = food('Burger','Fast food','Fried chicken','Sandwich','Soft drinks'), PIZZAS = food('Pizza','Fast food','Pasta','Soft drinks'), FRIED = food('Fried chicken','Burger','Fast food','Soft drinks'), RICE = food('Biryani','Kacchi','Tehari','Kebab','Borhani','Lunch','Dinner'), CAFE = food('Coffee','Tea','Sandwich','Pastry','Cake','Snacks'), BAKERY = food('Bread','Biscuits','Cake','Pastry','Sandwich','Snacks','Sweets'), MISHTI = food('Sweets','Yogurt','Snacks');
const TOPS = ['Clothes','Shirt','T-shirt','Trousers','Panjabi','Winter clothes','Accessories'], HERS = ['Saree','Salwar kameez','Kurti'], WEAR = { Shopping:[...TOPS, ...HERS], Children:["Children's clothes"], Gifts:[] }, MEN = { Shopping:[...TOPS,'Belt','Wallet'], Gifts:[] }, DESHI = { Shopping:['Clothes','Panjabi',...HERS,'Accessories','Jewellery'], Festivals:['Eid shopping','Pohela Boishakh'], Gifts:[] };
const FOOTWEAR = { Shopping:['Shoes','Sandals','Bags','Belt','Wallet','Socks'] }, APPLIANCES = { Shopping:['Electronics','Television','Refrigerator','Air conditioner','Fan','Washing machine','Oven','Iron','Kitchen items'] }, COMPUTERS = { Shopping:['Computer','Laptop','Printer','Headphones','Gadgets','Camera','Electronics'], Internet:['Router'], Games:['Gaming equipment'] }, PHONES = { Shopping:['Mobile phones','Phone accessories','Headphones','Gadgets','Watches'] }, WOOD = { Shopping:['Furniture','Bedding'] };
const PHARMACY = { Health:['Medicine','Vitamins','Medical equipment'], 'Personal care':WASH, Children:['Diapers'], Food:['Baby food'] }, CLINIC = { Health:['Hospital','Doctor','Medical tests','Surgery','Vaccine','Pregnancy care','Ambulance','Eye doctor','Dentist','Physiotherapy'] }, LAB = { Health:['Medical tests','Doctor'] }, BEAUTY = { Shopping:['Cosmetics','Perfume'], 'Personal care':WASH }, CINEMA = { Entertainment:['Movie ticket'] }, BOOKS = { Shopping:['Books','Stationery'], Education:['Textbooks','Notebooks'], Gifts:[] };
// Pathao in Bangladesh: Bike, Car, CNG, Rentals, Food, Shop, Parcel (checked on pathao.com in December 2026). Pathao Pay is a wallet, so it is an account.
const PATHAO = { Transport:['Motorcycle','Car','CNG','Auto rickshaw','Ride share','Car rental'], Food:[...MEALS, ...STREET, 'Coffee','Cake','Sweets'], Shopping:[...TOPS, ...HERS, 'Shoes','Sandals','Bags','Cosmetics','Mobile phones','Phone accessories','Gadgets','Delivery charge'], Other:['Courier'], Gifts:[] };
// group: [colour of the letters used when there is no logo, { shop: what it usually sells }]. It only decides what is listed first; any shop works with any item.
const STORES = {
  'Local places':['#6b7280', {'Kacha bazar':food(...FRESH, ...GREENS, 'Rice','Dal','Spices'), 'Local shop':{ Food:PACKED, Shopping:[...CLEAN,'Stationery','Batteries','Light bulbs'], 'Personal care':WASH }, 'Local market':{ Shopping:['Clothes','Shoes','Sandals','Bags','Jewellery','Fabric','Bedding','Curtains','Household items','Kitchen items','Crockery'], Gifts:[] }, 'Local pharmacy':PHARMACY, 'Local restaurant':food(...MEALS), 'Tea stall':food('Tea','Snacks','Biscuits','Bread')}],
  'Supermarkets':['#c0392b', {'Shwapno':SUPER, 'Agora':SUPER, 'Meena Bazar':SUPER, 'Unimart':{ ...SUPER, Shopping:[...SUPER.Shopping, 'Clothes','Shoes','Electronics','Perfume'] }, 'Prince Bazar':SUPER, 'Daily Shopping':SUPER, 'Lavender':SUPER}],
  'Online shops':['#d35400', {'Daraz':{ Shopping:ITEMS.expense.Shopping, 'Personal care':WASH, Children:['Diapers','Baby items',"Children's clothes"], Food:['Groceries','Snacks','Chips','Chocolate','Instant noodles','Nuts','Tea','Coffee'], Health:['Vitamins','Medical equipment'], Gifts:[], Pets:['Pet food','Pet items'] }, 'Chaldal':{ ...SUPER, Health:['Medicine'], Pets:['Pet food'] }, 'Pickaboo':{ Shopping:[...PHONES.Shopping,'Electronics','Television','Laptop','Camera'] }, 'Rokomari':{ Shopping:['Books','Stationery','Gadgets','Toys'], Education:['Textbooks','Notebooks'], Gifts:[] }, 'Othoba':{ Shopping:['Furniture','Clothes','Household items','Kitchen items','Electronics','Cosmetics','Bedding'], Food:['Groceries'] }}],
  'Delivery apps':['#c2185b', {'foodpanda':{ Food:[...MEALS, ...STREET, ...PACKED, ...FRESH, ...GREENS, 'Cake','Sweets'], Shopping:CLEAN, 'Personal care':WASH }, 'Foodi':food(...MEALS, ...STREET, 'Coffee','Cake','Sweets'), 'Pathao':PATHAO}],
  'Restaurants':['#a93226', {'KFC':FRIED, 'Pizza Hut':PIZZAS, "Domino's Pizza":PIZZAS, 'Burger King':BURGERS, 'Chillox':BURGERS, 'Takeout':BURGERS, "Sultan's Dine":RICE, 'Kacchi Bhai':RICE, 'Star Kabab':food('Kebab','Biryani','Kacchi','Breakfast','Lunch','Dinner','Paratha','Tea'), 'North End Coffee':CAFE, "Gloria Jean's Coffees":CAFE, 'Secret Recipe':food('Cake','Pastry','Coffee','Tea','Lunch','Dinner')}],
  'Bakeries':['#b9770e', {'Tasty Treat':{ Food:[...BAKERY.Food,'Pizza','Burger','Fast food'] }, 'Mr. Baker':BAKERY, 'Well Food':BAKERY, "Cooper's":BAKERY, 'Premium Sweets':MISHTI}],
  'Clothing shops':['#6c3483', {'Aarong':{ Shopping:['Clothes','Panjabi',...HERS,'Shoes','Sandals','Bags','Wallet','Accessories','Jewellery','Cosmetics','Bedding','Curtains','Home decoration','Household items','Toys'], Children:["Children's clothes"], Festivals:['Eid shopping','Pohela Boishakh'], Food:['Milk','Yogurt','Butter','Ghee'], Gifts:[] }, 'Yellow':WEAR, 'Sailor':WEAR, 'Le Reve':WEAR, 'Ecstasy':WEAR, 'Richman':MEN, 'Infinity':WEAR, 'Cats Eye':MEN, 'Rang Bangladesh':DESHI, "Anjan's":DESHI, 'Kay Kraft':DESHI, 'Gentle Park':WEAR, 'Easy Fashion':MEN, 'Artisan':WEAR, 'Twelve':WEAR}],
  'Shoe shops':['#1f618d', {'Bata':FOOTWEAR, 'Apex':FOOTWEAR, 'Lotto':{ Shopping:['Shoes','Sandals','Clothes','T-shirt','Bags','Sports items'] }, 'Bay':FOOTWEAR}],
  'Electronics shops':['#154360', {'Star Tech':COMPUTERS, 'Ryans':COMPUTERS, 'Walton':{ Shopping:[...APPLIANCES.Shopping,'Mobile phones','Laptop','Computer','Light bulbs'] }, 'Singer':APPLIANCES, 'Transcom Digital':APPLIANCES, 'Best Electronics':APPLIANCES, 'Vision':APPLIANCES}],
  'Furniture shops':['#6e4b1f', {'Hatil':WOOD, 'Otobi':WOOD, 'Regal':WOOD, 'Akhtar':WOOD, 'Navana':WOOD, 'Brothers':WOOD}],
  'Pharmacies':['#0e7c61', {'Arogga':PHARMACY, 'MedEasy':PHARMACY, 'Lazz Pharma':PHARMACY}],
  'Beauty shops':['#ad1457', {'Shajgoj':BEAUTY, 'BanglaShoppers':BEAUTY}],
  'Home shops':['#00695c', {'Miniso':{ Shopping:['Household items','Accessories','Cosmetics','Perfume','Toys','Gadgets','Headphones','Stationery','Bags'], Gifts:[] }, 'RFL Best Buy':{ Shopping:['Household items','Kitchen items','Crockery','Furniture','Toys'] }}]
};
// added later; a person who already has the list gets these once
const MORE_STORES = {
  'Local places':{'Street vendor':food(...STREET,'Tea','Coconut water','Fruits'), 'Fruit shop':food('Fruits','Dates','Coconut water','Juice'), 'Butcher':food('Beef','Mutton','Chicken','Duck'), 'Local bakery':BAKERY, 'Sweet shop':MISHTI, 'Library shop':{ Shopping:['Stationery','Books'], Education:['Notebooks','Textbooks','Photocopy'], Other:['Printing'] }, 'Hardware shop':{ 'Home maintenance':['Hardware items','Tools','Lock'], Shopping:['Light bulbs','Fan'] }, 'Mobile shop':{ Shopping:['Mobile phones','Phone accessories','Headphones'] }, 'Jewellery shop':{ Shopping:['Jewellery','Gold','Watches'], Gifts:[] }, 'Tailor':{ Shopping:['Tailoring','Fabric'] }, 'Salon':{ 'Personal care':['Haircut','Shave','Hair treatment','Facial'] }, 'Beauty parlour':{ 'Personal care':['Facial','Haircut','Hair treatment','Skin care'] }, 'Flower shop':{ Gifts:['Flowers','Anniversary gift'], Shopping:['Plants'], Festivals:['Decoration'] }, 'Pet shop':{ Pets:['Pet food','Pet items','Pet medicine'] }, 'Cattle market':{ Festivals:['Qurbani animal'] }},
  'Online shops':{'Facebook shop':{ Shopping:['Clothes','Salwar kameez','Saree','Panjabi','Cosmetics','Bags','Jewellery','Gadgets'], Food:['Cake','Honey','Pickle','Dates'], Gifts:[] }, 'Bikroy':{ Shopping:['Mobile phones','Laptop','Furniture','Electronics','Camera'], Festivals:['Qurbani animal'] }, 'Amazon':{ Shopping:['Gadgets','Books','Electronics','Watches'] }, 'AliExpress':{ Shopping:['Gadgets','Phone accessories','Clothes','Accessories'] }},
  'Restaurants':{'Madchef':BURGERS, 'BFC':FRIED, 'CP Five Star':FRIED, 'Herfy':BURGERS, "Nando's":food('Grilled chicken','Lunch','Dinner','Fast food'), 'Crimson Cup':CAFE},
  'Clothing shops':{'Sara Lifestyle':WEAR, 'Dorjibari':MEN, 'Lubnan':MEN, 'Illiyeen':MEN, 'Texmart':WEAR, 'Blucheez':MEN, 'Bishwo Rang':DESHI, 'Deshal':DESHI, 'Top Ten':{ Shopping:['Fabric','Tailoring','Shirt','Trousers','Panjabi'] }},
  'Electronics shops':{'Samsung':{ Shopping:[...APPLIANCES.Shopping, ...PHONES.Shopping] }, 'Xiaomi':PHONES, 'TechLand':COMPUTERS, 'Sumash Tech':PHONES, 'Rangs':APPLIANCES, 'Minister':APPLIANCES, 'Jamuna Electronics':APPLIANCES, 'Esquire Electronics':APPLIANCES},
  'Hospitals':{'Evercare Hospital':CLINIC, 'Labaid':CLINIC, 'Ibn Sina':CLINIC, 'BIRDEM':CLINIC, 'Popular Diagnostic':LAB, 'Government hospital':CLINIC},
  'Bookshops':{'Batighar':BOOKS, 'Nilkhet':BOOKS},
  'Cinemas':{'Star Cineplex':CINEMA, 'Blockbuster Cinemas':CINEMA}
};
// Who gives a service or sells a ticket, and what for. They are asked for after what was paid: "Electricity", then "DESCO".
// Checked in December 2026: uber.com (Bangladesh), shohoz.com, and the lists of electricity and gas distributors.
const POWER = { Utilities:['Electricity'] }, NET = { Internet:['Broadband bill'] }, SIM = { 'Mobile recharge':['Minute pack','SMS pack','New SIM card'], Internet:['Mobile data'] }, PLANE = { Transport:['Flight'], Vacation:['Plane ticket'] }, COACH = { Transport:['Bus'], Vacation:['Bus ticket'] }, GAS = { Utilities:['Gas'] }, TAP = { Utilities:['Water'] };
const COMPANIES = {
  'Ride apps':['#111827', {'Uber':{ Transport:['Motorcycle','Car','CNG','Auto rickshaw','Ride share','Car rental'] }}],
  'Ticket platforms':['#0f766e', {'Shohoz':{ Transport:['Bus','Train','Launch','Flight'], Vacation:['Bus ticket','Train ticket','Plane ticket','Entry ticket'], Entertainment:['Movie ticket','Concert','Theme park','Sports ticket'] }, 'bdtickets':{ Transport:['Bus','Launch'], Vacation:['Bus ticket','Hotel'] }, 'GoZayaan':{ Transport:['Flight','Bus'], Vacation:['Plane ticket','Bus ticket','Hotel','Resort','Tour package','Tourist visa'] }, 'ShareTrip':{ Transport:['Flight'], Vacation:['Plane ticket','Hotel','Resort','Tour package','Tourist visa'] }}],
  'Airlines':['#1d4ed8', {'Biman':PLANE, 'US-Bangla Airlines':PLANE, 'NOVOAIR':PLANE, 'Air Astra':PLANE}],
  'Bus companies':['#7c2d12', { ...Object.fromEntries(['Green Line','Shyamoli','Shohagh','Desh Travels','Saintmartin','S.Alam','BRTC'].map(n => [n, COACH])), 'Dhaka Transport':{ Transport:['Bus'] } }],
  'Railway':['#166534', {'Bangladesh Railway':{ Transport:['Train'], Vacation:['Train ticket'] }}],
  'Electricity companies':['#b45309', {'DESCO':POWER, 'DPDC':POWER, 'BPDB':POWER, 'NESCO':POWER, 'Palli Bidyut':POWER, 'WZPDCL':POWER}],
  'Gas companies':['#c2410c', Object.fromEntries(['Titas Gas','Karnaphuli Gas','Bakhrabad Gas','Jalalabad Gas','Pashchimanchal Gas','Sundarban Gas'].map(n => [n, GAS]))],
  'Water companies':['#0369a1', Object.fromEntries(['Dhaka WASA','Chattogram WASA','Khulna WASA','Rajshahi WASA','Sylhet WASA'].map(n => [n, TAP]))],
  'Internet companies':['#4338ca', Object.fromEntries(['DOT Internet','Amber IT','ICC Communication','Antaranga','Link3','Carnival Internet','Circle Network','BDCOM','Triangle','KS Network'].map(n => [n, NET]))],
  'Mobile operators':['#be123c', Object.fromEntries(['Grameenphone','Robi','Banglalink','Airtel','Teletalk'].map(n => [n, SIM]))]
};
// other names people use, for the search box and for CSV files
const OTHER_NAMES = {'Grameenphone':['Grameenphone (GP)','GP'], 'Airtel':['Airtel (Cirkle)','Cirkle'], 'Bangladesh Railway':['Rail Sheba'], 'Biman':['Biman Bangladesh Airlines'], 'US-Bangla Airlines':['US-Bangla','US Bangla','US Bangla Airlines'], 'Titas Gas':['Titas'], 'Dhaka WASA':['WASA'], 'Chattogram WASA':['Chittagong WASA'], 'Palli Bidyut':['Palli Bidyut Samity','PBS','BREB','REB'], 'WZPDCL':['West Zone Power'], 'NOVOAIR':['Novo Air'], 'S.Alam':['S Alam'], 'Dhaka Transport':['Dhaka Nagar Paribahan','Nagar Paribahan'], 'Green Line':['Green Line Paribahan','Greenline'], 'Shyamoli':['Shyamoli Paribahan','Shyamoli NR'], 'Shohagh':['Shohagh Paribahan'], 'Saintmartin':['Saintmartin Paribahan','Saintmartin Hyundai'], 'GoZayaan':['Go Zayaan'], 'ShareTrip':['Share Trip'], 'bdtickets':['BD Tickets'], 'ICC Communication':['ICC'], 'Carnival Internet':['Carnival']};
// added in version 8 of the lists
const NEW_COMPANIES = ['Palli Bidyut','WZPDCL','Karnaphuli Gas','Bakhrabad Gas','Jalalabad Gas','Pashchimanchal Gas','Sundarban Gas','Chattogram WASA','Khulna WASA','Rajshahi WASA','Sylhet WASA','NOVOAIR','Air Astra','Green Line','Shyamoli','Shohagh','Desh Travels','Saintmartin','S.Alam','BRTC','Dhaka Transport','bdtickets','GoZayaan','ShareTrip'];
const COMPANY_LOGO = {'dhaka-wasa':'wasa','us-bangla-airlines':'us-bangla','icc-communication':'icc','carnival-internet':'carnival'};
const MORE_COLOURS = { Hospitals:'#0b7285', Bookshops:'#5f3dc4', Cinemas:'#364fc7' }, NEW_SHOPS = Object.values(MORE_STORES).flatMap(l => Object.keys(l));
for (const [g, l] of Object.entries(MORE_STORES)) Object.assign((STORES[g] ||= [MORE_COLOURS[g], {}])[1], l);
Object.assign(STORES, COMPANIES);
const PLACE_EMOJI = {'kacha bazar':'🧺','local shop':'🏪','local market':'🛍️','local pharmacy':'💊','local restaurant':'🍽️','tea stall':'🍵','street vendor':'🧆','fruit shop':'🍎',butcher:'🥩','local bakery':'🥐','sweet shop':'🍡','library shop':'✏️','hardware shop':'🔩','mobile shop':'📱','jewellery shop':'💍',tailor:'🧵',salon:'💈','beauty parlour':'💅','flower shop':'💐','pet shop':'🐾','cattle market':'🐄','government hospital':'🏥','facebook shop':'📦'};
const lowName = t => String(t || '').trim().toLowerCase(), OWN_SHOPS = 'Added by you', NEW_GROUP = 'new:';
const STORE = new Map(Object.entries(STORES).flatMap(([group, [color, l]]) => Object.entries(l).map(([name, sells]) => [lowName(name), { name, group, color, sells }])));
const placeId = name => 'p-' + lowName(name);   // the same on every device, so a shop added on two devices stays one
const readyPlaces = () => [...STORE.values()].map(s => ({ id: placeId(s.name), name: s.name }));
const places = () => db.places || [];
const storeSlug = name => slug(String(name || '').replace(/['’.]/g, ''));
const STORE_FILES = new Set([...STORE.values()].map(s => storeSlug(s.name)));
// local places that have no file of their own share the picture of what they sell
const SHOP_PIC = Object.fromEntries('fruits:fruit-shop|sweets:sweet-shop|books:library-shop,nilkhet|tools:hardware-shop|jewellery:jewellery-shop|tailoring:tailor|haircut:salon|cosmetics:beauty-parlour|flowers:flower-shop|pets:pet-shop|qurbani-animal:cattle-market|hospital:government-hospital'.split('|').flatMap(x => { const [p, l] = x.split(':'); return l.split(',').map(n => [n, p]); }));
const logoOfShop = name => { const k = storeSlug(name), s = Object.hasOwn(COMPANY_LOGO, k) ? COMPANY_LOGO[k] : k; if (useEmoji() && Object.hasOwn(PLACE_EMOJI, lowName(name))) return ''; return s && hasLogo(s) ? s : Object.hasOwn(SHOP_PIC, s) && hasPic(SHOP_PIC[s]) ? SHOP_PIC[s] : ''; }, shopLogo = name => logoOfShop(name) || logoOfShop(baseShop(name));
function shopTile(name) {
  const l = shopLogo(name), e = PLACE_EMOJI[lowName(name)] || PLACE_EMOJI[lowName(baseShop(name))]; if (l) return logoTile(l); if (e) return `<span class="ico emo">${e}</span>`;
  const w = [...String(name).trim().matchAll(/[\p{L}\p{N}]+/gu)].map(m => [...m[0]]).filter(x => x.length > 1 || x[0] !== 's');
  return `<span class="ico mark" style="--mark:${STORES[places().find(p => lowName(p.name) === lowName(name))?.group]?.[0] || storeOf(name)?.color || '#57606a'}">${esc((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || ['?']).slice(0, 2).join('')).toUpperCase())}</span>`;
}
const shopTag = name => { const l = shopLogo(name); return (l ? `<span class="logo tiny logo-${l}"></span>` : '') + esc(name); };
const storeOf = name => STORE.get(lowName(name)) || STORE.get(lowName(baseShop(name)));
// the heading a shop stands under: the one the person chose, else the ready-made one
const groupOf = p => p.group || storeOf(p.name)?.group || OWN_SHOPS, groupList = () => [...new Set([OWN_SHOPS, ...Object.keys(STORES), ...places().map(groupOf)])];
function putIn(p, g) { if (g === (storeOf(p.name)?.group || OWN_SHOPS)) delete p.group; else p.group = g; }
const isCompany = name => Object.hasOwn(COMPANIES, groupOf(places().find(p => lowName(p.name) === lowName(name)) || { name }));
// what most ready-made shops of a group sell; ticked for a new shop in it
const usualIn = g => { const l = Object.values(STORES[g]?.[1] || {}), n = {}; for (const s of l) for (const c of Object.keys(s)) n[c] = (n[c] || 0) + 1; return Object.keys(db.cats.expense).filter(c => n[baseCat(c)] * 2 > l.length); };
// ready-made names the person changed, by their first name: 'rice' -> ['basmati rice']
const changed = kind => { const m = {}; for (const [k, v] of Object.entries(db.was || {})) if (k.startsWith(kind + '|')) (m[lowName(v)] ||= []).push(k.slice(kind.length + 1)); return m; };
// all entries by shop, read once when many shops are asked about
const boughtAt = () => { const m = new Map(); for (const t of db.tx) for (const s of new Set([t.shop, t.via])) if (s) { const n = lowName(s); if (m.has(n)) m.get(n).push(t); else m.set(n, [t]); } return m; };
// What a shop sells: the categories ticked for it, or else the list above. With "learn" (true, or the result of boughtAt) also what the person really bought there.
function sells(name, learn = true) {
  const out = {}, add = (c, items) => { const s = out[c] ||= new Set(); for (const i of items) if (i) s.add(i); }, low = lowName(name); if (!low) return out;
  const mine = places().find(p => lowName(p.name) === low)?.cats, all = db.cats.expense, cats = db.was ? changed('cat') : {}, subs = db.was ? changed('sub') : {};
  for (const [first, items] of Object.entries(storeOf(name)?.sells || {})) for (const c of [first, ...(cats[lowName(first)] ? Object.keys(all).filter(c => cats[lowName(first)].includes(lowName(c))) : [])])
    if (!mine || mine.includes(c)) add(c, db.was ? [...items, ...items.flatMap(i => (subs[lowName(i)] || []).map(n => (all[c] || []).find(s => lowName(s) === n)))] : items);
  for (const c of mine || []) add(c, []);
  if (learn) for (const t of (learn === true ? boughtAt() : learn).get(low) || []) add(t.category, [t.sub]);
  return out;
}
// the categories to show for a shop: the ticked ones, else the ready-made ones, else what was bought there
const soldBy = p => Object.keys(sells(p.name, !p.cats && !storeOf(p.name))).filter(c => Object.hasOwn(db.cats.expense, c));
// Rent, bills and fares are not bought in a shop, so the shop box stays away there.
// In these the box asks who gives the service, and only for what someone in the list gives.
const SERVICE = { Transport:'Which company?', Utilities:'Which company?', Internet:'Which company?', 'Mobile recharge':'Which operator?' }, serviceOf = c => Object.hasOwn(SERVICE, baseCat(c)) ? SERVICE[baseCat(c)] : '';
const NO_SHOP = ['House rent','Instalments','Loan / DPS EMI','Tax','Zakat','Donations','Subscriptions','Bank charges','Sent to someone','Family support','Household help','Insurance','Government fees'];
// does this one give the service? One the person added counts for what the others in its group give
function serves(p, c, sub) {
  const base = baseCat(c), ready = storeOf(p.name)?.sells[base];
  if (ready) { const s = sells(p.name, false)[c]; return !!s && (sub ? s.has(sub) : base === 'Transport' || isCompany(p.name) || !!p.cats?.includes(c)); }
  if (p.cats && !p.cats.includes(c)) return false;
  const like = Object.hasOwn(COMPANIES, p.group || '') ? Object.values(COMPANIES[p.group][1]).flatMap(s => s[base] || []).map(lowName) : [];
  return like.length ? !sub || like.includes(lowName(sub)) || like.includes(lowName(wasOf('sub', sub))) : !!p.cats?.includes(c);
}
const hasShop = (c, sub = '') => !!c && (serviceOf(c) ? places().some(p => serves(p, c, sub)) : !NO_SHOP.includes(baseCat(c)) || places().some(p => p.cats?.includes(c)));
// Apps that something is ordered through. In a ride and a parcel the app does the work itself, so there it is the company.
const APP_GROUPS = ['Delivery apps','Ticket platforms'], OWN_WORK = ['Transport','Other'];
const appFor = (name, c, g = groupOf(places().find(p => lowName(p.name) === lowName(name)) || { name })) => APP_GROUPS.includes(g) && !(g === APP_GROUPS[0] && OWN_WORK.includes(baseCat(c)) && sells(name, false)[c]);
// Can this app or company give the item? One the person added counts for what the others in its group give; an item the person added can come from all of them.
function gives(p, c, sub) {
  if (serviceOf(c)) return serves(p, c, sub);
  const s = sells(p.name, false)[c], base = baseCat(c), first = lowName(wasOf('sub', sub) || sub); if (!s) return false;
  const all = storeOf(p.name) ? [...s] : Object.values(STORES[groupOf(p)]?.[1] || {}).flatMap(x => x[base] || []);
  return !sub || !all.length || all.some(i => [lowName(sub), first].includes(lowName(i))) || !(ITEMS.expense[base] || []).some(i => lowName(i) === first);
}
// the apps this can be ordered through, the most used first
function appsFor(c, sub = '') {
  const past = boughtAt(), used = {}; for (const t of db.tx) if (t.via) used[t.via] = (used[t.via] || 0) + 1;
  return !c ? [] : places().filter(p => appFor(p.name, c) && (gives(p, c, sub) || boughtFor(past, p.name, c, sub))).map(p => p.name).sort((a, b) => (used[b] || 0) - (used[a] || 0) || a.localeCompare(b));
}
// after another category or item is chosen: a company that does not give it is taken out again
function fitShop(select, c, sub) {
  const v = select.value, p = places().find(p => lowName(p.name) === lowName(v)) || { name: v }; if (!v || !(storeOf(v) || p.cats || p.group)) return;
  if (serviceOf(c) ? !serves(p, c, sub) && !boughtFor(boughtAt(), v, c, sub) : isCompany(v) && !gives(p, c, sub) && !boughtFor(boughtAt(), v, c, sub)) select.value = '';
}
const boughtFor = (past, name, c, sub) => !!past.get(lowName(name))?.some(t => t.category === c && (!sub || t.sub === sub));
// DESCO only gives electricity, so choosing it first fills that in
function fillItem(select, shop, c) { if (select.value || !isCompany(shop)) return; const l = [...sells(shop, false)[c] || []].filter(i => [...select.options].some(o => o.value === i)); if (l.length === 1) select.value = l[0]; }
// shops that sell the item first, then those that sell the category, the most used first; the others follow by name
function shopGroups(category, sub, now) {
  const used = {}; for (const t of db.tx) if (t.shop) used[t.shop] = (used[t.shop] || 0) + 1;
  let all = places().map(p => p.name).filter(n => !appFor(n, category)); if (now && !all.includes(now)) all.push(now);   // an app is asked for on its own
  const past = boughtAt(), score = new Map(all.map(n => { const s = sells(n, past)[category]; return [n, !s ? 0 : sub && s.has(sub) ? 2 : 1]; }));
  const order = (a, b) => score.get(b) - score.get(a) || (used[b] || 0) - (used[a] || 0) || a.localeCompare(b); 
  const by = new Map(places().map(p => [p.name, p])); if (serviceOf(category)) return [['', all.filter(n => n === now || serves(by.get(n), category, sub) || boughtFor(past, n, category, sub)).sort(order)]];
  all = all.filter(n => n === now || !isCompany(n) || gives(by.get(n), category, sub) || boughtFor(past, n, category, sub));   // DESCO is not offered for fish
  if (['Vacation','Entertainment'].includes(baseCat(category)) && !['Souvenirs','Hobby items'].includes(wasOf('sub', sub) || sub)) all = all.filter(n => n === now || score.get(n));   // no clothes shop for a plane ticket
  const top = all.filter(n => score.get(n) === 2 || (score.get(n) && !(sub && all.some(x => score.get(x) === 2)))).sort(order), rest = all.filter(n => !top.includes(n)).sort(order);
  return top.length && rest.length ? [['Usually sell ' + (all.some(n => score.get(n) === 2) ? sub : category), top], ['Other shops', rest]] : [['', [...top, ...rest]]];
}
// "Which company?" when only companies are listed for it, "Which ride app?" for a ride
function shopTitle(category, groups, sub) {
  if (baseCat(category) === 'Vacation' && ['Hotel','Resort'].includes(wasOf('sub', sub) || sub)) return 'Which hotel or resort?';
  const top = groups[0][1].filter(Boolean), ride = n => ['Ride apps', APP_GROUPS[0]].includes(groupOf(places().find(p => p.name === n) || { name: n })), rides = top.filter(ride).length;
  if (baseCat(category) === 'Transport') return !rides ? 'Which company?' : rides === top.length ? 'Which ride app?' : 'Which company or ride app?';
  return serviceOf(category) || (top.length && top.every(isCompany) ? 'Which company?' : 'Where did you buy it?');
}
const keepPlace = (d, name) => { d.places ||= []; if (name && !d.places.some(p => lowName(p.name) === lowName(name))) d.places.push({ id: placeId(name), name }); };
// the name as it is in the list, so "shwapno" typed by hand is still Shwapno
const placeNamed = name => { const low = lowName(name); return !low ? '' : places().find(p => lowName(p.name) === low)?.name || nowCalled('shop', '', name, n => places().some(p => lowName(p.name) === lowName(n))) || STORE.get(low)?.name || Object.keys(OTHER_NAMES).find(k => OTHER_NAMES[k].some(o => lowName(o) === low)) || ''; };

// ---------- the change from shops inside categories to shops of their own ----------
// The lists change once for each set of data. Entries are looked at every time, because a device with an older version can still send one.
// It always gives the same result, so two devices that both do it still match.
const OLD_SHOPS = ['Pathao','foodpanda','Chaldal','Shwapno','Daraz','Aarong'], OLD_GIFTS = 'Gifts & donations';
function splitShops(d) {
  const first = !d.items, cats = d.cats.expense, find = n => Object.keys(cats).find(c => lowName(c) === lowName(n)), old = n => OLD_SHOPS.find(s => lowName(s) === lowName(n));
  const spent = [...(d.tx || []).filter(t => t.type === 'expense'), ...(d.recurring || []).filter(r => r.type === 'expense'), ...(d.bills || [])];
  for (const x of spent) { const s = old(x.sub) || (!x.sub && old(x.brand)); if (!s || x.shop || (!first && x.sub && cats[x.category]?.includes(x.sub))) continue; x.shop = s; if (x.sub) x.sub = ''; x.brand = ''; }
  if (!first) { if (!Object.hasOwn(cats, OLD_GIFTS) && find('Gifts')) for (const x of spent) if (x.category === OLD_GIFTS) x.category = find('Gifts'); return; }
  for (const c of Object.keys(cats)) cats[c] = cats[c].filter(s => !old(s));
  // one name for each thing
  if (Object.hasOwn(cats, OLD_GIFTS)) {
    const gifts = find('Gifts') || 'Gifts', give = find('Donations') || 'Donations', next = {};
    for (const [c, subs] of Object.entries(cats)) if (c === OLD_GIFTS) { next[gifts] = [...new Set([...(next[gifts] || cats[gifts] || []), ...subs])]; next[give] ||= cats[give] || []; } else next[c] ||= subs;
    d.cats.expense = next; for (const x of spent) if (x.category === OLD_GIFTS) x.category = gifts;
    if (Object.hasOwn(d.budgets, OLD_GIFTS)) { d.budgets[gifts] = Math.round(((d.budgets[gifts] || 0) + d.budgets[OLD_GIFTS]) * 100) / 100; delete d.budgets[OLD_GIFTS]; }
    for (const r of d.imports || []) for (const o of [r.cats?.expense, r.budgets]) if (o && Object.hasOwn(o, OLD_GIFTS)) { o[gifts] ??= o[OLD_GIFTS]; delete o[OLD_GIFTS]; }
  }
  const now = d.cats.expense, at = n => Object.keys(now).find(c => lowName(c) === lowName(n)), road = at('Transport');
  if (road && ['Bus','CNG'].every(n => now[road].includes(n))) now[road] = now[road].filter(s => s !== 'Bus / CNG');
  d.places ||= readyPlaces(); for (const x of spent) keepPlace(d, x.shop);
}

// ---------- the change from companies inside categories to companies of their own ----------
// [name, its category, what is paid there when that is certain, since which list it was there, the name of its logo, its older name]
const OLD_COMPANIES = [['Uber','Transport','','shops','uber'],['Shohoz','Transport','','shops','shohoz'],['Bangladesh Railway','Transport','Train','shops','bangladesh-railway'],['Biman','Transport','Flight','shops','biman'],['US-Bangla Airlines','Transport','Flight','shops','us-bangla'],
  ['BPDB','Utilities','Electricity','shops','bpdb'],['NESCO','Utilities','Electricity','shops','nesco'],['DESCO','Utilities','Electricity','ready','desco'],['DPDC','Utilities','Electricity','ready','dpdc'],['Titas Gas','Utilities','Gas','ready','titas-gas'],['WASA','Utilities','Water','ready','wasa'],
  ...Object.keys(COMPANIES['Internet companies'][1]).map(n => [n,'Internet','Broadband bill','ready',COMPANY_LOGO[storeSlug(n)] || storeSlug(n)]), ...Object.keys(COMPANIES['Mobile operators'][1]).map(n => [n,'Mobile recharge','','ready',storeSlug(n),OTHER_NAMES[n]?.[0]])];
// The lists change once; entries are looked at every time, because a device with an older version can still send one. The same data always gives the same result.
function splitCompanies(d, from, had) {
  const cats = d.cats.expense, was = d.was || {}, first = (kind, n) => { const k = kind + '|' + lowName(n); return lowName(Object.hasOwn(was, k) ? was[k] : n); }, once = from < 7, kept = new Set();
  const inCat = c => OLD_COMPANIES.filter(o => lowName(o[1]) === first('cat', c)), find = (c, s) => s ? inCat(c).find(o => [o[0], o[5]].some(n => n && lowName(n) === first('sub', s))) : undefined;
  // a name the person gave it stays, and it is remembered which company it is
  const nameOf = (o, s) => { if (!s || !Object.hasOwn(was, 'sub|' + lowName(s)) || lowName(s) === lowName(o[0])) return o[0]; d.was = { ...d.was, ['shop|' + lowName(s)]: o[0] }; return s; };
  for (const x of [...(d.tx || []).filter(t => t.type === 'expense'), ...(d.recurring || []).filter(r => r.type === 'expense'), ...(d.bills || [])]) {
    const o = find(x.category, x.sub) || (!x.sub && x.brand ? inCat(x.category).find(o => o[4] === x.brand) : undefined), list = cats[x.category] || []; if (!o || x.shop || (!once && x.sub && list.includes(x.sub))) continue;
    x.shop = nameOf(o, x.sub); x.sub = o[2] && list.find(s => first('sub', s) === lowName(o[2])) || ''; x.brand = '';
  }
  if (!once) return;
  for (const c of Object.keys(cats)) for (const s of [...cats[c]]) { const o = find(c, s); if (!o) continue; cats[c] = cats[c].filter(x => x !== s); kept.add(o[0]); keepPlace(d, nameOf(o, s)); }
  for (const r of d.imports || []) for (const [c, i] of Object.entries(r.cats?.expense || {})) if (i?.subs) i.subs = i.subs.filter(s => !find(c, s));   // removing a CSV file must not take these away
  // one that was in the lists before and is missing now was deleted by the person, so it stays away
  if (!from) d.places = d.places.filter(p => { const o = OLD_COMPANIES.find(o => lowName(o[0]) === lowName(p.name)); return !o || !had[o[3]] || kept.has(o[0]); });
}

// ---------- the change from apps as shops to apps of their own ----------
// "Food, Kacchi at Foodi" becomes "Kacchi through Foodi", and WASA is now called Dhaka WASA. Entries are looked at every time, because a device with an older version can still send one.
const OLD_APPS = ['foodpanda','foodi','pathao','shohoz','bdtickets','gozayaan','sharetrip'], WASA = 'WASA', DHAKA = 'Dhaka WASA';
function splitApps(d, from) {
  const is = (a, b) => lowName(a) === lowName(b), list = d.places ||= [], spent = [...(d.tx || []).filter(t => t.type === 'expense'), ...(d.recurring || []).filter(r => r.type === 'expense'), ...(d.bills || [])];
  if (from < 8) { const old = list.find(p => is(p.name, WASA)); if (old) d.places = list.some(p => is(p.name, DHAKA)) ? list.filter(p => p !== old) : list.map(p => p === old ? { ...p, id: placeId(DHAKA), name: DHAKA } : p); }
  for (const [k, v] of Object.entries(d.was || {})) if (v === WASA && k.startsWith('shop|')) d.was = { ...d.was, [k]: DHAKA };
  if (!d.places.some(p => is(p.name, WASA))) for (const x of spent) if (is(x.shop, WASA)) x.shop = DHAKA;
  const was = d.was || {}, first = (kind, n) => { const k = kind + '|' + lowName(n); return lowName(Object.hasOwn(was, k) ? was[k] : n); };
  for (const x of spent) {
    const app = x.shop && first('shop', x.shop); if (!app || !OLD_APPS.includes(app) || (x.via && !is(x.via, x.shop))) continue;
    if (d.places.find(p => is(p.name, x.shop))?.group || (app === 'pathao' && OWN_WORK.some(c => is(c, first('cat', x.category))))) continue;
    x.via = x.shop; delete x.shop;
  }
}
// the shop and the app of an entry as they are saved; an app typed as a shop is still the app
function cleanWhere(v, old = {}) {
  if (v.shop && appFor(v.shop, v.category) && (!v.via || lowName(v.via) === lowName(v.shop))) { v.via = v.shop; v.shop = ''; }
  if (!v.shop) delete v.shop; else if (v.shop !== old.shop) keepPlace(db, v.shop);   // editing an old entry does not bring back a deleted shop
  if (!v.via) delete v.via; else if (v.via !== old.via && !places().some(p => lowName(p.name) === lowName(v.via))) { keepPlace(db, v.via); const p = places().at(-1); if (!storeOf(v.via)) { p.group = appGroup(v.category); p.cats = [v.category]; } }
  return v;
}
const appGroup = c => APP_GROUPS[['Transport','Vacation','Entertainment'].includes(baseCat(c)) ? 1 : 0];
const whereTag = t => t.shop || t.via ? `<small class="at-shop">${[t.shop && `${serviceOf(t.category) || isCompany(t.shop) ? 'with' : 'at'} ${shopTag(t.shop)}`, t.via && 'through ' + shopTag(t.via)].filter(Boolean).join(' · ')}</small>` : '';
const whereText = t => [t.shop, t.via && 'through ' + t.via].filter(Boolean).map(x => ' · ' + esc(x)).join('');

// ---------- choosing in a form ----------
// A list with pictures and a search box. The ordinary select stays underneath and holds the value.
// groups: [[heading, values]], show(value): its row, words(value): more words to search, add: a name typed in the search box can be used
function listPicker(select, { title, groups, show, words = () => '', none = '', add = false }) {
  const label = select.closest('[data-f]'); let b = label.nextElementSibling; if (!b?.classList.contains('brand')) { b = document.createElement('div'); b.className = 'brand'; label.after(b); }
  label.style.display = 'none'; b.hidden = false;
  const row = n => `<button type="button" data-brand="${esc(n)}">${show(n)}</button>`;
  b.innerHTML = `<span>${title}</span><button type="button" class="brand-now" aria-expanded="false"></button><div class="brand-box" hidden><input type="search" maxlength="40" placeholder="${add ? 'Search, or type a new one' : 'Search'}" aria-label="Search ${title.toLowerCase()}"><div class="brand-list">${row('')}${groups.map(([h, l]) => (h ? `<h4>${esc(h)}</h4>` : '') + l.map(row).join('')).join('')}${add ? '<button type="button" class="brand-add" hidden></button>' : ''}<p class="mute" hidden>${none}</p></div></div>`;
  const now = b.querySelector('.brand-now'), box = b.querySelector('.brand-box'), find = box.querySelector('input'), all = [...box.querySelectorAll('[data-brand]')], heads = [...box.querySelectorAll('h4')], more = box.querySelector('.brand-add');
  const paint = () => { now.innerHTML = show(select.value) + '<em>Change</em>'; };
  const filter = () => { const q = lowName(find.value); for (const x of all) x.hidden = !!q && !(x.textContent + ' ' + words(x.dataset.brand)).toLowerCase().includes(q); for (const h of heads) h.hidden = !!q;
    if (more) { more.hidden = !q || all.some(x => lowName(x.dataset.brand) === q); more.textContent = `+ Add "${find.value.trim()}"`; } box.querySelector('p').hidden = !none || all.some(x => !x.hidden); };
  const open = on => { box.hidden = !on; now.setAttribute('aria-expanded', on); if (on) { find.value = ''; filter(); b.scrollIntoView({ block: 'start' }); } };
  const choose = v => { select.value = v; paint(); open(false); now.focus(); select.dispatchEvent(new Event('change')); };
  now.onclick = () => open(box.hidden); find.oninput = filter; find.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (more && !more.hidden) more.click(); } };
  for (const x of all) x.onclick = () => choose(x.dataset.brand);
  if (more) more.onclick = () => { const n = placeNamed(find.value) || find.value.trim(); if (![...select.options].some(o => o.value === n)) select.add(new Option(n, n)); choose(n); };
  paint();
}
// a long list gets headings, with what the person buys most at the top
function itemList(category, list) {
  const g = GROUPS.expense[baseCat(category)]; if (!g || g.length < 2 || list.length < 20) return [['', list]];
  const n = {}; for (const t of db.tx) if (t.category === category && t.sub) n[t.sub] = (n[t.sub] || 0) + 1;
  const top = list.filter(s => n[s]).sort((a, b) => n[b] - n[a]).slice(0, 6), left = list.filter(s => !top.includes(s)), known = new Set(g.flatMap(([, l]) => l).map(lowName)), first = s => known.has(lowName(s)) ? lowName(s) : lowName(wasOf('sub', s) || s);
  return [['You buy most', top], ['Added by you', left.filter(s => !known.has(first(s)))], ...g.map(([h, l]) => { const names = l.map(lowName); return [h, left.filter(s => names.includes(first(s)))]; })].filter(([, l]) => l.length);
}
// items the chosen shop usually sells come first
function subPicker(select, shop = '', category = '') {
  const label = select.closest('[data-f]'), list = [...select.options].map(o => o.value).filter(Boolean), old = label.nextElementSibling;
  if (label.style.display === 'none' || !list.some(s => subLogo(s) || picOf(s) || emojiOf(s))) { if (old?.classList.contains('brand')) old.hidden = true; return; }
  const s = shop && sells(shop)[category], top = s ? list.filter(n => s.has(n)) : [], rest = list.filter(n => !top.includes(n));
  listPicker(select, { title: 'Subcategory', groups: top.length && rest.length ? [['Usually from ' + shop, top], ['Everything else', rest]] : itemList(category, list), words: subLogo, none: 'Not in the list. You can add it in Settings, under Categories.',
    show: n => { const l = subLogo(n); return `${l ? logoTile(l) : n ? tile(pick({ sub: n })) : '<span class="ico none"></span>'}<span>${esc(n || 'None')}</span>`; } });
}
// the "Where did you buy it?" box; when it does not fit it is switched off, so it is not saved
function shopPicker(select, on, category, sub) {
  const label = select.closest('[data-f]'), now = select.value; select.disabled = !on; label.style.display = 'none';
  if (!on) { const b = label.nextElementSibling; if (b?.classList.contains('brand')) b.hidden = true; return; }
  const groups = shopGroups(category, sub, now); select.innerHTML = opts([['', 'None'], ...names(groups.flatMap(([, l]) => l))], now);
  listPicker(select, { title: shopTitle(category, groups, sub) + ' (optional)', groups, add: true, words: n => (OTHER_NAMES[baseShop(n)] || []).join(' '), show: n => `${n ? shopTile(n) : '<span class="ico none"></span>'}<span>${esc(n || 'Not set')}</span>` });
}

// Directly, or through an app such as foodpanda or Shohoz. It is only asked where there is such an app.
function viaPicker(select, on, category, sub, old = '') {
  const label = select.closest('[data-f]'); let b = label.nextElementSibling; if (!b?.classList.contains('via-box')) { b = document.createElement('div'); b.className = 'via-box'; label.after(b); } label.style.display = 'none';
  const list = on ? appsFor(category, sub) : [], own = select.dataset.own === category + '|' + select.value ? select.value : ''; if (on) for (const n of [old, own]) if (n && !list.includes(n)) list.push(n);
  on = list.length > 0; select.disabled = !on; b.hidden = !on; if (!on) { b.innerHTML = select.value = ''; return; }
  const now = list.includes(select.value) ? select.value : ''; select.innerHTML = opts([['', 'Directly'], ...names(list)], now);
  const buy = appGroup(category) === APP_GROUPS[1], title = buy ? 'How did you buy it?' : 'How did you order it?';
  b.innerHTML = `<span>${title}</span><div class="choices" role="group" aria-label="${title}"><button type="button" data-via="">Directly</button>${list.map(n => `<button type="button" data-via="${esc(n)}">${shopTile(n)}${esc(n)}</button>`).join('')}<button type="button" class="via-new">+ Another app</button></div><input maxlength="40" placeholder="Name of the app" aria-label="Name of the app" hidden>`;
  const type = b.querySelector('input'), all = [...b.querySelectorAll('[data-via]')], paint = () => { for (const x of all) x.setAttribute('aria-pressed', type.hidden && x.dataset.via === select.value); };
  for (const x of all) x.onclick = () => { type.hidden = true; select.value = x.dataset.via; paint(); };
  b.querySelector('.via-new').onclick = () => { type.hidden = false; type.value = select.value = ''; paint(); type.focus(); };
  type.oninput = () => { const n = placeNamed(type.value) || type.value.trim(); if (![...select.options].some(o => o.value === n)) select.add(new Option(n, n)); select.value = n; select.dataset.own = category + '|' + n; };
  type.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
  paint();
}

// ---------- Settings > Shops ----------
const cross = (act, id, what) => `<button type="button" class="chip-x" data-act="${act}" data-id="${esc(id)}" title="Delete ${esc(what)}" aria-label="Delete ${esc(what)}">×</button>`;
const goneShops = () => readyPlaces().filter(r => !places().some(p => lowName(p.name) === lowName(r.name) || lowName(baseShop(p.name)) === lowName(r.name)));
function shopsPage() {
  const groups = {}; for (const p of places()) (groups[groupOf(p)] ||= []).push(p);
  const gone = goneShops().length;
  return `<div class="card">${undoBox()}<div class="row set-head"><h3>Shops and companies (${places().length})</h3>${btn('add-shop', '+ Shop')}</div><p class="mute">Where you buy things, and who gives you a service. You choose one in an entry, after what you paid for. Every shop works with every category; the ones named here are only listed first. A company, such as DESCO, is offered only for what it gives. An app under Delivery apps or Ticket platforms is asked for on its own: ordered directly, or through the app. Press Edit to change its name, its group or what it sells. A new name changes in past entries too; deleting a shop does not change them.</p>${gone ? btn('back-shops', `Bring back ${gone} deleted shop${gone === 1 ? '' : 's'}`, '', 'link') : ''}
    ${groupList().filter(g => groups[g]).map(g => `<h4 class="shop-head">${esc(g)}</h4><div class="shops">${groups[g].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<div class="shop">${shopTile(p.name)}<div><b>${esc(p.name)}</b><small>${esc(soldBy(p).join(', ') || 'Anything')}</small></div>${btn('edit-shop', 'Edit', p.id, 'link')}${cross('del-shop', p.id, p.name)}</div>`).join('')}</div>`).join('')}</div>`;
}
const usedBy = f => { const n = [...db.tx, ...db.recurring, ...db.bills].filter(f).length; return n ? `\n\n${n} ${n === 1 ? 'entry uses' : 'entries use'} it and will keep the name.` : ''; };
document.addEventListener('click', e => {
  const b = e.target.closest('button'), act = b?.dataset.act; if (!act || isLocked) return; const id = b.dataset.id;
  const what = on => ({ name: 'cats', label: 'What does it sell? Tick all that fit', many: Object.keys(db.cats.expense), value: on, note: 'Nothing ticked means different things. Any shop still works with any category.' });
  // ticked categories in the order they had, because the first one is chosen in a new entry
  const inOrder = (now, was) => [...was.filter(c => now.includes(c)), ...now.filter(c => !was.includes(c))];
  const where = on => [{ name: 'group', label: 'Where to put it', options: [...names(groupList()), [NEW_GROUP, '+ A new group']], value: on }, { name: 'newGroup', label: 'Name of the new group', length: 30, optional: true }];
  // the chosen group, or '' when a new one has no name
  const chosen = v => v.group !== NEW_GROUP ? v.group : groupList().find(g => lowName(g) === lowName(v.newGroup)) || v.newGroup.trim();
  // shows the box for a new group; for a new shop it also ticks what such shops sell, until the person ticks something
  const wireGroup = fill => { const f = $('#form'), g = f.elements.group, name = f.elements.newGroup, ticks = [...f.querySelectorAll('[name=cats]')]; let mine = !fill;
    const show = () => { const on = g.value === NEW_GROUP; name.closest('label').style.display = on ? '' : 'none'; name.required = on; if (!mine) { const l = usualIn(g.value); for (const t of ticks) t.checked = l.includes(t.value); } };
    for (const t of ticks) t.addEventListener('change', () => { mine = true; }); g.addEventListener('change', () => { show(); if (g.value === NEW_GROUP) name.focus(); }); show(); };
  if (act === 'add-shop') { ask('New shop', [{ name: 'name', label: 'Shop name', length: 40 }, ...where(OWN_SHOPS), what([])], v => {
    const n = v.name.trim(); if (!n) return 'Type the name of the shop.'; if (places().some(p => lowName(p.name) === lowName(n))) return 'This shop is already in the list.';
    const g = chosen(v); if (!g) return 'Type the name of the new group.';
    keepPlace(db, STORE.get(lowName(n))?.name || n); const p = places().at(-1); if (v.cats.length) p.cats = v.cats; if (g !== OWN_SHOPS) putIn(p, g); }); wireGroup(true); }
  if (act === 'edit-shop') { const p = places().find(p => p.id === id), had = p && soldBy(p); if (p) { ask('Edit shop', [{ name: 'name', label: 'Shop name', value: p.name, length: 40 }, ...where(groupOf(p)), what(had)], v => {
    const n = v.name.trim(), other = places().find(x => x !== p && lowName(x.name) === lowName(n)); if (!n) return 'Type the name of the shop.';
    const g = chosen(v); if (!g) return 'Type the name of the new group.'; const cats = inOrder(v.cats, had); if (other && !joinAsk(p.name, other.name)) return true;
    const before = JSON.stringify(db); if (!Sync.same(cats, had)) p.cats = cats; putIn(p, g); if (n !== p.name) rename({ kind: 'shop', from: p.name, to: other ? other.name : n }, before); }); wireGroup(false); } }
  if (act === 'edit-sub') { const [type, c, ...rest] = id.split('|'), s = rest.join('|'), list = db.cats[type]?.[c]; if (list?.includes(s)) ask(`Edit item in ${esc(c)}`, [{ name: 'name', label: 'Name', value: s, length: 40 }], v => {
    const n = v.name.trim(), other = list.find(x => x !== s && lowName(x) === lowName(n)); if (!n) return 'Type a name.'; if (n === s) return;
    if (other && !joinAsk(s, other)) return true; rename({ kind: 'sub', type, cat: c, from: s, to: other || n }); }); }
  if (act === 'edit-cat') { const [type, c] = id.split('|'), all = db.cats[type]; if (all && Object.hasOwn(all, c)) ask('Edit category', [{ name: 'name', label: 'Name', value: c, length: 40 }], v => {
    const n = v.name.trim(), other = Object.keys(all).find(x => x !== c && lowName(x) === lowName(n)); if (!n || n in {} || n.includes('|') || (!other && type === 'expense' && [OLD_LOAN, OLD_GIFTS].some(o => lowName(o) === lowName(n)))) return 'Choose a different name.'; if (n === c) return;
    if (other && !joinAsk(c, other)) return true; rename({ kind: 'cat', type, from: c, to: other || n }); }); }
  if (act === 'undo-name' && undoBox()) { db = JSON.parse(lastChange.before); lastChange = null; commit(); }
  if (act === 'del-shop') { const p = places().find(p => p.id === id); if (p && sure(`Delete the shop ${p.name}?${usedBy(t => t.shop === p.name || t.via === p.name)}`)) { db.places = places().filter(x => x !== p); commit(); } }
  if (act === 'back-shops') { for (const p of goneShops()) keepPlace(db, p.name); commit(); }
  if (act === 'del-sub') { const [type, c, ...rest] = id.split('|'), s = rest.join('|'); if (db.cats[type]?.[c]?.includes(s) && sure(`Delete ${s} from ${c}?${usedBy(t => t.category === c && t.sub === s && (!t.type || t.type === type))}`)) { db.cats[type][c] = db.cats[type][c].filter(x => x !== s); commit(); } }
});
