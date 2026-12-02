/* My Family Wallet — app.js
 * Family home expense & shopping tracker. Runs entirely in the browser.
 * All data stays on this device (IndexedDB). Nothing is sent to any server.
 */
'use strict';

const APP_VERSION = '1.0.0';

/* =====================================================================
   Reference data
   ===================================================================== */
const CURRENCIES = [
  { code: 'BDT', name: 'Bangladeshi taka', flag: '🇧🇩', symbol: '৳', dec: 2 },
  { code: 'BRL', name: 'Brazilian real', flag: '🇧🇷', symbol: 'R$', dec: 2 },
  { code: 'USD', name: 'US dollar', flag: '🇺🇸', symbol: '$', dec: 2 },
  { code: 'FJD', name: 'Fijian dollar', flag: '🇫🇯', symbol: 'FJ$', dec: 2 },
  { code: 'EUR', name: 'Euro', flag: '🇪🇺', symbol: '€', dec: 2 },
  { code: 'GBP', name: 'British pound', flag: '🇬🇧', symbol: '£', dec: 2 },
  { code: 'AUD', name: 'Australian dollar', flag: '🇦🇺', symbol: 'A$', dec: 2 },
  { code: 'NZD', name: 'New Zealand dollar', flag: '🇳🇿', symbol: 'NZ$', dec: 2 },
  { code: 'CAD', name: 'Canadian dollar', flag: '🇨🇦', symbol: 'C$', dec: 2 },
  { code: 'INR', name: 'Indian rupee', flag: '🇮🇳', symbol: '₹', dec: 2 },
  { code: 'SGD', name: 'Singapore dollar', flag: '🇸🇬', symbol: 'S$', dec: 2 },
  { code: 'AED', name: 'UAE dirham', flag: '🇦🇪', symbol: 'AED ', dec: 2 },
  { code: 'JPY', name: 'Japanese yen', flag: '🇯🇵', symbol: '¥', dec: 0 }
];
const CCY = Object.fromEntries(CURRENCIES.map(c => [c.code, c]));

const DEFAULT_CATEGORIES = [
  { id: 'groceries', icon: '🛒', name: 'Groceries', hint: 'Rice, flour, oil, spices, bread' },
  { id: 'produce', icon: '🥦', name: 'Fruits & vegetables', hint: 'Fresh produce' },
  { id: 'meat', icon: '🥩', name: 'Meat & seafood', hint: 'Chicken, beef, fish' },
  { id: 'dairy', icon: '🥛', name: 'Dairy & eggs', hint: 'Milk, cheese, yogurt, eggs' },
  { id: 'household', icon: '🧹', name: 'Household supplies', hint: 'Cleaning products, toiletries' },
  { id: 'housing', icon: '🏠', name: 'Housing', hint: 'Rent, repairs, maintenance' },
  { id: 'utilities', icon: '💡', name: 'Utilities', hint: 'Electricity, water, gas, internet' },
  { id: 'transport', icon: '🚗', name: 'Transportation', hint: 'Fuel, taxis, vehicle maintenance' },
  { id: 'education', icon: '🎓', name: 'Education', hint: 'School fees, books, uniforms' },
  { id: 'healthcare', icon: '🏥', name: 'Healthcare', hint: 'Medicine, doctor visits, hospital bills' },
  { id: 'clothing', icon: '👕', name: 'Clothing', hint: 'Clothes, shoes, accessories' },
  { id: 'dining', icon: '🍽️', name: 'Dining out', hint: 'Restaurants, cafés, takeaways' },
  { id: 'entertainment', icon: '🎬', name: 'Entertainment', hint: 'Movies, subscriptions, recreation' },
  { id: 'travel', icon: '✈️', name: 'Travel', hint: 'Flights, accommodation, holidays' },
  { id: 'family', icon: '👨‍👩‍👧‍👦', name: 'Family expenses', hint: 'Children and family activities' },
  { id: 'other', icon: '🎁', name: 'Other expenses', hint: 'Gifts and miscellaneous purchases' }
];
const UNITS = [
  { id: 'pcs', label: 'pieces' }, { id: 'kg', label: 'kg' }, { id: 'g', label: 'grams' },
  { id: 'l', label: 'liters' }, { id: 'ml', label: 'ml' }, { id: 'dozen', label: 'dozen' },
  { id: 'pack', label: 'packs' }, { id: 'bill', label: 'bill / service' }
];
const UNIT_BASE = { kg: ['kg', 1], g: ['kg', 0.001], l: ['l', 1], ml: ['l', 0.001], pcs: ['pc', 1], dozen: ['pc', 12], pack: ['pack', 1] };
const PAYMENTS = ['Cash', 'Card', 'Bank transfer', 'Mobile payment'];
const INCOME_SOURCES = ['Salary', 'Business income', 'Investments', 'Rental income', 'Bonus', 'Other income'];
const ROLES = ['Family administrator', 'Spouse', 'Family member', 'Child'];
const LIST_TYPES = { weekly: 'Weekly', monthly: 'Monthly', once: 'One-time' };

/* =====================================================================
   Storage — IndexedDB with localStorage fallback
   ===================================================================== */
const DB = {
  db: null,
  async open() {
    if (!('indexedDB' in window)) return null;
    return new Promise(resolve => {
      const req = indexedDB.open('my-family-wallet', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('images')) db.createObjectStore('images');
      };
      req.onsuccess = () => { this.db = req.result; resolve(this.db); };
      req.onerror = () => resolve(null);
    });
  },
  tx(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const t = this.db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = () => reject(t.error);
    });
  },
  async get(key) {
    if (this.db) return this.tx('kv', 'readonly', s => s.get(key));
    const v = localStorage.getItem('mfw:' + key); return v ? JSON.parse(v) : undefined;
  },
  async set(key, val) {
    if (this.db) return this.tx('kv', 'readwrite', s => s.put(val, key));
    localStorage.setItem('mfw:' + key, JSON.stringify(val));
  },
  async putImage(id, dataUrl) { if (this.db) return this.tx('images', 'readwrite', s => s.put(dataUrl, id)); },
  async getImage(id) { if (this.db) return this.tx('images', 'readonly', s => s.get(id)); },
  async delImage(id) { if (this.db) return this.tx('images', 'readwrite', s => s.delete(id)); },
  async allImages() {
    if (!this.db) return {};
    const keys = await this.tx('images', 'readonly', s => s.getAllKeys());
    const out = {};
    for (const k of keys || []) out[k] = await this.getImage(k);
    return out;
  },
  async clearAll() {
    if (this.db) { await this.tx('kv', 'readwrite', s => s.clear()); await this.tx('images', 'readwrite', s => s.clear()); }
    Object.keys(localStorage).filter(k => k.startsWith('mfw:')).forEach(k => localStorage.removeItem(k));
  }
};

function defaultState() {
  return {
    version: 1,
    settings: {
      currency: 'BDT', weekStart: 6, theme: 'auto', ocrLang: 'eng', convert: false, rates: {},
      pinHash: null, pinSalt: null, lastBackup: null
    },
    customCategories: [],
    expenses: [], incomes: [], budgets: {}, lists: [], stores: [], members: [], receipts: [], goals: [], bills: []
  };
}

let S = defaultState();
let saveTimer = null;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => DB.set('state', S).catch(err => toast('Could not save: ' + err.message, 'bad')), 120);
}
function commit() { save(); render(); }

/* =====================================================================
   Utilities
   ===================================================================== */
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isNaN(n) ? 0 : n; };
const round2 = n => Math.round(n * 100) / 100;
const sum = (arr, f = x => x) => arr.reduce((s, x) => s + (f(x) || 0), 0);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
const monthKey = s => s.slice(0, 7);
const curMonth = () => monthKey(today());
const addMonths = (mk, n) => { const [y, m] = mk.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const monthLabel = (mk, short) => parseISO(mk + '-01').toLocaleDateString('en-GB', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
const dateLabel = s => parseISO(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const lastDayOfMonth = mk => { const [y, m] = mk.split('-').map(Number); return iso(new Date(y, m, 0)); };

function fmtMoney(amount, code, opts = {}) {
  const c = CCY[code] || { symbol: code + ' ', dec: 2 };
  const n = Number(amount) || 0;
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  const dec = opts.decimals ?? (whole ? 0 : c.dec);
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
  return (n < 0 ? '−' : '') + c.symbol + (c.symbol.length > 1 && !c.symbol.endsWith(' ') && /[A-Z]$/.test(c.symbol) ? ' ' : '') + s;
}
function fmtCompact(n) {
  const a = Math.abs(n);
  if (a >= 1e7) return (n / 1e6).toFixed(0) + 'M';
  if (a >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (a >= 1e4) return (n / 1e3).toFixed(0) + 'K';
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}
const pct = (a, b) => b ? (a / b * 100) : 0;
const fmtPct = n => (Math.round(n * 10) / 10).toFixed(1) + '%';

function haversineKm(a, b) {
  const R = 6371, toR = x => x * Math.PI / 180;
  const dLat = toR(b.lat - a.lat), dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function toast(msg, kind) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast show ' + (kind || '');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.className = 'toast', 3200);
}

function openModal(html, onOpen) {
  const root = $('#modal');
  root.innerHTML = `<div class="modal-backdrop" data-act="closeModal"></div><div class="modal-card" role="dialog" aria-modal="true">${html}</div>`;
  root.hidden = false;
  document.body.classList.add('modal-open');
  if (onOpen) onOpen(root);
  const f = root.querySelector('input:not([type=hidden]),select,textarea'); if (f && window.innerWidth > 700) f.focus();
}
function closeModal() { const r = $('#modal'); r.hidden = true; r.innerHTML = ''; document.body.classList.remove('modal-open'); }

function confirmBox(message, okLabel = 'Delete', danger = true) {
  return new Promise(resolve => {
    openModal(`<h3>Please confirm</h3><p>${esc(message)}</p>
      <div class="row-end"><button class="btn ghost" id="cfNo">Cancel</button><button class="btn ${danger ? 'danger' : ''}" id="cfYes">${esc(okLabel)}</button></div>`);
    $('#cfNo').onclick = () => { closeModal(); resolve(false); };
    $('#cfYes').onclick = () => { closeModal(); resolve(true); };
  });
}

function getLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('GPS is not available on this device.'));
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: round6(p.coords.latitude), lng: round6(p.coords.longitude), acc: Math.round(p.coords.accuracy) }),
      e => reject(new Error(e.code === 1 ? 'Location permission was denied. Allow location for this site in your browser settings.' : 'Could not get your location. Try again outdoors or with GPS on.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
}
const round6 = n => Math.round(n * 1e6) / 1e6;
const mapsLink = (lat, lng, q) => lat != null && lat !== '' ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q || '')}`;
const dirLink = (lat, lng, q) => lat != null && lat !== '' ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q || '')}`;

function download(filename, content, type) {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function compressDataUrl(file, maxSide = 1200, q = 0.7) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', q));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });
}

/* =====================================================================
   Domain logic
   ===================================================================== */
const cats = () => [...DEFAULT_CATEGORIES, ...S.customCategories];
const cat = id => cats().find(c => c.id === id) || { id, icon: '🏷️', name: id || 'Uncategorised' };
const member = id => S.members.find(m => m.id === id);
const store = id => S.stores.find(s => s.id === id);
const storeLabel = e => (e.storeId && store(e.storeId)?.name) || e.storeName || '';
const home = () => S.settings.currency;

// Exchange: settings.rates[X] = how many units of HOME currency one unit of X is worth.
function rateOf(code) { return code === home() ? 1 : num(S.settings.rates[code]) || null; }
function convert(amount, from, to) {
  if (from === to) return amount;
  if (!S.settings.convert) return null;
  const a = rateOf(from), b = rateOf(to);
  if (!a || !b) return null;
  return amount * a / b;
}
// Sum a list into one currency. Items that can't be converted are counted separately — never silently mixed.
function totalIn(list, code, f = x => x.total, c = x => x.currency) {
  let total = 0, excluded = 0; const excludedCcy = new Set();
  for (const x of list) {
    const v = convert(f(x) || 0, c(x), code);
    if (v == null) { excluded++; excludedCcy.add(c(x)); } else total += v;
  }
  return { total: round2(total), excluded, excludedCcy: [...excludedCcy] };
}

function periodRange(type, offset = 0, anchor = today()) {
  if (type === 'day') { const d = addDays(anchor, offset); return { start: d, end: d, label: dateLabel(d) }; }
  if (type === 'week') {
    const d = parseISO(anchor); const diff = (d.getDay() - S.settings.weekStart + 7) % 7;
    const start = addDays(iso(d), -diff + offset * 7), end = addDays(start, 6);
    return { start, end, label: `${dateLabel(start)} – ${dateLabel(end)}` };
  }
  if (type === 'year') { const y = parseISO(anchor).getFullYear() + offset; return { start: `${y}-01-01`, end: `${y}-12-31`, label: String(y) }; }
  const mk = addMonths(monthKey(anchor), offset);
  return { start: mk + '-01', end: lastDayOfMonth(mk), label: monthLabel(mk) };
}
const inRange = (d, r) => d >= r.start && d <= r.end;
const expensesIn = r => S.expenses.filter(e => inRange(e.date, r));

function incomesForMonth(mk) {
  return S.incomes.filter(i => i.recurring
    ? i.month <= mk && (!i.endMonth || i.endMonth >= mk)
    : i.month === mk);
}
function incomeInRange(r, code) {
  // Income is recorded per month; for a range we count each month that the range touches fully.
  const months = [];
  let mk = monthKey(r.start);
  while (mk <= monthKey(r.end)) { months.push(mk); mk = addMonths(mk, 1); }
  const rows = months.flatMap(m => incomesForMonth(m));
  return totalIn(rows, code, x => x.amount);
}
function budgetFor(code) {
  if (!S.budgets[code]) S.budgets[code] = { monthly: 0, savingsTarget: 0, categories: {} };
  return S.budgets[code];
}
function monthSummary(mk, code) {
  const r = { start: mk + '-01', end: lastDayOfMonth(mk) };
  const exp = totalIn(expensesIn(r), code);
  const inc = incomeInRange(r, code);
  const b = S.budgets[code] || { monthly: 0, savingsTarget: 0, categories: {} };
  const savings = inc.total - exp.total;
  return {
    mk, income: inc.total, expense: exp.total, savings, rate: pct(savings, inc.total),
    budget: num(b.monthly), remaining: num(b.monthly) - exp.total, target: num(b.savingsTarget),
    excluded: exp.excluded + inc.excluded, excludedCcy: [...new Set([...exp.excludedCcy, ...inc.excludedCcy])]
  };
}
function byKey(list, keyFn, code) {
  const map = new Map();
  for (const e of list) {
    const v = convert(e.total, e.currency, code); if (v == null) continue;
    const k = keyFn(e) || '—';
    map.set(k, (map.get(k) || 0) + v);
  }
  return [...map.entries()].map(([k, v]) => ({ key: k, value: round2(v) })).sort((a, b) => b.value - a.value);
}
const normProduct = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
function priceRecords(currency) {
  return S.expenses.filter(e => !e.adjustment && e.unit !== 'bill' && UNIT_BASE[e.unit] && num(e.qty) > 0 && num(e.total) > 0 && (!currency || e.currency === currency))
    .map(e => { const [base, f] = UNIT_BASE[e.unit]; return { ...e, key: normProduct(e.product), base, perBase: e.total / (num(e.qty) * f), storeKey: storeLabel(e) || 'Unknown store' }; });
}
function lastPriceHint(product, currency) {
  const recs = priceRecords(currency).filter(r => r.key === normProduct(product)).sort((a, b) => b.date.localeCompare(a.date));
  return recs[0] || null;
}

/* =====================================================================
   Charts (SVG)
   ===================================================================== */
function chartHBars(rows, code, opts = {}) {
  if (!rows.length) return `<p class="muted small">No data for this period yet.</p>`;
  const max = Math.max(...rows.map(r => r.value)) || 1;
  const total = sum(rows, r => r.value);
  return `<div class="hbars">${rows.map(r => `
    <div class="hbar" data-tip="${esc(r.label)}: ${esc(fmtMoney(r.value, code))} (${fmtPct(pct(r.value, total))})">
      <div class="hbar-label">${r.icon ? `<span aria-hidden="true">${r.icon}</span> ` : ''}${esc(r.label)}</div>
      <div class="hbar-track"><div class="hbar-fill ${opts.tone || ''}" style="width:${Math.max(1.5, r.value / max * 100)}%"></div></div>
      <div class="hbar-value">${esc(fmtMoney(r.value, code))}<span class="muted"> · ${fmtPct(pct(r.value, total))}</span></div>
    </div>`).join('')}</div>`;
}

