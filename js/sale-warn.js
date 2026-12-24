(function () {
  var costs = {};
  var loaded = false;

  async function loadCosts() {
    try {
      var r = await db.from('product_variants').select('id,average_cost,average_cost_status');
      if (r.error) return;
      (r.data || []).forEach(function (v) { costs[v.id] = v; });
      loaded = true;
      mark();
    } catch (e) {}
  }

  function belowCost(item) {
    var c = costs[item.variant_id];
    if (!c || c.average_cost_status === 'unknown' || !(Number(c.average_cost) > 0)) return null;
    var net = item.quantity * item.unit_price - item.item_discount;
    var cost = item.quantity * Number(c.average_cost);
    return net < cost ? Number(c.average_cost) : null;
  }

  function mark() {
    var body = document.getElementById('cartBody');
    if (!body || !loaded) return;
    cart.forEach(function (item, i) {
      var row = body.rows[i];
      if (!row || !row.cells[1]) return;
      var cell = row.cells[1];
      var tag = cell.querySelector('.below-cost');
      var unit = belowCost(item);
      if (unit !== null && !tag) {
        tag = document.createElement('div');
        tag.className = 'below-cost';
        tag.style.cssText = 'color:#a33f35;font-size:10px;margin-top:3px';
        tag.textContent = '⚠ کمتر از قیمت خرید (' + unit.toLocaleString('fa-IR') + ' تومان)';
        cell.appendChild(tag);
      } else if (unit === null && tag) {
        tag.remove();
      }
    });
  }

  var body = document.getElementById('cartBody');
  if (body) new MutationObserver(mark).observe(body, { childList: true, subtree: true });

  var originalPost = postSale;
  postSale = async function () {
    var any = cart.some(function (item) { return belowCost(item) !== null; });
    if (any) {
      var ok = await mahsoConfirm({
        title: 'فروش زیر قیمت خرید',
        message: 'قیمت فروش (بعد از تخفیف) یک یا چند کالا کمتر از میانگین قیمت خرید آن‌هاست. ثبت نهایی انجام شود؟',
        icon: '!',
        confirmText: 'بله، ثبت شود',
        danger: true
      });
      if (!ok) throw Error('ثبت نهایی لغو شد.');
    }
    return originalPost.apply(this, arguments);
  };

  loadCosts();
  setTimeout(function () { if (!loaded) loadCosts(); }, 3000);
})();
