(function () {
  var input = document.getElementById('phone') || document.getElementById('newCustomerPhone');
  var button = document.getElementById('saveCustomerBtn');
  if (!input || !button) return;

  function toEnglish(v) {
    return String(v || '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  function digits(v) { return toEnglish(v).replace(/[^0-9]/g, ''); }
  function fixed() {
    var d = digits(input.value);
    if (/^989\d{9}$/.test(d)) return '0' + d.slice(2);
    if (/^00989\d{9}$/.test(d)) return '0' + d.slice(4);
    if (/^9\d{9}$/.test(d)) return '0' + d;
    return d;
  }
  function valid() {
    var n = digits(input.value).length;
    return n === 0 || n === 11;
  }

  input.setAttribute('inputmode', 'numeric');
  var hint = document.createElement('div');
  hint.style.cssText = 'font-size:11px;margin-top:4px;min-height:16px';
  input.insertAdjacentElement('afterend', hint);

  var locked = false;
  function sync() {
    if (document.activeElement !== input && digits(input.value).length) {
      var f = fixed();
      if (f !== input.value) input.value = f;
    }
    var n = digits(input.value).length;
    if (n === 0) {
      hint.textContent = '';
    } else if (n === 11) {
      hint.textContent = '✓ شماره کامل است';
      hint.style.color = '#388e3c';
    } else {
      hint.textContent = 'شماره باید ۱۱ رقم باشد (' + n.toLocaleString('fa-IR') + ' از ۱۱)';
      hint.style.color = '#b83d35';
    }
    if (!valid()) {
      button.disabled = true;
      locked = true;
    } else if (locked) {
      button.disabled = false;
      locked = false;
    }
  }

  input.addEventListener('input', function () {
    var d = digits(input.value);
    if (input.value !== d) input.value = d;
    sync();
  });
  input.addEventListener('blur', sync);

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#saveCustomerBtn');
    if (b && !valid()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      sync();
    }
  }, true);
  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'customerForm' && !valid()) {
      e.preventDefault();
      e.stopImmediatePropagation();
      sync();
    }
  }, true);

  setInterval(sync, 300);
  sync();
})();
