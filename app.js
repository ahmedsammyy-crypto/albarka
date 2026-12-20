'use strict';
/* ============================================================
   البركة — نظام إدارة المحل (كاشير / مخزن / مصاريف / أجل / فواتير)
   ============================================================ */
(function () {
const CFG = window.APP_CONFIG || {};
const FB_OK = !!(CFG.firebase && CFG.firebase.apiKey && !/^(PUT_|YOUR_)/i.test(CFG.firebase.apiKey));
const COLS = ['products', 'sales', 'expenses', 'customers', 'payments', 'logs'];
const S = { products: [], sales: [], expenses: [], customers: [], payments: [], logs: [], settings: {} };
const DEF = {
  shop: 'البركة', sub: 'زيتون وزيت زيتون', phone: '', addr: '',
  note: 'شكراً لتعاملكم معنا .. البركة في الرزق', thermal: '80', autoPrint: 'none'
};
const cfg = () => Object.assign({}, DEF, S.settings || {}, { shop: DEF.shop, sub: DEF.sub });

/* ---------- أدوات عامة ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const num = v => { const n = parseFloat(String(v).replace(/,/g, '.')); return isFinite(n) ? n : 0; };
const fmt = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = n => fmt(n) + ' ج.م';
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fkey = k => k.split('-').reverse().join('/');
const fd = ts => fkey(dkey(new Date(ts)));
const ft = ts => { const d = new Date(ts); let h = d.getHours(); const m = h >= 12 ? 'م' : 'ص'; h = h % 12 || 12; return `${h}:${pad(d.getMinutes())} ${m}`; };
const AR_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const abs = p => new URL(p, location.href).href;
const retTotal = v => (v.returns || []).reduce((a, r) => a + r.value, 0);
const qLabel = (q, u) => { q = Math.round((+q || 0) * 1000) / 1000; return (u === 'كجم' && q < 1) ? `${fmt(q * 1000)} جم` : `${fmt(q)} ${u || ''}`.trim(); };
const isKg = p => !!p && p.unit === 'كجم';
const payName = v => v.due > 0.001 ? (v.paid > 0 ? `جزئي (المدفوع ${(v.payType || 'cash') === 'electronic' ? 'إلكترونياً' : 'نقداً'})` : 'أجل') : ((v.payType || 'cash') === 'electronic' ? 'دفع إلكتروني' : 'نقدي');

function rangeFn(r) {
  const now = new Date(), t = dkey(now);
  if (r === 'today') return k => k === t;
  if (r === 'week') { const s = new Date(now); s.setDate(s.getDate() - 6); const sk = dkey(s); return k => k >= sk && k <= t; }
  if (r === 'month') { const p = t.slice(0, 7); return k => k.startsWith(p); }
  return () => true;
}
const RNG = [['today', 'اليوم'], ['week', 'آخر 7 أيام'], ['month', 'الشهر'], ['all', 'الكل']];
const chipsH = (arr, cur, act) => arr.map(([v, l]) => `<button class="chip ${v === cur ? 'on' : ''}" data-act="${act}" data-v="${esc(v)}">${esc(l)}</button>`).join('');

const I = {
  store: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/>',
  pos: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-6h16v6h-3"/><path d="M7 14h10v7H7z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 13l4 4L19 7"/>',
  logout: '<path d="M9 21H5V3h4M16 17l5-5-5-5M21 12H9"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  up: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
  cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.01"/>'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${I[n] || ''}</svg>`;

function toast(msg, type) {
  const t = document.createElement('div');
  t.className = 'toast ' + (type || ''); t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), type === 'err' ? 4200 : 2400);
}

function modal(html, opt) {
  const w = (opt && opt.w) || 560;
  const b = document.createElement('div');
  b.className = 'mback';
  b.innerHTML = `<div class="modal glass" style="max-width:${w}px">${html}</div>`;
  const close = () => { b.classList.remove('on'); setTimeout(() => b.remove(), 190); };
  b.addEventListener('mousedown', e => { if (e.target === b) close(); });
  b.close = close;
  document.body.appendChild(b);
  requestAnimationFrame(() => b.classList.add('on'));
  return b;
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { const m = $$('.mback').pop(); if (m) m.close(); }
});

/* ---------- طبقة البيانات (Firebase أو محلي) ---------- */
const DB = { mode: FB_OK ? 'firebase' : 'local', fs: null, auth: null, started: false };
function lsLoad() {
  try {
    const j = JSON.parse(localStorage.getItem('albarakah_db') || '{}');
    COLS.forEach(c => { S[c] = j[c] || []; });
    S.settings = j.settings || {};
  } catch (e) { /* تجاهل */ }
}
function lsSave() {
  try { localStorage.setItem('albarakah_db', JSON.stringify(S)); }
  catch (e) { toast('تعذر الحفظ المحلي', 'err'); }
}
function lsApply(o) {
  if (o.col === 'meta') { S.settings = Object.assign({}, S.settings, o.data); return; }
  const a = S[o.col], i = a.findIndex(x => x.id === o.id);
  if (o.op === 'del') { if (i >= 0) a.splice(i, 1); return; }
  if (o.op === 'inc') {
    if (i >= 0) a[i][o.field] = (+a[i][o.field] || 0) + o.by;
    else a.push({ id: o.id, [o.field]: o.by });
    return;
  }
  if (o.op === 'set') { const n = Object.assign({ id: o.id }, o.data); if (i >= 0) a[i] = n; else a.push(n); }
  else { if (i >= 0) Object.assign(a[i], o.data); else a.push(Object.assign({ id: o.id }, o.data)); }
}
function commit(ops) {
  if (DB.mode === 'local') { ops.forEach(lsApply); lsSave(); schedule(); return; }
  const b = DB.fs.batch(), FV = firebase.firestore.FieldValue;
  ops.forEach(o => {
    const ref = DB.fs.collection(o.col).doc(o.id);
    if (o.op === 'set') b.set(ref, o.data);
    else if (o.op === 'merge') b.set(ref, o.data, { merge: true });
    else if (o.op === 'del') b.delete(ref);
    else if (o.op === 'inc') b.set(ref, { [o.field]: FV.increment(o.by) }, { merge: true });
  });
  b.commit().catch(e => { console.error(e); toast('تعذر الحفظ على السيرفر: ' + (e.code || e.message), 'err'); });
}
const logAct = text => commit([{ op: 'set', col: 'logs', id: uid(), data: { ts: Date.now(), text } }]);
function listen() {
  if (DB.started) return; DB.started = true;
  if (DB.mode === 'local') { lsLoad(); schedule(); return; }
  COLS.forEach(c => {
    let q = DB.fs.collection(c);
    if (c === 'sales') q = q.orderBy('ts', 'desc').limit(2000);
    if (c === 'logs') q = q.orderBy('ts', 'desc').limit(100);
    q.onSnapshot(s => { S[c] = s.docs.map(d => Object.assign({ id: d.id }, d.data())); schedule(); },
      e => toast('خطأ في المزامنة: ' + (e.code || ''), 'err'));
  });
  DB.fs.collection('meta').doc('settings').onSnapshot(d => { S.settings = d.exists ? d.data() : {}; schedule(); });
}

/* ---------- الباسورد ---------- */
async function sha(s) {
  if (!(window.crypto && crypto.subtle)) throw new Error('nosubtle');
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
let unlockUntil = 0;
const unlocked = () => Date.now() < unlockUntil;
function requirePass() {
  return new Promise(res => {
    if (unlocked()) return res(true);
    const m = modal(`
      <h3>${ic('lock')} تأكيد كلمة المرور</h3>
      <p class="muted" style="margin-top:-6px">التعديل في المخزن أو المرتجعات يحتاج كلمة المرور. بعد إدخالها يفضل مفتوح ${CFG.unlockMinutes || 10} دقايق.</p>
      <input id="pp" class="in" type="password" inputmode="numeric" autocomplete="off" placeholder="كلمة المرور" style="text-align:center;font-size:20px;letter-spacing:6px">
      <div id="pe" class="err" hidden style="margin-top:10px">كلمة المرور غير صحيحة</div>
      <div class="mfoot"><button class="btn" id="pc">إلغاء</button><button class="btn pri" id="po">تأكيد</button></div>`, { w: 400 });
    let done = false;
    const fin = v => { if (done) return; done = true; m.close(); res(v); };
    const inp = $('#pp', m); setTimeout(() => inp.focus(), 60);
    const go = async () => {
      let ok = false;
      try { ok = (await sha(inp.value)) === CFG.passHash; } catch (e) { ok = false; }
      if (ok) { unlockUntil = Date.now() + (CFG.unlockMinutes || 10) * 60000; tickLock(); fin(true); }
      else { $('#pe', m).hidden = false; inp.value = ''; inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); inp.focus(); }
    };
    $('#po', m).onclick = go; $('#pc', m).onclick = () => fin(false);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    const mo = new MutationObserver(() => { if (!document.body.contains(m)) { mo.disconnect(); fin(false); } });
    mo.observe(document.body, { childList: true });
  });
}
function tickLock() {
  const c = $('#lockchip'); if (!c) return;
  if (unlocked()) {
    const left = Math.max(0, unlockUntil - Date.now()), mm = Math.floor(left / 60000), ss = Math.floor(left % 60000 / 1000);
    c.innerHTML = `${ic('unlock')}<span>مفتوح ${mm}:${pad(ss)}</span>`; c.style.background = 'rgba(79,209,139,.3)';
  } else { c.innerHTML = `${ic('lock')}<span>مقفول</span>`; c.style.background = ''; }
}

/* ---------- الطباعة ---------- */
function printHTML(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  const d = f.contentWindow.document; d.open(); d.write(html); d.close();
  let fired = false;
  const go = () => { if (fired) return; fired = true; try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { /* */ } setTimeout(() => f.remove(), 90000); };
  const imgs = [...d.images]; let n = imgs.length;
  if (!n) return setTimeout(go, 200);
  imgs.forEach(im => { if (im.complete) { if (--n === 0) go(); } else im.onload = im.onerror = () => { if (--n === 0) go(); }; });
  setTimeout(go, 2500);
}
function invA4(v) {
  const c = cfg(), ret = retTotal(v);
  const rows = v.items.map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.name)}</td><td>${esc(qLabel(it.qty, it.unit))}</td><td>${fmt(it.price)}${it.unit === 'كجم' ? ' /كجم' : ''}</td><td>${fmt(it.qty * it.price)}</td></tr>`).join('');
  const rrows = (v.returns || []).map(r => `<tr><td colspan="4">مرتجع بتاريخ ${fd(r.ts)}</td><td>- ${fmt(r.value)}</td></tr>`).join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>فاتورة ${v.no}</title><style>
@page{size:A4;margin:12mm}*{box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#14231a;margin:0;font-size:14px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.hd{display:flex;align-items:center;gap:16px;border-bottom:3px solid #1b5e3b;padding-bottom:12px}
.hd img{width:92px;height:92px;border-radius:50%}.hd h1{margin:0;font-size:30px;color:#1b5e3b}.hd p{margin:2px 0;color:#555}
.meta{display:flex;justify-content:space-between;margin:16px 0;gap:10px}
.meta div{background:#f1f6f2;border-radius:10px;padding:8px 14px;flex:1}.meta b{display:block;color:#1b5e3b;font-size:12px}
table{width:100%;border-collapse:collapse;margin-top:6px}
th{background:#1b5e3b;color:#fff;padding:8px;text-align:right}td{padding:8px;border-bottom:1px solid #dde7df}
tr:nth-child(even) td{background:#f7faf8}
.tot{width:46%;margin:16px 0 0 auto}.tot div{display:flex;justify-content:space-between;padding:5px 0}
.tot .g{font-size:20px;font-weight:700;border-top:2px solid #1b5e3b;margin-top:4px;padding-top:8px;color:#1b5e3b}
.ft{margin-top:30px;text-align:center;color:#555;border-top:1px dashed #aaa;padding-top:10px}
</style></head><body>
<div class="hd"><img src="${abs('logo.png')}"><div><h1>${esc(c.shop)}</h1><p>${esc(c.sub)}</p><p>${esc(c.phone)} ${c.phone && c.addr ? ' | ' : ''} ${esc(c.addr)}</p></div></div>
<div class="meta"><div><b>رقم الفاتورة</b>#${v.no}</div><div><b>التاريخ</b>${fd(v.ts)} - ${ft(v.ts)}</div><div><b>العميل</b>${esc(v.custName || 'عميل نقدي')}</div><div><b>طريقة الدفع</b>${esc(payName(v))}</div></div>
<table><thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>${rows}${rrows}</tbody></table>
<div class="tot">
<div><span>المجموع</span><span>${money(v.subtotal)}</span></div>
${v.discount > 0 ? `<div><span>الخصم</span><span>- ${money(v.discount)}</span></div>` : ''}
${ret > 0 ? `<div><span>المرتجع</span><span>- ${money(ret)}</span></div>` : ''}
<div class="g"><span>الإجمالي</span><span>${money(v.total - ret)}</span></div>
<div><span>المدفوع</span><span>${money(v.paid)}</span></div>
${v.due > 0 ? `<div><span>المتبقي (أجل)</span><span>${money(v.due)}</span></div>` : ''}
</div>
<div class="ft">${esc(c.note)}</div></body></html>`;
}
function invThermal(v) {
  const c = cfg(), ret = retTotal(v), w = c.thermal === '58' ? '48mm' : '72mm', ps = c.thermal === '58' ? '58mm' : '80mm';
  const rows = v.items.map(it => `<div class="it"><b>${esc(it.name)}</b><div class="r"><span>${esc(qLabel(it.qty, it.unit))} × ${fmt(it.price)}${it.unit === 'كجم' ? '/كجم' : ''}</span><span>${fmt(it.qty * it.price)}</span></div></div>`).join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>فاتورة ${v.no}</title><style>
@page{size:${ps} auto;margin:0}*{box-sizing:border-box}
body{margin:0 auto;width:${w};padding:3mm 0 10mm;font-family:Tahoma,Arial,sans-serif;font-size:12px;color:#000;line-height:1.35}
.c{text-align:center}img{width:24mm;height:24mm;filter:grayscale(1) contrast(1.6)}
h1{font-size:18px;margin:2px 0}hr{border:0;border-top:1px dashed #000;margin:6px 0}
.r{display:flex;justify-content:space-between;gap:6px}.it{margin-bottom:4px}
.t{font-size:15px;font-weight:700}
</style></head><body>
<div class="c"><img src="${abs('icon-192.png')}"><h1>${esc(c.shop)}</h1><div>${esc(c.sub)}</div>${c.phone ? `<div>${esc(c.phone)}</div>` : ''}${c.addr ? `<div>${esc(c.addr)}</div>` : ''}</div>
<hr><div class="r"><span>فاتورة #${v.no}</span><span>${fd(v.ts)} ${ft(v.ts)}</span></div>
${v.custName ? `<div>العميل: ${esc(v.custName)}</div>` : ''}<div>الدفع: ${esc(payName(v))}</div><hr>${rows}<hr>
<div class="r"><span>المجموع</span><span>${fmt(v.subtotal)}</span></div>
${v.discount > 0 ? `<div class="r"><span>الخصم</span><span>- ${fmt(v.discount)}</span></div>` : ''}
${ret > 0 ? `<div class="r"><span>المرتجع</span><span>- ${fmt(ret)}</span></div>` : ''}
<div class="r t"><span>الإجمالي</span><span>${fmt(v.total - ret)} ج.م</span></div>
<div class="r"><span>المدفوع</span><span>${fmt(v.paid)}</span></div>
${v.due > 0 ? `<div class="r t"><span>المتبقي</span><span>${fmt(v.due)}</span></div>` : ''}
<hr><div class="c">${esc(c.note)}</div></body></html>`;
}
function stmtA4(cu) {
  const c = cfg(); let bal = cu.opening || 0;
  const mv = [];
  S.sales.filter(v => v.custId === cu.id && v.due > 0).forEach(v => mv.push({ ts: v.ts, t: `فاتورة #${v.no}`, d: v.due, c: 0 }));
  S.sales.filter(v => v.custId === cu.id).forEach(v => (v.returns || []).forEach(r => { if (r.debtCut > 0) mv.push({ ts: r.ts, t: `مرتجع فاتورة #${v.no}`, d: 0, c: r.debtCut }); }));
  S.payments.filter(p => p.custId === cu.id).forEach(p => mv.push({ ts: p.ts, t: 'دفعة' + (p.note ? ' - ' + p.note : ''), d: 0, c: p.amount }));
  mv.sort((a, b) => a.ts - b.ts);
  const rows = (cu.opening ? `<tr><td>-</td><td>رصيد افتتاحي</td><td>${fmt(cu.opening)}</td><td></td><td>${fmt(bal)}</td></tr>` : '') +
    mv.map(m => { bal += m.d - m.c; return `<tr><td>${fd(m.ts)}</td><td>${esc(m.t)}</td><td>${m.d ? fmt(m.d) : ''}</td><td>${m.c ? fmt(m.c) : ''}</td><td>${fmt(bal)}</td></tr>`; }).join('');
  return `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>كشف حساب ${esc(cu.name)}</title><style>
@page{size:A4;margin:12mm}body{font-family:'Segoe UI',Tahoma,Arial,sans-serif;color:#14231a;font-size:14px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1{color:#1b5e3b;margin:0}table{width:100%;border-collapse:collapse;margin-top:14px}
th{background:#1b5e3b;color:#fff;padding:8px;text-align:right}td{padding:8px;border-bottom:1px solid #dde7df}
.b{margin-top:16px;font-size:20px;font-weight:700;color:#1b5e3b}</style></head><body>
<h1>${esc(c.shop)} — كشف حساب</h1><p>العميل: <b>${esc(cu.name)}</b> ${cu.phone ? ' | ' + esc(cu.phone) : ''}<br>التاريخ: ${fd(Date.now())}</p>
<table><thead><tr><th>التاريخ</th><th>البيان</th><th>مدين</th><th>دائن</th><th>الرصيد</th></tr></thead><tbody>${rows}</tbody></table>
<div class="b">الرصيد المستحق: ${money(cu.balance || 0)}</div></body></html>`;
}

/* ---------- الحالة ---------- */
let page = 'shop', dashR = 'today', exR = 'month', invR = 'today';
let stQ = '', stCat = 'الكل', stLow = false, invQ = '', crQ = '';
let cart = [], posQ = '', posCat = 'الكل', posCust = '', posDisc = '', posMethod = 'cash', posPaid = '', posPartPay = 'cash';
const NAV = [['shop', 'المحل', 'store'], ['pos', 'الكاشير', 'pos'], ['stock', 'المخزن', 'box'], ['exp', 'المصاريف', 'wallet'], ['credit', 'الأجل', 'users'], ['inv', 'الفواتير', 'receipt']];
const EXP_CATS = ['إيجار', 'كهرباء ومياه', 'مرتبات', 'نقل ومواصلات', 'مشتريات بضاعة', 'صيانة', 'تغليف وأكياس', 'أخرى'];
const UNITS = ['كجم', 'قطعة', 'عبوة', 'برطمان', 'لتر', 'علبة', 'كيس'];
const prodOf = id => S.products.find(p => p.id === id);
const custOf = id => S.customers.find(c => c.id === id);

/* ---------- المقاييس ---------- */
function metrics(rf) {
  let gross = 0, ret = 0, cogs = 0, paidC = 0, paidE = 0, refC = 0, refE = 0, n = 0;
  S.sales.forEach(v => {
    if (rf(v.date)) {
      n++; gross += v.total;
      if ((v.payType || 'cash') === 'electronic') paidE += v.paid; else paidC += v.paid;
      v.items.forEach(it => { cogs += (it.cost || 0) * it.qty; });
    }
    (v.returns || []).forEach(r => {
      if (rf(r.date)) {
        ret += r.value; cogs -= r.cost || 0;
        if ((r.refundType || 'cash') === 'electronic') refE += r.cashRefund || 0; else refC += r.cashRefund || 0;
      }
    });
  });
  const exp = S.expenses.filter(e => rf(e.date)).reduce((a, e) => a + e.amount, 0);
  const payC = S.payments.filter(p => rf(p.date) && p.type !== 'electronic').reduce((a, p) => a + p.amount, 0);
  const payE = S.payments.filter(p => rf(p.date) && p.type === 'electronic').reduce((a, p) => a + p.amount, 0);
  const net = gross - ret, gp = net - cogs;
  return { n, gross, ret, net, cogs, gp, exp, profit: gp - exp, cash: paidC + payC - refC - exp, elec: paidE + payE - refE, pay: payC + payE };
}

/* ---------- الصفحات ---------- */
function pgShop() {
  const rf = rangeFn(dashR), m = metrics(rf);
  const debts = S.customers.reduce((a, c) => a + Math.max(0, c.balance || 0), 0);
  const sv = S.products.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0);
  const low = S.products.filter(p => (p.stock || 0) <= (p.min || 0)).sort((a, b) => a.stock - b.stock);
  const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = dkey(d); days.push({ k, l: AR_DAYS[d.getDay()], v: metrics(x => x === k).net, t: i === 0 }); }
  const mx = Math.max(1, ...days.map(d => d.v));
  const tp = {};
  S.sales.forEach(v => { if (rf(v.date)) v.items.forEach(it => { const t = tp[it.pid || it.name] || (tp[it.pid || it.name] = { name: it.name, q: 0, r: 0, u: it.unit }); t.q += it.qty; t.r += it.qty * it.price; }); });
  const top = Object.values(tp).sort((a, b) => b.r - a.r).slice(0, 5);
  const recent = [...S.sales].sort((a, b) => b.ts - a.ts).slice(0, 6);
  return `
  <div class="pghead"><h2>المحل</h2><div class="chips">${chipsH(RNG.slice(0, 3), dashR, 'dashR')}</div></div>
  <div class="stats">
    <div class="glass stat hl"><div class="k">${ic('chart')} صافي المبيعات</div><div class="v">${fmt(m.net)}<small>ج.م</small></div><div class="s">${m.n} فاتورة${m.ret ? ' • مرتجع ' + fmt(m.ret) : ''}</div></div>
    <div class="glass stat"><div class="k">${ic('up')} صافي الربح</div><div class="v" style="color:${m.profit < 0 ? 'var(--red)' : 'var(--ac)'}">${fmt(m.profit)}<small>ج.م</small></div><div class="s">مجمل الربح ${fmt(m.gp)} − مصاريف</div></div>
    <div class="glass stat"><div class="k">${ic('wallet')} المصاريف</div><div class="v">${fmt(m.exp)}<small>ج.م</small></div><div class="s">خلال الفترة</div></div>
    <div class="glass stat"><div class="k">${ic('cash')} خزنة الدرج (نقدي)</div><div class="v">${fmt(m.cash)}<small>ج.م</small></div><div class="s">مبيعات نقدية + تسديدات نقدية − مصاريف</div></div>
    <div class="glass stat"><div class="k">${ic('cash')} خزنة الإلكتروني</div><div class="v">${fmt(m.elec)}<small>ج.م</small></div><div class="s">محافظ وإنستا باي (منفصل عن الدرج)</div></div>
    <div class="glass stat warn"><div class="k">${ic('users')} مستحقات الأجل</div><div class="v">${fmt(debts)}<small>ج.م</small></div><div class="s">${S.customers.filter(c => c.balance > 0).length} عميل عليهم رصيد</div></div>
    <div class="glass stat"><div class="k">${ic('box')} قيمة المخزون</div><div class="v">${fmt(sv)}<small>ج.م</small></div><div class="s">${S.products.length} صنف بسعر التكلفة</div></div>
    <div class="glass stat hl"><div class="k">${ic('wallet')} إجمالي الخزنة</div><div class="v">${fmt(m.cash + m.elec)}<small>ج.م</small></div><div class="s">الدرج ${fmt(m.cash)} + إلكتروني ${fmt(m.elec)}</div></div>
  </div>
  <div class="grid2">
    <div class="glass card"><h3>${ic('chart')} مبيعات آخر 7 أيام</h3>
      <div class="bars">${days.map(d => `<div class="bcol ${d.t ? 'today' : ''}"><span class="bv">${d.v ? fmt(d.v) : ''}</span><div class="bb" style="height:${Math.max(2, d.v / mx * 100)}%"></div><span class="bl">${d.l}</span></div>`).join('')}</div></div>
    <div class="glass card"><h3>${ic('alert')} تنبيهات المخزون ${low.length ? `<span class="badge r">${low.length}</span>` : ''}</h3>
      <div class="list">${low.length ? low.slice(0, 7).map(p => `<div class="li"><span class="n">${esc(p.name)}</span><span class="badge ${p.stock <= 0 ? 'r' : 'y'}">${p.stock <= 0 ? 'نفد' : fmt(p.stock) + ' ' + esc(p.unit || '')}</span></div>`).join('') : '<div class="empty">المخزون تمام ✔</div>'}</div></div>
  </div>
  <div class="grid2b">
    <div class="glass card"><h3>${ic('up')} الأكثر مبيعاً</h3><div class="list">${top.length ? top.map(t => `<div class="li"><span class="n">${esc(t.name)}</span><span class="muted">${fmt(t.q)} ${esc(t.u || '')}</span><b>${money(t.r)}</b></div>`).join('') : '<div class="empty">لا توجد مبيعات في هذه الفترة</div>'}</div></div>
    <div class="glass card"><h3>${ic('receipt')} آخر الفواتير</h3><div class="list">${recent.length ? recent.map(v => `<div class="li click" data-act="invView" data-id="${v.id}"><span class="badge">#${v.no}</span><span class="n">${esc(v.custName || 'عميل نقدي')}</span><span class="muted">${ft(v.ts)}</span><b>${money(v.total - retTotal(v))}</b></div>`).join('') : '<div class="empty">لا توجد فواتير بعد</div>'}</div></div>
  </div>`;
}

/* ----- الكاشير ----- */
function pgPos() {
  return `
  <div class="pos">
    <section class="glass pcol">
      <div class="sbox">${ic('search')}<input id="posQ" class="in" data-in="posQ" placeholder="ابحث باسم المنتج أو الباركود…" autocomplete="off"></div>
      <div id="poscats" class="chips"></div>
      <div id="pgrid" class="pgrid"></div>
    </section>
    <aside id="cart" class="glass cart">
      <div class="chead"><b style="font-size:18px">السلة</b><span id="cn" class="badge g">0</span><span class="sp"></span>
        <button class="btn sm" data-act="cartClear">${ic('trash')} تفريغ</button>
        <button class="btn sm cclose" data-act="cartToggle">${ic('x')}</button></div>
      <div id="clines" class="clines"></div>
      <div class="cfoot">
        <div class="row2"><select id="posCust" class="in" data-in="posCust"></select><button class="btn sm" data-act="newCust" title="عميل جديد">${ic('plus')}</button></div>
        <div class="row2"><label>خصم</label><input id="posDisc" class="in" data-in="posDisc" type="number" min="0" step="any" inputmode="decimal" placeholder="0"></div>
        <div class="seg" id="posMethod"><button data-act="method" data-v="cash">نقدي</button><button data-act="method" data-v="electronic">إلكتروني</button><button data-act="method" data-v="partial">جزئي</button><button data-act="method" data-v="credit">أجل</button></div>
        <div id="paidRow" class="row2" hidden><label>المدفوع</label><input id="posPaid" class="in" data-in="posPaid" type="number" min="0" step="any" inputmode="decimal" placeholder="0"><select id="posPartPay" class="in" data-in="posPartPay" style="width:112px"><option value="cash">نقداً</option><option value="electronic">إلكتروني</option></select></div>
        <div class="sum"><div><span>المجموع</span><span id="tSub"></span></div><div><span>الخصم</span><span id="tDisc"></span></div><div id="tDueRow"><span>المتبقي (أجل)</span><span id="tDue"></span></div><div class="tot"><span>الإجمالي</span><span id="tTotal"></span></div></div>
        <button id="finBtn" class="btn pri big" data-act="finish">${ic('check')} إتمام البيع</button>
      </div>
    </aside>
  </div>
  <button id="cartbar" class="cartbar" data-act="cartToggle"><span id="cbN"></span><span id="cbT"></span></button>`;
}
function posInit() { $('#posQ').value = posQ; $('#posDisc').value = posDisc; $('#posPaid').value = posPaid; posRefresh(); }
function posRefresh() {
  if (!$('#pgrid')) return;
  const cats = ['الكل', ...new Set(S.products.map(p => p.cat || 'أخرى'))];
  if (!cats.includes(posCat)) posCat = 'الكل';
  $('#poscats').innerHTML = chipsH(cats.map(c => [c, c]), posCat, 'posCat');
  const q = posQ.trim().toLowerCase();
  const list = S.products.filter(p => (posCat === 'الكل' || (p.cat || 'أخرى') === posCat) && (!q || p.name.toLowerCase().includes(q) || (p.barcode || '') === q)).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  $('#pgrid').innerHTML = list.length ? list.map(p => `<button class="pcard ${(p.stock || 0) <= 0 ? 'out' : ''} ${(p.stock || 0) <= (p.min || 0) ? 'lowst' : ''}" data-act="cAdd" data-id="${p.id}"><b>${esc(p.name)}</b><span class="pr">${fmt(p.price)} ج.م <small>/ ${esc(p.unit || '')}</small></span><small>${(p.stock || 0) <= 0 ? 'نفد من المخزون' : 'المتاح: ' + fmt(p.stock) + ' ' + esc(p.unit || '')}</small></button>`).join('') : '<div class="empty" style="grid-column:1/-1">لا توجد منتجات. أضف منتجاتك من صفحة المخزن.</div>';
  cart = cart.filter(c => prodOf(c.pid));
  drawCart();
  const sel = $('#posCust');
  sel.innerHTML = '<option value="">عميل نقدي (بدون حساب)</option>' + [...S.customers].sort((a, b) => a.name.localeCompare(b.name, 'ar')).map(c => `<option value="${c.id}">${esc(c.name)}${c.balance > 0 ? ' — عليه ' + fmt(c.balance) : ''}</option>`).join('');
  if (!custOf(posCust)) posCust = '';
  sel.value = posCust;
  $$('#posMethod button').forEach(b => b.classList.toggle('on', b.dataset.v === posMethod));
  $('#paidRow').hidden = posMethod !== 'partial'; $('#posPartPay').value = posPartPay;
  posTotals();
}
function drawCart() {
  const box = $('#clines'); if (!box) return;
  box.innerHTML = cart.length ? cart.map(c => {
    const p = prodOf(c.pid), kg = isKg(p);
    return `<div class="cl"><div class="nm">${esc(p.name)}</div><div class="lt" id="lt_${c.pid}">${fmt(p.price * c.qty)}</div>
      <div class="pu" style="grid-column:1/-1">${fmt(p.price)} ج.م / ${esc(p.unit || '')} • <b id="ql_${c.pid}">${esc(qLabel(c.qty, p.unit))}</b></div>
      ${kg ? `<div class="wchips" style="grid-column:1/-1">${[[0.1, '100 جم'], [0.25, 'ربع'], [0.5, 'نص'], [0.75, '3/4'], [1, '1 كجم']].map(w => `<button class="chip ${Math.abs(c.qty - w[0]) < 1e-9 ? 'on' : ''}" data-act="cSet" data-id="${c.pid}" data-v="${w[0]}">${w[1]}</button>`).join('')}</div>` : ''}
      <div class="qty" style="grid-column:1/-1"><button data-act="cDec" data-id="${c.pid}">${ic('minus')}</button><input class="in" type="number" step="any" min="0" inputmode="decimal" value="${c.qty}" data-in="cQty" data-id="${c.pid}"><button data-act="cInc" data-id="${c.pid}">${ic('plus')}</button><button data-act="cDel" data-id="${c.pid}" style="color:#ffb3a1">${ic('x')}</button></div></div>`;
  }).join('') : '<div class="empty">السلة فاضية<br><small>اضغط على أي منتج لإضافته</small></div>';
}
function cartSub() { return cart.reduce((a, c) => { const p = prodOf(c.pid); return a + (p ? p.price * c.qty : 0); }, 0); }
function posCalc() {
  const sub = cartSub(), disc = Math.min(Math.max(0, num(posDisc)), sub), total = sub - disc;
  const paid = (posMethod === 'cash' || posMethod === 'electronic') ? total : posMethod === 'credit' ? 0 : Math.min(Math.max(0, num(posPaid)), total);
  return { sub, disc, total, paid, due: total - paid };
}
function posTotals() {
  if (!$('#tSub')) return;
  const t = posCalc();
  $('#tSub').textContent = money(t.sub); $('#tDisc').textContent = t.disc ? '- ' + money(t.disc) : '0';
  $('#tTotal').textContent = money(t.total); $('#tDue').textContent = money(t.due);
  $('#tDueRow').hidden = t.due <= 0;
  const n = cart.reduce((a, c) => a + 1, 0);
  $('#cn').textContent = n; $('#cbN').textContent = `السلة (${n})`; $('#cbT').textContent = money(t.total);
  $('#finBtn').disabled = !cart.length;
}
function cartAdd(pid, q) {
  q = q == null ? 1 : q;
  const p = prodOf(pid); if (!p) return;
  const l = cart.find(c => c.pid === pid), nq = Math.round(((l ? l.qty : 0) + q) * 1000) / 1000;
  if (q > 0 && (p.stock || 0) <= 0) { toast('الصنف نفد من المخزون', 'err'); return; }
  if (nq > (p.stock || 0) + 1e-9) { toast(`المتاح من ${p.name}: ${qLabel(p.stock, p.unit)} فقط`, 'err'); return; }
  if (nq <= 0) cart = cart.filter(c => c !== l);
  else if (l) l.qty = nq; else cart.push({ pid, qty: nq });
  drawCart(); posTotals();
}
function weighModal(p) {
  const opts = [[0.1, '100 جم'], [0.25, 'ربع كيلو'], [0.5, 'نص كيلو'], [0.75, '3/4 كيلو'], [1, '1 كيلو'], [2, '2 كيلو']];
  const m = modal(`<h3>${ic('box')} ${esc(p.name)}</h3>
    <p class="muted" style="margin-top:-6px">سعر الكيلو: <b>${money(p.price)}</b> • المتاح: ${esc(qLabel(p.stock, 'كجم'))}</p>
    <div class="wgrid">${opts.map(o => `<button class="btn" data-q="${o[0]}" ${o[0] > (p.stock || 0) + 1e-9 ? 'disabled' : ''} style="flex-direction:column;gap:0;padding:12px"><span>${o[1]}</span><small class="muted">${fmt(p.price * o[0])} ج.م</small></button>`).join('')}</div>
    <div class="row2" style="margin-top:12px"><input id="w_g" class="in" type="number" min="0" step="any" inputmode="decimal" placeholder="كمية مخصصة بالجرام (مثلاً 350)"><button class="btn pri" id="w_add">${ic('plus')} إضافة</button></div>
    <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button></div>`, { w: 440 });
  $$('[data-q]', m).forEach(b => { b.onclick = () => { cartAdd(p.id, +b.dataset.q); m.close(); }; });
  const add = () => { const g = num($('#w_g', m).value); if (!(g > 0)) return toast('اكتب الجرامات', 'err'); cartAdd(p.id, g / 1000); m.close(); };
  $('#w_add', m).onclick = add;
  $('#w_g', m).addEventListener('keydown', e => { if (e.key === 'Enter') add(); });
}
function posFinish() {
  if (!cart.length) return;
  const t = posCalc(), cu = custOf(posCust);
  for (const c of cart) { const p = prodOf(c.pid); if (!p || c.qty <= 0) { toast('راجع الكميات في السلة', 'err'); return; } if (c.qty > (p.stock || 0)) { toast(`المتاح من ${p.name}: ${fmt(p.stock)} فقط`, 'err'); return; } }
  if (t.due > 0.001 && !cu) { toast('اختر العميل أولاً عشان تسجل الأجل', 'err'); return; }
  if (posMethod === 'partial' && !(t.paid > 0)) { toast('اكتب المبلغ المدفوع', 'err'); return; }
  const no = Math.max(0, ...S.sales.map(s => s.no || 0), S.settings.lastNo || 0) + 1;
  const inv = {
    id: uid(), no, ts: Date.now(), date: dkey(),
    items: cart.map(c => { const p = prodOf(c.pid); return { pid: p.id, name: p.name, unit: p.unit || '', price: p.price, cost: p.cost || 0, qty: c.qty }; }),
    subtotal: t.sub, discount: t.disc, total: t.total, paid: t.paid, due: t.due,
    payType: posMethod === 'electronic' ? 'electronic' : posMethod === 'partial' ? posPartPay : 'cash',
    method: t.due > 0.001 ? (t.paid > 0 ? 'partial' : 'credit') : (posMethod === 'electronic' ? 'electronic' : 'cash'),
    custId: cu ? cu.id : '', custName: cu ? cu.name : '', returns: []
  };
  const ops = [{ op: 'set', col: 'sales', id: inv.id, data: inv }, { op: 'merge', col: 'meta', id: 'settings', data: { lastNo: no } }];
  inv.items.forEach(it => ops.push({ op: 'inc', col: 'products', id: it.pid, field: 'stock', by: -it.qty }));
  if (t.due > 0.001) ops.push({ op: 'inc', col: 'customers', id: cu.id, field: 'balance', by: t.due });
  commit(ops);
  cart = []; posDisc = ''; posPaid = ''; posMethod = 'cash'; posCust = '';
  $('#posDisc').value = ''; $('#posPaid').value = '';
  $('#cart').classList.remove('open');
  posRefresh();
  showInvoice(inv, true);
  const ap = cfg().autoPrint;
  if (ap === 'a4') printHTML(invA4(inv)); else if (ap === 'thermal') printHTML(invThermal(inv));
}

/* ----- المخزن ----- */
function pgStock() {
  const cats = ['الكل', ...new Set(S.products.map(p => p.cat || 'أخرى'))];
  const q = stQ.trim().toLowerCase();
  const list = S.products.filter(p => (stCat === 'الكل' || (p.cat || 'أخرى') === stCat) && (!stLow || (p.stock || 0) <= (p.min || 0)) && (!q || p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q))).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  const val = list.reduce((a, p) => a + (p.stock || 0) * (p.cost || 0), 0);
  return `
  <div class="pghead"><h2>المخزن</h2><span class="sp"></span><button class="btn pri" data-act="pNew">${ic('plus')} منتج جديد</button></div>
  <div class="filters"><div class="sbox">${ic('search')}<input id="stQ" class="in" data-in="stQ" value="${esc(stQ)}" placeholder="بحث بالاسم أو الباركود…"></div>
    <button class="chip ${stLow ? 'on' : ''}" data-act="stLow">${ic('alert')} الناقص فقط</button></div>
  <div class="chips" style="margin-bottom:14px">${chipsH(cats.map(c => [c, c]), stCat, 'stCat')}</div>
  <div class="glass card"><div class="tw"><table class="tbl"><thead><tr><th>المنتج</th><th>القسم</th><th>التكلفة</th><th>سعر البيع</th><th>الكمية</th><th>القيمة</th><th></th></tr></thead><tbody>
  ${list.length ? list.map(p => `<tr class="${(p.stock || 0) <= (p.min || 0) ? 'low' : ''}"><td><b>${esc(p.name)}</b>${p.barcode ? `<br><small class="muted">${esc(p.barcode)}</small>` : ''}</td><td>${esc(p.cat || 'أخرى')}</td><td class="num">${fmt(p.cost)}</td><td class="num">${fmt(p.price)}</td>
  <td class="num"><b>${fmt(p.stock)}</b> ${esc(p.unit || '')}${(p.stock || 0) <= (p.min || 0) ? ' <span class="badge r">ناقص</span>' : ''}</td><td class="num">${fmt((p.stock || 0) * (p.cost || 0))}</td>
  <td class="act"><button class="btn sm" data-act="pRestock" data-id="${p.id}">${ic('down')} توريد</button> <button class="btn sm" data-act="pEdit" data-id="${p.id}">${ic('edit')}</button> <button class="btn sm dan" data-act="pDel" data-id="${p.id}">${ic('trash')}</button></td></tr>`).join('') : `<tr><td colspan="7" class="empty">لا توجد منتجات${S.products.length ? ' مطابقة' : ' — ابدأ بإضافة منتج جديد'}</td></tr>`}
  </tbody></table></div><div class="muted" style="margin-top:10px">${list.length} صنف • قيمة المخزون بالتكلفة: <b>${money(val)}</b> • التعديل يحتاج كلمة المرور</div></div>`;
}
function productForm(p) {
  const isNew = !p; p = p || { name: '', cat: '', unit: 'كجم', cost: '', price: '', stock: '', min: 0, barcode: '' };
  const cats = [...new Set(['زيت زيتون', 'زيتون', 'عسل', 'طحينة', 'شاي', 'مخللات', ...S.products.map(x => x.cat).filter(Boolean)])];
  const m = modal(`<h3>${ic(isNew ? 'plus' : 'edit')} ${isNew ? 'منتج جديد' : 'تعديل منتج'}</h3>
  <div class="form">
    <div class="full"><label class="lb">اسم المنتج</label><input id="f_name" class="in" value="${esc(p.name)}" placeholder="مثال: زيت زيتون بكر"></div>
    <div><label class="lb">القسم</label><input id="f_cat" class="in" list="catlist" value="${esc(p.cat)}"><datalist id="catlist">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div><label class="lb">الوحدة</label><select id="f_unit" class="in">${[...new Set([...UNITS, p.unit])].filter(Boolean).map(u => `<option ${u === p.unit ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></div>
    <div><label class="lb">سعر التكلفة</label><input id="f_cost" class="in" type="number" step="any" min="0" inputmode="decimal" value="${p.cost}"></div>
    <div><label class="lb">سعر البيع</label><input id="f_price" class="in" type="number" step="any" min="0" inputmode="decimal" value="${p.price}"></div>
    <div><label class="lb">الكمية بالمخزن</label><input id="f_stock" class="in" type="number" step="any" inputmode="decimal" value="${p.stock}"></div>
    <div><label class="lb">حد التنبيه (ينبهك لو الكمية وصلت له)</label><input id="f_min" class="in" type="number" step="any" min="0" inputmode="decimal" value="${p.min || 0}"></div>
    <div class="full"><label class="lb">باركود (اختياري)</label><input id="f_bar" class="in" value="${esc(p.barcode || '')}"></div>
    <div class="full muted" style="font-size:13px">للمنتجات اللي بتتباع بالجرام (زي العسل والطحينة): اختار الوحدة <b>كجم</b> واكتب سعر الكيلو. في الكاشير هتختار 100 جم أو ربع أو نص كيلو أو أي جرامات.</div>
  </div>
  <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button><button class="btn pri" id="f_save">${ic('check')} حفظ</button></div>`, { w: 620 });
  $('#f_save', m).onclick = () => {
    const d = { name: $('#f_name', m).value.trim(), cat: $('#f_cat', m).value.trim() || 'أخرى', unit: $('#f_unit', m).value, cost: num($('#f_cost', m).value), price: num($('#f_price', m).value), stock: num($('#f_stock', m).value), min: num($('#f_min', m).value), barcode: $('#f_bar', m).value.trim() };
    if (!d.name) return toast('اكتب اسم المنتج', 'err');
    if (!(d.price > 0)) return toast('اكتب سعر البيع', 'err');
    if (isNew) { commit([{ op: 'set', col: 'products', id: uid(), data: Object.assign(d, { ts: Date.now() }) }]); logAct(`إضافة منتج: ${d.name} (${fmt(d.stock)} ${d.unit})`); }
    else {
      commit([{ op: 'merge', col: 'products', id: p.id, data: d }]);
      logAct(`تعديل منتج: ${d.name}` + (d.stock !== p.stock ? ` — الكمية ${fmt(p.stock)} ← ${fmt(d.stock)}` : '') + (d.price !== p.price ? ` — السعر ${fmt(p.price)} ← ${fmt(d.price)}` : ''));
    }
    m.close(); toast('تم الحفظ');
  };
  setTimeout(() => $('#f_name', m).focus(), 80);
}

/* ----- المصاريف ----- */
function pgExp() {
  const rf = rangeFn(exR), list = S.expenses.filter(e => rf(e.date)).sort((a, b) => b.ts - a.ts);
  const tot = list.reduce((a, e) => a + e.amount, 0);
  const byCat = {}; list.forEach(e => { byCat[e.cat] = (byCat[e.cat] || 0) + e.amount; });
  return `
  <div class="pghead"><h2>المصاريف</h2><div class="chips">${chipsH(RNG, exR, 'exR')}</div></div>
  <div class="glass card" style="margin-bottom:14px"><h3>${ic('plus')} تسجيل مصروف</h3>
    <div class="form"><div><label class="lb">التاريخ</label><input id="e_date" class="in" type="date" value="${dkey()}"></div>
    <div><label class="lb">النوع</label><select id="e_cat" class="in">${EXP_CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
    <div><label class="lb">المبلغ (ج.م)</label><input id="e_amt" class="in" type="number" min="0" step="any" inputmode="decimal"></div>
    <div><label class="lb">ملاحظة</label><input id="e_note" class="in" placeholder="اختياري"></div></div>
    <div class="mfoot"><button class="btn pri" data-act="eAdd">${ic('check')} إضافة المصروف</button></div></div>
  <div class="grid2b">
    <div class="glass card"><h3>${ic('wallet')} إجمالي المصاريف: ${money(tot)}</h3><div class="list">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="li"><span class="n">${esc(k)}</span><b>${money(v)}</b></div>`).join('') || '<div class="empty">لا توجد مصاريف</div>'}</div></div>
    <div class="glass card"><h3>${ic('receipt')} السجل</h3><div class="list" style="max-height:420px;overflow:auto">${list.map(e => `<div class="li"><div class="n"><b>${esc(e.cat)}</b><br><small class="muted">${fkey(e.date)}${e.note ? ' • ' + esc(e.note) : ''}</small></div><b>${money(e.amount)}</b><button class="btn sm dan" data-act="eDel" data-id="${e.id}">${ic('trash')}</button></div>`).join('') || '<div class="empty">لا توجد مصاريف في هذه الفترة</div>'}</div></div>
  </div>`;
}

/* ----- الأجل ----- */
function pgCredit() {
  const q = crQ.trim().toLowerCase();
  const list = S.customers.filter(c => !q || c.name.toLowerCase().includes(q) || (c.phone || '').includes(q)).sort((a, b) => (b.balance || 0) - (a.balance || 0));
  const tot = S.customers.reduce((a, c) => a + Math.max(0, c.balance || 0), 0);
  return `
  <div class="pghead"><h2>الأجل</h2><span class="badge y" style="font-size:14px">الإجمالي المستحق: ${money(tot)}</span><span class="sp"></span><button class="btn pri" data-act="newCust">${ic('plus')} عميل جديد</button></div>
  <div class="filters"><div class="sbox">${ic('search')}<input id="crQ" class="in" data-in="crQ" value="${esc(crQ)}" placeholder="بحث بالاسم أو الموبايل…"></div></div>
  <div class="glass card"><div class="tw"><table class="tbl"><thead><tr><th>العميل</th><th>الموبايل</th><th>الرصيد المستحق</th><th></th></tr></thead><tbody>
  ${list.length ? list.map(c => `<tr class="click" data-act="cView" data-id="${c.id}"><td><b>${esc(c.name)}</b></td><td class="num">${esc(c.phone || '-')}</td><td class="num"><b style="color:${c.balance > 0 ? 'var(--gold)' : 'var(--ac)'}">${money(c.balance || 0)}</b></td><td class="act"><button class="btn sm pri" data-act="cPay" data-id="${c.id}">${ic('cash')} تسديد</button></td></tr>`).join('') : '<tr><td colspan="4" class="empty">لا يوجد عملاء</td></tr>'}
  </tbody></table></div></div>`;
}
function custForm() {
  const m = modal(`<h3>${ic('users')} عميل جديد</h3><div class="form">
    <div class="full"><label class="lb">الاسم</label><input id="c_name" class="in"></div>
    <div><label class="lb">الموبايل</label><input id="c_ph" class="in" inputmode="tel"></div>
    <div><label class="lb">رصيد سابق عليه (اختياري)</label><input id="c_op" class="in" type="number" step="any" min="0" inputmode="decimal"></div></div>
    <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button><button class="btn pri" id="c_save">${ic('check')} حفظ</button></div>`, { w: 480 });
  $('#c_save', m).onclick = () => {
    const name = $('#c_name', m).value.trim(); if (!name) return toast('اكتب اسم العميل', 'err');
    const op = Math.max(0, num($('#c_op', m).value)), id = uid();
    commit([{ op: 'set', col: 'customers', id, data: { name, phone: $('#c_ph', m).value.trim(), opening: op, balance: op, ts: Date.now() } }]);
    if (page === 'pos') posCust = id;
    m.close(); toast('تمت إضافة العميل');
  };
  setTimeout(() => $('#c_name', m).focus(), 80);
}
function payForm(cu) {
  const m = modal(`<h3>${ic('cash')} تسديد من ${esc(cu.name)}</h3>
    <p class="muted" style="margin-top:-6px">الرصيد المستحق: <b>${money(cu.balance || 0)}</b></p>
    <div class="form"><div><label class="lb">المبلغ</label><input id="p_amt" class="in" type="number" step="any" min="0" inputmode="decimal" value="${cu.balance > 0 ? cu.balance : ''}"></div>
    <div><label class="lb">طريقة الدفع</label><select id="p_type" class="in"><option value="cash">نقداً</option><option value="electronic">إلكتروني</option></select></div>
    <div class="full"><label class="lb">ملاحظة</label><input id="p_note" class="in"></div></div>
    <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button><button class="btn pri" id="p_save">${ic('check')} تأكيد التسديد</button></div>`, { w: 460 });
  $('#p_save', m).onclick = () => {
    const a = num($('#p_amt', m).value);
    if (!(a > 0)) return toast('اكتب المبلغ', 'err');
    if (a > (cu.balance || 0) + 0.001) return toast('المبلغ أكبر من الرصيد المستحق', 'err');
    commit([{ op: 'set', col: 'payments', id: uid(), data: { custId: cu.id, custName: cu.name, amount: a, ts: Date.now(), date: dkey(), note: $('#p_note', m).value.trim(), type: $('#p_type', m).value } },
      { op: 'inc', col: 'customers', id: cu.id, field: 'balance', by: -a }]);
    m.close(); toast('تم تسجيل الدفعة');
  };
  setTimeout(() => $('#p_amt', m).select(), 80);
}
function custView(cu) {
  const mv = [];
  S.sales.filter(v => v.custId === cu.id).forEach(v => mv.push({ ts: v.ts, t: `فاتورة #${v.no}`, amt: v.total - retTotal(v), due: v.due, id: v.id }));
  S.payments.filter(p => p.custId === cu.id).forEach(p => mv.push({ ts: p.ts, t: 'دفعة' + (p.note ? ' — ' + p.note : ''), pay: p.amount }));
  mv.sort((a, b) => b.ts - a.ts);
  const m = modal(`<h3>${ic('users')} ${esc(cu.name)}</h3>
    <div class="kv"><span class="muted">الموبايل</span><span>${esc(cu.phone || '-')}</span></div>
    <div class="kv t"><span>الرصيد المستحق</span><span style="color:var(--gold)">${money(cu.balance || 0)}</span></div>
    <div class="list" style="max-height:300px;overflow:auto;margin-top:10px">${mv.map(x => x.pay ? `<div class="li"><span class="badge g">دفعة</span><span class="n">${esc(x.t)} <small class="muted">${fd(x.ts)}</small></span><b style="color:var(--ac)">- ${money(x.pay)}</b></div>`
      : `<div class="li click" data-act="invView" data-id="${x.id}"><span class="badge">فاتورة</span><span class="n">${esc(x.t)} <small class="muted">${fd(x.ts)}</small></span><span class="muted">${money(x.amt)}</span>${x.due > 0 ? `<b style="color:var(--gold)">+ ${money(x.due)}</b>` : ''}</div>`).join('') || '<div class="empty">لا توجد حركات</div>'}</div>
    <div class="mfoot"><button class="btn dan sm" id="cv_del">${ic('trash')} حذف العميل</button><span class="sp"></span><button class="btn" id="cv_st">${ic('print')} كشف حساب</button><button class="btn pri" id="cv_pay">${ic('cash')} تسديد</button></div>`, { w: 560 });
  $('#cv_st', m).onclick = () => printHTML(stmtA4(cu));
  $('#cv_pay', m).onclick = () => { m.close(); payForm(custOf(cu.id) || cu); };
  $('#cv_del', m).onclick = async () => {
    if ((cu.balance || 0) > 0.001) return toast('لا يمكن حذف عميل عليه رصيد مستحق', 'err');
    if (!(await requirePass())) return;
    commit([{ op: 'del', col: 'customers', id: cu.id }]); logAct('حذف عميل: ' + cu.name); m.close(); toast('تم حذف العميل');
  };
}

