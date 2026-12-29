'use strict';
const DEF_CATS = {
  income: {'Salary':[],'Business':[],'House rent':[],'Investment':[],'Interest':[],'Other income':[]},
  expense: {'Food':['Groceries','Eating out'],'House rent':[],'Transport':['Bus / CNG','Fuel'],'Utilities':['Electricity','Gas','Water','Internet','Mobile'],'Education':[],'Health':[],'Shopping':[],'Loan / DPS EMI':[],'Tax':[],'Zakat':[],'Gifts & donations':[],'Vacation':[],'Home maintenance':[],'Other':[]}
};
const blank = () => addReady({ version:2, currency:'৳', tx:[], budgets:{}, goals:[], worth:[], recurring:[], bills:[], loans:[], deposits:[],
  accounts:[{id:'cash',name:'Cash',kind:'cash',opening:0}], cats:JSON.parse(JSON.stringify(DEF_CATS)) });
const TABS = [['Dashboard','◉'],['Transactions','⇄'],['Accounts','▣'],['Budgets','◔'],['Bills & recurring','↻'],['Savings goals','★'],['DPS & FDR','◈'],['Lent & borrowed','⇅'],['Assets & debts','◆'],['Insights','◎'],['Calculators','∑'],['Reports','▤'],['Settings','⚙']];
let db = blank(), tab = 'Dashboard', month = iso(new Date()).slice(0,7), hasPin = false, isLocked = true;   // locked until start() has the data or shows the login
let filter = {q:'',from:'',to:'',account:'',type:'',cat:'',page:0};

