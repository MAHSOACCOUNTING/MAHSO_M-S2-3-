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
      select.style.marginTop = '6px';
      select.add(new Option('دسته‌بندی', ''));
      CATEGORIES.forEach(c => select.add(new Option(c, c)));
      input.parentElement.appendChild(select);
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

  new MutationObserver(decorate).observe(items, { childList: true });
  document.getElementById('save-draft').addEventListener('click', save, true);
  client.from('products').select('id,name,category').then(({ data }) => {
    saved = data || [];
    items.querySelectorAll('tr').forEach(row => row.querySelector('.item-category') && fill(row));
  });
  decorate();

  async function reopen(id, button) {
    if (!confirm('این فاکتور باطل می‌شود و همان اطلاعات به صورت پیش‌نویس برای ویرایش باز می‌شود. ادامه می‌دهید؟')) return;
    button.disabled = true;
    const { data, error } = await client.rpc('reopen_purchase', { p_id: id });
    if (error) {
      button.disabled = false;
      showMessage('اصلاح ممکن نشد: ' + error.message, 'error');
      alert('اصلاح ممکن نشد: ' + error.message);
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
