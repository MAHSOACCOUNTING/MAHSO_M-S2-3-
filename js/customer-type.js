'use strict';
/* نوع مشتری: عادی، وفادار، VIP، بدحساب */

const TYPES = {
  normal: { label: 'عادی', icon: '', color: '' },
  loyal: { label: 'وفادار', icon: '⭐', color: '#eef4dc' },
  vip: { label: 'VIP', icon: '👑', color: '#fbefc9' },
  bad: { label: '', icon: '🔴', color: '' }
};
const typeOf = {};
const typeOptions = Object.entries(TYPES)
  .map(([k, t]) => `<option value="${k}">${t.icon} ${t.label}</option>`).join('');

// نوع ناشناخته در دیتابیس به «عادی» تبدیل می‌شود
const typeKey = id => (TYPES[typeOf[id]] ? typeOf[id] : 'normal');

async function loadTypes() {
  // سرور در هر درخواست حداکثر ۱۰۰۰ ردیف می‌دهد؛ پس دسته‌دسته دریافت می‌شود
  const step = 1000;
  for (let from = 0; ; from += step) {
    const { data, error } = await db.from('customers')
      .select('id,customer_type').order('id').range(from, from + step - 1);

    if (error) {
      // قطع اینترنت (حالت آفلاین) پیام خطا نمی‌خواهد
      if (/fetch|network|timeout|load failed|failed to/i.test(error.message || '')) return;
      return notice('نوع مشتری‌ها دریافت نشد: ' + error.message, 'error');
    }

    (data || []).forEach(c => typeOf[c.id] = c.customer_type);
    if (!data || data.length < step) break;
  }
}

async function setType(id, type) {
  const { data, error } = await db.from('customers')
    .update({ customer_type: type }).eq('id', id).select('id');

  if (error || !data || !data.length) {
    notice('نوع مشتری ذخیره نشد.', 'error');
    // نمایش به نوع قبلی برمی‌گردد تا مقدارِ ذخیره‌نشده نشان داده نشود
    if ($('customerSelect').value === id) {
      const previous = typeKey(id);
      $('selectedType').value = previous;
      $('selectedType').style.background = TYPES[previous].color;
    }
    return;
  }
  typeOf[id] = type;
}

// ۱) نشان مشتری در نتیجه جستجو
renderCustomerResults = (original => function (list) {
  original(list);
  $('customerResults').querySelectorAll('[data-id]').forEach(el => {
    const t = TYPES[typeOf[el.dataset.id]];
    if (!t || !t.icon) return;
    el.style.background = t.color;
    el.insertAdjacentHTML('beforeend', ` <b>${t.icon} ${t.label}</b>`);
  });
})(renderCustomerResults);

// ۲) نمایش و تغییر نوع مشتریِ انتخاب‌شده
$('customerResults').insertAdjacentHTML('afterend',
  `<select id="selectedType" style="display:none;margin-top:5px">${typeOptions}</select>`);
$('selectedType').onchange = () =>
  setType($('customerSelect').value, $('selectedType').value);

let shownTypeKey = '';
setInterval(() => {
  const id = $('customerSelect').value;
  const type = typeKey(id);
  const key = id + '|' + type;
  if (key === shownTypeKey) return;
  shownTypeKey = key;
  $('selectedType').style.display = id ? 'block' : 'none';
  $('selectedType').value = type;
  $('selectedType').style.background = TYPES[type].color;
}, 400);

// ۳) انتخاب نوع هنگام ثبت مشتری جدید
document.querySelector('#customerModal .modal-actions').insertAdjacentHTML('beforebegin',
  `<label>نوع مشتری</label><select id="newType" style="width:100%">${typeOptions}</select>`);
$('addCustomerBtn').addEventListener('click', () => $('newType').value = 'normal');
$('saveCustomerBtn').onclick = (original => async function () {
  const before = customers.length;
  await original();
  if (customers.length > before && $('newType').value !== 'normal') {
    await setType(customers[customers.length - 1].id, $('newType').value);
  }
})($('saveCustomerBtn').onclick);

loadTypes();
// END