/* ----- الفواتير ----- */
function statusBadge(v) {
  const r = retTotal(v);
  if (r >= v.total - 0.01 && r > 0) return '<span class="badge r">مرتجع كلي</span>';
  if (r > 0) return '<span class="badge y">مرتجع جزئي</span>';
  if (v.due > 0.001) return '<span class="badge o">أجل</span>';
  return (v.payType || 'cash') === 'electronic' ? '<span class="badge b">إلكتروني</span>' : '<span class="badge g">مدفوعة</span>';
}
function pgInv() {
  const rf = rangeFn(invR), q = invQ.trim().toLowerCase();
  const list = S.sales.filter(v => rf(v.date) && (!q || String(v.no).includes(q) || (v.custName || '').toLowerCase().includes(q))).sort((a, b) => b.ts - a.ts);
  const tot = list.reduce((a, v) => a + v.total - retTotal(v), 0);
  return `
  <div class="pghead"><h2>الفواتير</h2><div class="chips">${chipsH(RNG, invR, 'invR')}</div></div>
  <div class="filters"><div class="sbox">${ic('search')}<input id="invQ" class="in" data-in="invQ" value="${esc(invQ)}" placeholder="رقم الفاتورة أو اسم العميل…"></div>
    <span class="badge g" style="font-size:14px;padding:6px 14px">${list.length} فاتورة • ${money(tot)}</span></div>
  <div class="glass card"><div class="tw"><table class="tbl"><thead><tr><th>#</th><th>التاريخ</th><th>العميل</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>الحالة</th><th></th></tr></thead><tbody>
  ${list.length ? list.slice(0, 300).map(v => `<tr class="click" data-act="invView" data-id="${v.id}"><td><b>${v.no}</b></td><td class="num">${fd(v.ts)} ${ft(v.ts)}</td><td>${esc(v.custName || 'نقدي')}</td><td class="num"><b>${fmt(v.total - retTotal(v))}</b></td><td class="num">${fmt(v.paid)}</td><td class="num">${v.due > 0 ? fmt(v.due) : '-'}</td><td>${statusBadge(v)}</td>
  <td class="act"><button class="btn sm" data-act="print" data-k="t" data-id="${v.id}" title="طباعة حرارية">${ic('print')}</button></td></tr>`).join('') : '<tr><td colspan="8" class="empty">لا توجد فواتير</td></tr>'}
  </tbody></table></div></div>`;
}
function showInvoice(v, fresh) {
  v = S.sales.find(x => x.id === v.id) || v;
  const ret = retTotal(v);
  const m = modal(`
    ${fresh ? `<div class="ok">${ic('check')}</div><h3 style="justify-content:center">تم البيع بنجاح</h3>` : `<h3>${ic('receipt')} فاتورة #${v.no} ${statusBadge(v)}</h3>`}
    <div class="muted" style="margin-bottom:8px">${fd(v.ts)} • ${ft(v.ts)} • ${esc(v.custName || 'عميل نقدي')}${fresh ? ' • فاتورة #' + v.no : ''}</div>
    <div class="tw"><table class="tbl" style="min-width:0"><thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead><tbody>
    ${v.items.map(it => `<tr><td>${esc(it.name)}</td><td class="num">${esc(qLabel(it.qty, it.unit))}</td><td class="num">${fmt(it.price)}</td><td class="num">${fmt(it.qty * it.price)}</td></tr>`).join('')}</tbody></table></div>
    <div style="margin-top:10px"><div class="kv"><span class="muted">المجموع</span><span>${money(v.subtotal)}</span></div>
    ${v.discount > 0 ? `<div class="kv"><span class="muted">الخصم</span><span>- ${money(v.discount)}</span></div>` : ''}
    ${ret > 0 ? `<div class="kv"><span class="muted">المرتجع</span><span style="color:var(--red)">- ${money(ret)}</span></div>` : ''}
    <div class="kv t"><span>الإجمالي</span><span>${money(v.total - ret)}</span></div>
    <div class="kv"><span class="muted">المدفوع</span><span>${money(v.paid)}</span></div>
    <div class="kv"><span class="muted">طريقة الدفع</span><span>${esc(payName(v))}</span></div>
    ${v.due > 0.001 ? `<div class="kv"><span class="muted">المتبقي (أجل)</span><span style="color:var(--gold)">${money(v.due)}</span></div>` : ''}</div>
    ${(v.returns || []).length ? `<div class="muted" style="margin-top:10px">المرتجعات:</div>${v.returns.map(r => `<div class="kv"><span>${fd(r.ts)} ${ft(r.ts)}</span><span style="color:var(--red)">- ${money(r.value)}</span></div>`).join('')}` : ''}
    <div class="mfoot">
      ${fresh ? '' : `<button class="btn dan" id="iv_ret" ${ret >= v.total - 0.01 ? 'disabled' : ''}>${ic('undo')} مرتجع</button>`}
      <span class="sp"></span>
      <button class="btn" id="iv_a4">${ic('print')} A4</button>
      <button class="btn" id="iv_th">${ic('print')} حرارية</button>
      <button class="btn pri" data-act="mclose">${fresh ? 'فاتورة جديدة' : 'إغلاق'}</button></div>`, { w: 580 });
  $('#iv_a4', m).onclick = () => printHTML(invA4(v));
  $('#iv_th', m).onclick = () => printHTML(invThermal(v));
  const rb = $('#iv_ret', m);
  if (rb) rb.onclick = async () => { if (!(await requirePass())) return; m.close(); returnForm(v.id); };
}
function returnForm(id) {
  const v = S.sales.find(x => x.id === id); if (!v) return;
  const ratio = v.subtotal > 0 ? v.total / v.subtotal : 1;
  const done = i => (v.returns || []).reduce((a, r) => a + ((r.items.find(x => x.i === i) || {}).qty || 0), 0);
  const m = modal(`<h3>${ic('undo')} مرتجع فاتورة #${v.no}</h3>
    <p class="muted" style="margin-top:-6px">اكتب الكمية المرتجعة من كل صنف. الكمية بترجع للمخزن تلقائياً.</p>
    <div class="tw"><table class="tbl" style="min-width:0"><thead><tr><th>الصنف</th><th>المتاح للإرجاع</th><th>كمية المرتجع</th></tr></thead><tbody>
    ${v.items.map((it, i) => { const rem = Math.round((it.qty - done(i)) * 1000) / 1000; return `<tr><td>${esc(it.name)}<br><small class="muted">${fmt(it.price)} ج.م</small></td><td class="num">${esc(qLabel(rem, it.unit))}</td><td><input class="in ri" type="number" step="any" min="0" max="${rem}" data-i="${i}" data-rem="${rem}" placeholder="0" style="width:90px" ${rem <= 0 ? 'disabled' : ''}></td></tr>`; }).join('')}</tbody></table></div>
    <div class="kv t"><span>قيمة المرتجع</span><span id="rv_tot">0</span></div>
    <div class="mfoot"><button class="btn sm" id="rv_all">إرجاع الكل</button><span class="sp"></span><button class="btn" data-act="mclose">إلغاء</button><button class="btn dan" id="rv_ok">${ic('undo')} تأكيد المرتجع</button></div>`, { w: 560 });
  const calc = () => { let val = 0; $$('.ri', m).forEach(inp => { val += num(inp.value) * v.items[+inp.dataset.i].price * ratio; }); $('#rv_tot', m).textContent = money(val); return val; };
  m.addEventListener('input', calc);
  $('#rv_all', m).onclick = () => { $$('.ri', m).forEach(i => { if (!i.disabled) i.value = i.dataset.rem; }); calc(); };
  $('#rv_ok', m).onclick = () => {
    const items = [];
    for (const inp of $$('.ri', m)) {
      const q = num(inp.value); if (q <= 0) continue;
      if (q > +inp.dataset.rem + 1e-9) return toast('الكمية أكبر من المتاح للإرجاع', 'err');
      const it = v.items[+inp.dataset.i];
      items.push({ i: +inp.dataset.i, pid: it.pid, qty: q, value: q * it.price * ratio, cost: q * (it.cost || 0) });
    }
    if (!items.length) return toast('اكتب كمية المرتجع', 'err');
    const value = items.reduce((a, x) => a + x.value, 0), cost = items.reduce((a, x) => a + x.cost, 0);
    const cu = custOf(v.custId), dueLeft = v.due - (v.returns || []).reduce((a, r) => a + (r.debtCut || 0), 0);
    const debtCut = Math.max(0, Math.min(value, dueLeft, cu ? Math.max(0, cu.balance || 0) : 0));
    const r = { id: uid(), ts: Date.now(), date: dkey(), items, value, cost, debtCut, cashRefund: value - debtCut, refundType: v.payType || 'cash' };
    const ops = [{ op: 'merge', col: 'sales', id: v.id, data: { returns: [...(v.returns || []), r] } }];
    items.forEach(x => { if (prodOf(x.pid)) ops.push({ op: 'inc', col: 'products', id: x.pid, field: 'stock', by: x.qty }); });
    if (debtCut > 0 && cu) ops.push({ op: 'inc', col: 'customers', id: cu.id, field: 'balance', by: -debtCut });
    commit(ops); logAct(`مرتجع فاتورة #${v.no} بقيمة ${fmt(value)} ج.م`);
    m.close(); toast('تم تسجيل المرتجع'); if (page === 'inv' || page === 'shop') render(true);
  };
}