// Grouped columns over months. series: [{name, cls, values[]}]
function chartColumns(labels, series, code) {
  const W = 640, H = 230, padL = 46, padB = 26, padT = 12, padR = 8;
  const all = series.flatMap(s => s.values);
  const maxV = Math.max(1, ...all), minV = Math.min(0, ...all);
  const nice = niceMax(maxV);
  const niceMin = minV < 0 ? -niceMax(-minV) : 0;
  const y = v => padT + (H - padT - padB) * (1 - (v - niceMin) / (nice - niceMin));
  const groupW = (W - padL - padR) / labels.length;
  const bw = Math.min(22, (groupW - 10) / series.length - 2);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => niceMin + (nice - niceMin) * t);
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(series.map(s => s.name).join(', '))} by month">`;
  for (const t of ticks) svg += `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${padL - 6}" y="${y(t) + 4}" class="axis" text-anchor="end">${fmtCompact(t)}</text>`;
  labels.forEach((lab, i) => {
    const gx = padL + i * groupW + (groupW - (bw + 2) * series.length) / 2;
    series.forEach((s, j) => {
      const v = s.values[i] || 0; const x = gx + j * (bw + 2);
      const y0 = y(0), y1 = y(v); const top = Math.min(y0, y1), h = Math.max(1, Math.abs(y1 - y0));
      svg += `<rect x="${x}" y="${top}" width="${bw}" height="${h}" rx="3" class="col ${s.cls}" data-tip="${esc(lab)} · ${esc(s.name)}: ${esc(fmtMoney(v, code))}"/>`;
      svg += `<rect x="${x - 1}" y="${padT}" width="${bw + 2}" height="${H - padT - padB}" fill="transparent" data-tip="${esc(lab)} · ${esc(s.name)}: ${esc(fmtMoney(v, code))}"/>`;
    });
    if (labels.length <= 14 || i % 5 === 0 || i === labels.length - 1) svg += `<text x="${padL + i * groupW + groupW / 2}" y="${H - 8}" class="axis" text-anchor="middle">${esc(lab)}</text>`;
  });
  svg += `<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" class="baseline"/></svg>`;
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><i class="sw ${s.cls}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
  return legend + svg;
}
function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
function chartLine(points, code) {
  if (points.length < 2) return '';
  const W = 640, H = 190, padL = 50, padB = 26, padT = 12, padR = 12;
  const xs = points.map(p => parseISO(p.date).getTime());
  const minX = Math.min(...xs), maxX = Math.max(...xs) || minX + 1;
  const vals = points.map(p => p.value);
  const lo = Math.min(...vals) * 0.95, hi = Math.max(...vals) * 1.05 || 1;
  const x = t => padL + (W - padL - padR) * ((t - minX) / Math.max(1, maxX - minX));
  const y = v => padT + (H - padT - padB) * (1 - (v - lo) / Math.max(0.0001, hi - lo));
  let svg = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Price history">`;
  [lo, (lo + hi) / 2, hi].forEach(t => svg += `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${padL - 6}" y="${y(t) + 4}" class="axis" text-anchor="end">${fmtCompact(t)}</text>`);
  svg += `<polyline class="line" points="${points.map((p, i) => `${x(xs[i])},${y(p.value)}`).join(' ')}"/>`;
  points.forEach((p, i) => svg += `<circle cx="${x(xs[i])}" cy="${y(p.value)}" r="4.5" class="dot" data-tip="${esc(dateLabel(p.date))} · ${esc(p.store)}: ${esc(fmtMoney(p.value, code))}"/>`);
  svg += `<text x="${padL}" y="${H - 6}" class="axis">${esc(dateLabel(points[0].date))}</text><text x="${W - padR}" y="${H - 6}" class="axis" text-anchor="end">${esc(dateLabel(points[points.length - 1].date))}</text></svg>`;
  return svg;
}
function progressBar(value, max, label) {
  const p = max > 0 ? value / max * 100 : 0;
  const tone = p >= 100 ? 'bad' : p >= 80 ? 'warn' : 'good';
  return `<div class="progress" role="progressbar" aria-valuenow="${Math.round(p)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(label || '')}"><div class="progress-fill ${tone}" style="width:${Math.min(100, p)}%"></div></div>`;
}

/* =====================================================================
   UI state (not persisted)
   ===================================================================== */
const UI = {
  period: 'month', offset: 0,
  repPeriod: 'month', repOffset: 0,
  reportCcy: null,
  expFilter: { q: '', cat: '', member: '', offset: 0, period: 'month' },
  budgetMonth: null,
  activeList: null,
  compare: { product: '', qty: 1, ccy: null },
  scan: { stage: 'pick' },
  here: null
};
const rc = () => UI.reportCcy || home();

/* =====================================================================
   Shared fragments
   ===================================================================== */
function ccyOptions(sel) { return CURRENCIES.map(c => `<option value="${c.code}" ${c.code === sel ? 'selected' : ''}>${c.flag} ${c.code} — ${c.name}</option>`).join(''); }
function catOptions(sel) { return cats().map(c => `<option value="${esc(c.id)}" ${c.id === sel ? 'selected' : ''}>${c.icon} ${esc(c.name)}</option>`).join(''); }
function unitOptions(sel) { return UNITS.map(u => `<option value="${u.id}" ${u.id === sel ? 'selected' : ''}>${u.label}</option>`).join(''); }
function memberOptions(sel, blank = 'Not specified') { return `<option value="">${blank}</option>` + S.members.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}</option>`).join(''); }
function storeOptions(sel) { return `<option value="">— Choose saved store —</option>` + S.stores.map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join(''); }
function payOptions(sel) { return PAYMENTS.map(p => `<option ${p === sel ? 'selected' : ''}>${p}</option>`).join(''); }
function ccySwitch(action = 'setReportCcy') {
  const used = [...new Set([home(), ...S.expenses.map(e => e.currency), ...S.incomes.map(i => i.currency)])];
  if (used.length < 2) return '';
  return `<label class="inline-select">Currency <select data-change="${action}">${used.map(c => `<option value="${c}" ${c === rc() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>`;
}
function excludedNote(n, list) {
  if (!n) return '';
  return `<p class="note">ℹ️ ${n} record${n > 1 ? 's' : ''} in ${esc(list.join(', '))} ${n > 1 ? 'are' : 'is'} not included because ${S.settings.convert ? 'no exchange rate is set' : 'currency conversion is off'}. <a href="#settings">Set exchange rates</a> or switch currency.</p>`;
}
function periodNav(type, offset, prefix) {
  const r = periodRange(type, offset);
  return `<div class="period">
    <div class="seg" role="tablist">${['day', 'week', 'month', 'year'].map(t => `<button role="tab" class="${t === type ? 'on' : ''}" data-act="${prefix}Type" data-v="${t}">${t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div class="period-step"><button class="icon-btn" data-act="${prefix}Step" data-v="-1" aria-label="Previous">‹</button><strong>${esc(r.label)}</strong><button class="icon-btn" data-act="${prefix}Step" data-v="1" aria-label="Next" ${offset >= 0 ? 'disabled' : ''}>›</button></div>
  </div>`;
}
function expenseRow(e) {
  const c = cat(e.category); const m = member(e.memberId);
  return `<li class="tx" data-act="editExpense" data-id="${e.id}">
    <span class="tx-icon" aria-hidden="true">${c.icon}</span>
    <span class="tx-main"><strong>${esc(e.product || c.name)}</strong>
      <span class="muted small">${esc(dateLabel(e.date))}${storeLabel(e) ? ' · ' + esc(storeLabel(e)) : ''}${m ? ' · ' + esc(m.name) : ''}${e.receiptId ? ' · 🧾' : ''}</span></span>
    <span class="tx-amt">${esc(fmtMoney(e.total, e.currency))}${e.qty && e.unit !== 'bill' && !(e.qty == 1 && e.unit === 'pcs') ? `<span class="muted small">${esc(e.qty)} ${esc(e.unit)}</span>` : ''}</span>
  </li>`;
}

/* =====================================================================
   Views
   ===================================================================== */
function viewDashboard() {
  const code = rc();
  const mk = curMonth();
  const ms = monthSummary(mk, code);
  const wk = periodRange('week', 0);
  const weekly = totalIn(expensesIn(wk), code);
  const r = periodRange(UI.period, UI.offset);
  const list = expensesIn(r);
  const pt = totalIn(list, code);
  const catRows = byKey(list, e => e.category, code).map(x => ({ label: cat(x.key).name, icon: cat(x.key).icon, value: x.value }));
  const months = Array.from({ length: 6 }, (_, i) => addMonths(mk, i - 5));
  const sums = months.map(m => monthSummary(m, code));
  const empty = !S.expenses.length && !S.incomes.length;
  const b = S.budgets[code];
  const alerts = [];
  if (ms.budget && ms.expense >= ms.budget) alerts.push(['bad', `Monthly budget exceeded by ${fmtMoney(ms.expense - ms.budget, code)}.`]);
  else if (ms.budget && ms.expense >= ms.budget * 0.8) alerts.push(['warn', `You have used ${fmtPct(pct(ms.expense, ms.budget))} of this month's budget.`]);
  if (b) for (const [cid, lim] of Object.entries(b.categories || {})) {
    if (!num(lim)) continue;
    const spent = totalIn(expensesIn({ start: mk + '-01', end: lastDayOfMonth(mk) }).filter(e => e.category === cid), code).total;
    if (spent > num(lim)) alerts.push(['bad', `${cat(cid).icon} ${cat(cid).name} is over budget (${fmtMoney(spent, code)} of ${fmtMoney(lim, code)}).`]);
  }
  const dueBills = S.bills.filter(bl => bl.lastMonth !== mk && Number(today().slice(8)) >= Math.max(1, num(bl.day) - 3));
  for (const bl of dueBills) alerts.push(['info', `🔔 ${esc(bl.name)} (${fmtMoney(bl.amount, bl.currency)}) is due on day ${bl.day}. <button class="link" data-act="payBill" data-id="${bl.id}">Record it</button>`]);
  const backupDays = S.settings.lastBackup ? Math.floor((Date.now() - S.settings.lastBackup) / 864e5) : null;
  if (S.expenses.length > 10 && (backupDays == null || backupDays > 30)) alerts.push(['info', `💾 ${backupDays == null ? 'You have not made a backup yet.' : `Last backup was ${backupDays} days ago.`} <a href="#settings">Back up now</a>`]);

  return `
  ${empty ? `<section class="card welcome"><h2>Welcome to My Family Wallet 👋</h2>
    <p>Start by adding your monthly income and budget, then record expenses or scan a receipt. Everything is saved on this device only.</p>
    <div class="row wrap"><a class="btn" href="#budget">Set income & budget</a><a class="btn ghost" href="#add">Add first expense</a><button class="btn ghost" data-act="loadSample">Try with sample data</button></div></section>` : ''}
  ${alerts.map(([k, m]) => `<div class="alert ${k}">${k === 'info' ? m : esc(m)}</div>`).join('')}
  <section class="hero card">
    <div class="row between"><span class="muted">${esc(monthLabel(mk))} · ${esc(code)}</span>${ccySwitch()}</div>
    <div class="hero-label">Monthly available savings</div>
    <div class="hero-value ${ms.savings < 0 ? 'neg' : ''}">${esc(fmtMoney(ms.savings, code))}</div>
    <div class="kpis">
      <div><span>Monthly income</span><b>${esc(fmtMoney(ms.income, code))}</b></div>
      <div><span>Monthly expenses</span><b>${esc(fmtMoney(ms.expense, code))}</b></div>
      <div><span>This week's spending</span><b>${esc(fmtMoney(weekly.total, code))}</b></div>
      <div><span>Savings rate</span><b>${ms.income ? fmtPct(ms.rate) : '—'}</b></div>
      <div><span>Monthly budget</span><b>${ms.budget ? esc(fmtMoney(ms.budget, code)) : '<a href="#budget">Set</a>'}</b></div>
      <div><span>Budget remaining</span><b class="${ms.remaining < 0 ? 'neg' : ''}">${ms.budget ? esc(fmtMoney(ms.remaining, code)) : '—'}</b></div>
    </div>
    ${ms.budget ? progressBar(ms.expense, ms.budget, 'Budget used') : ''}
    ${excludedNote(ms.excluded, ms.excludedCcy)}
  </section>
  <nav class="quick">
    <a href="#scan"><span>📷</span>Scan receipt</a><a href="#add"><span>➕</span>Add expense</a>
    <a href="#shopping"><span>📝</span>Shopping</a><a href="#stores"><span>📍</span>Stores</a>
  </nav>
  <section class="card">
    <h3>Spending breakdown</h3>
    ${periodNav(UI.period, UI.offset, 'dash')}
    <div class="big-num">${esc(fmtMoney(pt.total, code))} <span class="muted small">${list.length} record${list.length === 1 ? '' : 's'}</span></div>
    ${chartHBars(catRows, code)}
    ${excludedNote(pt.excluded, pt.excludedCcy)}
  </section>
  <section class="card">
    <h3>Last 6 months</h3>
    ${chartColumns(months.map(m => monthLabel(m, true)), [
      { name: 'Income', cls: 's1', values: sums.map(s => s.income) },
      { name: 'Expenses', cls: 's2', values: sums.map(s => s.expense) },
      { name: 'Savings', cls: 's3', values: sums.map(s => s.savings) }
    ], code)}
  </section>
  <section class="card">
    <div class="row between"><h3>Recent expenses</h3><a href="#expenses" class="link">See all</a></div>
    ${S.expenses.length ? `<ul class="tx-list">${[...S.expenses].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 6).map(expenseRow).join('')}</ul>` : '<p class="muted">No expenses yet.</p>'}
  </section>`;
}

function viewAdd(params) {
  const e = params.id ? S.expenses.find(x => x.id === params.id) : null;
  const d = e || { date: today(), currency: home(), unit: 'pcs', qty: 1, payment: 'Cash', category: params.cat || 'groceries', memberId: S.members[0]?.id || '' };
  const products = [...new Set(S.expenses.map(x => x.product).filter(Boolean))].slice(-300);
  return `
  <section class="card">
    <h2>${e ? 'Edit expense' : 'Add expense'}</h2>
    ${e?.receiptId ? `<p class="note">🧾 This line came from a scanned receipt. <button class="link" data-act="viewReceipt" data-id="${e.receiptId}">View receipt</button></p>` : ''}
    <form data-form="expense" class="form" autocomplete="off">
      <input type="hidden" name="id" value="${esc(e?.id || '')}">
      <div class="grid2">
        <label>Purchase date<input type="date" name="date" value="${esc(d.date)}" required max="${addDays(today(), 366)}"></label>
        <label>Category<select name="category">${catOptions(d.category)}</select></label>
      </div>
      <label>Product name / description<input name="product" list="productList" value="${esc(d.product || '')}" placeholder="e.g. Miniket rice" data-input="productHint" required></label>
      <datalist id="productList">${products.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <div id="productHint" class="hint-line"></div>
      <div class="grid3">
        <label>Quantity<input type="number" name="qty" step="any" min="0" inputmode="decimal" value="${esc(d.qty ?? 1)}" data-input="calcTotal"></label>
        <label>Unit<select name="unit">${unitOptions(d.unit)}</select></label>
        <label>Unit price<input type="number" name="unitPrice" step="any" min="0" inputmode="decimal" value="${esc(d.unitPrice ?? '')}" data-input="calcTotal"></label>
      </div>
      <div class="grid2">
        <label>Total price<input type="number" name="total" step="any" min="0" inputmode="decimal" value="${esc(d.total ?? '')}" required data-input="calcUnit"></label>
        <label>Currency<select name="currency">${ccyOptions(d.currency)}</select></label>
      </div>
      <fieldset><legend>Where</legend>
        <div class="grid2">
          <label>Saved store<select name="storeId" data-change="pickStore">${storeOptions(d.storeId)}</select></label>
          <label>Store name<input name="storeName" value="${esc(d.storeName || (d.storeId ? store(d.storeId)?.name : '') || '')}" placeholder="Supermarket or supplier"></label>
        </div>
        <label>Store address<input name="address" value="${esc(d.address || '')}" placeholder="Shopping location"></label>
        <div class="grid3 gps">
          <label>Latitude<input name="lat" inputmode="decimal" value="${esc(d.lat ?? '')}"></label>
          <label>Longitude<input name="lng" inputmode="decimal" value="${esc(d.lng ?? '')}"></label>
          <button type="button" class="btn ghost" data-act="gpsToForm">📍 Use my location</button>
        </div>
        <label class="check"><input type="checkbox" name="saveStore"> Save this as a store for price comparison</label>
      </fieldset>
      <div class="grid2">
        <label>Family member<select name="memberId">${memberOptions(d.memberId)}</select></label>
        <label>Payment method<select name="payment">${payOptions(d.payment)}</select></label>
      </div>
      <label>Receipt photo <input type="file" name="photo" accept="image/*"></label>
      ${e?.imageId ? `<p class="small"><button type="button" class="link" data-act="viewImage" data-id="${e.imageId}">View attached photo</button></p>` : ''}
      <label>Notes<textarea name="notes" rows="2">${esc(d.notes || '')}</textarea></label>
      <div class="row-end">
        ${e ? `<button type="button" class="btn danger ghost" data-act="deleteExpense" data-id="${e.id}">Delete</button>` : ''}
        ${e ? '' : `<button type="submit" class="btn ghost" name="again" value="1">Save & add another</button>`}
        <button type="submit" class="btn">${e ? 'Save changes' : 'Save expense'}</button>
      </div>
    </form>
  </section>`;
}

function viewExpenses() {
  const f = UI.expFilter;
  const r = periodRange(f.period, f.offset);
  let list = expensesIn(r);
  if (f.cat) list = list.filter(e => e.category === f.cat);
  if (f.member) list = list.filter(e => e.memberId === f.member);
  if (f.q) { const q = f.q.toLowerCase(); list = list.filter(e => [e.product, storeLabel(e), e.notes].join(' ').toLowerCase().includes(q)); }
  list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const byCcy = {}; list.forEach(e => byCcy[e.currency] = (byCcy[e.currency] || 0) + e.total);
  const groups = {}; list.forEach(e => (groups[e.date] = groups[e.date] || []).push(e));
  return `
  <section class="card">
    <div class="row between"><h2>Expenses</h2><a class="btn small" href="#add">➕ Add</a></div>
    ${periodNav(f.period, f.offset, 'exp')}
    <div class="filters">
      <input type="search" placeholder="Search product, store, notes" value="${esc(f.q)}" data-input="expQ">
      <select data-change="expCat"><option value="">All categories</option>${catOptions(f.cat)}</select>
      <select data-change="expMember">${memberOptions(f.member, 'All family members')}</select>
    </div>
    <p class="totals">${Object.entries(byCcy).map(([c, v]) => `<b>${esc(fmtMoney(v, c))}</b>`).join(' + ') || '<span class="muted">Nothing recorded</span>'} <span class="muted small">· ${list.length} records</span></p>
    ${Object.entries(groups).map(([d, items]) => `<h4 class="day-head">${esc(dateLabel(d))}</h4><ul class="tx-list">${items.map(expenseRow).join('')}</ul>`).join('')}
    <div class="row-end"><button class="btn ghost small" data-act="exportCsvPeriod">⬇️ Export these to CSV</button></div>
  </section>`;
}

/* ---------- Receipt scanner ---------- */
function viewScan() {
  const sc = UI.scan;
  if (sc.stage === 'ocr') {
    return `<section class="card center"><h2>Reading receipt…</h2>
      ${sc.preview ? `<img class="receipt-preview" src="${sc.preview}" alt="Receipt photo">` : ''}
      <p class="muted">${esc(sc.status || 'Starting')}</p>${progressBar(sc.progress * 100, 100, 'OCR progress')}
      <p class="small muted">The first scan downloads the text-recognition engine (about 10–15 MB). After that it is cached.</p></section>`;
  }
  if (sc.stage === 'review') return viewScanReview();
  return `
  <section class="card">
    <h2>Scan receipt</h2>
    <ol class="steps"><li><b>Scan receipt</b><span>Use the phone camera or upload a photo.</span></li><li><b>Recognise text</b><span>OCR reads store, date, items and total.</span></li><li><b>Review & save</b><span>Check the details, correct anything, then save.</span></li></ol>
    <div class="scan-buttons">
      <label class="btn big">📷 Take photo<input type="file" accept="image/*" capture="environment" data-change="scanFile" hidden></label>
      <label class="btn big ghost">🖼️ Upload image<input type="file" accept="image/*" data-change="scanFile" hidden></label>
    </div>
    <label class="inline-select">Receipt language <select data-change="ocrLang">
      <option value="eng" ${S.settings.ocrLang === 'eng' ? 'selected' : ''}>English</option>
      <option value="eng+ben" ${S.settings.ocrLang === 'eng+ben' ? 'selected' : ''}>English + Bengali</option>
      <option value="eng+por" ${S.settings.ocrLang === 'eng+por' ? 'selected' : ''}>English + Portuguese</option></select></label>
    <details class="tips"><summary>Tips for a good scan</summary><ul>
      <li>Lay the receipt flat on a dark surface, in good light, with no shadows.</li>
      <li>Fill the frame with the receipt; long receipts can be photographed in two halves.</li>
      <li>Faded thermal receipts may need manual corrections — you always review before saving.</li></ul></details>
    <p class="small muted">No camera handy? <button class="link" data-act="scanManual">Type a receipt in manually</button> or paste receipt text.</p>
  </section>
  ${S.receipts.length ? `<section class="card"><h3>Saved receipts</h3><ul class="tx-list">${[...S.receipts].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 20).map(r => `
    <li class="tx" data-act="viewReceipt" data-id="${r.id}"><span class="tx-icon">🧾</span><span class="tx-main"><strong>${esc(r.storeName || 'Receipt')}</strong><span class="muted small">${r.date ? esc(dateLabel(r.date)) : ''} · ${r.itemCount || 1} line${(r.itemCount || 1) > 1 ? 's' : ''}</span></span><span class="tx-amt">${esc(fmtMoney(r.total, r.currency))}</span></li>`).join('')}</ul></section>` : ''}`;
}

