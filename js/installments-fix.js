'use strict';
/* اصلاحات صفحه اقساط */

const digitsOnly = v => String(v)
  .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  .replace(/[^\d]/g, '');

// ۱) کیبورد فارسی
document.addEventListener('input', e => {
  const i = e.target;
  if (i.tagName !== 'INPUT' || i.inputMode !== 'numeric') return;
  const v = digitsOnly(i.value);
  const shown = v ? Number(v).toLocaleString('en-US') : '';
  if (/[۰-۹٠-٩]/.test(i.value)) i.value = shown;
}, true);

// ۲) جمع صحیح تخصیص‌ها
updateAllocationSum = function () {
  const amount = Number(digitsOnly(el('paymentAmount').value));
  const sum = [...document.querySelectorAll('.allocation-input')]
    .reduce((t, i) => t + Number(digitsOnly(i.value)), 0);
  el('allocationPaymentTotal').textContent = money(amount);
  el('allocationSum').textContent = money(sum);
  const diff = amount - sum;
  if (!amount) showMessage('allocationDifference', 'مبلغ دریافتی را وارد کن.', '#777');
  else if (!diff) showMessage('allocationDifference', 'مبلغ تخصیص کامل است.', '#388e3c');
  else if (diff > 0) showMessage('allocationDifference', 'هنوز ' + money(diff) + ' تخصیص داده نشده است.', '#b83d35');
  else showMessage('allocationDifference', 'مبلغ تخصیص از دریافتی بیشتر است.', '#b83d35');
};

// ۳) تقسیم خودکار از قدیمی‌ترین قسط
el('paymentAmount').addEventListener('input', () => {
  let left = Number(digitsOnly(el('paymentAmount').value));
  for (const row of el('allocationRows').children) {
    const part = Math.min(left, Number(row.dataset.remaining));
    row.querySelector('.allocation-input').value = part ? part.toLocaleString('en-US') : '';
    left -= part;
  }
  updateAllocationSum();
});

// ۴) قسط معوقی که بخشی از آن پرداخت شده
const baseStatus = getInstallmentStatus, baseLabel = statusLabel, baseClass = statusClass;
getInstallmentStatus = item => {
  const s = baseStatus(item);
  return s === 'partial' && item.due_date < todayISO() ? 'late' : s;
};
statusLabel = s => s === 'late' ? 'معوق (پرداخت جزئی)' : baseLabel(s);
statusClass = s => s === 'late' ? 'status-overdue' : baseClass(s);

// ۵) پیام یادآوری با مانده قسط
buildInstallmentMessage = contract => {
  const next = getNextInstallment(contract);
  const overdue = getContractOverdue(contract);
  const lines = [
    'ماه‌سو | یادآوری قسط',
    'مشتری: ' + (getCustomer(contract.customer_id)?.full_name || 'مشتری عزیز')
  ];
  if (next) lines.push(
    'مبلغ قابل پرداخت قسط: ' + money(getInstallmentRemaining(next)),
    'سررسید: ' + formatJalaliDate(next.due_date));
  if (overdue) lines.push('جمع اقساط معوق: ' + money(overdue));
  lines.push('مانده حساب: ' + money(getContractRemaining(contract)),
    'با تشکر | پوشاک ماه‌سو 🌿');
  return lines.join('\n');
};

// ۶) علامت مشتری و پیام‌رسان او (سازگار با ردیف‌های دو جدول و کارت‌ها)
const extra = {};
const MARKS = { loyal: '⭐', vip: '👑', bad: '🔴' };
const appsOf = id => {
  const x = extra[id] || {};
  return [x.rubika_contact && 'روبیکا', x.bale_contact && 'بله', x.other_app_name]
    .filter(Boolean).join(' / ');
};

function decorate() {
  document.querySelectorAll('tbody tr[data-contract-id]').forEach(tr => {
    const contract = contractsCache.find(c => String(c.id) === String(tr.dataset.contractId));
    if (!contract) return;
    const customerId = contract.customer_id;
    const mark = MARKS[extra[customerId]?.customer_type];
    const nameCell = tr.querySelector('td:nth-child(2) strong') || tr.querySelector('td:nth-child(2)');
    if (nameCell && mark && !nameCell.dataset.marked) {
      nameCell.dataset.marked = '1';
      nameCell.append(' ' + mark);
    }
    const shareBtn = tr.querySelector('.share-reminder-btn');
    if (shareBtn) {
      const apps = appsOf(customerId);
      shareBtn.textContent = apps ? 'ارسال در ' + apps : 'اشتراک‌گذاری';
    }
  });

  const q = el('contractSearch').value.trim().toLowerCase();
  const list = contractsCache.filter(c => [
    getCustomer(c.customer_id)?.full_name,
    getCustomer(c.customer_id)?.phone,
    getSale(c.sale_id)?.sale_number
  ].join(' ').toLowerCase().includes(q));
  el('contractList')?.querySelectorAll('.contract-card').forEach((card, i) => {
    // اگر کارت شناسه قرارداد دارد از همان استفاده می‌شود (دقیق‌تر از ترتیب کارت‌ها)
    const byId = card.dataset.contractId
      ? contractsCache.find(c => String(c.id) === String(card.dataset.contractId))
      : null;
    const id = byId ? byId.customer_id : list[i]?.customer_id;
    const mark = MARKS[extra[id]?.customer_type];
    const name = card.querySelector('.contract-name');
    if (name && mark && !name.dataset.marked) {
      name.dataset.marked = '1';
      name.append(' ' + mark);
    }
    const shareBtn = card.querySelector('.share-reminder-btn');
    if (shareBtn) {
      shareBtn.textContent = appsOf(id) ? 'ارسال در ' + appsOf(id) : 'اشتراک‌گذاری';
    }
  });
}

