new MutationObserver(async () => {
  const out = document.getElementById('out');
  if (out.children.length === 0 || document.getElementById('overdue')) return;
  out.insertAdjacentHTML('afterbegin', '<div id="overdue"></div>');
  const box = document.getElementById('overdue');
  const { data, error } = await db.rpc('overdue_installments');
  box.innerHTML = error ? esc(error.message) : card('اقساط معوق (الان)',
    data.map(r => [r.name + ' | از ' + new Date(r.since).toLocaleDateString('fa-IR'), fa(r.amount)]));
}).observe(document.getElementById('out'), { childList: true });
