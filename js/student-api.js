window.StudentApi = (() => {
  const profileKey = "oopl.preview.profile";

  async function request(path, data) {
    const options = data === undefined ? {} : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    };
    let response;
    try {
      response = await fetch(`/api${path}`, options);
    } catch {
      throw new Error("Could not reach the learning server. Check your connection and try again.");
    }
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) {
      const error = new Error(result?.error?.message || "The learning server could not complete this request.");
      error.code = result?.error?.code;
      throw error;
    }
    return result;
  }

  function profile() {
    const raw = localStorage.getItem(profileKey);
    let stored;
    try { stored = JSON.parse(raw || "null"); } catch { return null; }
    return Number.isSafeInteger(stored?.student_id) && stored.student_id > 0 &&
      typeof stored.created_at === "string" ? stored : null;
  }

  function forget() {
    localStorage.removeItem(profileKey);
  }

  async function create(name) {
    // Fail before creating a server record if this browser blocks profile storage.
    const storageCheck = profileKey + ".check";
    try {
      localStorage.setItem(storageCheck, "1");
      localStorage.removeItem(storageCheck);
    } catch {
      throw new Error("Enable browser storage to create and resume a preview profile.");
    }
    const { student } = await request("/students", { name });
    const { student_id, created_at } = student;
    localStorage.setItem(profileKey, JSON.stringify({ student_id, created_at }));
    return student;
  }

  async function dashboard() {
    const saved = profile();
    if (!saved) return null;
    try {
      const data = await request(`/students/${saved.student_id}/dashboard`);
      if (data.student.created_at === saved.created_at) return data;
    } catch (error) {
      if (error.code !== "student_not_found") throw error;
    }
    // Memory IDs may be reused after the server restarts.
    const current = profile();
    if (current?.student_id === saved.student_id && current.created_at === saved.created_at) forget();
    return null;
  }

  async function submit(student, assessment, answers) {
    const current = (await dashboard())?.student;
    if (current?.student_id !== student.student_id || current.created_at !== student.created_at) {
      throw new Error("This preview profile changed or expired. Return to the dashboard before submitting.");
    }
    return request(`/students/${student.student_id}/${assessment}`, { answers });
  }

  return { request, profile, forget, create, dashboard, submit };
})();
