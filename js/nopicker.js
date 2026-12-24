// اگر تقویم قدیمی بارگذاری نشد، جایگزین خالی تا صفحه نایستد (تقویم جدید کار می‌کند)
(function () {
  if (window.jQuery && window.jQuery.fn && window.jQuery.fn.pDatepicker) return;
  const picker = { setDate() {}, clear() {} };
  const stub = () => ({
    pDatepicker: () => picker, data: () => null, val() { return this; },
    on() { return this; }, ready: f => f()
  });
  window.jQuery = stub;
  if (!window.$) window.$ = stub;
})();