function viewScanReview() {
  const sc = UI.scan; const p = sc.parsed;
  const items = sc.items;
  const itemsSum = round2(sum(items, i => num(i.total)));
  const diff = round2(num(p.total) - itemsSum);
  const dup = findDuplicateReceipt(p);
  const matchedStore = S.stores.find(s => p.storeName && normProduct(s.name) === normProduct(p.storeName));
  return `
  <section class="card">
    <div class="row between"><h2>Review receipt</h2><button class="btn ghost small" data-act="scanReset">Start over</button></div>
    ${dup ? `<div class="alert warn">⚠️ This looks like a receipt you already saved (${esc(dup.storeName || '')}, ${esc(dup.date || '')}, ${esc(fmtMoney(dup.total, dup.currency))}). Saving again would count it twice.</div>` : ''}
    <div class="scan-review">
      ${sc.preview ? `<img class="receipt-preview" src="${sc.preview}" alt="Receipt photo">` : ''}
      <form data-form="receipt" class="form" id="receiptForm">
        <div class="grid2">
          <label>Store name<input name="storeName" value="${esc(p.storeName || '')}" required></label>
          <label>Saved store<select name="storeId">${storeOptions(matchedStore?.id)}</select></label>
          <label>Purchase date<input type="date" name="date" value="${esc(p.date || today())}" required></label>
          <label>Currency<select name="currency">${ccyOptions(p.currency || home())}</select></label>
          <label>Receipt total<input type="number" step="any" name="total" value="${esc(p.total ?? '')}" required data-input="scanTotal"></label>
          <label>Family member<select name="memberId">${memberOptions(S.members[0]?.id)}</select></label>
          <label>Payment method<select name="payment">${payOptions('Cash')}</select></label>
          <label>Category (total only)<select name="category">${catOptions('groceries')}</select></label>
        </div>
        ${p.vat || p.discount ? `<p class="small muted">Detected: ${p.vat ? 'VAT ' + esc(p.vat) : ''} ${p.discount ? '· Discount ' + esc(p.discount) : ''}</p>` : ''}
        <fieldset><legend>How to save</legend>
          <label class="radio"><input type="radio" name="mode" value="items" ${sc.mode === 'items' ? 'checked' : ''} data-change="scanMode" ${items.length ? '' : 'disabled'}> Save each product separately <span class="muted small">(${items.length} found — best for price comparison)</span></label>
          <label class="radio"><input type="radio" name="mode" value="total" ${sc.mode === 'total' ? 'checked' : ''} data-change="scanMode"> Save the receipt total as one expense</label>
        </fieldset>
        ${sc.mode === 'items' ? `
          <div class="table-wrap"><table class="items-table">
            <thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Unit price</th><th>Total</th><th>Category</th><th></th></tr></thead>
            <tbody>${items.map((it, i) => `<tr>
              <td><input value="${esc(it.name)}" data-item="${i}" data-k="name"></td>
              <td><input type="number" step="any" value="${esc(it.qty)}" data-item="${i}" data-k="qty" class="w-s"></td>
              <td><select data-item="${i}" data-k="unit">${unitOptions(it.unit)}</select></td>
              <td><input type="number" step="any" value="${esc(it.unitPrice)}" data-item="${i}" data-k="unitPrice" class="w-m"></td>
              <td><input type="number" step="any" value="${esc(it.total)}" data-item="${i}" data-k="total" class="w-m"></td>
              <td><select data-item="${i}" data-k="category">${catOptions(it.category)}</select></td>
              <td><button type="button" class="icon-btn" data-act="scanDelItem" data-i="${i}" aria-label="Remove">✕</button></td></tr>`).join('')}</tbody>
          </table></div>
          <button type="button" class="btn ghost small" data-act="scanAddItem">+ Add a product line</button>
          <div class="recon ${Math.abs(diff) < 0.01 ? 'ok' : 'warn'}" id="recon">
            Products add up to <b>${esc(itemsSum)}</b>; receipt total is <b>${esc(p.total ?? '—')}</b>.
            ${Math.abs(diff) < 0.01 ? '✅ Matches.' : `Difference of <b>${esc(diff)}</b> will be saved as one “Receipt adjustment (VAT/discount/other)” line so the receipt is counted exactly once.`}
          </div>` : ''}
        <label class="check"><input type="checkbox" name="keepImage" ${sc.preview ? 'checked' : 'disabled'}> Keep a copy of the receipt photo on this device</label>
        <details><summary class="small">Show recognised text</summary><textarea rows="8" class="mono" data-input="scanText">${esc(sc.text || '')}</textarea>
          <button type="button" class="btn ghost small" data-act="scanReparse">Re-read edited text</button></details>
        <div class="row-end"><button type="submit" class="btn">Save receipt</button></div>
      </form>
    </div>
  </section>`;
}
function findDuplicateReceipt(p) {
  if (!p.total) return null;
  const fp = ReceiptScanner.fingerprint(p.storeName, p.date, p.total);
  return S.receipts.find(r => r.fingerprint === fp) ||
    S.receipts.find(r => r.date === p.date && Math.abs(num(r.total) - num(p.total)) < 0.01);
}

/* ---------- Shopping lists ---------- */
function listTotals(l) {
  const est = sum(l.items, i => num(i.est) * (num(i.qty) || 1));
  const done = l.items.filter(i => i.done);
  const remaining = l.items.filter(i => !i.done);
  const actual = sum(done, i => i.actual !== '' && i.actual != null ? num(i.actual) : num(i.est) * (num(i.qty) || 1));
  const estDone = sum(done, i => num(i.est) * (num(i.qty) || 1));
  return { est, actual, estDone, remainingCount: remaining.length, remainingEst: sum(remaining, i => num(i.est) * (num(i.qty) || 1)), doneCount: done.length };
}
function viewShopping() {
  const l = S.lists.find(x => x.id === UI.activeList);
  if (l) return viewList(l);
  const active = S.lists.filter(x => !x.archived), archived = S.lists.filter(x => x.archived);
  const card = x => { const t = listTotals(x); return `<li class="tx" data-act="openList" data-id="${x.id}"><span class="tx-icon">📝</span>
    <span class="tx-main"><strong>${esc(x.name)}</strong><span class="muted small">${LIST_TYPES[x.type]} · ${x.items.length} items · ${t.doneCount} bought</span></span>
    <span class="tx-amt">${esc(fmtMoney(t.est, x.currency))}<span class="muted small">estimated</span></span></li>`; };
  return `
  <section class="card">
    <div class="row between"><h2>Shopping lists</h2><button class="btn small" data-act="newList">➕ New list</button></div>
    ${active.length ? `<ul class="tx-list">${active.map(card).join('')}</ul>` : `<p class="muted">Create a weekly, monthly or one-time list before you go shopping. Prices are suggested from what you paid before.</p>`}
  </section>
  ${archived.length ? `<section class="card"><h3>Completed & templates</h3><ul class="tx-list">${archived.map(card).join('')}</ul></section>` : ''}`;
}
function viewList(l) {
  const t = listTotals(l);
  const budgetLeft = num(l.budget) ? num(l.budget) - t.actual : null;
  return `
  <section class="card">
    <div class="row between"><button class="link" data-act="closeList">‹ All lists</button>
      <div class="row"><button class="btn ghost small" data-act="editList" data-id="${l.id}">Edit</button><button class="btn ghost small" data-act="dupList" data-id="${l.id}">Reuse</button></div></div>
    <h2>${esc(l.name)} <span class="pill">${LIST_TYPES[l.type]}</span></h2>
    <div class="kpis small-kpis">
      <div><span>Estimated cost</span><b>${esc(fmtMoney(t.est, l.currency))}</b></div>
      <div><span>Remaining items</span><b>${t.remainingCount}</b></div>
      <div><span>Remaining estimate</span><b>${esc(fmtMoney(t.remainingEst, l.currency))}</b></div>
      <div><span>Spent so far</span><b>${esc(fmtMoney(t.actual, l.currency))}</b></div>
      <div><span>Estimate vs actual</span><b class="${t.actual > t.estDone ? 'neg' : 'pos'}">${t.doneCount ? (t.actual > t.estDone ? '+' : '') + esc(fmtMoney(t.actual - t.estDone, l.currency)) : '—'}</b></div>
      ${budgetLeft != null ? `<div><span>Shopping budget left</span><b class="${budgetLeft < 0 ? 'neg' : ''}">${esc(fmtMoney(budgetLeft, l.currency))}</b></div>` : ''}
    </div>
    ${num(l.budget) ? progressBar(t.actual, num(l.budget), 'Shopping budget used') : ''}
    <form data-form="listItem" class="add-item" autocomplete="off">
      <input name="name" placeholder="Add item, e.g. Rice" list="productList2" required data-input="listItemHint">
      <datalist id="productList2">${[...new Set(S.expenses.map(x => x.product).filter(Boolean))].map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <input name="qty" type="number" step="any" placeholder="Qty" class="w-s" inputmode="decimal">
      <select name="unit" class="w-m">${unitOptions('pcs')}</select>
      <input name="est" type="number" step="any" placeholder="Est. price each" class="w-m" inputmode="decimal">
      <button class="btn">Add</button>
    </form>
    <div id="listItemHint" class="hint-line"></div>
    <ul class="checklist">${l.items.map(i => `
      <li class="${i.done ? 'done' : ''}">
        <label class="check-item"><input type="checkbox" ${i.done ? 'checked' : ''} data-change="toggleItem" data-id="${i.id}">
          <span><b>${esc(i.name)}</b>${i.qty ? ` — ${esc(i.qty)} ${esc(UNITS.find(u => u.id === i.unit)?.label || i.unit)}` : ''}${i.recorded ? ' <span class="pill">recorded</span>' : ''}</span></label>
        <span class="est">${i.est ? esc(fmtMoney(num(i.est) * (num(i.qty) || 1), l.currency)) : ''}</span>
        ${i.done ? `<input type="number" step="any" class="w-m actual" placeholder="Actual" value="${esc(i.actual ?? '')}" data-change="itemActual" data-id="${i.id}" aria-label="Actual price paid">` : ''}
        <button class="icon-btn" data-act="delItem" data-id="${i.id}" aria-label="Remove item">✕</button>
      </li>`).join('') || '<li class="muted">No items yet.</li>'}
    </ul>
    <div class="row wrap">
      <button class="btn" data-act="recordList" ${t.doneCount ? '' : 'disabled'}>💾 Record bought items as expenses</button>
      <button class="btn ghost" data-act="cheapestBasket">🏷️ Where is this list cheapest?</button>
      <button class="btn ghost" data-act="archiveList">${l.archived ? 'Move back to active' : 'Mark complete'}</button>
      <button class="btn ghost danger" data-act="deleteList">Delete list</button>
    </div>
    <p class="small muted">If you will also scan the receipt for this trip, scan it instead of using “Record bought items”, so the purchase is not counted twice.</p>
  </section>`;
}

