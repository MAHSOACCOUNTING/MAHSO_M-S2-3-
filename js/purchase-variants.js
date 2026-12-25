(function () {
  'use strict';

  var fa = function (n) { return Number(n || 0).toLocaleString('fa-IR'); };

  function say(text, ok) {
    var box = document.getElementById('vm-message');
    if (!box) return;
    box.textContent = text || '';
    box.style.display = text ? 'block' : 'none';
    box.style.color = ok ? '#388e3c' : '#b83d35';
    if (text) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function rowValues() {
    return {
      name: activeVariantRow.querySelector('.product-name').value.trim(),
      total: numberValue(activeVariantRow.querySelector('.item-quantity').value),
      unitCost: numberValue(activeVariantRow.querySelector('.item-cost').value)
    };
  }

  function updateTotal() {
    if (!activeVariantRow) return;
    var total = rowValues().total;
    var assigned = 0;
    document.querySelectorAll('#vm-existing tr[data-variant-id]').forEach(function (r) {
      if (r.querySelector('.variant-picked').checked) {
        assigned += numberValue(r.querySelector('.variant-quantity').value);
      }
    });
    document.querySelectorAll('#vm-new .vm-new-row').forEach(function (r) {
      assigned += numberValue(r.querySelector('.nv-qty').value);
    });
    var box = document.getElementById('vm-total');
    box.textContent = fa(assigned) + ' از ' + fa(total);
    box.style.color = assigned === total ? '#388e3c' : '#b83d35';
  }

  function addNewRow() {
    var tr = document.createElement('tr');
    tr.className = 'vm-new-row';
    tr.innerHTML =
      '<td><input class="nv-color" placeholder="مثلاً مشکی"></td>' +
      '<td><input class="nv-size" placeholder="مثلاً XL"></td>' +
      '<td><input class="nv-price money-input" inputmode="numeric" placeholder="قیمت فروش"></td>' +
      '<td><input class="nv-qty" inputmode="numeric" value="0"></td>' +
      '<td><button type="button" class="danger small nv-remove">×</button></td>';
    bindMoneyInput(tr.querySelector('.nv-price'));
    tr.querySelector('.nv-remove').addEventListener('click', function () {
      tr.remove();
      say('');
      updateTotal();
    });
    document.getElementById('vm-new').appendChild(tr);
    updateTotal();
  }

  function buildModal() {
    var modal = document.getElementById('variant-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'variant-modal';
    modal.className = 'modal';
    modal.innerHTML =
      '<div class="modal-box">' +
        '<div class="modal-title"><h3 id="vm-title">مدیریت تنوع‌ها</h3>' +
        '<button type="button" class="danger small" id="vm-close">بستن</button></div>' +
        '<p class="muted" id="vm-info"></p>' +
        '<div id="vm-existing-wrap">' +
          '<h4 style="margin:10px 0 6px">تنوع‌های موجود این کالا</h4>' +
          '<div class="table-wrap"><table style="min-width:560px"><thead><tr>' +
          '<th>انتخاب</th><th>رنگ</th><th>سایز</th><th>موجودی</th><th>قیمت فروش</th><th>تعداد خرید</th>' +
          '</tr></thead><tbody id="vm-existing"></tbody></table></div>' +
        '</div>' +
        '<h4 style="margin:14px 0 6px">تنوع‌های جدید (هر ترکیب رنگ و سایز یک ردیف)</h4>' +
        '<div class="table-wrap"><table style="min-width:520px"><thead><tr>' +
        '<th>رنگ</th><th>سایز</th><th>قیمت فروش (تومان)</th><th>تعداد خرید</th><th>حذف</th>' +
        '</tr></thead><tbody id="vm-new"></tbody></table></div>' +
        '<div class="actions"><button type="button" class="secondary" id="vm-add-new">＋ افزودن تنوع جدید</button></div>' +
        '<div class="summary-row" style="margin-top:10px"><span>مجموع تعداد تخصیص‌یافته از تعداد کل</span><strong id="vm-total"></strong></div>' +
        '<div id="vm-message" style="display:none;margin-top:8px;line-height:1.9;font-size:12px"></div>' +
        '<div class="actions" style="margin-top:14px">' +
          '<button type="button" class="primary" id="vm-save">ثبت تخصیص‌ها</button>' +
          '<button type="button" class="secondary" id="vm-cancel">انصراف</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    modal.addEventListener('input', function (e) {
      var t = e.target;
      if (t.matches('.variant-quantity, .nv-qty')) {
        cleanIntegerInput(t);
        if (t.classList.contains('variant-quantity')) {
          t.closest('tr').querySelector('.variant-picked').checked = numberValue(t.value) > 0;
        }
      }
      say('');
      updateTotal();
    });
    modal.addEventListener('change', function (e) {
      if (e.target.matches('.variant-picked')) {
        say('');
        updateTotal();
      }
    });

    document.getElementById('vm-close').addEventListener('click', closeVariantModal);
    document.getElementById('vm-cancel').addEventListener('click', closeVariantModal);
    document.getElementById('vm-add-new').addEventListener('click', function () {
      say('');
      addNewRow();
    });
    document.getElementById('vm-save').addEventListener('click', saveAllocations);
    return modal;
  }

  function openModal(row) {
    var name = row.querySelector('.product-name').value.trim();
    if (!name) {
      showMessage('ابتدا نام کالا را وارد کن.', 'error');
      return;
    }

    activeVariantRow = row;
    var modal = buildModal();
    var info = rowValues();

    var product = products.find(function (p) {
      return normalizeText(p.name) === normalizeText(name);
    });
    var list = product ? variants.filter(function (v) { return v.product_id === product.id; }) : [];

    var saved = new Map();
    (row._variants || []).forEach(function (v) {
      if (v.variant_id) saved.set(v.variant_id, v);
    });

    var hasReal = list.some(function (v) { return v.color || v.size; });
    list = list.filter(function (v) {
      return !(hasReal && !v.color && !v.size && !saved.has(v.id));
    });

    document.getElementById('vm-title').textContent = 'تنوع‌های «' + name + '»';
    document.getElementById('vm-info').textContent =
      'تعداد کل خرید: ' + fa(info.total) + ' | قیمت خرید واحد: ' + fa(info.unitCost) + ' تومان. ' +
      'قیمت فروش هر تنوع باید بیشتر از قیمت خرید باشد و مجموع تعداد تنوع‌ها برابر تعداد کل خرید شود.';

    var tbody = document.getElementById('vm-existing');
    tbody.innerHTML = '';
    list.forEach(function (v) {
      var s = saved.get(v.id);
      var tr = document.createElement('tr');
      tr.dataset.variantId = v.id;
      tr.innerHTML =
        '<td><input class="variant-picked" type="checkbox"' + (s ? ' checked' : '') + '></td>' +
        '<td>' + escapeHtml(v.color || '—') + '</td>' +
        '<td>' + escapeHtml(v.size || '—') + '</td>' +
        '<td>' + fa(v.stock_quantity) + '</td>' +
        '<td><input class="variant-sale-price money-input" inputmode="numeric"></td>' +
        '<td><input class="variant-quantity" inputmode="numeric"></td>';
      tr.querySelector('.variant-sale-price').value =
        formatMoneyInputValue(s ? s.sale_price : v.sale_price);
      tr.querySelector('.variant-quantity').value = s ? String(s.quantity) : '0';
      bindMoneyInput(tr.querySelector('.variant-sale-price'));
      tbody.appendChild(tr);
    });
    document.getElementById('vm-existing-wrap').style.display = list.length ? '' : 'none';

    document.getElementById('vm-new').innerHTML = '';
    if (!list.length) addNewRow();

    say('');
    modal.style.display = 'flex';
    updateTotal();
  }

  async function saveAllocations() {
    var row = activeVariantRow;
    if (!row) return;
    var button = document.getElementById('vm-save');

    try {
      say('');
      var info = rowValues();
      var name = info.name;
      var total = info.total;
      var unitCost = info.unitCost;

      if (!name) throw new Error('نام کالا وارد نشده است.');
      if (!Number.isSafeInteger(total) || total <= 0) {
        throw new Error('اول تعداد کل خرید را در ردیف کالا وارد کن.');
      }
      if (!Number.isSafeInteger(unitCost) || unitCost < 0) {
        throw new Error('قیمت خرید واحد نامعتبر است.');
      }

      var allocations = [];
      var assigned = 0;
      var keys = {};

      document.querySelectorAll('#vm-existing tr[data-variant-id]').forEach(function (r) {
        if (!r.querySelector('.variant-picked').checked) return;
        var variant = variants.find(function (v) { return v.id === r.dataset.variantId; });
        if (!variant) throw new Error('تنوع انتخاب‌شده پیدا نشد.');
        var quantity = numberValue(r.querySelector('.variant-quantity').value);
        var salePrice = numberValue(r.querySelector('.variant-sale-price').value);
        var label = (variant.color || '—') + ' / ' + (variant.size || '—');
        if (!Number.isSafeInteger(quantity) || quantity <= 0) {
          throw new Error('تعداد تنوع «' + label + '» را وارد کن.');
        }
        if (!Number.isSafeInteger(salePrice) || salePrice <= unitCost) {
          throw new Error('قیمت فروش تنوع «' + label + '» باید بیشتر از قیمت خرید (' + fa(unitCost) + ' تومان) باشد.');
        }
        keys[normalizeText(variant.color) + '|' + normalizeText(variant.size)] = true;
        assigned += quantity;
        allocations.push({
          product_id: variant.product_id,
          variant_id: variant.id,
          color: variant.color || '',
          size: variant.size || '',
          barcode: variant.barcode || '',
          variant_code: variant.variant_code || '',
          sale_price: salePrice,
          quantity: quantity
        });
      });

      var product = products.find(function (p) {
        return normalizeText(p.name) === normalizeText(name);
      });
      var oldVariants = product
        ? variants.filter(function (v) { return v.product_id === product.id; })
        : [];

      var fresh = [];
      document.querySelectorAll('#vm-new .vm-new-row').forEach(function (r, index) {
        var color = r.querySelector('.nv-color').value.trim();
        var size = r.querySelector('.nv-size').value.trim();
        var price = numberValue(r.querySelector('.nv-price').value);
        var quantity = numberValue(r.querySelector('.nv-qty').value);

        if (!color && !size && !price && !quantity) return;

        var place = 'تنوع جدید شماره ' + fa(index + 1);
        if (!color || !size) throw new Error('رنگ و سایز ' + place + ' را وارد کن.');
        if (!Number.isSafeInteger(quantity) || quantity <= 0) {
          throw new Error('تعداد ' + place + ' را وارد کن.');
        }
        if (!Number.isSafeInteger(price) || price <= unitCost) {
          throw new Error('قیمت فروش ' + place + ' باید بیشتر از قیمت خرید (' + fa(unitCost) + ' تومان) باشد.');
        }

        var key = normalizeText(color) + '|' + normalizeText(size);
        if (keys[key]) {
          throw new Error('ترکیب «' + color + ' / ' + size + '» تکراری است.');
        }
        if (oldVariants.some(function (v) {
          return normalizeText(v.color) + '|' + normalizeText(v.size) === key;
        })) {
          throw new Error('ترکیب «' + color + ' / ' + size + '» قبلاً برای این کالا ثبت شده است؛ از فهرست تنوع‌های موجود انتخابش کن.');
        }
        keys[key] = true;
        assigned += quantity;
        fresh.push({ color: color, size: size, price: price, quantity: quantity });
      });

      if (!allocations.length && !fresh.length) {
        throw new Error('حداقل یک تنوع را انتخاب کن یا یک تنوع جدید وارد کن.');
      }
      if (assigned !== total) {
        var diff = total - assigned;
        throw new Error('مجموع تعداد تنوع‌ها ' + fa(assigned) + ' است ولی تعداد کل خرید ' + fa(total) + ' است. ' +
          (diff > 0 ? fa(diff) + ' عدد هنوز تخصیص داده نشده؛ یک تنوع دیگر اضافه کن.' : fa(-diff) + ' عدد بیشتر تخصیص داده‌ای.'));
      }

      button.disabled = true;
      button.textContent = 'در حال ثبت...';

      var resolved = await resolveProduct(name);

      for (var i = 0; i < fresh.length; i++) {
        var f = fresh[i];
        var variant = await resolveVariant(resolved.id, f.color, f.size);
        allocations.push({
          product_id: resolved.id,
          variant_id: variant.id,
          color: variant.color || f.color,
          size: variant.size || f.size,
          barcode: variant.barcode || '',
          variant_code: variant.variant_code || '',
          sale_price: f.price,
          quantity: f.quantity
        });
      }

      var seen = {};
      allocations.forEach(function (a) {
        if (seen[a.variant_id]) throw new Error('یک تنوع دو بار انتخاب شده است.');
        seen[a.variant_id] = true;
      });

      row._variants = allocations;
      updateVariantSummary(row);
      calculateTotals();
      closeVariantModal();
      showMessage('تخصیص تنوع‌ها ثبت شد.', 'success');

    } catch (error) {
      console.error(error);
      say(error.message || 'خطای نامشخص');
    } finally {
      button.disabled = false;
      button.textContent = 'ثبت تخصیص‌ها';
    }
  }

  window.openVariantModal = openModal;
  window.saveVariantAllocation = saveAllocations;
})();

