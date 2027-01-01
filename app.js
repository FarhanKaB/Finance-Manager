'use strict';
const DEF_CATS = {
  income: {'Salary':[],'Business':[],'House rent':[],'Investment':[],'Interest':[],'Other income':[]},
  expense: {'Food':[],'House rent':[],'Transport':['Fuel'],'Utilities':['Electricity','Gas','Water'],'Education':[],'Health':[],'Shopping':[],'Instalments':[],'Tax':[],'Zakat':[],'Gifts':[],'Donations':[],'Vacation':[],'Home maintenance':[],'Other':[]}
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
const digits = new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}), shortMonth = new Intl.DateTimeFormat('en',{month:'short',year:'2-digit'});   // made once, because making them is slow
const money = n => (n<-0.004?'-':'') + esc(db.currency) + digits.format(Math.abs(n));
const sum = (a,f=x=>x.amount) => round(a.reduce((s,x)=>s+f(x),0));
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const shift = (m,n) => addMonths(m+'-01',n).slice(0,7);
const label = m => shortMonth.format(parse(m+'-01'));
const monthName = new Intl.DateTimeFormat('en',{month:'short',year:'numeric'});
let byMonth = null;   // only while a page is drawn: the entries of each month, sorted out once instead of for every number
const sorted = () => { if (!byMonth.size) for (const t of db.tx){ const k=t.date.slice(0,7), l=byMonth.get(k); if (l) l.push(t); else byMonth.set(k,[t]); } return byMonth; };
const inMonth = (m,type) => (byMonth ? sorted().get(m)||[] : db.tx.filter(t=>t.date.startsWith(m))).filter(t=>!type || t.type===type);
// The time a page shows: a day, a month, a year or any two dates. `month` follows it, for what is only counted by month: budgets and the health score.
const TIMES = [['day','Day'],['month','Month'],['year','Year'],['custom','Custom']], FIRST_DAY = '1950-01-01', LAST_DAY = '2099-12-31';
const timeOf = (kind,d) => kind==='day' ? [d,d] : kind==='year' ? [d.slice(0,4)+'-01-01',d.slice(0,4)+'-12-31'] : [d.slice(0,7)+'-01',monthEnd(d)];
let span = {kind:'month',from:month+'-01',to:monthEnd(month)};
const within = (d,p=span) => p.from<=d && d<=p.to;
function setTime(kind,from,to){
  if (from<FIRST_DAY || to>LAST_DAY) return; const now = iso(new Date());
  span = {kind,from,to}; month = (within(now)?now:to).slice(0,7);
}
const timeName = (kind,from,to) => kind==='day'||from===to ? onDay(from) : kind==='month' ? monthName.format(parse(from)) : kind==='year' ? from.slice(0,4) : onDay(from)+' to '+onDay(to);
// what is shown, and the time just before it to compare with: the day, month or year before, or as many days before
function period(){
  const {kind,from,to} = span, end = addDays(from,-1), [a,b] = kind==='custom' ? [addDays(from,-daysIn(from,to)),end] : timeOf(kind,end);
  return {kind,from,to,name:timeName(kind,from,to),before:{from:a,to:b,name:timeName(kind,a,b)}};
}
const inTime = (p,type) => (byMonth ? [...sorted()].filter(([k])=>k>=p.from.slice(0,7)&&k<=p.to.slice(0,7)).flatMap(([,l])=>l) : db.tx).filter(t=>within(t.date,p) && (!type || t.type===type));
// after an entry is saved the page goes to its date, but dates chosen by hand stay
const showDate = d => { if (span.kind!=='custom' && !within(d)) setTime(span.kind,...timeOf(span.kind,d)); };
// a page that was showing the day, month or year that just ended moves on with it
const newDay = old => { if (within(old)) setTime(span.kind,...(span.kind==='custom'?[span.from,span.to]:timeOf(span.kind,today()))); };
function switchTime(kind){ const p = span, d = within(today()) ? today() : p.to; setTime(kind,...(kind==='custom'?[p.from,p.to]:timeOf(kind,d))); }
function moveTime(n){ const d = span.kind==='day' ? addDays(span.from,n) : addMonths(span.from,n*(span.kind==='year'?12:1)); setTime(span.kind,...timeOf(span.kind,d)); }
// the bars of a chart: the last 7 days, the last 6 months, the 12 months of a year, or the chosen dates cut into days, weeks, months or years
function slices(p){
  const months = (m,n) => Array.from({length:n},(_,i)=>{ const x = shift(m,i); return {from:x+'-01',to:monthEnd(x),short:label(x),name:monthName.format(parse(x+'-01'))}; });
  const days = (from,n) => Array.from({length:n},(_,i)=>{ const d = addDays(from,i); return {from:d,to:d,short:+d.slice(8)+' '+label(d.slice(0,7)).slice(0,3),name:onDay(d)}; });
  const cut = list => list.map(x=>{ const from = x.from<p.from?p.from:x.from, to = x.to>p.to?p.to:x.to; return from===x.from&&to===x.to ? x : {...x,from,to,name:timeName('custom',from,to)}; });
  const m = p.from.slice(0,7), n = daysIn(p.from,p.to), k = (+p.to.slice(0,4)-+p.from.slice(0,4))*12 + +p.to.slice(5,7) - +p.from.slice(5,7) + 1;
  if (p.kind==='day') return days(addDays(p.from,-6),7);
  if (p.kind==='month') return months(shift(m,-5),6);
  if (p.kind==='year') return months(m,12).map(x=>({...x,short:x.short.slice(0,3)}));
  if (n<=14) return days(p.from,n);
  if (n<=98) return cut(days(p.from,n).filter((_,i)=>i%7===0).map(x=>({...x,to:addDays(x.from,6),name:timeName('custom',x.from,addDays(x.from,6))})));
  if (k<=14) return cut(months(m,k));
  const used = db.tx.filter(t=>within(t.date,p)).map(t=>+t.date.slice(0,4)).sort((a,b)=>a-b), y = used[0] || +p.to.slice(0,4), z = used.at(-1) || y;   // years with nothing before the first or after the last entry are left out
  return cut(Array.from({length:z-y+1},(_,i)=>{ const x = String(y+i); return {from:x+'-01-01',to:x+'-12-31',short:x,name:x}; }));
}
// the texts under the bars: only as many as fit, and a month or year is written once, where it starts
function barNames(cuts,most){
  const every = Math.ceil(cuts.length/most); let last = cuts[0]?.short.includes(' ') && isNaN(cuts[0].short.split(' ')[0]) ? cuts[0].short.split(' ')[1] : '';
  return cuts.map(({short},i)=>{ if (i%every) return ''; const [a,b] = short.split(' '); if (!b || b!==last){ last = b; return short; } return a; });
}
const slicesName = p => p.kind==='day' ? (p.to===today()?'last 7 days':'7 days up to '+p.name) : p.kind==='month' ? (within(today(),p)?'last 6 months':'6 months up to '+p.name) : p.name;
const acct = id => db.accounts.find(a=>a.id===id);
const acctName = id => acct(id)?.name ?? '';
const acctTag = id => { const n = logoFor(acct(id)?.bank) || logoFor(acctName(id)); return (n?`<span class="logo tiny logo-${n}"></span>`:'')+esc(acctName(id)); };
const saved = g => sum(g.deposits);
const owing = l => round(l.amount - sum(l.payments));
const byCat = list => { const m = {}; for (const t of list) m[t.category]=round((m[t.category]||0)+t.amount); return Object.entries(m).map(([k,v])=>[esc(k),v]).sort((a,b)=>b[1]-a[1]); };

