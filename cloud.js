'use strict';
// Login for online sync, through Supabase. The Windows program and the phone version share this file.
// Only the Project URL and the publishable key go here. Both are meant to be public. Never a secret or service_role key.
const CLOUD = { url: 'https://qnjwlczmqzkabnqnkguq.supabase.co', key: 'sb_publishable_2hR2eMXZBioWf5x3w_cFjA_6KAmjR7-' };
const keyRole = k => { try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return ''; } };
const cloudReady = () => /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(CLOUD.url) && (/^sb_publishable_\w+/.test(CLOUD.key) || keyRole(CLOUD.key) === 'anon');

// The password is never kept, only the login that Supabase gives back. Windows encrypts it; a browser keeps it in its own storage.
const LOGIN_KEY = 'finance-manager-login', ALONE_KEY = 'finance-manager-alone';
const loginStore = window.store.session
  ? { get: () => window.store.session(), set: v => window.store.session(v) }
  : { get: async () => localStorage.getItem(LOGIN_KEY), set: async v => v === null ? localStorage.removeItem(LOGIN_KEY) : localStorage.setItem(LOGIN_KEY, v) };
let session = null;
async function readLogin() {
  try { const s = JSON.parse(await loginStore.get()); session = s && s.url === CLOUD.url && s.access && s.refresh && s.id ? s : null; } catch (e) { session = null; }
  return session;
}
async function keepLogin(r) {
  session = r && { url: CLOUD.url, id: r.user.id, email: r.user.email, access: r.access_token, refresh: r.refresh_token, until: Date.now() + (r.expires_in || 3600) * 1000 };
  try { await loginStore.set(session && JSON.stringify(session)); } catch (e) { /* stays logged in until the app closes */ }
}

const LOGIN_ERRORS = { invalid_credentials: 'Wrong username or password.', email_not_confirmed: 'This login is not confirmed yet. Ask the person who manages the logins.', user_banned: 'This login has been turned off.',
  user_already_exists: 'That username is taken. Choose another one, or log in if it is yours.', email_exists: 'That username is taken. Choose another one, or log in if it is yours.', email_address_invalid: 'That username cannot be used. Choose another one.',
  signup_disabled: 'New logins are turned off in Supabase.', email_provider_disabled: 'New logins are turned off in Supabase.', unexpected_failure: '', weak_password: 'That password is too easy to guess. Use a longer one.', same_password: 'The new password is the same as the current one.', over_request_rate_limit: 'Too many tries. Wait a few minutes and try again.' };