/* ----- الإعدادات ----- */
function pgSet() {
  const c = cfg();
  const logs = [...S.logs].sort((a, b) => b.ts - a.ts).slice(0, 40);
  return `
  <div class="pghead"><h2>الإعدادات</h2></div>
  <div class="grid2b">
    <div class="glass card"><h3>${ic('store')} بيانات المحل والفاتورة</h3><div class="form">
      <div><label class="lb">رقم التليفون</label><input id="s_phone" class="in" value="${esc(c.phone)}" inputmode="tel"></div>
      <div><label class="lb">العنوان</label><input id="s_addr" class="in" value="${esc(c.addr)}"></div>
      <div class="full"><label class="lb">رسالة آخر الفاتورة</label><input id="s_note" class="in" value="${esc(c.note)}"></div>
      <div><label class="lb">عرض ورق الطابعة الحرارية</label><select id="s_th" class="in"><option value="80" ${c.thermal === '80' ? 'selected' : ''}>80 مم</option><option value="58" ${c.thermal === '58' ? 'selected' : ''}>58 مم</option></select></div>
      <div><label class="lb">طباعة تلقائية بعد البيع</label><select id="s_ap" class="in"><option value="none" ${c.autoPrint === 'none' ? 'selected' : ''}>بدون</option><option value="thermal" ${c.autoPrint === 'thermal' ? 'selected' : ''}>حرارية</option><option value="a4" ${c.autoPrint === 'a4' ? 'selected' : ''}>A4</option></select></div>
    </div><div class="mfoot"><button class="btn pri" data-act="saveSet">${ic('check')} حفظ الإعدادات</button></div></div>
    <div class="glass card"><h3>${ic('down')} النسخ الاحتياطي</h3>
      <p class="muted">حمّل نسخة من كل بياناتك (منتجات، فواتير، مصاريف، أجل) أو استرجع نسخة قديمة.</p>
      <div class="mfoot" style="justify-content:flex-start"><button class="btn" data-act="expBackup">${ic('down')} تحميل نسخة</button><button class="btn" data-act="impBackup">${ic('up')} استرجاع نسخة</button><input id="impFile" type="file" accept=".json,application/json" hidden></div>
      <h3 style="margin-top:18px">${ic('lock')} الجلسة</h3>
      <p class="muted">${DB.mode === 'firebase' ? 'متصل بـ Firebase — البيانات بتتزامن بين كل الأجهزة.' : 'الوضع التجريبي: البيانات محفوظة في هذا المتصفح فقط. اربط Firebase من ملف firebase-config.js.'}</p>
      <div class="mfoot" style="justify-content:flex-start"><button class="btn dan" data-act="logout">${ic('logout')} تسجيل خروج</button></div></div>
  </div>
  <div class="glass card" style="margin-top:14px"><h3>${ic('receipt')} سجل العمليات الحساسة</h3><div class="list">${logs.map(l => `<div class="li"><span class="muted">${fd(l.ts)} ${ft(l.ts)}</span><span class="n">${esc(l.text)}</span></div>`).join('') || '<div class="empty">لا توجد عمليات مسجلة</div>'}</div></div>`;
}

