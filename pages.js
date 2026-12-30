'use strict';
const worthAt = d => d.kind==='dps' ? dps(d.amount,d.rate,d.months,d.tax) : fdr(d.amount,d.rate,d.months,d.per,d.tax);
// budget jars: full at the start of the month, emptier as you spend
const JAR = 'M42 22h56v10c14 6 22 16 22 30v52c0 12-8 20-20 20H40c-12 0-20-8-20-20V62c0-14 8-24 22-30z';
const JAR_COLORS = ['#ff9f5a','#6fc7b6','#c79bf2','#ffd166','#7fb2f0','#f48fa8','#a5cf6b','#e0a98a'];
const JAR_OWN = {Food:0,Transport:1,Shopping:2,'House rent':3,Utilities:4,Health:5};
const jarColor = (c,i) => JAR_COLORS[JAR_OWN[c]??i%JAR_COLORS.length];
const jarPic = (f,color,i) => { const p=Math.max(0,Math.min(1,f)), y=Math.round(132-p*108); return `<svg class="jar-pic" viewBox="14 4 112 134" aria-hidden="true"><defs><clipPath id="jar${i}"><path d="${JAR}"/></clipPath></defs><g clip-path="url(#jar${i})"><rect width="140" height="140" fill="var(--card)"/>${p>0?`<path d="M0 ${y}q35-10 70 0t70 0V140H0z" fill="${color}"/>`:''}</g><path d="${JAR}" fill="none" stroke="var(--ink)" stroke-width="4"/><rect x="36" y="8" width="68" height="14" rx="6" fill="var(--ink)"/></svg>`; };
// The limits are kept in taka (db.budgets), and each share is worked out from the total. Limits set before there was a total add up to it.
const budgetTotal = () => db.budgetTotal || sum(Object.keys(db.cats.expense).filter(c=>db.budgets[c]>0),c=>db.budgets[c]);
// a new amount keeps every category's share
function setBudgetTotal(n){
  const old = budgetTotal(); if (!(n>0)) return 'Type an amount above 0.';
  if (old) for (const c of Object.keys(db.budgets)) db.budgets[c] = round(round(db.budgets[c]/old*100)/100*n);
  db.budgetTotal = n; return '';
}
function setShare(c,pct){
  const total = budgetTotal(), rest = sum(Object.keys(db.cats.expense).filter(x=>x!==c&&db.budgets[x]>0),x=>db.budgets[x]);
  if (pct>0 && rest+total*pct/100>total+0.01) return `Only ${Math.max(0,round((total-rest)/total*100))}% is left to share out.`;
  db.budgetTotal = total; if (pct>0) db.budgets[c] = round(total*pct/100); else delete db.budgets[c]; return '';
}
// loans the person has opened stay open when the page is drawn again
const loansOpen = new Set();
document.addEventListener('toggle',e=>{ const id = e.target.dataset?.loan; if (id) loansOpen[e.target.open?'add':'delete'](id); },true);
const views = {
  'DPS & FDR'(){
    const open = db.deposits.filter(d=>!d.closed);
    const box = kind => { const list = db.deposits.filter(d=>d.kind===kind);
      return list.map(d=>{ const paid = sum(d.payments), est = worthAt(d), end = addMonths(d.start,d.months), total = kind==='dps'?d.months:1;
        const status = d.closed ? `Closed on ${esc(d.closed.date)}, received ${money(d.closed.amount)}` : today()>=end ? 'Matured. Record the money you received.'
          : kind==='dps' && d.count<d.months ? `Next deduction ${money(d.amount)} on ${addMonths(d.start,d.count)} from ${esc(acctName(d.account))}` : d.count ? `Matures on ${end}` : `Will be deducted on ${esc(d.start)} from ${esc(acctName(d.account))}`;
        return `<div class="card"><div class="row"><h3 class="name">${depTile(d)}<span>${esc(d.name)}${depBank(d)&&!low(d.name).includes(low(depBank(d)))?`<small class="mute dep-at">${esc(depBank(d))}</small>`:''}</span></h3><span class="pill ${d.closed?'':today()>=end?'bad':'good'}">${d.closed?'Closed':today()>=end?'Matured':'Running'}</span></div>
          <div class="row"><span class="mute">${kind==='dps'?money(d.amount)+' a month':money(d.amount)+' once'}, ${d.rate}% for ${d.months} months</span><b>${money(paid)} ${kind==='dps'?`paid (${d.count} of ${total})`:'deposited'}</b></div>${prog(d.count,total)}
          <div class="row"><span>Estimated at maturity (${end}): <b class="good">${money(est.maturity)}</b></span></div><p class="mute">${status}</p>
          <div class="row"><span></span><span>${d.closed?'':btn('close-dep',today()>=end?'Receive money':'Close early',d.id,'soft')} ${actions('dep',d.id)}</span></div></div>`; }).join('') || '<div class="card mute">Nothing added yet.</div>'; };
    return head('DPS & FDR', add('new-dps','DPS')+add('new-fdr','FDR')) +
      `<div class="grid">${card('Money in running DPS and FDR',money(sum(open.flatMap(d=>d.payments))))}${card('Monthly DPS deduction',money(sum(open.filter(d=>d.kind==='dps'&&d.count<d.months))))}${card('Estimated at maturity',money(sum(open,d=>worthAt(d).maturity)),'good')}</div>
      <p class="mute">Deductions are added when you open or unlock the app. Estimates use the rate and tax you type; your bank's figure may differ.</p>
      <div class="grid two"><div><h3>DPS</h3>${box('dps')}</div><div><h3>FDR</h3>${box('fdr')}</div></div>`;
  },
  'Dashboard'(){
    const now = today(), t = totals(), inc = sum(inMonth(month,'income')), spent = sum(inMonth(month,'expense'));
    const open = db.deposits.filter(d=>!d.closed), locked = sum(open.flatMap(d=>d.payments));
    const show = v => hide ? '••••••' : money(v);
    const stat = (title,value,note,cls='',extra='') => `<div class="stat ${cls}"><div class="row"><span>${title}</span>${extra}</div><div class="huge">${value}</div><small>${note}</small></div>`;
    const months = Array.from({length:6},(_,i)=>shift(month,i-5)), totalsBy = months.map(m=>sum(inMonth(m,'expense'))), top = Math.max(1,...totalsBy);
    const spentMonths = totalsBy.filter(x=>x>0), usual = spentMonths.length ? sum(spentMonths,x=>x)/spentMonths.length : 0;
    const heat = v => !v ? '' : v>=usual*1.15 ? 's-stop' : v<=usual*0.9 ? 's-ok' : 's-care';
    const chart = (isStatus()?`<div class="key" title="Compared with your average over these months"><span><i class="s-ok"></i>Low</span><span><i class="s-care"></i>Usual</span><span><i class="s-stop"></i>High</span></div>`:'') + `<div class="bars">${months.map((m,i)=>`<div class="${m===month?'on':''} ${heat(totalsBy[i])}" title="${label(m)}: ${money(totalsBy[i])}"><i style="height:${Math.max(3,totalsBy[i]/top*100)}%"></i><small>${label(m).slice(0,3)}</small></div>`).join('')}</div>`;
    const cats = byCat(inMonth(month,'expense'));
    const used = name => sum(inMonth(month,'expense').filter(x=>x.category===name));
    const budgets = Object.entries(db.budgets).filter(([,v])=>v>0).slice(0,5).map(([c,v])=>`<div class="budget"><div class="row"><span class="name">${tile(c)}<b>${esc(c)}</b></span><span class="mute">${money(used(c))} of ${money(v)} ${statusPill(used(c),v,c)}</span></div>${prog(used(c),v,used(c)>v,c)}</div>`).join('');
    const line = (ic,title,sub,amount,cls='',action='',pic=tile(ic)) => `<div class="item">${pic}<div>${esc(title)}<small>${sub}</small></div><b class="${cls}">${amount}</b>${action}</div>`;
    const recent = [...db.tx,...loanMoves()].filter(x=>x.date<=now).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6).map(x=>line(x.type==='transfer'?'transfer':pick(x), x.note||x.category||'Moved money', `${x.date===now?'Today':x.date} · ${acctPath(x)}`, (x.type==='income'?'+':x.type==='expense'?'-':'')+money(x.amount), x.type==='income'?'good':x.type==='expense'&&isStatus()?'bad':'')).join('');
    const due = dueBills();
    const daysTo = d => Math.round((parse(d)-parse(now))/864e5), soon = b => b.due>=now && daysTo(b.due)<=7;
    const dueNote = b => !isStatus() ? '' : b.due<now ? ' <span class="pill bad">Overdue</span>' : soon(b) ? ` <span class="pill warn">${daysTo(b.due)?`Due in ${daysTo(b.due)} day${daysTo(b.due)>1?'s':''}`:'Due today'}</span>` : '';
    const coming = [
      ...db.bills.map(b=>({date:b.due, html:line(pick(b),b.name,`Due ${b.due}${dueNote(b)}`,money(b.amount),b.due<now?'bad':soon(b)?'warn':'',btn('pay','Pay',b.id,'soft'))})),
      ...dpsAhead().map(({d,date})=>({date, html:line('',d.name,`${date}, automatic`,money(d.amount),'info','',depTile(d))}))
    ].sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5).map(x=>x.html).join('');
    const goal = db.goals.find(g=>saved(g)<g.target);
    const panel = (title,to,body) => `<div class="card"><div class="row"><h3>${title}</h3><button class="link" data-tab="${esc(to)}">See all</button></div>${body}</div>`;
    return `<header><div class="grow"><h2>Overview</h2><span class="mute">${parse(now).toLocaleDateString('en',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</span></div>${monthPick()}${btn('new-transfer','⇄ Move money')}${add('new-tx','Add entry')}</header>
    ${isStatus()?'<div class="key"><span><i class="s-ok"></i>Money in, on track</span><span><i class="s-care"></i>Careful, due soon</span><span><i class="s-stop"></i>Money out, limit reached</span><span><i class="s-save"></i>Savings</span></div>':''}
    <div class="stats">${stat('Total balance',show(t.cash),'All accounts','',`<button class="link" data-act="eye">${hide?'Show':'Hide'}</button>`)}${stat('Income',(isStatus()&&!hide&&inc>0?'+':'')+show(inc),label(month),'in')}${stat('Spent',(isStatus()&&!hide&&spent>0?'-':'')+show(spent),inc?Math.round(spent/inc*100)+'% of income':label(month),'out')}${stat('DPS &amp; FDR',show(locked),open.length+' running','tint')}</div>
    ${due.length?`<div class="banner"><span class="name">${icon('bell','mono')}${due.length} bill(s) due soon. Total ${money(sum(due))}.</span><button class="link" data-tab="Bills &amp; recurring">Open bills</button></div>`:''}
    <div class="pair">${panel('Spending, last 6 months','Reports',chart)}${panel('Where it went','Insights',cats.length?donut(cats,money(spent),money):'<p class="mute">No spending this month.</p>')}
    ${panel('Recent','Transactions',recent||'<p class="mute">No entries yet.</p>')}${panel('Coming up','Bills & recurring',coming||'<p class="mute">No bills or instalments ahead.</p>')}
    ${panel('Budgets','Budgets',budgets||'<p class="mute">Set a budget to see it here.</p>')}
    <div class="card"><div class="row"><h3>Savings goal</h3><button class="link" data-tab="Savings goals">See all</button></div>${goal?`<div class="item">${tile('goal')}<div>${esc(goal.name)}<small>${money(saved(goal))} of ${money(goal.target)}</small></div><b>${Math.round(saved(goal)/goal.target*100)}%</b></div>${prog(saved(goal),goal.target)}${btn('deposit','Add money',goal.id,'soft')}`:`<p class="mute">Put money aside for something you want.</p>${btn('new-goal','Start a goal','','soft')}`}</div></div>`;
  },
  'Insights'(){
    const inc = sum(inMonth(month,'income')), exp = sum(inMonth(month,'expense')), t = totals(), h = health(month), prev = shift(month,-1);
    const change = (now,before,goodUp=true) => before ? `<span class="pill ${(now>=before)===goodUp?'good':'bad'}">${now>=before?'↑':'↓'} ${Math.abs(Math.round((now-before)/before*100))}%</span>` : '<span class="pill">No earlier data</span>';
    const stat = (key,name,v,extra) => `<div class="card">${tile(key)}<div class="mute">${name}</div><div class="big">${v}</div>${extra}</div>`;
    const put_by = m => sum(db.goals.flatMap(g=>g.deposits).filter(d=>d.date.startsWith(m)));
    const year = month.slice(0,4), months = Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));
    const top = byCat(db.tx.filter(x=>x.type==='expense'&&x.date.startsWith(year))).slice(0,3).map(x=>x[0]);
    const series = [...top,'Others'].map((n,i)=>({name:n,color:['#2f5bff','#7c4dff','#38bdf8','#64748b'][n==='Others'?3:i],
      values:months.map(m=>sum(inMonth(m,'expense').filter(x=>n==='Others'?!top.includes(esc(x.category)):esc(x.category)===n)))}));
    const due = dueBills(), days = Array.from({length:7},(_,i)=>{const d=new Date(); d.setDate(d.getDate()-6+i); return iso(d);});
    const byDay = {}; for (const x of inMonth(month,'expense')) byDay[+x.date.slice(8)] = round((byDay[+x.date.slice(8)]||0)+x.amount);
    const recent = [...db.tx,...loanMoves()].filter(x=>x.date<=today()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,6);
    const tips = [];
    for (const [c,b] of Object.entries(db.budgets)){ const v=sum(inMonth(month,'expense').filter(x=>x.category===c)); if (v>b) tips.push(`${esc(c)} is over budget by ${money(v-b)}.`); }
    if (inc && exp>inc) tips.push('Expenses are higher than income this month.');
    const link = (to,text='View all') => `<button class="link" data-tab="${to}">${text}</button>`;
    return head('Insights', monthPick()+add('new-tx','Transaction')) +
    (due.length?`<div class="banner"><span class="name">${icon('bell')} ${due.length} bill${due.length===1?'':'s'} due within 7 days or overdue, ${money(sum(due))} in total.</span><button data-tab="Bills &amp; recurring">Pay now →</button></div>`:'') +
    `<div class="tiles">${stat('in','Income',money(inc),change(inc,sum(inMonth(prev,'income'))))}${stat('out','Expenses',money(exp),change(exp,sum(inMonth(prev,'expense')),false))}${stat('goal','Put into goals',money(put_by(month)),change(put_by(month),put_by(prev)))}${stat('networth','Net worth',money(t.net),'<span class="pill">Today</span>')}</div>
    <div class="dash"><div class="col">
      <div class="card balance"><div class="row"><span class="mute">Total balance</span><button class="link" data-act="eye">${hide?'Show':'Hide'}</button></div><div class="big">${hide?'••••••':money(t.cash)}</div>${area(days.map(d=>String(+d.slice(8))),days.map(d=>sum(Object.values(balances(d)),x=>x)),hide?()=>'••••':money,'g1')}<div class="mute">Month-end estimate: ${hide?'••••':money(Math.round(forecast()))}</div></div>
      <div class="card"><div class="row"><h3>Accounts</h3>${btn('new-account','+')}</div>${db.accounts.map(a=>`<div class="item">${accountTile(a)}<div>${esc(a.name)}<small>${{cash:'Cash',bank:'Bank',mobile:'Mobile wallet',card:'Credit card'}[a.kind]||''}</small></div><b class="${t.bal[a.id]<0?'bad':''}">${hide?'••••':money(t.bal[a.id])}</b></div>`).join('')}</div>
      <div class="card"><h3>Health score</h3>${gauge(h.score)}${h.parts.map(p=>`<div class="row"><span class="mute">${p[0]}</span><b>${Math.round(p[1])}/${p[2]}</b></div>`).join('')}</div></div>
    <div class="col">
      <div class="card"><div class="row"><h3>Spending in ${year}</h3><span class="mute">Hover a month for details</span></div>${capsules(months.map(m=>label(m).slice(0,3)),series,money)}</div>
      <div class="card"><h3>Income vs expense, last 6 months</h3>${bars([-5,-4,-3,-2,-1,0].map(n=>label(shift(month,n))),[{name:'Income',color:isStatus()?'#157f3c':'#34d17f',values:[-5,-4,-3,-2,-1,0].map(n=>sum(inMonth(shift(month,n),'income')))},{name:'Expense',color:isStatus()?'#c62828':'#a78bfa',values:[-5,-4,-3,-2,-1,0].map(n=>sum(inMonth(shift(month,n),'expense')))}],money)}</div>
      <div class="card"><h3>Expense breakdown</h3>${donut(byCat(inMonth(month,'expense')),money(exp),money)}</div></div>
    <div class="col">
      <div class="card"><div class="row"><h3>Recent transactions</h3>${link('Transactions')}</div>${recent.map(x=>`<div class="item">${tile(x.type==='transfer'?'transfer':pick(x))}<div>${esc(x.note||x.category||'Moved money')}<small>${esc(x.date)} · ${acctPath(x)}</small></div><b class="${x.type==='income'?'good':x.type==='expense'?'bad':''}">${x.type==='income'?'+':x.type==='expense'?'-':''}${money(x.amount)}</b></div>`).join('')||'<p class="mute">No transactions yet.</p>'}</div>
      ${tips.length?`<div class="card"><h3>Tips</h3>${tips.map(x=>`<p class="name">${icon('tip')}<span>${x}</span></p>`).join('')}</div>`:''}
      <div class="card"><h3>Daily spending</h3>${heatmap(month,byDay,money)}</div></div></div>
    <div class="card"><div class="row"><h3>Budget progress</h3>${link('Budgets')}</div><div class="bud-list">${Object.entries(db.budgets).filter(([,b])=>b>0).map(([c,b])=>{const v=sum(inMonth(month,'expense').filter(x=>x.category===c)); return `<div class="bud-line">${tile(c)}<div><div class="bud-top"><b>${esc(c)}</b>${statusPill(v,b,c)}</div>${prog(v,b,v>b,c)}<div class="bud-top mute"><small>${money(v)} of ${money(b)}</small><small>${Math.round(v/b*100)}%</small></div></div></div>`;}).join('')||'<p class="mute">Set a budget to track it here.</p>'}</div></div>`;
  },
  'Transactions'(){
    const f = filter, sel = (id,list,v) => `<select data-filter="${id}">${opts(list,v)}</select>`;
    const cats = [...new Set([...Object.keys(db.cats.expense),...Object.keys(db.cats.income)])];
    return head('Transactions', btn('imports','Imported files')+btn('csv','Import CSV')+add('new-tx','Transaction')) + `<div class="card"><div class="fields">
      <label>Search<input data-filter="q" value="${esc(f.q)}"></label><label>From<input type="date" data-filter="from" value="${f.from}"></label><label>To<input type="date" data-filter="to" value="${f.to}"></label>
      <label>Account${sel('account',[['','All accounts'],...accountOpts()],f.account)}</label><label>Type${sel('type',[['','All types'],['income','Income'],['expense','Expense'],['transfer','Moved money'],['loan','Lent & borrowed']],f.type)}</label><label>Category${sel('cat',[['','All categories'],...names(cats)],f.cat)}</label></div><div id="list">${txTable()}</div></div>`;
  },
  'Accounts'(){
    const { bal, cash } = totals(), n = db.accounts.length;
    const kinds = {cash:'Cash',bank:'Bank',mobile:'Mobile wallet',card:'Credit card'};
    const links = a => btn('new-transfer',a.kind==='card'?'Pay card':'Move money',a.id,'link')+btn('edit-account','Edit',a.id,'link')+(n>1?btn('del-account','Delete',a.id,'link del'):''), more = b => btn('more-bank','+ Another account',b,'link');
    // one aligned line per account; the groups sit side by side at the same height
    const row = (pic,name,note,v,act,extra='',cls='') => `<div class="acc-line ${cls}">${pic}<div class="acc-name"><b>${esc(name)}</b>${note?`<small>${esc(note)}</small>`:''}</div><b class="acc-sum ${v<0?'bad':''}">${money(v)}</b><div class="acc-more">${extra}<div class="acc-act">${act}</div></div></div>`;
    const group = (title,list,rows) => list.length ? `<div class="card acc"><div class="acc-head"><h3>${title}</h3><span class="mute">${money(sum(list.map(a=>({amount:bal[a.id]}))))}</span></div>${rows}</div>` : '';
    const banks = {}, inBank = db.accounts.filter(a=>bankOf(a)), cards = db.accounts.filter(a=>!bankOf(a)&&a.kind==='card'), wallets = db.accounts.filter(a=>!bankOf(a)&&a.kind!=='card');
    for (const a of inBank) (banks['b:'+low(bankOf(a))] ||= []).push(a);
    const plain = a => row(accountTile(a),a.name,low(kinds[a.kind])===low(a.name)?'':kinds[a.kind],bal[a.id],links(a));
    const bankRows = Object.values(banks).map(all=>{ const a = all[0], bank = bankOf(a);
      return all.length===1 ? row(accountTile(a),bank,labelOf(a)||(low(bank)==='bank'?'':'Bank'),bal[a.id],links(a)+more(bank))
        : row(accountTile(a),bank,all.length+' accounts',sum(all.map(x=>({amount:bal[x.id]}))),more(bank)) + all.map(x=>row('<span></span>',labelOf(x)||'Main account','',bal[x.id],links(x),'','part')).join(''); }).join('');
    const cardRows = cards.map(a=>{ const owed = Math.max(0,-bal[a.id]); return row(accountTile(a),a.name,'Credit card',bal[a.id],links(a),`${prog(owed,a.limit||0,a.limit&&owed>a.limit*0.8)}<div class="mute">Owed ${money(owed)} of ${money(a.limit||0)} limit${a.dueDay?` · due on day ${a.dueDay}`:''}</div>`); }).join('');
    const groups = [group('Cash and wallets',wallets,wallets.map(plain).join('')),group('Banks',inBank,bankRows),group('Credit cards',cards,cardRows)].filter(Boolean);
    const quick = readyOpts().filter(([v])=>v!=='new:').map(([v])=>v.slice(4)).map(name=>btn('quick-account',accountTile({name,kind:READY.find(r=>r[0]===name)[1]})+esc(name),name)).join('');
    return head('Accounts', btn('new-transfer','⇄ Move money')+add('new-account','Account')) + `<div class="card acc-total"><div><div class="mute">Total across accounts</div><div class="big ${cash<0?'bad':''}">${money(cash)}</div></div><span class="pill">${n} account${n===1?'':'s'}</span></div>
      <div class="accs n${groups.length}">${groups.join('')}</div>${quick?`<div class="card"><h3>Add an account</h3><p class="mute">Pick one and enter the money in it now.</p><div class="quick">${quick}</div></div>`:''}`;
  },
  'Budgets'(){
    const all = inMonth(month,'expense'), isCash = t => acct(t.account)?.kind==='cash', total = budgetTotal(), now = today(), current = month===now.slice(0,7);
    const rows = Object.keys(db.cats.expense).map((c,i)=>{ const list = all.filter(t=>t.category===c), v = sum(list), cash = sum(list.filter(isCash)); return {c,i,v,cash,digital:round(v-cash),b:db.budgets[c]||0,fixed:FIXED.includes(c)}; }), set = rows.filter(r=>r.b>0);
    const add = (list,k) => sum(list,r=>r[k]), used = add(set,'v'), cash = add(set,'cash'), digital = add(set,'digital'), given = add(set,'b'), free = round(total-given), left = round(total-used), other = add(rows.filter(r=>!r.b),'v');
    const unpaid = sum(set.filter(r=>r.fixed),r=>Math.max(0,r.b-r.v)), days = new Date(+now.slice(0,4),+now.slice(5,7),0).getDate()-+now.slice(8,10)+1, daily = Math.floor((left-unpaid)/days);
    const inHand = sum(db.accounts.filter(a=>a.kind==='cash'),a=>balances(now)[a.id]), unused = round(total-cash), spare = left<0 ? 0 : Math.min(digital,round(inHand-left)), share = b => total>0 ? round(b/total*100) : 0;
    const plan = `<div class="card bud-plan"><label>Monthly budget from cash<input type="number" min="0" step="any" data-budget-total value="${total||''}" placeholder="For example 20000"></label>
      <div>${total ? `<b>${share(given)}% shared out</b><div class="${free<-0.01?'bad':'mute'}">${free<-0.01?`${money(-free)} more than your budget. Lower a share or raise the amount.`:free>0.01?`${money(free)} (${share(free)}%) not shared out yet`:'Everything is shared out'}</div>` : '<span class="mute">Type one amount, then give each category a % of it. Your cash balance does not change.</span>'}</div></div>`;
    const line = (name,v,cls='') => `<div><span class="mute">${name}</span><b class="${cls}">${money(v)}</b></div>`;
    const top = set.length ? `<div class="card"><div class="acc-total"><div><div class="mute">Used</div><div class="big">${money(used)}</div><div class="mute">of ${money(total)} · ${Math.round(used/total*100)}%</div></div><div class="jar-left"><div class="mute">${left<0?'Over budget':'Left to spend'}</div><div class="big ${left<0?'bad':''}">${money(Math.abs(left))}</div>${current&&daily>0?`<div class="mute">about ${money(daily)} a day for ${days} day${days===1?'':'s'}${unpaid?', after rent and loan instalments':''}</div>`:''}</div></div>
      ${prog(used,total,used>total)}<div class="bud-now">${line('Paid with cash',cash)}${line('Paid digitally',digital)}${line(unused<0?'Cash spent over the budget':'Budget cash not used yet',Math.abs(unused),unused<0?'bad':'')}</div>
      ${current&&spare>0?`<p class="mute">Because you paid digitally, ${money(spare)} of the budget cash is not needed for this budget. You can keep it or put it in your bank.</p>`:''}${other>0?`<p class="mute">${money(other)} more was spent in categories without a share. It is not counted here.</p>`:''}
      ${current&&left>inHand+0.01?`<p class="bad">You have ${money(inHand)} in cash now, less than the ${money(left)} left to spend.</p>`:''}</div>` : '';
    return head('Monthly budgets', monthPick()) + plan + top + `<p class="mute">The amount and shares repeat every month. Digital means bank, bKash, Nagad, other wallets and cards.</p><div class="jars">` + rows.map(({c,i,v,cash,digital,b,fixed})=>{
      const paid = fixed && b>0 && v===b, over = b>0 && v>b;
      const note = !b ? 'No share set' : over ? `${money(v-b)} over` : paid ? 'Paid' : v>=b ? 'Nothing left' : `${money(b-v)} left`;
      return `<div class="card jar ${b?'':'off'}">${jarPic(b?(paid?1:(b-v)/b):0, isStatus()?`var(--${level(v,b,c)})`:jarColor(c,i), i)}<b>${esc(c)}</b><div class="big ${b&&v>=b&&!paid?'bad':''}">${b?Math.round(v/b*100)+'% used':'–'}</div><div class="${over?'bad':'mute'}">${note}</div>
        <div class="jar-row"><span>Used</span><b>${money(v)}${b?` of ${money(b)}`:''}</b></div><div class="jar-split"><span>Cash ${money(cash)}</span><span>Digital ${money(digital)}</span></div>
        <label class="jar-row"><span>Share %</span><input type="number" min="0" max="100" step="any" data-budget="${esc(c)}" value="${b?share(b):''}" placeholder="${total?'0':'Set amount'}" ${total?'':'disabled'}></label></div>`; }).join('') + '</div>';
  },
  'Bills & recurring'(){
    const bills = [...db.bills].sort((a,b)=>a.due.localeCompare(b.due)).map(b=>`<tr><td><span class="name">${tile(pick(b))}${esc(b.name)}</span></td><td class="${b.due<today()?'bad':''}">${esc(b.due)}</td><td>${esc(b.freq||'once')}</td><td class="num">${money(b.amount)}</td><td class="num">${btn('pay','Mark paid',b.id,'primary')}${actions('bill',b.id)}</td></tr>`);
    const rec = db.recurring.map(r=>`<tr><td><span class="name">${tile(pick(r))}${esc(r.note||r.category||'Move money')}</span></td><td>${esc(r.type)}</td><td>${esc(r.freq)}</td><td>${step(r.start,r.freq,r.count)}</td><td class="num">${money(r.amount)}</td><td class="num">${actions('recurring',r.id)}</td></tr>`);
    const dps = dpsAhead().map(({d,date})=>`<tr><td><span class="name">${depTile(d)}${esc(d.name)}</span></td><td style="white-space:nowrap">${date}</td><td class="num">${money(d.amount)}</td></tr>`);
    return head('Bills & recurring', add('new-bill','Bill')+add('new-recurring','Recurring entry')) +
      `<div class="card"><h3>Bills to pay</h3>${table(['Bill','Due','Repeats','Amount',''],bills)}</div><div class="card"><h3>Recurring entries</h3><p class="mute">These are added for you when their date arrives. Use a bill instead if you want to confirm each payment.</p>${table(['Name','Type','Repeats','Next date','Amount',''],rec)}</div>` +
      (dps.length?`<div class="card"><div class="row"><h3>Automatic DPS instalments</h3><button class="link" data-tab="DPS &amp; FDR">Open DPS & FDR</button></div><p class="mute">The app records these on their date, so there is nothing to mark as paid.</p>${table(['DPS','Next date','Amount'],dps)}</div>`:'');
  },
  'Savings goals'(){
    return head('Savings goals', add('new-goal','Goal')) + (db.goals.map(g=>{
      const s=saved(g), rest=Math.max(0,g.target-s); let plan='';
      if (!rest) plan='Goal reached.';
      else if (g.date){ const t=today(); const n=(+g.date.slice(0,4)-+t.slice(0,4))*12 + (+g.date.slice(5,7)-+t.slice(5,7));
        plan = g.date<t ? 'The target date has passed.' : `Save ${money(goalMonthly(g.target,s,g.rate||0,n))} a month to reach it by ${esc(g.date)}${g.rate?` at ${g.rate}% interest`:''}.`; }
      return `<div class="card"><div class="row"><h3 class="name">${tile('Savings goals')}${esc(g.name)}</h3><b>${money(s)} of ${money(g.target)} (${Math.round(s/g.target*100)}%)</b></div>${prog(s,g.target)}<div class="row"><span class="mute">${plan}</span><span>${btn('deposit','Add or withdraw money',g.id)} ${actions('goal',g.id)}</span></div></div>`;
    }).join('') || '<div class="card mute">No goals yet.</div>');
  },
  'Lent & borrowed'(){
    const t = totals(), day = d => parse(d).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}), short = d => d.slice(0,4)===today().slice(0,4) ? parse(d).toLocaleDateString('en-GB',{day:'numeric',month:'short'}) : day(d);
    const via = (x,into) => `<span class="via">${acct(x.account) ? (into?'into ':'from ')+acctTag(x.account) : 'no balance changed'}</span>`;
    const one = l => { const lent = l.dir==='lent', left = owing(l), back = sum(l.payments), start = esc([...l.person.trim()][0]||'?').toUpperCase();
      const pays = l.payments.map((x,i)=>({x,i})).sort((a,b)=>b.x.date.localeCompare(a.x.date)).map(({x,i})=>`<div class="loan-pay"><div>${via(x,lent).replace('>i','>I').replace('>f','>F').replace('>n','>N')}<small>${day(x.date)}${x.note?' · '+esc(x.note):''}</small></div><b>${money(x.amount)}</b>${btn('del-repay','×',l.id+'|'+i,'loan-x').replace('<button','<button title="Remove this repayment" aria-label="Remove this repayment"')}</div>`).join('');
      return `<details class="loan" data-loan="${esc(l.id)}" ${loansOpen.has(l.id)?'open':''}><summary><span class="loan-face">${start}</span><div class="loan-who"><b>${esc(l.person)}</b><small>${short(l.date)} · ${left<=0?'settled':back>0?`${money(back)} of ${money(l.amount)} paid`:'not paid yet'}</small></div><b class="loan-left ${left<=0?'mute':lent?'good':'bad'}">${money(left>0?left:l.amount)}</b><i class="loan-arrow" aria-hidden="true"></i></summary>
        <div class="loan-body"><div class="loan-line"><span>${lent?'You lent':'You borrowed'} ${via(l,!lent)}<small>${day(l.date)}${l.note?' · '+esc(l.note):''}</small></span><b>${money(l.amount)}</b></div>
        ${pays?`${prog(back,l.amount)}<div class="loan-line"><span>Paid back</span><b>${money(back)}</b></div><div class="loan-pays">${pays}</div>`:''}
        <div class="loan-act">${left>0?btn('repay',lent?'Record money received':'Record payment',l.id,'soft'):''}<span></span>${btn('edit-loan','Edit',l.id,'link')}${btn('del-loan','Delete',l.id,'link del')}</div></div></details>`; };
    const newest = [...db.loans].sort((a,b)=>b.date.localeCompare(a.date)), open = d => newest.filter(l=>l.dir===d&&owing(l)>0), done = newest.filter(l=>owing(l)<=0);
    const side = (title,total,cls,list,none) => `<div class="loan-side">${card(title,money(total),cls)}<div class="card loan-list">${list.map(one).join('')||`<p class="mute loan-none">${none}</p>`}</div></div>`;
    return head('Lent & borrowed', add('new-loan','Entry')) + `<div class="loan-cols">${side('Others owe you',t.lent,'good',open('lent'),'Nobody owes you money.')}${side('You owe others',t.borrowed,'bad',open('borrowed'),'You owe nobody money.')}</div>`
      + (done.length ? `<h3 class="loan-head">Settled</h3><div class="card loan-list">${done.map(one).join('')}</div>` : '');
  },
  'Assets & debts'(){
    const t = totals(), part = k => db.worth.filter(w=>w.kind===k);
    const list = (k,title) => `<div class="card"><h3>${title}</h3>${table(['Name','Value',''],part(k).map(w=>`<tr><td>${esc(w.name)}${w.rate?` <span class="mute">${w.rate}%, min ${money(w.min||0)}</span>`:''}</td><td class="num">${money(w.amount)}</td><td class="num">${actions('worth',w.id)}</td></tr>`))}</div>`;
    const debts = part('liability').filter(d=>d.min>0).map(d=>({id:d.id,name:d.name,amount:d.amount,rate:d.rate||0,min:d.min}));
    let plan = '<p class="mute">Add a debt with its interest rate and minimum monthly payment to see a plan.</p>';
    if (debts.length){
      const extra = +(db.extra||0), a = payoff(debts,extra,'avalanche'), s = payoff(debts,extra,'snowball');
      const show = (name,p) => `<div class="card"><h3>${name}</h3>${p?`<div class="big">${p.months} months</div><p>Total interest ${money(p.interest)}</p>${p.order.map((o,i)=>`<div>${i+1}. ${esc(o.name)} <span class="mute">paid off in month ${o.month}</span></div>`).join('')}`:'<p class="bad">The payments are too small to clear these debts.</p>'}</div>`;
      plan = `<label style="max-width:240px">Extra payment each month<input type="number" min="0" id="extra" value="${extra||''}"></label><p></p><div class="grid">${show('Highest interest first',a)}${show('Smallest debt first',s)}</div>`;
    }
    return head('Assets & debts', add('new-worth','Item')) + `<div class="grid">${card('Assets',money(t.assets))}${card('Debts',money(t.debts))}${card('Net worth, including accounts and loans to people',money(t.net),t.net<0?'bad':'good')}</div><div class="grid two">${list('asset','What you own (outside your accounts)')}${list('liability','What you owe')}</div><div class="card"><h3>Debt payoff planner</h3>${plan}</div>`;
  },
  'Calculators'(){
    return head('Calculators') + `<div class="seg">${Object.keys(CALCS).map(k=>`<button class="${k===calc?'on':''}" data-calc="${k}">${k}</button>`).join('')}</div>
    <div class="card"><div class="fields">${CALCS[calc].map(([n,l,v,o])=>`<label>${l}${o?`<select data-c="${n}">${opts(o,String(cv[n]??v))}</select>`:`<input type="number" min="0" step="any" data-c="${n}" value="${esc(cv[n]??v)}">`}</label>`).join('')}</div>
    <p class="mute">${calc==='Zakat'?'Enter today’s nisab value yourself. Ask a scholar about which of your assets and debts count.':'Type the rate and tax your bank gives you. Banks differ in how they calculate, so treat results as estimates.'}</p></div><div id="result"></div>`;
  },
  'Reports'(){
    const y = month.slice(0,4), months = Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0'));
    const inc = months.map(m=>sum(inMonth(m,'income'))), exp = months.map(m=>sum(inMonth(m,'expense')));
    const now = byCat(inMonth(month,'expense')), prev = Object.fromEntries(byCat(inMonth(shift(month,-1),'expense')));
    const cmp = [...new Set([...now.map(x=>x[0]),...Object.keys(prev)])].map(c=>{ const a=(now.find(x=>x[0]===c)||[0,0])[1], b=prev[c]||0;
      return `<tr><td>${c}</td><td class="num">${money(b)}</td><td class="num">${money(a)}</td><td class="num ${a>b?'bad':'good'}">${a>b?'▲':a<b?'▼':''} ${money(Math.abs(a-b))}</td></tr>`; });
    return head('Reports', monthPick()+btn('excel','Export Excel')+btn('pdf','Export PDF')) +
      `<div class="grid">${card(y+' income',money(sum(inc,x=>x)),'good')}${card(y+' expenses',money(sum(exp,x=>x)),'bad')}${card(y+' saved',money(sum(inc,x=>x)-sum(exp,x=>x)))}</div>
      <div class="card"><h3>${y} month by month</h3>${bars(months.map(m=>label(m).slice(0,3)),[{name:'Income',color:isStatus()?'#157f3c':'#14b8a6',values:inc},{name:'Expenses',color:isStatus()?'#c62828':'#ec4899',values:exp}],money)}</div>
      <div class="grid two"><div class="card"><h3>${y} spending by category</h3>${donut(byCat(db.tx.filter(t=>t.type==='expense'&&t.date.startsWith(y))),money(sum(exp,x=>x)),money)}</div>
      <div class="card"><h3>${label(month)} compared with ${label(shift(month,-1))}</h3>${table(['Category','Before','This month','Change'],cmp,'No expenses in these months.')}</div></div>`;
  },
  'Settings'(){
    const all = Object.entries(db.cats[catType]), line = (title,note,control) => `<div class="set-line"><div><b>${title}</b><small>${note}</small></div><div class="set-ctl">${control}</div></div>`;
    const pages = {
      'Appearance':['Colours, icons and currency', () => `<div class="card"><h3>Colour theme</h3><div class="themes">${Object.entries(THEMES).map(([k,[name,note,bg,dots]])=>`<button class="${k===themeName()?'on':''}" aria-pressed="${k===themeName()}" data-act="theme" data-id="${k}"><span class="swatch" style="background:${bg}">${dots.map(c=>`<i style="background:${c}"></i>`).join('')}</span><b>${name}${k===themeName()?' ✓':''}</b><small>${note}</small></button>`).join('')}</div></div>
        ${Object.values(STYLE_PICS).some(l=>Object.keys(l).length) ? `<div class="card"><h3>Icon style</h3><div class="themes">${Object.entries(ICON_STYLES).map(([k,[name,note]])=>`<button class="${k===iconStyle()?'on':''}" aria-pressed="${k===iconStyle()}" data-act="icon-style" data-id="${k}"><span class="swatch pics">${['food','house-rent','bus','shopping'].filter(n=>STYLE_PICS[k][n]).map(n=>`<img src="${STYLE_PICS[k][n]}" alt="">`).join('')}</span><b>${name}${k===iconStyle()?' ✓':''}</b><small>${note}</small></button>`).join('')}</div></div>` : ''}
        <div class="card">${line('Currency symbol','Shown before every amount.',`<input id="currency" aria-label="Currency symbol" maxlength="5" value="${esc(db.currency)}">`)}</div>`],
      'Categories':['Expense and income', () => `<div class="card"><div class="row set-head"><div class="seg">${[['expense','Expense'],['income','Income']].map(([k,t])=>`<button class="${k===catType?'on':''}" aria-pressed="${k===catType}" data-act="cat-type" data-id="${k}">${t} (${Object.keys(db.cats[k]).length})</button>`).join('')}</div>${btn('add-cat','+ Category',catType)}</div>
        ${[...all].sort(([a],[b])=>(a==='Other')-(b==='Other')).map(([c,subs])=>`<div class="item cat">${tile(c)}<div><b>${esc(c)}</b>${subs.length?`<div class="subs">${subs.map(s=>`<span class="chip">${subTag(s)}${esc(s)}</span>`).join('')}</div>`:''}</div>${btn('add-sub','+ Subcategory',catType+'|'+c,'link')}${all.length>1?btn('del-cat','Delete',catType+'|'+c,'link del'):''}</div>`).join('')}</div>`],
      'Security & backup':['PIN and your data', () => `<div class="card"><h3>Security</h3>${line('PIN lock '+(hasPin?'<span class="pill good">On</span>':'<span class="pill">Off</span>'),(hasPin?'Your data and backups are encrypted. The app locks after 5 minutes without use.':'Set a PIN to encrypt your data.')+' A forgotten PIN cannot be recovered.',btn('pin',hasPin?'Change or remove PIN':'Set PIN','','primary'))}</div>
        <div class="card"><h3>Backup</h3>${line('Save a backup','Keeps a copy of everything in a file you choose.',btn('export','Save backup','','primary'))}${line('Restore a backup','Replaces everything in the app with the backup.',btn('import','Restore backup'))}</div>`],
      'Account & sync':['Login and online copy', accountPage],
      'About':['Version and credits', () => `<div class="card"><h3>Finance Manager</h3>${line('Version','','2.6')}${line('Icons','','Uicons by Flaticon')}</div>`]
    };
    return head('Settings') + `<div class="settings"><div class="set-menu">${Object.entries(pages).map(([k,[note]])=>`<button class="${k===setPage?'on':''}" aria-pressed="${k===setPage}" data-act="set-page" data-id="${esc(k)}"><b>${esc(k)}</b><small>${note}</small></button>`).join('')}</div><div class="set-body">${pages[setPage][1]()}</div></div>`;
  }
};

