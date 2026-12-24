'use strict';
/* استفاده از بستانکاری مشتری */
let credit = 0, balance = 0, creditCustomer = '';

$('customerResults').insertAdjacentHTML('afterend', `<div id="creditBox" style="display:none;margin-top:5px">
  <div id="creditBalance"></div>
  <input id="creditInput" type="text" inputmode="numeric" class="control" placeholder="مبلغ استفاده از بستانکاری">
  <label id="creditDownRow"><input type="checkbox" id="creditAsDown" checked style="width:auto"> جزو پیش‌پرداخت ۵۰٪</label>
</div>`);

const countedDown = () => $('creditAsDown').checked;
const cashPaid = paid;
paid = () => cashPaid() + credit;

function refreshCredit() {
  window.creditDown = countedDown() ? credit : 0;
  updateTotals();
}

$('creditInput').oninput = () => {
  const typed = Number(normalizeDigits($('creditInput').value).replace(/[^\d]/g, ''));
  credit = Math.min(typed, balance, totals().total);
  $('creditInput').value = credit ? credit.toLocaleString('en-US') : '';
  refreshCredit();
};
$('creditAsDown').onchange = refreshCredit;

// اگر بعد از وارد کردن بستانکاری، مبلغ فاکتور کم شد (مثلاً حذف یک کالا)، بستانکاری هم با آن کم می‌شود
updateTotals = (original => function () {
  const totalNow = totals().total;
  if (credit > totalNow) {
    credit = Math.max(0, totalNow);
    $('creditInput').value = credit ? credit.toLocaleString('en-US') : '';
    window.creditDown = countedDown() ? credit : 0;
  }
  original();
})(updateTotals);

setInterval(async () => {
  $('creditDownRow').style.display = saleType() === 'installment' ? 'block' : 'none';
  const id = $('customerSelect').value;
  if (id === creditCustomer) return;
  creditCustomer = id;
  credit = balance = 0;
  $('creditInput').value = '';
  $('creditBox').style.display = 'none';
  refreshCredit();
  if (!id) return;
  const { data, error } = await db.rpc('customer_credit_balance', { p_customer: id });
  if (error) return notice('بستانکاری دریافت نشد: ' + error.message, 'error');
  if (id !== creditCustomer || !(data > 0)) return;
  balance = Number(data);
  $('creditBalance').textContent = 'بستانکاری مشتری: ' + fa(balance) + ' تومان';
  $('creditBox').style.display = 'block';
}, 400);

const downTooLow = () =>
  paid() - (countedDown() ? 0 : credit) < Math.ceil(totals().total * 0.5);

generateInstallmentPlan = (original => function () {
  if (credit && downTooLow()) {
    installmentPlan = [];
    $('installmentPlanList').innerHTML = '';
    $('installmentPlanSummary').textContent = 'پیش‌پرداخت به حداقل ۵۰ درصد نرسیده است.';
    return;
  }
  original();
})(generateInstallmentPlan);

validatePayments = (original => function () {
  if (!credit) return original();
  const type = saleType(), total = totals().total;
  const valid = allowedAccounts();
  for (const p of payments) {
    if (!valid.some(a => a.id === p.account_id) || !(Number(p.amount) > 0))
      throw Error('حساب و مبلغ هر پرداخت را کامل کنید.');
  }
  if (['cash', 'pos'].includes(type) && payments.length > 1) throw Error('فقط یک پرداخت مجاز است.');
  if (paid() > total) throw Error('دریافتی و بستانکاری از مبلغ فاکتور بیشتر است.');
  if (['cash', 'pos', 'mixed'].includes(type) && paid() !== total)
    throw Error('دریافتی و بستانکاری باید برابر مبلغ فاکتور باشد.');
  if (type === 'installment' && downTooLow()) throw Error('پیش‌پرداخت باید حداقل ۵۰ درصد باشد.');
  return payments.map(p => ({ account_id: p.account_id, amount: Number(p.amount) }));
})(validatePayments);

const plainRpc = db.rpc.bind(db);
db.rpc = (name, args, ...rest) => name === 'post_sale_complete' && credit
  ? plainRpc('post_sale_credit', { ...args, p_credit: credit, p_credit_as_down: countedDown() }, ...rest)
  : plainRpc(name, args, ...rest);
// END

// پیام موفقیت بعد از ۱۰ ثانیه پاک شود
let noticeTimer;
notice = (original => (msg, type) => {
  original(msg, type);
  clearTimeout(noticeTimer);
  if (type !== 'error') noticeTimer = setTimeout(hideNotice, 10000);
})(notice);
if (document.querySelector('.notice.success')) noticeTimer = setTimeout(hideNotice, 10000);

// نوع مشتری و بستانکاری روبه‌روی هم
const creditRow = document.createElement('div');
creditRow.style.cssText = 'grid-column:1/-1;display:flex;gap:8px;align-items:flex-start';
document.querySelector('.invoice-meta').appendChild(creditRow);
for (const id of ['selectedType', 'creditBox']) {
  const item = $(id);
  // اگر عنصری پیدا نشد (مثلاً فایل نوع مشتری بارگذاری نشده)، بقیه کارها ادامه پیدا می‌کند
  if (!item) continue;
  item.style.flex = '1';
  item.style.minWidth = '0';
  item.style.marginTop = '0';
  creditRow.appendChild(item);
}

const creditStyle = document.createElement('style');
creditStyle.textContent = `
#selectedType{flex:0 0 auto!important;width:auto;font:11px Tahoma;padding:5px 10px;border-radius:20px;border:1px solid #e4ddce}
#creditBox{background:#f1f3e7;border:1px solid #dfe4d4;border-radius:12px;padding:5px 9px;font-size:11px}
#creditBalance{font-weight:bold;color:#596d43}
#creditInput{padding:4px 8px!important;font-size:11px!important;margin-top:3px}
#creditDownRow{font-size:10px;margin-top:3px}
`;
document.head.appendChild(creditStyle);