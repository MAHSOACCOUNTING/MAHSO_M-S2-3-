'use strict';
/* اصلاحات صفحه فروش ماه‌سو */

// ۱) تبدیل رقم فارسی و عربی، قبل از اینکه صفحه مقدار را بخواند
document.addEventListener('input', e => {
  const el = e.target;
  if (el.tagName !== 'INPUT' || el.inputMode !== 'numeric') return;
  if (/JalaliStart|DueJalali/.test(el.id)) return;
  const v = normalizeDigits(el.value).replace(/[٬،]/g, '');
  if (v !== el.value) el.value = v;
}, true);

$('installmentCount').type = 'text';
$('installmentCount').inputMode = 'numeric';
$('installmentCount').addEventListener('input', () => generateInstallmentPlan());

// ۲) برنامه اقساط با ماه شمسی و حفظ تغییرات دستی
let planKey = '';

function addJalaliMonths(iso, months) {
  const [gy, gm, gd] = iso.split('-').map(Number);
  const j = jalaali.toJalaali(gy, gm, gd);
  const total = j.jm - 1 + months;
  const y = j.jy + Math.floor(total / 12);
  const m = total % 12 + 1;
  const d = Math.min(j.jd, jalaali.jalaaliMonthLength(y, m));
  return jalaliToIso(y + '/' + m + '/' + d);
}

generateInstallmentPlan = function () {
  const count = Number($('installmentCount').value);
  const first = $('nextDue').value;
  const rest = totals().total - paid();

  // پیام روشن وقتی تعداد اقساط از سقف مجاز بیشتر است
  if (Number.isInteger(count) && count > 60) {
    installmentPlan = [];
    $('installmentPlanSummary').textContent = 'حداکثر ۶۰ قسط مجاز است.';
    $('installmentPlanList').innerHTML = '';
    return;
  }

  if (!Number.isInteger(count) || count < 1 || count > 60 || !first || rest <= 0) {
    installmentPlan = [];
    $('installmentPlanSummary').textContent =
      'تعداد اقساط، اولین سررسید و پیش‌پرداخت را مشخص کنید.';
    $('installmentPlanList').innerHTML = '';
    return;
  }

  const key = count + '|' + first;
  const old = key === planKey ? installmentPlan : [];
  planKey = key;

  let manual = old.filter(x => x.manual);
  let manualSum = manual.reduce((s, x) => s + x.amount, 0);
  if (manual.length && manual.length < count && rest - manualSum < count - manual.length) {
    manual = [];
    manualSum = 0;
    old.forEach(x => x.manual = false);
    notice('مبلغ‌های دستی از مانده بیشتر شد؛ اقساط دوباره تقسیم شدند.', 'info');
  }

  const autoCount = count - manual.length;
  const base = autoCount ? Math.floor((rest - manualSum) / autoCount) : 0;
  let extra = autoCount ? rest - manualSum - base * autoCount : 0;

  installmentPlan = [];
  for (let i = 0; i < count; i++) {
    const o = old[i] || {};
    let amount = o.amount;
    if (!o.manual) {
      amount = base + extra;   // باقی‌مانده تقسیم روی اولین قسط خودکار
      extra = 0;
    }
    installmentPlan.push({
      installment_number: i + 1,
      due_date: o.manualDate ? o.due_date : addJalaliMonths(first, i),
      amount,
      manual: !!o.manual,
      manualDate: !!o.manualDate
    });
  }
  renderInstallmentPlan();
};

const originalEditInstallment = window.editInstallment;
// پارامتر چهارم (خود کادر ورودی) هم به تابع اصلی داده می‌شود
window.editInstallment = (i, key, value, inputElement) => {
  const item = installmentPlan[i];
  if (!item) return;
  if (key === 'amount') {
    value = normalizeDigits(value).replace(/[,٬،]/g, '');
    if (Number(value) !== item.amount && Number(value) > 0) item.manual = true;
  }
  if (key === 'due_date') item.manualDate = true;
  originalEditInstallment(i, key, value, inputElement);
};

// ۳) انصراف: کل فرم پاک شود (پیش‌نویس‌ها باقی می‌مانند)
$('cancelBtn').onclick = async () => {
  if (await mahsoConfirm({
    title: 'پاک‌کردن اطلاعات فاکتور',
    message: 'سبد خرید و تمام اطلاعات واردشده پاک شود؟',
    icon: '!',
    confirmText: 'بله، پاک شود',
    danger: true
  })) location.reload();
};

// ۴) فروش ثبت شده ولی اقساط ذخیره نشده
const originalPostSale = postSale;
postSale = async function () {
  try {
    await originalPostSale();
  } catch (e) {
    if (!/فروش ثبت شده|شناسه قرارداد/.test(e.message)) throw e;
    mahsoToast('فاکتور ' + $('invoiceNumber').value +
      ' ثبت شد ولی برنامه اقساط ذخیره نشد.\n' +
      'دوباره ثبتش نکنید و از این پیام عکس بگیرید.','warning');
    setTimeout(() => location.reload(), 5000);
  }
};

// ۵) پیش‌نویس اقساطی هم حداقل ۵۰ درصد پیش‌پرداخت لازم دارد
saveDraft = (original => async function () {
  if (saleType() === 'installment') {
    const received = payments
      .filter(p => p.account_id)
      .reduce((s, p) => s + Number(p.amount || 0), 0);
    if (received + (window.creditDown || 0) < Math.ceil(totals().total * 0.5)) {
      throw Error('پیش‌پرداخت اقساط باید حداقل ۵۰ درصد مبلغ فاکتور باشد.');
    }
  }
  return original();
})(saveDraft);

// ۶) تا پیش‌پرداخت به نصف نرسد، برنامه اقساط نمایش داده نشود
generateInstallmentPlan = (original => function () {
  const half = Math.ceil(totals().total * 0.5);
  if (paid() < half) {
    installmentPlan = [];
    $('installmentPlanList').innerHTML = '';
    $('installmentPlanSummary').textContent =
      'ابتدا حداقل ' + fa(half) + ' تومان پیش‌پرداخت وارد کنید.';
    return;
  }
  original();
})(generateInstallmentPlan);

// END