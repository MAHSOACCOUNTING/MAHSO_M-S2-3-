(function () {
  function digits(v) {
    return String(v || '')
      .replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[^\d+]/g, '');
  }
  function esc(v) {
    return String(v || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,').replace(/;/g, '\\;');
  }
  function card(name, phone) {
    return ['BEGIN:VCARD', 'VERSION:3.0', 'N:' + esc(name) + ';;;;', 'FN:' + esc(name),
      'TEL;TYPE=CELL:' + digits(phone), 'END:VCARD'].join('\r\n') + '\r\n';
  }
  async function save(name, phone) {
    var text = card(name, phone);
    try {
      var file = new File([text], 'contact.vcf', { type: 'text/vcard' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
    var url = URL.createObjectURL(new Blob([text], { type: 'text/vcard;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = 'contact.vcf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }
  window.mahsoOfferContact = function (name, phone) {
    if (!name || !digits(phone)) return;
    var old = document.getElementById('mahsoContactOffer');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'mahsoContactOffer';
    box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:999999;background:#f8f6ee;border:1px solid #e5e1d5;border-radius:14px;padding:14px;box-shadow:0 8px 30px rgba(0,0,0,.25);font:13px Tahoma;direction:rtl;text-align:right;color:#34372f';
    var msg = document.createElement('div');
    msg.style.marginBottom = '10px';
    msg.textContent = 'مشتری «' + name + '» ثبت شد. در مخاطبین گوشی هم ذخیره شود؟';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:8px';
    var ok = document.createElement('button');
    ok.type = 'button';
    ok.textContent = 'ذخیره در مخاطبین';
    ok.style.cssText = 'flex:1;border:0;border-radius:9px;padding:11px;background:#596d43;color:#fff;font:13px Tahoma';
    ok.onclick = function () { save(name, phone); box.remove(); };
    var no = document.createElement('button');
    no.type = 'button';
    no.textContent = 'بستن';
    no.style.cssText = 'border:0;border-radius:9px;padding:11px;background:#e8e5da;color:#414b35;font:13px Tahoma';
    no.onclick = function () { box.remove(); };
    row.appendChild(ok);
    row.appendChild(no);
    box.appendChild(msg);
    box.appendChild(row);
    document.body.appendChild(box);
  };
})();
(function () {
  function hook(client) {
    if (!client || client.__mahsoContactHook || typeof client.from !== 'function') return;
    client.__mahsoContactHook = true;
    var original = client.from.bind(client);
    client.from = function (table) {
      var query = original(table);
      if (table === 'customers' && query && typeof query.insert === 'function') {
        var insert = query.insert.bind(query);
        query.insert = function (row) {
          var builder = insert(row);
          var item = Array.isArray(row) ? row[0] : row;
          if (builder && typeof builder.then === 'function' && item && item.full_name) {
            var then = builder.then.bind(builder);
            builder.then = function (ok, fail) {
              return then(function (result) {
                if (result && !result.error && item.phone && window.mahsoOfferContact) {
                  window.mahsoOfferContact(item.full_name, item.phone);
                }
                return ok ? ok(result) : result;
              }, fail);
            };
          }
          return builder;
        };
      }
      return query;
    };
  }
  try { if (typeof db !== 'undefined') hook(db); } catch (e) {}
  try { if (window.supabaseClient) hook(window.supabaseClient); } catch (e) {}
  try { if (window.db) hook(window.db); } catch (e) {}
})();
