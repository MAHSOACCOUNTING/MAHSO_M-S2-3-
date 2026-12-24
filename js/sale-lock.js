(function () {
  function lock() {
    document.querySelectorAll('#cartBody input').forEach(function (input) {
      var h = (input.getAttribute('onchange') || '') + (input.getAttribute('oninput') || '');
      if (h.indexOf("'unit_price'") > -1) {
        input.readOnly = true;
        input.style.background = '#eee8dd';
      }
    });
  }
  var body = document.getElementById('cartBody');
  if (body) {
    new MutationObserver(lock).observe(body, { childList: true, subtree: true });
    lock();
  }
})();
