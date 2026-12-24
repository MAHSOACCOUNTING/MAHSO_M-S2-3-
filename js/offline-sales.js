'use strict';
/* صف فروش آفلاین: ذخیره در گوشی و ارسال به سوپابیس پس از اتصال */
(() => {
const OUTBOX = 'mahso_sales_outbox_v2';
const CACHE = 'mahso_sales_data_v1';
const read = () => { try { return JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch (e) { return []; } };
const write = jobs => localStorage.setItem(OUTBOX, JSON.stringify(jobs));

// خطای اینترنت (یا خطایی که خودمان با علامت offline ساخته‌ایم)
const isNetwork = e => !!(e && e.offline) ||
  /fetch|network|timeout|load failed|failed to/i.test(String(e && (e.message || e)));

// خطای نشست ورود (مثلاً توکن منقضی شده)؛ فاکتور نباید به‌خاطر آن به «خطای دائمی» تبدیل شود
const isAuth = e =>
  /jwt|token|not authenticated|کاربر وارد حساب نشده|ابتدا وارد حساب/i.test(String(e && (e.message || e)));

const isRetryable = e => isNetwork(e) || isAuth(e);

const uid = () => (window.crypto && crypto.randomUUID)
  ? crypto.randomUUID()
  : 'j' + Date.now().toString(36) + Math.random().toString(36).slice(2);

const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Error('timeout')), ms))]);

// وضعیت واقعی اتصال (navigator.onLine در بعضی گوشی‌ها حتی در حالت هواپیما «روشن» می‌ماند)
let online = navigator.onLine !== false;
async function probe() {
  if (navigator.onLine === false) online = false;
  else {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 2500);
    try {
      await fetch((db.supabaseUrl || 'https://iyyievgiowtgvfthkekb.supabase.co') + '/auth/v1/health',
        { method: 'GET', mode: 'no-cors', cache: 'no-store', signal: stop.signal });
      online = true;
    } catch (e) { online = false; }
    clearTimeout(timer);
  }
  drawOutbox();
  return online;
}

// ۱) نوار وضعیت صف
$('notice').insertAdjacentHTML('beforebegin', '<div id="outbox" class="card" style="display:none"></div>');
function drawOutbox() {
  const jobs = read(), box = $('outbox');
  box.style.display = jobs.length || !online ? '' : 'none';

  const errorRows = jobs.filter(j => j.error).map(j => {
    // مرحله ۲ و بالاتر یعنی خود فروش در سوپابیس ثبت شده است
    const posted = j.step >= 2;
    const hint = posted
      ? 'فروش این فاکتور ثبت شده است و فقط برنامه اقساط ثبت نشده. برنامه را از صفحه اقساط بساز و فروش را دوباره ثبت نکن.'
      : (j.saleId ? 'پیش‌نویس این فاکتور در فهرست پیش‌نویس‌ها هست و می‌توانی آن را باز و اصلاح کنی.' : '');

    return `<div class="notice error" style="display:block">فاکتور ${esc(j.label)}: ${esc(j.error)}` +
      (hint ? '<br>' + esc(hint) : '') +
      `<div style="display:flex;gap:6px;margin-top:6px">
         <button class="btn btn-soft" data-retry="${j.id}">تلاش دوباره</button>
         <button class="btn btn-red" data-drop="${j.id}">حذف از صف</button>
       </div></div>`;
  }).join('');

  box.innerHTML = (!online ? '<div>📴 اینترنت قطع است. فروش‌ها در گوشی ذخیره می‌شوند.</div>' : '') +
    (jobs.length ? `<div><b>${fa(jobs.length)} فاکتور در انتظار ارسال</b> <button class="btn btn-green" id="outboxSend" style="margin-top:6px">ارسال حالا</button></div>` : '') +
    errorRows;

  const send = $('outboxSend');
  if (send) send.onclick = flush;

  box.querySelectorAll('[data-retry]').forEach(b => b.onclick = () => {
    const job = read().find(j => j.id === b.dataset.retry);
    if (!job) return;
    delete job.error;
    save(job);
    drawOutbox();
    flush();
  });

  box.querySelectorAll('[data-drop]').forEach(b => b.onclick = async () => {
    const job = read().find(j => j.id === b.dataset.drop);
    const posted = job && job.step >= 2;

    if (await mahsoConfirm({
      title: 'حذف فاکتور آفلاین',
      message: posted
        ? 'فروش این فاکتور قبلاً ثبت شده است. حذف از صف فقط این یادآوری را پاک می‌کند و فروش را دوباره ثبت نمی‌کند.'
        : 'این فاکتور از صف گوشی حذف شود؟ برای ثبت آن باید دوباره فروش را انجام دهید.',
      icon: '!',
      confirmText: 'بله، حذف شود',
      danger: true
    })) {
      write(read().filter(j => j.id !== b.dataset.drop));
      drawOutbox();
    }
  });
}

