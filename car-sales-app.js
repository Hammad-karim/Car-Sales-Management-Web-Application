/* ══════════════════════════════════════════════════
   STATE
══════════════════════════════════════════════════ */
let cars    = [];
let actLog  = [];
let nextId  = 1;

/* Car emoji lookup by company keyword */
const EMOJIS = {
  toyota:'🚗', honda:'🚙', ford:'🛻', bmw:'🏎️', mercedes:'🚐',
  audi:'🚘', tesla:'⚡', volkswagen:'🚌', chevrolet:'🚕', hyundai:'🚖',
  kia:'🚗', nissan:'🚙', porsche:'🏎️', lexus:'🚗', mazda:'🚙',
  subaru:'🚙', jeep:'🛻', ram:'🛻', gmc:'🛻', dodge:'🚗'
};
function emojiFor(co) {
  const k = (co || '').toLowerCase();
  for (const [b, e] of Object.entries(EMOJIS)) if (k.includes(b)) return e;
  return '🚗';
}

/* ══════════════════════════════════════════════════
   NAVIGATION
══════════════════════════════════════════════════ */
const PAGE_TITLES = {
  dashboard: 'Sales <em>Dashboard</em>',
  cars:      'Car <em>Management</em>',
  sold:      'Sold <em>Cars</em>',
  settings:  'App <em>Settings</em>'
};

function goTo(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + name).classList.add('active');
  document.getElementById('nav-'  + name).classList.add('active');
  document.getElementById('topbar-title').innerHTML = PAGE_TITLES[name] || '';
  refreshAll();
  closeSidebar();
}

function toggleSidebar()  { document.getElementById('sidebar').classList.toggle('open'); document.getElementById('sb-overlay').classList.toggle('open'); }
function closeSidebar()   { document.getElementById('sidebar').classList.remove('open'); document.getElementById('sb-overlay').classList.remove('open'); }

/* ══════════════════════════════════════════════════
   RENDER — ALL
══════════════════════════════════════════════════ */
function refreshAll() {
  renderKPIs();
  renderDashRecent();
  renderActivity();
  renderCars();
  renderSold();
  renderSoldKPIs();
  updateNavBadges();
}

function updateNavBadges() {
  document.getElementById('nb-cars').textContent = cars.length;
  document.getElementById('nb-sold').textContent = cars.filter(c => c.status === 'Sold').length;
}

function priceFmt(n) {
  const sym = (document.getElementById('cfg-cur') || {value:'$'}).value || '$';
  return sym + Number(n).toLocaleString('en-US');
}

/* KPIs */
function renderKPIs() {
  const sold = cars.filter(c => c.status === 'Sold');
  const rev  = sold.reduce((s, c) => s + c.price, 0);
  set('k-total', cars.length);
  set('k-avail', cars.filter(c => c.status === 'Available').length);
  set('k-sold',  sold.length);
  set('k-rev',   priceFmt(rev));
}

/* Dashboard Recent table */
function renderDashRecent() {
  const tbody = q('dash-recent');
  const list  = [...cars].reverse().slice(0, 7);
  if (!list.length) {
    tbody.innerHTML = emptyRow(4, 'car-front', 'No cars yet', 'Go to Car Management to add vehicles');
    return;
  }
  tbody.innerHTML = list.map(c => `
    <tr>
      <td><div class="car-cell">
        <div class="car-emo">${emojiFor(c.company)}</div>
        <div><div class="car-name">${esc(c.name)}</div><div class="car-sub">${esc(c.company)}</div></div>
      </div></td>
      <td>${c.year}</td>
      <td class="price-txt">${priceFmt(c.price)}</td>
      <td>${badge(c.status)}</td>
    </tr>`).join('');
}

/* Activity feed */
function renderActivity() {
  const el = q('activity-feed');
  if (!actLog.length) {
    el.innerHTML = `<div class="empty-st" style="padding:32px 10px;">
      <div class="e-ico"><i class="bi bi-clock-history"></i></div>
      <h5>No Activity Yet</h5></div>`;
    return;
  }
  el.innerHTML = actLog.slice(0, 8).map(a => `
    <div class="feed-item">
      <div class="feed-dot" style="background:${a.color}"></div>
      <div class="feed-text">${esc(a.text)}</div>
      <div class="feed-time">${a.time}</div>
    </div>`).join('');
}