/* ---------- الرسم والتنقل ---------- */
const PAGES = { shop: pgShop, pos: pgPos, stock: pgStock, exp: pgExp, credit: pgCredit, inv: pgInv, set: pgSet };
let rq = 0;
function schedule() { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => render(false)); }
function render(force) {
  const m = $('#main'); if (!m || $('#app').hidden) return;
  $('#shopName').textContent = cfg().shop;
  const ae = document.activeElement;
  if (page === 'pos' && m.dataset.page === 'pos') { posRefresh(); return; }
  if (!force && m.dataset.page === page) {
    if (page === 'set') return;
    if (ae && m.contains(ae) && /INPUT|SELECT|TEXTAREA/.test(ae.tagName) && !ae.dataset.in) return;
  }
  const id = ae && ae.id, st = ae && ae.selectionStart, en = ae && ae.selectionEnd;
  m.dataset.page = page; m.innerHTML = PAGES[page]();
  if (page === 'pos') posInit();
  if (id) { const n = document.getElementById(id); if (n && m.contains(n)) { n.focus(); try { n.setSelectionRange(st, en); } catch (e) { /* */ } } }
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.v === page));
}
function go(p) { page = p; $('#main').dataset.page = ''; render(true); window.scrollTo(0, 0); }

/* ---------- الأحداث ---------- */
const ACT = {
  nav: el => go(el.dataset.v), goSet: () => go('set'),
  dashR: el => { dashR = el.dataset.v; render(true); }, exR: el => { exR = el.dataset.v; render(true); }, invR: el => { invR = el.dataset.v; render(true); },
  stCat: el => { stCat = el.dataset.v; render(true); }, stLow: () => { stLow = !stLow; render(true); },
  posCat: el => { posCat = el.dataset.v; posRefresh(); },
  method: el => { posMethod = el.dataset.v; posRefresh(); },
  cartToggle: () => $('#cart').classList.toggle('open'),
  cartClear: () => { cart = []; drawCart(); posTotals(); },
  cAdd: el => { const p = prodOf(el.dataset.id); if (isKg(p) && (p.stock || 0) > 0) weighModal(p); else cartAdd(el.dataset.id); },
  cInc: el => cartAdd(el.dataset.id, isKg(prodOf(el.dataset.id)) ? 0.25 : 1),
  cDec: el => cartAdd(el.dataset.id, -(isKg(prodOf(el.dataset.id)) ? 0.25 : 1)),
  cSet: el => { const l = cart.find(c => c.pid === el.dataset.id); if (!l) return; l.qty = 0; cartAdd(el.dataset.id, +el.dataset.v); },
  cDel: el => { cart = cart.filter(c => c.pid !== el.dataset.id); drawCart(); posTotals(); },
  finish: posFinish,
  newCust: custForm,
  cView: el => { const c = custOf(el.dataset.id); if (c) custView(c); },
  cPay: el => { const c = custOf(el.dataset.id); if (c) payForm(c); },
  invView: el => { const v = S.sales.find(x => x.id === el.dataset.id); if (v) showInvoice(v, false); },
  print: el => { const v = S.sales.find(x => x.id === el.dataset.id); if (v) printHTML(el.dataset.k === 't' ? invThermal(v) : invA4(v)); },
  mclose: el => { const m = el.closest('.mback'); if (m) m.close(); },
  lockNow: () => { unlockUntil = 0; tickLock(); toast('تم قفل التعديل'); },
  pNew: async () => { if (await requirePass()) productForm(null); },
  pEdit: async el => { const p = prodOf(el.dataset.id); if (p && await requirePass()) productForm(p); },
  pRestock: async el => {
    const p = prodOf(el.dataset.id); if (!p || !(await requirePass())) return;
    const m = modal(`<h3>${ic('down')} توريد: ${esc(p.name)}</h3><p class="muted" style="margin-top:-6px">الكمية الحالية: ${fmt(p.stock)} ${esc(p.unit || '')}</p>
      <div class="form"><div><label class="lb">الكمية الموردة</label><input id="r_q" class="in" type="number" step="any" min="0" inputmode="decimal"></div>
      <div><label class="lb">سعر التكلفة الجديد (اختياري)</label><input id="r_c" class="in" type="number" step="any" min="0" inputmode="decimal" placeholder="${fmt(p.cost)}"></div></div>
      <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button><button class="btn pri" id="r_ok">${ic('check')} إضافة للمخزن</button></div>`, { w: 460 });
    $('#r_ok', m).onclick = () => {
      const q = num($('#r_q', m).value), c = num($('#r_c', m).value);
      if (!(q > 0)) return toast('اكتب الكمية', 'err');
      const ops = [{ op: 'inc', col: 'products', id: p.id, field: 'stock', by: q }];
      if (c > 0) ops.push({ op: 'merge', col: 'products', id: p.id, data: { cost: c } });
      commit(ops); logAct(`توريد ${fmt(q)} ${p.unit || ''} من ${p.name}`); m.close(); toast('تمت إضافة الكمية');
    };
    setTimeout(() => $('#r_q', m).focus(), 80);
  },
  pDel: async el => {
    const p = prodOf(el.dataset.id); if (!p || !(await requirePass())) return;
    const m = modal(`<h3>${ic('trash')} حذف منتج</h3><p>هتحذف <b>${esc(p.name)}</b> نهائياً من المخزن. الفواتير القديمة مش هتتأثر.</p>
      <div class="mfoot"><button class="btn" data-act="mclose">إلغاء</button><button class="btn dan" id="d_ok">حذف</button></div>`, { w: 420 });
    $('#d_ok', m).onclick = () => { commit([{ op: 'del', col: 'products', id: p.id }]); logAct('حذف منتج: ' + p.name); m.close(); toast('تم الحذف'); };
  },
  eAdd: () => {
    const a = num($('#e_amt').value); if (!(a > 0)) return toast('اكتب المبلغ', 'err');
    const date = $('#e_date').value || dkey();
    commit([{ op: 'set', col: 'expenses', id: uid(), data: { date, ts: Date.now(), cat: $('#e_cat').value, amount: a, note: $('#e_note').value.trim() } }]);
    toast('تم تسجيل المصروف'); render(true);
  },
  eDel: async el => {
    const e = S.expenses.find(x => x.id === el.dataset.id); if (!e || !(await requirePass())) return;
    commit([{ op: 'del', col: 'expenses', id: e.id }]); logAct(`حذف مصروف: ${e.cat} ${fmt(e.amount)} ج.م`); toast('تم الحذف');
  },
  saveSet: () => {
    commit([{ op: 'merge', col: 'meta', id: 'settings', data: { phone: $('#s_phone').value.trim(), addr: $('#s_addr').value.trim(), note: $('#s_note').value.trim(), thermal: $('#s_th').value, autoPrint: $('#s_ap').value } }]);
    toast('تم حفظ الإعدادات');
  },
  expBackup: () => {
    const blob = new Blob([JSON.stringify({ app: 'albarakah', at: Date.now(), data: S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `albarakah-backup-${dkey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  impBackup: async () => { if (await requirePass()) $('#impFile').click(); },
  logout: async () => {
    sessionStorage.removeItem('albarakah_in'); localStorage.removeItem('albarakah_in');
    if (DB.auth) { try { await DB.auth.signOut(); } catch (e) { /* */ } }
    location.reload();
  }
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el, e); } });
const IN = {
  posQ: el => { posQ = el.value; posRefresh(); },
  posCust: el => { posCust = el.value; },
  posDisc: el => { posDisc = el.value; posTotals(); },
  posPaid: el => { posPaid = el.value; posTotals(); },
  posPartPay: el => { posPartPay = el.value; },
  cQty: el => {
    const l = cart.find(c => c.pid === el.dataset.id), p = l && prodOf(l.pid); if (!l || !p) return;
    let q = num(el.value); if (!(q > 0)) return;
    if (q > (p.stock || 0)) { q = p.stock || 0; el.value = q; toast(`المتاح من ${p.name}: ${fmt(q)} فقط`, 'err'); }
    l.qty = q; const lt = $('#lt_' + l.pid); if (lt) lt.textContent = fmt(p.price * q); const ql = $('#ql_' + l.pid); if (ql) ql.textContent = qLabel(q, p.unit); posTotals();
  },
  stQ: el => { stQ = el.value; render(true); }, invQ: el => { invQ = el.value; render(true); }, crQ: el => { crQ = el.value; render(true); }
};
document.addEventListener('input', e => { const el = e.target.closest('[data-in]'); if (el && IN[el.dataset.in]) IN[el.dataset.in](el); });
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'posQ') {
    const q = posQ.trim().toLowerCase(); if (!q) return;
    const hit = S.products.find(p => (p.barcode || '') === q) || (S.products.filter(p => p.name.toLowerCase().includes(q)).length === 1 ? S.products.find(p => p.name.toLowerCase().includes(q)) : null);
    if (hit) { if (isKg(hit)) weighModal(hit); else cartAdd(hit.id); posQ = ''; e.target.value = ''; posRefresh(); }
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'impFile' || !e.target.files[0]) return;
  const f = e.target.files[0], rd = new FileReader();
  rd.onload = () => {
    try {
      const j = JSON.parse(rd.result), d = j.data || j, ops = [];
      COLS.forEach(c => (d[c] || []).forEach(x => { const { id, ...rest } = x; ops.push({ op: 'set', col: c, id: id || uid(), data: rest }); }));
      if (d.settings && Object.keys(d.settings).length) ops.push({ op: 'merge', col: 'meta', id: 'settings', data: d.settings });
      if (!ops.length) return toast('الملف فاضي', 'err');
      for (let i = 0; i < ops.length; i += 400) commit(ops.slice(i, i + 400));
      logAct(`استرجاع نسخة احتياطية (${ops.length} سجل)`); toast('تم استرجاع النسخة');
    } catch (err) { toast('ملف غير صالح', 'err'); }
    e.target.value = '';
  };
  rd.readAsText(f);
});

/* ---------- الدخول والتشغيل ---------- */
function showLogin(msg) {
  $('#app').hidden = true; $('#login').hidden = false;
  $('#modeNote').textContent = DB.mode === 'local' ? 'الوضع التجريبي المحلي — لم يتم ربط Firebase بعد' : '';
  if (msg) { const e = $('#loginErr'); e.textContent = msg; e.hidden = false; }
}
function startApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  $('#nav').innerHTML = NAV.map(n => `<button data-act="nav" data-v="${n[0]}">${ic(n[2])}<span>${n[1]}</span></button>`).join('');
  $('#gearBtn').innerHTML = ic('gear');
  listen(); tickLock(); updStat(); render(true);
}
function updStat() {
  const s = $('#stat'); if (!s) return;
  s.innerHTML = !navigator.onLine ? '<span class="dot off"></span> بدون إنترنت' : DB.mode === 'firebase' ? '<span class="dot"></span> متصل' : '<span class="dot loc"></span> وضع تجريبي';
}
async function doLogin(pw, remember) {
  if (DB.mode === 'firebase' && CFG.useAuth !== false) {
    const A = firebase.auth;
    await DB.auth.setPersistence(remember ? A.Auth.Persistence.LOCAL : A.Auth.Persistence.SESSION);
    await DB.auth.signInWithEmailAndPassword(CFG.authEmail, pw);
    return;
  }
  if ((await sha(pw)) !== CFG.passHash) { const e = new Error('bad'); e.code = 'bad-pass'; throw e; }
  (remember ? localStorage : sessionStorage).setItem('albarakah_in', '1');
  startApp();
}
function boot() {
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#loginErr'), inp = $('#loginPw'); err.hidden = true;
    try { await doLogin(inp.value, $('#loginRem').checked); }
    catch (ex) {
      err.textContent = ex.code === 'auth/network-request-failed' ? 'مفيش اتصال بالإنترنت' : ex.message === 'nosubtle' ? 'افتح الموقع من رابط https أو localhost' : 'كلمة المرور غير صحيحة';
      err.hidden = false; inp.value = ''; inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400);
    }
  });
  window.addEventListener('online', updStat); window.addEventListener('offline', updStat);
  setInterval(() => {
    const d = new Date(), c = $('#clock'); if (c) c.textContent = `${AR_DAYS[d.getDay()]} ${fkey(dkey(d))} • ${ft(d)}`;
    tickLock();
  }, 1000);
  if (DB.mode === 'firebase') {
    if (!window.firebase) { showLogin('تعذر تحميل Firebase — تأكد من الإنترنت وحدّث الصفحة'); return; }
    firebase.initializeApp(CFG.firebase);
    DB.fs = firebase.firestore(); DB.auth = firebase.auth();
    try { DB.fs.enablePersistence({ synchronizeTabs: true }).catch(() => { }); } catch (e) { /* */ }
    if (CFG.useAuth !== false) {
      DB.auth.onAuthStateChanged(u => { if (u) startApp(); else showLogin(); });
    } else if (sessionStorage.getItem('albarakah_in') || localStorage.getItem('albarakah_in')) startApp(); else showLogin();
  } else {
    if (sessionStorage.getItem('albarakah_in') || localStorage.getItem('albarakah_in')) startApp(); else showLogin();
  }
}
boot();
})();
