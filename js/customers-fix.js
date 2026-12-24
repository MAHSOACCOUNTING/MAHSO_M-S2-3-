'use strict';
/* اصلاحات صفحه مشتریان */
const MARKS = { normal: '', loyal: '⭐', vip: '👑', bad: '🔴' };
const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const jalali = iso => { const [y, m, d] = iso.split('-').map(Number); return jalaali.toJalaali(y, m, d); };
const current = () => customersCache.find(c => c.id === editingCustomerId) || {};

document.querySelector('.header').insertAdjacentHTML('beforeend',
  '<button type="button" onclick="location.href=\'dashboard.html\'" style="margin-top:8px">⌂ داشبورد</button>');
document.querySelector('.debt-card .card-title').textContent = '🔴 اقساط معوق';

// ۱) تیک پیام‌رسان‌ها و نوع مشتری
['rubikaContact', 'baleContact', 'otherAppName', 'otherAppUserId']
  .forEach(id => el(id).parentElement.classList.add('hidden'));
const check = (id, text) => `<label><input type="checkbox" id="${id}" style="width:auto"> ${text}</label>`;
el('notes').parentElement.insertAdjacentHTML('beforebegin', `<div class="full">
  ${check('useRubika', 'روبیکا')}${check('useBale', 'بله')}${check('useOther', 'برنامه دیگر')}
  <div id="otherBox"></div>
  <label>نوع مشتری</label>
  <select id="ctype" style="width:100%;padding:10px;font:13px Tahoma">
    <option value="normal">عادی</option><option value="loyal">⭐ وفادار</option>
    <option value="vip">👑 VIP</option><option value="bad">🔴</option>
  </select></div>`);
el('otherBox').appendChild(el('otherAppName'));
el('otherBox').classList.add('hidden');
el('otherAppName').placeholder = 'نام برنامه';
el('useOther').onchange = () => el('otherBox').classList.toggle('hidden', !el('useOther').checked);

// ۲) تاریخ تولد شمسی
el('birthDate').classList.add('hidden');
const options = (title, list) => `<option value="">${title}</option>` +
  list.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, (a + i).toLocaleString('fa-IR', { useGrouping: false })]);
el('birthDate').insertAdjacentHTML('afterend', '<div style="display:flex;gap:5px">' +
  ['bDay', 'bMonth', 'bYear'].map(id => `<select id="${id}" style="flex:1;min-width:0;padding:10px;font:13px Tahoma"></select>`).join('') + '</div>');
el('bDay').innerHTML = options('روز', range(1, 31));
el('bMonth').innerHTML = options('ماه', MONTHS.map((name, i) => [i + 1, name]));
el('bYear').innerHTML = options('سال', range(1310, 1405).reverse());

