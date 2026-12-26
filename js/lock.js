(function () {
  const LIMIT = 2 * 60 * 1000;
  const store = localStorage;
  let box = null;
  let busy = false;
  let message = null;
  const b64 = (a) => btoa(String.fromCharCode(...new Uint8Array(a)));
  const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const rand = () => crypto.getRandomValues(new Uint8Array(32));

  // اثر انگشتی که قبلاً با سیستم قدیمی ثبت شده بود
  if (!store.getItem("mahso_finger") && store.getItem("mahso_lock_cred"))
    store.setItem("mahso_finger", store.getItem("mahso_lock_cred"));

  function unlock() {
    sessionStorage.setItem("mahso_open", "1");
    store.removeItem("mahso_locked");
    store.setItem("mahso_last", Date.now());
    if (box) box.remove();
    box = null;
  }
  function usePassword() {
    Object.keys(store).filter((k) => k.startsWith("sb-")).forEach((k) => store.removeItem(k));
    location.replace("index.html");
  }
  async function useFinger(auto) {
    if (busy) return;
    busy = true;
    try {
      await navigator.credentials.get({ publicKey: { challenge: rand(), userVerification: "required",
        allowCredentials: [{ type: "public-key", id: bytes(store.getItem("mahso_finger")) }] } });
      unlock();
    } catch (e) { if (auto !== true && message) message.textContent = "اثر انگشت تأیید نشد، دوباره لمس کنید"; }
    busy = false;
  }
  async function enroll(btn) {
    try {
      const c = await navigator.credentials.create({ publicKey: { challenge: rand(), rp: { name: "MAHSO" },
        user: { id: rand(), name: "mahso", displayName: "MAHSO" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required" } } });
      store.setItem("mahso_finger", b64(c.rawId));
      btn.remove();
      sessionStorage.setItem("mahso_open", "1");
      (window.mahsoToast || alert)("اثر انگشت فعال شد");
    } catch (e) { (window.mahsoToast || alert)("فعال نشد: " + e.name, "error"); }
  }
  const FINGER = '<svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .13-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>';
  function el(tag, css, text) {
    const node = document.createElement(tag);
    node.style.cssText = css;
    if (text) node.textContent = text;
    return node;
  }
  function button(text, css, onClick) {
    const b = el("button", "width:auto;margin:0;cursor:pointer;font-family:Tahoma,sans-serif;font-weight:bold;" + css, text);
    b.type = "button";
    b.onclick = () => onClick(b);
    return b;
  }
  function lock() {
    store.setItem("mahso_locked", "1");
    if (box) return;
    box = el("div", "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;font-family:Tahoma,sans-serif;background:radial-gradient(circle at 50% 25%,#2c4a32,#132418 70%);color:#f6edd2");
    box.dir = "rtl";

    const logo = el("img", "width:92px;height:92px;border-radius:26px;box-shadow:0 12px 30px rgba(0,0,0,.4);margin-bottom:18px");
    logo.src = "icon-192.png";
    logo.alt = "";
    logo.onerror = () => logo.remove();
    box.append(logo,
      el("div", "font-size:24px;font-weight:bold;color:#f6d98b;margin-bottom:8px", "ماه‌سو"),
      el("div", "font-size:13px;opacity:.75;margin-bottom:42px", "برنامه قفل است"));

    if (store.getItem("mahso_finger")) {
      const finger = button("", "width:96px;height:96px;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1.5px solid #f6d98b;background:rgba(246,217,139,.1);color:#f6d98b;box-shadow:0 0 0 10px rgba(246,217,139,.07)", useFinger);
      finger.innerHTML = FINGER;
      finger.setAttribute("aria-label", "ورود با اثر انگشت");
      box.append(finger,
        el("div", "font-size:13px;margin-top:22px", "برای ورود، اثر انگشت را لمس کنید"));
    }
    message = el("div", "min-height:22px;font-size:12px;color:#ffb4a6;margin-top:8px");
    box.append(message,
      button("ورود با رمز", "margin-top:34px;padding:12px 34px;border-radius:30px;font-size:14px;background:transparent;border:1px solid rgba(246,237,210,.35);color:#f6edd2", usePassword));
    document.body.append(box);
    ask();
  }
  function ask() {
    if (box && store.getItem("mahso_finger") && document.visibilityState === "visible") useFinger(true);
  }
  function check() {
    const last = Number(store.getItem("mahso_last"));
    if (store.getItem("mahso_locked") || (last && Date.now() - last > LIMIT)) lock();
  }
  function touch() {
    check();
    if (!box) store.setItem("mahso_last", Date.now());
  }

  // هر بار که برنامه تازه باز می‌شود
  if (store.getItem("mahso_finger") && !sessionStorage.getItem("mahso_open")) lock();
  touch();
  ["pointerdown", "keydown", "scroll", "input"].forEach((n) => addEventListener(n, touch, true));
  document.addEventListener("visibilitychange", () => {
    const wasLocked = !!box;
    check();
    if (wasLocked) ask();
  });
  setInterval(check, 10000);

  if (!store.getItem("mahso_finger") && window.PublicKeyCredential && location.pathname.endsWith("dashboard.html")) {
    const b = button("فعال‌سازی اثر انگشت", "padding:12px 20px;border:0;border-radius:30px;background:#f6d98b;color:#16301c;font-size:13px;box-shadow:0 6px 18px rgba(0,0,0,.25)", enroll);
    b.style.cssText += ";position:fixed;bottom:16px;left:16px;z-index:9999";
    document.body.append(b);
  }
})();
