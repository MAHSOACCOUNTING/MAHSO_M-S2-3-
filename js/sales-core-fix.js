'use strict';
/* اصلاحات هسته صفحه فروش
   این فایل باید بعد از اسکریپت اصلی صفحه و قبل از sales-fix.js و بقیه اصلاحات بارگذاری شود. */
(() => {

  // پیام غیرمزاحم (بدون اسکرول به بالای صفحه)
  const toast = (message, type) =>
    window.mahsoToast ? window.mahsoToast(message, type || 'warning') : notice(message, 'error');

  // فقط ارقام: ارقام فارسی و عربی به انگلیسی تبدیل می‌شوند و ویرگول و بقیه نویسه‌ها حذف می‌شوند
  const clean = v => normalizeDigits(String(v ?? '')).replace(/[^\d]/g, '');

  /* ---------- ۱) ویرایش سبد: پذیرش ارقام فارسی و تخفیف بدون پرش ---------- */

  window.editCart = (i, key, val) => {
    const x = cart[i];
    if (!x) return;

    const raw = clean(val);
    const n = raw === '' ? 0 : Number(raw);

    if ((key === 'quantity' || key === 'unit_price') && n < 1) {
      notice('مقدار واردشده معتبر نیست.', 'error');
      renderCart();
      return;
    }

    if (key === 'quantity' && n > x.stock_quantity) {
      notice('تعداد از موجودی بیشتر است.', 'error');
      renderCart();
      return;
    }

    if (key === 'item_discount') {
      const max = Math.floor(x.quantity * x.unit_price * 0.1);
      let discount = n;

      // اگر تخفیف بیشتر از ۱۰ درصد بود، به حداکثر مجاز رسانده می‌شود
      if (discount > max) {
        discount = max;
        toast('تخفیف هر ردیف حداکثر ۱۰ درصد است.', 'warning');
      }

      x.item_discount = discount;

      const row = $('cartBody').rows[i];
      if (row) {
        const input = row.cells[5].querySelector('input');
        if (input) input.value = discount ? String(discount) : '';
        row.cells[6].textContent = fa(x.quantity * x.unit_price - discount);
      }

      updateTotals();
      return;
    }

    x[key] = n;

    const newMax = Math.floor(x.quantity * x.unit_price * 0.1);
    if (x.item_discount > newMax) x.item_discount = newMax;

    renderCart();
  };

  /* ---------- ۲) ویرایش پرداخت: پذیرش ارقام فارسی ---------- */

  window.editPayment = (i, key, val) => {
    const p = payments[i];
    if (!p) return;

    if (key === 'account_id') {
      p.account_id = val;
    }

    if (key === 'amount') {
      const raw = clean(val);
      const n = raw === '' ? 0 : Number(raw);

      if (!Number.isSafeInteger(n) || n < 0) {
        notice('مبلغ پرداخت باید عدد صحیح و صفر یا بیشتر باشد.', 'error');
        renderPayments();
        return;
      }

      p.amount = n;

      // رقم‌های فارسی تایپ‌شده به انگلیسی تبدیل می‌شوند
      const input = document.activeElement;
      if (input && input.tagName === 'INPUT') {
        input.value = n ? String(n) : '';
      }
    }

    updateTotals();
  };

  /* ---------- ۳) برنامه اقساط: ماه شمسی و ویرایش بدون پرش ---------- */

  // افزودن چند ماه شمسی به یک تاریخ میلادی (مثلاً ۳۱ شهریور + ۱ ماه = ۳۰ مهر)
  function addJalaliMonthsIso(iso, months) {
    const [y, m, d] = iso.split('-').map(Number);
    const j = jalaali.toJalaali(y, m, d);

    let jm = j.jm - 1 + months;
    const jy = j.jy + Math.floor(jm / 12);
    jm = ((jm % 12) + 12) % 12 + 1;

    const jd = Math.min(j.jd, jalaali.jalaaliMonthLength(jy, jm));
    const g = jalaali.toGregorian(jy, jm, jd);

    return g.gy + '-' +
      String(g.gm).padStart(2, '0') + '-' +
      String(g.gd).padStart(2, '0');
  }

  let lastPlanKey = '';

  function updateInstallmentSummary() {
    const remaining = totals().total - paid();

    const sum = installmentPlan.reduce(
      (total, item) => total + Number(item.amount || 0), 0
    );

    const difference = sum - remaining;

    let statusText;

    if (difference === 0) {
      statusText = 'جمع اقساط با مانده قرارداد برابر است.';
    } else if (difference > 0) {
      statusText = 'مبلغ اقساط ' + difference.toLocaleString('fa-IR') +
        ' تومان بیشتر از مانده قرارداد است.';
    } else {
      statusText = 'مبلغ اقساط ' + Math.abs(difference).toLocaleString('fa-IR') +
        ' تومان کمتر از مانده قرارداد است.';
    }

    $('installmentPlanSummary').innerHTML = `
      <div>مانده قابل تقسیط: ${remaining.toLocaleString('fa-IR')} تومان</div>
      <div>جمع اقساط: ${sum.toLocaleString('fa-IR')} تومان</div>
      <div style="margin-top:6px;color:${difference === 0 ? '#596d43' : '#b45309'}">
        ${statusText}
      </div>
    `;
  }

  window.renderInstallmentPlan = function () {
    updateInstallmentSummary();

    $('installmentPlanList').innerHTML = installmentPlan.map((item, index) => `
      <div class="payment-item" style="margin-top:10px">
        <div>
          <label>قسط ${index + 1} - مبلغ (تومان)</label>
          <input type="text"
            inputmode="numeric"
            value="${Number(item.amount).toLocaleString('en-US')}"
            onchange="editInstallment(${index},'amount',this.value,this)">
        </div>

        <div>
          <label>تاریخ سررسید (شمسی)</label>
          <input type="text"
            inputmode="numeric"
            placeholder="انتخاب تاریخ"
            data-installment-index="${index}"
            value="${isoToJalali(item.due_date)}"
            readonly
            onclick="openJalaliCalendar(this)">
        </div>
      </div>
    `).join('');
  };

  window.generateInstallmentPlan = function () {
    const count = Number(clean($('installmentCount').value));
    const firstDate = $('nextDue').value;
    const remaining = totals().total - paid();

    const summary = $('installmentPlanSummary');
    const list = $('installmentPlanList');

    if (!count || count < 1 || !firstDate || remaining <= 0) {
      installmentPlan = [];
      lastPlanKey = '';
      summary.textContent =
        'تعداد اقساط، اولین سررسید و پیش‌پرداخت را مشخص کنید.';
      list.innerHTML = '';
      return;
    }

    if (count > remaining) {
      installmentPlan = [];
      lastPlanKey = '';
      summary.textContent = 'تعداد اقساط از مبلغ مانده بیشتر است.';
      list.innerHTML = '';
      return;
    }

    // تاریخ‌های ویرایش‌شده فقط وقتی نگه داشته می‌شوند که اولین سررسید و تعداد اقساط عوض نشده باشد
    const key = firstDate + '|' + count;
    const keepDates = key === lastPlanKey;
    const old = installmentPlan.slice();
    lastPlanKey = key;

    const base = Math.floor(remaining / count);
    const extra = remaining - base * count;

    installmentPlan = [];

    for (let i = 0; i < count; i++) {
      installmentPlan.push({
        installment_number: i + 1,
        due_date: keepDates && old[i] && old[i].due_date
          ? old[i].due_date
          : addJalaliMonthsIso(firstDate, i),
        amount: base + (i === count - 1 ? extra : 0)
      });
    }

    renderInstallmentPlan();
  };

  window.editInstallment = (index, key, value, inputElement) => {
    const item = installmentPlan[index];
    if (!item) return;

    if (key === 'amount') {
      const raw = clean(value);
      const amount = raw === '' ? 0 : Number(raw);

      if (!Number.isSafeInteger(amount) || amount <= 0) {
        notice('مبلغ قسط معتبر نیست.', 'error');
        renderInstallmentPlan();
        return;
      }

      item.amount = amount;

      if (inputElement) {
        inputElement.value = amount.toLocaleString('en-US');
      }
    }

    if (key === 'due_date') {
      const isoDate = jalaliToIso(value);

      if (!isoDate) {
        notice('تاریخ شمسی معتبر نیست. مثال: ۱۴۰۵/۰۲/۱۵', 'error');
        renderInstallmentPlan();
        return;
      }

      item.due_date = isoDate;

      const input = document.querySelector(
        '[data-installment-index="' + index + '"]'
      );

      if (input) input.value = isoToJalali(isoDate);
    }

    // فقط خلاصه به‌روز می‌شود تا فهرست اقساط (و فوکوس) نپرد
    updateInstallmentSummary();
  };

  // تغییر تعداد اقساط، برنامه را دوباره می‌سازد
  $('installmentCount').addEventListener('input', () => {
    if (saleType() === 'installment') generateInstallmentPlan();
  });

  /* ---------- ۴) جستجوی مشتری با ارقام فارسی و املای عربی ---------- */

  $('customerSearch').addEventListener('input', () => {
    const q = normalizeText(normalizeDigits($('customerSearch').value.trim()));
    if (!q) return;

    const results = customers.filter(c =>
      normalizeText(c.full_name).includes(q) ||
      normalizeDigits(c.phone || '').includes(q)
    );

    renderCustomerResults(results);
  });

  /* ---------- ۵) ثبت نهایی: مدیریت خطای ذخیره اقساط ---------- */

  window.postSale = async function () {
    validateSale();

    const pay = validatePayments();
    const t = saleType();

    const count = Number(clean($('installmentCount').value));
    const remainingAmount = totals().total - paid();

    // بررسی برنامه اقساط قبل از ثبت نهایی (فقط اگر مانده‌ای برای تقسیط هست)
    if (t === 'installment' && remainingAmount > 0) {
      if (!count || count < 1) {
        throw Error('تعداد اقساط معتبر نیست.');
      }

      if (!installmentPlan.length || installmentPlan.length !== count) {
        throw Error('برنامه اقساط کامل نیست. تعداد اقساط و اولین سررسید را بررسی کنید.');
      }

      const planTotal = installmentPlan.reduce(
        (sum, item) => sum + Number(item.amount), 0
      );

      if (planTotal !== remainingAmount) {
        throw Error('جمع مبلغ اقساط باید دقیقاً برابر با مانده قرارداد باشد.');
      }

      if (installmentPlan.some(item =>
        !item.due_date ||
        !Number.isInteger(Number(item.amount)) ||
        Number(item.amount) <= 0
      )) {
        throw Error('مبلغ یا تاریخ یکی از اقساط معتبر نیست.');
      }
    }

    await saveDraft();

    const saleId = currentSaleId;

    const args = {
      p_sale_id: saleId,
      p_payments: pay,
      p_installment_count: t === 'installment' ? count : null,
      p_start_date: t === 'installment'
        ? $('installmentStart').value : today(),
      p_next_due_date: t === 'installment'
        ? $('nextDue').value : null,
      p_contract_notes: t === 'installment'
        ? ($('contractNotes').value.trim() || null) : null
    };

    const { data, error } = await db.rpc('post_sale_complete', args);

    if (error) throw error;

    if (!data || data.success !== true || data.status !== 'posted') {
      throw Error(data?.message || data?.error || 'ثبت نهایی تأیید نشد.');
    }

    // ذخیره برنامه اقساط؛ اگر خطا داد، فروش ثبت‌شده است و فرم باید پاک شود
    let scheduleFailed = false;

    if (t === 'installment' && remainingAmount > 0) {
      if (!data.contract_id) {
        scheduleFailed = true;
      } else {
        const result = await db.rpc('save_installment_schedule', {
          p_contract_id: data.contract_id,
          p_installments: installmentPlan.map(item => ({
            installment_number: item.installment_number,
            due_date: item.due_date,
            amount: Number(item.amount)
          }))
        });

        if (result.error) {
          console.error('Installment schedule error:', result.error);
          scheduleFailed = true;
        } else if (!result.data || result.data.success !== true) {
          scheduleFailed = true;
        }
      }
    }

    const { error: cleanupError } = await db
      .from('sale_draft_payments')
      .delete()
      .eq('sale_id', saleId);

    if (cleanupError) {
      console.error('Draft payments cleanup error:', cleanupError);
    }

    $('statusText').textContent = 'فروش با موفقیت ثبت نهایی شد.';
    notice('فاکتور با موفقیت ثبت شد.', 'success');

    currentSaleId = null;
    cart = [];
    payments = [];

    $('invoiceNumber').value = 'پس از ذخیره پیش‌نویس';
    $('saleNotes').value = '';
    $('contractNotes').value = '';
    $('customerSelect').value = '';
    $('customerSearch').value = '';
    $('customerResults').style.display = 'none';

    renderCart();
    renderPayments();
    await loadData();
    await loadDrafts();

    if (scheduleFailed) {
      notice(
        'فروش ثبت شد، اما برنامه اقساط ذخیره نشد. فاکتور را دوباره ثبت نکن. برنامه اقساط را از صفحه اقساط بساز.',
        'error'
      );

      const go = await mahsoConfirm({
        title: 'برنامه اقساط ذخیره نشد',
        message: 'فروش ثبت شده است، اما برنامه اقساط ساخته نشد. به صفحه اقساط بروم تا برنامه را بسازی؟',
        icon: '!',
        confirmText: 'بله، برو به صفحه اقساط'
      });

      if (go) {
        location.href = 'installments.html?manual=' + encodeURIComponent(saleId);
      }
    }
  };

})();