renderContracts = (original => () => { original(); decorate(); })(renderContracts);
el('contractSearch').addEventListener('input', decorate);

openPaymentReceipt = (original => (contract, amount, date) => {
  original(contract, amount, date);
  const apps = appsOf(contract.customer_id);
  el('shareReceiptBtn').textContent = apps ? 'ارسال در ' + apps : 'اشتراک‌گذاری';
})(openPaymentReceipt);

async function loadExtra() {
  const { data, error } = await db.from('customers')
    .select('id,customer_type,rubika_contact,bale_contact,other_app_name');
  if (error) return console.error(error);
  (data || []).forEach(c => extra[c.id] = c);
  if (contractsCache.length) decorate();
}
el('refreshBtn').addEventListener('click', loadExtra);
loadExtra();
// END

// باز کردن پنجره قسط‌بندی دستی بعد از قسطی کردن امانی
const manualPlan = new URLSearchParams(location.search).get('manual');
if (manualPlan) {
  let tries = 0;
  const wait = setInterval(() => {
    tries++;
    const c = contractsCache.find(x => x.sale_id === manualPlan);
    if (c == null) {
      // بعد از حدود ۱۵ ثانیه جستجو متوقف می‌شود
      if (tries >= 30) clearInterval(wait);
      return;
    }
    clearInterval(wait);
    history.replaceState(null, '', 'installments.html');
    openScheduleModal(c);
  }, 500);
}

// افزودن چند ماه شمسی به یک تاریخ (مثلاً ۳۱ شهریور + ۱ ماه = ۳۰ مهر)
function addJalaliMonths(iso, months) {
  const [y, m, d] = iso.split('-').map(Number);
  const j = jalaali.toJalaali(y, m, d);
  let jm = j.jm - 1 + months;
  const jy = j.jy + Math.floor(jm / 12);
  jm = ((jm % 12) + 12) % 12 + 1;
  const jd = Math.min(j.jd, jalaali.jalaaliMonthLength(jy, jm));
  const g = jalaali.toGregorian(jy, jm, jd);
  return g.gy + '-' + String(g.gm).padStart(2, '0') + '-' + String(g.gd).padStart(2, '0');
}

// ساخت برنامه اقساط خودکار (ماهانه و مساوی) برای قرارداد تازه‌ساخته‌شده
async function createAutoSchedule(contract) {
  try {
    // اگر قبلاً برنامه ساخته شده، کاری انجام نمی‌شود
    if (getContractSchedule(contract.id).length) return;

    const count = Number(contract.installment_count || 0);
    const expected = Math.max(
      0,
      Number(contract.total_amount || 0) - Number(contract.initial_paid_amount || 0)
    );

    if (!count || count < 1 || expected < count) {
      throw new Error('تعداد اقساط یا مبلغ مانده مناسب نیست.');
    }

    const first = contract.next_due_date || todayISO();
    const base = Math.floor(expected / count);
    const installments = [];
    let used = 0;

    for (let i = 0; i < count; i++) {
      // باقیمانده تقسیم به آخرین قسط اضافه می‌شود
      const amount = i === count - 1 ? expected - used : base;
      used += amount;
      installments.push({
        id: null,
        installment_number: i + 1,
        due_date: addJalaliMonths(first, i),
        amount: amount
      });
    }

    const { error } = await db.rpc('save_installment_schedule', {
      p_contract_id: contract.id,
      p_installments: installments
    });

    if (error) throw error;

    await loadData();

    showMessage(
      'pageMessage',
      'برنامه اقساط خودکار (ماهانه و مساوی) ساخته شد. از دکمه «برنامه اقساط» می‌توانی آن را ویرایش کنی.',
      '#388e3c'
    );

  } catch (e) {
    console.error(e);
    showMessage(
      'pageMessage',
      'ساخت خودکار اقساط انجام نشد: ' + (e.message || 'خطای نامشخص') +
      ' | برنامه را دستی بساز.',
      '#b83d35'
    );
    openScheduleModal(contract);
  }
}

// قسط‌بندی خودکار بعد از قسطی کردن امانی
const autoPlan = new URLSearchParams(location.search).get('auto');
if (autoPlan) {
  let autoTries = 0;
  const waitAuto = setInterval(() => {
    autoTries++;
    const c = contractsCache.find(x => x.sale_id === autoPlan);
    if (c == null) {
      // بعد از حدود ۱۵ ثانیه جستجو متوقف می‌شود
      if (autoTries >= 30) clearInterval(waitAuto);
      return;
    }
    clearInterval(waitAuto);
    history.replaceState(null, '', 'installments.html');
    createAutoSchedule(c);
  }, 500);
}