const auth = (path, o) => cloudCall('/auth/v1/' + path, o);
async function cloudCall(path, { body, method = 'POST', token } = {}) {
  let r; try {
    r = await fetch(CLOUD.url + path, { method, headers: { apikey: CLOUD.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(20000) });
  } catch (e) { throw new Error('Could not reach the server. Check your internet and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(LOGIN_ERRORS[j.error_code] || (r.status === 429 ? LOGIN_ERRORS.over_request_rate_limit : 'The server could not do that. Try again later.')), { status: r.status, code: j.error_code });
  return j;
}
// Supabase needs an email for each login, so a username is kept as username@(this project's own address). No email is ever sent.
const loginHost = () => '@' + CLOUD.url.replace(/^https:\/\//, ''), loginEmail = name => { const n = name.trim().toLowerCase(); return n.includes('@') ? n : n + loginHost(); };
const loginName = () => session.email.endsWith(loginHost()) ? session.email.slice(0, -loginHost().length) : session.email;
const signIn = (name, password) => auth('token?grant_type=password', { body: { email: loginEmail(name), password } });
const cleanKey = k => k.trim().toLowerCase(), BAD_KEY = 'That key ID is not right, or it was already used. If you already chose a username, log in with it.';
async function keyReady(k) {
  try { return await cloudCall('/rest/v1/rpc/key_ready', { body: { k } }) === true; }
  catch (e) { throw e.status === 404 ? new Error('The Supabase setup file has not been run yet.') : e; }
}
// the server uses up the key and makes the login together, so a key can never be used twice
async function signUp(key, name, password) {
  let r; try { r = await auth('signup', { body: { email: loginEmail(name), password, data: { key_id: key } } }); }
  catch (e) { if (e.status >= 500 && !await keyReady(key)) throw Object.assign(new Error(BAD_KEY), { badKey: true }); throw e; }
  if (!r.access_token) throw new Error('The login was made, but "Confirm email" is still on in Supabase. Ask the person who gave you the key.');
  return r;
}

// a login that still works, renewed when it is about to end; '' when the person has to log in again
let renewing = null, refused = '';
const refuseToken = t => { refused = t; };   // the server no longer accepts this one
const accessToken = () => renewing ||= (async () => {
  if (!await readLogin()) return '';
  if (session.until > Date.now() + 60000 && session.access !== refused) return session.access;
  try { await keepLogin(await auth('token?grant_type=refresh_token', { body: { refresh_token: session.refresh } })); }
  catch (e) { if (![400, 401, 403].includes(e.status)) throw e; await keepLogin(null); return ''; }
  return session.access;
})().finally(() => { renewing = null; });

async function logOut() {
  try { const token = await accessToken(); if (token) await auth('logout?scope=local', { token }); } catch (e) { /* offline: this device still forgets the login */ }
  await keepLogin(null);
}
// returns what went wrong, or ''
async function changeLogin(now, next, again) {
  if (next !== again) return 'The two new passwords do not match.';
  if (next.length < 8) return 'Use at least 8 characters.';
  let r; try { r = await signIn(session.email, now); } catch (e) { return e.status === 400 ? 'The current password is wrong.' : e.message; }
  await keepLogin(r);
  try { await auth('user', { method: 'PUT', body: { password: next, current_password: now }, token: r.access_token }); } catch (e) { return e.message; }
  try { await auth('logout?scope=others', { token: r.access_token }); } catch (e) { /* the password is changed all the same */ }
  return '';
}

// ---------- login screen ----------
const alone = () => localStorage.getItem(ALONE_KEY) === '1';
const needsLogin = () => cloudReady() && !session && !alone();
async function loginScreen() {
  Sync.stop(); if (hasPin) await window.store.lock();
  isLocked = true; db = blank(); $('#dlg').close(); document.body.classList.add('locked');
  document.documentElement.dataset.theme ||= localStorage.getItem('finance-manager-look') || 'jar';
  const gold = document.querySelector('nav svg').outerHTML.replace(/(id="|url\(#)m1/g, '$1login-gold');
  const page = (text, fields, button, links) => { $('#view').innerHTML = `<div class="card lock login"><h2>${gold}<br>Finance Manager</h2><p class="mute">${text}</p>
    <form id="login">${fields}<p class="bad" id="login-err" role="alert"></p><button class="primary">${button}</button></form>${links}</div>`; };
  const field = (id, label, type, auto, more = '') => `<label>${label}<input id="${id}" type="${type}" autocomplete="${auto}" autocapitalize="none" spellcheck="false" required ${more}></label>`;
  const val = id => $('#' + id).value;
  // runs work() when the form is sent, and shows what went wrong
  const onSend = (busy, work) => { const err = $('#login-err'), go = $('#login button'), name = go.textContent;
    $('#login').onsubmit = async e => { e.preventDefault(); if (go.disabled) return;
      if (!cloudReady()) { err.textContent = 'Online login is not set up yet. You can use the app without an account.'; return; }
      err.textContent = ''; go.disabled = true; go.textContent = busy;
      try { await work(); } catch (x) { if (x.badKey) return keyPage(x.message); err.textContent = x.message; go.disabled = false; go.textContent = name; } }; };
  const enter = async (r, password) => { await keepLogin(r); localStorage.removeItem(ALONE_KEY); Sync.remember(password); await start(); };

  function logInPage() {
    page('Log in to use your own account.', field('login-name', 'Username', 'text', 'username', 'autofocus') + field('login-pass', 'Password', 'password', 'current-password'), 'Log in',
      '<button class="link" id="login-first">First time? Use your key ID</button><button class="link" id="login-skip">Use without an account</button><small class="mute">Without an account, everything stays only on this device.</small>');
    onSend('Logging in…', async () => { const p = val('login-pass'); let r; try { r = await signIn(val('login-name'), p); } catch (x) { $('#login-pass').select(); throw x; } await enter(r, p); });
    $('#login-first').onclick = () => keyPage();
    $('#login-skip').onclick = () => { if (cloudReady()) localStorage.setItem(ALONE_KEY, '1'); start(); };
  }
  function keyPage(message = '') {
    page('Type the key ID you were given. You need it only this once.', field('login-key', 'Key ID', 'text', 'off', 'autofocus'), 'Continue', '<button class="link" id="login-back">I already have a username</button>');
    $('#login-err').textContent = message; $('#login-back').onclick = logInPage;
    onSend('Checking…', async () => { const key = cleanKey(val('login-key')); if (!await keyReady(key)) throw new Error(BAD_KEY); newLoginPage(key); });
  }
  function newLoginPage(key) {
    page('Your key ID works. Now choose your username and password. You will use these to log in from now on.', field('login-name', 'Username (3 to 20 letters or numbers)', 'text', 'username', 'autofocus maxlength="20"')
      + field('login-pass', 'Password (8 or more characters)', 'password', 'new-password') + field('login-again', 'Repeat the password', 'password', 'new-password'), 'Create my login', '<button class="link" id="login-back">Back</button>');
    $('#login-back').onclick = logInPage;
    onSend('Please wait…', async () => { const name = val('login-name').trim().toLowerCase(), p = val('login-pass');
      if (!/^[a-z0-9]{3,20}$/.test(name)) throw new Error('For the username, use 3 to 20 English letters or numbers, without spaces.');
      if (p.length < 8) throw new Error('Use at least 8 characters for the password.');
      if (p !== val('login-again')) throw new Error('The two passwords do not match.');
      await enter(await signUp(key, name, p), p); });
  }
  logInPage();
}

// ---------- Settings > Account & sync ----------
function accountPage() {
  const line = (title, note, control = '') => `<div class="set-line"><div><b>${title}</b><small>${note}</small></div><div class="set-ctl">${control}</div></div>`;
  if (!session && Sync.on()) return `<div class="card"><h3>Account</h3>${line('Your login has ended', 'Your entries are safe on this device. Log in again to open them next time and to sync.', btn('cloud-login', 'Log in', '', 'primary'))}</div>`;
  if (!session) return `<div class="card"><h3>Account</h3>${cloudReady() ? line('Not logged in', 'Everything stays only on this device.', btn('cloud-login', 'Log in', '', 'primary'))
    : line('Online login <span class="pill">Not set up</span>', 'Nobody can log in until the Supabase project is connected. Everything stays only on this device.', btn('cloud-login', 'See the login screen'))}</div>`;
  return `<div class="card"><h3>Account</h3>${line('Logged in as ' + esc(loginName()), 'You log in with this username.', btn('cloud-logout', 'Log out'))}${line('Password', 'Changing it logs out your other devices.', btn('cloud-pass', 'Change password'))}</div>
    ${Sync.cardHtml()}`;
}
document.addEventListener('click', async e => {
  const act = e.target.closest('button')?.dataset.act; if (!act?.startsWith('cloud-') || isLocked) return;
  if (act === 'cloud-login') loginScreen();
  if (act === 'cloud-logout' && sure('Log out on this device? Your entries stay on it and online.')) {
    if (!await Sync.now() && !sure('Your latest changes are not online yet. Log out anyway? They stay on this device and sync the next time you log in here.')) return;
    await logOut(); loginScreen(); }
  if (act === 'cloud-sync') Sync.now();
  if (act === 'cloud-key') Sync.changeKey();
  if (act === 'cloud-newkey') Sync.enterKey();
  if (act === 'cloud-pass') ask('Change password', [{ name: 'now', label: 'Current password', type: 'password' }, { name: 'next', label: 'New password (8 or more characters)', type: 'password' }, { name: 'again', label: 'Repeat the new password', type: 'password' }],
    async v => { const err = await changeLogin(v.now, v.next, v.again); if (!err) say('Your password is changed.'); return err; });
});