let setPage = 'Appearance', catType = 'expense';   // where the person is inside Settings
function filtered(){
  const f = filter, q = f.q.toLowerCase();
  return [...db.tx,...loanMoves()].filter(t=>(!f.from||t.date>=f.from) && (!f.to||t.date<=f.to) && (!f.account||t.account===f.account||t.to===f.account) && (!f.type||t.type===f.type) && (!f.cat||t.category===f.cat)
    && (!q || `${t.category||''} ${t.sub||''} ${t.note||''}`.toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date));
}
function txTable(){
  const all = filtered(), size = 100, pages = Math.max(1,Math.ceil(all.length/size)); filter.page = Math.min(filter.page,pages-1);
  const rows = all.slice(filter.page*size,(filter.page+1)*size).map(t=>`<tr><td>${esc(t.date)}</td><td><span class="name">${tile(t.type==='transfer'?'transfer':pick(t))}${t.type==='transfer'?'Moved money':esc(t.category)+(t.sub?' › '+esc(t.sub):'')}</span></td><td>${acctPath(t)}</td><td>${esc(t.note)}</td><td class="num ${t.type==='income'?'good':t.type==='expense'?'bad':''}">${t.type==='income'?'+':t.type==='expense'?'-':''}${money(t.amount)}</td><td class="num">${t.type==='loan'?'<button data-tab="Lent &amp; borrowed">Open</button>':actions('tx',t.id)}</td></tr>`);
  return `<p class="mute">${all.length} entries. Income ${money(sum(all.filter(t=>t.type==='income')))}, expenses ${money(sum(all.filter(t=>t.type==='expense')))}.</p>` + table(['Date','Category','Account','Note','Amount',''],rows,'No transactions match.')
    + (pages>1?`<div class="row"><button data-page="-1">Previous</button><span>Page ${filter.page+1} of ${pages}</span><button data-page="1">Next</button></div>`:'');
}

