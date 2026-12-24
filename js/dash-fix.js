document.addEventListener('click', e => {
  for (let n = e.target; n && n !== document.body; n = n.parentElement) {
    if (n.textContent.trim().endsWith('مرجوعی کالا')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      location.href = 'returns.html';
      return;
    }
  }
}, true);
document.addEventListener('click', e => {
  for (let n = e.target; n && n !== document.body; n = n.parentElement) {
    if (n.textContent.trim().endsWith('امانی و تسویه')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      location.href = 'consignment.html';
      return;
    }
  }
}, true);
