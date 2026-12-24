'use strict';
/* ظاهر یکسان تقویم‌ها */
(() => {
const box = ':is(.jalali-calendar,#paymentJalaliCalendar>div,.schedule-jalali-calendar>div,.pick>div)';
const days = ':is(.jalali-calendar-days,#paymentJalaliCalendar>div>div:last-child,.schedule-jalali-calendar>div>div:last-child,.pick>div>div:last-child)';
const head = ':is(.jalali-calendar-header,#paymentJalaliCalendar>div>div:first-child,.schedule-jalali-calendar>div>div:first-child,.pick>div>div:first-child)';
const style = document.createElement('style');
style.textContent = `
:is(#paymentJalaliCalendar,.schedule-jalali-calendar,.pick):not(.hidden){position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:#191d1699;padding:16px}
${box}{width:min(330px,94vw)!important;background:#fffdf8!important;color:#302f29!important;border:0!important;border-radius:20px!important;padding:12px!important;margin:0!important;box-shadow:0 18px 50px #0005!important;font-family:Tahoma;direction:rtl}
.jalali-calendar.hidden{display:none!important}
${head}{display:flex!important;justify-content:space-between!important;align-items:center!important;background:linear-gradient(110deg,#52663d,#758a56);color:#fff;border-radius:14px;padding:8px!important;margin-bottom:10px!important}
${head} button{width:auto!important;margin:0!important;background:#ffffff2b!important;color:#fff!important;border:0!important;border-radius:10px!important;padding:6px 12px!important;font:12px Tahoma}
${days}{display:grid!important;grid-template-columns:repeat(7,1fr);gap:4px!important;text-align:center}
${days} button{width:100%!important;aspect-ratio:1;min-height:0!important;margin:0!important;padding:0!important;border:0!important;border-radius:50%!important;background:#f1f2e8!important;color:#302f29!important;font:13px Tahoma!important}
${days} button:active,${days} button.selected{background:#596d43!important;color:#fff!important}
${days} button.today{outline:2px solid #596d43}
${days}>:nth-child(7n){color:#c0453b!important}
.jalali-calendar-week span:last-child{color:#c0453b}
`;
document.head.appendChild(style);

// تقویم مشترک برای خرید، هزینه‌ها و گزارش‌ها
style.textContent += '.datepicker-container{display:none!important}';

// کتابخانه تاریخ شمسی از پوشه خود برنامه بارگذاری می‌شود (بدون نیاز به اینترنت)
if (!window.jalaali) {
  const lib = document.createElement('script');
  lib.src = 'js/lib/jalaali.min.js?v=9';
  document.head.appendChild(lib);
}

const months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const fa = n => Number(n).toLocaleString('fa-IR', { useGrouping: false });
const pad = n => String(n).padStart(2, '0');

function openPicker(input, hidden) {

  if (!window.jalaali) {
    if (window.mahsoToast) window.mahsoToast('تقویم هنوز بارگذاری نشده است. چند لحظه بعد دوباره امتحان کنید.', 'warning');
    return;
  }

  const iso = hidden && hidden.value;
  const start = iso ? new Date(iso + 'T12:00:00') : new Date();
  const base = jalaali.toJalaali(start.getFullYear(), start.getMonth() + 1, start.getDate());
  let jy = base.jy, jm = base.jm;

  // امروز و روز انتخاب‌شده برای رنگ‌آمیزی
  const now = new Date();
  const today = jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const selected = iso ? base : null;

  const pick = document.createElement('div');
  pick.className = 'pick';

  const draw = () => {
    const g = jalaali.toGregorian(jy, jm, 1);
    const offset = (new Date(g.gy, g.gm - 1, g.gd).getDay() + 1) % 7;
    let cells = ['ش','ی','د','س','چ','پ','ج'].map(x => `<b>${x}</b>`).join('') + '<span></span>'.repeat(offset);
    for (let d = 1; d <= jalaali.jalaaliMonthLength(jy, jm); d++) {
      const classes = [
        today.jy === jy && today.jm === jm && today.jd === d ? 'today' : '',
        selected && selected.jy === jy && selected.jm === jm && selected.jd === d ? 'selected' : ''
      ].filter(Boolean).join(' ');
      cells += `<button type="button" data-day="${d}"${classes ? ` class="${classes}"` : ''}>${fa(d)}</button>`;
    }
    pick.innerHTML = `<div><div><button type="button" data-step="-1">ماه قبل</button><strong>${months[jm - 1]} ${fa(jy)}</strong><button type="button" data-step="1">ماه بعد</button></div><div>${cells}</div></div>`;
  };

  pick.onclick = e => {
    e.stopPropagation();
    const { step, day } = e.target.dataset;
    if (step) {
      jm += Number(step);
      if (jm < 1) { jm = 12; jy--; }
      if (jm > 12) { jm = 1; jy++; }
      draw();
    } else if (day) {
      const g = jalaali.toGregorian(jy, jm, Number(day));
      if (hidden) {
        hidden.value = `${g.gy}-${pad(g.gm)}-${pad(g.gd)}`;
        input.value = `${fa(jy)}/${jm < 10 ? '۰' : ''}${fa(jm)}/${day < 10 ? '۰' : ''}${fa(day)}`;
      } else {
        input.value = `${jy}/${pad(jm)}/${pad(day)}`;
      }
      input.dispatchEvent(new Event('change', { bubbles: true }));
      pick.remove();
    } else if (e.target === pick) pick.remove();
  };
  draw();
  document.body.appendChild(pick);
}

const ids = ['startDate', 'endDate', 'reportStartDate', 'reportEndDate', 'operationDate', 'purchase-date', 'expense-date', 'filter-start', 'filter-end', 'from', 'to'];
document.addEventListener('click', e => {
  const input = e.target;
  if (input.dataset && input.dataset.manual) return;
  const payment = input.classList && input.classList.contains('payment-date');
  if (input.tagName !== 'INPUT' || !(payment || ids.includes(input.id))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  input.blur();
  openPicker(input, payment ? input.nextElementSibling : document.getElementById(input.id + '-gregorian') ||
    document.getElementById(input.id + 'Gregorian') ||
    document.getElementById(input.id.replace(/Date$|^from$|^to$/, 'Gregorian')));
}, true);
for (const id of ids) {
  const input = document.getElementById(id);
  if (input) input.readOnly = true;
}
})();
// END