// ---------- calculators ----------
let calc = 'DPS', cv = {}, hide = false;
const CALCS = {
  'DPS':[['deposit','Monthly deposit',5000],['rate','Interest rate % a year',9],['months','Term in months',60],['tax','Tax on interest %',0]],
  'FDR':[['principal','Deposit amount',100000],['rate','Interest rate % a year',9],['months','Term in months',12],['per','Interest type','4',[['0','Simple'],['12','Compound monthly'],['4','Compound quarterly'],['1','Compound yearly']]],['tax','Tax on interest %',0]],
  'Loan / EMI':[['principal','Loan amount',500000],['rate','Interest rate % a year',12],['months','Term in months',36]],
  'Zakat':[['cash','Cash and bank balance',0],['gold','Gold value',0],['silver','Silver value',0],['invest','Investments and business goods',0],['owed','Money others owe you',0],['debts','Debts due now',0],['nisab','Nisab value',0]]
};
function calculate(){
  document.querySelectorAll('[data-c]').forEach(e=>cv[e.dataset.c]=e.value);
  const v = k => Math.max(0,+cv[k]||0), out = $('#result'), months = Math.min(600,Math.floor(v('months')));
  if (calc!=='Zakat' && !months) return out.innerHTML='';
  if (calc==='DPS'){ const r=dps(v('deposit'),v('rate'),months,v('tax'));
    out.innerHTML=`<div class="grid">${card('You deposit',money(r.paid))}${card('Interest',money(r.interest),'good')}${card('Tax',money(r.tax))}${card('You receive',money(r.maturity),'good')}</div>`; }
  if (calc==='FDR'){ const r=fdr(v('principal'),v('rate'),months,+cv.per,v('tax'));
    out.innerHTML=`<div class="grid">${card('Interest',money(r.interest),'good')}${card('Tax',money(r.tax))}${card('You receive',money(r.maturity),'good')}</div>`; }
  if (calc==='Loan / EMI'){ const r=emi(v('principal'),v('rate'),months);
    out.innerHTML=`<div class="grid">${card('Monthly payment',money(r.emi))}${card('Total interest',money(r.interest),'bad')}${card('Total you pay',money(r.total))}</div><div class="grid two"><div class="card"><h3>Loan and interest</h3>${donut([['Loan amount',v('principal')],['Interest',r.interest]],money(r.total),money)}</div><div class="card"><h3>Repayment schedule</h3><div class="scroll">${table(['Month','Principal','Interest','Balance'],r.rows.map(x=>`<tr><td>${x.i}</td><td class="num">${money(x.principal)}</td><td class="num">${money(x.interest)}</td><td class="num">${money(x.left)}</td></tr>`))}</div></div></div>`; }
  if (calc==='Zakat'){ const base=round(v('cash')+v('gold')+v('silver')+v('invest')+v('owed')-v('debts')), due=v('nisab')>0&&base>=v('nisab');
    out.innerHTML=`<div class="grid">${card('Zakatable wealth',money(base))}${card('Zakat due (2.5%)',v('nisab')>0?money(due?base*0.025:0):'Enter nisab')}</div>`; }
}