// ۲) موجودی ذخیره‌شده با فاکتورهای در صف تنظیم شود
function takeStock(jobs, keepSavedAt) {
  jobs.forEach(j => j.args.items.forEach(i => {
    const v = variants.find(x => x.id === i.variant_id);
    if (v) v.stock_quantity = Math.max(0, Number(v.stock_quantity) - i.quantity);
  }));
  try {
    const old = JSON.parse(localStorage.getItem(CACHE)) || {};
    localStorage.setItem(CACHE, JSON.stringify({ products, variants, customers, accounts,
      savedAt: keepSavedAt ? old.savedAt : Date.now() }));
  } catch (e) {}
}
const cacheTime = () => { try { return JSON.parse(localStorage.getItem(CACHE)).savedAt; } catch (e) { return 0; } };

// ۳) ثبت فروش آفلاین
function queueSale() {
  validateSale();
  const pay = validatePayments();
  const type = saleType();
  if (type === 'installment') {
    const count = Number($('installmentCount').value), rest = totals().total - paid();
    if (installmentPlan.length !== count || installmentPlan.reduce((s, x) => s + Number(x.amount), 0) !== rest)
      throw Error('برنامه اقساط کامل نیست یا جمعش با مانده برابر نیست.');
  }
  const hasCredit = typeof credit !== 'undefined' && credit > 0;
  const job = {
    id: uid(), at: Date.now(), step: 0,
    // ساعت و مبلغ، شناسایی فاکتور در صف را راحت‌تر می‌کند
    label: new Date().toLocaleTimeString('fa-IR') + ' | ' + fa(totals().total) + ' تومان',
    args: {
      type, customerId: $('customerSelect').value || null,
      saleDate: $('saleDate').value ? new Date($('saleDate').value + 'T12:00:00').toISOString() : new Date().toISOString(),
      notes: $('saleNotes').value.trim() || null,
      items: cart.map(x => ({ product_id: x.product_id, variant_id: x.variant_id, quantity: x.quantity, unit_price: x.unit_price, item_discount: x.item_discount })),
      payments: pay, credit: hasCredit ? credit : 0, creditAsDown: hasCredit ? countedDown() : true,
      count: type === 'installment' ? Number($('installmentCount').value) : null,
      start: type === 'installment' ? $('installmentStart').value : today(),
      nextDue: type === 'installment' ? $('nextDue').value : null,
      contractNotes: type === 'installment' ? ($('contractNotes').value.trim() || null) : null,
      plan: type === 'installment' ? installmentPlan.map(x => ({ installment_number: x.installment_number, due_date: x.due_date, amount: Number(x.amount) })) : []
    }
  };
  write([...read(), job]);
  // فیش فروش قبلی پاک می‌شود تا دکمه چاپ، فیش یک مشتری دیگر را چاپ نکند
  try { localStorage.removeItem('mahso_receipt'); } catch (e) {}
  takeStock([job], true);
  currentSaleId = null; cart = []; payments = [];
  ['saleNotes', 'contractNotes', 'customerSelect', 'customerSearch'].forEach(id => $(id).value = '');
  $('invoiceNumber').value = 'پس از ذخیره پیش‌نویس';
  $('customerResults').style.display = 'none';
  renderCart(); renderPayments(); drawOutbox();
  notice('فاکتور در گوشی ذخیره شد و بعد از اتصال اینترنت ثبت رسمی می‌شود. شماره‌ی فاکتور هم آن موقع ساخته می‌شود.', 'success');
}