// Something that someone else paid for has the type 'treat' and no account. It is listed, but it is never spending: no balance, budget, goal, report or forecast counts it.
// It uses the expense categories, so ask kindOf() for the kind of category an entry has.
const kindOf = t => t.type==='treat' ? 'expense' : t.type || 'expense', TREAT = 'Paid by someone';
// what each thing does to the accounts, as [account, change, date]
const txMoves = t => !t || t.type==='treat' ? [] : t.type==='income' ? [[t.account,t.amount,t.date]] : [[t.account,-t.amount,t.date],...(t.type==='transfer'?[[t.to,t.amount,t.date]]:[])];
const lentMoves = l => { const s = l.dir==='lent'?-1:1; return [[l.account,s*l.amount,l.date],...l.payments.map(p=>[p.account,-s*p.amount,p.date])]; };
const depMoves = d => [...d.payments.map(x=>[x.account,-x.amount,x.date]),...(d.closed?[[d.closed.account,d.closed.amount,d.closed.date]]:[])];
function balances(upTo='9999-12-31'){
  const b = Object.fromEntries(db.accounts.map(a=>[a.id,a.opening]));
  const move = ([id,n,date]) => { if (date<=upTo && id in b) b[id]=round(b[id]+n); };
  for (const t of db.tx) txMoves(t).forEach(move);
  for (const l of db.loans) lentMoves(l).forEach(move);
  for (const d of db.deposits) depMoves(d).forEach(move);
  return b;
}
const plain = n => (n<0?'-':'')+db.currency+Math.abs(n).toLocaleString('en-IN',{maximumFractionDigits:2});   // for messages, which are not HTML
const allMoves = () => [...db.tx.flatMap(txMoves),...db.loans.flatMap(lentMoves),...db.deposits.flatMap(depMoves)];
const dayText = d => `<span class="nb">${esc(d)}</span>`;   // a date in a sentence, never broken over two lines
const onDay = d => parse(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
// Nobody can spend, move, lend or pay back money an account does not have, on that day or on any day after it. Returns what is wrong, or ''.
// add: the new moves, undo: the moves they replace. since: days before it are not looked at; automatic entries use it, because they wait until the money is there.
// A credit card can go down to its limit, so it needs one.
function lacks(add,undo=[],since=''){
  const every = allMoves();
  for (const id of new Set([...add,...undo].map(m=>m[0]))){
    const a = acct(id); if (!a) continue; const mine = list => list.filter(m=>m[0]===id), plus = mine(add), minus = mine(undo);
    if (a.kind==='card' && !a.limit){ const out = l => sum(l.filter(m=>m[1]<0),m=>-m[1]); if (out(plus)>out(minus)+0.004) return `Set the credit limit of ${pickName(a)} first. You can do that on the Accounts page, with Edit.`; continue; }
    const from = [...plus,...minus].map(m=>m[2]).reduce((x,y)=>x<y?x:y), first = from<since ? since : from, days = new Map([[first,[0,0,0]]]);
    [mine(every),plus,minus].forEach((list,n)=>{ for (const [,v,date] of list){ const d = date<first ? first : date; if (!days.has(d)) days.set(d,[0,0,0]); days.get(d)[n] += v; } });
    let had = a.opening+(a.kind==='card'?a.limit:0), more = 0, less = 0;
    for (const [day,[x,y,z]] of [...days].sort((p,q)=>p[0]<q[0]?-1:1)){
      had += x; more += y; less += z; const has = round(had-less), change = round(more), when = day===today() ? '' : ` on ${onDay(day)}`;
      if (change<round(less)-0.004 && has+change<-0.004) return change>=0 || !plus.length ? `${pickName(a)} would go below zero${when}, because that money is already used.`
        : `Not enough money. ${pickName(a)} ${day>today()?'will have':day<today()?'had':'has'} ${plain(has)}${a.kind==='card'?' left to use':''}${when}, but this needs ${plain(-change)}.`;
    }
  }
  return '';
}
// accounts that are below zero now or will be, as [account, amount]
const belowZero = () => { const now = balances(today()), end = balances(); return db.accounts.filter(a=>a.kind!=='card').map(a=>[a,Math.min(now[a.id],end[a.id])]).filter(([,v])=>v<-0.004); };
const zeroNote = was => { const l = belowZero().filter(([a,v])=>!was.some(([x,y])=>x.id===a.id && y<=v)); return l.length ? `\n\nAfter this, these accounts are below zero: ${l.map(([a,v])=>pickName(a)+' '+plain(v)).join(', ')}. Correct their opening balance on the Accounts page.` : ''; };
// what an account may be: only a card can owe money, and it needs a limit
function badAccount(n,old){
  if (n.kind==='card') return n.limit>0 ? '' : 'Type the credit limit of the card.';
  const was = old ? old.opening : 0, moved = old && acct(old.id) ? Math.min(balances(today())[old.id],balances()[old.id])-was : 0, left = round(moved+n.opening);
  return left<-0.004 && (!old || old.kind==='card' || n.opening<was) ? (moved ? `This cannot be saved. ${n.name} would be ${plain(left)}. Only a credit card can go below zero.` : 'Only a credit card can start below zero. Money you owe can be added under Assets & debts.') : '';
}
// savings goals are part of the money in the accounts, so together they cannot be more than that
const ownMoney = () => { const b = balances(today()); return sum(db.accounts.filter(a=>a.kind!=='card'),a=>Math.max(0,b[a.id])); };
const setAside = () => sum(db.goals,saved);
// what is true today: money dated later is not there yet
const totals = () => {
  const now = today(), past = list => list.filter(x=>x.date<=now), bal = balances(now), cash = sum(Object.values(bal),x=>x);
  const assets = sum(db.worth.filter(w=>w.kind==='asset')), debts = sum(db.worth.filter(w=>w.kind==='liability')), open = dir => sum(past(db.loans.filter(l=>l.dir===dir)),l=>l.amount-sum(past(l.payments)));
  const lent = open('lent'), borrowed = open('borrowed'), locked = sum(db.deposits.filter(d=>!d.closed||d.closed.date>now).flatMap(d=>past(d.payments)));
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
  for (const t of db.tx) if (t.date>now && t.date<=end && t.type!=='transfer' && t.type!=='treat') value += t.type==='income'?t.amount:-t.amount;
  for (const r of db.recurring) for (let n=r.count; n<r.count+10; n++){ const d=step(r.start,r.freq,n); if (d>end) break; const p=planOf(r,d); if (r.type!=='transfer' && !p.treat) value += r.type==='income'?p.amount:-p.amount; }
  for (const b of db.bills) for (let n=0; n<10; n++){ const d = b.freq ? step(b.first||b.due,b.freq,(b.count||0)+n) : b.due; if (d>end) break; value -= b.amount; if (!b.freq) break; }
  for (const d of db.deposits) if (!d.closed && d.kind==='dps') for (let n=d.count; n<d.months; n++){ if (addMonths(d.start,n)>end) break; if (!planOf(d,addMonths(d.start,n)).treat) value -= d.amount; }
  const from = addMonths(now,-1), daily = sum(db.tx.filter(t=>t.type==='expense' && !t.auto && t.date>from && t.date<=now && baseCat(t.category)!=='House rent'))/30;
  return round(value - daily*(last - +now.slice(8)));
}
// One coming payment of a repeating entry or a DPS can be different: x.next = {date, account, to, amount}. It is used for that date only and then forgotten. No account means that someone else pays it.
const dueOf = x => x.kind ? addMonths(x.start,x.count) : step(x.start,x.freq,x.count);
const planOf = (x,date=dueOf(x)) => { const p = x.next; return p && p.date===date && [p.account,p.to].every(id=>!id||acct(id)) ? {...x,...p,treat:!p.account} : x; };
const waiting = new Set();   // automatic entries whose account does not have enough money yet; they are added once it does
const waitPill = id => { const a = waiting.has(id) && acct([...db.recurring,...db.deposits].filter(x=>x.id===id).map(x=>planOf(x).account)[0]); return waiting.has(id) ? ` <span class="pill bad">${a && a.kind==='card' && !a.limit?'Card limit needed':'Not enough money'}</span>` : ''; };
function postRecurring(){
  let n = 0, before; const now = today();
  do {   // again after money came in, so a salary added in the same go can pay the rent
    before = n; waiting.clear();
    for (const r of db.recurring) for (let i=0;i<600;i++){
      const date = step(r.start,r.freq,r.count); if (date>now) break;
      const id='r'+r.id+'-'+date; if (db.tx.some(t=>t.id===id)){ r.count++; delete r.next; continue; }   // the same on every device, so it is never added twice
      const p = planOf(r,date), t = {id,type:p.treat?'treat':r.type,amount:p.amount,category:r.category,sub:r.sub||'',account:p.account,to:p.to,note:r.note,...(r.note?{title:r.note}:{}),date,auto:true,rec:r.id,brand:r.brand||'',...(r.shop?{shop:r.shop}:{}),...(r.via?{via:r.via}:{})};
      if (lacks(txMoves(t),[],now)){ waiting.add(r.id); break; }
      db.tx.push(t); r.count++; delete r.next; n++;
    }
    for (const d of db.deposits) if (!d.closed) for (let i=0;i<600 && d.count<(d.kind==='dps'?d.months:1);i++){
      const date = addMonths(d.start,d.count); if (date>now) break;
      const p = planOf(d,date); if (lacks([[p.account,-d.amount,date]],[],now)){ waiting.add(d.id); break; }
      d.payments.push({date,amount:d.amount,account:p.account,...(p.treat?{treat:true}:{})}); d.count++; delete d.next; n++;
    }
  } while (waiting.size && n>before);
  return n;
}
const dueBills = () => { const soon = new Date(); soon.setDate(soon.getDate()+7); return db.bills.filter(b=>b.due<=iso(soon)).sort((a,b)=>a.due.localeCompare(b.due)); };

function valid(d){
  const num = n => typeof n==='number' && isFinite(n), str = s => typeof s==='string', arr = (a,f) => Array.isArray(a) && a.every(x=>x && f(x));
  if (!d || ![1,2].includes(d.version) || !str(d.currency) || !d.budgets || typeof d.budgets!=='object') return false;
  if (!arr(d.tx,t=>num(t.amount)&&str(t.date)&&['income','expense','transfer','treat'].includes(t.type))) return false;
  if (!arr(d.goals,g=>num(g.target)&&arr(g.deposits,x=>num(x.amount))) || !arr(d.worth,w=>num(w.amount))) return false;
  if (d.renames!==undefined && !arr(d.renames,x=>str(x.kind)&&str(x.from)&&str(x.to))) return false;
  if (d.places!==undefined && !arr(d.places,p=>str(p.id)&&str(p.name)&&(p.group===undefined||str(p.group)))) return false;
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
const FIXED = ['House rent','Instalments','Loan / DPS EMI'];
const level = (v,max,cat) => FIXED.includes(baseCat(cat)) ? (max>0 && v>max ? 'stop' : 'ok') : max>0 && v>=max ? 'stop' : max>0 && v>=max*0.8 ? 'care' : 'ok';
const statusPill = (v,max,cat) => isStatus() && max>0 ? `<span class="pill ${{ok:'good',care:'warn',stop:'bad'}[level(v,max,cat)]}">${v>max?'Over limit':{ok:v>=max?'Paid':'On track',care:'Careful',stop:'Limit reached'}[level(v,max,cat)]}</span>` : '';
const prog = (v,max,over,cat) => `<div class="prog ${over?'over':''} s-${over===undefined?'save':level(v,max,cat)}"><i style="width:${max>0?Math.max(0,Math.min(100,v/max*100)):0}%"></i></div>`;
const card = (t,v,c='') => `<div class="card one"><div class="mute">${t}</div><div class="big ${c}">${v}</div></div>`;
const btn = (act,text,id='',cls='') => `<button class="${cls}" data-act="${act}" data-id="${esc(id)}">${text}</button>`;
const actions = (k,id) => btn('edit-'+k,'Edit',id)+' '+btn('del-'+k,'Delete',id);
const head = (title,extra='') => `<header><h2>${title}</h2>${extra}</header>`;
const monthPick = () => `<input type="month" id="month" aria-label="Month" min="1950-01" max="2099-12" value="${month}">`;
function timePick(){
  const {kind,from,to} = span, date = (id,v,name) => `<input type="date" id="${id}" aria-label="${name}" min="${FIRST_DAY}" max="${LAST_DAY}" value="${v}">`, arrow = (n,sign,name) => `<button type="button" class="arrow" data-act="time-move" data-id="${n}" aria-label="${name} ${kind}" title="${name} ${kind}">${sign}</button>`;
  const y = +from.slice(0,4), now = +today().slice(0,4), used = db.tx.map(t=>+t.date.slice(0,4)).filter(v=>v>=1950&&v<=2099), a = used.reduce((x,v)=>Math.min(x,v),Math.min(y,now-1)), b = used.reduce((x,v)=>Math.max(x,v),Math.max(y,now));
  return `<div class="period"><div class="seg" role="group" aria-label="Time to show">${TIMES.map(([k,t])=>`<button type="button" class="${k===kind?'on':''}" aria-pressed="${k===kind}" data-act="time" data-id="${k}">${t}</button>`).join('')}</div>
    <div class="when">${kind==='custom' ? `<label>From ${date('time-from',from,'From')}</label><label>To ${date('time-to',to,'To')}</label>` : arrow(-1,'‹','Previous')+(kind==='day'?date('time-day',from,'Day'):kind==='year'?`<select id="year" aria-label="Year">${opts(Array.from({length:b-a+1},(_,i)=>[String(b-i),String(b-i)]),String(y))}</select>`:monthPick())+arrow(1,'›','Next')}</div></div>`;
}
const add = (act,text) => btn(act,'+ '+text,'','primary');
// a very long word, like the reference in a bank statement, may break (at an invisible space), so it cannot push a table out of its box
const breakLong = html => html.replace(/>[^<]*[^\s&;<>]{24}[^<]*/g, x => x.replace(/[^\s&;<>]{24,}/g, w => w.replace(/.{8}(?=.)/gu,'$&\u200b')));
const table = (heads,rows,none='Nothing added yet.') => rows.length ? `<table><tr>${heads.map((h,i)=>`<th${/^<td[^>]*class="[^"]*\bnum\b/.test('<td'+(rows[0].split('<td')[i+1]||''))?' class="num"':''}>${h}</th>`).join('')}</tr>${breakLong(rows.join(''))}</table>` : `<p class="mute">${none}</p>`;
const opts = (list,sel) => list.map(([v,t])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(t)}</option>`).join('');
const names = list => list.map(x=>[x,x]);
const accountOpts = () => db.accounts.map(a=>[a.id,pickName(a)]);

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
  document.documentElement.dataset.theme = themeName(); localStorage.setItem('finance-manager-look',themeName());
  byMonth = new Map(); let page; try { page = views[tab](); } finally { byMonth = null; }
  $('#view').innerHTML = `<div class="top"><form id="find"><input placeholder="Search transactions and press Enter"></form><button data-tab="Settings" title="Settings">${icon('Settings','mono')}</button><button data-tab="Bills &amp; recurring" title="Bills due">${icon('bell','mono')}${dueBills().length?'<i class="dot"></i>':''}</button></div>` + page;
  $('#find').onsubmit = e => { e.preventDefault(); filter={q:e.target.querySelector('input').value,from:'',to:'',account:'',type:'',cat:'',page:0}; tab='Transactions'; render(); };
  if (tab==='Calculators') calculate();
}
async function commit(){
  if (waiting.size) postRecurring();   // money may have come in for them
  try { await window.store.save(Sync.fileData()); } catch(e) { say('Could not save your data: '+e.message); }
  render(); Sync.soon();
}
// Ready-made accounts, offered under "Add a new account". One is only created when an entry using it is saved.
const READY = [['Bank','bank'],['bKash','mobile'],['Nagad','mobile'],['Rocket','mobile'],['Upay','mobile'],['Pathao Pay','mobile'],['Credit card','card']];
// A bank can hold several accounts: { bank:'City Bank', label:'Savings', name:'City Bank · Savings' }
const BANKS = ['AB Bank','Agrani Bank','Al-Arafah Islami Bank','Bank Asia','BRAC Bank','City Bank','Dhaka Bank','Dutch-Bangla Bank','Eastern Bank','EXIM Bank','IFIC Bank','Islami Bank','Jamuna Bank','Janata Bank','Mutual Trust Bank','NCC Bank','ONE Bank','Prime Bank','Pubali Bank','Rupali Bank','Shahjalal Islami Bank','Sonali Bank','Southeast Bank','Standard Chartered','Trust Bank','United Commercial Bank'];
// Companies that also take DPS and FDR money
const FINANCE = ['Bangladesh Finance','DBH Finance','IDLC Finance','IPDC Finance','Islamic Finance & Investment','LankaBangla Finance','MIDAS Financing','National Housing Finance','United Finance'];
const low = s => String(s||'').trim().toLowerCase();
const bankOf = a => a.kind!=='bank' ? '' : a.bank || BANKS.find(b=>low(a.name)===low(b)||low(a.name).startsWith(low(b)+' ')) || a.name;
const labelOf = a => a.label || (low(a.name).startsWith(low(bankOf(a))) ? a.name.trim().slice(bankOf(a).length).replace(/^[\s·-]+/,'') : a.name);
const bankName = (bank,label) => bank + (label ? ' · '+label : '');
const nameTaken = (name,id) => db.accounts.some(a=>a.id!==id && low(a.name)===low(name));
const sameBank = bank => db.accounts.filter(a=>bank && low(bankOf(a))===low(bank));
// when a bank has several accounts, the one without a name of its own is called the same as on the Accounts page
const pickName = a => sameBank(bankOf(a)).length>1 && !labelOf(a) ? bankName(bankOf(a),'Main account') : a.name;
const readyNames = () => READY.filter(([n,k]) => k==='bank' || !db.accounts.some(a=>low(a.name)===low(n) || (a.kind===k && k!=='mobile'))).map(([n])=>n);
// forms list only the person's own accounts, by kind; anything new is behind one last choice
const ACCOUNT_GROUPS = [['cash','Cash'],['bank','Banks'],['mobile','Mobile wallets'],['card','Credit cards']];
function accountList(list,sel){
  const kind = v => acct(v)?.kind, groups = ACCOUNT_GROUPS.map(([k,t])=>[t,list.filter(([v])=>kind(v)===k)]).filter(([,l])=>l.length);
  return groups.map(([t,l])=>`<optgroup label="${t}">${opts(l,sel)}</optgroup>`).join('') + opts([...list.filter(([v])=>!ACCOUNT_GROUPS.some(([k])=>k===kind(v))),['new:','+ Add a new account']],sel);
}
const ACCOUNT_FIELDS = ['account','to'];
function newAccount(name,bank='',label='',opening=0,limit=0,kind=''){
  const old = db.accounts.find(a=>a.name.trim().toLowerCase()===name.toLowerCase()); if (old) return old.id;
  const a = {id:uid(),name,kind:kind||(READY.find(r=>r[0]===name)||[0,'bank'])[1],opening,limit,dueDay:0}; if (bank) Object.assign(a,{bank,label}); else if (BANKS.includes(name)) a.bank = name; db.accounts.push(a); return a.id;
}
// How it was paid comes first: cash, a bank, a wallet or a card. Only then the accounts of that kind are shown.
// The ordinary select stays underneath and holds the account.
const PAY_KINDS = [['cash','Cash'],['bank','Bank'],['mobile','Wallet'],['card','Card']], WHICH = {cash:'Which cash?',bank:'Which bank account?',mobile:'Which wallet?',card:'Which card?'}, ADD_ONE = {bank:'+ Add a bank account',mobile:'+ Add a wallet',card:'+ Add a card'};
const PAY_ICON = {cash:'<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',bank:'<path d="M3.5 9.5 12 4.5l8.5 5zM5.5 9.5v8M10 9.5v8M14 9.5v8M18.5 9.5v8M3.5 19.5h17"/>',mobile:'<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.5 18.5h3"/>',card:'<rect x="2.5" y="5" width="19" height="14" rx="2.8"/><path d="M2.5 9.8h19M6 15h4"/>'};
const TICK = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5.2l2.1 2.1L8 3.2"/></svg>';
// Beside each account: what it holds (for a card, the credit that is left). The chosen one also shows what is left after this entry.
// change = what this entry does to the account chosen in each field, like {account:-150,to:150}
function paintHolds(bal=balances(),change={}){
  for (const e of document.querySelectorAll('#form [data-holds]')){
    const a = acct(e.dataset.holds); if (!a) continue;
    const owes = a.kind==='card' && !(a.limit>0), see = v => owes ? round(-v) : round(v+(a.kind==='card'?a.limit:0)), d = e.closest('[aria-pressed=true]') ? change[e.closest('[data-f]').dataset.f]||0 : 0, then = see((bal[a.id]||0)+d);
    e.innerHTML = money(see(bal[a.id]||0)) + (!d ? '' : d<0 && then<-0.004 && !owes ? `<small class="bad">${money(-then)} short</small>` : `<small>${money(then)} ${d<0&&!owes?'left':'after'}</small>`); }
}
const payKind = a => PAY_KINDS.some(([k])=>k===a.kind) ? a.kind : 'bank';
function wireAccounts(f){
  for (const n of ACCOUNT_FIELDS){ const s = f.querySelector(`select[name=${n}]`); if (!s) continue; s.hidden = true;
    const [pay,list,box,some] = ['pay','acc-rows','acc-new','some'].map(c=>{ const d = document.createElement('div'); d.className = c; return d; }); s.after(pay,list,box,some);
    const none = [...s.options].find(o=>!o.value), own = k => db.accounts.filter(a=>payKind(a)===k&&[...s.options].some(o=>o.value===a.id)); let asked = '', back = ['',''];   // asked: the kind that was pressed when there is no account of it yet. back: what was chosen before the switch was turned on
    const set = (v,k='') => { asked = k; s.value = v; s.dispatchEvent(new Event('change')); };
    // the account of this kind that was used last, but not the one at the other side when money is moved
    const likely = k => { const mine = own(k), other = f.querySelector(`select[name=${n==='to'?'account':'to'}]`), free = other && getComputedStyle(other.closest('[data-f]')).display!=='none' ? mine.filter(a=>a.id!==other.value) : mine, l = free.length ? free : mine; return (l.find(a=>a.id===db.tx.findLast(t=>l.some(a=>a.id===t.account))?.account) || l[0])?.id; };
    const show = () => { const v = s.value, a = acct(v), k = a ? payKind(a) : v==='new:' ? asked : '', mine = k ? own(k) : [];
      pay.innerHTML = PAY_KINDS.map(([id,t])=>`<button type="button" data-pay="${id}" aria-pressed="${id===k}"><svg class="ln" viewBox="0 0 24 24" aria-hidden="true">${PAY_ICON[id]}</svg><span>${t}</span></button>`).join(''); pay.classList.toggle('off',!!none&&!v);
      some.innerHTML = none ? `<button type="button" class="pay-none" data-pay="" role="switch" aria-checked="${!v}" aria-pressed="${!v}"><span>${esc(none.text)}${v?'':'<small>Your balance stays the same</small>'}</span><i></i></button>` : '';
      list.setAttribute('role','group'); list.setAttribute('aria-label',WHICH[k]||'');
      const row = a => { const bank = bankOf(a), [name,more] = a.kind==='bank' ? [bank,labelOf(a)||(sameBank(bank).length>1?'Main account':'')] : [a.name,a.kind==='card'?a.limit>0?'Credit left':'You owe':'']; return `<button type="button" data-acc="${esc(a.id)}" aria-pressed="${a.id===v}">${accountTile(a)}<span class="nm">${esc(name)}${more?`<small>${esc(more)}</small>`:''}</span><span class="bl" data-holds="${esc(a.id)}"></span><i class="rd">${TICK}</i></button>`; };
      list.innerHTML = !k || !mine.length ? '' : mine.map(row).join('') + (ADD_ONE[k]?`<button type="button" class="ad" data-acc="new:" aria-pressed="${v==='new:'}"><i>+</i><span class="nm">${ADD_ONE[k].slice(2)}</span></button>`:''); paintHolds();
      for (const b of pay.children) b.onclick = () => { const id = b.dataset.pay; if (id!==k) set(likely(id)||'new:',id); pay.querySelector(`[data-pay="${id}"]`).focus({preventScroll:true}); };
      if (none) some.firstChild.onclick = () => { if (s.value){ back = [s.value,k]; set(''); } else set(...(back[0] ? back : [db.accounts[0]?.id||'new:',''])); some.firstChild.focus({preventScroll:true}); };
      for (const b of list.querySelectorAll('button')) b.onclick = () => { const id = b.dataset.acc; set(id,k); list.querySelector(`[data-acc="${CSS.escape(id)}"]`)?.focus({preventScroll:true}); };
      more(v,k); };
    // a new account, made when the entry is saved
    const more = (v,k) => { if (v!=='new:'){ box.innerHTML = ''; return; }
      const wallets = readyNames().filter(x=>READY.find(r=>r[0]===x)[1]==='mobile'), kinds = {cash:[['Cash','Cash']],bank:[['Bank','Bank']],card:[['Credit card','Credit card']],mobile:[['','Which wallet?'],...names(wallets),['other','Another wallet']]}[k] || [['','What do you want to add?'],...names(readyNames()),['other','Other account']];
      box.innerHTML = `<select name="${n}_new" aria-label="Kind of account" required ${kinds.length===1?'hidden':''}>${opts(kinds)}</select><input type="hidden" name="${n}_kind" value="${k}"><div></div><input name="${n}_open" type="number" min="0" step="any" placeholder="Money in it now" aria-label="Money in it now"><small>Type what the account holds before this entry. Empty means 0.</small>`;
      const kind = box.querySelector('select'), extra = box.querySelector('div');
      kind.onchange = () => { const card = kind.value==='Credit card', open = box.querySelector(`[name^=${n}_]:is([name$=_open],[name$=_limit])`); open.name = n+(card?'_limit':'_open'); open.placeholder = open.ariaLabel = card?'Credit limit':'Money in it now'; open.required = card; box.querySelector('small').textContent = card ? 'The most you can spend with this card.' : 'Type what the account holds before this entry. Empty means 0.';
        extra.innerHTML = kind.value==='other' ? `<input name="${n}_name" placeholder="${k==='mobile'?'Name of the wallet':'Account name'}" aria-label="Account name" maxlength="40" required>` : card && k ? `<input name="${n}_name" placeholder="Name of the card" aria-label="Name of the card" maxlength="40" value="${nameTaken('Credit card')?'':'Credit card'}" required>` : kind.value==='Bank' ? `<select name="${n}_bank" aria-label="Which bank" required>${opts([['','Which bank?'],...names(BANKS),...(k?[['other','Another bank']]:[])])}</select><input name="${n}_label" maxlength="40">` : '';
        const bank = extra.querySelector('select'), label = extra.querySelector('input'); if (!bank) return;
        (bank.onchange = () => { const other = bank.value==='other'; label.required = other || sameBank(bank.value).length>0; label.placeholder = label.ariaLabel = other ? 'Name of the bank' : label.required ? 'Name needed, like Salary' : 'Name, like Savings (optional)'; })(); };
      if (kinds.length===1) kind.onchange(); };
    s.addEventListener('change',()=>{ show(); asked = ''; }); show(); }
}
// done() may return an error string, which keeps the dialog open
// The title and × stay at the top of every form, and Save stays at the bottom, so nobody has to scroll to leave or to save.
const CROSS = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11"/></svg>';
const formTop = title => `<div class="fh"><i class="grab"></i><div><h3>${title}</h3><button type="button" class="x" data-act="cancel" aria-label="Close">${CROSS}</button></div></div>`;
let opened = null;   // what the form held when it was opened
const formNow = () => JSON.stringify([...new FormData($('#form'))]);
const stay = () => { $('#dlg .lv')?.remove(); $('#form').inert = false; };
// × , Esc and a swipe down come here. It asks only when something was typed or chosen.
function leave(){
  const d = $('#dlg'), f = $('#form'); if (!d.open || d.querySelector('.lv')) return;
  if (!f.querySelector('.fb') || opened===null || formNow()===opened) return d.close();
  const q = document.createElement('div'); q.className = 'lv'; q.innerHTML = '<div role="alertdialog" aria-labelledby="lv-t"><h3 id="lv-t">Leave without saving?</h3><p>What you entered will be lost.</p><button type="button" class="primary">Keep editing</button><button type="button" class="no">Leave</button></div>';
  const back = document.activeElement, keep = () => { stay(); if (f.contains(back)) back.focus({preventScroll:true}); };
  q.querySelector('.primary').onclick = keep; q.onclick = e => { if (e.target===q) keep(); }; q.querySelector('.no').onclick = () => d.close();
  f.inert = true; d.append(q); q.querySelector('.primary').focus();
}
$('#dlg').addEventListener('close',()=>{ if ($('#dlg').open) return; stay(); opened = null; });   // still open: another form took its place
$('#dlg').addEventListener('cancel',e=>{ if (e.target===$('#dlg')){ e.preventDefault(); leave(); } });
$('#dlg').addEventListener('scroll',()=>$('#dlg .fh')?.classList.toggle('sc',$('#dlg').scrollTop>4));
document.addEventListener('keydown',e=>{ if (e.key!=='Escape' || e.defaultPrevented || !$('#dlg .fb')) return; e.preventDefault(); const q = $('#dlg .lv .primary'); if (q) q.click(); else leave(); });
function ask(title, fields, done, ok='Save'){
  const f = $('#form'); stay(); opened = null;
  f.innerHTML = formTop(title) + fields.map(x=>x.many ? `<fieldset class="many" data-f="${x.name}"><legend>${x.label}</legend><div>${x.many.map(o=>`<label><input type="checkbox" name="${x.name}" value="${esc(o)}" ${x.value.includes(o)?'checked':''}><span>${esc(o)}</span></label>`).join('')}</div><small>${x.note||''}</small></fieldset>` : `<${x.seg||ACCOUNT_FIELDS.includes(x.name)?'div class="field" role="group"':'label'} data-f="${x.name}">${x.seg?'':x.label}${x.options
    ? `<select name="${x.name}" ${x.seg?'hidden':''}>${(ACCOUNT_FIELDS.includes(x.name)?accountList:opts)(x.options,x.value)}</select>${x.seg?`<div class="sg" role="group" aria-label="${x.label}">${x.options.map(([v,t])=>`<button type="button" data-seg="${v}">${t}</button>`).join('')}</div>`:''}`
    : `<input name="${x.name}" type="${x.type||'text'}" value="${esc(x.value)}" ${x.length?`maxlength="${x.length}"`:''} ${x.type==='number'?`step="any" max="${x.max||(['rate','tax'].includes(x.name)?100:1e12)}" `+(x.min!==undefined?`min="${x.min}"`:''):x.type==='date'?'min="1950-01-01" max="2099-12-31"':''} ${x.optional?'':'required'}>`}</${x.seg||ACCOUNT_FIELDS.includes(x.name)?'div':'label'}>`).join('')
    + `<div class="fb"><button class="primary">${ok}</button></div>`;
  let busy = false;
  f.onsubmit = async e => { e.preventDefault(); if (busy) return; busy = true; try { await send(); } finally { busy = false; } };   // Save pressed twice adds one
  const send = async () => { const all = new FormData(f), v = Object.fromEntries(all), before = [...db.accounts]; for (const x of fields) if (x.many) v[x.name] = all.getAll(x.name);
    if (fields.some(x=>(x.type||'text')==='text' && !x.many && f.elements[x.name]?.required && !f.elements[x.name].value.trim())) return say('A name cannot be only spaces.');
    for (const x of fields) if (x.type==='number' && !['rate','tax','months'].includes(x.name) && v[x.name]) v[x.name] = String(round(+v[x.name]));   // money has two decimals at most
    for (const n of ACCOUNT_FIELDS){ let [kind,bank,label,typed,open,limit,asked] = ['_new','_bank','_label','_name','_open','_limit','_kind'].map(k=>{ const x = (v[n+k]||'').trim(); delete v[n+k]; return x; });
      if (v[n]==='new:' && !(n==='to' && v.type!=='transfer')){ if (bank==='other'){ typed = label; bank = label = ''; kind = 'other'; }
        const name = kind==='Bank' ? bank&&bankName(bank,label) : kind==='other' ? typed : kind==='Credit card' ? typed||kind : kind;
        if (!name || (kind==='Bank' && !label && sameBank(bank).length)){ db.accounts = before; return say(name?'You already have this bank. Give the new account a name, like Salary.':'Choose or type the new account.'); }
        if (asked && nameTaken(name)){ db.accounts = before; return say('You already have an account called '+name+'. Choose it in the list, or give the new one a different name.'); }
        if (kind==='Credit card' && !(+limit>0)){ db.accounts = before; return say('Type the credit limit of the card.'); }
        v[n] = newAccount(name,bank,label,round(+open||0),round(+limit||0),asked); } }
    const err = await done(v); if (err){ db.accounts = before; return err===true ? undefined : say(err); } $('#dlg').close(); commit(); };   // true: the person said no, so the form stays open
  wireAccounts(f);
  for (const g of f.querySelectorAll('.sg')){ const s = g.previousElementSibling, paint = () => { for (const b of g.children) b.setAttribute('aria-pressed',b.dataset.seg===s.value); };
    for (const b of g.children) b.onclick = () => { if (b.dataset.seg!==s.value){ s.value = b.dataset.seg; s.dispatchEvent(new Event('change',{bubbles:true})); } }; s.addEventListener('change',paint); paint(); }
  // Save shows the amount, and it is pale until there is one
  const save = f.querySelector('.fb .primary'), amount = f.querySelector('input[name=amount]'), label = () => { if (!amount) return; const n = +amount.value; save.innerHTML = ok+(n>0?' '+money(n):''); save.classList.toggle('wait',!(n>0)); };
  f.oninput = f.onchange = label; label();
  [...f.querySelectorAll('input,select,button')].find(e=>!e.hidden && !e.closest('.fh'))?.setAttribute('autofocus','');   // so the first box is ready to type in, not the ×
  $('#dlg').showModal(); $('#dlg').scrollTop = 0;
  queueMicrotask(()=>{ label(); opened = formNow(); });   // after the form has been filled in by the code that opened it
}

function lockScreen(){
  Sync.stop(); isLocked = true; lastChange = null; db = blank(); $('#dlg').close(); document.body.classList.add('locked');
  $('#view').innerHTML = `<div class="card lock"><h2>${icon('lock','xl')}<br>Finance Manager</h2><form id="unlock"><input type="password" id="pin" placeholder="PIN or password" autofocus required><button class="primary">Unlock</button></form><p class="bad" id="err"></p></div>`;
  $('#unlock').onsubmit = async e => { e.preventDefault(); $('#err').textContent='Checking…';
    if (await window.store.unlock($('#pin').value)) start(); else { $('#err').textContent='Wrong PIN. Try again.'; $('#pin').select(); } };
}
async function lockNow(){ if (hasPin && !isLocked){ await window.store.lock(); lockScreen(); } }
let idle; const poke = () => { clearTimeout(idle); idle = setTimeout(lockNow, 5*60*1000); };
['mousemove','keydown','click'].forEach(n=>document.addEventListener(n,poke));

// the app can stay open past midnight, so what falls due on the new day is added then too
let dayNow = today();
setInterval(()=>{ if (isLocked || dayNow===today() || document.querySelector('dialog[open]')) return; newDay(dayNow); dayNow = today(); if (Sync.on()) Sync.first(); else if (postRecurring()) commit(); else render(); },60000);
let logosReady = false;
async function start(){
  waiting.clear();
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
  const old = !!r.data && !(r.data.items>=LIST_VERSION); if (old) try { await window.store.keep(); } catch(e) { /* the change can be made without the copy */ }   // as it was before the lists changed
  db = r.data ? upgrade(r.data) : blank(); Sync.ready();
  const posted = Sync.on() ? 0 : postRecurring(), due = dueBills();
  if (posted || old) await window.store.save(Sync.fileData());
  if (due.length && 'Notification' in window) new Notification('Finance Manager', { body: `${due.length} bill${due.length===1?'':'s'} due within 7 days` });
  poke(); render(); if (Sync.on()) Sync.first();
}