// ---------- forms ----------
const amountField = (v,label='Amount') => ({name:'amount',label,type:'number',min:0.01,value:v});
const put = (list,item) => { const i=list.findIndex(x=>x.id===item.id); i<0 ? list.push(item) : list[i]=item; };
const FREQ = [['monthly','Every month'],['weekly','Every week'],['yearly','Every year']];
const acctPath = t => acctTag(t.account)+(t.type==='transfer'?' → '+acctTag(t.to):'');
// the likely From and To: a bank or wallet goes to cash, cash goes to a bank or wallet, and a card is paid from one
function movePair(id){
  const list = db.accounts, main = list.filter(a=>a.kind==='bank'||a.kind==='mobile'), from = acct(id)||main[0]||list[0];
  const other = (from.kind==='cash'||from.kind==='card' ? main[0] : list.find(a=>a.kind==='cash')) || list.find(a=>a.id!==from.id&&a.kind!=='card') || list.find(a=>a.id!==from.id), to = other ? other.id : 'new:Bank';
  return from.kind==='card' ? {account:to,to:from.id} : {account:from.id,to};
}
// Move money: between the person's own accounts, or to and from someone else. Someone else's money counts as spending or income.
const HOW = {in:'Cash → my account',out:'My account → cash',send:'Cash or account → someone else',receive:'Someone else → cash or account',own:'Between my other accounts',
  lend:'Lend to someone (they will pay back)',borrow:'Borrow from someone (I will pay back)',gotback:'Someone pays me back',payback:'I pay someone back'};
const PEOPLE = {send:['expense','Sent to someone','To'],receive:['income','Received from someone','From'],lend:['expense'],borrow:['income'],gotback:['income'],payback:['expense']};
// these are kept with the loans, so they never count as spending or income: [which loans, is it a repayment]
const LOAN_HOW = {lend:['lent'],borrow:['borrowed'],gotback:['lent',true],payback:['borrowed',true]};
const WHO = {send:'Who did you give it to?',receive:'Who gave it to you?',lend:'Who did you lend it to?',borrow:'Who did you borrow it from?'};
const openLoans = dir => db.loans.filter(l=>l.dir===dir&&owing(l)>0).sort((a,b)=>b.date.localeCompare(a.date));
// a repayment is only offered when there is something to pay back
const howOpts = () => Object.entries(HOW).filter(([k])=>!LOAN_HOW[k]?.[1]||openLoans(LOAN_HOW[k][0]).length);
// loans and repayments as lines for the lists
const loanMoves = () => db.loans.flatMap(l=>{ const lent = l.dir==='lent', line = (x,note) => ({date:x.date,type:'loan',category:'Lent & borrowed',account:x.account,amount:x.amount,note});
  return [line(l,(lent?'Lent to ':'Borrowed from ')+l.person+(l.note?' · '+l.note:'')),...l.payments.map(x=>line(x,(lent?l.person+' paid me back':'Paid back '+l.person)+(x.note?' · '+x.note:'')))]; });
