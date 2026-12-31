'use strict';
const LOGO_FILES = ["aarong.png", "ab-bank.png", "agora.png", "agrani-bank.png", "air-astra.svg", "airtel.png", "akhtar.png", "al-arafah-bank.png", "aliexpress.svg", "amazon.svg", "amber-it.png", "anjans.png", "antaranga.png", "apex.png", "arogga.svg", "artisan.png", "bangladesh-finance.png", "bangladesh-railway.svg", "banglalink.png", "banglashoppers.svg", "bank-asia.png", "bata.svg", "batighar.webp", "bay.png", "bdcom.png", "bdtickets.png", "best-electronics.png", "bfc.png", "bikroy.svg", "biman.png", "birdem.png", "bishwo-rang.webp", "bkash.png", "blockbuster-cinemas.png", "blucheez.svg", "bpdb.svg", "brac-bank.png", "brothers.webp", "brtc.png", "burger-king.svg", "butcher.svg", "call-of-duty.png", "canva.svg", "carnival.png", "cats-eye.png", "chaldal.png", "chatgpt.png", "chattogram-wasa.png", "chillox.png", "chorki.png", "circle-network.png", "city-bank.png", "clash-of-clans.png", "clash-royale.png", "coopers.png", "cp-five-star.png", "crimson-cup.png", "daily-shopping.png", "daraz.png", "dbbl.png", "dbh.png", "desco.png", "desh-travels.png", "deshal.svg", "dhaka-bank.png", "dhaka-metro.svg", "dhaka-transport.png", "disney-plus.png", "dominos-pizza.svg", "dorjibari.jpg", "dot-internet.png", "dpdc.png", "ea-sports-fc.svg", "easy-fashion.png", "ebl.png", "ecstasy.png", "efootball.svg", "esquire-electronics.ico", "evercare-hospital.png", "exim-bank.png", "facebook-shop.svg", "fate-grand-order.png", "fiverr.svg", "foodi.png", "foodpanda.png", "fortnite.png", "free-fire.svg", "genshin.png", "gentle-park.png", "gloria-jeans-coffees.png", "google-one.svg", "gozayaan.svg", "grameenphone.png", "green-line.png", "hatil.svg", "herfy.png", "hoichoi.png", "ibn-sina.png", "icc.png", "icloud.svg", "idlc.png", "ific-bank.png", "illiyeen.svg", "infinity.webp", "ipdc.png", "islami-bank.png", "islamic-finance.png", "jalalabad-gas.png", "jamuna-bank.png", "jamuna-electronics.png", "janata-bank.png", "kacchi-bhai.jpg", "kacha-bazar.svg", "karnaphuli-gas.png", "kay-kraft.png", "kfc.svg", "khulna-wasa.png", "ks-network.png", "labaid.png", "lankabangla.png", "lavender.png", "lazz-pharma.png", "le-reve.ico", "league-of-legends.png", "link3.png", "local-bakery.svg", "local-market.svg", "local-pharmacy.svg", "local-restaurant.svg", "local-shop.svg", "lotto.svg", "lubnan.png", "madchef.png", "mastercard.svg", "medeasy.png", "meena-bazar.ico", "microsoft-365.svg", "midas.png", "minecraft.png", "miniso.svg", "minister.png", "mlbb.png", "mobile-shop.svg", "mr-baker.png", "mtb.png", "nagad.png", "nandos.svg", "national-housing.png", "navana.svg", "ncc-bank.png", "nesco.svg", "netflix.png", "north-end-coffee.png", "novoair.png", "one-bank.png", "othoba.svg", "otobi.svg", "palli-bidyut.png", "pashchimanchal-gas.png", "pathao.png", "pickaboo.svg", "pizza-hut.svg", "playstation.svg", "popular-diagnostic.webp", "premium-sweets.png", "prime-bank.png", "prime-video.png", "prince-bazar.png", "pubali-bank.png", "pubg-mobile.png", "pubg-pc.png", "rajshahi-wasa.png", "rang-bangladesh.png", "rangs.png", "regal.svg", "rfl-best-buy.png", "richman.png", "robi.png", "roblox.svg", "rocket.png", "rokomari.svg", "rupali-bank.png", "ryans.svg", "sailor.png", "saintmartin.png", "salam.png", "samsung.svg", "sara-lifestyle.ico", "secret-recipe.png", "shahjalal-bank.png", "shajgoj.png", "sharetrip.svg", "shohagh.png", "shohoz.png", "shwapno.png", "shyamoli.png", "singer.svg", "sketch/accessories.svg", "sketch/activities.svg", "sketch/advance-rent.svg", "sketch/ai-tools.svg", "sketch/air-conditioner.svg", "sketch/ambulance.svg", "sketch/appliance-repair.svg", "sketch/atm-fee.svg", "sketch/atta.svg", "sketch/baby-food.svg", "sketch/baby-items.svg", "sketch/babysitter.svg", "sketch/bags.svg", "sketch/batteries.svg", "sketch/bedding.svg", "sketch/beef.svg", "sketch/belt.svg", "sketch/bicycle.svg", "sketch/birth-certificate.svg", "sketch/birthday-party.svg", "sketch/biscuits.svg", "sketch/boat.svg", "sketch/books.svg", "sketch/bread.svg", "sketch/breakfast.svg", "sketch/building-service-charge.svg", "sketch/burger.svg", "sketch/bus.svg", "sketch/business.svg", "sketch/butter.svg", "sketch/cake.svg", "sketch/camera.svg", "sketch/car-loan.svg", "sketch/car-wash.svg", "sketch/car.svg", "sketch/caretaker.svg", "sketch/carpenter.svg", "sketch/cash-out-fee.svg", "sketch/cash.svg", "sketch/cashback.svg", "sketch/cheese.svg", "sketch/cheque-book-fee.svg", "sketch/chicken.svg", "sketch/children-s-clothes.svg", "sketch/children.svg", "sketch/chips.svg", "sketch/chocolate.svg", "sketch/chotpoti.svg", "sketch/christmas.svg", "sketch/cleaning-supplies.svg", "sketch/clothes.svg", "sketch/cng.svg", "sketch/coaching-fee.svg", "sketch/coconut-water.svg", "sketch/coffee.svg", "sketch/computer.svg", "sketch/concert.svg", "sketch/cook.svg", "sketch/cosmetics.svg", "sketch/counselling.svg", "sketch/court-fee.svg", "sketch/credit-card-emi.svg", "sketch/crockery.svg", "sketch/curtains.svg", "sketch/dal.svg", "sketch/daycare.svg", "sketch/decoration.svg", "sketch/delivery-charge.svg", "sketch/dentist.svg", "sketch/design-work.svg", "sketch/detergent.svg", "sketch/disaster-relief.svg", "sketch/dividend.svg", "sketch/doctor.svg", "sketch/domain-name.svg", "sketch/donations.svg", "sketch/drinking-water.svg", "sketch/driver.svg", "sketch/driving-licence.svg", "sketch/duck.svg", "sketch/eating-out.svg", "sketch/education.svg", "sketch/eggs.svg", "sketch/eid-salami.svg", "sketch/eid-shopping.svg", "sketch/electrician.svg", "sketch/electricity.svg", "sketch/electronics.svg", "sketch/energy-drinks.svg", "sketch/engine-oil.svg", "sketch/entertainment.svg", "sketch/entry-ticket.svg", "sketch/exam-fee.svg", "sketch/facial.svg", "sketch/family-support.svg", "sketch/fan.svg", "sketch/farming.svg", "sketch/fast-food.svg", "sketch/ferry.svg", "sketch/festivals.svg", "sketch/fish.svg", "sketch/flight.svg", "sketch/flowers.svg", "sketch/food.svg", "sketch/freelance.svg", "sketch/fried-chicken.svg", "sketch/frozen-food.svg", "sketch/fruits.svg", "sketch/fuel.svg", "sketch/furniture.svg", "sketch/gadgets.svg", "sketch/games.svg", "sketch/gaming-equipment.svg", "sketch/garage-rent.svg", "sketch/garbage-bill.svg", "sketch/garlic.svg", "sketch/gas.svg", "sketch/generator-bill.svg", "sketch/gifts-donations.svg", "sketch/glasses.svg", "sketch/gold.svg", "sketch/government-fees.svg", "sketch/groceries.svg", "sketch/gym.svg", "sketch/haircut.svg", "sketch/hardware-items.svg", "sketch/headphones.svg", "sketch/health-insurance.svg", "sketch/health.svg", "sketch/hijab.svg", "sketch/home-decoration.svg", "sketch/home-loan.svg", "sketch/home-maintenance.svg", "sketch/honey.svg", "sketch/hospital.svg", "sketch/hotel.svg", "sketch/house-maid.svg", "sketch/house-rent.svg", "sketch/household-items.svg", "sketch/ice-cream.svg", "sketch/iftar.svg", "sketch/insurance.svg", "sketch/interest.svg", "sketch/internet.svg", "sketch/investment.svg", "sketch/iron.svg", "sketch/jewellery.svg", "sketch/juice.svg", "sketch/kebab.svg", "sketch/kitchen-items.svg", "sketch/laptop.svg", "sketch/lassi.svg", "sketch/late-fee.svg", "sketch/launch.svg", "sketch/lawyer.svg", "sketch/leafy-greens.svg", "sketch/lemon.svg", "sketch/life-insurance.svg", "sketch/light-bulbs.svg", "sketch/loan-dps-emi.svg", "sketch/lock.svg", "sketch/lost-money.svg", "sketch/lunch.svg", "sketch/maida.svg", "sketch/mason.svg", "sketch/medical-equipment.svg", "sketch/medical-tests.svg", "sketch/medicine.svg", "sketch/mess-rent.svg", "sketch/metro-rail.svg", "sketch/microbus.svg", "sketch/milk.svg", "sketch/minute-pack.svg", "sketch/mobile-data.svg", "sketch/mobile-phones.svg", "sketch/mobile-recharge.svg", "sketch/mosque.svg", "sketch/mosquito-repellent.svg", "sketch/motorcycle.svg", "sketch/movies.svg", "sketch/museum.svg", "sketch/musical-instruments.svg", "sketch/mutton.svg", "sketch/new-sim-card.svg", "sketch/newspaper.svg", "sketch/noodles.svg", "sketch/notary.svg", "sketch/notebooks.svg", "sketch/nuts.svg", "sketch/oil.svg", "sketch/onion.svg", "sketch/online-course.svg", "sketch/other-income.svg", "sketch/other.svg", "sketch/oven.svg", "sketch/painting.svg", "sketch/panjabi.svg", "sketch/paratha.svg", "sketch/parking.svg", "sketch/passport.svg", "sketch/pastry.svg", "sketch/pension.svg", "sketch/perfume.svg", "sketch/personal-care.svg", "sketch/personal-loan.svg", "sketch/pet-food.svg", "sketch/pets.svg", "sketch/phone-accessories.svg", "sketch/physiotherapy.svg", "sketch/picnic.svg", "sketch/pizza.svg", "sketch/plane-ticket.svg", "sketch/plants.svg", "sketch/plumber.svg", "sketch/potato.svg", "sketch/poultry.svg", "sketch/pregnancy-care.svg", "sketch/printer.svg", "sketch/private-tutor.svg", "sketch/prize.svg", "sketch/product-sales.svg", "sketch/profit-share.svg", "sketch/property-insurance.svg", "sketch/provident-fund.svg", "sketch/qurbani-animal.svg", "sketch/refrigerator.svg", "sketch/refund.svg", "sketch/religious-lessons.svg", "sketch/remittance.svg", "sketch/rice.svg", "sketch/rickshaw.svg", "sketch/room-rent.svg", "sketch/router.svg", "sketch/salary.svg", "sketch/salt.svg", "sketch/sandals.svg", "sketch/sandwich.svg", "sketch/sanitary-pads.svg", "sketch/sauce.svg", "sketch/scholarship.svg", "sketch/school-bag.svg", "sketch/school-fee.svg", "sketch/school-transport.svg", "sketch/security-guard.svg", "sketch/send-money-fee.svg", "sketch/service-income.svg", "sketch/shampoo.svg", "sketch/share-sale.svg", "sketch/shaving-items.svg", "sketch/shawarma.svg", "sketch/shingara.svg", "sketch/shirt.svg", "sketch/shoes.svg", "sketch/shop-rent.svg", "sketch/shopping.svg", "sketch/shrimp.svg", "sketch/skin-care.svg", "sketch/sms-pack.svg", "sketch/snacks.svg", "sketch/soap.svg", "sketch/socks.svg", "sketch/soft-drinks.svg", "sketch/spices.svg", "sketch/sports-items.svg", "sketch/spouse.svg", "sketch/stationery.svg", "sketch/subscriptions.svg", "sketch/sugar.svg", "sketch/sunglasses.svg", "sketch/surgery.svg", "sketch/sweets.svg", "sketch/t-shirt.svg", "sketch/tailoring.svg", "sketch/tax.svg", "sketch/taxi.svg", "sketch/tea.svg", "sketch/telephone-bill.svg", "sketch/television.svg", "sketch/temple.svg", "sketch/theme-park.svg", "sketch/tissue.svg", "sketch/toll.svg", "sketch/tomato.svg", "sketch/tools.svg", "sketch/toothbrush.svg", "sketch/toothpaste.svg", "sketch/tour-package.svg", "sketch/toys.svg", "sketch/trade-licence.svg", "sketch/traffic-fine.svg", "sketch/train.svg", "sketch/transport.svg", "sketch/travel-insurance.svg", "sketch/trousers.svg", "sketch/truck.svg", "sketch/tyres.svg", "sketch/umbrella.svg", "sketch/umrah.svg", "sketch/underwear.svg", "sketch/university-fee.svg", "sketch/utilities.svg", "sketch/vacation.svg", "sketch/vaccine.svg", "sketch/vegetables.svg", "sketch/vehicle-insurance.svg", "sketch/vehicle-registration.svg", "sketch/vehicle-repair.svg", "sketch/vehicle-servicing.svg", "sketch/vet.svg", "sketch/vitamins.svg", "sketch/vpn.svg", "sketch/wallet.svg", "sketch/washing-machine.svg", "sketch/watches.svg", "sketch/water.svg", "sketch/web-hosting.svg", "sketch/wedding.svg", "sketch/winter-clothes.svg", "sketch/yogurt.svg", "sketch/zakat.svg", "sonali-bank.png", "southeast-bank.png", "spotify.png", "standard-chartered.png", "star-cineplex.svg", "star-kabab.jpg", "star-rail.png", "star-tech.png", "steam.svg", "street-vendor.svg", "sultans-dine.webp", "sumash-tech.png", "sundarban-gas.png", "takeout.png", "tasty-treat.png", "tea-stall.svg", "techland.svg", "teletalk.png", "texmart.png", "titas-gas.png", "toffee.svg", "top-ten.svg", "transcom-digital.png", "triangle.png", "trust-bank.png", "twelve.png", "uber.png", "ucb.png", "unimart.png", "united-finance.png", "upay.png", "upwork.svg", "us-bangla.png", "valorant.png", "visa.svg", "vision.svg", "walton.png", "wasa.png", "well-food.png", "wuwa.png", "wzpdcl.png", "xbox.png", "xiaomi.svg", "yellow.svg", "youtube.png"];
// Phone storage for Finance Manager. It offers the same functions as the Windows program,
// so both use the same pages. Everything stays in this browser. Only online sync (sync.js) sends anything, and it locks it first.
(() => {
  const BASE = 'finance-manager-data', BEFORE = '-before-lists', te = new TextEncoder(), td = new TextDecoder();
  let KEY = BASE;   // each login has its own data
  let key = null, salt = null, locked = false, fails = 0, queue = Promise.resolve(), pending = null;
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const wait = ms => new Promise(r => setTimeout(r, ms));

  // scrypt (RFC 7914) with the same settings as the Windows program, so encrypted backups work on both
  async function pbkdf2(pass, s, len) {
    const k = await crypto.subtle.importKey('raw', pass, 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 1 }, k, len * 8));
  }
  function salsa(B) {
    const x = salsa.x; x.set(B);
    const q = (a, b, c, d) => { let t = x[a] + x[d] | 0; x[b] ^= t << 7 | t >>> 25; t = x[b] + x[a] | 0; x[c] ^= t << 9 | t >>> 23; t = x[c] + x[b] | 0; x[d] ^= t << 13 | t >>> 19; t = x[d] + x[c] | 0; x[a] ^= t << 18 | t >>> 14; };
    for (let i = 0; i < 4; i++) { q(0,4,8,12); q(5,9,13,1); q(10,14,2,6); q(15,3,7,11); q(0,1,2,3); q(5,6,7,4); q(10,11,8,9); q(15,12,13,14); }
    for (let i = 0; i < 16; i++) B[i] = B[i] + x[i] | 0;
  }
  salsa.x = new Int32Array(16);
  async function derive(pin, s) {
    if (!globalThis.crypto?.subtle) throw new Error('PIN needs a secure (https) address.');
    await wait(30);   // let the "Checking" text appear first
    const N = 1 << 15, r = 8, n = 32 * r, pass = te.encode(pin), bytes = await pbkdf2(pass, s, n * 4);
    const X = new Int32Array(bytes.buffer), V = new Int32Array(N * n), Y = new Int32Array(n), T = new Int32Array(16);
    const mix = () => { T.set(X.subarray(n - 16)); for (let i = 0; i < 2 * r; i++) { for (let j = 0; j < 16; j++) T[j] ^= X[i * 16 + j]; salsa(T); Y.set(T, (i >> 1) * 16 + (i & 1 ? r * 16 : 0)); } X.set(Y); };
    for (let i = 0; i < N; i++) { V.set(X, i * n); mix(); }
    for (let i = 0; i < N; i++) { const o = (X[n - 16] & N - 1) * n; for (let k = 0; k < n; k++) X[k] ^= V[o + k]; mix(); }
    return pbkdf2(pass, bytes, 32);
  }
  const aes = (k, use) => crypto.subtle.importKey('raw', k, 'AES-GCM', false, [use]);
  async function seal(text, k = key, s = salt) {
    if (!k) return text;
    const iv = crypto.getRandomValues(new Uint8Array(12)), out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(k, 'encrypt'), te.encode(text)));
    return JSON.stringify({ enc: 1, salt: b64(s), iv: b64(iv), tag: b64(out.subarray(-16)), body: b64(out.subarray(0, -16)) });
  }
  async function unseal(box, k) {
    const body = un64(box.body), tag = un64(box.tag), all = new Uint8Array(body.length + tag.length); all.set(body); all.set(tag, body.length);
    return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv) }, await aes(k, 'decrypt'), all)));
  }
  // saves run one after another, so an older one can never land on top of a newer one
  function put(data) {
    const text = JSON.stringify(data), k = key, s = salt, at = KEY;
    const job = queue.then(async () => localStorage.setItem(at, await seal(text, k, s)));
    queue = job.catch(() => {}); return job;
  }
  const read = () => JSON.parse(localStorage.getItem(KEY));

  const stamp = () => new Date().toLocaleDateString('en-CA');
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  async function give(name, ext, type, content) {
    const file = new File([content], `finance-manager-${name}-${stamp()}.${ext}`, { type });
    if (apple && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
  }
  const choose = (accept, named) => new Promise(done => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.hidden = true; document.body.append(i);
    const end = async () => { const f = i.files[0]; i.remove(); done(f ? named ? { name: f.name, text: await f.text() } : await f.text() : null); };
    i.addEventListener('change', end); i.addEventListener('cancel', end); i.click();
  });

  window.store = {
    msg: (text, ask) => ask ? confirm(text) : (alert(text), true),
    async profile(id) {
      const k = id ? BASE + '-' + id : BASE; if (k === KEY) return;
      await queue; KEY = k; key = salt = null; try { locked = !!read()?.enc; } catch (e) { locked = false; }
    },
    async load() {
      const raw = localStorage.getItem(KEY); if (raw === null) return { data: null, hasPin: false };
      let d; try { d = JSON.parse(raw); } catch (e) { const bad = KEY + '-damaged-' + Date.now(); localStorage.setItem(bad, raw); return { damaged: 'this browser, as ' + bad }; }
      if (!d?.enc) { key = salt = null; return { data: d, hasPin: false }; }
      if (key) try { return { data: await unseal(d, key), hasPin: true }; } catch (e) { key = null; }
      locked = true; return { locked: true };
    },
    async unlock(pin) {
      if (fails >= 3) await wait(Math.min(30000, 2000 * (fails - 2)));
      const d = read(), s = un64(d.salt), k = await derive(pin, s);
      try { await unseal(d, k); } catch (e) { fails++; return false; }
      key = k; salt = s; locked = false; fails = 0; return true;
    },
    async lock() { if (key) { await queue; key = salt = null; locked = true; } },
    async save(data) { if (locked) throw new Error('App is locked'); await put(data); navigator.storage?.persist?.(); },
    async setPin(oldPin, newPin, data) {
      if (locked) return 'App is locked';
      try {
        if (key && b64(await derive(oldPin, salt)) !== b64(key)) return 'The current PIN is wrong';
        if (newPin && newPin.length < 6) return 'Use at least 6 characters';
        const before = [key, salt];
        if (newPin) { const s = crypto.getRandomValues(new Uint8Array(16)); key = await derive(newPin, s); salt = s; } else key = salt = null;
        try { await put(data); } catch (e) { [key, salt] = before; throw e; }
        if (key) for (const x of [BEFORE, '-before-categories']) localStorage.removeItem(KEY + x);   // no unencrypted copy left behind
        return '';
      } catch (e) { return e.message; }
    },
    // one copy of the data as it is stored now, from before the category lists changed
    async keep() { const raw = localStorage.getItem(KEY); if (raw !== null && localStorage.getItem(KEY + BEFORE) === null) localStorage.setItem(KEY + BEFORE, raw); },
    async export(data) { return give('backup', 'json', 'application/json', await seal(JSON.stringify(data))); },
    async import() {
      const text = await choose('.json,application/json'); if (text === null) return null;
      try { const d = JSON.parse(text); if (d.enc) { pending = d; return { needPin: true }; } return { data: d }; } catch (e) { return { data: {} }; }
    },
    async importPin(pin) { try { return { data: await unseal(pending, await derive(pin, un64(pending.salt))) }; } catch (e) { return null; } },
    csv: () => choose('.csv,.txt,text/csv,text/plain', true),
    excel: async sheets => give('report', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', makeXlsx(sheets)),
    pdf: async () => { window.print(); return false; },   // the phone's own print screen has "Save as PDF"
    logos: async () => Object.fromEntries(LOGO_FILES.map(f => [f.replace(/\.\w+$/, ''), 'icons/' + f]))
  };
  // another tab changed the data: show the new version, not an old copy
  addEventListener('storage', e => { if (e.key === KEY && !document.querySelector('dialog[open]')) start(); });
  // phones do not allow this kind of notification from a page; bills still show on the bell and Dashboard
  try { delete window.Notification; } catch (e) { /* keep it */ }
})();
