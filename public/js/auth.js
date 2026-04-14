// ─── auth.js — loaded on every page ──────────────────────────────────────────
// Manages JWT in localStorage, nav state, and toast notifications.

// ── Token helpers ─────────────────────────────────────────────────────────────
function saveToken(token) {
  localStorage.setItem("ss_token", token);
}
function getToken() {
  return localStorage.getItem("ss_token");
}
function getUser() {
  const token = getToken();
  if (!token) return null;
  try {
    // Decode JWT payload (base64url → JSON) — no signature verification needed client-side
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    // Check expiry
    if (payload.exp && Date.now() / 1000 > payload.exp) {
      logout(); return null;
    }
    return payload; // { id, name, email, role }
  } catch { return null; }
}
function logout() {
  localStorage.removeItem("ss_token");
  localStorage.removeItem("ss_bookmarks");
  window.location.href = "/";
}

// ── Fetch with auth header ────────────────────────────────────────────────────
function authFetch(url, options = {}) {
  const token = getToken();
  return fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(options.headers || {}),
    },
  });
}

// ── Toast notifications ───────────────────────────────────────────────────────
function showToast(msg, duration = 2800) {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), duration);
}

// ── Mobile menu toggle ────────────────────────────────────────────────────────
function toggleMobileMenu() {
  const menu = document.getElementById("mobile-menu");
  if (menu) menu.style.display = menu.style.display === "none" ? "flex" : "none";
}

// ── Update nav based on auth state ───────────────────────────────────────────
(function updateNav() {
  const user = getUser();
  const show = (id) => { const el = document.getElementById(id); if (el) el.style.display = ""; };
  const hide = (id) => { const el = document.getElementById(id); if (el) el.style.display = "none"; };

  if (!user) {
    // Guest: show Login / Register, hide everything else
    return;
  }

  // Logged in — hide guest links
  hide("nav-login"); hide("nav-register");
  hide("m-login");   hide("m-register");

  // Show common logged-in links
  show("nav-saved"); show("nav-logout");
  show("m-saved");   show("m-logout");

  // Name + role badge
  const nameEl = document.getElementById("nav-name");
  if (nameEl) nameEl.textContent = user.name;
  const badgeEl = document.getElementById("nav-role-badge");
  if (badgeEl) {
    badgeEl.textContent = user.role;
    badgeEl.className = "role-badge role-" + user.role;
  }
  show("nav-user");

  // Saved count from localStorage
  const bookmarks = JSON.parse(localStorage.getItem("ss_bookmarks") || "[]");
  const countEl = document.getElementById("saved-count");
  if (countEl && bookmarks.length > 0) countEl.textContent = "(" + bookmarks.length + ")";

  // Organizer / Admin — show Add Event
  if (user.role === "organizer" || user.role === "admin") {
    show("nav-add"); show("m-add");
  }

  // Admin — show Admin link
  if (user.role === "admin") {
    show("nav-admin"); show("m-admin");
  }
})();
