'use strict';
// Online sync. Each person's data is locked here with their sync password (AES-GCM) before it is uploaded,
// so the server only ever holds locked data. Changes made on two devices are combined entry by entry.
//
// WHAT HAPPENS IN THE DATABASE (Supabase). The tables and rules are made by "Database/SUPABASE SETUP.sql".
//   vaults         One row for each person: their newest data. "data" is { v, salt, iv, body }, "version" goes up by 1 on every save.
//   vault_history  Old copies, for safety. The app never reads or writes this table. The database fills it by itself.
//   user_keys      The keys that let new people in. Only the owner can see it, on the Supabase website.
//
// A save, step by step:
//   1. An entry changes. About 3 seconds later now() runs, then round(). It also looks for changes every 90 seconds.
//   2. round() asks for the online version number. If the online copy is newer, it is downloaded, opened and combined first.
//   3. lock() turns ALL the data into text, makes it smaller (gzip), then locks it with the sync password.
//      This order matters: locked data looks random, so it cannot be made smaller afterwards.
//   4. The WHOLE locked file replaces "data" in the person's row in vaults. It is one file, not one row for each entry,
//      so the entries cannot be read or searched with SQL. Without the sync password nobody can open them.
//   5. Before that save, the trigger vault_before_save() in the database
//        - refuses it if another device saved first (then round() gets those changes and tries again),
//        - puts the copy from before the save in vault_history,
//        - deletes extra old copies: it keeps the last one of each day, for the 5 newest days (Bangladesh time).
//      Databases set up before 1 January 2027 kept the last 20 saves until the new query is run once. To see which one
//      is there: select prosrc from pg_proc where proname = 'vault_before_save';
//
// Size: 8,000 made-up entries take about 0.19 MB online, and took about 1.85 MB before gzip.
// Deleting a person in Authentication > Users also deletes their rows in vaults and vault_history.
//
// BEFORE YOU CHANGE THIS FILE
//   - Never change how v 1 or v 2 is locked or opened: data that is already online could not be opened any more.
//     For a new format use v 3, and keep open() able to read 1 and 2.
//   - The database accepts only the four fields v, salt, iv and body, and less than 5 MB.
//   - Update the PC and the web version together. An older app refuses a newer format and stops syncing, but changes nothing.
//   - Never save sync passwords or readable data online, and never put a secret or service_role key in the app.
const Sync = (() => {
  const OWN = ['theme', 'iconStyle'];   // each device keeps its own look
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const clone = x => JSON.parse(JSON.stringify(x));
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  // the same text for the same content, whatever order its fields were added in
  const canon = x => x === undefined ? '~' : Array.isArray(x) ? '[' + x.map(canon).join() + ']'
    : isObj(x) ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join() + '}' : JSON.stringify(x);
  const same = (a, b) => canon(a) === canon(b);
  const shared = d => { const c = clone(d); for (const k of OWN) delete c[k]; delete c._sync; return c; };

  // ---------- combining two devices ----------
  // base: what both had at the last sync, l: this device, r: the online copy. newer(path) says if this device changed it last.
  const TOGETHER = [['type', 'category', 'sub', 'account', 'to', 'brand', 'shop', 'via'], ['start', 'first', 'freq', 'count', 'due']];   // fields that only make sense as a set
  function keyed(list, byDate) {   // a DPS has one instalment for each date, even when each device recorded it from another account
    const n = new Map(), m = new Map();
    for (const x of list) { const id = isObj(x) && x.id !== undefined ? 'id:' + x.id : byDate && isObj(x) ? 'date:' + x.date : canon(x), c = (n.get(id) || 0) + 1; n.set(id, c); m.set(id + '#' + c, x); }
    return m;
  }
  function one(b, l, r, path, newer) {
    if (same(l, r) || same(b, r)) return l;
    if (same(b, l)) return r;
    if (l === undefined || r === undefined) return l === undefined ? r : l;   // changed on one device, deleted on the other: keep it
    if (Array.isArray(l) && Array.isArray(r)) {
      const byDate = path.startsWith('deposits:'), B = keyed(Array.isArray(b) ? b : [], byDate), L = keyed(l, byDate), R = keyed(r, byDate), out = [];
      for (const k of new Set([...L.keys(), ...R.keys()])) {
        const x = L.get(k) ?? R.get(k), v = one(B.get(k), L.get(k), R.get(k), !path.includes(':') && isObj(x) && x.id !== undefined ? path + ':' + x.id : path, newer);
        if (v !== undefined) out.push(v);
      }
      return out;
    }
    if (!isObj(l) || !isObj(r)) return newer(path) ? l : r;
    const out = {}, done = new Set(), old = isObj(b) ? b : {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      if (done.has(k)) continue;
      const set = l.id !== undefined && TOGETHER.find(g => g.includes(k));
      if (!set) { const v = one(old[k], l[k], r[k], path || k, newer); if (v !== undefined) out[k] = v; continue; }
      const cut = o => set.map(n => o[n]); let from;
      if (same(cut(l), cut(r)) || same(cut(old), cut(r))) from = l; else if (same(cut(old), cut(l))) from = r;
      else if (set.includes('count') && ['start', 'first', 'freq'].every(n => same(l[n], r[n])) && (l.count || 0) !== (r.count || 0)) from = (l.count || 0) > (r.count || 0) ? l : r;
      else from = newer(path) ? l : r;
      for (const n of set) { done.add(n); if (from[n] !== undefined) out[n] = from[n]; }
    }
    return out;
  }
  const users = d => [...d.tx, ...d.recurring.flatMap(x => [x, x.next || {}]), ...d.bills, ...d.loans.flatMap(x => [x, ...x.payments]), ...d.deposits.flatMap(x => [x, x.next || {}, ...x.payments, x.closed || {}])];
  // The budget is one amount split by %. When both devices changed it, the amount and the shares are combined,
  // not the taka limits, so the shares cannot add up to more than 100%.
  function mergeBudget(m, base, l, r, newer) {
    const cut = d => [d.budgetTotal, d.budgets]; if (same(cut(l), cut(r)) || same(cut(base), cut(l)) || same(cut(base), cut(r)) || !(l.budgetTotal || r.budgetTotal)) return;
    const cent = n => Math.round(n * 100) / 100, amount = d => d.budgetTotal || Object.values(d.budgets).reduce((a, b) => a + b, 0);
    const shares = d => { const all = amount(d); return Object.fromEntries(Object.entries(d.budgets).map(([c, v]) => [c, all ? cent(v / all * 100) : 0])); };
    const total = one(amount(base), amount(l), amount(r), 'budgetTotal', newer), L = shares(l), R = shares(r); let share = one(shares(base), L, R, 'budgets', newer);
    if (Object.values(share).reduce((a, b) => a + b, 0) > 100.05) share = newer('budgets') ? L : R;
    m.budgetTotal = total; m.budgets = {};
    for (const [c, p] of Object.entries(share)) { const d = [l, r].find(d => amount(d) === total && d.budgets[c] && (d === l ? L : R)[c] === p); m.budgets[c] = d ? d.budgets[c] : cent(total * p / 100); }
  }
  function merge(base, l, r, newer) {
    // a name changed on one device since the last sync is changed in the other copy first, so its new entries get it too
    const fresh = d => (d.renames || []).filter(x => !(base.renames || []).some(y => y.id === x.id)), here = fresh(l), there = fresh(r), start = base, low = t => String(t).trim().toLowerCase();
    if (here.length || there.length) { [base, l, r] = [base, l, r].map(clone); const first = (x, y) => (x.at || 0) - (y.at || 0) || (x.id < y.id ? -1 : 1), has = (list, x) => list.some(y => y.id === x.id);   // one order, the same on both devices
      for (const x of [...here, ...there.filter(x => !has(here, x))].sort(first)) { renameIn(base, x); if (!has(there, x)) renameIn(r, x); if (!has(here, x)) renameIn(l, x); }
      // both devices gave the same thing a new name: the later one is used for all
      for (const x of here) for (const y of there) if (x.id !== y.id && ['kind', 'type', 'cat', 'from'].every(k => x[k] === y[k]) && low(x.to) !== low(y.to)) {
        const [lose, win] = first(x, y) < 0 ? [x, y] : [y, x], old = x.kind === 'shop' ? start.places?.some(p => low(p.name) === low(lose.to)) : (x.kind === 'sub' ? start.cats[x.type]?.[x.cat] : Object.keys(start.cats[x.type || 'expense']))?.some(c => low(c) === low(lose.to));
        if (!old) for (const d of [base, l, r]) renameIn(d, { ...win, id: lose.id + '>' + win.id, from: lose.to, to: win.to });
      } }
    const m = clone(one(base, l, r, '', newer)), had = new Set(base.accounts.map(a => a.id)); mergeBudget(m, base, l, r, newer);
    // the same ready-made account, such as bKash, added on both devices becomes one account
    for (const a of m.accounts.filter(a => !had.has(a.id) && !r.accounts.some(x => x.id === a.id))) {
      const twin = m.accounts.find(x => x !== a && !had.has(x.id) && low(x.name) === low(a.name) && r.accounts.some(y => y.id === x.id));
      if (!twin || (a.opening && twin.opening && a.opening !== twin.opening)) continue;
      twin.opening ||= a.opening; m.accounts = m.accounts.filter(x => x !== a);
      for (const x of users(m)) { if (x.account === a.id) x.account = twin.id; if (x.to === a.id) x.to = twin.id; }
    }
    // an account or category that one device deleted while the other used it comes back
    for (const x of users(m)) for (const id of [x.account, x.to]) if (id && !m.accounts.some(a => a.id === id)) {
      const a = [l, r, base].flatMap(d => d.accounts).find(a => a.id === id); if (a) m.accounts.push(clone(a));
    }
    if (!m.accounts.length) m.accounts.push(clone(base.accounts[0]));
    const was = (d, t, c) => Object.hasOwn(base.cats[t], c) && !Object.hasOwn(d.cats[t], c), known = new Set(base.tx.map(t => t.id));
    for (const t of m.tx) if (!known.has(t.id)) { const k = kindOf(t); if (m.cats[k] && !Object.hasOwn(m.cats[k], t.category) && was(l, k, t.category) !== was(r, k, t.category)) m.cats[k][t.category] = clone(base.cats[k][t.category]); }
    return m;
  }

  // ---------- locking ----------
  async function makeKey(pass, salt) {
    const k = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return b64(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: 600000 }, k, 256)));
  }
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  const aes = k => crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const owner = (id, v) => enc.encode('finance-manager|' + v + '|' + id);
  // v 2 is made smaller (gzip) before it is locked; v 1 is not. Both can be opened. A browser without gzip still saves v 1.
  // To see it in Supabase: select version, data->>'v' as v, octet_length(data->>'body') as size from public.vaults;
  const canZip = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
  async function lock(content, k, salt, id) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), v = canZip() ? 2 : 1, plain = enc.encode(JSON.stringify(content));
    const body = b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: owner(id, v) }, await aes(k), v === 2 ? await through(plain, new CompressionStream('gzip')) : plain)));
    if (body.length > 4900000) throw new Error('Your data is too big to sync.');
    return { v, salt, iv: b64(iv), body };
  }
  async function open(box, k, id) {
    if (box.v !== 1 && box.v !== 2) throw new Error('This online copy needs a newer version of the app.');
    if (box.v === 2 && !canZip()) throw new Error('This browser is too old to open your online copy. Update the browser, then try again.');
    let bytes, c; try { bytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv), additionalData: owner(id, box.v) }, await aes(k), un64(box.body))); }
    catch (e) { throw Object.assign(new Error('Wrong sync password.'), { wrongKey: true }); }
    try { c = JSON.parse(dec.decode(box.v === 2 ? await through(bytes, new DecompressionStream('gzip')) : bytes)); } catch (e) { c = null; }
    if (!c || !valid(c.db)) throw new Error('The online copy could not be read. Nothing was changed.');
    return c;
  }

  // ---------- server ----------
  // The only place that reads or changes the data online. It uses only the table vaults, and only the row of the person who is logged in:
  // GET reads the row, POST makes it the first time, PATCH saves over it (this starts the trigger vault_before_save).
  async function rest(query, { method = 'GET', body } = {}, retry = true) {
    const token = await accessToken(); if (!token) throw Object.assign(new Error('Log in again to sync.'), { login: true });
    let r; try {
      r = await fetch(CLOUD.url + '/rest/v1/vaults?' + query, { method, cache: 'no-store', headers: { apikey: CLOUD.key, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    } catch (e) { throw Object.assign(new Error('No internet. Your changes are saved here and will sync later.'), { offline: true }); }
    if (r.status === 401 && retry) { refuseToken(token); return rest(query, { method, body }, false); }
    const j = await r.json().catch(() => null);
    if (r.ok) return Array.isArray(j) ? j : [];
    if (r.status === 409 || j?.code === 'P0001') return null;   // another device was first
    throw new Error(r.status === 404 ? 'The Supabase setup file has not been run yet.' : 'The server could not sync right now. Your changes are saved here.');
  }
  const mine = id => 'user_id=eq.' + encodeURIComponent(id);

  // ---------- state of this device ----------
  // st is saved inside the data file, so a PIN locks it too: { uid, key, salt, version, base, t, at }
  let st = null, seen = null, gen = 0, running = null, again = false, timer, lastKey = 0, loginPass = '', info = { state: '', text: '' };
  function marks(d) {
    const m = new Map();
    for (const [k, v] of Object.entries(shared(d))) if (Array.isArray(v)) for (const x of v) m.set(k + ':' + x.id, canon(x)); else m.set(k, canon(v));
    return m;
  }
  function note() {   // remembers when each entry was last changed here
    const now = marks(db), t = Date.now();
    for (const [p, c] of now) if (seen.get(p) !== c) st.t[p] = t;
    for (const p of Object.keys(st.t)) if (!now.has(p)) delete st.t[p];
    seen = now;
  }
  const fileData = () => { if (!st) return db; note(); return { ...db, _sync: st }; };
  function stop() { gen++; st = seen = null; clearTimeout(timer); info = { state: '', text: '' }; }
  function begin(data) { stop(); loginPass = ''; if (data?._sync) { st = data._sync; delete data._sync; } }
  const ready = () => { if (st) seen = marks(db); };
  const soon = (ms = 3000) => { clearTimeout(timer); if (st) timer = setTimeout(now, ms); };
  const busy = () => { const a = document.activeElement; return !!document.querySelector('dialog[open]') || (!!a?.closest('#view') && a.matches('input,select,textarea') && Date.now() - lastKey < 15000); };
  function tell(state, text) { info = { state, text }; const n = $('#sync-note'), p = $('#sync-pill'); if (n) { n.textContent = noteText(); p.textContent = pillText(); p.className = pillClass(); } if ((state === 'key') !== !!$('[data-act=cloud-newkey]') && $('#sync-card')) render(); }

  async function round(g) {
    const live = () => g === gen && !!st && !isLocked, id = st.uid;
    for (let i = 0; i < 6; i++) {
      const [row] = await rest(mine(id) + '&select=version'); if (!live()) return false;
      if (session?.id !== id) return false;
      if (row && row.version < st.version) throw new Error('The online copy is older than this device. Nothing was changed.');
      if (row && row.version > st.version) {
        const [full] = await rest(mine(id) + '&select=data,version'); if (!live()) return false; if (!full) continue;
        if (full.data.salt !== st.salt) throw Object.assign(new Error('The sync password was changed on another device.'), { wrongKey: true });
        const got = await open(full.data, st.key, id); if (!live()) return false;
        if (busy()) { again = true; return false; }   // never change things under an open form
        note();
        // a device with an older version may still have shops inside the categories; all three get the same shape first
        const all = merge(upgrade(clone(st.base)), shared(db), upgrade(clone(got.db)), p => (st.t[p] || 0) >= (got.t[p] || 0));
        if (!valid(all)) throw new Error('The changes could not be combined. Nothing was changed.');
        const changed = !same(all, shared(db)), t = {}, paths = marks(all);
        for (const p of paths.keys()) { const x = Math.max(st.t[p] || 0, got.t[p] || 0); if (x) t[p] = x; }
        for (const k of OWN) if (db[k] !== undefined) all[k] = db[k];
        db = all; seen = marks(db); st.base = got.db; st.version = full.version; st.t = t;
        await window.store.save(fileData()); if (!live()) return false;
        if (changed) render();
      }
      note(); const send = shared(db);
      if (row && !st.force && same(send, st.base)) return true;
      const data = await lock({ db: send, t: { ...st.t } }, st.key, st.salt, id); if (!live()) return false;
      const v = row ? st.version + 1 : 1;
      const done = row ? await rest(`${mine(id)}&version=eq.${st.version}&select=version`, { method: 'PATCH', body: { data, version: v } })
        : await rest('select=version', { method: 'POST', body: { data } });
      if (!live()) return false;
      if (!done?.length) { if (!row) st.version = 0; continue; }   // another device saved first: get its changes and try again
      st.base = send; st.version = v; delete st.force;
      await window.store.save(fileData());
      return live();
    }
    throw new Error('Another device is syncing right now. Trying again soon.');
  }
  // true when this device and the online copy are the same
  function now() {
    if (running) { again = true; return running; }
    if (!st || !seen || isLocked || !cloudReady()) return Promise.resolve(false);
    clearTimeout(timer); again = false; const g = gen; if (info.state !== 'key') tell('busy', '');
    return running = (async () => {
      try {
        const ok = await round(g); if (g !== gen) return false;
        if (ok) { st.at = Date.now(); tell('ok', ''); } else tell('wait', 'Waiting until you finish typing.');
        return ok;
      } catch (e) { if (g === gen) tell(e.wrongKey ? 'key' : e.login ? 'login' : e.offline || /reach the server/.test(e.message) ? 'offline' : 'error', e.message); return false; }
    })().finally(() => { running = null; if (again || (g !== gen && st)) soon(); });
  }
  // get the other devices' changes first, then add what became due today
  async function first() { const g = gen; await now(); if (g === gen && st && !isLocked && postRecurring()) commit(); }

  document.addEventListener('keydown', () => { lastKey = Date.now(); }, true);
  document.addEventListener('visibilitychange', () => { if (st) document.hidden ? now() : soon(300); });
  addEventListener('online', () => soon(500));
  document.querySelector('#dlg').addEventListener('close', () => { if (again || info.state === 'wait') soon(800); });
  setInterval(() => { if (st && !document.hidden) now(); }, 90000);

  // ---------- first time on a device ----------
  const page = html => { $('#view').innerHTML = `<div class="card lock login"><h2>Online sync</h2><p class="mute">${esc(loginName())}</p>${html}<button class="link" id="sync-out">Log out</button></div>`; $('#sync-out').onclick = async () => { await logOut(); loginScreen(); }; };
  const hasEntries = d => !!d && (['tx', 'goals', 'worth', 'recurring', 'bills', 'loans', 'deposits'].some(k => d[k]?.length) || d.accounts?.length > 1 || !!d.accounts?.[0]?.opening);
  async function onDevice(pin) {   // the entries kept here without an account
    await window.store.profile('');
    try {
      if (pin !== undefined && !await window.store.unlock(pin)) return null;
      return await window.store.load();
    } finally { await window.store.lock(); await window.store.profile(session.id); }
  }
  async function setup(message = '') {
    stop(); const g = gen; isLocked = true; hasPin = false; db = blank(); $('#dlg').close(); document.body.classList.add('locked');
    document.documentElement.dataset.theme ||= localStorage.getItem('finance-manager-look') || 'jar';
    page('<p>Checking your online copy…</p>');
    let row, old = null;
    try { [row] = await rest(mine(session.id) + '&select=data,version'); if (!row) old = await onDevice(); }
    catch (e) {
      if (g !== gen) return; if (e.login) return loginScreen();
      page(`<p class="bad" role="alert">${esc(e.offline ? 'Could not reach the server. The first time on a device needs internet.' : e.message)}</p><button class="primary" id="sync-try">Try again</button>`); $('#sync-try').onclick = () => setup(); return;
    }
    if (g !== gen) return;
    const offer = old && (old.locked || hasEntries(old.data));
    page((message ? `<p class="bad" role="alert">${esc(message)}</p>` : '') + (row
      ? `<p>Enter your sync password to open your entries on this device.</p><form id="sync-form"><label>Sync password<input id="sync-a" type="password" autocomplete="off" required autofocus></label><p class="bad" id="sync-err" role="alert"></p><button class="primary">Open my entries</button></form>`
      : `<p>Choose a sync password. It locks your entries before they go online, so nobody else can read them.</p><p><b>Nobody can reset it.</b> Write it down and keep it safe.</p>
        <form id="sync-form"><label>Sync password (10 or more characters)<input id="sync-a" type="password" autocomplete="off" required autofocus></label><label>Repeat it<input id="sync-b" type="password" autocomplete="off" required></label>
        ${offer ? `<fieldset><legend>Entries already on this device</legend><label class="opt"><input type="radio" name="from" value="add" required>They are mine, use them${old.data ? ` (${old.data.tx.length} ${old.data.tx.length === 1 ? 'entry' : 'entries'})` : ''}</label><label class="opt"><input type="radio" name="from" value="empty">Start empty</label>
        ${old.locked ? '<label id="sync-pin-row" hidden>PIN for those entries<input id="sync-pin" type="password" autocomplete="off"></label>' : ''}</fieldset>` : ''}
        <p class="bad" id="sync-err" role="alert"></p><button class="primary">Start syncing</button></form>`));
    const f = $('#sync-form'), err = $('#sync-err'), go = f.querySelector('button'), name = go.textContent, pinRow = $('#sync-pin-row');
    if (pinRow) f.addEventListener('change', () => { pinRow.hidden = f.from.value !== 'add'; $('#sync-pin').required = !pinRow.hidden; });
    f.onsubmit = async e => {
      e.preventDefault(); if (go.disabled) return; err.textContent = '';
      const a = $('#sync-a').value, id = session.id;
      if (!row) {
        if (a.length < 10) return void (err.textContent = 'Use at least 10 characters.');
        if (a !== $('#sync-b').value) return void (err.textContent = 'The two passwords do not match.');
        if (a === loginPass) return void (err.textContent = 'Use a different password from your login password.');
      }
      go.disabled = true; go.textContent = 'Please wait…';
      try {
        let next, state, pin = '';
        if (row) {
          const key = await makeKey(a, row.data.salt), got = await open(row.data, key, id);
          next = upgrade(clone(got.db)); state = { uid: id, key, salt: row.data.salt, version: row.version, base: got.db, t: got.t };
        } else {
          let data = null;
          if (offer && f.from.value === 'add') {
            data = old.data; if (old.locked) { pin = $('#sync-pin').value; data = (await onDevice(pin))?.data; if (!data) throw new Error('Wrong PIN.'); }
            if (!valid(data)) throw new Error('The entries on this device could not be read.');
            data = clone(data); delete data._sync;
          }
          next = data ? upgrade(data) : blank(); const salt = newSalt(), key = await makeKey(a, salt), base = shared(next);
          const done = await rest('select=version', { method: 'POST', body: { data: await lock({ db: base, t: {} }, key, salt, id) } });
          if (g !== gen) return;
          if (!done?.length) return void setup('Sync was just set up on another device. Enter the sync password you chose there.');
          state = { uid: id, key, salt, version: done[0].version, base, t: {} };
        }
        if (g !== gen) return;
        if (pin) { const bad = await window.store.setPin('', pin, { ...next, _sync: state }); if (bad) throw new Error(bad); } else await window.store.save({ ...next, _sync: state });
        await start();
      } catch (x) { if (g !== gen) return; err.textContent = x.message; go.disabled = false; go.textContent = name; }
    };
  }

  // ---------- Settings > Account & sync ----------
  const pillText = () => ({ ok: 'On', busy: 'Syncing…', wait: 'Waiting', offline: 'Offline', key: 'Needs password', login: 'Log in again', error: 'Problem' })[info.state] || 'On';
  const pillClass = () => 'pill ' + ({ ok: 'good', key: 'bad', login: 'bad', error: 'bad' }[info.state] || '');
  const noteText = () => info.text || (st?.at ? 'Last synced ' + new Date(st.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) + '.' : 'Not synced yet.');
  const line = (title, text, control) => `<div class="set-line"><div><b>${title}</b>${text}</div><div class="set-ctl">${control}</div></div>`;
  const cardHtml = () => `<div class="card" id="sync-card"><h3>Sync</h3>${line(`Online sync <span class="${pillClass()}" id="sync-pill">${pillText()}</span>`, `<small id="sync-note">${esc(noteText())}</small>`, btn('cloud-sync', 'Sync now'))}
    ${info.state === 'key' ? line('Sync password', '<small>It was changed on another device.</small>', btn('cloud-newkey', 'Enter the new one', '', 'primary')) : line('Sync password', '<small>Locks your entries before they go online. Nobody can reset it if you forget it.</small>', btn('cloud-key', 'Change'))}</div>`;
  const field = (name, label) => ({ name, label, type: 'password' });
  function changeKey() {
    ask('Change sync password', [field('old', 'Current sync password'), field('a', 'New sync password (10 or more)'), field('b', 'Repeat the new one')], async v => {
      if (v.a !== v.b) return 'The two new passwords do not match.'; if (v.a.length < 10) return 'Use at least 10 characters.';
      const g = gen; if (await makeKey(v.old, st.salt) !== st.key) return 'The current sync password is wrong.';
      const salt = newSalt(), key = await makeKey(v.a, salt); if (g !== gen) return 'Try again.';
      if (!await now() || g !== gen) return 'The latest changes could not be synced. Close this, choose Sync now, then try again.';
      const before = [st.key, st.salt]; Object.assign(st, { key, salt, force: true });
      if (!await now()) { if (g === gen) { [st.key, st.salt] = before; delete st.force; } return 'The new password could not be saved online. Try again.'; }
      say('Your sync password is changed. Your other devices will ask for the new one.');
    });
  }
  function enterKey() {
    ask('Enter the new sync password', [field('a', 'Sync password')], async v => {
      const g = gen; try {
        const [row] = await rest(mine(st.uid) + '&select=data,version'); if (g !== gen || !row) return 'Try again.';
        const key = await makeKey(v.a, row.data.salt); await open(row.data, key, st.uid); if (g !== gen) return 'Try again.';
        st.key = key; st.salt = row.data.salt; info = { state: '', text: '' };
      } catch (e) { return e.message; }
    }, 'Open');
  }
  return { on: () => !!st, fileData, begin, ready, stop, soon, now, first, setup, cardHtml, changeKey, enterKey, remember: p => { loginPass = p; }, merge, same, state: () => ({ ...info, version: st?.version }) };
})();