/* Cars table */
function renderCars() {
  const tbody   = q('cars-tbody');
  const query   = (q('search-cars').value || '').toLowerCase();
  const fStatus = q('fil-status').value;
  const sort    = q('fil-sort').value;

  let list = cars.filter(c => {
    const qs = c.name.toLowerCase().includes(query)
             || c.company.toLowerCase().includes(query)
             || String(c.year).includes(query);
    const fs = !fStatus || c.status === fStatus;
    return qs && fs;
  });

  list = sortList(list, sort);

  if (!list.length) {
    tbody.innerHTML = emptyRow(5, cars.length ? 'search' : 'car-front',
      cars.length ? 'No results found' : 'No cars added yet',
      cars.length ? 'Try adjusting search or filters' : 'Click "Add New Car" to get started');
    return;
  }

  tbody.innerHTML = list.map(c => `
    <tr id="row-${c.id}">
      <td><div class="car-cell">
        <div class="car-emo">${emojiFor(c.company)}</div>
        <div><div class="car-name">${esc(c.name)}</div><div class="car-sub">${esc(c.company)}</div></div>
      </div></td>
      <td>${c.year}</td>
      <td class="price-txt">${priceFmt(c.price)}</td>
      <td>${badge(c.status)}</td>
      <td>
        <div class="act-group">
          ${c.status === 'Available'
            ? `<button class="act-btn sell"    title="Mark Sold"      onclick="markSold(${c.id})"><i class="bi bi-bag-check"></i></button>`
            : `<button class="act-btn restore" title="Mark Available" onclick="markAvail(${c.id})"><i class="bi bi-arrow-counterclockwise"></i></button>`}
          <button class="act-btn edit" title="Edit"   onclick="openEdit(${c.id})"><i class="bi bi-pencil"></i></button>
          <button class="act-btn del"  title="Delete" onclick="doDelete(${c.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`).join('');
}

/* Sold table */
function renderSold() {
  const tbody = q('sold-tbody');
  const query = (q('search-sold').value || '').toLowerCase();
  const list  = cars.filter(c => c.status === 'Sold' && (
    c.name.toLowerCase().includes(query)
    || c.company.toLowerCase().includes(query)
    || String(c.year).includes(query)
  ));

  if (!list.length) {
    const noSold = !cars.find(c => c.status === 'Sold');
    tbody.innerHTML = emptyRow(5, noSold ? 'bag-x' : 'search',
      noSold ? 'No sold cars yet' : 'No results',
      noSold ? 'Cars you mark as Sold will appear here' : 'Try a different search');
    return;
  }

  tbody.innerHTML = list.map(c => `
    <tr>
      <td><div class="car-cell">
        <div class="car-emo">${emojiFor(c.company)}</div>
        <div><div class="car-name">${esc(c.name)}</div><div class="car-sub">${esc(c.company)}</div></div>
      </div></td>
      <td>${c.year}</td>
      <td class="price-txt">${priceFmt(c.price)}</td>
      <td>${badge(c.status)}</td>
      <td>
        <div class="act-group">
          <button class="act-btn restore" title="Restore to Available" onclick="markAvail(${c.id})"><i class="bi bi-arrow-counterclockwise"></i></button>
          <button class="act-btn del"     title="Delete"              onclick="doDelete(${c.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`).join('');
}

/* Sold KPIs */
function renderSoldKPIs() {
  const sold = cars.filter(c => c.status === 'Sold');
  const rev  = sold.reduce((s, c) => s + c.price, 0);
  const avg  = sold.length ? Math.round(rev / sold.length) : 0;
  set('sk-count', sold.length);
  set('sk-rev',   priceFmt(rev));
  set('sk-avg',   priceFmt(avg));
}

/* ══════════════════════════════════════════════════
   MODAL — ADD / EDIT
══════════════════════════════════════════════════ */
function openAdd() {
  q('modal-title').textContent = 'ADD NEW CAR';
  q('edit-id').value = '';
  ['f-name','f-company','f-price'].forEach(id => { q(id).value = ''; q(id).classList.remove('invalid'); });
  q('f-year').value   = new Date().getFullYear();
  q('f-status').value = 'Available';
  q('modal-car').classList.add('open');
  setTimeout(() => q('f-name').focus(), 80);
}

function openEdit(id) {
  const c = cars.find(c => c.id === id);
  if (!c) return;
  q('modal-title').textContent = 'EDIT CAR';
  q('edit-id').value   = id;
  q('f-name').value    = c.name;
  q('f-company').value = c.company;
  q('f-price').value   = c.price;
  q('f-year').value    = c.year;
  q('f-status').value  = c.status;
  ['f-name','f-company','f-price','f-year'].forEach(id => q(id).classList.remove('invalid'));
  q('modal-car').classList.add('open');
}

