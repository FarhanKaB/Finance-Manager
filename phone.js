'use strict';
// Phone layout: bottom bar, menu sheet and the phone's Back button.
{
  const bar = document.createElement('div'); bar.id = 'bar';
  const link = (t, name) => `<button data-tab="${t}">${icon(t, 'mono')}<span>${name}</span></button>`;
  bar.innerHTML = link('Dashboard', 'Home') + link('Transactions', 'Entries') + '<button data-act="new-tx" class="plus" aria-label="Add entry">+</button>' + link('Budgets', 'Budgets')
    + '<button id="more" aria-label="All pages"><svg class="i mono" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v2.4H3zM3 10.8h18v2.4H3zM3 16.6h18V19H3z"/></svg><span>Menu</span></button>';
  document.body.append(bar);
  const menu = open => document.body.classList.toggle('menu-open', open);
  document.querySelector('#more').onclick = () => menu(!document.body.classList.contains('menu-open'));
  document.addEventListener('click', e => { if (e.target.closest('[data-tab],[data-act]')) menu(false); });

  let last = null, look = '';
  const tidy = () => {
    for (const b of bar.querySelectorAll('[data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
    bar.querySelector('#more').classList.toggle('on', !['Dashboard', 'Transactions', 'Budgets'].includes(tab));
    for (const t of document.querySelectorAll('#view table')) {   // tables with buttons become cards on a narrow screen
      const heads = [...t.querySelectorAll('th')].map(h => h.textContent); if (t.closest('.scroll,#list') || heads.at(-1) !== '') continue;
      t.classList.add('stack'); for (const r of t.rows) [...r.cells].forEach((c, i) => { if (c.tagName === 'TD') c.dataset.label = heads[i]; });
    }
    if (matchMedia('(hover:none)').matches) for (const x of document.querySelectorAll('#view .row>.mute')) if (/^Hover /.test(x.textContent)) x.remove();   // no mouse on a phone
    if (look !== themeName()) { look = themeName(); document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); }
    if (last !== null && last !== tab) { document.querySelector('main').scrollTop = 0; history.pushState({ tab }, ''); }
    last = tab;
  };
  const draw = render;
  render = () => { draw(); if (!isLocked) tidy(); };
  history.replaceState({ tab: 'Dashboard' }, '');
  addEventListener('popstate', e => { menu(false); tab = last = e.state?.tab || 'Dashboard'; if (!isLocked) { render(); document.querySelector('main').scrollTop = 0; } });
  if (!isLocked && document.querySelector('#view').childElementCount) tidy();

  // coming back to the app: lock after 5 minutes away, and on a new day add what became due
  let left = 0, day = today();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { left = Date.now(); return; }
    if (hasPin && !isLocked && left && Date.now() - left > 5 * 60 * 1000) return void lockNow();
    if (!isLocked && day !== today() && !document.querySelector('dialog[open]')) { newDay(day); day = today(); if (Sync.on()) { render(); Sync.first(); } else if (postRecurring()) commit(); else render(); }
  });
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // a new version is used straight away, but never while a form is open
    const sw = navigator.serviceWorker; let had = !!sw.controller, fresh = false, checked = Date.now();
    const swap = () => { if (fresh && !document.querySelector('dialog[open]')) { fresh = false; location.reload(); } };
    sw.addEventListener('controllerchange', () => { if (had) { fresh = true; swap(); } had = true; });
    document.querySelector('dialog').addEventListener('close', () => setTimeout(swap, 1500));   // after the entry is saved
    sw.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - checked > 6e5) { checked = Date.now(); r.update().catch(() => {}); } })).catch(() => {});
  }
}
