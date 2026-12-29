'use strict';
const LOGO_FILES = ["aarong.png", "ab-bank.png", "agrani-bank.png", "airtel.png", "al-arafah-bank.png", "amber-it.png", "antaranga.png", "bangladesh-finance.png", "bangladesh-railway.svg", "banglalink.png", "bank-asia.png", "bdcom.png", "biman.png", "bkash.png", "bpdb.svg", "brac-bank.png", "call-of-duty.png", "carnival.png", "chaldal.png", "chatgpt.png", "chorki.png", "circle-network.png", "city-bank.png", "clash-of-clans.png", "clash-royale.png", "daraz.png", "dbbl.png", "dbh.png", "desco.png", "dhaka-bank.png", "dhaka-metro.svg", "disney-plus.png", "dot-internet.png", "dpdc.png", "ebl.png", "exim-bank.png", "fate-grand-order.png", "foodpanda.png", "fortnite.png", "genshin.png", "grameenphone.png", "hoichoi.png", "icc.png", "idlc.png", "ific-bank.png", "ipdc.png", "islami-bank.png", "islamic-finance.png", "jamuna-bank.png", "janata-bank.png", "ks-network.png", "lankabangla.png", "league-of-legends.png", "link3.png", "mastercard.svg", "midas.png", "mlbb.png", "mtb.png", "nagad.png", "national-housing.png", "ncc-bank.png", "nesco.svg", "netflix.png", "one-bank.png", "pathao.png", "prime-bank.png", "prime-video.png", "pubali-bank.png", "pubg-mobile.png", "pubg-pc.png", "robi.png", "rocket.png", "rupali-bank.png", "shahjalal-bank.png", "shohoz.png", "shwapno.png", "sketch/bicycle.svg", "sketch/bus.svg", "sketch/business.svg", "sketch/car.svg", "sketch/cng.svg", "sketch/eating-out.svg", "sketch/education.svg", "sketch/electricity.svg", "sketch/entertainment.svg", "sketch/flight.svg", "sketch/food.svg", "sketch/freelance.svg", "sketch/fuel.svg", "sketch/games.svg", "sketch/gas.svg", "sketch/gifts-donations.svg", "sketch/groceries.svg", "sketch/health.svg", "sketch/home-maintenance.svg", "sketch/house-rent.svg", "sketch/interest.svg", "sketch/internet.svg", "sketch/investment.svg", "sketch/launch.svg", "sketch/loan-dps-emi.svg", "sketch/metro-rail.svg", "sketch/mobile-recharge.svg", "sketch/motorcycle.svg", "sketch/movies.svg", "sketch/other-income.svg", "sketch/other.svg", "sketch/parking.svg", "sketch/rickshaw.svg", "sketch/salary.svg", "sketch/shopping.svg", "sketch/subscriptions.svg", "sketch/tax.svg", "sketch/taxi.svg", "sketch/toll.svg", "sketch/train.svg", "sketch/transport.svg", "sketch/truck.svg", "sketch/utilities.svg", "sketch/vacation.svg", "sketch/water.svg", "sketch/zakat.svg", "solid/bicycle.svg", "solid/bus.svg", "solid/business.svg", "solid/car.svg", "solid/cng.svg", "solid/eating-out.svg", "solid/education.svg", "solid/electricity.svg", "solid/entertainment.svg", "solid/flight.svg", "solid/food.svg", "solid/freelance.svg", "solid/fuel.svg", "solid/games.svg", "solid/gas.svg", "solid/gifts-donations.svg", "solid/groceries.svg", "solid/health.svg", "solid/home-maintenance.svg", "solid/house-rent.svg", "solid/interest.svg", "solid/internet.svg", "solid/investment.svg", "solid/launch.svg", "solid/loan-dps-emi.svg", "solid/metro-rail.svg", "solid/mobile-recharge.svg", "solid/motorcycle.svg", "solid/movies.svg", "solid/other-income.svg", "solid/other.svg", "solid/parking.svg", "solid/rickshaw.svg", "solid/salary.svg", "solid/shopping.svg", "solid/subscriptions.svg", "solid/tax.svg", "solid/taxi.svg", "solid/toll.svg", "solid/train.svg", "solid/transport.svg", "solid/truck.svg", "solid/utilities.svg", "solid/vacation.svg", "solid/water.svg", "solid/zakat.svg", "sonali-bank.png", "southeast-bank.png", "spotify.png", "standard-chartered.png", "star-rail.png", "teletalk.png", "titas-gas.png", "triangle.png", "trust-bank.png", "uber.png", "ucb.png", "united-finance.png", "upay.png", "us-bangla.png", "valorant.png", "visa.svg", "wasa.png", "wuwa.png", "youtube.png"];
// Phone storage for Finance Manager. It offers the same functions as the Windows program,
// so both use the same pages. Everything stays in this browser. Only online sync (sync.js) sends anything, and it locks it first.
(() => {
  const BASE = 'finance-manager-data', te = new TextEncoder(), td = new TextDecoder();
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
        return '';
      } catch (e) { return e.message; }
    },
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
