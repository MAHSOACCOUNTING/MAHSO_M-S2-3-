(function () {
  if (window.__mahsoNumberFixLoaded) return;
  window.__mahsoNumberFixLoaded = true;

  const selector = [
    '.money-input',
    '.row-amount',
    '.cost',
    '#amount',
    '#expense-amount',
    '#paymentAmount',
    '#cash',
    '#credit',
    '.payment-item input[inputmode="numeric"]'
  ].join(',');

  function digits(value) {
    return String(value || '')
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[^\d]/g, '');
  }

  function raw(input) {
    input.value = digits(input.value);
  }

  function formatted(input) {
    const value = digits(input.value);
    input.value = value ? Number(value).toLocaleString('en-US') : '';
  }

  document.addEventListener('focusin', function (e) {
    if (e.target.matches && e.target.matches(selector)) raw(e.target);
  });

  document.addEventListener('focusout', function (e) {
    if (!e.target.matches || !e.target.matches(selector)) return;
    const input = e.target;
    setTimeout(() => {
      if (document.activeElement !== input) formatted(input);
    }, 120);
  });

  document.addEventListener('click', function () {
    document.querySelectorAll(selector).forEach(raw);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      document.querySelectorAll(selector).forEach(raw);
    }
  }, true);
})();
