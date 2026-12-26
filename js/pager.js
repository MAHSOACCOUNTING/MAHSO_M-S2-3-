// صفحه‌بندی جدول‌های کالا، هر صفحه ۱۰ ردیف
(function () {
  const SIZE = 10;
  const fa = n => n.toLocaleString('fa-IR');
  ['product-list', 'inactive-product-list', 'inactive-variant-list', 'inactive-variant-search-results'].forEach(id => {
    const body = document.getElementById(id);
    if (!body) return;
    let page = 0;
    const nav = document.createElement('div');
    nav.style.cssText = 'display:flex;justify-content:center;align-items:center;gap:12px;margin:10px 0';
    const prev = document.createElement('button');
    const next = document.createElement('button');
    const info = document.createElement('span');
    prev.type = next.type = 'button';
    prev.textContent = 'قبلی';
    next.textContent = 'بعدی';
    nav.append(prev, info, next);
    (body.closest('.product-table-wrapper') || body.closest('table')).after(nav);
    function draw() {
      const rows = [...body.rows];
      const pages = Math.max(1, Math.ceil(rows.length / SIZE));
      page = Math.max(0, Math.min(page, pages - 1));
      rows.forEach((r, i) => r.style.display = Math.floor(i / SIZE) === page ? '' : 'none');
      info.textContent = 'صفحه ' + fa(page + 1) + ' از ' + fa(pages);
      prev.disabled = page === 0;
      next.disabled = page === pages - 1;
      nav.style.display = pages > 1 ? 'flex' : 'none';
    }
    prev.onclick = () => { page--; draw(); };
    next.onclick = () => { page++; draw(); };
    new MutationObserver(draw).observe(body, { childList: true });
    draw();
  });
})();
