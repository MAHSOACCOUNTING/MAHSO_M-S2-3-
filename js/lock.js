(function () {
  const LIMIT = 2 * 60 * 1000;
  const store = localStorage;
  let box = null;
  let busy = false;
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
    } catch (e) { if (auto !== true) alert("اثر انگشت تأیید نشد"); }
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
      alert("اثر انگشت فعال شد");
    } catch (e) { alert("فعال نشد: " + e.name); }
  }
  function button(text, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.style.cssText = "padding:14px 28px;border:0;border-radius:12px;background:#f6d98b;color:#16301c;font-size:17px;font-weight:bold";
    b.onclick = () => onClick(b);
    return b;
  }
  function lock() {
    store.setItem("mahso_locked", "1");
    if (box) return;
    box = document.createElement("div");
    box.dir = "rtl";
    box.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;background:#16301c;color:#f6d98b;font-size:20px";
    box.append("برنامه قفل شد");
    if (store.getItem("mahso_finger")) box.append(button("ورود با اثر انگشت", useFinger));
    box.append(button("ورود با رمز", usePassword));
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
    const b = button("فعال‌سازی اثر انگشت", enroll);
    b.style.cssText += ";position:fixed;bottom:16px;left:16px;z-index:9999";
    document.body.append(b);
  }
})();
