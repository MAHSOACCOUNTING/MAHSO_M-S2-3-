'use strict';
/* فیش فروش برای فیش‌پرینتر */
(() => {
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
};
let pending = null;

function snapshot() {
  const t = totals();
  return {
    no: $('invoiceNumber').value.startsWith('MH') ? $('invoiceNumber').value : 'پیش‌فاکتور',
    date: $('saleDateJalali').value,
    customer: $('customerSearch').value || 'مشتری عادی',
    items: cart.map(x => ({ name: `${x.name} ${x.color || ''} ${x.size || ''}`.replace(/\s+/g, ' ').trim(), qty: x.quantity,
      price: x.unit_price, total: x.quantity * x.unit_price - x.item_discount })),
    discount: t.dis, total: t.total, paid: paid(),
    plan: saleType() === 'installment'
      ? installmentPlan.map(x => [isoToJalali(x.due_date), x.amount]) : []
  };
}

function print() {
  const r = read('mahso_receipt', null);
  if (!r) return notice('فیش فقط بعد از ثبت نهایی چاپ می‌شود.', 'error');
  const s = read('mahso_receipt_set', { width: 80, head: 'پوشاک ماه‌سو', foot: 'از خرید شما سپاسگزاریم 🌿' });
  const line = (a, b) => `<div class="l"><span>${a}</span><b>${b}</b></div>`;
  const lines = text => esc(text).replace(/\n/g, '<br>');
  $('receipt')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="receipt">
    <style>
      #receipt{display:none}
      @media print{
        @page{size:${s.width}mm auto;margin:0}
        body{background:#fff!important;margin:0!important}
        body>*:not(#receipt){display:none!important}
        #receipt{display:block!important;width:${s.width - 8}mm;margin:0 auto;font:${s.width < 70 ? 10 : 12}px Tahoma;color:#000;text-align:center;line-height:1.7}
        #receipt img{max-width:60%;max-height:28mm}
        #receipt .l{display:flex;justify-content:space-between;gap:6px;text-align:right}
        #receipt hr{border:0;border-top:1px dashed #000}
      }
    </style>
    ${s.logo ? `<img src="${s.logo}">` : ''}
    <div><b>${lines(s.head)}</b></div>
    <div>${esc(r.no)} | ${esc(r.date)}</div><div>${esc(r.customer)}</div><hr>
    ${r.items.map(x => `<div style="text-align:right">${esc(x.name)}</div>${line(`${fa(x.qty)} × ${fa(x.price)}`, fa(x.total))}`).join('')}<hr>
    ${r.discount ? line('تخفیف', fa(r.discount)) : ''}${line('قابل پرداخت (تومان)', fa(r.total))}
    ${line('دریافتی', fa(r.paid))}${r.total > r.paid ? line('مانده', fa(r.total - r.paid)) : ''}
    ${r.plan.map((p, i) => line(`قسط ${fa(i + 1)} - ${p[0]}`, fa(p[1]))).join('')}
    <hr><div>${lines(s.foot)}</div></div>`);
  setTimeout(() => window.print(), 300);
}

function settings() {
  const s = read('mahso_receipt_set', { width: 80, head: 'پوشاک ماه‌سو', foot: 'از خرید شما سپاسگزاریم 🌿' });
  const panel = document.createElement('div');
  panel.className = 'modal';
  panel.innerHTML = `<div class="modal-box"><h3>تنظیم فیش</h3>
    <label>لوگو</label><input type="file" accept="image/*" id="rLogo">
    <label>عرض کاغذ</label><select id="rWidth" class="control"><option value="80">۸۰ میلی‌متر</option><option value="58">۵۸ میلی‌متر</option></select>
    <label>بالای فیش (نام، آدرس، تلفن)</label><textarea id="rHead" rows="3" class="control"></textarea>
    <label>پایین فیش</label><textarea id="rFoot" rows="2" class="control"></textarea>
    <div class="modal-actions"><button class="btn btn-green" id="rSave">ذخیره</button><button class="btn btn-soft" id="rClose">بستن</button></div></div>`;
  document.body.appendChild(panel);
  $('rWidth').value = s.width;
  $('rHead').value = s.head;
  $('rFoot').value = s.foot;
  $('rLogo').onchange = () => {
    const file = $('rLogo').files[0];
    // اگر کاربر انتخاب فایل را لغو کرد، کاری انجام نمی‌شود
    if (!file) return;
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, 320 / image.width);
      const canvas = document.createElement('canvas');
      canvas.width = image.width * scale;
      canvas.height = image.height * scale;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      s.logo = canvas.toDataURL('image/png');
      URL.revokeObjectURL(image.src);
    };
    image.src = URL.createObjectURL(file);
  };
  $('rClose').onclick = () => panel.remove();
  $('rSave').onclick = () => {
    Object.assign(s, { width: Number($('rWidth').value), head: $('rHead').value, foot: $('rFoot').value });
    localStorage.setItem('mahso_receipt_set', JSON.stringify(s));
    panel.remove();
    notice('تنظیم فیش ذخیره شد.', 'success');
  };
}

saveDraft = (original => async function () {
  const result = await original();
  pending = snapshot();
  return result;
})(saveDraft);

postSale = (original => async function () {
  pending = null;
  $('statusText').textContent = '';
  await original();
  if (pending && $('statusText').textContent.includes('ثبت نهایی شد'))
    localStorage.setItem('mahso_receipt', JSON.stringify(pending));
})(postSale);

openSendPanel = (original => async function (msg) {
  await original(msg);
  const list = document.body.querySelector('.send-buttons');
  if (!list) return;
  const button = document.createElement('button');
  button.className = 'btn btn-green';
  button.textContent = '🖨 چاپ فیش';
  button.onclick = print;
  list.prepend(button);
})(openSendPanel);

$('printBtn').textContent = '▣ چاپ فیش';
$('printBtn').onclick = print;
$('printBtn').insertAdjacentHTML('afterend', '<button type="button" class="btn btn-soft" id="receiptSet">⚙ تنظیم فیش</button>');
$('receiptSet').onclick = settings;
})();
// END

// کلید فعال/غیرفعال کردن چاپ (پیش‌فرض: خاموش)
(() => {
const printOn = () => localStorage.getItem('mahso_print_on') === '1';
$('receiptSet').insertAdjacentHTML('afterend',
  '<label style="display:block;margin-top:8px"><input type="checkbox" id="printOn" style="width:auto"> چاپ فیش فعال باشد</label>');
const apply = () => {
  $('printBtn').style.display = printOn() ? '' : 'none';
  $('receiptSet').style.display = printOn() ? '' : 'none';
};
$('printOn').checked = printOn();
$('printOn').onchange = () => {
  localStorage.setItem('mahso_print_on', $('printOn').checked ? '1' : '0');
  apply();
};
apply();

openSendPanel = (original => async function (msg) {
  await original(msg);
  const buttons = [...document.querySelectorAll('.send-buttons button')];
  const printButton = buttons.find(b => b.textContent.includes('چاپ فیش'));
  if (printButton === undefined) return;
  if (printOn() === false) return printButton.remove();
  // اگر بعد از چاپ کادر بسته شد، دوباره باز شود
  printButton.addEventListener('click', () => setTimeout(() => {
    if (document.querySelector('.send-buttons') === null) openSendPanel(msg);
  }, 1500));
})(openSendPanel);
})();