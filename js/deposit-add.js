'use strict';
/* واریز سرمایه صاحب فروشگاه (کنار صفحه برداشت) */
(() => {
const form = document.createElement('div');
form.className = 'card';
form.innerHTML = `<b>واریز سرمایه به حساب</b>
  <input id="dAmount" inputmode="numeric" placeholder="مبلغ واریز (تومان)">
  <select id="dAccount"></select>
  <input id="dNote" placeholder="توضیحات (اختیاری)">
  <button id="dSave">ثبت واریز</button>`;
const history = document.createElement('div');
history.id = 'dList';
document.getElementById('save').closest('.card').after(form, history);
const $d = id => document.getElementById(id);

async function loadDeposits() {
  try {
    const accounts = await run(db.rpc('account_balances'));
    $d('dAccount').innerHTML = accounts.map(a =>
      `<option value="${a.id}">${esc(a.name)} | موجودی ${fa(a.balance)}</option>`).join('');
    const rows = await run(db.rpc('owner_deposits_list'));
    history.innerHTML = rows.length ? '<div class="card"><b>واریزهای ثبت‌شده</b></div>' : '';
    rows.forEach(r => {
      const card = document.createElement('div');
      card.className = 'card';
      card.innerHTML = `<b>${fa(r.amount)} تومان</b><br>
        ${new Date(r.created_at).toLocaleDateString('fa-IR')} ${esc(r.description)}
        <button class="red">حذف (کم شدن از حساب)</button>`;
      const del = card.querySelector('button');
      del.onclick = async () => {
        if (!sure(del, 'مطمئنی؟ دوباره بزن')) return;
        del.disabled = true;
        try {
          await run(db.rpc('owner_deposit_delete', { p_id: r.id }));
          await loadDeposits();
          if (typeof load === 'function') load();
          say('✓ واریز حذف شد.');
        } catch (e) { say('خطا: ' + e.message); del.disabled = false; reset(del); }
        window.scrollTo(0, 0);
      };
      history.appendChild(card);
    });
  } catch (e) { say('خطا: ' + e.message); }
}

$d('dAmount').oninput = () => {
  const n = num($d('dAmount').value);
  $d('dAmount').value = n ? n.toLocaleString('en-US') : '';
  reset($d('dSave'));
};
$d('dSave').onclick = async () => {
  const amount = num($d('dAmount').value);
  if (!amount) return say('مبلغ را وارد کنید.');
  if (!sure($d('dSave'), 'تأیید واریز ' + fa(amount) + ' تومان؟')) return;
  $d('dSave').disabled = true;
  try {
    await run(db.rpc('owner_deposit', { p_account_id: $d('dAccount').value, p_amount: amount, p_note: $d('dNote').value.trim() || null }));
    $d('dAmount').value = $d('dNote').value = '';
    await loadDeposits();
    if (typeof load === 'function') load();
    say('✓ واریز ثبت شد.');
  } catch (e) { say('خطا: ' + e.message); }
  $d('dSave').disabled = false;
  reset($d('dSave'));
  window.scrollTo(0, 0);
};
loadDeposits();
})();
// END
