'use strict';
// Pure money and date maths. Rates are yearly percentages.
const round = n => Math.round(n * 100) / 100;
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
function addMonths(date, n) {             // 31 Jan + 1 month = 28 Feb
  const d = parse(date), t = new Date(d.getFullYear(), d.getMonth() + n, 1);
  t.setDate(Math.min(d.getDate(), new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
  return iso(t);
}
const monthEnd = m => iso(new Date(+m.slice(0, 4), +m.slice(5, 7), 0));
const addDays = (date, n) => { const d = parse(date); d.setDate(d.getDate() + n); return iso(d); };
const daysIn = (from, to) => Math.round((parse(to) - parse(from)) / 864e5) + 1;
const step = (start, freq, n) => freq === 'weekly' ? (d => (d.setDate(d.getDate() + 7 * n), iso(d)))(parse(start)) : addMonths(start, n * (freq === 'yearly' ? 12 : 1));
function dps(deposit, rate, months, tax = 0) {   // deposit at the start of each month, compounded monthly
  const r = rate / 1200, gross = r ? deposit * (Math.pow(1 + r, months) - 1) / r * (1 + r) : deposit * months;
  const paid = deposit * months, interest = gross - paid, cut = interest * tax / 100;
  return { paid: round(paid), interest: round(interest), tax: round(cut), maturity: round(gross - cut) };
}
function dpsPaid(each, rate, tax = 0) {   // the same, for instalments that were not all equal
  const r = rate / 1200, paid = each.reduce((s, x) => s + x, 0), gross = each.reduce((s, x) => (s + x) * (1 + r), 0), cut = (gross - paid) * tax / 100;
  return { paid: round(paid), interest: round(gross - paid), tax: round(cut), maturity: round(gross - cut) };
}
function fdr(principal, rate, months, per, tax = 0) {  // per: compounding periods a year, 0 = simple
  const t = months / 12, gross = per ? principal * Math.pow(1 + rate / 100 / per, per * t) : principal * (1 + rate / 100 * t);
  const interest = gross - principal, cut = interest * tax / 100;
  return { interest: round(interest), tax: round(cut), maturity: round(gross - cut) };
}
function emi(principal, rate, months) {
  const r = rate / 1200, pay = r ? principal * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1) : principal / months;
  const rows = []; let left = principal;
  for (let i = 1; i <= months; i++) {
    const interest = left * r, main = i === months ? left : pay - interest;
    left -= main; rows.push({ i, interest: round(interest), principal: round(main), left: round(Math.max(0, left)) });
  }
  return { emi: round(pay), total: round(pay * months), interest: round(pay * months - principal), rows };
}
function goalMonthly(target, saved, rate, months) {
  const r = rate / 1200, n = Math.max(1, months), g = Math.pow(1 + r, n), rest = target - saved * g;
  return rest <= 0 ? 0 : Math.ceil(r ? rest * r / (g - 1) : rest / n);
}
// debts: [{name, amount, rate, min}]. The total monthly budget stays fixed, so freed minimums roll on.
function payoff(debts, extra, method) {
  const list = debts.map(d => ({ ...d, left: d.amount })).sort((a, b) => method === 'snowball' ? a.amount - b.amount : b.rate - a.rate);
  const budget = list.reduce((s, d) => s + d.min, 0) + extra;
  let months = 0, interest = 0; const order = [];
  while (list.some(d => d.left > 0.005)) {
    if (++months > 600) return null;
    let money = budget;
    for (const d of list) if (d.left > 0) { const i = d.left * d.rate / 1200; d.left += i; interest += i; }
    for (const d of list) { const p = Math.min(d.left, d.min, money); d.left -= p; money -= p; }
    for (const d of list) { const p = Math.min(d.left, money); d.left -= p; money -= p; }
    for (const d of list) if (d.left <= 0.005 && !order.some(o => o.name === d.name && o.id === d.id)) order.push({ name: d.name, id: d.id, month: months });
  }
  return { months, interest: round(interest), order };
}
function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  const sep = (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
function csvDate(s, order) {
  const p = String(s).trim().split(/[\/\-. ]+/); if (p.length < 3) return null;
  const mon = x => /^[a-z]/i.test(x) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(x.slice(0, 3).toLowerCase()) / 3 + 1 : +x;
  let y, m, d;
  if (p[0].length === 4) [y, m, d] = [+p[0], mon(p[1]), +p[2]];
  else if (order === 'mdy') [m, d, y] = [mon(p[0]), +p[1], +p[2]];
  else [d, m, y] = [+p[0], mon(p[1]), +p[2]];
  if (y < 100) y += 2000; if (!(y >= 1950 && y < 2100)) return null;
  const t = new Date(y, m - 1, d);
  return Number.isInteger(m) && t.getMonth() === m - 1 && t.getDate() === d ? iso(t) : null;
}
const csvNumber = s => { const t = String(s || '').trim(), n = /^[^\d-]*-?[\d.]+e[+-]?\d+$/i.test(t) ? Number(t.replace(/^[^\d-]*/, '')) : parseFloat(t.replace(/[^0-9.\-]/g, ''));   // Excel writes a large number as 1.2E+05
  return !isFinite(n) ? 0 : /^\(.*\)$|\bdr\b/i.test(t) ? -Math.abs(n) : n; };
if (typeof module !== 'undefined') module.exports = { round, iso, addMonths, step, dps, fdr, emi, goalMonthly, payoff, parseCSV, csvDate, csvNumber };
