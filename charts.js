'use strict';
// Small SVG charts. Labels and tooltips must already be escaped.
const COLORS = ['#6366f1','#14b8a6','#f59e0b','#ec4899','#8b5cf6','#0ea5e9','#84cc16','#f97316','#64748b'];
const empty = '<p class="mute">No data yet.</p>';
function donut(items, centre, fmt) {
  const total = items.reduce((s, x) => s + x[1], 0); if (!total) return empty;
  if (items.length > 8) items = [...items.slice(0, 8), ['Everything else', items.slice(8).reduce((s, x) => s + x[1], 0)]];
  let at = 25;
  const arcs = items.map(([n, v], i) => { const p = v / total * 100, a = `<circle class="arc" r="15.915" cx="21" cy="21" fill="none" stroke="${COLORS[i]}" stroke-width="5.5" stroke-dasharray="${p} ${100 - p}" stroke-dashoffset="${at}"><title>${n}: ${fmt(v)}</title></circle>`; at -= p; return a; });
  return `<div class="donut"><svg viewBox="0 0 42 42">${arcs.join('')}<text x="21" y="20" class="dl">Total</text><text x="21" y="25" class="dv">${centre}</text></svg><ul>${items.map(([n, v], i) => `<li><i style="background:${COLORS[i]}"></i><span>${n}</span><b>${Math.round(v / total * 100)}%</b></li>`).join('')}</ul></div>`;
}
function bars(labels, series, fmt, names = labels) {   // series: [{name, color, values}], names: the full labels, for the tooltips
  const max = Math.max(1, ...series.flatMap(s => s.values)), W = 600, H = 200, slot = W / labels.length, w = Math.min(22, slot / (series.length + 1));
  let out = [0, .25, .5, .75, 1].map(f => `<line x1="0" x2="${W}" y1="${H - f * (H - 10)}" y2="${H - f * (H - 10)}" class="grid-line"/>`).join('');
  labels.forEach((l, i) => {
    series.forEach((s, j) => { const h = Math.max(0, s.values[i]) / max * (H - 10), x = i * slot + (slot - w * series.length - 3) / 2 + j * (w + 3);
      out += `<rect class="bar-r" x="${x}" y="${H - h}" width="${w}" height="${h}" rx="4" fill="${s.color}"><title>${names[i]} ${s.name}: ${fmt(s.values[i])}</title></rect>`; });
    out += `<text class="ax" x="${i * slot + slot / 2}" y="${H + 16}">${l}</text>`;
  });
  return `<div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}<span class="mute">Highest: ${fmt(max)}</span></div><svg class="wide" viewBox="0 0 ${W} ${H + 22}">${out}</svg>`;
}
function area(labels, values, fmt, id) {
  const max = Math.max(...values, 0), min = Math.min(...values, 0), span = max - min || 1, W = 600, H = 180;
  const pt = values.map((v, i) => [20 + i * (W - 40) / Math.max(1, values.length - 1), 10 + (max - v) / span * (H - 20)]);
  const line = 'M' + pt.map(p => p.join(' ')).join(' L'), zero = 10 + max / span * (H - 20);
  return `<div class="legend"><span class="mute">Latest: ${fmt(values[values.length - 1])}</span></div><svg class="wide" viewBox="0 0 ${W} ${H + 22}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6366f1" stop-opacity=".45"/><stop offset="1" stop-color="#6366f1" stop-opacity="0"/></linearGradient></defs>
  <line x1="0" x2="${W}" y1="${zero}" y2="${zero}" class="grid-line"/><path d="${line} L${pt[pt.length - 1][0]} ${zero} L${pt[0][0]} ${zero}Z" fill="url(#${id})"/><path d="${line}" fill="none" stroke="#6366f1" stroke-width="3" stroke-linejoin="round"/>
  ${pt.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#6366f1"><title>${labels[i]}: ${fmt(values[i])}</title></circle>${labels.length <= 12 || i % Math.ceil(labels.length / 12) === 0 ? `<text class="ax" x="${p[0]}" y="${H + 16}">${labels[i]}</text>` : ''}`).join('')}</svg>`;
}
function gauge(score) {
  const c = score >= 70 ? '#22c55e' : score >= 40 ? '#f59e0b' : '#ef4444';
  return `<svg class="gauge" viewBox="0 0 120 70"><path d="M10 62 A50 50 0 0 1 110 62" fill="none" class="track" stroke-width="12" stroke-linecap="round"/><path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="${c}" stroke-width="12" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(.1, score)} 100"/><text x="60" y="60" class="gv">${score}</text></svg>`;
}
function heatmap(from, to, byDay, fmt, on = '') {   // byDay: {date: amount}, on: a day to mark
  const first = parse(from).getDay(), days = daysIn(from, to), many = from.slice(0, 7) !== to.slice(0, 7);
  const max = Math.max(1, ...Object.values(byDay));
  let cells = ['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => `<b>${d}</b>`).join('') + '<span></span>'.repeat(first);
  for (let i = 0; i < days; i++) { const date = addDays(from, i), d = +date.slice(8), v = byDay[date] || 0; cells += `<span class="day${date === on ? ' on' : ''}" title="${onDay(date)}: ${fmt(v)}" style="background:rgba(236,72,153,${v ? .2 + .7 * v / max : .06})">${many && (d === 1 || !i) ? d + ' ' + label(date.slice(0, 7)).slice(0, 3) : d}</span>`; }
  return `<div class="heat">${cells}</div>`;
}
// Rounded stacked columns
function capsules(labels, series, fmt, names = labels) {
  const totals = labels.map((_, i) => series.reduce((s, x) => s + x.values[i], 0)), max = Math.max(1, ...totals), W = 600, H = 170, slot = W / labels.length, w = Math.min(26, slot * .8);
  let out = '';
  labels.forEach((l, i) => {
    let y = H; const tip = `${names[i]}\nTotal: ${fmt(totals[i])}` + series.filter(s => s.values[i]).map(s => `\n${s.name}: ${fmt(s.values[i])}`).join('');
    let g = `<rect x="${i * slot + slot / 2 - w / 2}" y="0" width="${w}" height="${H}" rx="9" style="fill:var(--soft)"/>`;
    for (const s of series) { const h = s.values[i] / max * H; if (!h) continue; y -= h; g += `<rect class="seg-bar" x="${i * slot + slot / 2 - w / 2}" y="${y}" width="${w}" height="${Math.max(2, h - 2)}" rx="${Math.min(8, h / 2)}" fill="${s.color}"/>`; }
    out += `<g class="month"><title>${tip}</title>${g}</g><text class="ax" x="${i * slot + slot / 2}" y="${H + 18}">${l}</text>`;
  });
  return `<svg class="wide" viewBox="0 0 ${W} ${H + 24}">${out}</svg><div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i> ${s.name}</span>`).join('')}</div>`;
}