/* ظاهر شکیل‌تر ردیف‌های خرید: تنوع‌ها بر اساس رنگ گروه‌بندی می‌شوند */
(function () {
  'use strict';

  var style = document.createElement('style');
  style.textContent =
    '.item-table .variant-summary{min-width:215px;margin-top:8px;line-height:1.6}' +
    '.vs-head{font-weight:bold;font-size:11px;margin-bottom:6px}' +
    '.vs-head.ok{color:#42633b}.vs-head.bad{color:#963c34}' +
    '.vs-group{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin-bottom:6px}' +
    '.vs-group b{font-size:11px;color:#52664d;background:#e9eee5;border-radius:6px;padding:2px 8px}' +
    '.vs-chip{font-size:10.5px;background:#f6f7f2;border:1px solid #e1e5d9;border-radius:6px;padding:1px 6px;direction:ltr;white-space:nowrap}' +
    '.item-table tbody tr{border-bottom:2px solid #e5e8df}' +
    '.item-table tbody tr:nth-child(even){background:#fafbf7}' +
    '.item-table .item-gross{font-weight:bold;color:#52664d;direction:ltr;text-align:right}' +
    '.item-table .manage-variants{width:100%}';
  document.head.appendChild(style);

  var ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', 'XXL', '3XL', 'XXXL', '4XL', '5XL'];

  function rank(size) {
    var s = String(size || '').toUpperCase().replace(/\s/g, '');
    var i = ORDER.indexOf(s);
    if (i >= 0) return i;
    var n = parseFloat(s);
    return isNaN(n) ? 999 : 100 + n;
  }

  function fa(n) { return Number(n || 0).toLocaleString('fa-IR'); }

  window.updateVariantSummary = function (row) {
    var box = row.querySelector('.variant-summary');
    if (!box) return;

    var list = row._variants || [];
    var assigned = list.reduce(function (s, v) { return s + Number(v.quantity || 0); }, 0);
    var total = numberValue(row.querySelector('.item-quantity').value);
    var ok = assigned === total;

    var groups = {};
    var order = [];
    list.forEach(function (v) {
      var color = v.color || 'بدون رنگ';
      if (!groups[color]) {
        groups[color] = [];
        order.push(color);
      }
      groups[color].push(v);
    });

    var html = '<div class="vs-head ' + (ok ? 'ok' : 'bad') + '">تخصیص: ' +
      fa(assigned) + ' از ' + fa(total) + '</div>';

    order.forEach(function (color) {
      var items = groups[color].slice().sort(function (a, b) {
        var d = rank(a.size) - rank(b.size);
        return d !== 0 ? d : String(a.size || '').localeCompare(String(b.size || ''));
      });
      html += '<div class="vs-group"><b>' + escapeHtml(color) + '</b>' +
        items.map(function (v) {
          return '<span class="vs-chip">' + escapeHtml(v.size || '—') + ' × ' + fa(v.quantity) + '</span>';
        }).join('') + '</div>';
    });

    box.innerHTML = html;
  };

  document.querySelectorAll('#items-container tr').forEach(function (row) {
    window.updateVariantSummary(row);
  });
})();

