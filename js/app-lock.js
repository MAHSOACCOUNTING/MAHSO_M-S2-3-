(function () {
  if (window.__mahsoLock) return;
  window.__mahsoLock = true;
  if (/\/(index\.html)?$/.test(location.pathname)) return;

  var KEY = 'mahso_lock_cred';
  var LAST = 'mahso_lock_last';
  var LOCK_AFTER = 3 * 60 * 1000;
  var overlay = null;

  function supported() {
    return !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  }
  function enabled() { return !!localStorage.getItem(KEY); }
  function touch() { localStorage.setItem(LAST, String(Date.now())); }
  function toB64(buf) {
    var s = '';
    new Uint8Array(buf).forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s);
  }
  function fromB64(str) {
    var s = atob(str), a = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a.buffer;
  }

  async function enable() {
    var cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'MAHSO' },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: 'mahso', displayName: 'MAHSO' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60000
    } });
    localStorage.setItem(KEY, toB64(cred.rawId));
    touch();
  }

  async function verify() {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: 'public-key', id: fromB64(localStorage.getItem(KEY)) }],
      userVerification: 'required',
      timeout: 60000
    } });
  }

  function hideLock() {
    if (overlay) { overlay.remove(); overlay = null; }
    touch();
  }

  function showLock() {
    if (overlay) return;
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#244B3D;color:#F4DEAA;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;font:14px Tahoma;direction:rtl;text-align:center';
    var title = document.createElement('div');
    title.style.cssText = 'font-size:30px;font-weight:bold;letter-spacing:3px';
    title.textContent = 'MAHSO';
    var note = document.createElement('div');
    note.textContent = 'برنامه قفل است';
    var open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'باز کردن با اثر انگشت';
    open.style.cssText = 'border:0;border-radius:12px;padding:14px 22px;background:#E8D29A;color:#244B3D;font:bold 15px Tahoma';
    var out = document.createElement('button');
    out.type = 'button';
    out.textContent = 'ورود با رمز عبور';
    out.style.cssText = 'border:1px solid #E8D29A;border-radius:12px;padding:11px 20px;background:transparent;color:#F4DEAA;font:13px Tahoma';

    async function tryOpen() {
      try {
        await verify();
        hideLock();
      } catch (e) {
        note.textContent = 'تأیید انجام نشد. دوباره تلاش کن.';
      }
    }
    open.onclick = tryOpen;
    out.onclick = async function () {
      localStorage.removeItem(KEY);
      try { await window.supabaseClient.auth.signOut(); } catch (e) {}
      location.href = 'index.html';
    };

    overlay.appendChild(title);
    overlay.appendChild(note);
    overlay.appendChild(open);
    overlay.appendChild(out);
    document.body.appendChild(overlay);
    tryOpen();
  }

  function check() {
    if (!enabled() || !supported()) return;
    var last = Number(localStorage.getItem(LAST) || 0);
    if (Date.now() - last > LOCK_AFTER) showLock();
  }

  function addButton() {
    if (!/dashboard\.html$/.test(location.pathname)) return;
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;border:0;border-radius:20px;padding:9px 13px;background:#596d43;color:#fff;font:12px Tahoma;opacity:.9';
    function label() {
      b.textContent = enabled() ? '🔒 قفل اثر انگشت: روشن' : '🔓 فعال‌سازی قفل اثر انگشت';
    }
    label();
    b.onclick = async function () {
      try {
        if (!supported()) {
          alert('این مرورگر یا آدرس از اثر انگشت پشتیبانی نمی‌کند. آدرس باید https یا localhost باشد.');
          return;
        }
        if (enabled()) {
          await verify();
          localStorage.removeItem(KEY);
          alert('قفل غیرفعال شد.');
        } else {
          await enable();
          alert('قفل اثر انگشت فعال شد.');
        }
      } catch (e) {
        alert('انجام نشد: ' + (e && e.message ? e.message : e));
      }
      label();
    };
    document.body.appendChild(b);
  }

  setInterval(function () {
    if (!overlay && document.visibilityState === 'visible') touch();
  }, 10000);
  window.addEventListener('pagehide', function () { if (!overlay) touch(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (!overlay) touch(); }
    else check();
  });

  function init() { addButton(); check(); }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
