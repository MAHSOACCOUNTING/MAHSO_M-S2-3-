'use strict';
/* پیام‌رسان مشتری و ارسال فاکتور */

// ۱) تیک پیام‌رسان‌ها در فرم مشتری
const modalBox = document.querySelector('#customerModal .modal-box');
modalBox.style.cssText = 'max-height:90vh;overflow:auto';
const checkboxHtml = (id, label) =>
  `<label><input type="checkbox" id="${id}" style="width:auto"> ${label}</label>`;
modalBox.querySelector('.modal-actions').insertAdjacentHTML('beforebegin',
  checkboxHtml('useRubika', 'روبیکا') + checkboxHtml('useBale', 'بله') + checkboxHtml('useOther', 'برنامه دیگر') +
  '<input id="otherName" type="text" placeholder="نام برنامه" style="display:none">');
$('useOther').onchange = () =>
  $('otherName').style.display = $('useOther').checked ? 'block' : 'none';

$('addCustomerBtn').addEventListener('click', () => {
  ['useRubika', 'useBale', 'useOther'].forEach(id => $(id).checked = false);
  $('otherName').value = '';
  $('otherName').style.display = 'none';
});

$('saveCustomerBtn').onclick = async () => {
  const row = {
    full_name: $('newCustomerName').value.trim(),
    phone: normalizeDigits($('newCustomerPhone').value).trim() || null
  };
  if (!row.full_name) return mahsoToast('نام مشتری را وارد کنید.', 'warning');
  row.rubika_contact = $('useRubika').checked ? (row.phone || 'yes') : null;
  row.bale_contact = $('useBale').checked ? (row.phone || 'yes') : null;
  row.other_app_name = $('useOther').checked ? ($('otherName').value.trim() || 'برنامه دیگر') : null;
  $('saveCustomerBtn').disabled = true;
  const { data, error } = await db.from('customers')
    .insert(row).select('id,full_name,phone').single();
  $('saveCustomerBtn').disabled = false;
  if (error) return mahsoToast('ثبت مشتری ناموفق بود: ' + error.message, 'error');
  customers.push(data);
  $('customerSelect').value = data.id;
  $('customerSearch').value = data.full_name;
  $('customerModal').style.display = 'none';
  notice('مشتری اضافه شد.', 'success');
};

// ۲) متن فاکتور
let lastMessage = null;

// متن ساده فاکتور (برای پیامک دست‌نخورده می‌ماند)
function buildBaseMessage() {
  const t = totals();
  const lines = [
    'فروشگاه ماه‌سو',
    'فاکتور: ' + $('invoiceNumber').value.replace('پس از ذخیره پیش‌نویس', 'پیش‌فاکتور'),
    'تاریخ: ' + isoToJalali($('saleDate').value),
    ...cart.map(x => `${x.name} (${x.color || '-'}/${x.size || '-'}) × ${fa(x.quantity)} = ${fa(x.quantity * x.unit_price - x.item_discount)}`),
    'مبلغ کل: ' + fa(t.total) + ' تومان',
    'دریافتی: ' + fa(paid()) + ' تومان',
    'مانده: ' + fa(t.total - paid()) + ' تومان'
  ];
  if (saleType() === 'installment') {
    installmentPlan.forEach((x, i) => lines.push(
      `قسط ${fa(i + 1)}: ${isoToJalali(x.due_date)} - ${fa(x.amount)} تومان`));
  }
  return { id: $('customerSelect').value, text: lines.join('\n') };
}

