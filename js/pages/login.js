(async function () {
  const { $ } = UI;

  // Already signed in? Skip the form.
  const existing = await Api.me();
  if (existing) return goHome(existing);

  const form = $("#login-form");
  const error = $("#error");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    error.textContent = "";
    try {
      const user = await Api.login($("#username").value, $("#password").value);
      goHome(user);
    } catch (err) {
      error.textContent = err.message;
    }
  });

  $("#google").addEventListener("click", async () => {
    const user = await Api.loginWithGoogle();
    goHome(user);
  });

  $("#forgot").addEventListener("click", (e) => {
    e.preventDefault();
    UI.toast("Password reset will be handled by the backend.");
  });

  function goHome(user) {
    if (user.role === "admin") location.href = "admin.html";
    else location.href = user.diagnostic ? "dashboard.html" : "diagnostic.html";
  }
})();