function closeModal() { q('modal-car').classList.remove('open'); }

function saveCar() {
  const name    = q('f-name').value.trim();
  const company = q('f-company').value.trim();
  const price   = parseFloat(q('f-price').value);
  const year    = parseInt(q('f-year').value);
  const status  = q('f-status').value;

  /* Validation */
  let valid = true;
  const checks = [
    ['f-name',    !!name,                       'Car name is required'],
    ['f-company', !!company,                     'Company is required'],
    ['f-price',   !isNaN(price) && price >= 0,  'Enter a valid price'],
    ['f-year',    !isNaN(year) && year >= 1900 && year <= 2099, 'Enter a valid model year'],
  ];
  checks.forEach(([fid, ok, msg]) => {
    const el = q(fid);
    if (!ok) { el.classList.add('invalid'); toast(msg, 'e'); valid = false; }
    else el.classList.remove('invalid');
  });
  if (!valid) return;

  const eid = q('edit-id').value;
  if (eid) {
    const i = cars.findIndex(c => c.id === parseInt(eid));
    if (i !== -1) {
      const old = cars[i];
      cars[i] = { ...cars[i], name, company, price, year, status };
      logAct(`Updated "${name}"${old.status !== status ? ` — status → ${status}` : ''}`, '#4a90e2');
      toast(`"${name}" updated successfully`, 's');
    }
  } else {
    cars.push({ id: nextId++, name, company, price, year, status });
    logAct(`Added "${name} ${year}" — ${company} — ${priceFmt(price)}`, '#23d05a');
    toast(`"${name}" added to inventory`, 's');
  }
  closeModal();
  refreshAll();
}

/* ══════════════════════════════════════════════════
   CAR ACTIONS
══════════════════════════════════════════════════ */
function markSold(id) {
  const c = cars.find(c => c.id === id);
  if (!c) return;
  c.status = 'Sold';
  logAct(`"${c.name}" marked as Sold — ${priceFmt(c.price)}`, '#f04545');
  toast(`"${c.name}" moved to Sold Cars`, 's');
  refreshAll();
}

function markAvail(id) {
  const c = cars.find(c => c.id === id);
  if (!c) return;
  c.status = 'Available';
  logAct(`"${c.name}" restored to Available`, '#f5a623');
  toast(`"${c.name}" restored to inventory`, 's');
  refreshAll();
}

function doDelete(id) {
  const c = cars.find(c => c.id === id);
  if (!c) return;
  const confirm = q('cfg-confirm')?.checked !== false;
  if (confirm) {
    showConfirm('🗑️', 'DELETE CAR',
      `Remove "${c.name} (${c.year})"? This cannot be undone.`,
      () => {
        cars = cars.filter(c => c.id !== id);
        logAct(`Deleted "${c.name}"`, '#f04545');
        toast(`"${c.name}" deleted`);
        closeConfirm();
        refreshAll();
      });
  } else {
    cars = cars.filter(c => c.id !== id);
    logAct(`Deleted "${c.name}"`, '#f04545');
    toast(`"${c.name}" deleted`);
    refreshAll();
  }
}

/* ══════════════════════════════════════════════════
   SETTINGS
══════════════════════════════════════════════════ */
function saveSettings() {
  toast('Settings saved', 's');
  logAct('Settings updated', '#4a90e2');
  refreshAll();
}

function loadDemo() {
  const demo = [
    { name:'Camry XSE',     company:'Toyota',     price:28500, year:2024, status:'Available' },
    { name:'Civic Sport',   company:'Honda',      price:24300, year:2023, status:'Available' },
    { name:'Mustang GT500', company:'Ford',       price:78900, year:2024, status:'Sold'      },
    { name:'3 Series M',    company:'BMW',        price:57400, year:2023, status:'Available' },
    { name:'Model 3 LR',    company:'Tesla',      price:44990, year:2024, status:'Sold'      },
    { name:'C-Class AMG',   company:'Mercedes',   price:62000, year:2022, status:'Available' },
    { name:'A4 Quattro',    company:'Audi',       price:48500, year:2023, status:'Sold'      },
    { name:'Elantra N',     company:'Hyundai',    price:32500, year:2024, status:'Available' },
    { name:'Silverado Z71', company:'Chevrolet',  price:58000, year:2023, status:'Available' },
    { name:'Golf GTI',      company:'Volkswagen', price:32800, year:2024, status:'Sold'      },
  ];
  demo.forEach(d => cars.push({ id: nextId++, ...d }));
  logAct('Demo inventory loaded — 10 cars added', '#23d05a');
  toast('Demo data loaded — 10 cars added', 's');
  refreshAll();
}