// متن شیک و همراه با تشکر برای روبیکا، بله و سایر پیام‌رسان‌ها
function buildMessengerMessage() {
  const t = totals();
  const sep = '────────────────────';
  const lines = [
    '✨ فروشگاه ماه‌سو ✨',
    sep,
    'فاکتور: ' + $('invoiceNumber').value.replace('پس از ذخیره پیش‌نویس', 'پیش‌فاکتور'),
    'تاریخ: ' + isoToJalali($('saleDate').value),
    '',
    ...cart.map(x => `• ${x.name} (${x.color || '-'}/${x.size || '-'}) × ${fa(x.quantity)} = ${fa(x.quantity * x.unit_price - x.item_discount)} تومان`),
    sep,
    'مبلغ کل: ' + fa(t.total) + ' تومان',
    'دریافتی: ' + fa(paid()) + ' تومان',
    'مانده: ' + fa(t.total - paid()) + ' تومان'
  ];
  if (saleType() === 'installment') {
    lines.push('', '📅 برنامه اقساط:');
    installmentPlan.forEach((x, i) => lines.push(
      `• قسط ${fa(i + 1)}: ${isoToJalali(x.due_date)} — ${fa(x.amount)} تومان`));
  }
  lines.push(
    '',
    'با سپاس از خرید شما 🌸',
    'منتظر دیدار بعدی‌تان هستیم.'
  );
  return { id: $('customerSelect').value, text: lines.join('\n') };
}

function buildMessage() {
  return buildBaseMessage();
}

saveDraft = (original => async function () {
  const result = await original();
  const baseMsg = buildBaseMessage();
  const messengerMsg = buildMessengerMessage();
  lastMessage = {
    id: baseMsg.id,
    text: baseMsg.text,
    messengerText: messengerMsg.text
  };
  return result;
})(saveDraft);

// ۳) پنجره ارسال با نمایش هم‌زمان هر دو پیام
async function copyValue(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (e) {
    const tmp = document.createElement('textarea');
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand('copy');
    tmp.remove();
  }
}

async function openSendPanel(msg) {
  let c = { full_name: 'مشتری' }, error = null;
  if (msg.id) {
    ({ data: c, error } = await db.from('customers')
      .select('full_name,phone,rubika_contact,bale_contact,other_app_name')
      .eq('id', msg.id).single());
  }
  if (error) return notice('اطلاعات مشتری دریافت نشد: ' + error.message, 'error');

  const initialMessengerText = msg.messengerText || msg.text;
  const initialSmsText = msg.text || buildBaseMessage().text;

  const panel = document.createElement('div');
  panel.className = 'modal';
  panel.innerHTML = `<div class="modal-box" style="max-height:90vh;overflow:auto">
    <h3>✓ فاکتور ثبت شد<br>ارسال به ${esc(c.full_name)}</h3>

    <label style="margin-top:8px">متن پیام‌رسان (روبیکا، بله و سایر برنامه‌ها)</label>
    <textarea id="messengerBox" rows="7" style="width:100%;font:inherit"></textarea>

    <label style="margin-top:10px">متن پیامک (SMS)</label>
    <textarea id="smsBox" rows="5" style="width:100%;font:inherit"></textarea>

    <div class="send-buttons" style="display:grid;gap:7px;margin-top:10px"></div>
  </div>`;

  const messengerBox = panel.querySelector('#messengerBox');
  const smsBox = panel.querySelector('#smsBox');
  messengerBox.value = initialMessengerText;
  smsBox.value = initialSmsText;

  const list = panel.querySelector('.send-buttons');
  const add = (label, action) => {
    const b = document.createElement('button');
    b.className = 'btn btn-soft';
    b.textContent = label;
    b.onclick = async () => {
      await action();
      localStorage.removeItem(CARD_KEY);
      panel.remove();
    };
    list.appendChild(b);
  };

  const sendMessenger = app => async () => {
    const content = messengerBox.value;
    await copyValue(content);
    if (navigator.share) {
      navigator.share({ text: content }).catch(() => {});
    } else {
      mahsoToast('متن پیام‌رسان کپی شد. ' + app + ' را باز کنید و برای ' + (c.phone || c.full_name) + ' بفرستید.', 'success');
    }
  };

  if (c.rubika_contact) add('ارسال در روبیکا', sendMessenger('روبیکا'));
  if (c.bale_contact) add('ارسال در بله', sendMessenger('بله'));
  if (c.other_app_name) add('ارسال در ' + c.other_app_name, sendMessenger(c.other_app_name));

  if (c.phone) add('ارسال پیامک', () => {
    const number = normalizeDigits(c.phone).replace(/[^\d+]/g, '');
    location.href = 'sms:' + number + '?body=' + encodeURIComponent(smsBox.value);
  });

