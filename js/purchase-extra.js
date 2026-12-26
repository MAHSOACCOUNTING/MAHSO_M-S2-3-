// کادر تأیید با ظاهر برنامه
function mahsoAsk({ icon, title, text, ok, cancel, danger }) {
  return new Promise(done => {
    const make = (tag, css, content) => {
      const node = document.createElement(tag);
      node.style.cssText = css;
      if (content) node.textContent = content;
      return node;
    };
    const back = make('div', 'position:fixed;inset:0;z-index:10000;background:rgba(25,29,22,.6);display:flex;align-items:center;justify-content:center;padding:24px');
    const card = make('div', 'width:100%;max-width:330px;background:#fffdf8;border-radius:22px;padding:22px 18px 18px;text-align:center;box-shadow:0 18px 45px rgba(0,0,0,.3);direction:rtl');
    const badge = make('div', 'width:58px;height:58px;margin:0 auto 12px;border-radius:50%;background:#edf0e3;display:flex;align-items:center;justify-content:center;font-size:27px', icon);
    const head = make('div', 'font-size:16px;font-weight:bold;color:#3f4d30;margin-bottom:8px', title);
    const body = make('div', 'font-size:12.5px;line-height:2;color:#66665b;margin-bottom:18px', text);
    const actions = make('div', 'display:flex;gap:10px');
    const button = (label, css, value) => {
      const b = make('button', 'flex:1;width:auto;margin:0;padding:12px;border-radius:13px;font:bold 13px Tahoma,sans-serif;' + css, label);
      b.type = 'button';
      b.onclick = () => { back.remove(); done(value); };
      actions.appendChild(b);
    };
    button(ok, 'border:0;color:#fff;background:#596d43', true);
    button(cancel, danger ? 'border:1px solid #e3c3bd;color:#a7473d;background:#fbefed' : 'border:1px solid #ddd7c8;color:#55584c;background:#f1efe6', false);
    card.append(badge, head, body, actions);
    back.appendChild(card);
    document.body.appendChild(back);
  });
}

// دسته‌بندی هنگام خرید + دکمه اصلاح فاکتور تأییدشده
(function () {
  const client = window.supabaseClient;
  const CATEGORIES = ['مردانه', 'زنانه', 'اکسسوری', 'سایر'];
  const items = document.getElementById('items-container');
  const posted = document.getElementById('posted-list');
  let saved = [];

  const nameOf = row => normalizeText(row.querySelector('.product-name').value);

  function fill(row) {
    const select = row.querySelector('.item-category');
    const p = saved.find(x => normalizeText(x.name) === nameOf(row));
    select.value = (p && p.category) || select.dataset.chosen || '';
  }

  function decorate() {
    items.querySelectorAll('tr').forEach(row => {
      if (row.querySelector('.item-category')) return;
      const input = row.querySelector('.product-name');
      if (!input) return;
      const select = document.createElement('select');
      select.className = 'item-category';
      select.style.cssText = 'margin:0;min-width:130px';
      select.add(new Option('دسته‌بندی', ''));
      CATEGORIES.forEach(c => select.add(new Option(c, c)));
      // دسته‌بندی در ستون قیمت فروش می‌نشیند (قیمت فروش در مدیریت تنوع‌ها ثبت می‌شود)
      row.querySelector('.sale-display').parentElement.prepend(select);
      input.addEventListener('input', () => fill(row));
      select.addEventListener('change', () => { select.dataset.chosen = select.value; save(); });
      fill(row);
    });
  }

  // دسته انتخاب‌شده روی کالا ذخیره می‌شود (کالای جدید پس از ثبت تنوع ساخته می‌شود)
  async function save() {
    const wanted = [...items.querySelectorAll('tr')]
      .filter(row => row.querySelector('.item-category') && row.querySelector('.item-category').dataset.chosen)
      .map(row => ({ name: nameOf(row), category: row.querySelector('.item-category').dataset.chosen }));
    for (const w of wanted) {
      const p = products.find(x => normalizeText(x.name) === w.name);
      if (!p) continue;
      const { error } = await client.from('products').update({ category: w.category }).eq('id', p.id);
      if (error) { showMessage('دسته‌بندی ذخیره نشد: ' + error.message, 'error'); continue; }
      const old = saved.find(x => x.id === p.id);
      if (old) old.category = w.category;
      else saved.push({ id: p.id, name: p.name, category: w.category });
    }
  }

  items.closest('table').querySelector('thead th:nth-child(5)').textContent = 'دسته‌بندی';
  // فقط هشدار فروش زیر بهای تمام‌شده دیده شود
  const style = document.createElement('style');
  style.textContent = '.sale-display{display:none}.sale-display:has(.sale-warn){display:block}';
  document.head.appendChild(style);

  new MutationObserver(decorate).observe(items, { childList: true });
  document.getElementById('save-draft').addEventListener('click', save, true);
  client.from('products').select('id,name,category').then(({ data }) => {
    saved = data || [];
    items.querySelectorAll('tr').forEach(row => row.querySelector('.item-category') && fill(row));
  });
  decorate();

  async function reopen(id, button) {
    const yes = await mahsoAsk({ icon: '✏️', title: 'اصلاح فاکتور خرید',
      text: 'این فاکتور باطل می‌شود و همان اطلاعات به صورت پیش‌نویس برای ویرایش باز می‌شود.',
      ok: 'ادامه', cancel: 'انصراف' });
    if (!yes) return;
    button.disabled = true;
    const { data, error } = await client.rpc('reopen_purchase', { p_id: id });
    if (error) {
      button.disabled = false;
      showMessage('اصلاح ممکن نشد: ' + error.message, 'error');
      if (window.mahsoToast) mahsoToast('اصلاح ممکن نشد: ' + error.message, 'error');
      return;
    }
    await loadBaseData();
    await loadPurchase(data, true, true);
    setView('form-view');
    showMessage('پیش‌نویس آماده است. پس از ویرایش، ذخیره و سپس تأیید نهایی کنید.', 'success');
  }

  function addButtons() {
    posted.querySelectorAll('.show-details').forEach(details => {
      if (details.parentElement.querySelector('.reopen')) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dark small reopen';
      b.textContent = 'اصلاح';
      b.onclick = () => reopen(details.dataset.id, b);
      details.after(' ', b);
    });
  }
  new MutationObserver(addButtons).observe(posted, { childList: true });
})();

