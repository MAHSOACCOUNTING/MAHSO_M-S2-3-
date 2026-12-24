/* ماه‌سو: ذخیره مشتری در مخاطبین گوشی
   این فایل را با نام js/contact-save.js ذخیره کن.

   استفاده:
   mahsoSaveContact('نام مشتری', '09123456789');
   mahsoSaveContacts([{name:'علی', phone:'0912...'}, {name:'سارا', phone:'0935...'}]);
*/
(function () {
  if (window.mahsoSaveContact) return;

  // ارقام فارسی و عربی به انگلیسی
  function toEnglishDigits(value) {
    return String(value ?? '')
      .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
  }

  // فقط رقم و + نگه داشته می‌شود
  function cleanPhone(phone) {
    return toEnglishDigits(phone).replace(/[^\d+]/g, '');
  }

  // نویسه‌های خاص فرمت vCard
  function escapeVcard(value) {
    return String(value ?? '')
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');
  }

  function buildCard(contact) {
    const name = String(contact.name || '').trim();
    const phone = cleanPhone(contact.phone);

    if (!name) throw new Error('نام مشتری برای ذخیره در مخاطبین خالی است.');
    if (!phone) throw new Error('شماره تلفن مشتری برای ذخیره در مخاطبین خالی است.');

    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'N:' + escapeVcard(name) + ';;;;',
      'FN:' + escapeVcard(name),
      'TEL;TYPE=CELL:' + phone
    ];

    if (contact.note) lines.push('NOTE:' + escapeVcard(contact.note));

    lines.push('END:VCARD');
    return lines.join('\r\n');
  }

  function downloadVcf(content, fileName) {
    const blob = new Blob([content], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // ذخیره یک مشتری
  window.mahsoSaveContact = function (name, phone, note) {
    const card = buildCard({ name, phone, note });
    downloadVcf(card + '\r\n', 'mahso-contact.vcf');
  };

  // ذخیره چند مشتری در یک فایل
  window.mahsoSaveContacts = function (list) {
    const cards = [];

    (list || []).forEach(item => {
      try {
        cards.push(buildCard(item));
      } catch (error) {
        // مشتری بدون نام یا شماره نادیده گرفته می‌شود
      }
    });

    if (!cards.length) throw new Error('مشتری معتبری برای ذخیره پیدا نشد.');

    downloadVcf(cards.join('\r\n') + '\r\n', 'mahso-contacts.vcf');
  };
})();