const howOf = (from,to) => acct(from)?.kind==='cash' ? 'in' : acct(to)?.kind==='cash' ? 'out' : 'own';
function wireHow(id){
  const el = n => $(`#form [name=${n}]`), show = (n,on) => $(`#form [data-f=${n}]`).style.display = on?'':'none', how = el('how'), from = el('account'), to = el('to');
  const cash = db.accounts.find(a=>a.kind==='cash'), main = db.accounts.filter(a=>a.kind==='bank'||a.kind==='mobile'), mine = acct(id)?.kind==='cash' ? null : acct(id);
  const set = (s,v) => { s.value = v; s.dispatchEvent(new Event('change')); };
  const find = i => db.loans.find(l=>l.id===i);
  const change = () => { const k = how.value, person = PEOPLE[k]; el('type').value = person?person[0]:'transfer'; el('type').onchange();
    const loan = LOAN_HOW[k], back = !!loan?.[1]; show('person',!!person&&!back); el('person').required = !!person&&!back; show('loan',back);
    if (person) $('#form [data-f=person]').firstChild.data = WHO[k]||'';
    if (loan){ show('category',false); show('sub',false); subPicker(el('sub')); const s = el('loan'), start = (acct(id)||cash||db.accounts[0]).id;
      if (!back) return set(from,start);
      s.innerHTML = opts(openLoans(loan[0]).map(l=>[l.id,`${l.person} · ${l.date} · ${db.currency}${owing(l).toLocaleString('en-IN')} left`]));
      s.onchange = () => { const l = find(s.value); el('amount').value = owing(l); set(from,acct(id)?id:acct(l.account)?l.account:start); }; return s.onchange(); }
    if (person){ const c = el('category'); if (![...c.options].some(o=>o.value===person[1])) c.add(new Option(person[1],person[1]),0); c.value = person[1]; c.onchange();
      set(from,(acct(id)||cash||db.accounts[0]).id); return; }
    const bank = (mine||main[0])?.id || 'new:Bank', other = db.accounts.find(a=>a.id!==bank&&a.kind!=='cash')?.id || 'new:bKash';
    const pair = k==='in' ? [cash?.id||bank,bank] : k==='out' ? [bank,cash?.id||other] : mine?.kind==='card' ? [main[0]?.id||'new:Bank',bank] : [bank,other];
    set(from,pair[0]); set(to,pair[1]); };
  how.onchange = change; show('type',false); show('person',false); show('loan',false); el('person').required = false;
  // choosing other accounts by hand, or swapping them, keeps the first line true
  for (const s of [from,to]) s.addEventListener('change',()=>{ if (!PEOPLE[how.value]) how.value = howOf(from.value,to.value); });
}
function txFields(t){
  return [{name:'type',label:'Type',value:t.type,options:[['expense','Expense'],['income','Income'],['transfer','Move money between my accounts']]},
    amountField(t.amount),
    {name:'category',label:'Category',value:t.category,options:[]},{name:'sub',label:'Subcategory',value:t.sub,options:[]},
    {name:'account',label:'Account',value:t.account,options:accountOpts()},{name:'to',label:'To account',value:t.to||db.accounts[1]?.id||'new:Bank',options:accountOpts()}];
}
function wireTx(t){
  const el = n => $(`#form [name=${n}]`), show = (n,on) => $(`#form [data-f=${n}]`).style.display = on?'':'none';
  const subs = () => { const type=el('type').value, list=db.cats[type]?.[el('category').value]||[]; const keep = t.sub&&el('category').value===t.category&&!list.includes(t.sub)?[...list,t.sub]:list;
    if (el('sub')){ el('sub').innerHTML=opts([['','None'],...names(keep)],t.sub); show('sub',keep.length>0); subPicker(el('sub')); } };
  const type = () => { const k=el('type').value; show('category',k!=='transfer'); show('to',k==='transfer'); if (k!=='transfer' && el('to').value==='new:'){ el('to').selectedIndex=0; el('to').dispatchEvent(new Event('change')); }
    if (k!=='transfer'){ const list=Object.keys(db.cats[k]); if (t.category && t.type===k && !list.includes(t.category)) list.push(t.category); el('category').innerHTML=opts(names(list),t.category); subs(); } else if (el('sub')){ show('sub',false); subPicker(el('sub')); } };
  // moving money: From and To, a swap button and what each account will hold
  const from = el('account'), to = el('to'), box = document.createElement('div'); box.className = 'move';
  box.innerHTML = '<button type="button">⇅ Swap From and To</button><p class="mute"></p>'; to.closest('label').after(box);
  const showMove = () => { const on = el('type').value==='transfer', person = PEOPLE[el('how')?.value]; box.style.display = on||person?'':'none'; box.querySelector('button').style.display = on?'':'none'; from.closest('label').firstChild.data = on?'From account':!person?'Account':person[0]==='expense'?'Paid from':'Received in';
    const n = +el('amount').value||0, cost = +el('fee')?.value||0, bal = balances(); if (t.id && t.type==='transfer' && !('freq' in t)){ const old = feeOf(t); if (old) bal[old.account]=round(bal[old.account]+old.amount); bal[t.account]=round(bal[t.account]+t.amount); bal[t.to]=round(bal[t.to]-t.amount); }
    const line = (s,d) => { const now = bal[s.value]||0, then = round(now+d), name = s.value.startsWith('new:')?'New account':acctName(s.value); return `${esc(name)}: ${money(now)}${d?` → <b class="${then<0&&acct(s.value)?.kind!=='card'?'bad':''}">${money(then)}</b>`:''}`; };
    box.querySelector('p').innerHTML = person ? line(from,(person[0]==='expense'?-n:n)-cost) : from.value===to.value && !from.value.startsWith('new:') ? 'Choose two different accounts.' : line(from,-n-cost)+'<br>'+line(to,n); };
  box.querySelector('button').onclick = () => { [from.value,to.value] = [to.value,from.value]; for (const s of [from,to]) s.dispatchEvent(new Event('change')); };
  for (const s of [from,to]) s.addEventListener('change',showMove); el('amount').addEventListener('input',showMove); el('fee')?.addEventListener('input',showMove);
  el('type').onchange=()=>{ type(); showMove(); }; el('category').onchange=subs; type(); showMove();
}
function cleanTx(v){
  v.amount=+v.amount;
  if (v.type==='transfer'){ if (v.account===v.to) return null; v.category=''; v.sub=''; } else delete v.to;
  return v;
}
// an older entry keeps the logo it had until its category or subcategory is changed
const keepBrand = (old,v) => !v.sub && v.category===old.category && old.brand || '';
// A bank fee or service charge is kept as its own expense, linked to its entry by feeOf, so balances, budgets and reports count it.
const feeOf = t => t.id && db.tx.find(x=>x.feeOf===t.id);
const feeNote = t => 'Fee for '+(t.note||(t.type==='transfer'?acctName(t.account)+' to '+acctName(t.to):t.category));
function saveFee(t,amount,before){
  const old = feeOf(t); if (!amount){ if (old) db.tx = db.tx.filter(x=>x!==old); return; }
  const sub = t.type==='transfer'?'Transfer fee':'Service charge';
  if (!old) db.cats.expense[CHARGES] ||= [...CHARGE_SUBS];
  put(db.tx,{type:'expense',category:CHARGES,sub,auto:t.auto,brand:'',...old,id:old?old.id:t.id+'-fee',feeOf:t.id,amount,account:t.account,date:t.date,note:!old||old.note===before?feeNote(t):old.note});
}
function editTx(t={type:'expense',date:today(),account:db.accounts[0].id},id=''){
  const moving = t.type==='transfer', isFee = !!t.feeOf, feeBefore = t.id ? feeNote(t) : '';
  ask(moving?(t.id?'Edit moved money':'Move money'):t.id?'Edit transaction':'New transaction', [...(moving&&!t.id?[{name:'how',label:'What happened?',value:howOf(t.account,t.to),options:howOpts()},{name:'person',label:'Who',value:''},{name:'loan',label:'Which one?',options:[]}]:[]),...txFields(t),
    ...(isFee?[]:[{name:'fee',label:'Bank fee / service charge (optional)',type:'number',min:0,value:feeOf(t)?.amount,optional:true}]),
    {name:'date',label:'Date',type:'date',value:t.date},{name:'note',label:'Note (optional)',value:t.note,optional:true}
  ], v => { const cost = round(+v.fee||0); delete v.fee; const person = PEOPLE[v.how], who = (v.person||'').trim(), loan = LOAN_HOW[v.how], old = loan?.[1] && db.loans.find(l=>l.id===v.loan); delete v.how; delete v.person; delete v.loan;
    if (loan){ const amount = +v.amount; if (!loan[1] && !who) return 'Type the name of the person.';
      if (loan[1]){ if (!old) return 'Choose who it is for.'; if (amount>owing(old)) return 'That is more than what is outstanding.'; old.payments.push({amount,date:v.date,account:v.account,...(v.note.trim()?{note:v.note.trim()}:{})}); }
      else db.loans.push({id:uid(),dir:loan[0],person:who,amount,date:v.date,account:v.account,note:v.note.trim(),payments:[]});
      if (cost) saveFee({id:uid(),type:'loan',account:v.account,date:v.date,note:'loan · '+(old?old.person:who)},cost);
      month=v.date.slice(0,7); return; }
    if (person && !who) return 'Type the name of the person.';
    if (!cleanTx(v)) return 'Choose two different accounts.';
    if (person){ v.note = person[2]+' '+who+(v.note.trim()?' · '+v.note.trim():''); if (v.category===person[1]) db.cats[person[0]][person[1]] ||= []; }
    const saved = {...v,id:t.id||uid(),auto:t.auto,rec:t.rec,brand:keepBrand(t,v),...(isFee?{feeOf:t.feeOf}:{})}; put(db.tx,saved); if (!isFee) saveFee(saved,cost,feeBefore); month=v.date.slice(0,7); });
  wireTx(t); if (isFee) $('#form [data-f=type]').style.display = 'none'; if (moving && !t.id) wireHow(id);
}
function editRecurring(r={type:'expense',start:today(),account:db.accounts[0].id,freq:'monthly'}){
  ask(r.id?'Edit recurring entry':'New recurring entry', [...txFields(r),
    {name:'freq',label:'Repeats',value:r.freq,options:FREQ},
    {name:'start',label:r.id?'Next date':'First date',type:'date',value:r.id?step(r.start,r.freq,r.count):r.start},
    {name:'note',label:'Name',value:r.note,optional:true}
  ], v => { if (!cleanTx(v)) return 'Choose two different accounts.';
    const same = r.id && v.start===step(r.start,r.freq,r.count) && v.freq===r.freq;
    put(db.recurring,{...v,brand:keepBrand(r,v),id:r.id||uid(),start:same?r.start:v.start,count:same?r.count:0}); postRecurring(); });
  wireTx(r);
}
function editBill(b={due:today(),freq:'monthly',category:'Utilities',account:db.accounts[0].id}){ ask(b.id?'Edit bill':'New bill', [
  {name:'name',label:'Bill name',value:b.name},amountField(b.amount),
  {name:'due',label:'Due date',type:'date',value:b.due},
  {name:'freq',label:'Repeats',value:b.freq,options:[['','Only once'],...FREQ]},
  {name:'category',label:'Category',value:b.category,options:names(Object.keys(db.cats.expense))},{name:'sub',label:'Subcategory',value:b.sub,options:[]},
  {name:'account',label:'Pay from',value:b.account,options:accountOpts()}
], v => { const same = v.due===b.due && v.freq===b.freq; put(db.bills,{...v,brand:keepBrand(b,v),amount:+v.amount,id:b.id||uid(),first:same&&b.first||v.due,count:same&&b.count||0}); });
  const cat = $('#form [name=category]'), sub = $('#form [name=sub]'), fill = () => { const list = db.cats.expense[cat.value]||[], keep = b.sub&&cat.value===b.category&&!list.includes(b.sub)?[...list,b.sub]:list; sub.innerHTML = opts([['','None'],...names(keep)],b.sub); $('#form [data-f=sub]').style.display = keep.length?'':'none'; subPicker(sub); };
  cat.onchange = fill; fill(); }
const KINDS = [['cash','Cash'],['bank','Bank'],['mobile','Mobile wallet'],['card','Credit card']], LABEL = 'Account name, like Savings, Salary or the last 4 digits';
const taken = 'You already have an account with this name. Give this one a different name.';
const editAccount = (a={kind:'mobile',opening:0}) => a.id && a.kind==='bank' ? editBank(a) : ask(a.id?'Edit account':'New account', [
  {name:'name',label:'Name (for example bKash or Nagad)',value:a.name},
  {name:'kind',label:'Kind',value:a.kind,options:KINDS},
  {name:'opening',label:'Opening balance (minus if you owe it)',type:'number',value:a.opening},
  {name:'limit',label:'Credit limit (cards only)',type:'number',min:0,value:a.limit,optional:true},
  {name:'dueDay',label:'Payment due day, 1-31 (cards only)',type:'number',min:1,value:a.dueDay,optional:true}
], v => { v.name=v.name.trim(); if (!v.name) return 'Type a name for the account.'; if (nameTaken(v.name,a.id)) return taken; put(db.accounts,{...v,opening:+v.opening,limit:+v.limit||0,dueDay:Math.min(31,+v.dueDay||0),id:a.id||uid()}); });
// a new account inside one bank; bank is '' when the person types the bank's name
function newBank(bank){
  const has = db.accounts.some(a=>bank && low(bankOf(a))===low(bank));
  ask(bank?`New ${esc(bank)} account`:'New bank account', [...(bank?[]:[{name:'bank',label:'Bank name'}]),
    {name:'label',label:LABEL+(has?'':' (optional)'),optional:!has},{name:'opening',label:'Opening balance',type:'number',value:0}
  ], v => { const b=(bank||v.bank).trim(), label=v.label.trim(), name=bankName(b,label); if (!b) return 'Type the name of the bank.'; if (nameTaken(name)) return taken;
    db.accounts.push({id:uid(),name,kind:'bank',bank:b,label,opening:+v.opening,limit:0,dueDay:0}); });
}
function editBank(a){
  const bank = bankOf(a), list = BANKS.includes(bank) ? BANKS : [bank,...BANKS];
  ask('Edit account', [{name:'bank',label:'Bank',value:bank,options:names(list)},{name:'other',label:'Or type another bank name (optional)',optional:true},{name:'label',label:LABEL+' (optional)',value:labelOf(a),optional:true},
    {name:'kind',label:'Kind',value:a.kind,options:KINDS},{name:'opening',label:'Opening balance (minus if you owe it)',type:'number',value:a.opening}
  ], v => { const b=v.other.trim()||v.bank, label=v.label.trim(), isBank=v.kind==='bank', name=isBank?bankName(b,label):v.other.trim()||label||b; if (nameTaken(name,a.id)) return taken;
    const n={id:a.id,name,kind:v.kind,opening:+v.opening,limit:a.limit||0,dueDay:a.dueDay||0}; if (isBank) Object.assign(n,{bank:b,label}); put(db.accounts,n); });
}
// choose what to add, with logos; banksOnly leaves out wallets, cash and cards
function pickAccount(banksOnly){
  const f=$('#form'), pick=(act,name,kind,id=name)=>`<button type="button" data-act="${act}" data-id="${esc(id)}" data-find="${esc(low(name+' '+logoFor(name)))}">${accountTile({name,kind})}<span>${esc(name)}</span></button>`;
  f.innerHTML = `<h3>${banksOnly?'Choose a bank':'Add an account'}</h3><input id="findbank" placeholder="Type to search" aria-label="Search">`
    + (banksOnly?'':`<p class="group">Cash, wallets and cards</p><div class="picks">${[['Cash','cash'],...READY.slice(1)].map(([n,k])=>pick('quick-account',n,k)).join('')}${pick('quick-account','Other','mobile','')}</div><p class="group">Banks</p>`)
    + `<div class="picks">${BANKS.map(b=>pick('more-bank',b,'bank')).join('')}${pick('more-bank','Other bank','bank','')}</div><div class="row"><button type="button" data-act="cancel">Cancel</button></div>`;
  f.onsubmit = e => { e.preventDefault(); const b=[...f.querySelectorAll('.picks button')].filter(x=>!x.hidden); if ($('#findbank').value.trim()) (b.find(x=>x.dataset.id)||b[b.length-1]).click(); };
  $('#findbank').oninput = e => { const q=low(e.target.value); f.querySelectorAll('.picks button').forEach(b=>b.hidden=!b.dataset.find.includes(q) && b.dataset.id!==''); };
  if (!$('#dlg').open) $('#dlg').showModal(); $('#dlg').scrollTop=0; $('#findbank').focus();
}
const editGoal = (g={deposits:[]}) => ask(g.id?'Edit goal':'New goal', [
  {name:'name',label:'Goal name',value:g.name},
  {...amountField(g.target,'Target amount'),name:'target'},
  {name:'date',label:'Target date (optional)',type:'date',value:g.date,optional:true},
  {name:'rate',label:'Interest rate % a year (optional)',type:'number',min:0,value:g.rate,optional:true}
], v => put(db.goals,{...g,...v,target:+v.target,rate:+v.rate||0,id:g.id||uid()}));
const editWorth = (w={kind:'asset'}) => ask(w.id?'Edit item':'New item', [
  {name:'kind',label:'Kind',value:w.kind,options:[['asset','Asset (you own it)'],['liability','Debt (you owe it)']]},
  {name:'name',label:'Name',value:w.name},amountField(w.amount),
  {name:'rate',label:'Interest rate % (debts)',type:'number',min:0,value:w.rate,optional:true},
  {name:'min',label:'Minimum monthly payment (debts)',type:'number',min:0,value:w.min,optional:true}
], v => put(db.worth,{...v,amount:+v.amount,rate:+v.rate||0,min:+v.min||0,id:w.id||uid()}));
function editLoan(l={dir:'lent',date:today(),account:db.accounts[0].id,payments:[]}){
  ask(l.id?'Edit entry':'Money lent or borrowed', [
  {name:'dir',label:'Kind',value:l.dir,options:[['lent','I lent money'],['borrowed','I borrowed money']]},
  {name:'person',label:'Person',value:l.person},amountField(l.amount),
  {name:'date',label:'Date',type:'date',value:l.date},
  {name:'account',label:'Account used',value:l.account,options:[...accountOpts(),['','Do not change any balance']]},
  {name:'note',label:'Note (optional)',value:l.note,optional:true}
], v => { if (+v.amount<sum(l.payments)) return 'The amount is less than what has been repaid.'; put(db.loans,{...l,...v,amount:+v.amount,id:l.id||uid()}); });
  const dir = $('#form [name=dir]'), name = () => { $('#form [data-f=account]').firstChild.data = dir.value==='lent'?'Which money did you lend?':'Where did the money go?'; }; dir.onchange = name; name();
}

