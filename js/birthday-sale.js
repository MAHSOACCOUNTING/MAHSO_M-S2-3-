'use strict';
/* پیشنهاد خودکار تخفیف تولد در فروش */
let bday = { discount: 10, days: 7 };
let bdayCustomer = '';

db.from('app_settings').select('value').eq('key', 'customers').maybeSingle().then(({ data }) => {
  if (data && data.value) bday = { discount: Number(data.value.bDiscount) || 0, days: Number(data.value.bDays) || 0 };
}).catch(() => {});   // اگر اینترنت نبود، مقدار پیش‌فرض می‌ماند

$('customerResults').insertAdjacentHTML('afterend', `<div id="bdayBox" style="display:none;margin-top:5px;padding:8px;border-radius:12px;background:#fbefc9">
  <div id="bdayText"></div>
  <div style="display:flex;gap:6px;margin-top:5px">
    <button type="button" class="btn btn-gold" id="bdayApply" style="flex:1">اعمال تخفیف تولد</button>
    <button type="button" class="btn btn-soft" id="bdayHide" style="flex:1">نادیده بگیر</button>
  </div></div>`);

// تعداد روزهای گذشته از آخرین تولد مشتری (اگر هنوز به تولد امسال نرسیده، تولد سال قبل حساب می‌شود)
function daysSinceBirthday(isoBirth) {
  const [y, m, d] = isoBirth.split('-').map(Number);
  const birth = jalaali.toJalaali(y, m, d);
  const now = new Date();
  const today = jalaali.toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const todayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const daysFrom = jalaliYear => {
    const day = Math.min(birth.jd, jalaali.jalaaliMonthLength(jalaliYear, birth.jm));
    const g = jalaali.toGregorian(jalaliYear, birth.jm, day);
    return Math.round((todayDate - new Date(g.gy, g.gm - 1, g.gd)) / 86400000);
  };

  const thisYear = daysFrom(today.jy);
  // اگر تولد امسال هنوز نرسیده (مثلاً تولد اسفند و امروز اوایل فروردین)، تولد سال قبل بررسی می‌شود
  return thisYear >= 0 ? thisYear : daysFrom(today.jy - 1);
}

setInterval(async () => {
  const id = $('customerSelect').value;
  if (id === bdayCustomer) return;
  bdayCustomer = id;
  $('bdayBox').style.display = 'none';
  if (!id || !bday.discount) return;
  const { data } = await db.from('customers').select('birth_date').eq('id', id).single();
  if (id !== bdayCustomer || !data || !data.birth_date) return;
  const diff = daysSinceBirthday(data.birth_date);
  if (diff < 0 || diff > bday.days) return;
  const pct = Math.min(bday.discount, 10);
  $('bdayText').textContent = (diff === 0 ? '🎂 امروز تولد این مشتری است. ' : '🎂 تولد این مشتری ' + diff.toLocaleString('fa-IR') + ' روز پیش بوده. ')
    + 'پیشنهاد: ' + pct.toLocaleString('fa-IR') + '٪ تخفیف' + (bday.discount > 10 ? ' (سقف تخفیف هر ردیف ۱۰٪ است)' : '');
  $('bdayApply').dataset.pct = pct;
  $('bdayBox').style.display = 'block';
}, 500);

$('bdayHide').onclick = () => { $('bdayBox').style.display = 'none'; };
$('bdayApply').onclick = () => {
  if (!cart.length) return notice('اول کالا را به سبد اضافه کنید.', 'error');
  const pct = Number($('bdayApply').dataset.pct);
  cart.forEach(x => { x.item_discount = Math.floor(x.quantity * x.unit_price * pct / 100); });
  renderCart();
  notice('تخفیف تولد ' + pct.toLocaleString('fa-IR') + '٪ روی کالاها اعمال شد.', 'success');
};
// END