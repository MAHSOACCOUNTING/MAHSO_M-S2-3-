'use strict';
/* قسطی کردن مانده فاکتورهای امانی (صفحه امانی و تسویه) */

(function () {

  const list = document.getElementById('list');
  if (!list) return;

  // نمایش پیام: اگر تابع warn صفحه وجود داشت (با اسکرول به بالا)، وگرنه say
  const notify = text => (typeof warn === 'function' ? warn(text) : say(text));

  let timer = null;
  let busy = false;
  let again = false;

  async function addControls() {

    // اگر در حال اجراست، بعد از پایانش یک بار دیگر اجرا می‌شود
    if (busy) {
      again = true;
      return;
    }

    busy = true;

    try {

      const { data, error } = await db.rpc('consignment_open');

      if (error || !data) return;

      for (const card of list.children) {

        if (card.dataset.inst) continue;

        const r = data.find(x =>
          new RegExp('MH-S-' + x.sale_number + '(?=\\D|$)').test(card.textContent)
        );

        if (!r) continue;

        card.dataset.inst = '1';

        card.insertAdjacentHTML('beforeend',
          '<input class="count" inputmode="numeric" placeholder="تعداد اقساط">' +
          '<select class="mode">' +
            '<option value="auto">قسط‌بندی خودکار (ماهانه و مساوی)</option>' +
            '<option value="manual">قسط‌بندی دستی (تاریخ و مبلغ دلخواه)</option>' +
          '</select>' +
          '<button class="soft">قسطی کردن مانده</button>'
        );

        const button = card.lastElementChild;
        const countInput = card.querySelector('.count');
        const modeSelect = card.querySelector('.mode');

        const reset = () => {
          delete button.dataset.sure;
          delete button.dataset.at;
          button.textContent = 'قسطی کردن مانده';
        };

        countInput.addEventListener('input', reset);
        modeSelect.addEventListener('change', reset);

        button.addEventListener('click', async () => {

          if (button.disabled) return;

          const count = num(countInput.value);

          if (!count || count < 1) {
            notify('تعداد اقساط را وارد کنید.');
            return;
          }

          // مرحله اول: درخواست تأیید
          if (!button.dataset.sure) {
            button.dataset.sure = '1';
            button.dataset.at = String(Date.now());
            button.textContent = 'دوباره بزنید تا قسطی شود';
            return;
          }

          // جلوگیری از دوبار لمس سریع
          if (Date.now() - Number(button.dataset.at) < 700) return;

          button.disabled = true;

          const { error: rpcError } = await db.rpc('consignment_to_installment', {
            p_sale_id: r.sale_id,
            p_count: count
          });

          if (rpcError) {
            notify('خطا: ' + (rpcError.message || 'خطای نامشخص'));
            button.disabled = false;
            reset();
            return;
          }

          // حالت دستی: صفحه اقساط پنجره تعیین تاریخ و مبلغ را باز می‌کند
          // حالت خودکار: صفحه اقساط برنامه ماهانه و مساوی را می‌سازد
          location.href = 'installments.html?' +
            (modeSelect.value === 'manual' ? 'manual=' : 'auto=') +
            encodeURIComponent(r.sale_id);
        });
      }

    } finally {

      busy = false;

      if (again) {
        again = false;
        addControls();
      }
    }
  }

  // با هر بار ساخته شدن دوباره فهرست، فقط یک بار (بعد از ۱۵۰ میلی‌ثانیه) اجرا می‌شود
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(addControls, 150);
  }).observe(list, { childList: true });

})();