// ---------- full import: one file that can hold everything, told apart by its Type column ----------
const CSV_COLS = {type:/^type$/i,date:/^date$/i,name:/^(name|note|description)$/i,category:/^category$/i,sub:/^sub-?category$/i,from:/^(from where|from|account|from account)$/i,to:/^(to where|to|to account)$/i,amount:/^amount/i,
  rate:/^interest( rate)?( ?%)?$/i,tax:/^tax( ?%)?$/i,months:/^months$/i,repeats:/^repeats$/i,paid:/^already paid$/i,interest:/^interest type$/i,limit:/^credit limit$/i,day:/^due day$/i,min:/^minimum payment$/i,bank:/^bank( or (finance )?company)?$/i};
// listed in the order they are added, so accounts and goals exist before the rows that use them
const CSV_TYPES = ['expense category','income category','account','budget','income','expense','transfer','bill','recurring income','recurring expense','recurring transfer','savings goal','goal deposit','goal withdrawal','dps','fdr','dps closed','fdr closed','lent','borrowed','repayment received','repayment made','asset','debt','extra debt payment'];
function csvAccount(name){
  const bank = BANKS.find(b=>low(name)===low(b)||low(name).startsWith(low(b)+' ')), label = bank ? name.trim().slice(bank.length).replace(/^[\s·-]+/,'') : '', full = bank ? bankName(bank,label) : name.trim();
  const old = db.accounts.find(a=>low(a.name)===low(full)); if (old || !full) return old?.id || '';
  const id = low(full)==='cash' ? uid() : ''; if (id){ db.accounts.push({id,name:full,kind:'cash',opening:0,limit:0,dueDay:0}); return id; }
  if (!bank) return newAccount(READY.find(r=>low(r[0])===low(full))?.[0]||full);
  const a = {id:uid(),name:full,kind:'bank',bank,label,opening:0,limit:0,dueDay:0}; db.accounts.push(a); return a.id;
}
function csvCategory(kind,name,sub){
  const list = db.cats[kind], n = Object.keys(list).find(c=>low(c)===low(name)) || name; if (!n || (!Object.hasOwn(list,n) && n in {})) throw 'needs a category';
  list[n] ||= []; const s = list[n].find(x=>low(x)===low(sub)) || sub; if (s && !list[n].includes(s)) list[n].push(s); return [n,s];
}
function csvRow(r,had){   // adds one row; returns false when it is already there, throws a reason when it cannot be used
  const need = (ok,what) => { if (!ok) throw 'needs '+what; return ok; }, amount = Math.abs(r.amount), pay = () => need(amount,'an amount'), date = () => need(r.date,'a date'), name = () => need(r.name,'a name');
  const money_in = () => csvAccount(need(r.to||r.from,'an account')), money_out = () => csvAccount(need(r.from||r.to,'an account')), fresh = (list,same) => !had[list].some(same);
  const freq = () => { const f = {monthly:'monthly','every month':'monthly',weekly:'weekly','every week':'weekly',yearly:'yearly','every year':'yearly',once:'','only once':'','':''}[low(r.repeats)]; if (f===undefined) throw 'has a repeat it does not know'; return f; };
  const pair = () => { const account = money_out(), to = csvAccount(need(r.to,'a "To where" account')); if (account===to) throw 'moves money to the same account'; return {account,to,category:'',sub:''}; };
  const t = r.type, brand = brandFrom(r.bank);
  if (t==='expense category' || t==='income category'){ const k = t.split(' ')[0], old = JSON.stringify(db.cats[k]); csvCategory(k,r.category||r.name,r.sub); return old!==JSON.stringify(db.cats[k]); }
  if (t==='account'){ const n = db.accounts.length, id = csvAccount(name()); if (db.accounts.length===n) return false;
    const a = acct(id), kind = {cash:'cash',bank:'bank','mobile wallet':'mobile','credit card':'card'}[low(r.category)]; if (kind && !(a.bank && kind==='bank')){ a.kind = kind; if (kind!=='bank') delete a.bank; }
    a.opening = r.amount; a.limit = r.limit; a.dueDay = Math.min(31,Math.max(0,Math.floor(r.day))); return true; }
  if (t==='budget'){ pay(); const [c] = csvCategory('expense',r.category||r.name,''); if (db.budgets[c]) return false; db.budgets[c] = amount; return true; }
  if (t==='income' || t==='expense' || t==='transfer'){ date(); pay();
    const x = t==='transfer' ? pair() : {account:t==='income'?money_in():money_out()}; if (t!=='transfer') [x.category,x.sub] = csvCategory(t,r.category||(t==='income'?'Other income':'Other'),r.sub);
    if (!fresh('tx',o=>o.date===r.date&&o.type===t&&o.amount===amount&&(o.note||'')===r.name&&o.account===x.account&&(o.to||'')===(x.to||''))) return false;
    db.tx.push(brandToSub({id:uid(),type:t,amount,date:r.date,note:r.name,brand:t==='transfer'?'':brand,...x})); return true; }
  if (t==='bill'){ name(); date(); pay(); const f = freq(), account = money_out(), [category,sub] = csvCategory('expense',r.category||'Utilities',r.sub);
    if (!fresh('bills',o=>low(o.name)===low(r.name)&&(o.first||o.due)===r.date)) return false; db.bills.push(brandToSub({id:uid(),name:r.name,amount,due:r.date,freq:f,category,sub,account,first:r.date,count:0,brand})); return true; }
  if (t.startsWith('recurring')){ date(); pay(); const type = t.split(' ')[1], x = type==='transfer' ? pair() : {account:type==='income'?money_in():money_out()}; if (type!=='transfer') [x.category,x.sub] = csvCategory(type,r.category||(type==='income'?'Other income':'Other'),r.sub);
    if (!fresh('recurring',o=>o.type===type&&(o.note||'')===r.name&&o.start===r.date&&o.amount===amount)) return false; db.recurring.push(brandToSub({id:uid(),type,amount,note:r.name,start:r.date,freq:freq()||'monthly',count:0,brand:type==='transfer'?'':brand,...x})); return true; }
  if (t==='savings goal'){ name(); pay(); if (db.goals.some(g=>low(g.name)===low(r.name))) return false; db.goals.push({id:uid(),name:r.name,target:amount,date:r.date||'',rate:r.rate,deposits:[]}); return true; }
  if (t==='goal deposit' || t==='goal withdrawal'){ date(); pay(); const g = need(db.goals.find(g=>low(g.name)===low(r.name)),'a savings goal with that name'), n = t==='goal deposit'?amount:-amount;
    if (had.goals.find(o=>o.id===g.id)?.deposits.some(d=>d.date===r.date&&d.amount===n)) return false; if (saved(g)+n<0) throw 'takes out more than was saved'; g.deposits.push({date:r.date,amount:n}); return true; }
  if (t==='dps' || t==='fdr'){ name(); date(); pay(); const months = Math.floor(r.months); need(months>=1&&months<=600,'1 to 600 months'); if (db.deposits.some(d=>d.kind===t&&low(d.name)===low(r.name))) return false;
    const d = {id:uid(),kind:t,name:r.name,amount,rate:r.rate,months,tax:r.tax,per:({simple:0,monthly:12,quarterly:4,yearly:1})[low(r.interest)]??4,account:money_out(),start:r.date,payments:[],count:0,bank:[...BANKS,...FINANCE].find(b=>low(b)===low(r.bank))||r.bank};
    if (low(r.paid)!=='no') while (d.count<(t==='dps'?months:1) && addMonths(d.start,d.count)<today()){ d.payments.push({date:addMonths(d.start,d.count),amount,account:''}); d.count++; }
    db.deposits.push(d); return true; }
  if (t==='dps closed' || t==='fdr closed'){ date(); pay(); const d = need(db.deposits.find(d=>d.kind===t.slice(0,3)&&low(d.name)===low(r.name)),'a '+t.slice(0,3).toUpperCase()+' with that name'); if (d.closed) return false;
    for (let i=0;i<600 && d.count<(d.kind==='dps'?d.months:1) && addMonths(d.start,d.count)<=r.date;i++){ d.payments.push({date:addMonths(d.start,d.count),amount:d.amount,account:d.account}); d.count++; }
    d.closed = {date:r.date,amount,account:money_in()}; return true; }
  if (t==='lent' || t==='borrowed'){ name(); date(); pay(); if (!fresh('loans',l=>l.dir===t&&low(l.person)===low(r.name)&&l.date===r.date&&l.amount===amount)) return false;
    db.loans.push({id:uid(),dir:t,person:r.name,amount,date:r.date,account:r.from||r.to?(t==='lent'?money_out():money_in()):'',payments:[]}); return true; }
  if (t.startsWith('repayment')){ date(); pay(); const dir = t.endsWith('received')?'lent':'borrowed', mine = db.loans.filter(l=>l.dir===dir&&low(l.person)===low(r.name)); need(mine.length,'someone with that name under '+dir);
    if (had.loans.some(l=>mine.some(m=>m.id===l.id)&&l.payments.some(p=>p.date===r.date&&p.amount===amount))) return false;
    const l = mine.find(l=>owing(l)>=amount); if (!l) throw 'is more than what is still owed'; l.payments.push({date:r.date,amount,account:r.from||r.to?(dir==='lent'?money_in():money_out()):''}); return true; }
  if (t==='asset' || t==='debt'){ name(); pay(); const kind = t==='asset'?'asset':'liability'; if (!fresh('worth',w=>w.kind===kind&&low(w.name)===low(r.name))) return false; db.worth.push({id:uid(),kind,name:r.name,amount,rate:r.rate,min:r.min}); return true; }
  if (t==='extra debt payment'){ pay(); if (db.extra) return false; db.extra = amount; return true; }
}
function importAll(rows,file,quiet){   // false when this is an ordinary bank file; quiet only fills db
  const at = {}; for (const [k,re] of Object.entries(CSV_COLS)) at[k] = rows[0].findIndex(h=>re.test(h.trim()));
  const cell = (r,k) => at[k]<0 ? '' : (r[at[k]]||'').trim(); if (at.type<0 || at.amount<0 || !rows.slice(1).some(r=>CSV_TYPES.includes(low(cell(r,'type'))))) return false;
  const mdy = rows.slice(1).some(r=>/^\d{1,2}[\/.-](1[3-9]|2\d|3[01])[\/.-]\d+$/.test(cell(r,'date')));
  const list = rows.slice(1).map((r,i)=>{ const o = {line:i+2}; for (const k of Object.keys(at)) o[k] = cell(r,k); o.type = low(o.type); o.badDate = o.date && !csvDate(o.date,mdy?'mdy':'dmy'); o.date = csvDate(o.date,mdy?'mdy':'dmy');
    for (const k of ['amount','rate','tax','months','limit','day','min']) o[k] = k==='amount' ? round(csvNumber(o[k])) : Math.max(0,csvNumber(o[k])); return o; });
  if (!quiet) postRecurring();   // so nothing of the person's own is counted as part of the file
  const keep = db, had = JSON.parse(JSON.stringify(db)), count = {}, bad = []; let same = 0; db = JSON.parse(JSON.stringify(db));
  for (const r of list) if (!CSV_TYPES.includes(r.type)) bad.push(`Row ${r.line}: does not know the type "${r.type}"`);
  for (const t of CSV_TYPES) for (const r of list.filter(r=>r.type===t)){
    const safe = JSON.stringify(db);
    try { if (r.badDate) throw 'has a date it cannot read'; if (csvRow(r,had)) count[t] = (count[t]||0)+1; else same++; } catch(e) { db = JSON.parse(safe); bad.push(`Row ${r.line}: ${typeof e==='string'?e:'could not be read'}`); }
  }
  if (quiet) return true;
  const total = sum(Object.values(count),x=>x), problems = bad.length ? `\n\n${bad.length} row(s) will be left out:\n${bad.slice(0,8).join('\n')}${bad.length>8?'\n…':''}` : '';
  if (!total || !valid(db)){ db = keep; say(`Nothing new to import. ${same} already there.${problems}`); return true; }
  if (!sure(`Add ${total} items?\n\n${Object.entries(count).map(([t,n])=>`${/^(dps|fdr)/.test(t)?t.slice(0,3).toUpperCase()+t.slice(3):t[0].toUpperCase()+t.slice(1)}: ${n}`).join('\n')}${same?`\n\n${same} already there and will be skipped.`:''}${problems}`)){ db = keep; return true; }
  postRecurring(); remember(had,file); commit(); return true;
}
// ---------- removing an imported file ----------
const LISTS = {accounts:'account',tx:'entry',recurring:'recurring item',bills:'bill',goals:'savings goal',deposits:'DPS or FDR',loans:'loan',worth:'asset or debt'};
const many = (n,w) => `${n} ${n===1?w:w==='entry'?'entries':w==='DPS or FDR'?'DPS or FDR':w==='asset or debt'?'assets or debts':w+'s'}`;
const copyOf = x => JSON.parse(JSON.stringify(x));
const accountUsers = d => [...d.tx,...d.recurring,...d.bills,...d.loans.flatMap(l=>[l,...l.payments]),...d.deposits.flatMap(x=>[x,...x.payments,x.closed||{}])];
// what is in "now" but not in "old"
function whatWasAdded(old,now,file){
  const rec = {id:uid(),file:file||'CSV file',date:today(),ids:{},was:{},goal:[],loan:[],closed:[],budgets:{},cats:{income:{},expense:{}},extra:0};
  for (const k of Object.keys(LISTS)){ const had = new Set(old[k].map(x=>x.id)), ids = now[k].filter(x=>!had.has(x.id)).map(x=>x.id); if (ids.length) rec.ids[k] = ids; }
  for (const a of now.accounts) if (rec.ids.accounts?.includes(a.id)) rec.was[a.id] = a.name+'|'+a.opening;
  for (const g of now.goals) for (const d of g.deposits.slice((old.goals.find(o=>o.id===g.id)||{deposits:[]}).deposits.length)) rec.goal.push([g.id,d.date,d.amount]);
  for (const l of now.loans) for (const p of l.payments.slice((old.loans.find(o=>o.id===l.id)||{payments:[]}).payments.length)) rec.loan.push([l.id,p.date,p.amount]);
  for (const d of now.deposits) if (d.closed && old.deposits.some(o=>o.id===d.id&&!o.closed)) rec.closed.push(d.id);
  for (const [c,v] of Object.entries(now.budgets)) if (!Object.hasOwn(old.budgets,c)) rec.budgets[c] = v;
  for (const k of ['income','expense']) for (const [c,subs] of Object.entries(now.cats[k])){ const had = Object.hasOwn(old.cats[k],c), more = subs.filter(s=>!had||!old.cats[k][c].includes(s)); if (!had || more.length) rec.cats[k][c] = {added:!had,subs:more}; }
  if (now.extra && !old.extra) rec.extra = now.extra;
  return rec;
}
function remember(old,file){ (db.imports ||= []).push(whatWasAdded(old,db,file)); }
// for a file imported before the app kept track: read it into an empty app, then find the same things here
function recordFromFile(text,file){
  const rows = parseCSV(text), keep = db; let made, ok;
  db = blank(); const none = copyOf(db); try { ok = rows.length>1 && importAll(rows,file,true); made = db; } catch(e) { ok = false; } finally { db = keep; }
  if (!ok){ say('This only works with a file in Finance Manager\'s own format (one with a Type column). For any other file, delete the entries on the Transactions page.'); return null; }
  const rec = whatWasAdded(none,made,file), ids = {}, same = {}, an = (d,id) => low(d.accounts.find(a=>a.id===id)?.name);
  const sign = {accounts:(d,x)=>[low(x.name),x.opening],tx:(d,x)=>[x.date,x.type,x.amount,x.note||'',an(d,x.account),an(d,x.to)],recurring:(d,x)=>[x.type,x.note||'',x.start,x.amount],bills:(d,x)=>[low(x.name),x.first||x.due,x.amount],
    goals:(d,x)=>[low(x.name),x.target],deposits:(d,x)=>[x.kind,low(x.name),x.start,x.amount],loans:(d,x)=>[x.dir,low(x.person),x.date,x.amount],worth:(d,x)=>[x.kind,low(x.name),x.amount]};
  for (const k of Object.keys(LISTS)){ const left = db[k].filter(x=>!x.auto); 
    for (const x of made[k].filter(x=>rec.ids[k]?.includes(x.id))){ const i = left.findIndex(y=>sign[k](db,y).join('|')===sign[k](made,x).join('|')); if (i<0) continue; const [y] = left.splice(i,1); (ids[k] ||= []).push(y.id); same[x.id] = y.id; } }
  rec.ids = ids; rec.was = Object.fromEntries(db.accounts.filter(a=>ids.accounts?.includes(a.id)).map(a=>[a.id,a.name+'|'+a.opening]));
  for (const g of made.goals) same[g.id] ||= db.goals.find(x=>low(x.name)===low(g.name))?.id;   // money the file added to a goal that was already here
  rec.goal = rec.goal.map(([id,...r])=>[same[id],...r]).filter(r=>r[0]); rec.loan = rec.loan.map(([id,...r])=>[same[id],...r]).filter(r=>r[0]);
  if (!willRemove(rec).total){ say('Nothing from this file was found in the app.'); return null; }
  return rec;
}
// works out the result without changing anything
function willRemove(rec){
  const d = copyOf(db), n = {}, kept = [], has = (k,x) => !!rec.ids[k]?.includes(x.id), took = (k,c=1) => { if (c) n[k] = (n[k]||0)+c; };
  const drop = (k,out) => { const before = d[k].length; d[k] = d[k].filter(x=>!out(x)); took(k,before-d[k].length); };
  const rules = d.recurring.filter(x=>has('recurring',x)), fromRule = t => t.auto && rules.some(r=>t.rec ? t.rec===r.id : t.type===r.type&&t.amount===r.amount&&(t.note||'')===(r.note||'')&&t.account===r.account&&t.date>=r.start);
  drop('tx',t=>has('tx',t)||fromRule(t)); for (const k of ['recurring','bills','deposits','worth']) drop(k,x=>has(k,x));
  for (const x of d.deposits) if (rec.closed.includes(x.id)) delete x.closed;
  const takeOut = (items,list,id) => { const left = [...items]; for (const [,date,amount] of list.filter(r=>r[0]===id)){ const i = left.findIndex(x=>x.date===date&&x.amount===amount); if (i>=0) left.splice(i,1); } return left; };
  d.goals = d.goals.filter(g=>{ const left = takeOut(g.deposits,rec.goal,g.id), mine = sum(left), moved = g.deposits.length-left.length;
    if (has('goals',g)){ if (mine<=0){ took('goals'); return false; } g.deposits = left; kept.push(`Savings goal "${g.name}", because you added money to it`); return true; }
    if (moved && mine<0) kept.push(`Money in "${g.name}", because you have already used it`); else if (moved){ g.deposits = left; took('goal money',moved); } return true; });
  d.loans = d.loans.filter(l=>{ const left = takeOut(l.payments,rec.loan,l.id), moved = l.payments.length-left.length;
    if (has('loans',l)){ if (!left.length){ took('loans'); return false; } kept.push(`Loan "${l.person}", because you recorded a repayment`); l.payments = left; return true; } if (moved){ l.payments = left; took('repayments',moved); } return true; });
  for (const [c,v] of Object.entries(rec.budgets)) if (d.budgets[c]===v){ delete d.budgets[c]; took('budgets'); }
  if (rec.extra && d.extra===rec.extra) delete d.extra;
  const used = accountUsers(d);
  for (const a of [...d.accounts]) if (has('accounts',a)){
    const why = used.some(x=>x.account===a.id||x.to===a.id) ? 'you use it for something else' : rec.was[a.id]!==a.name+'|'+a.opening ? 'you changed it' : d.accounts.length===1 ? 'the app needs one account' : '';
    if (why) kept.push(`Account "${a.name}", because ${why}`); else { d.accounts = d.accounts.filter(x=>x!==a); took('accounts'); } }
  for (const k of ['income','expense']) for (const [c,{added,subs}] of Object.entries(rec.cats[k])) if (Object.hasOwn(d.cats[k],c)){
    const mine = [...d.tx,...d.recurring,...d.bills].filter(x=>x.category===c); d.cats[k][c] = d.cats[k][c].filter(s=>!subs.includes(s)||mine.some(x=>x.sub===s));
    if (added && !mine.length && !d.cats[k][c].length && !Object.hasOwn(d.budgets,c) && Object.keys(d.cats[k]).length>1) delete d.cats[k][c]; }
  d.imports = (d.imports||[]).filter(r=>r.id!==rec.id && Object.entries(r.ids).some(([k,ids])=>d[k].some(x=>ids.includes(x.id))));
  return {d,n,kept,total:sum(Object.values(n),x=>x)};
}
let removing = null;
const openBox = html => { const f = $('#form'); f.onsubmit = e => e.preventDefault(); f.innerHTML = `<div class="imp-box">${html}</div>`; if (!$('#dlg').open) $('#dlg').showModal(); };
function showImports(){
  const list = [...(db.imports||[])].reverse().map(r=>{ const {total} = willRemove(r); return `<div class="imp"><div><b>${esc(r.file)}</b><small>Imported ${esc(r.date)} · ${many(total,'item')}</small></div>${btn('imp-ask','Remove',r.id,'link del')}</div>`; }).join('');
  openBox(`<h3>Imported files</h3><p class="mute">Remove everything a CSV file added. You can keep a copy first.</p>${list||'<div class="imp mute">No imported files listed yet.</div>'}
    <div class="imp"><div><b>File not listed?</b><small>Files imported before this feature was added are not listed. Choose the same CSV file again and the app will find what came from it.</small></div>${btn('imp-file','Choose file','','link')}</div><div class="row"><span></span><button type="button" data-act="cancel">Close</button></div>`);
}
function askRemove(rec){
  if (!rec) return; removing = rec; const {n,kept} = willRemove(rec), word = {...LISTS,budgets:'budget limit','goal money':'savings goal deposit',repayments:'loan repayment'};
  openBox(`<h3>Remove this imported data?</h3><p><b>${esc(rec.file)}</b></p><p>This will be removed:</p><ul>${Object.entries(n).map(([k,c])=>`<li>${many(c,word[k])}</li>`).join('')||'<li>Nothing is left from this file</li>'}</ul>
    ${kept.length?`<p>This stays:</p><ul>${kept.map(k=>`<li>${esc(k)}</li>`).join('')}</ul>`:''}
    <div class="imp-warn"><b>Warning:</b> without a copy, you cannot undo this. Imported entries you changed later are removed too. The copy is a full backup of the app as it is now. You can restore it in Settings → Security &amp; backup.</div>
    <div class="imp-btns"><button type="button" class="primary" data-act="imp-copy">Keep a copy, then remove</button><button type="button" class="del" data-act="imp-gone">Remove without a copy</button><button type="button" data-act="cancel">Cancel</button></div>`);
}
async function removeNow(copy){
  const rec = removing; if (!rec) return;
  if (copy){ let saved = false; try { saved = await window.store.export(db); } catch(e) { return say('The copy could not be saved, so nothing was removed: '+e.message); }
    if (!saved) return say('No copy was saved, so nothing was removed.'); }
  if (isLocked || removing!==rec) return;
  const {d,total} = willRemove(rec); if (!valid(d)) return say('This could not be removed safely, so nothing was changed.');
  removing = null; db = d; $('#dlg').close(); await commit(); say(`Removed ${many(total,'item')}.${copy?' Your copy was saved first.':''}`);
}
function importCSV(text,file=''){
  const rows = parseCSV(text); if (rows.length<2) return say('No rows found in that file.');
  if (importAll(rows,file)) return;
  const cols = rows[0].map((h,i)=>[String(i),h.trim()||'Column '+(i+1)]), none = [['','Not in file'],...cols];
  const guess = re => (cols.find(c=>re.test(c[1]))||[''])[0];
  ask(`Import ${rows.length-1} rows`, [
    {name:'date',label:'Date column',value:guess(/date/i),options:cols},
    {name:'order',label:'Date format',value:'dmy',options:[['dmy','Day/Month/Year'],['mdy','Month/Day/Year']]},
    {name:'note',label:'Description column',value:guess(/desc|narration|particular|detail|note/i),options:none},
    {name:'amount',label:'Amount column (minus = expense)',value:guess(/^amount/i),options:none},
    {name:'out',label:'Or: withdrawal / debit column',value:guess(/debit|withdraw/i),options:none},
    {name:'in',label:'and deposit / credit column',value:guess(/credit|deposit/i),options:none},
    {name:'account',label:'Into account',value:db.accounts[0].id,options:accountOpts()}
  ], v => {
    const seen = new Set(db.tx.map(t=>[t.date,t.type,t.amount,t.note,t.account].join('|'))), add=[]; let bad=0, dup=0;
    for (const r of rows.slice(1)){
      const date = csvDate(r[v.date]||'',v.order);
      const n = v.amount!=='' ? csvNumber(r[v.amount]) : Math.abs(csvNumber(r[v.in]))-Math.abs(csvNumber(r[v.out]));
      if (!date || !n){ bad++; continue; }
      const type = n>0?'income':'expense', t = {id:uid(),date,type,amount:round(Math.abs(n)),note:(r[v.note]||'').trim(),account:v.account,sub:'',category:type==='income'?'Other income':'Other'};
      if (seen.has([t.date,t.type,t.amount,t.note,t.account].join('|'))){ dup++; continue; }
      add.push(t);
    }
    if (!add.length) return `Nothing to import (${dup} already there, ${bad} unreadable). Check the columns and date format.`;
    if (!sure(`Import ${add.length} entries? Skipping ${dup} already there and ${bad} unreadable.\nFirst: ${add[0].date}, ${add[0].type} ${add[0].amount}`)) return 'Import cancelled.';
    const had = {...db,tx:[...db.tx]}; db.tx.push(...add); remember(had,file);
  },'Import');
}
function sheets(){
  const y = month.slice(0,4), months = Array.from({length:12},(_,i)=>y+'-'+String(i+1).padStart(2,'0')), { bal } = totals();
  return [
    ['Transactions',[['Date','Type','Category','Subcategory','Account','To account','Note','Amount'],...[...db.tx].sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.date,t.type,t.category,t.sub,acctName(t.account),acctName(t.to),t.note,t.amount])]],
    ['Monthly '+y,[['Month','Income','Expenses','Saved'],...months.map(m=>{const i=sum(inMonth(m,'income')),e=sum(inMonth(m,'expense'));return [m,i,e,round(i-e)];})]],
    ['DPS and FDR',[['Type','Name','Amount','Rate %','Months','Start','Paid so far','Closed amount'],...db.deposits.map(d=>[d.kind.toUpperCase(),d.name,d.amount,d.rate,d.months,d.start,sum(d.payments),d.closed?d.closed.amount:''])]],
    ['Accounts',[['Account','Balance'],...db.accounts.map(a=>[a.name,bal[a.id]])]]
  ];
}