const plainPost = postSale;
postSale = async function () {
  if (!(await probe())) return queueSale();
  try {
    return await plainPost();
  } catch (e) {
    // اگر هنوز هیچ مرحله‌ای در سوپابیس انجام نشده بود، فروش به صف می‌رود
    if (isNetwork(e) && !currentSaleId) return queueSale();
    throw e;
  }
};
saveDraft = (original => async function () {
  try { return await original(); }
  catch (e) {
    if (isNetwork(e)) {
      // علامت offline باعث می‌شود ثبت نهایی بتواند فاکتور را به‌جای نمایش خطا به صف بفرستد
      const err = Error('ارتباط با اینترنت برقرار نیست. ذخیره پیش‌نویس فقط با اینترنت ممکن است؛ فروش را مستقیم ثبت نهایی کنید.');
      err.offline = true;
      throw err;
    }
    throw e;
  }
})(saveDraft);
loadDrafts = (original => async function () {
  try { return await withTimeout(original(), 6000); }
  catch (e) {
    if (!isNetwork(e)) throw e;
    online = false;
    $('draftList').innerHTML = '<div class="empty">پیش‌نویس‌ها فقط با اینترنت دیده می‌شوند.</div>';
  }
})(loadDrafts);
function useCache() {
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CACHE)); } catch (e) {}
  if (!c) throw Error('اطلاعاتی در گوشی ذخیره نشده است. یک بار صفحه را با اینترنت باز کنید.');
  products = c.products || []; variants = c.variants || [];
  customers = c.customers || []; accounts = c.accounts || [];
  renderPayments();
}
loadData = (original => async function () {
  if (!(await probe())) return useCache();                 // آفلاین: فقط از حافظه‌ی گوشی
  const before = cacheTime();
  try {
    await withTimeout(original(), 8000);
  } catch (e) {
    if (!isNetwork(e)) throw e;
    online = false;
    return useCache();
  }
  if (cacheTime() !== before) takeStock(read(), false);   // فقط وقتی داده تازه از سوپابیس آمده
})(loadData);

// ۴) ارسال صف
let flushing = false;
async function call(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw error;
  if (data && data.success === false) throw Error(data.message || data.error || 'انجام نشد');
  return data;
}

async function runFlush() {
  if (flushing) return;
  if (!(await probe())) return;
  flushing = true;
  let sent = 0;

  // اگر توکن ورود منقضی شده باشد، قبل از ارسال تازه می‌شود
  try { await db.auth.getSession(); } catch (e) {}

  try {
    for (const job of read()) {
      if (job.error) continue;
      const a = job.args;
      try {
        if (job.step < 1) {
          const d = await call('save_sale_draft', { p_sale_id: null, p_sale_type: a.type, p_customer_id: a.customerId,
            p_sale_date: a.saleDate, p_notes: a.notes, p_items: a.items });
          job.saleId = d.sale_id; job.step = 1; save(job);
        }
        if (job.step < 2) {
          const args = { p_sale_id: job.saleId, p_payments: a.payments, p_installment_count: a.count,
            p_start_date: a.start, p_next_due_date: a.nextDue, p_contract_notes: a.contractNotes };
          try {
            const d = a.credit > 0
              ? await call('post_sale_credit', { ...args, p_credit: a.credit, p_credit_as_down: a.creditAsDown })
              : await call('post_sale_complete', args);
            job.contractId = d.contract_id;
          } catch (e) {
            if (isRetryable(e)) throw e;
            const { data: s } = await db.from('sales').select('status').eq('id', job.saleId).single();
            if (!s || s.status !== 'posted') throw e;      // قبلاً ثبت شده بود و فقط پاسخ نرسیده
            const { data: c } = await db.from('installment_contracts').select('id').eq('sale_id', job.saleId).maybeSingle();
            job.contractId = c && c.id;
          }
          job.step = 2; save(job);
        }
        if (job.step < 3) {
          if (a.type === 'installment' && a.plan.length && job.contractId)
            await call('save_installment_schedule', { p_contract_id: job.contractId, p_installments: a.plan });
          job.step = 3;
        }
        write(read().filter(j => j.id !== job.id));
        sent++;
      } catch (e) {
        if (isRetryable(e)) break;                          // بعداً دوباره تلاش می‌شود
        job.error = e.message;
        save(job);
      }
    }
  } finally { flushing = false; }
  drawOutbox();
  if (sent) {
    notice(fa(sent) + ' فاکتور آفلاین با موفقیت ثبت شد.', 'success');
    try { await loadData(); await loadDrafts(); } catch (e) {}
  }
}

// اگر صفحه در دو تب باز باشد، فقط یکی هم‌زمان صف را ارسال می‌کند (جلوگیری از ثبت دوبار فاکتور)
async function flush() {
  if (navigator.locks && navigator.locks.request) {
    return navigator.locks.request('mahso_outbox_flush', { ifAvailable: true }, async lock => {
      if (!lock) return;
      await runFlush();
    });
  }
  return runFlush();
}

function save(job) { write(read().map(j => j.id === job.id ? job : j)); }

window.addEventListener('online', flush);
window.addEventListener('offline', () => { online = false; drawOutbox(); });
drawOutbox();
probe();
setTimeout(() => { if (read().length) flush(); }, 2500);
setInterval(() => { if (read().length) flush(); else probe(); }, 20000);
})();
// END