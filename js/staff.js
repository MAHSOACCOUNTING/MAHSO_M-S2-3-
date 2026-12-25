// دسترسی محدود فروشنده (امنیت اصلی در دیتابیس است؛ این فایل فقط ظاهر را تنظیم می‌کند)
(function () {
  const client = window.supabaseClient;
  if (!client) return;

  function currentUid() {
    try {
      const s = JSON.parse(localStorage.getItem('sb-iyyievgiowtgvfthkekb-auth-token'));
      return (s && s.user && s.user.id) || null;
    } catch (e) { return null; }
  }

  const uid = currentUid();
  let cached = null;
  try { cached = uid && localStorage.getItem('mahso_shop_' + uid); } catch (e) {}
  const staff = !!(cached && cached !== uid);
  const page = location.pathname.split('/').pop() || 'index.html';

  async function refresh() {
    try {
      const { data: s } = await client.auth.getSession();
      if (!s.session) return;
      const id = s.session.user.id;
      const { data, error } = await client.rpc('shop_id');
      if (error || !data) return;
      const old = localStorage.getItem('mahso_shop_' + id);
      localStorage.setItem('mahso_shop_' + id, data);
      if ((old && old !== id ? old : id) !== data) location.reload();
    } catch (e) {}
  }
  refresh();
  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_IN' && currentUid() !== uid) setTimeout(refresh, 0);
  });

  if (!staff) return;
  window.mahsoStaff = true;

  const allowed = ['index.html', 'dashboard.html', 'sales.html', 'installments.html',
    'consignment.html', 'returns.html'];
  if (!allowed.includes(page)) return location.replace('dashboard.html');

  const views = {
    products: 'staff_products', product_variants: 'staff_product_variants',
    sale_items: 'staff_sale_items', cash_accounts: 'staff_cash_accounts'
  };
  const hidden = /,\s*(average_cost_status|average_cost_snapshot|average_cost|opening_balance)\b/g;

  // فیلتر user_id باید شناسه فروشگاه باشد
  function fix(builder) {
    const eq = builder.eq && builder.eq.bind(builder);
    if (eq) builder.eq = (col, val) => eq(col, col === 'user_id' ? cached : val);
    return builder;
  }

  const from = client.from.bind(client);
  client.from = table => {
    const q = from(views[table] || table);
    for (const m of ['select', 'insert', 'update', 'delete', 'upsert']) {
      const run = q[m].bind(q);
      q[m] = (first, ...rest) => {
        if (table === 'app_settings' && m !== 'select') return Promise.resolve({ data: null, error: null });
        if (m === 'select' && typeof first === 'string') first = first.replace(hidden, '');
        return fix(m === 'delete' && first === undefined ? run() : run(first, ...rest));
      };
    }
    return q;
  };

  function setup() {
    if (page === 'dashboard.html') {
      document.querySelectorAll('.item[onclick]').forEach(el => {
        if (!/(sales|installments|consignment|returns)\.html/.test(el.getAttribute('onclick')))
          el.style.display = 'none';
      });
    }
    if (page === 'returns.html') {
      const settle = document.getElementById('settle');
      const note = document.createElement('p');
      note.textContent = 'برگشت نقدی فقط توسط صاحب فروشگاه انجام می‌شود.';
      note.style.color = '#b83d35';
      document.getElementById('refund').prepend(note);
      new MutationObserver(() => {
        if (settle.classList.contains('hidden') || !preview) return;
        const cash = document.getElementById('cash');
        const credit = document.getElementById('credit');
        cash.value = 0;
        credit.value = preview.excess_amount;
        cash.disabled = credit.readOnly = true;
        document.getElementById('account').disabled = true;
      }).observe(settle, { attributes: true, attributeFilter: ['class'] });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup);
  else setup();
})();