// ۳) پیش از ذخیره، مقدار فیلدهای اصلی پر شود
el('saveCustomerBtn').addEventListener('click', e => {
  const phone = value('phone') || 'فعال';
  el('rubikaContact').value = el('useRubika').checked ? (current().rubika_contact || phone) : '';
  el('baleContact').value = el('useBale').checked ? (current().bale_contact || phone) : '';
  el('otherAppName').value = el('useOther').checked ? (value('otherAppName') || 'برنامه دیگر') : '';
  const [d, m, y] = ['bDay', 'bMonth', 'bYear'].map(id => Number(el(id).value));
  if (!d && !m && !y) { el('birthDate').value = ''; return; }
  if (!jalaali.isValidJalaaliDate(y, m, d)) {
    e.preventDefault();
    return mahsoToast('تاریخ تولد کامل یا درست نیست.', 'warning');
  }
  const g = jalaali.toGregorian(y, m, d);
  el('birthDate').value = `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
});

const plainFrom = db.from.bind(db);
db.from = table => {
  const query = plainFrom(table);
  if (table === 'customers') for (const method of ['insert', 'update']) {
    const run = query[method].bind(query);
    query[method] = row => run({ ...row, customer_type: el('ctype').value });
  }
  return query;
};

resetCustomerForm = (original => () => {
  original();
  el('otherBox').classList.add('hidden');
})(resetCustomerForm);

editCustomer = (original => c => {
  original(c);
  el('useRubika').checked = !!c.rubika_contact;
  el('useBale').checked = !!c.bale_contact;
  el('useOther').checked = !!c.other_app_name;
  el('otherBox').classList.toggle('hidden', !c.other_app_name);
  el('ctype').value = c.customer_type || 'normal';
  const j = c.birth_date ? jalali(c.birth_date) : null;
  el('bDay').value = j ? j.jd : '';
  el('bMonth').value = j ? j.jm : '';
  el('bYear').value = j ? j.jy : '';
})(editCustomer);

isBirthdayThisMonth = c => {
  if (!c.birth_date) return false;
  const now = new Date();
  return jalali(c.birth_date).jm === jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate()).jm;
};

loadCustomerRelatedData = (original => async () => {
  await original();
  const { data, error } = await db.from('customers').select('id,customer_type');
  if (error) throw error;
  data.forEach(x => {
    const c = customersCache.find(y => y.id === x.id);
    if (c) c.customer_type = x.customer_type;
  });
})(loadCustomerRelatedData);

// ۴) ارسال پیام با لمس نام مشتری
function sendPanel(c, preset) {
  const panel = document.createElement('div');
  panel.className = 'modal';
  panel.innerHTML = `<div class="modal-box"><h2></h2><textarea rows="5"></textarea><div class="toolbar" style="margin-top:10px"></div></div>`;
  panel.querySelector('h2').textContent = 'پیام به ' + c.full_name;
  const text = panel.querySelector('textarea');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('mahso_customers_message_settings_v1')) || {}; } catch (e) {}
  text.value = preset || (saved.welcome || 'سلام {نام} عزیز، از همراهی شما با پوشاک ماه‌سو سپاسگزاریم.')
    .replace(/{نام}/g, c.full_name);
  const add = (label, action) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = action;
    panel.querySelector('.toolbar').appendChild(b);
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(text.value); } catch (e) { text.select(); document.execCommand('copy'); }
    if (navigator.share) navigator.share({ text: text.value }).catch(() => {});
    else mahsoToast('متن کپی شد.', 'success');
  };
  if (c.rubika_contact) add('روبیکا', share);
  if (c.bale_contact) add('بله', share);
  if (c.other_app_name) add(c.other_app_name, share);
  if (c.phone) add('پیامک', () => {
    location.href = 'sms:' + digits(c.phone) + '?body=' + encodeURIComponent(text.value);
  });
  if (c.birth_date) add('🎂 متن تبریک تولد', () => { text.value = birthdayText(c); });
  add('بستن', () => panel.remove());
  document.body.appendChild(panel);
}
const digits = v => String(v).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[^\d+]/g, '');

function decorate() {
  customerList.querySelectorAll('.customer-card').forEach(card => {
    const id = card.querySelector('.detail-panel').id.slice(8);
    const c = customersCache.find(x => x.id === id);
    const name = card.querySelector('.customer-name');
    if (!c || name.dataset.done) return;
    name.dataset.done = '1';
    name.textContent += ` ${MARKS[c.customer_type] || ''}  ✉`;
    name.style.cursor = 'pointer';
    name.onclick = () => sendPanel(c);
  });
}
const PER_PAGE = 5;
let page = 0, lastKey = '';
customerList.insertAdjacentHTML('afterend', '<div id="custPager" class="toolbar" style="justify-content:center;margin-top:10px"></div>');

function paginate() {
  const key = value('customerSearch') + '|' + activeDashboardFilter;
  if (key !== lastKey) { lastKey = key; page = 0; }
  const cards = [...customerList.querySelectorAll('tbody.crow')];
  const pages = Math.max(1, Math.ceil(cards.length / PER_PAGE));
  page = Math.min(page, pages - 1);
  cards.forEach((card, i) => card.style.display = Math.floor(i / PER_PAGE) === page ? '' : 'none');
  const pager = el('custPager');
  pager.innerHTML = '';
  if (cards.length <= PER_PAGE) return;
  const go = (label, to) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.disabled = to < 0 || to >= pages;
    b.onclick = () => { page = to; paginate(); el('customerListTitle').scrollIntoView({ behavior: 'smooth' }); };
    pager.appendChild(b);
  };
  go('قبلی', page - 1);
  pager.insertAdjacentHTML('beforeend', `<span>صفحه ${(page + 1).toLocaleString('fa-IR')} از ${pages.toLocaleString('fa-IR')}</span>`);
  go('بعدی', page + 1);
}

// نمایش مشتریان به‌صورت جدول
document.head.insertAdjacentHTML('beforeend', `<style>
.ctable-wrap{overflow:auto;max-height:70vh;border:1px solid #e5e1d5;border-radius:12px;direction:rtl;-webkit-overflow-scrolling:touch}
.ctable{border-collapse:collapse;min-width:780px;width:100%;font-size:12px}
.ctable th{position:sticky;top:0;z-index:2;background:#596d43;color:#fff;white-space:nowrap}
.ctable td{border-bottom:1px solid #eee8dd;text-align:center;vertical-align:middle;white-space:nowrap}
.ctable td:first-child{text-align:right}
.ctable .crow tr:nth-child(2) td{padding:0!important;border:0;white-space:normal;text-align:right}
.ctable .crow tr:first-child:hover{background:#f7f6ef}
.ctable .detail-panel{margin:6px}
.ctable .customer-actions{margin:0;flex-wrap:nowrap;justify-content:center}
.ctable .badges{margin:0;justify-content:center;flex-wrap:nowrap}
</style>`);

function toTable() {
  const cards = [...customerList.querySelectorAll('.customer-card')];
  if (!cards.length) return;
  const field = (card, label) => {
    const d = [...card.querySelectorAll(':scope > .detail')].find(x => x.textContent.startsWith(label + ':'));
    return d ? d.textContent.slice(label.length + 1).trim() : '—';
  };
  const table = document.createElement('table');
  table.className = 'ctable';
  table.innerHTML = '<thead><tr><th>نام</th><th>شماره تماس</th><th>وضعیت</th><th>تاریخ تولد</th><th>مجموع خرید</th><th>عملیات</th></tr></thead>';
  cards.forEach(card => {
    const body = document.createElement('tbody');
    body.className = 'crow';
    const row = body.insertRow();
    row.insertCell().appendChild(card.querySelector('.customer-name'));
    row.insertCell().textContent = field(card, 'شماره تماس');
    const status = row.insertCell();
    const badges = card.querySelector('.badges');
    if (badges) status.appendChild(badges); else status.textContent = '—';
    row.insertCell().textContent = field(card, 'تاریخ تولد');
    row.insertCell().textContent = field(card, 'مجموع خرید قطعی');
    row.insertCell().appendChild(card.querySelector('.customer-actions'));
    const cell = body.insertRow().insertCell();
    cell.colSpan = 6;
    cell.appendChild(card.querySelector('.detail-panel'));
    table.appendChild(body);
  });
  const wrap = document.createElement('div');
  wrap.className = 'ctable-wrap';
  wrap.appendChild(table);
  customerList.innerHTML = '';
  customerList.appendChild(wrap);
}

renderCustomers = (original => () => { original(); decorate(); toTable(); paginate(); })(renderCustomers);
el('customerSearch').addEventListener('input', () => { decorate(); toTable(); paginate(); });

// زمان ثبت فاکتور به‌صورت شمسی
formatGregorianDateTime = value => value
  ? new Intl.DateTimeFormat('fa-IR-u-ca-persian', { timeZone: 'Asia/Tehran', year: 'numeric',
      month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
  : '—';

// کارت تنظیمات پیام به پایین صفحه برود
document.querySelector('.footer').before(el('customerMessageSettings'));

// تنظیمات مشتریان و تبریک تولد
const S = { vip: 30000000, loyal: 5, bDiscount: 10, bDays: 7, bGift: '',
  bText: '{نام} عزیز، تولدتان مبارک 🎂🎉\nبه پاس همراهی شما، {تخفیف} درصد تخفیف هدیه تولد پوشاک ماه‌سو تا {مدت} روز آینده اعتبار دارد.\n{هدیه}' };
const faNum = n => Number(n).toLocaleString('fa-IR');
const toNumber = v => Number(String(v).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[^\d]/g, '') || 0);

function birthdayText(c) {
  return S.bText.replace(/{نام}/g, c.full_name).replace(/{تخفیف}/g, faNum(S.bDiscount))
    .replace(/{مدت}/g, faNum(S.bDays)).replace(/{هدیه}/g, S.bGift ? '🎁 ' + S.bGift : '')
    .split('\n').filter(line => line.trim()).join('\n');
}

function applySettings() {
  VIP_LIMIT = S.vip;
  LOYAL_LIMIT = S.loyal;
  document.querySelector('.vip-card .card-description').textContent = `خرید حداقل ${faNum(S.vip)} تومان در ۱۲ ماه اخیر`;
  document.querySelector('[data-filter="loyal"] .card-description').textContent = `حداقل ${faNum(S.loyal)} فاکتور قطعی در ۱۲ ماه اخیر`;
  if (customersCache.length) { renderDashboard(); renderCustomers(); }
}

document.querySelector('.footer').before(Object.assign(document.createElement('details'), {
  className: 'section', id: 'customerSettings',
  innerHTML: `<summary><b>تنظیمات مشتریان (VIP، وفادار، تولد)</b></summary>
    <label>حداقل خرید ۱۲ ماه اخیر برای VIP (تومان)</label><input id="sVip" inputmode="numeric">
    <label>حداقل تعداد فاکتور برای وفادار</label><input id="sLoyal" inputmode="numeric">
    <label>درصد تخفیف تولد (حداکثر ۱۰)</label><input id="sDiscount" inputmode="numeric">
    <label>مدت اعتبار تخفیف (روز)</label><input id="sDays" inputmode="numeric">
    <label>هدیه تولد (اختیاری، مثلاً یک شال)</label><input id="sGift">
    <label>متن تبریک ({نام} {تخفیف} {مدت} {هدیه})</label><textarea id="sText" rows="4"></textarea>
    <div class="toolbar" style="margin-top:12px"><button type="button" id="sSave">ذخیره تنظیمات</button></div>
    <div id="sMessage" class="message"></div>`
}));

function fillSettings() {
  el('sVip').value = S.vip.toLocaleString('en-US');
  el('sLoyal').value = S.loyal;
  el('sDiscount').value = S.bDiscount;
  el('sDays').value = S.bDays;
  el('sGift').value = S.bGift;
  el('sText').value = S.bText;
}
el('sVip').addEventListener('input', () => { el('sVip').value = toNumber(el('sVip').value).toLocaleString('en-US'); });

el('sSave').onclick = async () => {
  Object.assign(S, { vip: toNumber(el('sVip').value), loyal: toNumber(el('sLoyal').value),
    bDiscount: Math.min(toNumber(el('sDiscount').value), 10), bDays: toNumber(el('sDays').value),
    bGift: el('sGift').value.trim(), bText: el('sText').value });
  const { error } = await db.from('app_settings').upsert(
    { user_id: currentUserId, key: 'customers', value: S }, { onConflict: 'user_id,key' });
  showMessage(el('sMessage'), error ? 'ذخیره نشد: ' + error.message : 'تنظیمات ذخیره شد.', error ? '#b83d35' : '#388e3c');
  if (!error) applySettings();
};

(async () => {
  const { data: session } = await db.auth.getSession();
  const user = session.session?.user.id;
  if (!user) return;
  currentUserId = currentUserId || user;
  const { data } = await db.from('app_settings').select('value').eq('key', 'customers').maybeSingle();
  if (data) Object.assign(S, data.value);
  S.bDiscount = Math.min(Number(S.bDiscount) || 0, 10);
  fillSettings();
  applySettings();
})();

// فهرست تولدهای این ماه
const birthdayBox = Object.assign(document.createElement('div'), { className: 'section', id: 'birthdayBox' });
customerFormSection.before(birthdayBox);

function renderBirthdays() {
  const now = new Date();
  const today = jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const list = customersCache.filter(c => c.birth_date && jalali(c.birth_date).jm === today.jm)
    .sort((a, b) => jalali(a.birth_date).jd - jalali(b.birth_date).jd);
  birthdayBox.innerHTML = `<h2>🎂 تولدهای ${MONTHS[today.jm - 1]}</h2>`;
  if (!list.length) birthdayBox.insertAdjacentHTML('beforeend', '<div class="detail">این ماه تولدی ثبت نشده است.</div>');
  list.forEach(c => {
    const day = jalali(c.birth_date).jd;
    const row = document.createElement('div');
    row.className = 'toolbar';
    row.style.cssText = 'justify-content:space-between;border-bottom:1px solid #eee8dd;padding:6px 0';
    row.innerHTML = `<span></span><button type="button" class="btn-gold">ارسال تبریک</button>`;
    row.firstChild.textContent = `${day === today.jd ? '🎉 امروز: ' : faNum(day) + ' ' + MONTHS[today.jm - 1] + ': '}${c.full_name}`;
    row.lastChild.onclick = () => sendPanel(c, birthdayText(c));
    birthdayBox.appendChild(row);
  });
}
renderDashboard = (original => () => { original(); renderBirthdays(); })(renderDashboard);
if (customersCache.length) renderBirthdays();
// END

function toTable() {
  const cards = [...customerList.querySelectorAll('.customer-card')];
  if (!cards.length) return;
  const field = (card, label) => {
    const d = [...card.querySelectorAll(':scope > .detail')].find(x => x.textContent.startsWith(label + ':'));
    return d ? d.textContent.slice(label.length + 1).trim() : '—';
  };
  const table = document.createElement('table');
  table.className = 'ctable';
  table.innerHTML = '<thead><tr><th>نام</th><th>شماره تماس</th><th>وضعیت</th><th>تاریخ تولد</th><th>مجموع خرید</th><th>عملیات</th></tr></thead>';
  cards.forEach(card => {
    const body = document.createElement('tbody');
    body.className = 'crow';
    const row = body.insertRow();
    row.insertCell().appendChild(card.querySelector('.customer-name'));
    row.insertCell().textContent = field(card, 'شماره تماس');
    const status = row.insertCell();
    const badges = card.querySelector('.badges');
    if (badges) status.appendChild(badges); else status.textContent = '—';
    row.insertCell().textContent = field(card, 'تاریخ تولد');
    row.insertCell().textContent = field(card, 'مجموع خرید قطعی');
    const actionCell = row.insertCell();
    actionCell.className = 'act-cell';
    [...card.querySelectorAll(':scope > .customer-actions')].reverse()
      .forEach(group => actionCell.appendChild(group));
    const cell = body.insertRow().insertCell();
    cell.colSpan = 6;
    cell.appendChild(card.querySelector('.detail-panel'));
    table.appendChild(body);
  });
  const wrap = document.createElement('div');
  wrap.className = 'ctable-wrap';
  wrap.appendChild(table);
  customerList.innerHTML = '';
  customerList.appendChild(wrap);
}
document.head.insertAdjacentHTML('beforeend', '<style>.ctable .act-cell{white-space:normal;min-width:250px}.ctable .act-cell .customer-actions{flex-wrap:wrap;justify-content:center;margin:3px 0}.ctable .act-cell button{padding:7px 9px}</style>');