// where a DPS or FDR is kept: what the person chose, else the name they typed, else the account it is paid from
const depBank = d => d.bank || [...BANKS,...FINANCE].find(b=>low(d.name).includes(low(b))) || (logoFor(d.name) ? '' : acct(d.account) ? bankOf(acct(d.account)) : '');
// running DPS with instalments left, next one first
const dpsAhead = () => db.deposits.filter(d=>!d.closed&&d.kind==='dps'&&d.count<d.months).map(d=>({d,date:addMonths(d.start,d.count)})).sort((a,b)=>a.date.localeCompare(b.date));
const depTile = d => { const n = logoFor(depBank(d)) || logoFor(d.name); return n ? logoTile(n) : tile(d.kind==='dps'?'Savings goals':'bank'); };
function editDeposit(d){
  const old = !!d.id, dpsKind = d.kind==='dps';
  ask(`${old?'Edit':'New'} ${d.kind.toUpperCase()}`, [
    {name:'name',label:'Name (for example bank and account)',value:d.name},
    {name:'bank',label:'Bank or finance company',value:d.bank||'',options:[['','Same bank as the account below'],...names([...new Set([...(d.bank?[d.bank]:[]),...BANKS,...FINANCE])])]},
    amountField(d.amount, dpsKind?'Monthly instalment':'Deposit amount'),
    {name:'rate',label:'Interest rate % a year',type:'number',min:0,value:d.rate},
    {name:'months',label:'Term in months',type:'number',min:1,value:d.months},
    ...(dpsKind?[]:[{name:'per',label:'Interest type',value:String(d.per??4),options:[['0','Simple'],['12','Compound monthly'],['4','Compound quarterly'],['1','Compound yearly']]}]),
    {name:'tax',label:'Tax on interest %',type:'number',min:0,value:d.tax??0},
    {name:'account',label:'Deduct from bank account',value:d.account,options:accountOpts()},
    ...(old?[]:[{name:'start',label:dpsKind?'First instalment date':'Deposit date',type:'date',value:today()},
      {name:'past',label:'Payments dated before today',value:'skip',options:[['skip','Already taken out of my balance'],['deduct','Deduct them from the account now']]}])
  ], v => {
    const months = Math.floor(+v.months); if (months<1 || months>600) return 'The term must be 1 to 600 months.';
    const { past, ...rest } = v;
    const item = { ...d, ...rest, amount:+v.amount, rate:+v.rate, months, tax:+v.tax||0, per:+v.per||0, id:d.id||uid() };
    if (!old){
      item.payments = []; item.count = 0;
      if (past==='skip') while (item.count<(dpsKind?months:1) && addMonths(item.start,item.count)<today()){
        item.payments.push({date:addMonths(item.start,item.count),amount:item.amount,account:''}); item.count++; }
    }
    put(db.deposits,item); postRecurring();
  });
}
function closeDeposit(d){
  const matured = today()>=addMonths(d.start,d.months);
  ask(matured?'Receive maturity money':'Close early', [
    amountField(matured?worthAt(d).maturity:sum(d.payments),'Amount the bank paid you'),
    {name:'date',label:'Date',type:'date',value:today()},
    {name:'account',label:'Into account',value:d.account,options:accountOpts()}
  ], v => { d.closed = {date:v.date,amount:+v.amount,account:v.account}; });
}