// ذخیره خودکار فرم خرید روی همین گوشی تا زمان «ذخیره پیش‌نویس»
(function () {
  const KEY = 'mahso_purchase_backup';
  const fields = ['supplier-name', 'supplier-phone', 'supplier-notes', 'notes', 'shared-expenses'];
  const rows = () => [...el('items-container').querySelectorAll('tr')];
  let last = '';

  function snapshot() {
    return JSON.stringify({
      id: currentPurchaseId,
      number: el('purchase-number').value,
      date: el('purchase-date-gregorian').value,
      fields: fields.map(f => el(f).value),
      items: rows().map(row => ({
        product_name: row.querySelector('.product-name').value,
        quantity: numberValue(row.querySelector('.item-quantity').value),
        unit_cost: numberValue(row.querySelector('.item-cost').value),
        discount_amount: numberValue(row.querySelector('.item-discount').value),
        allocations: row._variants || [],
        category: (row.querySelector('.item-category') || {}).value || ''
      })),
      payments: getPaymentValues()
    });
  }

  function store() {
    if (el('form-view').classList.contains('hidden') || !hasFormData()) return;
    const now = snapshot();
    if (now === last) return;
    last = now;
    try { localStorage.setItem(KEY, now); } catch (e) {}
  }

  function forget() {
    localStorage.removeItem(KEY);
    last = snapshot();
  }

  async function restore(data) {
    let id = data.id;
    if (id) {
      const { data: p, error } = await supabaseClient.from('purchases').select('status').eq('id', id).maybeSingle();
      if (error) throw error;
      if (p && p.status !== 'draft') return forget();
      if (!p) id = null;
    }
    currentPurchaseId = id;
    el('purchase-number').value = id ? data.number : '';
    if (data.date) setPurchaseDate(data.date);
    fields.forEach((f, i) => el(f).value = data.fields[i]);
    el('items-container').innerHTML = '';
    el('payments-container').innerHTML = '';
    itemCounter = 0;
    paymentCounter = 0;
    data.items.forEach(item => addItem(item));
    data.payments.forEach(payment => addPayment(payment));
    setView('form-view');
    await new Promise(done => setTimeout(done, 0));
    rows().forEach((row, i) => {
      const select = row.querySelector('.item-category');
      const category = data.items[i].category;
      if (select && category) select.value = select.dataset.chosen = category;
    });
    calculateTotals();
    last = snapshot();
    showMessage('فاکتور ذخیره‌نشده بازیابی شد. برای ثبت، «ذخیره پیش‌نویس» را بزنید.', 'info');
  }

  async function start() {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (data) {
      const yes = await mahsoAsk({ icon: '📝', title: 'فاکتور ذخیره‌نشده',
        text: 'یک فاکتور خرید نیمه‌کاره دارید. بازیابی شود؟',
        ok: 'بازیابی', cancel: 'پاک شود', danger: true });
      if (yes) {
        try { await restore(data); }
        catch (error) {
          showMessage('بازیابی ناموفق بود، صفحه را دوباره باز کنید: ' + error.message, 'error');
          return;
        }
      } else forget();
    }

    // فرم تازه یا بارگذاری‌شده، تا وقتی تغییر نکند ذخیره نمی‌شود
    for (const name of ['clearForm', 'loadPurchase']) {
      const original = window[name];
      window[name] = function (...args) {
        const result = original.apply(this, args);
        if (result && result.then) return result.then(value => { last = snapshot(); return value; });
        last = snapshot();
        return result;
      };
    }
    const show = window.showMessage;
    window.showMessage = (message, type) => {
      if (type === 'success' && message.includes('با موفقیت ذخیره شد')) forget();
      show(message, type);
    };
    setInterval(store, 1000);
    window.addEventListener('pagehide', store);
    document.addEventListener('visibilitychange', store);
  }

  // منتظر آماده شدن فرم
  const wait = setInterval(() => {
    if (!el('items-container').querySelector('tr')) return;
    clearInterval(wait);
    start();
  }, 200);
})();