/* ---------- Price comparison ---------- */
function viewCompare() {
  const ccy = UI.compare.ccy || home();
  const recs = priceRecords(ccy);
  const products = [...new Map(recs.map(r => [r.key, r.product])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  if (!UI.compare.product && products.length) UI.compare.product = products[0][0];
  const sel = recs.filter(r => r.key === UI.compare.product);
  const baseUnits = [...new Set(sel.map(r => r.base))];
  const base = baseUnits[0];
  const rows = sel.filter(r => r.base === base);
  // latest per store
  const latest = new Map();
  for (const r of rows.sort((a, b) => a.date.localeCompare(b.date))) latest.set(r.storeKey, r);
  const storesRows = [...latest.values()].sort((a, b) => a.perBase - b.perBase);
  const cheapest = storesRows[0], dearest = storesRows[storesRows.length - 1];
  const qty = num(UI.compare.qty) || 1;
  const baseName = { kg: 'kg', l: 'liter', pc: 'piece', pack: 'pack' }[base] || base;
  const hist = rows.map(r => ({ date: r.date, value: round2(r.perBase), store: r.storeKey }));
  const statsByStore = s => { const xs = rows.filter(r => r.storeKey === s).map(r => r.perBase); return { min: Math.min(...xs), max: Math.max(...xs), n: xs.length }; };
  const first = hist[0], last = hist[hist.length - 1];
  const change = first && last && hist.length > 1 ? pct(last.value - first.value, first.value) : null;
  return `
  <section class="card">
    <h2>Compare prices</h2>
    <p class="muted small">Built from your own recorded purchases. Prices are compared per ${'kg, liter or piece'} so different pack sizes are fair. These are your recorded prices, not live supermarket prices.</p>
    ${products.length ? `
    <div class="filters">
      <select data-change="cmpProduct">${products.map(([k, n]) => `<option value="${esc(k)}" ${k === UI.compare.product ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <select data-change="cmpCcy">${[...new Set(S.expenses.map(e => e.currency))].map(c => `<option ${c === ccy ? 'selected' : ''}>${c}</option>`).join('')}</select>
    </div>
    ${baseUnits.length > 1 ? `<p class="note">Some records of this product use a different kind of unit (e.g. pieces vs kg) and are shown separately: ${esc(baseUnits.join(', '))}.</p>` : ''}
    <div class="price-list">${storesRows.map(r => { const st = statsByStore(r.storeKey); return `
      <div class="price-row ${r === cheapest && storesRows.length > 1 ? 'best' : ''}">
        <div><b>${esc(r.storeKey)}</b><span class="muted small">Last bought ${esc(dateLabel(r.date))}${st.n > 1 ? ` · range ${esc(fmtMoney(st.min, ccy))}–${esc(fmtMoney(st.max, ccy))}` : ''}</span></div>
        <div class="price">${esc(fmtMoney(r.perBase, ccy))}<span class="muted small"> / ${baseName}</span>${r === cheapest && storesRows.length > 1 ? '<span class="pill good">Cheapest</span>' : ''}</div>
      </div>`; }).join('')}</div>
    ${storesRows.length > 1 ? `
      <div class="calc">
        <label>Quantity to buy (${baseName})<input type="number" step="any" min="0" value="${esc(qty)}" data-change="cmpQty" inputmode="decimal"></label>
        <div><span class="muted small">Lowest cost at ${esc(cheapest.storeKey)}</span><b>${esc(fmtMoney(cheapest.perBase * qty, ccy))}</b></div>
        <div><span class="muted small">Potential saving vs ${esc(dearest.storeKey)}</span><b class="pos">${esc(fmtMoney((dearest.perBase - cheapest.perBase) * qty, ccy))}</b></div>
      </div>` : `<p class="muted small">Record this product at another store to compare.</p>`}
    ${hist.length > 1 ? `<h3>Price history (per ${baseName})</h3>${chartLine(hist, ccy)}
      ${change != null ? `<p class="small">Since ${esc(dateLabel(first.date))} the price ${change > 0.5 ? `has risen <b class="neg">${fmtPct(change)}</b> 📈` : change < -0.5 ? `has fallen <b class="pos">${fmtPct(-change)}</b> 📉` : 'is about the same'}.</p>` : ''}` : ''}
    ` : `<p>No prices recorded yet. Record purchases with a quantity and unit (or scan receipts item by item) and the comparison builds itself.</p><a class="btn" href="#add">Add expense</a>`}
  </section>
  ${products.length ? `<section class="card"><h3>Price alerts</h3>${priceAlerts(ccy)}</section>` : ''}`;
}
function priceAlerts(ccy) {
  const recs = priceRecords(ccy);
  const groups = {};
  recs.forEach(r => (groups[r.key + '|' + r.base] = groups[r.key + '|' + r.base] || []).push(r));
  const out = [];
  for (const g of Object.values(groups)) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.date.localeCompare(b.date));
    const last = g[g.length - 1]; const prev = g.slice(0, -1);
    const avg = sum(prev, r => r.perBase) / prev.length;
    const ch = pct(last.perBase - avg, avg);
    if (Math.abs(ch) >= 10) out.push({ name: last.product, ch, last });
  }
  out.sort((a, b) => b.ch - a.ch);
  if (!out.length) return '<p class="muted small">No big price changes (10% or more) in your records.</p>';
  return `<ul class="plain">${out.slice(0, 10).map(o => `<li>${o.ch > 0 ? '📈' : '📉'} <b>${esc(o.name)}</b> at ${esc(o.last.storeKey)} is ${o.ch > 0 ? '<span class="neg">up' : '<span class="pos">down'} ${fmtPct(Math.abs(o.ch))}</span> vs your earlier average.</li>`).join('')}</ul>`;
}

/* ---------- Stores & GPS ---------- */
function viewStores() {
  const here = UI.here;
  const list = S.stores.map(s => {
    const exps = S.expenses.filter(e => e.storeId === s.id);
    const dist = here && s.lat != null && s.lat !== '' ? haversineKm(here, { lat: num(s.lat), lng: num(s.lng) }) : null;
    return { s, visits: new Set(exps.map(e => e.date)).size, spent: totalIn(exps, rc()).total, dist };
  }).sort((a, b) => (a.dist ?? 1e9) - (b.dist ?? 1e9) || a.s.name.localeCompare(b.s.name));
  return `
  <section class="card">
    <div class="row between"><h2>Stores & GPS</h2><button class="btn small" data-act="newStore">➕ Add store</button></div>
    <div class="row wrap">
      <button class="btn ghost" data-act="locateMe">📍 ${here ? 'Update my location' : 'Show distances from me'}</button>
      <a class="btn ghost" target="_blank" rel="noopener" href="${here ? `https://www.google.com/maps/search/supermarket/@${here.lat},${here.lng},15z` : 'https://www.google.com/maps/search/supermarket+near+me'}">🗺️ Find nearby supermarkets</a>
    </div>
    ${here ? `<p class="small muted">Your location: ${here.lat}, ${here.lng} (±${here.acc} m)</p>` : ''}
    ${list.length ? `<ul class="store-list">${list.map(({ s, visits, spent, dist }) => `
      <li class="store">
        <div class="store-main"><b>${esc(s.name)}</b>
          <span class="muted small">${esc(s.address || '')}${s.lat != null && s.lat !== '' ? ` · ${esc(s.lat)}, ${esc(s.lng)}` : ' · no GPS saved'}</span>
          <span class="small">${visits} visit${visits === 1 ? '' : 's'} · ${esc(fmtMoney(spent, rc()))} spent${dist != null ? ` · <b>${dist < 1 ? Math.round(dist * 1000) + ' m' : dist.toFixed(1) + ' km'}</b> away` : ''}</span></div>
        <div class="store-actions">
          <a class="btn ghost small" target="_blank" rel="noopener" href="${mapsLink(s.lat, s.lng, s.name + ' ' + (s.address || ''))}">Map</a>
          <a class="btn ghost small" target="_blank" rel="noopener" href="${dirLink(s.lat, s.lng, s.name + ' ' + (s.address || ''))}">Directions</a>
          <button class="btn ghost small" data-act="editStore" data-id="${s.id}">Edit</button>
        </div></li>`).join('')}</ul>` : '<p class="muted">Save the supermarkets you use. Tap “Use my location” while in the shop to store its GPS position.</p>'}
  </section>`;
}
function storeForm(s = {}) {
  return `<h3>${s.id ? 'Edit store' : 'Add store'}</h3>
  <form data-form="store" class="form">
    <input type="hidden" name="id" value="${esc(s.id || '')}">
    <label>Store name<input name="name" value="${esc(s.name || '')}" required placeholder="e.g. Shwapno Dhanmondi"></label>
    <label>Address<input name="address" value="${esc(s.address || '')}"></label>
    <div class="grid3 gps"><label>Latitude<input name="lat" value="${esc(s.lat ?? '')}" inputmode="decimal"></label><label>Longitude<input name="lng" value="${esc(s.lng ?? '')}" inputmode="decimal"></label>
      <button type="button" class="btn ghost" data-act="gpsToForm">📍 Use my location</button></div>
    <label>Notes<input name="notes" value="${esc(s.notes || '')}" placeholder="Opening hours, parking…"></label>
    <div class="row-end">${s.id ? `<button type="button" class="btn ghost danger" data-act="deleteStore" data-id="${s.id}">Delete</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div>
  </form>`;
}

/* ---------- Income & budget ---------- */
function viewBudget() {
  const mk = UI.budgetMonth || curMonth();
  const code = rc();
  const b = budgetFor(code);
  const incomes = incomesForMonth(mk);
  const ms = monthSummary(mk, code);
  const mr = { start: mk + '-01', end: lastDayOfMonth(mk) };
  const catSpent = Object.fromEntries(byKey(expensesIn(mr), e => e.category, code).map(x => [x.key, x.value]));
  return `
  <section class="card">
    <div class="row between"><h2>Income & budget</h2>${ccySwitch()}</div>
    <div class="period-step"><button class="icon-btn" data-act="budStep" data-v="-1" aria-label="Previous month">‹</button><strong>${esc(monthLabel(mk))}</strong><button class="icon-btn" data-act="budStep" data-v="1" aria-label="Next month">›</button></div>
    <div class="kpis small-kpis">
      <div><span>Income</span><b>${esc(fmtMoney(ms.income, code))}</b></div>
      <div><span>Expenses</span><b>${esc(fmtMoney(ms.expense, code))}</b></div>
      <div><span>Available savings</span><b class="${ms.savings < 0 ? 'neg' : 'pos'}">${esc(fmtMoney(ms.savings, code))}</b></div>
    </div>
  </section>
  <section class="card">
    <div class="row between"><h3>Family income</h3><button class="btn small" data-act="newIncome">➕ Add income</button></div>
    ${incomes.length ? `<ul class="tx-list">${incomes.map(i => `<li class="tx" data-act="editIncome" data-id="${i.id}"><span class="tx-icon">💰</span>
      <span class="tx-main"><strong>${esc(i.source)}</strong><span class="muted small">${i.recurring ? '🔁 Every month' + (i.endMonth ? ' until ' + esc(monthLabel(i.endMonth)) : '') : esc(monthLabel(i.month))}${member(i.memberId) ? ' · ' + esc(member(i.memberId).name) : ''}${i.notes ? ' · ' + esc(i.notes) : ''}</span></span>
      <span class="tx-amt">${esc(fmtMoney(i.amount, i.currency))}</span></li>`).join('')}</ul>` : '<p class="muted">No income recorded for this month. Add salary as “repeats every month” so you only enter it once.</p>'}
  </section>
  <section class="card">
    <h3>Monthly budget (${esc(code)})</h3>
    <form data-form="budget" class="form">
      <div class="grid2">
        <label>Household spending limit per month<input type="number" step="any" name="monthly" value="${esc(b.monthly || '')}" inputmode="decimal"></label>
        <label>Savings target per month<input type="number" step="any" name="savingsTarget" value="${esc(b.savingsTarget || '')}" inputmode="decimal"></label>
      </div>
      ${b.monthly ? `<p class="small">Used ${esc(fmtMoney(ms.expense, code))} of ${esc(fmtMoney(b.monthly, code))}</p>${progressBar(ms.expense, b.monthly, 'Monthly budget')}` : ''}
      <details ${Object.values(b.categories || {}).some(v => num(v)) ? 'open' : ''}><summary>Category budgets (optional)</summary>
        <div class="cat-budgets">${cats().map(c => { const lim = num(b.categories?.[c.id]); const sp = catSpent[c.id] || 0; return `
          <div class="cat-budget"><label>${c.icon} ${esc(c.name)}<input type="number" step="any" name="cat_${esc(c.id)}" value="${lim || ''}" placeholder="No limit" inputmode="decimal"></label>
          ${lim ? `<span class="small ${sp > lim ? 'neg' : 'muted'}">${esc(fmtMoney(sp, code))} spent</span>${progressBar(sp, lim, c.name)}` : sp ? `<span class="small muted">${esc(fmtMoney(sp, code))} spent</span>` : ''}</div>`; }).join('')}</div>
      </details>
      <div class="row-end"><button class="btn">Save budget</button></div>
    </form>
  </section>
  <section class="card">
    <div class="row between"><h3>Recurring bills & reminders</h3><button class="btn small" data-act="newBill">➕ Add bill</button></div>
    ${S.bills.length ? `<ul class="tx-list">${S.bills.map(bl => `<li class="tx"><span class="tx-icon">${cat(bl.category).icon}</span>
      <span class="tx-main" data-act="editBill" data-id="${bl.id}"><strong>${esc(bl.name)}</strong><span class="muted small">Due day ${esc(bl.day)} each month · ${bl.lastMonth === curMonth() ? '✅ recorded this month' : '⏳ not yet recorded this month'}</span></span>
      <span class="tx-amt">${esc(fmtMoney(bl.amount, bl.currency))}${bl.lastMonth !== curMonth() ? `<button class="btn small" data-act="payBill" data-id="${bl.id}">Record</button>` : ''}</span></li>`).join('')}</ul>` : '<p class="muted">Add rent, electricity, internet, school fees… You get a reminder on the dashboard a few days before the due date, and one tap records it.</p>'}
  </section>`;
}

/* ---------- Savings ---------- */
function viewSavings() {
  const code = rc();
  const mk = curMonth();
  const ms = monthSummary(mk, code);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(mk, i - 11));
  const hist = months.map(m => monthSummary(m, code));
  const withData = hist.filter(h => h.income || h.expense);
  const avg = withData.length ? sum(withData, h => h.savings) / withData.length : 0;
  const yearTotal = sum(hist.filter(h => h.mk.startsWith(mk.slice(0, 4))), h => h.savings);
  return `
  <section class="card">
    <div class="row between"><h2>Savings</h2>${ccySwitch()}</div>
    <div class="calc-card">
      <h3>Family savings calculator</h3>
      <form class="form" data-form="calc" oninput="window.MFW.calc(this)">
        <div class="grid3">
          <label>Monthly family income<input type="number" step="any" name="inc" value="${esc(ms.income || '')}" inputmode="decimal"></label>
          <label>Monthly family expenses<input type="number" step="any" name="exp" value="${esc(ms.expense || '')}" inputmode="decimal"></label>
          <label>Monthly savings target<input type="number" step="any" name="tgt" value="${esc(ms.target || '')}" inputmode="decimal"></label>
        </div>
        <div id="calcOut"></div>
      </form>
      <p class="small muted">Monthly available savings = income − expenses. Savings rate = savings ÷ income × 100. Available savings means money left after recorded expenses — not necessarily the balance in a bank account.</p>
    </div>
  </section>
  <section class="card">
    <h3>Savings history (last 12 months)</h3>
    ${chartColumns(months.map(m => monthLabel(m, true)), [{ name: 'Savings', cls: 's3', values: hist.map(h => h.savings) }], code)}
    <div class="kpis small-kpis">
      <div><span>Average per month</span><b>${esc(fmtMoney(avg, code))}</b></div>
      <div><span>Projected next 12 months</span><b>${esc(fmtMoney(avg * 12, code))}</b></div>
      <div><span>Saved so far in ${mk.slice(0, 4)}</span><b>${esc(fmtMoney(yearTotal, code))}</b></div>
    </div>
    <div class="table-wrap"><table class="data"><thead><tr><th>Month</th><th>Income</th><th>Expenses</th><th>Savings</th><th>Rate</th></tr></thead>
    <tbody>${[...hist].reverse().filter(h => h.income || h.expense).map(h => `<tr><td>${esc(monthLabel(h.mk))}</td><td>${esc(fmtMoney(h.income, code))}</td><td>${esc(fmtMoney(h.expense, code))}</td><td class="${h.savings < 0 ? 'neg' : 'pos'}">${esc(fmtMoney(h.savings, code))}</td><td>${h.income ? fmtPct(h.rate) : '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">No history yet</td></tr>'}</tbody></table></div>
  </section>
  <section class="card">
    <div class="row between"><h3>Savings goals</h3><button class="btn small" data-act="newGoal">➕ Add goal</button></div>
    ${S.goals.length ? S.goals.map(g => `<div class="goal"><div class="row between"><b>${esc(g.name)}</b><span>${esc(fmtMoney(g.saved, g.currency))} of ${esc(fmtMoney(g.target, g.currency))}</span></div>
      ${progressBar(num(g.saved), num(g.target), g.name)}
      <div class="row"><button class="btn ghost small" data-act="goalAdd" data-id="${g.id}">+ Add money</button><button class="btn ghost small" data-act="editGoal" data-id="${g.id}">Edit</button>${num(g.saved) >= num(g.target) && num(g.target) ? '<span class="pill good">🎉 Reached</span>' : ''}</div></div>`).join('') : '<p class="muted">E.g. emergency fund, holiday, education, Eid shopping.</p>'}
  </section>`;
}
function calcSavings(form) {
  const code = rc();
  const inc = num(form.inc.value), exp = num(form.exp.value), tgt = num(form.tgt.value);
  const s = inc - exp; const rate = pct(s, inc);
  $('#calcOut').innerHTML = `<div class="kpis small-kpis">
    <div><span>Monthly savings</span><b class="${s < 0 ? 'neg' : 'pos'}">${esc(fmtMoney(s, code))}</b></div>
    <div><span>Savings rate</span><b>${inc ? fmtPct(rate) : '—'}</b></div>
    <div><span>Projected annual savings</span><b>${esc(fmtMoney(s * 12, code))}</b></div>
    ${tgt ? `<div><span>Difference from target</span><b class="${s - tgt < 0 ? 'neg' : 'pos'}">${esc(fmtMoney(s - tgt, code))}</b></div>` : ''}
  </div>${tgt ? `<p class="small">${s >= tgt ? '✅ Savings target achieved' : '⏳ Below target'} — ${esc(fmtMoney(s, code))} of ${esc(fmtMoney(tgt, code))} (${Math.round(pct(s, tgt))}%)</p>${progressBar(Math.max(0, s), tgt, 'Savings target')}` : ''}`;
  $$('#calcOut .progress-fill').forEach(el => { if (s >= tgt) { el.className = 'progress-fill good'; } });
}

/* ---------- Reports ---------- */
function viewReports() {
  const code = rc();
  const r = periodRange(UI.repPeriod, UI.repOffset);
  const list = expensesIn(r);
  const tot = totalIn(list, code);
  const inc = incomeInRange(r, code);
  const showIncome = UI.repPeriod === 'month' || UI.repPeriod === 'year';
  const catRows = byKey(list, e => e.category, code).map(x => ({ label: cat(x.key).name, icon: cat(x.key).icon, value: x.value }));
  const storeRows = byKey(list, e => storeLabel(e) || 'No store', code).map(x => ({ label: x.key, value: x.value }));
  const memRows = byKey(list, e => member(e.memberId)?.name || 'Not specified', code).map(x => ({ label: x.key, value: x.value }));
  const payRows = byKey(list, e => e.payment || 'Not specified', code).map(x => ({ label: x.key, value: x.value }));
  const prodRows = byKey(list.filter(e => !e.adjustment), e => e.product || cat(e.category).name, code).slice(0, 10).map(x => ({ label: x.key, value: x.value }));
  const days = Math.round((parseISO(r.end) - parseISO(r.start)) / 864e5) + 1;
  const elapsed = r.end > today() ? Math.max(1, Math.round((parseISO(today()) - parseISO(r.start)) / 864e5) + 1) : days;
  let variance = '';
  if (UI.repPeriod === 'month') {
    const b = S.budgets[code];
    const rows = cats().filter(c => num(b?.categories?.[c.id]) || catRows.find(x => x.label === c.name)).map(c => {
      const plan = num(b?.categories?.[c.id]); const act = catRows.find(x => x.label === c.name)?.value || 0;
      return `<tr><td>${c.icon} ${esc(c.name)}</td><td>${plan ? esc(fmtMoney(plan, code)) : '—'}</td><td>${esc(fmtMoney(act, code))}</td><td class="${plan && act > plan ? 'neg' : 'pos'}">${plan ? esc(fmtMoney(plan - act, code)) : '—'}</td></tr>`;
    });
    const plan = num(b?.monthly);
    variance = `<section class="card"><h3>Budget variance</h3><div class="table-wrap"><table class="data"><thead><tr><th>Category</th><th>Planned</th><th>Actual</th><th>Left / over</th></tr></thead>
      <tbody>${rows.join('')}<tr class="total-row"><td>Total</td><td>${plan ? esc(fmtMoney(plan, code)) : '—'}</td><td>${esc(fmtMoney(tot.total, code))}</td><td class="${plan && tot.total > plan ? 'neg' : 'pos'}">${plan ? esc(fmtMoney(plan - tot.total, code)) : '—'}</td></tr></tbody></table></div></section>`;
  }
  let trend = '';
  if (UI.repPeriod === 'year') {
    const y = r.start.slice(0, 4); const ms = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).map(m => monthSummary(m, code));
    trend = `<section class="card"><h3>Month by month</h3>${chartColumns(ms.map(m => monthLabel(m.mk, true)), [
      { name: 'Income', cls: 's1', values: ms.map(m => m.income) }, { name: 'Expenses', cls: 's2', values: ms.map(m => m.expense) }, { name: 'Savings', cls: 's3', values: ms.map(m => m.savings) }], code)}</section>`;
  }
  if (UI.repPeriod === 'month' || UI.repPeriod === 'week') {
    const dd = []; for (let d = r.start; d <= r.end; d = addDays(d, 1)) dd.push(d);
    const vals = dd.map(d => totalIn(list.filter(e => e.date === d), code).total);
    trend = `<section class="card"><h3>Daily expenses</h3>${chartColumns(dd.map(d => String(+d.slice(8))), [{ name: 'Expenses', cls: 's2', values: vals }], code)}</section>`;
  }
  return `
  <section class="card report-head">
    <div class="row between"><h2>Reports</h2><div class="row">${ccySwitch()}<button class="btn ghost small no-print" data-act="print">🖨️ Print / PDF</button></div></div>
    <div class="no-print">${periodNav(UI.repPeriod, UI.repOffset, 'rep')}</div>
    <p class="print-only"><b>My Family Wallet — ${esc(r.label)} (${esc(code)})</b></p>
    <div class="kpis small-kpis">
      <div><span>Total expenses</span><b>${esc(fmtMoney(tot.total, code))}</b></div>
      <div><span>Average per day</span><b>${esc(fmtMoney(tot.total / elapsed, code))}</b></div>
      <div><span>Records</span><b>${list.length}</b></div>
      ${showIncome ? `<div><span>Income</span><b>${esc(fmtMoney(inc.total, code))}</b></div><div><span>Savings</span><b class="${inc.total - tot.total < 0 ? 'neg' : 'pos'}">${esc(fmtMoney(inc.total - tot.total, code))}</b></div><div><span>Savings rate</span><b>${inc.total ? fmtPct(pct(inc.total - tot.total, inc.total)) : '—'}</b></div>` : ''}
    </div>
    ${excludedNote(tot.excluded, tot.excludedCcy)}
  </section>
  ${trend}
  <section class="card"><h3>By category</h3>${chartHBars(catRows, code)}</section>
  ${variance}
  <section class="card"><h3>By supermarket / store</h3>${chartHBars(storeRows, code, { tone: 'alt' })}</section>
  <section class="card"><h3>By family member</h3>${chartHBars(memRows, code, { tone: 'alt' })}</section>
  <section class="card"><h3>By payment method</h3>${chartHBars(payRows, code, { tone: 'alt' })}</section>
  <section class="card"><h3>Top 10 products</h3>${chartHBars(prodRows, code, { tone: 'alt' })}</section>
  <section class="card no-print"><div class="row wrap"><button class="btn ghost" data-act="exportCsvReport">⬇️ Export period to CSV (Excel)</button><a class="btn ghost" href="#compare">📊 Product price history</a></div></section>`;
}

/* ---------- Family ---------- */
function viewFamily() {
  const mk = curMonth(); const r = { start: mk + '-01', end: lastDayOfMonth(mk) };
  return `
  <section class="card">
    <div class="row between"><h2>Family</h2><button class="btn small" data-act="newMember">➕ Add member</button></div>
    ${S.members.length ? `<ul class="tx-list">${S.members.map(m => { const t = totalIn(expensesIn(r).filter(e => e.memberId === m.id), rc()).total; return `
      <li class="tx" data-act="editMember" data-id="${m.id}"><span class="tx-icon avatar">${esc((m.name || '?')[0].toUpperCase())}</span>
      <span class="tx-main"><strong>${esc(m.name)}</strong><span class="muted small">${esc(m.role)}</span></span>
      <span class="tx-amt">${esc(fmtMoney(t, rc()))}<span class="muted small">this month</span></span></li>`; }).join('')}</ul>` : '<p class="muted">Add family members to see who spends what.</p>'}
  </section>
  <section class="card">
    <h3>Sharing between phones</h3>
    <p>This version keeps data on each phone separately — there is no online account, so nothing can leak from a server. To combine records from another family member's phone:</p>
    <ol class="plain-ol"><li>On their phone: <b>Settings → Back up data</b>, and send the file to yourself (e.g. WhatsApp, email).</li><li>On your phone: <b>Settings → Restore / merge</b>, choose the file and pick <b>Merge</b>. Records are matched by ID, so nothing is added twice.</li></ol>
    <p class="small muted">Live shared family accounts with separate logins need a cloud database (Phase 4 in the roadmap).</p>
  </section>`;
}

/* ---------- Settings ---------- */
function viewSettings() {
  const st = S.settings;
  const used = [...new Set([...S.expenses.map(e => e.currency), ...S.incomes.map(i => i.currency), ...Object.keys(st.rates)])].filter(c => c !== st.currency);
  return `
  <section class="card">
    <h2>Settings</h2>
    <form data-form="settings" class="form">
      <div class="grid2">
        <label>Home currency<select name="currency">${ccyOptions(st.currency)}</select></label>
        <label>Week starts on<select name="weekStart">${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => `<option value="${i}" ${i === +st.weekStart ? 'selected' : ''}>${d}</option>`).join('')}</select></label>
        <label>Appearance<select name="theme"><option value="auto" ${st.theme === 'auto' ? 'selected' : ''}>Match phone</option><option value="light" ${st.theme === 'light' ? 'selected' : ''}>Light</option><option value="dark" ${st.theme === 'dark' ? 'selected' : ''}>Dark</option></select></label>
      </div>
      <div class="row-end"><button class="btn">Save settings</button></div>
    </form>
  </section>
  <section class="card">
    <h3>Exchange rates</h3>
    <p class="small muted">Each transaction keeps its original currency. Amounts in different currencies are only added together if you turn on conversion and set a rate. Rates are entered by you (no automatic live rates — those need an online service).</p>
    <form data-form="rates" class="form">
      <label class="check"><input type="checkbox" name="convert" ${st.convert ? 'checked' : ''}> Convert other currencies into the one I'm viewing</label>
      <div class="grid3">${CURRENCIES.filter(c => c.code !== st.currency).map(c => `<label>1 ${c.code} = ? ${esc(st.currency)}<input type="number" step="any" name="rate_${c.code}" value="${esc(st.rates[c.code] || '')}" placeholder="${used.includes(c.code) ? 'needed' : ''}" inputmode="decimal"></label>`).join('')}</div>
      <div class="row-end"><button class="btn">Save rates</button></div>
    </form>
  </section>
  <section class="card">
    <h3>Categories</h3>
    <div class="chips">${cats().map(c => `<span class="chip">${c.icon} ${esc(c.name)}${S.customCategories.find(x => x.id === c.id) ? ` <button class="icon-btn tiny" data-act="delCat" data-id="${esc(c.id)}" aria-label="Remove ${esc(c.name)}">✕</button>` : ''}</span>`).join('')}</div>
    <form data-form="category" class="add-item"><input name="icon" placeholder="🏷️" maxlength="4" class="w-s"><input name="name" placeholder="New category, e.g. Pets" required><button class="btn">Add</button></form>
  </section>
  <section class="card">
    <h3>Backup & restore</h3>
    <p class="small muted">Your data lives only in this browser on this device. Back up regularly and keep the file somewhere safe (Google Drive, email to yourself). ${st.lastBackup ? 'Last backup: ' + new Date(st.lastBackup).toLocaleString() : 'No backup made yet.'}</p>
    <div class="row wrap">
      <button class="btn" data-act="backup">💾 Back up data (JSON)</button>
      <button class="btn ghost" data-act="backupImages">💾 Backup incl. receipt photos</button>
      <label class="btn ghost">📂 Restore / merge<input type="file" accept=".json,application/json" data-change="restoreFile" hidden></label>
      <button class="btn ghost" data-act="exportCsvAll">⬇️ All expenses CSV</button>
      <button class="btn ghost" data-act="exportIncomeCsv">⬇️ Income CSV</button>
    </div>
    <p class="small muted">Never upload backup files to your GitHub repository — the repository holds only the app code.</p>
  </section>
  <section class="card">
    <h3>Security</h3>
    <p class="small muted">A PIN stops casual access when someone picks up your phone. It is not encryption — anyone with technical access to the device could still read the browser storage. Also keep your phone's own screen lock on.</p>
    <div class="row wrap">${st.pinHash ? `<button class="btn ghost" data-act="setPin">Change PIN</button><button class="btn ghost danger" data-act="removePin">Remove PIN</button><button class="btn ghost" data-act="lockNow">🔒 Lock now</button>` : `<button class="btn" data-act="setPin">🔒 Set a PIN</button>`}</div>
  </section>
  <section class="card">
    <h3>Install on your phone</h3>
    <p><b>Android (Chrome):</b> menu ⋮ → <i>Install app</i> or <i>Add to Home screen</i>.<br><b>iPhone (Safari):</b> Share button → <i>Add to Home Screen</i>.</p>
    ${window.MFW_installPrompt ? `<button class="btn" data-act="install">📲 Install now</button>` : ''}
    <p class="small muted">Storage: <span id="storageInfo">checking…</span></p>
  </section>
  <section class="card">
    <h3>Data</h3>
    <div class="row wrap"><button class="btn ghost" data-act="loadSample">Load sample data</button><button class="btn ghost danger" data-act="eraseAll">Erase all data</button></div>
    <p class="small muted">My Family Wallet v${APP_VERSION} · works offline · no account, no tracking.</p>
  </section>`;
}

function viewMore() {
  const items = [['dashboard', '🏠', 'Dashboard'], ['scan', '📷', 'Scan receipt'], ['add', '➕', 'Add expense'], ['expenses', '📒', 'Expenses'], ['shopping', '📝', 'Shopping lists'], ['compare', '🏷️', 'Compare prices'], ['stores', '📍', 'Stores & GPS'], ['budget', '💰', 'Income & budget'], ['savings', '🐷', 'Savings'], ['reports', '📊', 'Reports'], ['family', '👨‍👩‍👧‍👦', 'Family'], ['settings', '⚙️', 'Settings']];
  return `<section class="card"><h2>All modules</h2><nav class="module-grid">${items.map(([r, i, l]) => `<a href="#${r}"><span>${i}</span>${l}</a>`).join('')}</nav></section>`;
}

/* =====================================================================
   Router
   ===================================================================== */
const ROUTES = { dashboard: viewDashboard, add: viewAdd, expenses: viewExpenses, scan: viewScan, shopping: viewShopping, compare: viewCompare, stores: viewStores, budget: viewBudget, savings: viewSavings, reports: viewReports, family: viewFamily, settings: viewSettings, more: viewMore };
const TITLES = { dashboard: 'My Family Wallet', add: 'Add expense', expenses: 'Expenses', scan: 'Scan receipt', shopping: 'Shopping', compare: 'Compare prices', stores: 'Stores & GPS', budget: 'Income & budget', savings: 'Savings', reports: 'Reports', family: 'Family', settings: 'Settings', more: 'More' };
function route() {
  const h = location.hash.replace(/^#/, '') || 'dashboard';
  const [name, qs] = h.split('?');
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  return { name: ROUTES[name] ? name : 'dashboard', params };
}
let lastRoute = '';
function render() {
  const r = route();
  const main = $('#view');
  const y = window.scrollY;
  main.innerHTML = ROUTES[r.name](r.params);
  $('#pageTitle').textContent = TITLES[r.name];
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === r.name || (a.dataset.nav === 'more' && !['dashboard', 'scan', 'add', 'shopping'].includes(r.name))));
  const key = location.hash;
  if (key !== lastRoute) { window.scrollTo(0, 0); lastRoute = key; } else window.scrollTo(0, y);
  if (r.name === 'savings') { const f = $('form[data-form=calc]'); if (f) calcSavings(f); }
  if (r.name === 'settings') storageInfo();
  if (r.name === 'add') hintForProduct($('input[name=product]'));
}
async function storageInfo() {
  const el = $('#storageInfo'); if (!el) return;
  try {
    const persisted = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
    el.textContent = `${est ? (est.usage / 1048576).toFixed(1) + ' MB used' : ''}${persisted ? ' · protected from automatic clearing' : ' · not yet protected — install the app to the home screen'}${DB.db ? '' : ' · using basic storage'}`;
  } catch { el.textContent = 'unknown'; }
}

/* =====================================================================
   Actions
   ===================================================================== */
const ACT = {
  closeModal,
  dashType: el => { UI.period = el.dataset.v; UI.offset = 0; render(); },
  dashStep: el => { UI.offset = Math.min(0, UI.offset + +el.dataset.v); render(); },
  repType: el => { UI.repPeriod = el.dataset.v; UI.repOffset = 0; render(); },
  repStep: el => { UI.repOffset = Math.min(0, UI.repOffset + +el.dataset.v); render(); },
  expType: el => { UI.expFilter.period = el.dataset.v; UI.expFilter.offset = 0; render(); },
  expStep: el => { UI.expFilter.offset = Math.min(0, UI.expFilter.offset + +el.dataset.v); render(); },
  budStep: el => { UI.budgetMonth = addMonths(UI.budgetMonth || curMonth(), +el.dataset.v); render(); },
  editExpense: el => { location.hash = '#add?id=' + el.dataset.id; },
  async deleteExpense(el) {
    if (!(await confirmBox('Delete this expense?'))) return;
    const e = S.expenses.find(x => x.id === el.dataset.id);
    S.expenses = S.expenses.filter(x => x.id !== el.dataset.id);
    if (e?.imageId) DB.delImage(e.imageId);
    if (e?.receiptId && !S.expenses.some(x => x.receiptId === e.receiptId)) {
      const rec = S.receipts.find(r => r.id === e.receiptId); if (rec?.imageId) DB.delImage(rec.imageId);
      S.receipts = S.receipts.filter(r => r.id !== e.receiptId);
    }
    save(); toast('Expense deleted'); history.back();
  },
  async gpsToForm(el) {
    const form = el.closest('form'); el.disabled = true; const old = el.textContent; el.textContent = 'Locating…';
    try {
      const p = await getLocation();
      form.lat.value = p.lat; form.lng.value = p.lng;
      const near = S.stores.filter(s => s.lat != null && s.lat !== '').map(s => ({ s, d: haversineKm(p, { lat: num(s.lat), lng: num(s.lng) }) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 0.25 && form.storeId && !form.storeId.value) { form.storeId.value = near.s.id; ACTCHANGE.pickStore(form.storeId); toast(`You seem to be at ${near.s.name}`); }
      else toast(`Location captured (±${p.acc} m)`);
    } catch (err) { toast(err.message, 'bad'); }
    el.disabled = false; el.textContent = old;
  },
  async viewImage(el) {
    const img = await DB.getImage(el.dataset.id);
    openModal(img ? `<img src="${img}" class="full-img" alt="Receipt photo"><div class="row-end"><button class="btn" data-act="closeModal">Close</button></div>` : '<p>Photo not found on this device.</p><div class="row-end"><button class="btn" data-act="closeModal">Close</button></div>');
  },
  async viewReceipt(el) {
    const r = S.receipts.find(x => x.id === el.dataset.id); if (!r) return;
    const img = r.imageId ? await DB.getImage(r.imageId) : null;
    const lines = S.expenses.filter(e => e.receiptId === r.id);
    openModal(`<h3>🧾 ${esc(r.storeName || 'Receipt')}</h3><p class="muted">${r.date ? esc(dateLabel(r.date)) : ''} · Total ${esc(fmtMoney(r.total, r.currency))}</p>
      ${img ? `<img src="${img}" class="full-img" alt="Receipt photo">` : ''}
      <ul class="tx-list">${lines.map(expenseRow).join('')}</ul>
      <div class="row-end"><button class="btn ghost danger" data-act="deleteReceipt" data-id="${r.id}">Delete receipt & its lines</button><button class="btn" data-act="closeModal">Close</button></div>`);
  },
  async deleteReceipt(el) {
    const id = el.dataset.id; closeModal();
    if (!(await confirmBox('Delete this receipt and all expense lines saved from it?'))) return;
    const r = S.receipts.find(x => x.id === id); if (r?.imageId) DB.delImage(r.imageId);
    S.receipts = S.receipts.filter(x => x.id !== id); S.expenses = S.expenses.filter(e => e.receiptId !== id);
    commit(); toast('Receipt deleted');
  },
  scanReset: () => { UI.scan = { stage: 'pick' }; render(); },
  scanManual: () => {
    UI.scan = { stage: 'review', preview: null, text: '', parsed: { storeName: '', date: today(), currency: home(), total: null, items: [] }, items: [], mode: 'items' };
    UI.scan.items.push(blankItem()); render();
  },
  scanAddItem: () => { syncScanForm(); UI.scan.items.push(blankItem()); render(); },
  scanDelItem: el => { syncScanForm(); UI.scan.items.splice(+el.dataset.i, 1); render(); },
  scanReparse: () => {
    syncScanForm();
    const p = ReceiptScanner.parseReceipt(UI.scan.text, { defaultCurrency: home() });
    UI.scan.parsed = p; UI.scan.items = p.items; UI.scan.mode = p.items.length ? 'items' : 'total'; render();
  },
  openList: el => { UI.activeList = el.dataset.id; render(); },
  closeList: () => { UI.activeList = null; render(); },
  newList: () => listModal(),
  editList: el => listModal(S.lists.find(l => l.id === el.dataset.id)),
  dupList: el => {
    const l = S.lists.find(x => x.id === el.dataset.id);
    const copy = { ...l, id: uid(), name: l.name.replace(/ \(copy.*\)$/, '') + ` (${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })})`, archived: false, createdAt: Date.now(), items: l.items.map(i => ({ ...i, id: uid(), done: false, actual: '', recorded: false })) };
    S.lists.unshift(copy); UI.activeList = copy.id; commit(); toast('New list created from this one');
  },
  delItem: el => { const l = activeList(); l.items = l.items.filter(i => i.id !== el.dataset.id); commit(); },
  archiveList: () => { const l = activeList(); l.archived = !l.archived; UI.activeList = null; commit(); },
  async deleteList() { if (!(await confirmBox('Delete this shopping list?'))) return; S.lists = S.lists.filter(l => l.id !== UI.activeList); UI.activeList = null; commit(); },
  recordList: () => {
    const l = activeList();
    const toRecord = l.items.filter(i => i.done && !i.recorded);
    if (!toRecord.length) return toast('All bought items are already recorded');
    openModal(`<h3>Record ${toRecord.length} item${toRecord.length > 1 ? 's' : ''} as expenses</h3>
      <form data-form="recordList" class="form">
        <div class="grid2"><label>Date<input type="date" name="date" value="${today()}"></label><label>Saved store<select name="storeId">${storeOptions('')}</select></label>
        <label>Family member<select name="memberId">${memberOptions(S.members[0]?.id)}</select></label><label>Payment<select name="payment">${payOptions('Cash')}</select></label></div>
        <p class="small muted">Items without an actual price use the estimated price.</p>
        <div class="row-end"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Record</button></div></form>`);
  },
  cheapestBasket: () => {
    const l = activeList();
    const storesSet = new Set(); const per = {};
    for (const i of l.items) {
      const recs = priceRecords(l.currency).filter(r => r.key === normProduct(i.name));
      const latest = {}; recs.sort((a, b) => a.date.localeCompare(b.date)).forEach(r => latest[r.storeKey] = r);
      per[i.id] = latest; Object.keys(latest).forEach(s => storesSet.add(s));
    }
    const rows = [...storesSet].map(s => {
      let total = 0, covered = 0;
      for (const i of l.items) { const r = per[i.id][s]; if (r) { covered++; const [b, f] = UNIT_BASE[i.unit] || ['pc', 1]; total += r.perBase * (b === r.base ? (num(i.qty) || 1) * f : 1); } }
      return { s, total, covered };
    }).sort((a, b) => b.covered - a.covered || a.total - b.total);
    let best = 0, mixed = []; for (const i of l.items) { const opts = Object.values(per[i.id]); if (!opts.length) continue; const c = opts.sort((a, b) => a.perBase - b.perBase)[0]; const [b, f] = UNIT_BASE[i.unit] || ['pc', 1]; const cost = c.perBase * (b === c.base ? (num(i.qty) || 1) * f : 1); best += cost; mixed.push(`${esc(i.name)} → ${esc(c.storeKey)}`); }
    openModal(`<h3>Cheapest basket for “${esc(l.name)}”</h3>
      ${rows.length ? `<p class="small muted">Using the latest price you recorded at each store. Items never bought before are skipped.</p>
      <div class="table-wrap"><table class="data"><thead><tr><th>Store</th><th>Items with a price</th><th>Cost of those items</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.s)}</td><td>${r.covered} of ${l.items.length}</td><td>${esc(fmtMoney(r.total, l.currency))}</td></tr>`).join('')}</tbody></table></div>
      <p><b>Splitting across stores:</b> ${esc(fmtMoney(best, l.currency))}</p><ul class="plain small">${mixed.map(m => `<li>${m}</li>`).join('')}</ul>` : '<p>No price history yet for these items. Record or scan a few shopping trips first.</p>'}
      <div class="row-end"><button class="btn" data-act="closeModal">Close</button></div>`);
  },
  newStore: () => openModal(storeForm()),
  editStore: el => openModal(storeForm(store(el.dataset.id))),
  async deleteStore(el) {
    const id = el.dataset.id; closeModal();
    if (!(await confirmBox('Delete this store? Past expenses keep the store name.'))) return;
    const s = store(id); S.expenses.forEach(e => { if (e.storeId === id) { e.storeName = e.storeName || s.name; e.storeId = ''; } });
    S.stores = S.stores.filter(x => x.id !== id); commit();
  },
  async locateMe(el) { el.disabled = true; try { UI.here = await getLocation(); render(); } catch (err) { toast(err.message, 'bad'); el.disabled = false; } },
  newIncome: () => incomeModal(),
  editIncome: el => incomeModal(S.incomes.find(i => i.id === el.dataset.id)),
  async deleteIncome(el) { const id = el.dataset.id; closeModal(); if (!(await confirmBox('Delete this income?'))) return; S.incomes = S.incomes.filter(i => i.id !== id); commit(); },
  stopIncome: el => { const i = S.incomes.find(x => x.id === el.dataset.id); i.endMonth = addMonths(UI.budgetMonth || curMonth(), -1); closeModal(); commit(); toast('Income stops from this month'); },
  newBill: () => billModal(),
  editBill: el => billModal(S.bills.find(b => b.id === el.dataset.id)),
  async deleteBill(el) { const id = el.dataset.id; closeModal(); if (!(await confirmBox('Delete this recurring bill?'))) return; S.bills = S.bills.filter(b => b.id !== id); commit(); },
  payBill: el => {
    const bl = S.bills.find(b => b.id === el.dataset.id); const mk = curMonth();
    S.expenses.push({ id: uid(), date: `${mk}-${pad(Math.min(28, num(bl.day) || 1))}` > today() ? today() : `${mk}-${pad(Math.min(28, num(bl.day) || 1))}`, product: bl.name, category: bl.category, qty: 1, unit: 'bill', unitPrice: num(bl.amount), total: num(bl.amount), currency: bl.currency, payment: bl.payment || 'Bank transfer', memberId: S.members[0]?.id || '', notes: 'Recurring bill', createdAt: Date.now() });
    bl.lastMonth = mk; commit(); toast(`${bl.name} recorded`);
  },
  newGoal: () => goalModal(),
  editGoal: el => goalModal(S.goals.find(g => g.id === el.dataset.id)),
  goalAdd: el => {
    const g = S.goals.find(x => x.id === el.dataset.id);
    openModal(`<h3>Add to “${esc(g.name)}”</h3><form data-form="goalAdd" class="form"><input type="hidden" name="id" value="${g.id}"><label>Amount (${g.currency})<input type="number" step="any" name="amount" required inputmode="decimal"></label><div class="row-end"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Add</button></div></form>`);
  },
  async deleteGoal(el) { const id = el.dataset.id; closeModal(); if (!(await confirmBox('Delete this goal?'))) return; S.goals = S.goals.filter(g => g.id !== id); commit(); },
  newMember: () => memberModal(),
  editMember: el => memberModal(member(el.dataset.id)),
  async deleteMember(el) { const id = el.dataset.id; closeModal(); if (!(await confirmBox('Remove this family member? Their past expenses stay recorded.'))) return; S.members = S.members.filter(m => m.id !== id); commit(); },
  async delCat(el) {
    const id = el.dataset.id; const n = S.expenses.filter(e => e.category === id).length;
    if (!(await confirmBox(n ? `${n} expenses use this category. They will move to “Other expenses”. Remove it?` : 'Remove this category?', 'Remove'))) return;
    S.expenses.forEach(e => { if (e.category === id) e.category = 'other'; });
    S.customCategories = S.customCategories.filter(c => c.id !== id); commit();
  },
  backup: () => doBackup(false),
  backupImages: () => doBackup(true),
  exportCsvAll: () => exportExpensesCsv(S.expenses, 'all'),
  exportCsvPeriod: () => { const r = periodRange(UI.expFilter.period, UI.expFilter.offset); exportExpensesCsv(expensesIn(r), r.start + '_' + r.end); },
  exportCsvReport: () => { const r = periodRange(UI.repPeriod, UI.repOffset); exportExpensesCsv(expensesIn(r), r.start + '_' + r.end); },
  exportIncomeCsv: () => {
    const rows = [['Month', 'Source', 'Amount', 'Currency', 'Repeats monthly', 'Ends', 'Family member', 'Notes'], ...S.incomes.map(i => [i.month, i.source, i.amount, i.currency, i.recurring ? 'Yes' : 'No', i.endMonth || '', member(i.memberId)?.name || '', i.notes || ''])];
    download(`family-wallet-income-${today()}.csv`, '﻿' + rows.map(csvRow).join('\r\n'), 'text/csv');
  },
  print: () => window.print(),
  setPin: () => openModal(`<h3>Set a 4–8 digit PIN</h3><form data-form="pin" class="form"><label>New PIN<input type="password" name="pin" inputmode="numeric" pattern="[0-9]{4,8}" required autocomplete="new-password"></label><label>Repeat PIN<input type="password" name="pin2" inputmode="numeric" pattern="[0-9]{4,8}" required autocomplete="new-password"></label><p class="small muted">If you forget the PIN, the only way back in is “Erase all data” — so keep a backup.</p><div class="row-end"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save PIN</button></div></form>`),
  async removePin() { if (!(await confirmBox('Remove the PIN lock?', 'Remove'))) return; S.settings.pinHash = null; S.settings.pinSalt = null; commit(); toast('PIN removed'); },
  lockNow: () => showLock(),
  install: async () => { const p = window.MFW_installPrompt; if (!p) return; p.prompt(); await p.userChoice; window.MFW_installPrompt = null; render(); },
  async loadSample() {
    if ((S.expenses.length || S.incomes.length) && !(await confirmBox('Add sample data to your existing records? (You can erase all data later in Settings.)', 'Add sample', false))) return;
    loadSampleData(); commit(); location.hash = '#dashboard'; toast('Sample data loaded — erase it in Settings when you start for real');
  },
  async eraseAll() {
    if (!(await confirmBox('Erase ALL data on this device — expenses, income, lists, stores, receipts and settings? This cannot be undone. Make a backup first.', 'Erase everything'))) return;
    await DB.clearAll(); S = defaultState(); await DB.set('state', S); UI.activeList = null; render(); applyTheme(); toast('All data erased');
  },
  payBillDash: el => ACT.payBill(el)
};
function blankItem() { return { name: '', qty: 1, unit: 'pcs', unitPrice: 0, total: 0, category: 'groceries' }; }
const activeList = () => S.lists.find(l => l.id === UI.activeList);

