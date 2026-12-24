(function () {
  if (window.__mahsoUIFixLoaded) return;
  window.__mahsoUIFixLoaded = true;

  const style = document.createElement('style');
  style.textContent = `
    #mahso-global-toast {
      position: fixed;
      z-index: 999999;
      top: calc(20px + env(safe-area-inset-top, 0px));
      left: 16px;
      right: 16px;
      max-width: 430px;
      margin: auto;
      padding: 15px 18px;
      border-radius: 15px;
      background: #f8f6ee;
      color: #424638;
      border: 1px solid #e5e1d5;
      box-shadow: 0 12px 35px rgba(0,0,0,.18);
      font-family: Tahoma, sans-serif;
      font-size: 13px;
      line-height: 2;
      text-align: right;
      direction: rtl;
      white-space: pre-line;
      opacity: 0;
      transform: translateY(-12px);
      transition: .25s ease;
      pointer-events: none;
    }
    #mahso-global-toast.show {
      opacity: 1;
      transform: translateY(0);
    }
    #mahso-global-toast.error {
      border-right: 5px solid #b94b40;
    }
    #mahso-global-toast.warning {
      border-right: 5px solid #c18a32;
    }
    #mahso-global-toast.info {
      border-right: 5px solid #718096;
    }
    #mahso-global-toast.success {
      border-right: 5px solid #596d43;
    }

    /* کادر مشخص برای ورودی‌های قیمت خرید و فروش */
    .item-cost,
    .variant-sale-price,
    #new-variant-price {
      border: 1px solid #b9c9b2 !important;
      background: #fff !important;
      border-radius: 8px !important;
      min-height: 36px;
      padding: 7px 9px !important;
      box-shadow: none !important;
    }
    .item-cost:focus,
    .variant-sale-price:focus,
    #new-variant-price:focus {
      border-color: #829779 !important;
      outline: none;
    }
  `;
  document.head.appendChild(style);

  let toast = null;
  let timer;

  // پیام فقط وقتی ساخته می‌شود که صفحه آماده باشد (اگر این فایل در head بارگذاری شود خطا نمی‌دهد)
  function ensureToast() {
    if (toast) return toast;
    if (!document.body) return null;

    toast = document.createElement('div');
    toast.id = 'mahso-global-toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);

    return toast;
  }

  window.mahsoToast = function (message, type = 'success') {
    const allowed = ['success', 'error', 'warning', 'info'];
    if (!allowed.includes(type)) type = 'success';

    const value = String(message ?? '');
    const element = ensureToast();

    if (!element) {
      document.addEventListener(
        'DOMContentLoaded',
        () => window.mahsoToast(value, type),
        { once: true }
      );
      return;
    }

    element.textContent = value;
    element.className = 'show ' + type;
    element.setAttribute('role', type === 'error' ? 'alert' : 'status');

    // پیام‌های طولانی‌تر مدت بیشتری نمایش داده می‌شوند
    const duration = Math.min(9000, Math.max(3500, value.length * 70));

    clearTimeout(timer);
    timer = setTimeout(() => {
      element.classList.remove('show');
    }, duration);
  };

  // تشخیص خودکار نوع پیام از روی متن
  window.mahsoToastAuto = function (message) {
    const value = String(message ?? '');
    let type = 'success';

    if (/تراکنشی پیدا نشد/.test(value)) {
      type = 'info';
    } else if (/خطا|ناموفق|اشتباه|معتبر نیست|پیدا نشد|بارگذاری نشده/.test(value)) {
      type = 'error';
    } else if (/وارد کنید|انتخاب کنید|باید|نباید|توجه|هشدار|هیچ حساب فعالی/.test(value)) {
      type = 'warning';
    }

    window.mahsoToast(value, type);
  };

  // alert به پیام زیبا تبدیل می‌شود (با همان تشخیص خودکار)
  window.alert = function (message) {
    window.mahsoToastAuto(message);
  };
})();
(function(){var s=document.createElement('script');s.src='js/app-lock.js?v=1';document.head.appendChild(s);})();