function confirmClear() {
  showConfirm('⚠️', 'CLEAR ALL RECORDS',
    'This will permanently delete all cars and activity logs. Are you absolutely sure?',
    () => {
      cars = []; actLog = []; nextId = 1;
      toast('All records cleared', 'e');
      closeConfirm();
      refreshAll();
    });
}

/* ══════════════════════════════════════════════════
   CONFIRM DIALOG
══════════════════════════════════════════════════ */
function showConfirm(ico, title, msg, cb) {
  q('c-ico').textContent   = ico;
  q('c-title').textContent = title;
  q('c-msg').textContent   = msg;
  q('c-ok-btn').onclick    = cb;
  q('modal-confirm').classList.add('open');
}
function closeConfirm() { q('modal-confirm').classList.remove('open'); }

/* ══════════════════════════════════════════════════
   ACTIVITY LOG
══════════════════════════════════════════════════ */
function logAct(text, color = '#f5a623') {
  if (!(q('cfg-log')?.checked ?? true)) return;
  actLog.unshift({ text, color, time: nowTime() });
  if (actLog.length > 50) actLog.pop();
}

/* ══════════════════════════════════════════════════
   TOAST
══════════════════════════════════════════════════ */
function toast(msg, type = '') {
  const wrap = q('toasts');
  const icons = { s: 'bi-check-circle-fill', e: 'bi-x-circle-fill', '': 'bi-info-circle-fill' };
  const colors = { s: '#23d05a', e: '#f04545', '': '#f5a623' };
  const d = document.createElement('div');
  d.className = `toast-item${type ? ' t-' + type : ''}`;
  d.innerHTML = `<i class="bi ${icons[type] || icons['']}" style="color:${colors[type] || colors['']}; font-size:16px; flex-shrink:0;"></i>${esc(msg)}`;
  wrap.appendChild(d);
  setTimeout(() => {
    d.style.transition = 'opacity .3s, transform .3s';
    d.style.opacity    = '0';
    d.style.transform  = 'translateX(16px)';
    setTimeout(() => d.remove(), 320);
  }, 3200);
}

/* ══════════════════════════════════════════════════
   HELPERS
══════════════════════════════════════════════════ */
function q(id)  { return document.getElementById(id); }
function set(id, val) { const el = q(id); if (el) el.textContent = val; }

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

function badge(s) {
  return s === 'Available'
    ? `<span class="bdg bdg-av">Available</span>`
    : `<span class="bdg bdg-sold">Sold</span>`;
}

function emptyRow(cols, icon, title, sub) {
  return `<tr><td colspan="${cols}">
    <div class="empty-st">
      <div class="e-ico"><i class="bi bi-${icon}"></i></div>
      <h5>${title}</h5>
      <p>${sub}</p>
    </div>
  </td></tr>`;
}

function sortList(arr, method) {
  switch (method) {
    case 'price-hi': return [...arr].sort((a, b) => b.price - a.price);
    case 'price-lo': return [...arr].sort((a, b) => a.price - b.price);
    case 'alpha':    return [...arr].sort((a, b) => a.name.localeCompare(b.name));
    default:         return [...arr].reverse(); // newest
  }
}

function nowTime() {
  return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

/* ══════════════════════════════════════════════════
   CLOCK
══════════════════════════════════════════════════ */
function tickClock() {
  const t = new Date().toLocaleTimeString('en-US', { hour:'2-digit', minute:'2-digit', second:'2-digit' });
  set('topbar-clock', t);
  set('sb-clock', t.slice(0, 5));
}
setInterval(tickClock, 1000);
tickClock();

/* ══════════════════════════════════════════════════
   KEYBOARD SHORTCUTS
══════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeModal(); closeConfirm(); }
  if (e.key === 'Enter'
    && q('modal-car').classList.contains('open')
    && document.activeElement.tagName !== 'BUTTON'
    && document.activeElement.tagName !== 'SELECT')
    saveCar();
});

/* Close modals on backdrop click */
q('modal-car').addEventListener('click',     e => { if (e.target === e.currentTarget) closeModal(); });
q('modal-confirm').addEventListener('click', e => { if (e.target === e.currentTarget) closeConfirm(); });

/* ══════════════════════════════════════════════════
   BOOT
══════════════════════════════════════════════════ */
loadDemo();
