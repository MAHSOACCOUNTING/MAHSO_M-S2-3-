(function () {
  const root = document.createElement("section");
  root.dir = "rtl";
  root.style.cssText = "max-width:420px;margin:24px auto;padding:16px;border:1px solid #315746;border-radius:14px;background:#fff;color:#16301c";
  root.innerHTML =
    '<h3 style="margin:0 0 12px">تغییر رمز ورود</h3>' +
    '<form>' +
    '<input name="old" type="password" autocomplete="current-password" placeholder="رمز فعلی" required>' +
    '<input name="new1" type="password" autocomplete="new-password" placeholder="رمز جدید (حداقل ۸ کاراکتر)" minlength="8" required>' +
    '<input name="new2" type="password" autocomplete="new-password" placeholder="تکرار رمز جدید" minlength="8" required>' +
    '<button type="submit">ذخیره رمز جدید</button>' +
    '<p role="status" style="margin:10px 0 0"></p>' +
    '</form>';
  root.querySelectorAll("input,button").forEach((el) => {
    el.style.cssText = "display:block;width:100%;box-sizing:border-box;margin:8px 0;padding:12px;border-radius:10px;border:1px solid #315746;font:inherit";
  });
  const form = root.querySelector("form");
  const button = root.querySelector("button");
  const message = root.querySelector("p");
  button.style.background = "#315746";
  button.style.color = "#fff";

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const oldPass = form.elements.old.value;
    const newPass = form.elements.new1.value;
    if (newPass !== form.elements.new2.value) {
      message.textContent = "رمز جدید و تکرار آن یکسان نیستند.";
      return;
    }
    button.disabled = true;
    message.textContent = "لطفاً صبر کنید...";
    try {
      const { data, error: userError } = await supabaseClient.auth.getUser();
      if (userError) throw userError;
      const check = await supabaseClient.auth.signInWithPassword({ email: data.user.email, password: oldPass });
      if (check.error) {
        message.textContent = check.error.message.includes("Invalid login") ? "رمز فعلی اشتباه است." : "خطا: " + check.error.message;
        return;
      }
      const { error } = await supabaseClient.auth.updateUser({ password: newPass, current_password: oldPass });
      if (error) throw error;
      form.reset();
      message.textContent = "رمز با موفقیت تغییر کرد ✅";
    } catch (error) {
      message.textContent = "خطا: " + error.message;
    } finally {
      button.disabled = false;
    }
  });

  (document.querySelector("main") || document.body).append(root);
})();
