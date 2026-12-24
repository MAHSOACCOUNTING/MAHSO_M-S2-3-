// دکمه یکسان بازگشت به داشبورد
(() => {
const old = '.topbar .home, a.back, .header > .back, #back-dashboard, #home, a[href="dashboard.html"], [onclick*="dashboard.html"], [onclick*="index.html"]';
document.querySelectorAll(old).forEach(el => {
  const box = el.parentElement;
  const alone = box !== document.body && box.children.length === 1;
  (alone ? box : el).style.display = 'none';
});
const button = document.createElement('button');
button.type = 'button';
button.id = 'goHome';
button.textContent = '⌂ بازگشت به داشبورد';
button.style.cssText = 'display:block;width:calc(100% - 16px);margin:8px auto;padding:11px;border:0;border-radius:12px;background:#596d43;color:#fff;font:bold 13px Tahoma;box-shadow:0 2px 6px #0002';
button.onclick = () => location.href = 'dashboard.html';
document.body.prepend(button);
document.head.insertAdjacentHTML('beforeend', '<style>@media print{#goHome{display:none!important}}</style>');
})();
