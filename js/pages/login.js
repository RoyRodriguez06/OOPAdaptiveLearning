(async () => {
  const { $ } = StudentUI;
  const form = $("#login-form");
  const submit = form.querySelector("button");
  const status = $("#profile-status");
  const error = $("#error");
  const resume = $("#resume");
  let busy = false;
  submit.disabled = true;
  status.textContent = "Checking preview profile…";
  try {
    const saved = await StudentApi.dashboard();
    status.textContent = "";
    if (saved) {
      resume.hidden = false;
      resume.textContent = `Resume as ${saved.student.name}`;
      resume.href = saved.student.diagnostic_completed ? "dashboard.html" : "diagnostic.html";
    } else if (StudentUI.param("profile") === "expired") {
      status.textContent = "No active preview profile. Create one to continue.";
    }
  } catch (failure) {
    error.textContent = failure.message;
  } finally {
    submit.disabled = false;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const name = $("#name").value.trim();
    if (!name) { error.textContent = "Enter a display name."; return; }
    busy = true;
    submit.disabled = true;
    submit.textContent = "Creating…";
    error.textContent = "";
    try {
      await StudentApi.create(name);
      location.href = "diagnostic.html";
    } catch (failure) {
      error.textContent = failure.message;
      busy = false;
      submit.disabled = false;
      submit.textContent = "Create preview profile";
    }
  });
})();
