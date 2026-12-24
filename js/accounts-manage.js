(function () {
  var host = document.getElementById('accountsList');
  if (!host) return;

  var TYPES = { cash: 'صندوق نقدی', bank: 'حساب بانکی', pos: 'کارت‌خوان', other: 'سایر' };
  var all = [];

  function digits(v) {
    return String(v || '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[^0-9]/g, '');
  }
  function fmt(n) { return Number(n || 0).toLocaleString('en-US'); }
  function note(msg, type) {
    if (window.mahsoToast) window.mahsoToast(msg, type || 'success'); else alert(msg);
  }
  function button(text, cls) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = text;
    return b;
  }

  var box = document.createElement('details');
  box.className = 'card';
  box.innerHTML =
    '<summary style="cursor:pointer;font-weight:bold;color:#526746">مدیریت حساب‌ها (افزودن، تغییر نام، غیرفعال‌سازی)</summary>' +
    '<div style="margin-top:14px">' +
    '<div class="section-title">افزودن حساب جدید</div>' +
    '<div class="field"><label>نام حساب</label><input id="acmName" maxlength="40" placeholder="مثلاً بانک ملی"></div>' +
    '<div class="field"><label>نوع حساب</label><select id="acmType"></select></div>' +
    '<div class="field"><label>موجودی اولیه (تومان)</label><input id="acmOpening" inputmode="numeric" placeholder="0"></div>' +
    '<button type="button" class="primary" id="acmAdd" style="width:100%">افزودن حساب</button>' +
    '<div class="muted" style="margin-top:8px">فروش نقدی به حساب «صندوق نقدی» و فروش کارت‌خوان به حساب «کارت‌خوان» ثبت می‌شود. موجودی اولیه بعد از ساخت حساب از اینجا قابل تغییر نیست.</div>' +
    '<div class="section-title" style="margin-top:20px">حساب‌های فعال</div><div id="acmActive"></div>' +
    '<div class="section-title" style="margin-top:20px">حساب‌های غیرفعال</div><div id="acmInactive"></div>' +
    '</div>';
  host.closest('.card').after(box);

  var typeSelect = document.getElementById('acmType');
  Object.keys(TYPES).forEach(function (k) {
    var o = document.createElement('option');
    o.value = k;
    o.textContent = TYPES[k];
    typeSelect.appendChild(o);
  });

  var opening = document.getElementById('acmOpening');
  opening.addEventListener('input', function () {
    var d = digits(opening.value);
    opening.value = d ? Number(d).toLocaleString('en-US') : '';
  });

  async function fetchAll() {
    var r = await supabaseClient.from('cash_accounts')
      .select('id,name,account_type,opening_balance,is_active').order('name');
    if (r.error) throw r.error;
    all = r.data || [];
  }

  function balanceOf(a) {
    try {
      return typeof calculateBalance === 'function' ? calculateBalance(a) : Number(a.opening_balance || 0);
    } catch (e) {
      return Number(a.opening_balance || 0);
    }
  }

  function nameTaken(name, exceptId) {
    var n = name.trim().toLowerCase();
    return all.some(function (a) {
      return a.id !== exceptId && String(a.name).trim().toLowerCase() === n;
    });
  }

  async function refresh() {
    await fetchAll();
    if (typeof loadData === 'function') await loadData();
    render();
  }

  async function update(id, fields, okMessage, btn) {
    btn.disabled = true;
    try {
      var r = await supabaseClient.from('cash_accounts').update(fields).eq('id', id);
      if (r.error) throw r.error;
      await refresh();
      note(okMessage);
    } catch (e) {
      note('خطا: ' + e.message, 'error');
      btn.disabled = false;
    }
  }

  function render() {
    var activeBox = document.getElementById('acmActive');
    var inactiveBox = document.getElementById('acmInactive');
    activeBox.innerHTML = '';
    inactiveBox.innerHTML = '';
    var active = all.filter(function (a) { return a.is_active; });
    var inactive = all.filter(function (a) { return !a.is_active; });

    if (!active.length) activeBox.innerHTML = '<div class="muted">حساب فعالی نیست.</div>';
    if (!inactive.length) inactiveBox.innerHTML = '<div class="muted">حساب غیرفعالی نیست.</div>';

    active.forEach(function (a) {
      var row = document.createElement('div');
      row.style.cssText = 'border:1px solid #e8e5dc;border-radius:10px;padding:10px;margin-bottom:8px';
      var info = document.createElement('div');
      info.className = 'muted';
      info.textContent = (TYPES[a.account_type] || a.account_type) + ' | موجودی: ' + fmt(balanceOf(a)) + ' تومان';
      var input = document.createElement('input');
      input.value = a.name;
      input.maxLength = 40;
      input.style.margin = '6px 0';
      var line = document.createElement('div');
      line.className = 'actions';
      line.style.margin = '6px 0 0';
      var save = button('ذخیره نام', 'primary');
      var off = button('غیرفعال کردن', 'danger');

      save.onclick = function () {
        var name = input.value.trim();
        if (!name) return note('نام حساب را وارد کن.', 'warning');
        if (name === a.name) return;
        if (nameTaken(name, a.id)) return note('حسابی با این نام وجود دارد.', 'warning');
        update(a.id, { name: name }, 'نام حساب تغییر کرد.', save);
      };

      off.onclick = function () {
        var bal = balanceOf(a);
        if (bal !== 0) {
          return note('موجودی این حساب صفر نیست (' + fmt(bal) + ' تومان). اول با «انتقال وجه» موجودی را به حساب دیگر ببر.', 'warning');
        }
        if (active.length <= 1) return note('حداقل یک حساب فعال باید بماند.', 'warning');
        if (!off.dataset.sure) {
          off.dataset.sure = '1';
          off.textContent = 'مطمئنی؟ دوباره بزن';
          setTimeout(function () { delete off.dataset.sure; off.textContent = 'غیرفعال کردن'; }, 4000);
          return;
        }
        update(a.id, { is_active: false }, 'حساب غیرفعال شد.', off);
      };

      line.appendChild(save);
      line.appendChild(off);
      row.appendChild(info);
      row.appendChild(input);
      row.appendChild(line);
      activeBox.appendChild(row);
    });

    inactive.forEach(function (a) {
      var row = document.createElement('div');
      row.style.cssText = 'border:1px solid #e8e5dc;border-radius:10px;padding:10px;margin-bottom:8px;background:#faf8f1';
      var info = document.createElement('div');
      info.textContent = a.name + ' (' + (TYPES[a.account_type] || a.account_type) + ')';
      var on = button('فعال‌سازی دوباره', 'secondary');
      on.style.marginTop = '6px';
      on.onclick = function () {
        if (nameTaken(a.name, a.id)) {
          var same = all.some(function (x) {
            return x.id !== a.id && x.is_active && String(x.name).trim().toLowerCase() === String(a.name).trim().toLowerCase();
          });
          if (same) return note('یک حساب فعال با همین نام وجود دارد.', 'warning');
        }
        update(a.id, { is_active: true }, 'حساب دوباره فعال شد.', on);
      };
      row.appendChild(info);
      row.appendChild(on);
      inactiveBox.appendChild(row);
    });
  }

  document.getElementById('acmAdd').onclick = async function () {
    var b = this;
    var name = document.getElementById('acmName').value.trim();
    var type = typeSelect.value;
    var amount = Number(digits(opening.value) || 0);
    if (!name) return note('نام حساب را وارد کن.', 'warning');
    if (!TYPES[type]) return note('نوع حساب معتبر نیست.', 'warning');
    if (!Number.isSafeInteger(amount) || amount < 0) return note('موجودی اولیه معتبر نیست.', 'warning');
    if (nameTaken(name, null)) return note('حسابی با این نام وجود دارد.', 'warning');
    b.disabled = true;
    try {
      var u = await supabaseClient.auth.getUser();
      if (u.error || !u.data || !u.data.user) throw new Error('ورود به حساب معتبر نیست.');
      var r = await supabaseClient.from('cash_accounts').insert({
        user_id: u.data.user.id,
        name: name,
        account_type: type,
        opening_balance: amount,
        is_active: true
      });
      if (r.error) throw r.error;
      document.getElementById('acmName').value = '';
      opening.value = '';
      await refresh();
      note('حساب جدید اضافه شد.');
    } catch (e) {
      note('خطا: ' + e.message, 'error');
    }
    b.disabled = false;
  };

  fetchAll().then(render).catch(function () {});
})();
