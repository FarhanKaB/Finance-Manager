'use strict';
// Every ready-made category with its items, in groups. One item, one name: never two joined together.
// The small picture in front is used until there is a picture file with the item's name in icons/sketch, such as fish.svg.
const EXPENSE_ITEMS = {
  Food:{
    General:['Groceries'],
    Meals:['🍳 Breakfast','🍱 Lunch','🍽️ Dinner','🍔 Fast food','🍔 Burger','🍕 Pizza','🍗 Fried chicken','🥪 Sandwich','🌯 Shawarma','🍢 Kebab','🍗 Grilled chicken','🍛 Biryani','🍛 Kacchi','🍛 Tehari','🍲 Khichuri','🫓 Paratha','🍜 Noodles','🍝 Pasta','🍲 Soup','🥟 Momo'],
    'Street food':['🧆 Fuchka','🥣 Chotpoti','🥜 Jhalmuri','🥟 Shingara','🥟 Samosa','🫓 Puri','🥞 Pitha'],
    'Rice, dal, flour':['🍚 Rice','🍚 Puffed rice','🥣 Flattened rice','🍲 Dal','🫘 Chickpeas','🌾 Atta','🥞 Maida','🌾 Semolina','🍜 Vermicelli'],
    'Oil, spices':['🌻 Oil','🌻 Mustard oil','🧈 Ghee','🌶️ Spices','🧂 Salt','🍬 Sugar','🟤 Molasses','🍯 Honey','🥫 Sauce','🥒 Pickle'],
    'Fish, meat, eggs':['🐟 Fish','🐟 Dried fish','🦐 Shrimp','🥩 Beef','🍖 Mutton','🍗 Chicken','🦆 Duck','🥚 Eggs'],
    'Vegetables, fruits':['🥦 Vegetables','🥬 Leafy greens','🥔 Potato','🧅 Onion','🧄 Garlic','🫚 Ginger','🌶️ Green chilli','🍅 Tomato','🍋 Lemon','🍎 Fruits','🌴 Dates','🥜 Nuts'],
    'Milk, bakery':['🥛 Milk','🥛 Powdered milk','🥣 Yogurt','🧀 Cheese','🧈 Butter','🍞 Bread','🍪 Biscuits','🍰 Cake','🥐 Pastry'],
    Drinks:['🍵 Tea','☕ Coffee','💧 Drinking water','🥤 Soft drinks','🧃 Juice','🥛 Lassi','🥛 Borhani','⚡ Energy drinks','🥥 Coconut water'],
    'Snacks, sweets':['🍿 Snacks','🍟 Chips','🥨 Chanachur','🍫 Chocolate','🍡 Sweets','🍨 Ice cream','🍜 Instant noodles','🥣 Cereal'],
    Other:['🍼 Baby food','🧊 Frozen food']
  },
  'House rent':{ '':['🏠 Flat rent','🛏️ Room rent','🛏️ Mess rent','🏫 Hostel rent','🏢 Building service charge','🚗 Garage rent','🔑 Advance rent'] },
  Transport:{ '':['🛺 Auto rickshaw','🚐 Leguna','🚐 Microbus','⛴️ Ferry','🚤 Boat','🛵 Ride share','🚗 Car rental','🚚 House moving','🔧 Vehicle servicing','🛠️ Vehicle repair','🛞 Tyres','🛢️ Engine oil','🧽 Car wash','🪪 Driving licence','📄 Vehicle registration','🚨 Traffic fine'] },
  Utilities:{ '':['🔥 Gas cylinder','📺 Cable TV','🗑️ Garbage bill','🔌 Generator bill','☎️ Telephone bill'] },
  Internet:{ '':['📶 Broadband bill','📱 Mobile data','📡 Router'] },
  'Mobile recharge':{ '':['📞 Minute pack','💬 SMS pack','💳 New SIM card'] },
  Education:{ '':['🏫 School fee','🏫 College fee','🎓 University fee','📝 Admission fee','📝 Exam fee','🧑‍🏫 Coaching fee','🧑‍🏫 Private tutor','💻 Online course','🛠️ Skill training','🕌 Religious lessons','📚 Textbooks','📓 Notebooks','🖨️ Photocopy','👔 School uniform','🎒 School bag','🚌 School transport','🛏️ Hostel fee'] },
  Health:{ '':['💊 Medicine','🩺 Doctor','🧪 Medical tests','🏥 Hospital','🩹 Surgery','🦷 Dentist','👁️ Eye doctor','👓 Glasses','💉 Vaccine','🧘 Physiotherapy','🧠 Counselling','🚑 Ambulance','🍊 Vitamins','🌡️ Medical equipment','🤰 Pregnancy care','🏋️ Gym'] },
  Shopping:{
    Clothes:['👕 Clothes','👔 Shirt','👕 T-shirt','👖 Trousers','🥻 Panjabi','🥻 Saree','👗 Salwar kameez','👗 Kurti','🧕 Hijab','🧕 Burqa','🩳 Lungi','🩲 Underwear','🧦 Socks','🧥 Winter clothes','🧵 Fabric','✂️ Tailoring'],
    'Shoes, bags':['👟 Shoes','🩴 Sandals','👜 Bags','👛 Wallet','🥋 Belt','👓 Accessories','🕶️ Sunglasses','☂️ Umbrella','💍 Jewellery','🪙 Gold','⌚ Watches'],
    Beauty:['💄 Cosmetics','🌸 Perfume'],
    Electronics:['📺 Electronics','📺 Television','🧊 Refrigerator','❄️ Air conditioner','🌀 Fan','🫧 Washing machine','🍞 Oven','👔 Iron','💡 Light bulbs','🔋 Batteries','🔋 IPS','📱 Mobile phones','🔌 Phone accessories','💻 Laptop','🖥️ Computer','🖨️ Printer','📷 Camera','🎧 Headphones','🎧 Gadgets'],
    Home:['🛋️ Furniture','🛏️ Bedding','🪟 Curtains','🟫 Carpet','🍳 Kitchen items','🍽️ Crockery','🧹 Household items','🧼 Cleaning supplies','🫧 Detergent','🧻 Tissue','🦟 Mosquito repellent','🖼️ Home decoration','🪴 Plants'],
    Other:['📚 Books','✏️ Stationery','🧸 Toys','🏏 Sports items','🎸 Musical instruments','📦 Delivery charge']
  },
  'Personal care':{ '':['💇 Haircut','🪒 Shave','💇 Hair treatment','🧖 Facial','🧼 Soap','🧴 Shampoo','🧴 Hair oil','🪥 Toothpaste','🪥 Toothbrush','🧴 Skin care','🌸 Deodorant','🪒 Shaving items','🩸 Sanitary pads','🧺 Laundry'] },
  Children:{ '':['👶 Diapers','🍼 Baby items','👕 Children\'s clothes','🪙 Pocket money','🏠 Daycare','🧑‍🍼 Babysitter','🎨 Activities'] },
  'Family support':{ '':['👵 Parents','💑 Spouse','🧑‍🤝‍🧑 Brother','🧑‍🤝‍🧑 Sister','👪 Relatives','👵 In-laws'] },
  'Household help':{ '':['🧹 House maid','🧑‍🍳 Cook','🚘 Driver','💂 Security guard','🏢 Caretaker','🧑‍🌾 Gardener'] },
  Entertainment:{ '':['🎟️ Movie ticket','🎤 Concert','🎡 Theme park','🏟️ Sports ticket','🏛️ Museum','🧺 Picnic','👥 Hanging out','🎨 Hobby items','🏸 Sports club'] },
  Festivals:{ '':['🌙 Eid shopping','🐄 Qurbani animal','🌙 Iftar','🪔 Puja','🎊 Pohela Boishakh','🎄 Christmas','🎂 Birthday party','💒 Wedding','🎈 Decoration'] },
  Gifts:{ '':['💝 Wedding gift','🎁 Birthday gift','🎁 Eid gift','🧧 Eid salami','💐 Anniversary gift','🍼 Baby gift','💐 Flowers'] },
  Donations:{ '':['🕌 Mosque','📖 Madrasa','🧒 Orphanage','🤲 Poor people','⛑️ Disaster relief','💚 Charity','🛕 Temple'] },
  Zakat:{ '':['🌙 Fitra','💰 Zakat on savings','🪙 Zakat on gold','🌾 Ushr'] },
  Vacation:{ '':['🏨 Hotel','🏖️ Resort','🧳 Tour package','✈️ Plane ticket','🚌 Bus ticket','🚆 Train ticket','🎟️ Entry ticket','🛂 Tourist visa','🎁 Souvenirs','🕋 Umrah','🕋 Hajj'] },
  'Home maintenance':{ '':['🚰 Plumber','⚡ Electrician','🪚 Carpenter','🧱 Mason','🎨 Painting','🔧 Appliance repair','❄️ AC servicing','🚿 Water tank cleaning','🐜 Pest control','🔩 Hardware items','🧰 Tools','🔐 Lock'] },
  Instalments:{ '':['🏠 Home loan','🚗 Car loan','👤 Personal loan','🎓 Education loan','💼 Business loan','📱 Phone EMI','📺 Appliance EMI','💳 Credit card EMI'] },
  Insurance:{ '':['🛡️ Life insurance','🏥 Health insurance','🚗 Vehicle insurance','✈️ Travel insurance','🏠 Property insurance'] },
  Tax:{ '':['🧾 Income tax','🏘️ Holding tax','🗺️ Land tax','🚗 Vehicle tax','🧾 VAT'] },
  'Government fees':{ '':['🛂 Passport','🛂 Visa fee','🪪 National ID','📄 Birth certificate','🏪 Trade licence','⚖️ Court fee','⚖️ Lawyer','📜 Notary','🚨 Fine'] },
  Pets:{ '':['🐟 Pet food','🩺 Vet','💊 Pet medicine','🐾 Pet items'] },
  'Bank charges':{ '':['💸 Cash out fee','💸 Send money fee','🏧 ATM fee','💬 SMS fee','📔 Cheque book fee','⏰ Late fee','📈 Card interest','📈 Loan interest'] },
  Games:{ '':['🔥 Free Fire','⚽ eFootball','⚽ EA Sports FC','🧱 Roblox','⛏️ Minecraft','🎮 Steam','🎮 PlayStation','🎮 Xbox','🎮 Gaming equipment'] },
  Subscriptions:{ '':['☁️ iCloud','☁️ Google One','📊 Microsoft 365','🎨 Canva','🎬 Bongo','🎬 Toffee','📰 Newspaper','🌐 Domain name','🌐 Web hosting','🔒 VPN','🤖 AI tools'] },
  Other:{ '':['❓ Lost money','🚚 Courier','🖨️ Printing','🧾 Service fee'] }
};
const INCOME_ITEMS = {
  Salary:{ '':['💼 Monthly salary','🎉 Festival bonus','🏆 Performance bonus','⏱️ Overtime','🚌 Allowance','📈 Commission','🧾 Arrears','🏦 Provident fund','🎖️ Gratuity'] },
  Business:{ '':['🛒 Product sales','🛠️ Service income','🤝 Profit share'] },
  Freelancing:{ '':['💻 Upwork','💻 Fiverr','🧑‍💼 Direct client','🎨 Design work','📹 Content creation'] },
  Tuition:{ '':['🧑‍🏫 Home tuition','🏫 Coaching class','💻 Online class'] },
  'House rent':{ '':['🏠 Flat rent','🏪 Shop rent','🚗 Garage rent','🔑 Advance rent'] },
  Investment:{ '':['📈 Dividend','📊 Share sale','📊 Mutual fund','🪙 Gold sale','🗺️ Land sale'] },
  Interest:{ '':['🏦 Bank interest','🔒 FDR interest','📅 DPS interest','📜 Sanchayapatra'] },
  Remittance:{ '':['🌍 Family abroad','🎁 Remittance bonus'] },
  Pension:{ '':['👴 Monthly pension'] },
  Farming:{ '':['🌾 Crops','🐄 Cattle','🐟 Fish farm','🐔 Poultry'] },
  'Other income':{ '':['🎁 Money gift','🧧 Eid salami','🪙 Pocket money','🎓 Scholarship','↩️ Refund','💳 Cashback','🏆 Prize','🏷️ Sold old items','🛡️ Insurance claim','🧾 Tax refund'] }
};
const CATEGORY_EMOJI = {'🧴':'Personal care','🧒':'Children','👪':'Family support','🧹':'Household help','🎉':'Festivals','🛡️':'Insurance','🏛️':'Government fees','🐾':'Pets','🤲':'Donations','🌍':'Remittance','👴':'Pension','🌾':'Farming','🧑‍🏫':'Tuition'};
const EMOJI = {};   // by the item's name: { fish:'🐟' }
const itemGroups = all => Object.fromEntries(Object.entries(all).map(([c, g]) => [c, Object.entries(g).map(([h, l]) => [h, l.map(x => { const i = x.search(/\p{L}/u), n = x.slice(i); if (i > 0) EMOJI[slug(n)] ??= x.slice(0, i).trim(); return n; })])]));
const GROUPS = { expense:itemGroups(EXPENSE_ITEMS), income:itemGroups(INCOME_ITEMS) };
for (const [e, n] of Object.entries(CATEGORY_EMOJI)) EMOJI[slug(n)] ??= e;
const ITEMS = Object.fromEntries(Object.entries(GROUPS).map(([type, cats]) => [type, Object.fromEntries(Object.entries(cats).map(([c, g]) => [c, g.flatMap(([, l]) => l)]))]));
const inGroup = (c, h) => GROUPS.expense[c].find(g => g[0] === h)[1];