// ---------- events ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || isLocked) return;
  if (b.dataset.tab){ tab=b.dataset.tab; return render(); }
  if (b.dataset.calc){ calc=b.dataset.calc; cv={}; return render(); }
  if (b.dataset.page){ filter.page=Math.max(0,filter.page+ +b.dataset.page); $('#list').innerHTML=txTable(); return; }
  const {act,id} = b.dataset; if (!act) return;
  const find = list => list.find(x=>x.id===id);
  if (act==='cancel') $('#dlg').close();
  if (act==='lock') lockNow();
  if (act==='eye'){ hide=!hide; render(); }
  if (act==='set-page'){ setPage = id; render(); $('main').scrollTop = 0; }
  if (act==='cat-type'){ catType = id; render(); }
  if (act==='theme' && Object.hasOwn(THEMES,id)){ db.theme = id; commit(); }
  if (act==='icon-style' && Object.hasOwn(ICON_STYLES,id)){ db.iconStyle = id; commit(); }
  const edit = {tx:[editTx,'tx'],recurring:[editRecurring,'recurring'],bill:[editBill,'bills'],account:[a=>a?editAccount(a):pickAccount(),'accounts'],goal:[editGoal,'goals'],worth:[editWorth,'worth'],loan:[editLoan,'loans'],dep:[editDeposit,'deposits']};
  const [verb,kind] = act.split('-');
  if (edit[kind]){
    const [form,key] = edit[kind];
    if (verb==='new' && kind!=='transfer') form();
    if (verb==='edit') form(find(db[key]));
    if (verb==='del'){
      if (kind==='account' && (db.accounts.length===1 || [...db.tx,...db.recurring,...db.bills,...db.loans.flatMap(l=>[l,...l.payments]),...db.deposits.flatMap(d=>[d,...d.payments,d.closed||{}])].some(x=>x.account===id||x.to===id))) return say('This account is in use, so it cannot be deleted.');
      if (sure(kind==='tx' && feeOf({id}) ? 'Delete this entry and its bank fee?' : 'Delete this item?')){ db[key]=db[key].filter(x=>x.id!==id && !(kind==='tx' && x.feeOf===id)); commit(); }
    }
  }
  if (act==='new-dps' || act==='new-fdr') editDeposit({kind:act.slice(4),account:(db.accounts.find(a=>a.kind==='bank')||db.accounts[0]).id});
  if (act==='close-dep') closeDeposit(find(db.deposits));
  if (act==='quick-account' && id==='Bank') pickAccount(true);
  else if (act==='quick-account'){ const r=[['Cash','cash'],...READY].find(r=>r[0]===id); let name=id, k=2; while (name && nameTaken(name)) name=id+' '+k++; $('#dlg').close(); editAccount({name,kind:r?r[1]:'mobile',opening:0}); }
  if (act==='more-bank'){ $('#dlg').close(); newBank(id); }
  if (act==='new-transfer'){ editTx({type:'transfer',date:today(),...movePair(id)},id); }
  if (act==='pay'){ const bill=find(db.bills);
    if (!sure(`Record ${bill.name} as paid today?`)) return;
    db.tx.push({id:uid(),type:'expense',amount:bill.amount,category:bill.category,sub:bill.sub||'',account:bill.account,note:bill.name,date:today(),brand:bill.brand||''});
    if (bill.freq){ bill.count=(bill.count||0)+1; bill.due=step(bill.first||bill.due,bill.freq,bill.count); } else db.bills=db.bills.filter(x=>x!==bill);
    commit(); }
  if (act==='deposit'){ const g=find(db.goals);
    ask('Add or withdraw money',[{name:'amount',label:'Amount (use minus to withdraw)',type:'number'}], v=>{ const n=+v.amount; if (saved(g)+n<0) return 'You cannot withdraw more than you saved.'; g.deposits.push({date:today(),amount:n}); }); }
  if (act==='del-repay'){ const [l,i] = id.split('|'), x = db.loans.find(o=>o.id===l)?.payments[i]; if (x && sure(`Remove this repayment of ${db.currency}${x.amount.toLocaleString('en-IN')}?`)){ db.loans.find(o=>o.id===l).payments.splice(i,1); commit(); } }
  if (act==='repay'){ const l=find(db.loans);
    ask(l.dir==='lent'?`${esc(l.person)} pays me back`:`I pay back ${esc(l.person)}`,[amountField(owing(l)),{name:'date',label:'Date',type:'date',value:today()},{name:'account',label:l.dir==='lent'?'Paid to me into':'I paid from',value:l.account,options:[...accountOpts(),['','Do not change any balance']]}],
      v=>{ if (+v.amount>owing(l)) return 'That is more than what is outstanding.'; l.payments.push({...v,amount:+v.amount}); }); }
  if (act==='add-cat') ask('New category',[{name:'name',label:'Name'}], v=>{ const n=v.name.trim(); if (!n || Object.hasOwn(db.cats[id],n) || n in {}) return 'Choose a different name.'; db.cats[id][n]=[]; });
  if (act==='add-sub'){ const [type,c]=id.split('|'); ask('New subcategory',[{name:'name',label:'Name'}], v=>{ const n=v.name.trim(); if (n && !db.cats[type][c].includes(n)) db.cats[type][c].push(n); }); }
  if (act==='del-cat'){ const [type,c]=id.split('|'); if (Object.keys(db.cats[type]).length>1 && sure(`Delete the category ${c}? Past entries keep their name.`)){ delete db.cats[type][c]; if (type==='expense') delete db.budgets[c]; commit(); } }
  if (act==='pin') ask(hasPin?'Change or remove PIN':'Set PIN',[
    ...(hasPin?[{name:'old',label:'Current PIN',type:'password'}]:[]),
    {name:'a',label:hasPin?'New PIN (empty removes it)':'New PIN or password (6 or more)',type:'password',optional:hasPin},
    {name:'b',label:'Repeat it',type:'password',optional:hasPin}
  ], async v=>{ if (v.a!==v.b) return 'The two entries do not match.'; const err=await window.store.setPin(v.old||'',v.a,Sync.fileData()); if (err) return err; hasPin=!!v.a; });
  if (act==='csv'){ const f=await window.store.csv(); if (f) importCSV(f.text,f.name); }
  if (act==='imports') showImports();
  if (act==='imp-ask') askRemove((db.imports||[]).find(r=>r.id===id));
  if (act==='imp-file'){ const f=await window.store.csv(); if (f && !isLocked){ const r=recordFromFile(f.text,f.name); if (r) askRemove(r); } }
  if (act==='imp-copy' || act==='imp-gone') await removeNow(act==='imp-copy');
  if (act==='excel' && await window.store.excel(sheets())) say('Excel file saved. It is not encrypted.');
  if (act==='pdf' && await window.store.pdf()) say('PDF saved. It is not encrypted.');
  if (act==='export' && await window.store.export(db)) say(hasPin?'Encrypted backup saved. You need your current PIN to restore it.':'Backup saved.');
  if (act==='import'){
    const restore = data => { if (data) delete data._sync; if (!valid(data)) return say('This file is not a valid Finance Manager backup.'); if (sure('Replace all current data with this backup?')){ db=upgrade(data); commit(); } };
    const r=await window.store.import(); if (!r) return;
    if (r.needPin) ask('This backup is encrypted',[{name:'pin',label:'PIN used for this backup',type:'password'}], async v=>{ const got=await window.store.importPin(v.pin); if (!got) return 'Wrong PIN.'; setTimeout(()=>restore(got.data)); },'Open');
    else restore(r.data);
  }
});
document.addEventListener('change', e => {
  const t=e.target; if (isLocked) return;
  if (t.id==='month' && t.value){ month=t.value; render(); }
  if (t.id==='year'){ month=t.value+month.slice(4); render(); }
  if (t.id==='currency'){ db.currency=t.value.trim()||'৳'; commit(); }
  if (t.id==='extra'){ db.extra=Math.max(0,+t.value||0); commit(); }
  if (t.dataset.budget || t.dataset.budgetTotal!==undefined){ const err = t.dataset.budget ? setShare(t.dataset.budget,+t.value) : setBudgetTotal(+t.value); if (err){ say(err); render(); } else commit(); }
});
document.addEventListener('input', e => {
  const t=e.target; if (isLocked) return;
  if (t.dataset.filter){ filter[t.dataset.filter]=t.value; filter.page=0; $('#list').innerHTML=txTable(); }
  if (t.dataset.c) calculate();
});
start();