/* شماره تأمین‌کننده دقیقاً ۱۱ رقم + پاک شدن فرم بعد از ذخیره پیش‌نویس */
(function () {
  'use strict';

  var input = document.getElementById('supplier-phone');
  var saveButton = document.getElementById('save-draft');

  function toDigits(v) {
    return String(v || '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[^0-9]/g, '');
  }

  function fixed() {
    var d = toDigits(input.value);
    if (/^989\d{9}$/.test(d)) return '0' + d.slice(2);
    if (/^00989\d{9}$/.test(d)) return '0' + d.slice(4);
    if (/^9\d{9}$/.test(d)) return '0' + d;
    return d;
  }

  function valid() {
    var n = toDigits(input.value).length;
    return n === 0 || n === 11;
  }

  if (input && saveButton) {
    input.setAttribute('inputmode', 'numeric');

    var hint = document.createElement('div');
    hint.style.cssText = 'font-size:11px;margin-top:4px;min-height:16px';
    input.insertAdjacentElement('afterend', hint);

    var originalUpdate = window.updateSaveDraftButton;
    window.updateSaveDraftButton = function () {
      originalUpdate();
      var b = document.getElementById('save-draft');
      if (b && !valid()) b.disabled = true;
    };

    var sync = function () {
      if (document.activeElement !== input && toDigits(input.value).length) {
        var f = fixed();
        if (f !== input.value) input.value = f;
      }
      var n = toDigits(input.value).length;
      if (n === 0) {
        hint.textContent = '';
      } else if (n === 11) {
        hint.textContent = '✓ شماره کامل است';
        hint.style.color = '#388e3c';
      } else {
        hint.textContent = 'شماره باید ۱۱ رقم باشد (' + n.toLocaleString('fa-IR') + ' از ۱۱)';
        hint.style.color = '#b83d35';
      }
      window.updateSaveDraftButton();
    };

    input.addEventListener('input', function () {
      var d = toDigits(input.value);
      if (input.value !== d) input.value = d;
      sync();
    });
    input.addEventListener('blur', sync);

    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('#save-draft');
      if (b && !valid()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        showMessage('شماره تلفن تأمین‌کننده باید دقیقاً ۱۱ رقم باشد.', 'error');
      }
    }, true);

    setInterval(sync, 300);
    sync();
  }

  var box = document.getElementById('message');
  if (box) {
    new MutationObserver(function () {
      if (box.className.indexOf('success') > -1 &&
          box.textContent.indexOf('پیش‌نویس با موفقیت ذخیره شد') > -1) {
        clearForm();
        showMessage('پیش‌نویس ذخیره شد و به فهرست پیش‌نویس‌ها اضافه شد. فرم برای فاکتور بعدی آماده است.', 'success');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }).observe(box, { childList: true, characterData: true, subtree: true, attributes: true });
  }
})();
