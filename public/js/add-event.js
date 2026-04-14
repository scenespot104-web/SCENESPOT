// ─── add-event.js — Create/Edit event form ───────────────────────────────────
// Guards against non-organizer/admin access. Handles form submit + image upload.

const user     = getUser();
const editMode = window.__EDIT_MODE__;
const eventId  = window.__EVENT_ID__;

// ── Access guard ──────────────────────────────────────────────────────────────
(function guard() {
  if (!user) { window.location.href = "/login"; return; }
  if (user.role === "user") {
    showToast("Only organizers and admins can create events.");
    setTimeout(() => { window.location.href = "/"; }, 1500);
  }
  // Pre-fill organizer name if creating new event
  if (!editMode) {
    const orgField = document.getElementById("f-organizer");
    if (orgField && !orgField.value) orgField.value = user.name;
  }
  // Show image upload section in edit mode or after creation (handled server-side)
  if (editMode) {
    const imgSection = document.getElementById("image-section");
    if (imgSection) imgSection.style.display = "";
  }
})();

// ── Image preview ─────────────────────────────────────────────────────────────
function previewImage(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const preview     = document.getElementById("img-preview");
    const placeholder = document.getElementById("img-placeholder");
    if (preview)     { preview.src = e.target.result; preview.style.display = "block"; }
    if (placeholder) placeholder.style.display = "none";
  };
  reader.readAsDataURL(file);
}

// ── Form validation ───────────────────────────────────────────────────────────
function validate() {
  const fields = {
    title:    "f-title",
    date:     "f-date",
    time:     "f-time",
    location: "f-location",
  };
  let valid = true;
  for (const [key, id] of Object.entries(fields)) {
    const el  = document.getElementById(id);
    const err = document.getElementById("err-" + key);
    if (!el?.value?.trim()) {
      if (err) err.textContent = "This field is required";
      if (el) el.style.borderColor = "var(--rust)";
      valid = false;
    } else {
      if (err) err.textContent = "";
      if (el) el.style.borderColor = "";
    }
  }
  return valid;
}

// ── Submit event ──────────────────────────────────────────────────────────────
async function submitEvent() {
  if (!validate()) return;

  const btn = document.getElementById("submit-btn");
  const successBanner = document.getElementById("success-banner");
  const errorBanner   = document.getElementById("error-banner");
  errorBanner.style.display = "none";
  btn.disabled = true;
  btn.textContent = editMode ? "Saving…" : "Submitting…";

  const payload = {
    title:         document.getElementById("f-title").value.trim(),
    description:   document.getElementById("f-desc").value.trim(),
    date:          document.getElementById("f-date").value,
    time:          document.getElementById("f-time").value,
    location:      document.getElementById("f-location").value.trim(),
    category:      document.getElementById("f-category").value,
    organizerName: document.getElementById("f-organizer").value.trim(),
  };

  try {
    // Create or update the event
    const url    = editMode ? `/api/events/${eventId}` : "/api/events";
    const method = editMode ? "PUT" : "POST";
    const res    = await authFetch(url, { method, body: JSON.stringify(payload) });
    const data   = await res.json();
    if (!res.ok) throw new Error(data.error || "Request failed");

    const newId = data._id || eventId;

    // Upload image if one was selected
    const fileInput = document.getElementById("f-image");
    if (fileInput?.files?.length) {
      const form = new FormData();
      form.append("image", fileInput.files[0]);
      await fetch(`/api/events/${newId}/image`, {
        method: "POST",
        headers: { Authorization: "Bearer " + getToken() },
        body: form,
      });
    }

    // Show success, redirect
    if (successBanner) successBanner.style.display = "";
    setTimeout(() => { window.location.href = "/"; }, 1400);
  } catch (e) {
    errorBanner.textContent = e.message;
    errorBanner.style.display = "";
    btn.disabled = false;
    btn.textContent = editMode ? "Save Changes →" : "Submit Event →";
  }
}
