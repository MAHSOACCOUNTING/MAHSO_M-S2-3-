function ask() {
  return new Promise(done => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;background:#191d169e;display:flex;align-items:center;justify-content:center;padding:22px;z-index:99';
    box.innerHTML = `<div class="card" style="width:100%;max-width:340px;text-align:center;border-radius:20px;padding:22px">
      <div style="font-size:34px">↩️</div>
      <strong style="font-size:16px">تأیید مرجوعی</strong>
      <p>${document.getElementById('summary').innerHTML}</p>
      <p style="color:#888">بعد از ثبت قابل بازگشت نیست.</p>
      <div style="display:flex;gap:10px">
        <button data-ok="1">ثبت مرجوعی</button>
        <button style="background:#eae8df;color:#55584c">انصراف</button>
      </div></div>`;
    box.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      box.remove();
      done(!!b.dataset.ok);
    };
    document.body.appendChild(box);
  });
}
