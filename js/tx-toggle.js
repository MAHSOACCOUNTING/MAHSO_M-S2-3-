(function () {
  var sel = document.getElementById('txType');
  if (!sel) return;
  var DEFAULT = 'withdraw';
  var items = [['deposit', '⬆ واریز'], ['withdraw', '⬇ برداشت']];
  var buttons = {};

  var wrap = document.createElement('div');
  wrap.style.cssText = 'display:flex;gap:8px';

  function paint() {
    items.forEach(function (it) {
      var on = sel.value === it[0];
      buttons[it[0]].style.background = on ? (it[0] === 'deposit' ? '#276738' : '#a7473d') : '#eae8df';
      buttons[it[0]].style.color = on ? '#fff' : '#55584c';
    });
  }

  items.forEach(function (it) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = it[1];
    b.style.marginTop = '0';
    b.onclick = function () {
      sel.value = it[0];
      sel.dispatchEvent(new Event('change'));
      paint();
    };
    buttons[it[0]] = b;
    wrap.appendChild(b);
  });

  sel.style.display = 'none';
  sel.parentNode.insertBefore(wrap, sel);
  sel.value = DEFAULT;
  sel.dispatchEvent(new Event('change'));
  paint();
})();