// ---------- adding them to the person's own lists ----------
// Once for each set of data. What was in the lists before (V2) and is missing now was deleted by the person, so it stays away.
const LIST_VERSION = 9, OUT_SHOPS = ['Hajir Biryani','Nanna Biryani','Square Hospital','United Hospital'], OLD_LOAN = 'Loan / DPS EMI', NEW_CATS = { expense:['Personal care','Children','Family support','Household help','Entertainment','Festivals','Insurance','Government fees','Pets'], income:['Freelancing','Tuition','Remittance','Pension','Farming'] };
const V2 = { Food:['Groceries','Rice','Dal','Atta','Maida','Oil','Spices','Salt','Sugar','Fish','Beef','Mutton','Chicken','Eggs','Vegetables','Potato','Onion','Fruits','Milk','Yogurt','Cheese','Bread','Biscuits','Tea','Coffee','Drinking water','Soft drinks','Juice','Snacks','Sweets','Ice cream','Baby food','Frozen food'],
  Shopping:['Clothes','Shoes','Bags','Accessories','Jewellery','Watches','Cosmetics','Electronics','Mobile phones','Gadgets','Furniture','Kitchen items','Household items','Books','Stationery','Toys'], Health:['Medicine','Doctor','Medical tests','Hospital'] };
// not things that are bought, or already a category of their own; entries that use one keep the name
const NOT_ITEMS = { Food:['Eating out','Food delivery'], Utilities:['Internet','Mobile'] };
function addItems(d, from) {
  const lo = t => String(t || '').trim().toLowerCase(), key = (o, n) => Object.keys(o).find(c => lo(c) === lo(n)), rename = (o, a, b) => { if (o && Object.hasOwn(o, a)) { o[b] ??= o[a]; delete o[a]; } };
  // a device with an older version can still send the old name, so this is looked at every time
  const spent = [...(d.tx || []), ...(d.recurring || []), ...(d.bills || [])].filter(x => x.category === OLD_LOAN && x.type !== 'income');
  if (from < 5 && Object.hasOwn(d.cats.expense, OLD_LOAN)) {
    const to = key(d.cats.expense, 'Instalments') || 'Instalments', next = {}, was = d.cats.expense;
    for (const [c, subs] of Object.entries(was)) { const n = c === OLD_LOAN ? to : c; next[n] = [...new Set([...(next[n] || []), ...subs])]; }
    d.cats.expense = next;
    if (Object.hasOwn(d.budgets, OLD_LOAN)) { d.budgets[to] = Math.round(((d.budgets[to] || 0) + d.budgets[OLD_LOAN]) * 100) / 100; delete d.budgets[OLD_LOAN]; }
    for (const r of d.imports || []) { rename(r.cats?.expense, OLD_LOAN, to); rename(r.budgets, OLD_LOAN, to); }
  }
  const loan = key(d.cats.expense, 'Instalments'); if (loan && !Object.hasOwn(d.cats.expense, OLD_LOAN)) for (const x of spent) x.category = loan;
  if (from >= LIST_VERSION) return;
  d.items = LIST_VERSION;
  // version 6: ready-made shops that were taken out again; entries that use one keep the name
  if (from > 2 && from < 6 && d.places) d.places = d.places.filter(p => !OUT_SHOPS.some(n => lo(n) === lo(p.name)));
  // version 9: Hanif and Ena went out and Dhaka Transport came in
  if (from === 8 && d.places) d.places = d.places.filter(p => !['hanif','ena'].includes(lo(p.name)) || p.cats || p.group);
  if (from) for (const n of from === 8 ? ['Dhaka Transport'] : NEW_COMPANIES) keepPlace(d, n);   // version 8
  if (from > 4) return;
  // version 5: Pathao is used for rides, food, shopping and parcels, so it is a shop and no longer an item of Transport
  const road = key(d.cats.expense, 'Transport');
  if (road) {
    const l = d.cats.expense[road]; if (l.some(s => lo(s) === 'pathao')) keepPlace(d, 'Pathao');
    d.cats.expense[road] = [...l.filter(s => lo(s) !== 'pathao'), ...(l.some(s => lo(s) === 'car rental') ? [] : ['Car rental'])];
  }
  // version 4 only moved two places out of the items, so nothing else is looked at again
  if (from >= 3) {
    if (from > 3) return; const c = key(d.cats.expense, 'Personal care'), out = ['salon', 'beauty parlour']; keepPlace(d, 'Beauty parlour');
    if (c && d.cats.expense[c].some(s => out.includes(lo(s)))) d.cats.expense[c] = [...new Set([...d.cats.expense[c].filter(s => !out.includes(lo(s))), 'Shave', 'Hair treatment'])];
    return;
  }
  for (const [type, lists] of Object.entries(ITEMS)) {
    const cats = d.cats[type];
    for (const n of NEW_CATS[type]) if (!key(cats, n)) cats[n] = [];
    for (const [g, items] of Object.entries(lists)) {
      const c = key(cats, g); if (!c) continue;
      const out = type === 'expense' ? (NOT_ITEMS[g] || []).map(lo) : [], had = cats[c].filter(s => !out.includes(lo(s))), gone = from && type === 'expense' ? (V2[g] || []).filter(i => !had.some(h => lo(h) === lo(i))) : [];
      const all = items.filter(i => !gone.includes(i)), mine = had.filter(h => !items.some(i => lo(i) === lo(h))), ready = all.map(i => had.find(h => lo(h) === lo(i)) || i);
      cats[c] = V2[g] && type === 'expense' ? [...ready, ...mine] : [...mine, ...ready];
      for (const r of d.imports || []) { const i = r.cats?.[type]?.[c]; if (i) { i.added = false; if (i.subs) i.subs = i.subs.filter(s => !items.some(n => lo(n) === lo(s))); } }   // removing a CSV file must not take these away
    }
    for (const n of ['Other', 'Other income']) if (Object.hasOwn(cats, n)) { const l = cats[n]; delete cats[n]; cats[n] = l; }   // the last choice stays last
  }
  for (const n of NEW_SHOPS) if (from) keepPlace(d, n);
}