const ACTCHANGE = {
  setReportCcy: el => { UI.reportCcy = el.value; render(); },
  expCat: el => { UI.expFilter.cat = el.value; render(); },
  expMember: el => { UI.expFilter.member = el.value; render(); },
  pickStore: el => {
    const s = store(el.value); const f = el.form; if (!s) return;
    f.storeName.value = s.name; f.address.value = s.address || ''; f.lat.value = s.lat ?? ''; f.lng.value = s.lng ?? '';
  },
  ocrLang: el => { S.settings.ocrLang = el.value; save(); },
  scanFile: el => { const file = el.files[0]; if (file) runScan(file); },
  scanMode: el => { syncScanForm(); UI.scan.mode = el.value; render(); },
  toggleItem: el => { const i = activeList().items.find(x => x.id === el.dataset.id); i.done = el.checked; if (!i.done) i.actual = ''; commit(); },
  itemActual: el => { const i = activeList().items.find(x => x.id === el.dataset.id); i.actual = el.value; commit(); },
  cmpProduct: el => { UI.compare.product = el.value; render(); },
  cmpCcy: el => { UI.compare.ccy = el.value; UI.compare.product = ''; render(); },
  cmpQty: el => { UI.compare.qty = el.value; render(); },
  restoreFile: el => { const f = el.files[0]; if (f) restoreBackup(f); el.value = ''; }
};
const ACTINPUT = {
  calcTotal: el => { const f = el.form; const q = num(f.qty.value), p = num(f.unitPrice.value); if (q && p) f.total.value = round2(q * p); },
  calcUnit: el => { const f = el.form; const q = num(f.qty.value), t = num(f.total.value); if (q && t) f.unitPrice.value = round2(t / q); },
  productHint: el => hintForProduct(el),
  listItemHint: el => {
    const l = activeList(); const h = lastPriceHint(el.value, l?.currency);
    const box = $('#listItemHint'); if (!box) return;
    if (h) { box.innerHTML = `Last paid ${esc(fmtMoney(h.unitPrice || h.total / h.qty, h.currency))} per ${esc(h.unit)} at ${esc(h.storeKey)} (${esc(dateLabel(h.date))})`; const f = el.form; if (!f.est.value) f.est.value = round2(h.unitPrice || h.total / h.qty); if (!f.unit.dataset.touched) f.unit.value = h.unit; }
    else box.textContent = '';
  },
  expQ: el => { UI.expFilter.q = el.value; clearTimeout(ACTINPUT._t); ACTINPUT._t = setTimeout(() => { render(); const i = $('input[type=search]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 300); },
  scanText: el => { UI.scan.text = el.value; },
  scanTotal: () => updateRecon()
};
function hintForProduct(el) {
  const box = $('#productHint'); if (!box || !el) return;
  const cur = el.form.currency.value;
  const recs = priceRecords(cur).filter(r => r.key === normProduct(el.value));
  if (!recs.length) { box.textContent = ''; return; }
  const latest = {}; recs.sort((a, b) => a.date.localeCompare(b.date)).forEach(r => latest[r.storeKey] = r);
  const arr = Object.values(latest).sort((a, b) => a.perBase - b.perBase);
  box.innerHTML = '💡 ' + arr.slice(0, 3).map(r => `${esc(r.storeKey)}: ${esc(fmtMoney(r.perBase, cur))}/${r.base}`).join(' · ');
  const last = recs[recs.length - 1];
  if (!el.form.id.value && !el.form.unitPrice.value) { el.form.category.value = last.category; el.form.unit.value = last.unit; }
}
function syncScanForm() {
  const f = $('#receiptForm'); if (!f) return;
  const p = UI.scan.parsed;
  p.storeName = f.storeName.value; p.date = f.date.value; p.currency = f.currency.value; p.total = f.total.value === '' ? null : num(f.total.value);
  $$('[data-item]', f).forEach(inp => {
    const it = UI.scan.items[+inp.dataset.item]; const k = inp.dataset.k;
    it[k] = ['qty', 'unitPrice', 'total'].includes(k) ? num(inp.value) : inp.value;
  });
}
function updateRecon() {
  const box = $('#recon'); if (!box) return;
  syncScanForm();
  const s = round2(sum(UI.scan.items, i => num(i.total))); const t = num(UI.scan.parsed.total); const d = round2(t - s);
  box.className = 'recon ' + (Math.abs(d) < 0.01 ? 'ok' : 'warn');
  box.innerHTML = `Products add up to <b>${s}</b>; receipt total is <b>${t || '—'}</b>. ${Math.abs(d) < 0.01 ? '✅ Matches.' : `Difference of <b>${d}</b> will be saved as one “Receipt adjustment (VAT/discount/other)” line so the receipt is counted exactly once.`}`;
}

async function runScan(file) {
  UI.scan = { stage: 'ocr', status: 'Preparing image', progress: 0 };
  location.hash = '#scan'; render();
  try {
    const { ocrCanvas, previewDataUrl } = await ReceiptScanner.prepareImage(file);
    UI.scan.preview = previewDataUrl; render();
    let lastPaint = 0;
    const text = await ReceiptScanner.recognize(ocrCanvas, S.settings.ocrLang, (status, progress) => {
      UI.scan.status = status.replace(/^./, c => c.toUpperCase()); UI.scan.progress = progress;
      if (Date.now() - lastPaint > 250 && route().name === 'scan') { lastPaint = Date.now(); render(); }
    });
    const parsed = ReceiptScanner.parseReceipt(text, { defaultCurrency: home() });
    UI.scan = { stage: 'review', preview: previewDataUrl, text, parsed, items: parsed.items, mode: parsed.items.length ? 'items' : 'total' };
    if (!parsed.total && !parsed.items.length) toast('Could not read much from this photo — please type the details below.', 'bad');
  } catch (err) {
    console.error(err);
    UI.scan = { stage: 'review', preview: UI.scan.preview, text: '', parsed: { storeName: '', date: today(), currency: home(), total: null, items: [] }, items: [], mode: 'total' };
    toast(err.message || 'Scanning failed — enter the details manually.', 'bad');
  }
  render();
}

/* =====================================================================
   Modals with forms
   ===================================================================== */
function listModal(l = {}) {
  openModal(`<h3>${l.id ? 'Edit list' : 'New shopping list'}</h3><form data-form="list" class="form"><input type="hidden" name="id" value="${esc(l.id || '')}">
    <label>Name<input name="name" required value="${esc(l.name || 'Weekly shopping')}"></label>
    <div class="grid3"><label>Type<select name="type">${Object.entries(LIST_TYPES).map(([k, v]) => `<option value="${k}" ${k === (l.type || 'weekly') ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Currency<select name="currency">${ccyOptions(l.currency || home())}</select></label>
    <label>Shopping budget<input type="number" step="any" name="budget" value="${esc(l.budget || '')}" placeholder="Optional" inputmode="decimal"></label></div>
    ${l.id ? '' : S.lists.length ? `<label>Start from<select name="template"><option value="">Empty list</option>${S.lists.map(x => `<option value="${x.id}">Copy items from “${esc(x.name)}”</option>`).join('')}</select></label>` : ''}
    <div class="row-end"><button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
}
function incomeModal(i = {}) {
  const mk = UI.budgetMonth || curMonth();
  openModal(`<h3>${i.id ? 'Edit income' : 'Add income'}</h3><form data-form="income" class="form"><input type="hidden" name="id" value="${esc(i.id || '')}">
    <div class="grid2"><label>Source<select name="source">${INCOME_SOURCES.map(s => `<option ${s === i.source ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
    <label>Amount<input type="number" step="any" name="amount" required value="${esc(i.amount ?? '')}" inputmode="decimal"></label>
    <label>Currency<select name="currency">${ccyOptions(i.currency || rc())}</select></label>
    <label>Month<input type="month" name="month" required value="${esc(i.month || mk)}"></label>
    <label>Family member<select name="memberId">${memberOptions(i.memberId)}</select></label></div>
    <label class="check"><input type="checkbox" name="recurring" ${i.recurring ?? true ? 'checked' : ''}> Repeats every month (e.g. salary)</label>
    <label>Notes<input name="notes" value="${esc(i.notes || '')}"></label>
    <div class="row-end">${i.id ? `${i.recurring && !i.endMonth ? `<button type="button" class="btn ghost" data-act="stopIncome" data-id="${i.id}">Stop from this month</button>` : ''}<button type="button" class="btn ghost danger" data-act="deleteIncome" data-id="${i.id}">Delete</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
}
function billModal(b = {}) {
  openModal(`<h3>${b.id ? 'Edit bill' : 'Recurring bill'}</h3><form data-form="bill" class="form"><input type="hidden" name="id" value="${esc(b.id || '')}">
    <label>Name<input name="name" required value="${esc(b.name || '')}" placeholder="e.g. House rent, DESCO electricity"></label>
    <div class="grid2"><label>Amount<input type="number" step="any" name="amount" required value="${esc(b.amount ?? '')}" inputmode="decimal"></label>
    <label>Currency<select name="currency">${ccyOptions(b.currency || home())}</select></label>
    <label>Category<select name="category">${catOptions(b.category || 'housing')}</select></label>
    <label>Due day of month<input type="number" min="1" max="31" name="day" required value="${esc(b.day ?? 5)}"></label>
    <label>Payment<select name="payment">${payOptions(b.payment || 'Bank transfer')}</select></label></div>
    <div class="row-end">${b.id ? `<button type="button" class="btn ghost danger" data-act="deleteBill" data-id="${b.id}">Delete</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
}
function goalModal(g = {}) {
  openModal(`<h3>${g.id ? 'Edit goal' : 'Savings goal'}</h3><form data-form="goal" class="form"><input type="hidden" name="id" value="${esc(g.id || '')}">
    <label>Goal<input name="name" required value="${esc(g.name || '')}" placeholder="Emergency fund"></label>
    <div class="grid3"><label>Target<input type="number" step="any" name="target" required value="${esc(g.target ?? '')}" inputmode="decimal"></label>
    <label>Saved so far<input type="number" step="any" name="saved" value="${esc(g.saved ?? 0)}" inputmode="decimal"></label>
    <label>Currency<select name="currency">${ccyOptions(g.currency || home())}</select></label></div>
    <div class="row-end">${g.id ? `<button type="button" class="btn ghost danger" data-act="deleteGoal" data-id="${g.id}">Delete</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
}
function memberModal(m = {}) {
  openModal(`<h3>${m.id ? 'Edit member' : 'Add family member'}</h3><form data-form="member" class="form"><input type="hidden" name="id" value="${esc(m.id || '')}">
    <label>Name<input name="name" required value="${esc(m.name || '')}"></label>
    <label>Role<select name="role">${ROLES.map(r => `<option ${r === m.role ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
    <div class="row-end">${m.id ? `<button type="button" class="btn ghost danger" data-act="deleteMember" data-id="${m.id}">Remove</button>` : ''}<button type="button" class="btn ghost" data-act="closeModal">Cancel</button><button class="btn">Save</button></div></form>`);
}

/* =====================================================================
   Form handlers
   ===================================================================== */
function upsert(arr, obj) { const i = arr.findIndex(x => x.id === obj.id); if (i >= 0) arr[i] = { ...arr[i], ...obj }; else arr.push(obj); return obj; }
const FORMS = {
  async expense(f, fd, submitter) {
    const id = fd.get('id') || uid();
    const prev = S.expenses.find(e => e.id === id);
    const qty = num(fd.get('qty')) || 1; const total = num(fd.get('total'));
    if (!total) return toast('Enter the total price', 'bad');
    let storeId = fd.get('storeId');
    const storeName = fd.get('storeName').trim();
    const lat = fd.get('lat') === '' ? '' : num(fd.get('lat')), lng = fd.get('lng') === '' ? '' : num(fd.get('lng'));
    if (fd.get('saveStore') && storeName && !storeId) {
      const existing = S.stores.find(s => normProduct(s.name) === normProduct(storeName));
      storeId = existing ? existing.id : upsert(S.stores, { id: uid(), name: storeName, address: fd.get('address'), lat, lng, notes: '' }).id;
      if (existing && lat !== '' && (existing.lat === '' || existing.lat == null)) { existing.lat = lat; existing.lng = lng; }
    }
    let imageId = prev?.imageId || null;
    const photo = fd.get('photo');
    if (photo && photo.size) { imageId = imageId || uid(); await DB.putImage(imageId, await compressDataUrl(photo)); }
    upsert(S.expenses, {
      id, date: fd.get('date'), product: fd.get('product').trim(), category: fd.get('category'), qty, unit: fd.get('unit'),
      unitPrice: num(fd.get('unitPrice')) || round2(total / qty), total: round2(total), currency: fd.get('currency'),
      storeId: storeId || '', storeName, address: fd.get('address'), lat, lng, memberId: fd.get('memberId'), payment: fd.get('payment'),
      notes: fd.get('notes'), imageId, createdAt: prev?.createdAt || Date.now(), updatedAt: Date.now()
    });
    save();
    toast(prev ? 'Expense updated' : 'Expense saved ✓');
    if (submitter?.name === 'again') { render(); const d = $('input[name=date]'); d.value = fd.get('date'); const sid = $('select[name=storeId]'); sid.value = storeId || ''; if (storeId) ACTCHANGE.pickStore(sid); else { $('input[name=storeName]').value = storeName; } $('select[name=currency]').value = fd.get('currency'); $('input[name=product]').focus(); }
    else if (prev) history.back(); else location.hash = '#dashboard';
  },
  async receipt(f, fd) {
    syncScanForm();
    const p = UI.scan.parsed;
    const total = num(fd.get('total'));
    if (!total) return toast('Enter the receipt total', 'bad');
    const dup = findDuplicateReceipt({ ...p, total });
    if (dup && !(await confirmBox('This receipt seems to be saved already. Save it again anyway?', 'Save anyway', false))) return;
    const rid = uid();
    let storeId = fd.get('storeId');
    const storeName = fd.get('storeName').trim();
    if (!storeId && storeName) {
      const ex = S.stores.find(s => normProduct(s.name) === normProduct(storeName));
      storeId = ex ? ex.id : upsert(S.stores, { id: uid(), name: storeName, address: '', lat: '', lng: '', notes: 'Added from receipt' }).id;
    }
    let imageId = null;
    if (fd.get('keepImage') && UI.scan.preview) { imageId = uid(); await DB.putImage(imageId, UI.scan.preview); }
    const base = { date: fd.get('date'), currency: fd.get('currency'), storeId, storeName, memberId: fd.get('memberId'), payment: fd.get('payment'), receiptId: rid, createdAt: Date.now() };
    let lines = [];
    if (fd.get('mode') === 'items' && UI.scan.items.length) {
      lines = UI.scan.items.filter(i => i.name && num(i.total)).map(i => ({ ...base, id: uid(), product: i.name, category: i.category, qty: num(i.qty) || 1, unit: i.unit || 'pcs', unitPrice: num(i.unitPrice) || round2(num(i.total) / (num(i.qty) || 1)), total: round2(num(i.total)) }));
      const diff = round2(total - sum(lines, l => l.total));
      if (Math.abs(diff) >= 0.01) lines.push({ ...base, id: uid(), product: 'Receipt adjustment (VAT/discount/other)', category: 'other', qty: 1, unit: 'bill', unitPrice: diff, total: diff, adjustment: true });
    } else {
      lines = [{ ...base, id: uid(), product: `Shopping at ${storeName || 'store'}`, category: fd.get('category'), qty: 1, unit: 'bill', unitPrice: total, total: round2(total) }];
    }
    S.expenses.push(...lines);
    S.receipts.push({ id: rid, storeName, storeId, date: base.date, total: round2(total), currency: base.currency, imageId, itemCount: lines.length, fingerprint: ReceiptScanner.fingerprint(storeName, base.date, total), createdAt: Date.now() });
    UI.scan = { stage: 'pick' };
    commit(); location.hash = '#dashboard';
    toast(`Receipt saved: ${fmtMoney(total, base.currency)} in ${lines.length} line${lines.length > 1 ? 's' : ''} ✓`);
  },
  list(f, fd) {
    const id = fd.get('id') || uid();
    const prev = S.lists.find(l => l.id === id);
    const tpl = fd.get('template') && S.lists.find(l => l.id === fd.get('template'));
    upsert(S.lists, { id, name: fd.get('name'), type: fd.get('type'), currency: fd.get('currency'), budget: num(fd.get('budget')), items: prev?.items || (tpl ? tpl.items.map(i => ({ ...i, id: uid(), done: false, actual: '', recorded: false })) : []), archived: prev?.archived || false, createdAt: prev?.createdAt || Date.now() });
    // newest first
    if (!prev) { S.lists = [S.lists.find(l => l.id === id), ...S.lists.filter(l => l.id !== id)]; }
    UI.activeList = id; closeModal(); commit();
  },
  listItem(f, fd) {
    const l = activeList();
    l.items.push({ id: uid(), name: fd.get('name').trim(), qty: num(fd.get('qty')) || '', unit: fd.get('unit'), est: num(fd.get('est')) || '', done: false, actual: '', category: ReceiptScanner.guessCategory(fd.get('name')) });
    commit(); $('form[data-form=listItem] input[name=name]')?.focus();
  },
  recordList(f, fd) {
    const l = activeList(); const st = store(fd.get('storeId'));
    for (const i of l.items.filter(x => x.done && !x.recorded)) {
      const q = num(i.qty) || 1; const total = i.actual !== '' && i.actual != null ? num(i.actual) : num(i.est) * q;
      if (!total) continue;
      const last = lastPriceHint(i.name, l.currency);
      S.expenses.push({ id: uid(), date: fd.get('date'), product: i.name, category: last?.category || i.category || 'groceries', qty: q, unit: i.unit || 'pcs', unitPrice: round2(total / q), total: round2(total), currency: l.currency, storeId: st?.id || '', storeName: st?.name || '', address: st?.address || '', lat: st?.lat ?? '', lng: st?.lng ?? '', memberId: fd.get('memberId'), payment: fd.get('payment'), notes: 'From list: ' + l.name, listId: l.id, createdAt: Date.now() });
      i.recorded = true;
    }
    closeModal(); commit(); toast('Bought items recorded as expenses ✓');
  },
  store(f, fd) {
    upsert(S.stores, { id: fd.get('id') || uid(), name: fd.get('name').trim(), address: fd.get('address'), lat: fd.get('lat') === '' ? '' : num(fd.get('lat')), lng: fd.get('lng') === '' ? '' : num(fd.get('lng')), notes: fd.get('notes') });
    closeModal(); commit(); toast('Store saved');
  },
  income(f, fd) {
    upsert(S.incomes, { id: fd.get('id') || uid(), source: fd.get('source'), amount: num(fd.get('amount')), currency: fd.get('currency'), month: fd.get('month'), recurring: !!fd.get('recurring'), memberId: fd.get('memberId'), notes: fd.get('notes') });
    closeModal(); commit(); toast('Income saved');
  },
  budget(f, fd) {
    const b = budgetFor(rc()); b.monthly = num(fd.get('monthly')); b.savingsTarget = num(fd.get('savingsTarget'));
    b.categories = {}; for (const [k, v] of fd.entries()) if (k.startsWith('cat_') && num(v)) b.categories[k.slice(4)] = num(v);
    commit(); toast('Budget saved');
  },
  bill(f, fd) {
    const id = fd.get('id') || uid(); const prev = S.bills.find(b => b.id === id);
    upsert(S.bills, { id, name: fd.get('name'), amount: num(fd.get('amount')), currency: fd.get('currency'), category: fd.get('category'), day: num(fd.get('day')), payment: fd.get('payment'), lastMonth: prev?.lastMonth || '' });
    closeModal(); commit();
  },
  goal(f, fd) { upsert(S.goals, { id: fd.get('id') || uid(), name: fd.get('name'), target: num(fd.get('target')), saved: num(fd.get('saved')), currency: fd.get('currency') }); closeModal(); commit(); },
  goalAdd(f, fd) { const g = S.goals.find(x => x.id === fd.get('id')); g.saved = round2(num(g.saved) + num(fd.get('amount'))); closeModal(); commit(); toast('Added to goal'); },
  member(f, fd) { upsert(S.members, { id: fd.get('id') || uid(), name: fd.get('name').trim(), role: fd.get('role') }); closeModal(); commit(); },
  settings(f, fd) {
    const newCcy = fd.get('currency');
    if (newCcy !== S.settings.currency) { S.settings.rates = {}; UI.reportCcy = null; }
    S.settings.currency = newCcy; S.settings.weekStart = +fd.get('weekStart'); S.settings.theme = fd.get('theme');
    applyTheme(); commit(); toast('Settings saved');
  },
  rates(f, fd) {
    S.settings.convert = !!fd.get('convert'); S.settings.rates = {};
    for (const [k, v] of fd.entries()) if (k.startsWith('rate_') && num(v) > 0) S.settings.rates[k.slice(5)] = num(v);
    commit(); toast('Exchange rates saved');
  },
  category(f, fd) {
    const name = fd.get('name').trim(); if (!name) return;
    const id = 'c_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Math.random().toString(36).slice(2, 5);
    S.customCategories.push({ id, name, icon: fd.get('icon').trim() || '🏷️', hint: '' }); commit();
  },
  async pin(f, fd) {
    const a = fd.get('pin'), b = fd.get('pin2');
    if (a !== b) return toast('The two PINs do not match', 'bad');
    const salt = uid(); S.settings.pinSalt = salt; S.settings.pinHash = await hashPin(a, salt);
    closeModal(); commit(); toast('PIN set 🔒');
  }
};

/* =====================================================================
   CSV / backup
   ===================================================================== */
function csvRow(arr) { return arr.map(v => { const s = String(v ?? ''); return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) ? '"' + (/^[=+\-@]/.test(s) && isNaN(Number(s)) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; }).join(','); }
function exportExpensesCsv(list, label) {
  const head = ['Date', 'Product', 'Category', 'Quantity', 'Unit', 'Unit price', 'Total', 'Currency', 'Store', 'Address', 'Latitude', 'Longitude', 'Family member', 'Payment method', 'Receipt', 'Notes'];
  const rows = [...list].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, e.product, cat(e.category).name, e.qty, e.unit, e.unitPrice, e.total, e.currency, storeLabel(e), e.address, e.lat, e.lng, member(e.memberId)?.name, e.payment, e.receiptId ? 'Yes' : '', e.notes]);
  download(`family-wallet-expenses-${label}.csv`, '﻿' + [head, ...rows].map(csvRow).join('\r\n'), 'text/csv');
  toast(`${rows.length} expenses exported`);
}
async function doBackup(withImages) {
  const payload = { app: 'my-family-wallet', version: APP_VERSION, exportedAt: new Date().toISOString(), state: S };
  if (withImages) payload.images = await DB.allImages();
  download(`my-family-wallet-backup-${today()}.json`, JSON.stringify(payload), 'application/json');
  S.settings.lastBackup = Date.now(); commit(); toast('Backup downloaded — keep it somewhere safe');
}
async function restoreBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch { return toast('That file is not a valid backup', 'bad'); }
  if (data?.app !== 'my-family-wallet' || !data.state) return toast('That file is not a My Family Wallet backup', 'bad');
  openModal(`<h3>Restore backup</h3><p>Backup from <b>${esc(new Date(data.exportedAt).toLocaleString())}</b> with ${data.state.expenses?.length || 0} expenses.</p>
    <p><b>Merge</b> adds records you don't have yet (use this to combine another family member's phone).<br><b>Replace</b> wipes this device and uses the backup instead.</p>
    <div class="row-end"><button class="btn ghost" data-act="closeModal">Cancel</button><button class="btn ghost danger" id="rsReplace">Replace</button><button class="btn" id="rsMerge">Merge</button></div>`);
  const imgs = data.images || {};
  $('#rsMerge').onclick = async () => {
    let added = 0;
    for (const k of ['expenses', 'incomes', 'lists', 'stores', 'members', 'receipts', 'goals', 'bills', 'customCategories']) {
      const have = new Set((S[k] || []).map(x => x.id));
      for (const x of data.state[k] || []) if (!have.has(x.id)) { S[k].push(x); added++; }
    }
    for (const [code, b] of Object.entries(data.state.budgets || {})) if (!S.budgets[code]) S.budgets[code] = b;
    for (const [id, url] of Object.entries(imgs)) await DB.putImage(id, url);
    closeModal(); commit(); toast(`Merged: ${added} new records added`);
  };
  $('#rsReplace').onclick = async () => {
    closeModal();
    if (!(await confirmBox('Replace everything on this device with the backup?', 'Replace'))) return;
    S = Object.assign(defaultState(), data.state); S.settings = Object.assign(defaultState().settings, data.state.settings);
    for (const [id, url] of Object.entries(imgs)) await DB.putImage(id, url);
    await DB.set('state', S); applyTheme(); render(); toast('Backup restored');
  };
}

/* =====================================================================
   PIN lock
   ===================================================================== */
async function hashPin(pin, salt) {
  if (!crypto?.subtle) return 'plain:' + btoa(salt + pin);
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pin + ':mfw'));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
function showLock() {
  const lock = $('#lock'); lock.hidden = false; document.body.classList.add('locked');
  const inp = $('#lockPin'); inp.value = ''; $('#lockMsg').textContent = '';
  setTimeout(() => inp.focus(), 50);
}
async function tryUnlock(e) {
  e.preventDefault();
  const inp = $('#lockPin');
  if (await hashPin(inp.value, S.settings.pinSalt) === S.settings.pinHash) {
    $('#lock').hidden = true; document.body.classList.remove('locked'); inp.value = '';
  } else { $('#lockMsg').textContent = 'Wrong PIN'; inp.value = ''; navigator.vibrate?.(150); }
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (S.settings.pinHash && hiddenAt && Date.now() - hiddenAt > 2 * 60 * 1000) showLock();
});

/* =====================================================================
   Sample data
   ===================================================================== */
function loadSampleData() {
  const c = 'BDT';
  const mem = [{ id: uid(), name: 'Dad', role: 'Family administrator' }, { id: uid(), name: 'Mum', role: 'Spouse' }, { id: uid(), name: 'Rafi', role: 'Child' }];
  const st = [
    { id: uid(), name: 'Supermarket A', address: 'Dhanmondi, Dhaka', lat: 23.7465, lng: 90.3760, notes: 'Sample' },
    { id: uid(), name: 'Supermarket B', address: 'Gulshan, Dhaka', lat: 23.7925, lng: 90.4078, notes: 'Sample' },
    { id: uid(), name: 'Local Bazar', address: 'Mohammadpur, Dhaka', lat: 23.7590, lng: 90.3580, notes: 'Sample' }
  ];
  S.members.push(...mem); S.stores.push(...st);
  const products = [
    ['Miniket rice', 'groceries', 5, 'kg', [130, 125, 118]], ['Soybean oil', 'groceries', 2, 'l', [190, 185, 192]], ['Eggs', 'dairy', 12, 'pcs', [15, 14.5, 13.5]],
    ['Milk', 'dairy', 4, 'l', [100, 98, 95]], ['Chicken', 'meat', 2, 'kg', [300, 290, 280]], ['Potato', 'produce', 3, 'kg', [45, 50, 40]],
    ['Onion', 'produce', 2, 'kg', [90, 95, 85]], ['Detergent', 'household', 1, 'kg', [210, 205, 215]], ['Lentils (dal)', 'groceries', 2, 'kg', [140, 135, 130]]
  ];
  const mk0 = curMonth();
  for (let mOff = -5; mOff <= 0; mOff++) {
    const mk = addMonths(mk0, mOff); const infl = 1 + (mOff + 5) * 0.012;
    const lastDay = mOff === 0 ? Math.min(+today().slice(8), 28) : 28;
    for (let w = 0; w < 4; w++) {
      const day = Math.min(lastDay, 2 + w * 7); if (day > lastDay) continue;
      const si = (w + mOff + 6) % 3; const s = st[si];
      for (const [name, catId, q, unit, prices] of products) {
        if ((w + name.length) % 3 === 0 && unit !== 'pcs') continue;
        const up = round2(prices[si] * infl);
        S.expenses.push({ id: uid(), date: `${mk}-${pad(day)}`, product: name, category: catId, qty: q, unit, unitPrice: up, total: round2(up * q), currency: c, storeId: s.id, storeName: s.name, address: s.address, lat: s.lat, lng: s.lng, memberId: mem[w % 2].id, payment: w % 2 ? 'Mobile payment' : 'Cash', notes: 'Sample data', createdAt: Date.now() });
      }
    }
    const fixed = [['House rent', 'housing', 45000, 1], ['Electricity bill', 'utilities', 3200, 8], ['Internet', 'utilities', 1500, 8], ['Gas bill', 'utilities', 1080, 9], ['School fees', 'education', 12000, 10], ['Fuel', 'transport', 6000, 12], ['Doctor visit', 'healthcare', 1500, 15], ['Restaurant dinner', 'dining', 3500, 20], ['Clothes', 'clothing', 4000, 18]];
    for (const [name, catId, amt, day] of fixed) {
      if (day > lastDay) continue;
      const a = round2(amt * (1 + ((mOff * 7 + day) % 5 - 2) * 0.03));
      S.expenses.push({ id: uid(), date: `${mk}-${pad(day)}`, product: name, category: catId, qty: 1, unit: 'bill', unitPrice: a, total: a, currency: c, storeId: '', storeName: '', memberId: mem[0].id, payment: 'Bank transfer', notes: 'Sample data', createdAt: Date.now() });
    }
  }
  S.incomes.push({ id: uid(), source: 'Salary', amount: 120000, currency: c, month: addMonths(mk0, -5), recurring: true, memberId: mem[0].id, notes: 'Sample' });
  S.incomes.push({ id: uid(), source: 'Business income', amount: 30000, currency: c, month: addMonths(mk0, -5), recurring: true, memberId: mem[1].id, notes: 'Sample' });
  S.budgets[c] = { monthly: 120000, savingsTarget: 30000, categories: { groceries: 15000, dining: 4000, utilities: 6500 } };
  S.bills.push({ id: uid(), name: 'House rent', amount: 45000, currency: c, category: 'housing', day: 1, payment: 'Bank transfer', lastMonth: mk0 });
  S.goals.push({ id: uid(), name: 'Emergency fund', target: 300000, saved: 85000, currency: c });
  S.lists.unshift({ id: uid(), name: 'Weekly shopping', type: 'weekly', currency: c, budget: 5000, archived: false, createdAt: Date.now(), items: [
    { id: uid(), name: 'Miniket rice', qty: 5, unit: 'kg', est: 130, done: false, actual: '' }, { id: uid(), name: 'Milk', qty: 4, unit: 'l', est: 100, done: false, actual: '' },
    { id: uid(), name: 'Eggs', qty: 12, unit: 'pcs', est: 15, done: false, actual: '' }, { id: uid(), name: 'Chicken', qty: 2, unit: 'kg', est: 300, done: false, actual: '' },
    { id: uid(), name: 'Vegetables', qty: 1, unit: 'pack', est: 800, done: false, actual: '' }, { id: uid(), name: 'Fruits', qty: 1, unit: 'pack', est: 700, done: false, actual: '' },
    { id: uid(), name: 'Soybean oil', qty: 2, unit: 'l', est: 190, done: false, actual: '' }, { id: uid(), name: 'Household cleaning products', qty: 1, unit: 'pack', est: 500, done: false, actual: '' }] });
}

/* =====================================================================
   Theme, tooltips, events, boot
   ===================================================================== */
function applyTheme() {
  const t = S.settings.theme;
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name=theme-color]')?.setAttribute('content', dark ? '#0c2a18' : '#14532d');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (S.settings.theme === 'auto') applyTheme(); });

const tip = () => $('#tip');
function showTip(el, x, y) {
  const t = tip(); t.textContent = el.dataset.tip; t.hidden = false;
  const w = t.offsetWidth; t.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)) + 'px'; t.style.top = (y - 44 + window.scrollY) + 'px';
}
document.addEventListener('pointerover', e => { const el = e.target.closest?.('[data-tip]'); if (el && e.pointerType === 'mouse') showTip(el, e.clientX, e.clientY); });
document.addEventListener('pointermove', e => { const el = e.target.closest?.('[data-tip]'); if (el && e.pointerType === 'mouse') showTip(el, e.clientX, e.clientY); else if (e.pointerType === 'mouse') tip().hidden = true; });

document.addEventListener('click', e => {
  const tipEl = e.target.closest('[data-tip]');
  if (tipEl && !e.target.closest('[data-act]')) { showTip(tipEl, e.clientX, e.clientY); clearTimeout(showTip._t); showTip._t = setTimeout(() => tip().hidden = true, 2500); }
  const a = e.target.closest('[data-act]');
  if (!a || a.disabled) return;
  if (e.target.closest('input,select,label.check-item') && a.tagName === 'LI') return;
  const fn = ACT[a.dataset.act]; if (!fn) return;
  e.preventDefault(); fn(a, e);
});
document.addEventListener('change', e => { const el = e.target.closest('[data-change]'); if (el) ACTCHANGE[el.dataset.change]?.(el, e); if (e.target.name === 'unit') e.target.dataset.touched = '1'; });
document.addEventListener('input', e => { const el = e.target.closest('[data-input]'); if (el) ACTINPUT[el.dataset.input]?.(el, e); });
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const h = FORMS[f.dataset.form]; if (h) Promise.resolve(h(f, new FormData(f), e.submitter)).catch(err => { console.error(err); toast(err.message, 'bad'); });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
window.addEventListener('hashchange', () => { closeModal(); if (route().name !== 'shopping') UI.activeList = null; render(); });
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.MFW_installPrompt = e; });
window.MFW = { calc: calcSavings };

async function boot() {
  await DB.open();
  try {
    const saved = await DB.get('state');
    if (saved) { S = Object.assign(defaultState(), saved); S.settings = Object.assign(defaultState().settings, saved.settings || {}); }
  } catch (err) { console.error(err); toast('Could not load saved data', 'bad'); }
  applyTheme();
  $('#lockForm').addEventListener('submit', tryUnlock);
  $('#lockForgot').addEventListener('click', ACT.eraseAll);
  if (S.settings.pinHash) showLock();
  render();
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('App updated — reopen to use the new version'); });
      });
    }).catch(err => console.warn('SW registration failed', err));
  }
}
boot();