const today = () => iso(new Date());
const say = t => window.store.msg(t), sure = t => window.store.msg(t,true);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money = n => (n<-0.004?'-':'') + esc(db.currency) + Math.abs(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const sum = (a,f=x=>x.amount) => round(a.reduce((s,x)=>s+f(x),0));
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const shift = (m,n) => addMonths(m+'-01',n).slice(0,7);
const label = m => parse(m+'-01').toLocaleDateString('en',{month:'short',year:'2-digit'});
const inMonth = (m,type) => db.tx.filter(t=>t.date.startsWith(m) && (!type || t.type===type));
const acct = id => db.accounts.find(a=>a.id===id);
const acctName = id => acct(id)?.name ?? '';
const acctTag = id => { const n = logoFor(acct(id)?.bank) || logoFor(acctName(id)); return (n?`<span class="logo tiny logo-${n}"></span>`:'')+esc(acctName(id)); };
const saved = g => sum(g.deposits);
const owing = l => round(l.amount - sum(l.payments));
const byCat = list => { const m = {}; for (const t of list) m[t.category]=round((m[t.category]||0)+t.amount); return Object.entries(m).map(([k,v])=>[esc(k),v]).sort((a,b)=>b[1]-a[1]); };

function balances(upTo='9999-12-31'){
  const b = Object.fromEntries(db.accounts.map(a=>[a.id,a.opening]));
  const move = (id,n) => { if (id in b) b[id]=round(b[id]+n); };
  for (const t of db.tx) if (t.date<=upTo){
    if (t.type==='income') move(t.account,t.amount);
    else { move(t.account,-t.amount); if (t.type==='transfer') move(t.to,t.amount); }
  }
  for (const l of db.loans){ const s = l.dir==='lent'?-1:1;
    if (l.date<=upTo) move(l.account,s*l.amount);
    for (const p of l.payments) if (p.date<=upTo) move(p.account,-s*p.amount); }
  for (const d of db.deposits){
    for (const x of d.payments) if (x.date<=upTo) move(x.account,-x.amount);
    if (d.closed && d.closed.date<=upTo) move(d.closed.account,d.closed.amount); }
  return b;
}
const totals = () => {
  const bal = balances(), cash = sum(Object.values(bal),x=>x);
  const assets = sum(db.worth.filter(w=>w.kind==='asset')), debts = sum(db.worth.filter(w=>w.kind==='liability'));
  const lent = sum(db.loans.filter(l=>l.dir==='lent'),owing), borrowed = sum(db.loans.filter(l=>l.dir==='borrowed'),owing);
  const locked = sum(db.deposits.filter(d=>!d.closed).flatMap(d=>d.payments));
  return { bal, cash, assets, debts, lent, borrowed, locked, net: round(cash+assets+lent+locked-debts-borrowed) };
};
function health(m){
  const inc = sum(inMonth(m,'income')), exp = sum(inMonth(m,'expense')), t = totals();
  const past = [0,-1,-2].map(n=>sum(inMonth(shift(m,n),'expense'))).filter(x=>x>0);
  const avg = past.length ? sum(past,x=>x)/past.length : 0;
  const cover = avg ? Math.max(0,t.cash)/avg : 0;
  const owe = t.debts+t.borrowed+Math.max(0,-t.cash), own = t.assets+t.lent+Math.max(0,t.cash);
  const limits = Object.entries(db.budgets), ok = limits.filter(([c,b])=>sum(inMonth(m,'expense').filter(x=>x.category===c))<=b).length;
  const parts = [
    ['Savings rate', inc ? Math.max(0,Math.min(1,(inc-exp)/inc/0.2))*40 : 0, 40, inc?Math.round((inc-exp)/inc*100)+'% of income':'No income yet'],
    ['Emergency fund', Math.min(1,cover/6)*30, 30, avg?cover.toFixed(1)+' months of spending':'No expenses yet'],
    ['Low debt', owe ? Math.max(0,1-owe/(own||1))*15 : 15, 15, owe?money(owe)+' owed':'No debts'],
    ['Within budget', limits.length ? ok/limits.length*15 : 0, 15, limits.length?`${ok} of ${limits.length} budgets`:'No budgets set']
  ];
  return { score: Math.round(sum(parts,p=>p[1])), parts };
}
function forecast(){
  const now = today(), m = now.slice(0,7), last = new Date(+m.slice(0,4), +m.slice(5), 0).getDate(), end = m+'-'+String(last).padStart(2,'0');
  let value = sum(Object.values(balances(now)),x=>x);
  for (const t of db.tx) if (t.date>now && t.date<=end && t.type!=='transfer') value += t.type==='income'?t.amount:-t.amount;
  for (const r of db.recurring) for (let n=r.count; n<r.count+10; n++){ const d=step(r.start,r.freq,n); if (d>end) break; if (r.type!=='transfer') value += r.type==='income'?r.amount:-r.amount; }
  for (const b of db.bills) if (b.due<=end) value -= b.amount;
  for (const d of db.deposits) if (!d.closed && d.kind==='dps') for (let n=d.count; n<d.months; n++){ if (addMonths(d.start,n)>end) break; value -= d.amount; }
  const from = addMonths(now,-1), daily = sum(db.tx.filter(t=>t.type==='expense' && !t.auto && t.date>from && t.date<=now && t.category!=='House rent'))/30;
  return round(value - daily*(last - +now.slice(8)));
}
function postRecurring(){
  let n = 0; const now = today();
  for (const r of db.recurring) for (let i=0;i<600;i++){
    const date = step(r.start,r.freq,r.count); if (date>now) break;
    const id='r'+r.id+'-'+date;   // the same on every device, so two devices never add it twice
    db.tx.push({id:db.tx.some(t=>t.id===id)?uid():id,type:r.type,amount:r.amount,category:r.category,sub:r.sub||'',account:r.account,to:r.to,note:r.note,date,auto:true,rec:r.id,brand:r.brand||''}); r.count++; n++;
  }
  for (const d of db.deposits) if (!d.closed) for (let i=0;i<600 && d.count<(d.kind==='dps'?d.months:1);i++){
    const date = addMonths(d.start,d.count); if (date>now) break;
    d.payments.push({date,amount:d.amount,account:d.account}); d.count++; n++;
  }
  return n;
}
const dueBills = () => { const soon = new Date(); soon.setDate(soon.getDate()+7); return db.bills.filter(b=>b.due<=iso(soon)).sort((a,b)=>a.due.localeCompare(b.due)); };

function valid(d){
  const num = n => typeof n==='number' && isFinite(n), str = s => typeof s==='string', arr = (a,f) => Array.isArray(a) && a.every(x=>x && f(x));
  if (!d || ![1,2].includes(d.version) || !str(d.currency) || !d.budgets || typeof d.budgets!=='object') return false;
  if (!arr(d.tx,t=>num(t.amount)&&str(t.date)&&['income','expense','transfer'].includes(t.type))) return false;
  if (!arr(d.goals,g=>num(g.target)&&arr(g.deposits,x=>num(x.amount))) || !arr(d.worth,w=>num(w.amount))) return false;
  return d.version===1 || (arr(d.accounts,a=>str(a.id)&&num(a.opening)) && arr(d.recurring,r=>num(r.amount)&&str(r.start)&&num(r.count))
    && (d.deposits===undefined || arr(d.deposits,x=>num(x.amount)&&num(x.months)&&str(x.start)&&arr(x.payments,y=>num(y.amount)))) && arr(d.bills,b=>num(b.amount)&&str(b.due)) && arr(d.loans,l=>num(l.amount)&&arr(l.payments,p=>num(p.amount))) && d.cats && typeof d.cats.income==='object' && typeof d.cats.expense==='object');
}
function upgrade(d){
  if (d.version===2) return addReady({ ...d, deposits:d.deposits||[] });
  const n = { ...blank(), currency:d.currency, budgets:d.budgets, goals:d.goals, worth:d.worth };
  n.tx = d.tx.map(t=>({...t,sub:'',account:'cash'}));
  return n;
}

// ---------- shared pieces ----------
// limits pass "over", savings do not. Only the status theme colours the s- classes.
// Fixed costs are meant to be used in full, so they only turn red when over.
const FIXED = ['House rent','Loan / DPS EMI'];
const level = (v,max,cat) => FIXED.includes(cat) ? (max>0 && v>max ? 'stop' : 'ok') : max>0 && v>=max ? 'stop' : max>0 && v>=max*0.8 ? 'care' : 'ok';
const statusPill = (v,max,cat) => isStatus() && max>0 ? `<span class="pill ${{ok:'good',care:'warn',stop:'bad'}[level(v,max,cat)]}">${v>max?'Over limit':{ok:v>=max?'Paid':'On track',care:'Careful',stop:'Limit reached'}[level(v,max,cat)]}</span>` : '';
const prog = (v,max,over,cat) => `<div class="prog ${over?'over':''} s-${over===undefined?'save':level(v,max,cat)}"><i style="width:${max>0?Math.max(0,Math.min(100,v/max*100)):0}%"></i></div>`;
const card = (t,v,c='') => `<div class="card"><div class="mute">${t}</div><div class="big ${c}">${v}</div></div>`;
const hero = (t,v,i) => `<div class="card hero h${i}"><div class="mute">${t}</div><div class="big">${v}</div></div>`;
const btn = (act,text,id='',cls='') => `<button class="${cls}" data-act="${act}" data-id="${esc(id)}">${text}</button>`;
const actions = (k,id) => btn('edit-'+k,'Edit',id)+btn('del-'+k,'Delete',id);
const head = (title,extra='') => `<header><h2>${title}</h2>${extra}</header>`;
const monthPick = () => `<input type="month" id="month" value="${month}">`;
const add = (act,text) => btn(act,'+ '+text,'','primary');
const table = (heads,rows,none='Nothing added yet.') => rows.length ? `<table><tr>${heads.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.join('')}</table>` : `<p class="mute">${none}</p>`;
const opts = (list,sel) => list.map(([v,t])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(t)}</option>`).join('');
const names = list => list.map(x=>[x,x]);
const accountOpts = () => db.accounts.map(a=>[a.id,a.name]);

// key: [name, note, background, sample colours]. The colours themselves are in style.css.
const THEMES = {
  jar:['Orange','Cream and orange','#fff8ec',['#c2480a','#ffd9a8','#2b2118']],
  blue:['Blue','Light blue and navy','#f4f7fd',['#1d4ed8','#cbdcff','#0f1b33']],
  green:['Green','Deep green and mint','#f5f6f8',['#0f6b52','#d5e9e1','#12151c']],
  status:['Status colours','Colours show the status','#f6f7f9',['#157f3c','#e08a00','#c62828','#1d5fd1']]
};
// the old lime theme ('timeline', earlier 'light') was replaced by blue
const themeName = () => db.theme==='timeline'||db.theme==='light' ? 'blue' : Object.hasOwn(THEMES,db.theme||'') ? db.theme : 'jar';
const isStatus = () => themeName()==='status';
function render(){
  if (isLocked) return;
  $('#tabs').innerHTML = '<p class="group">Main menu</p>' + TABS.map(([t,i])=>`${t==='Insights'?'<p class="group">Support</p>':''}<button class="${t===tab?'on':''}" data-tab="${esc(t)}">${icon(t)}${esc(t)}</button>`).join('') + (hasPin?`<button data-act="lock">${icon('lock')}Lock now</button>`:'');
  document.documentElement.dataset.theme = themeName(); document.documentElement.dataset.icons = iconStyle(); localStorage.setItem('finance-manager-look',themeName());
  $('#view').innerHTML = `<div class="top"><form id="find"><input placeholder="Search transactions and press Enter"></form><button data-tab="Settings" title="Settings">${icon('Settings','mono')}</button><button data-tab="Bills &amp; recurring" title="Bills due">${icon('bell','mono')}${dueBills().length?'<i class="dot"></i>':''}</button></div>` + views[tab]();
  $('#find').onsubmit = e => { e.preventDefault(); filter={q:e.target.querySelector('input').value,from:'',to:'',account:'',type:'',cat:'',page:0}; tab='Transactions'; render(); };
  if (tab==='Calculators') calculate();
}
async function commit(){
  try { await window.store.save(Sync.fileData()); } catch(e) { say('Could not save your data: '+e.message); }
  render(); Sync.soon();
}
// Ready-made accounts offered in every form. One is only created when an entry using it is saved.
const READY = [['Bank','bank'],['bKash','mobile'],['Nagad','mobile'],['Rocket','mobile'],['Upay','mobile'],['Credit card','card']];
// A bank can hold several accounts: { bank:'City Bank', label:'Savings', name:'City Bank · Savings' }
const BANKS = ['AB Bank','Agrani Bank','Al-Arafah Islami Bank','Bank Asia','BRAC Bank','City Bank','Dhaka Bank','Dutch-Bangla Bank','Eastern Bank','EXIM Bank','IFIC Bank','Islami Bank','Jamuna Bank','Janata Bank','Mutual Trust Bank','NCC Bank','ONE Bank','Prime Bank','Pubali Bank','Rupali Bank','Shahjalal Islami Bank','Sonali Bank','Southeast Bank','Standard Chartered','Trust Bank','United Commercial Bank'];
// Companies that also take DPS and FDR money
const FINANCE = ['Bangladesh Finance','DBH Finance','IDLC Finance','IPDC Finance','Islamic Finance & Investment','LankaBangla Finance','MIDAS Financing','National Housing Finance','United Finance'];
const low = s => String(s||'').trim().toLowerCase();
const bankOf = a => a.kind!=='bank' ? '' : a.bank || BANKS.find(b=>low(a.name)===low(b)||low(a.name).startsWith(low(b)+' ')) || a.name;
const labelOf = a => a.label || (low(a.name).startsWith(low(bankOf(a))) ? a.name.trim().slice(bankOf(a).length).replace(/^[\s·-]+/,'') : a.name);
const bankName = (bank,label) => bank + (label ? ' · '+label : '');
const nameTaken = (name,id) => db.accounts.some(a=>a.id!==id && low(a.name)===low(name));
const readyOpts = () => [...READY.filter(([n,k]) => k==='bank' || !db.accounts.some(a=>low(a.name)===low(n) || (a.kind===k && k!=='mobile'))).map(([n,k])=>['new:'+n,k==='bank'&&db.accounts.some(a=>a.kind==='bank')?'Another bank':n]), ['new:','+ Other account']];
const ACCOUNT_FIELDS = ['account','to'];
function newAccount(name){
  const old = db.accounts.find(a=>a.name.trim().toLowerCase()===name.toLowerCase()); if (old) return old.id;
  const a = {id:uid(),name,kind:(READY.find(r=>r[0]===name)||[0,'bank'])[1],opening:0,limit:0,dueDay:0}; if (BANKS.includes(name)) a.bank = name; db.accounts.push(a); return a.id;
}
function wireAccounts(f){
  for (const n of ACCOUNT_FIELDS){ const s = f.querySelector(`select[name=${n}]`); if (!s) continue;
    const box = document.createElement('div'); s.after(box);
    const show = () => { box.innerHTML = !s.value.startsWith('new:') ? '' : (s.value==='new:'?`<input name="${n}_name" placeholder="Account name" maxlength="40" required>`:s.value==='new:Bank'?`<select name="${n}_bank" aria-label="Which bank">${opts([['','Which bank?'],...names(BANKS)])}</select>`:'')+'<small>New account, starts at 0. Set its opening balance on the Accounts page.</small>'; };
    s.addEventListener('change',show); show(); }
}
// done() may return an error string, which keeps the dialog open
function ask(title, fields, done, ok='Save'){
  const f = $('#form');
  f.innerHTML = `<h3>${title}</h3>` + fields.map(x=>`<label data-f="${x.name}">${x.label}${x.options
    ? `<select name="${x.name}">${opts(ACCOUNT_FIELDS.includes(x.name)?[...x.options,...readyOpts()]:x.options,x.value)}</select>`
    : `<input name="${x.name}" type="${x.type||'text'}" value="${esc(x.value)}" ${x.type==='number'?'step="any" '+(x.min!==undefined?`min="${x.min}"`:''):''} ${x.optional?'':'required'}>`}</label>`).join('')
    + `<div class="row"><button type="button" data-act="cancel">Cancel</button><button class="primary">${ok}</button></div>`;
  f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)), before = [...db.accounts];
    for (const n of ACCOUNT_FIELDS){ const typed = (v[n+'_name']||'').trim(); delete v[n+'_name']; const bank = v[n+'_bank']; delete v[n+'_bank'];
      if (v[n]?.startsWith('new:') && !(n==='to' && v.type!=='transfer')){ const name = bank||v[n].slice(4)||typed; if (!name){ db.accounts = before; return say('Type a name for the account.'); } v[n] = newAccount(name); } }
    const err = await done(v); if (err){ db.accounts = before; return say(err); } $('#dlg').close(); commit(); };
  wireAccounts(f);
  $('#dlg').showModal();
}

function lockScreen(){
  Sync.stop(); isLocked = true; db = blank(); $('#dlg').close(); document.body.classList.add('locked');
  $('#view').innerHTML = `<div class="card lock"><h2>${icon('lock','xl')}<br>Finance Manager</h2><form id="unlock"><input type="password" id="pin" placeholder="PIN or password" autofocus required><button class="primary">Unlock</button></form><p class="bad" id="err"></p></div>`;
  $('#unlock').onsubmit = async e => { e.preventDefault(); $('#err').textContent='Checking…';
    if (await window.store.unlock($('#pin').value)) start(); else { $('#err').textContent='Wrong PIN. Try again.'; $('#pin').select(); } };
}
async function lockNow(){ if (hasPin && !isLocked){ await window.store.lock(); lockScreen(); } }
let idle; const poke = () => { clearTimeout(idle); idle = setTimeout(lockNow, 5*60*1000); };
['mousemove','keydown','click'].forEach(n=>document.addEventListener(n,poke));

let logosReady = false;
async function start(){
  document.documentElement.dataset.theme ||= localStorage.getItem('finance-manager-look') || 'jar';
  if (!logosReady){ logosReady = true; try { setLogos(await window.store.logos()); } catch(e) { /* the built-in icons still work */ } }
  await readLogin(); if (needsLogin()) return loginScreen();
  await window.store.profile(session ? session.id : '');
  const r = await window.store.load();
  if (r.locked){ hasPin = true; return lockScreen(); }
  if (r.damaged) say('Your data file was damaged. A copy was kept at:\n'+r.damaged);
  if (session && !r.data?._sync) return Sync.setup();
  Sync.begin(r.data);
  if (r.data && !valid(r.data)){ Sync.stop(); $('#view').textContent='The data file could not be read. It has not been changed.'; return; }
  isLocked = false; document.body.classList.remove('locked'); hasPin = !!r.hasPin;
  db = r.data ? upgrade(r.data) : blank(); Sync.ready();
  const posted = Sync.on() ? 0 : postRecurring(), due = dueBills();
  if (posted || (r.data && r.data.version===1)) await window.store.save(db);
  if (due.length && 'Notification' in window) new Notification('Finance Manager', { body: `${due.length} bill(s) due within 7 days` });
  poke(); render(); if (Sync.on()) Sync.first();
}
