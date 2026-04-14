// ─── admin.js — Admin dashboard interactions ──────────────────────────────────
// Guards against non-admin access. Handles approve/reject, feature toggle,
// role changes, and deletions.

const user = getUser();

// ── Access guard ──────────────────────────────────────────────────────────────
(function guard() {
  if (!user || user.role !== "admin") {
    showToast("Admin access required");
    setTimeout(() => { window.location.href = "/login"; }, 1200);
  }
})();

// ── Tab switching ─────────────────────────────────────────────────────────────
function switchTab(tabName, btn) {
  document.querySelectorAll(".tab-content").forEach((el) => (el.style.display = "none"));
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
  const tab = document.getElementById("tab-" + tabName);
  if (tab) tab.style.display = "";
  if (btn) btn.classList.add("active");
}

// ── Approve event ─────────────────────────────────────────────────────────────
async function approveEvent(id, featured = false) {
  try {
    const res  = await authFetch(`/api/events/${id}/approve`, {
      method: "PUT",
      body: JSON.stringify({ featured }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    showToast(featured ? "Event approved and featured! ⭐" : "Event approved ✓");
    removeRow("pending-row-" + id);
    decrementBadge("pending");
  } catch (e) { showToast(e.message || "Failed to approve"); }
}

// ── Reject event ──────────────────────────────────────────────────────────────
async function rejectEvent(id) {
  if (!confirm("Reject this event?")) return;
  try {
    const res  = await authFetch(`/api/events/${id}/reject`, { method: "PUT" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    showToast("Event rejected");
    removeRow("pending-row-" + id);
    decrementBadge("pending");
  } catch (e) { showToast(e.message || "Failed to reject"); }
}

// ── Toggle featured ───────────────────────────────────────────────────────────
async function toggleFeature(id, btn) {
  try {
    const res  = await authFetch(`/api/events/${id}/feature`, { method: "PUT" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    btn.textContent = data.featured ? "⭐ Featured" : "☆ Feature";
    showToast(data.featured ? "Event featured ⭐" : "Feature removed");
  } catch (e) { showToast(e.message || "Failed to update"); }
}

// ── Delete event ──────────────────────────────────────────────────────────────
async function deleteEvent(id) {
  if (!confirm("Permanently delete this event?")) return;
  try {
    const res = await authFetch(`/api/events/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showToast("Event deleted");
    removeRow("event-row-" + id);
  } catch (e) { showToast(e.message || "Failed to delete event"); }
}

// ── Change user role ──────────────────────────────────────────────────────────
async function changeRole(id, role) {
  try {
    const res  = await authFetch(`/api/users/${id}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    showToast(`Role updated to ${role}`);
  } catch (e) { showToast(e.message || "Failed to change role"); }
}

// ── Delete user ───────────────────────────────────────────────────────────────
async function deleteUser(id) {
  if (!confirm("Delete this user account?")) return;
  try {
    const res = await authFetch(`/api/users/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showToast("User deleted");
    removeRow("user-row-" + id);
  } catch (e) { showToast(e.message || "Failed to delete user"); }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function removeRow(id) {
  const row = document.getElementById(id);
  if (row) row.style.opacity = "0.4";
  setTimeout(() => { if (row) row.remove(); }, 500);
}

function decrementBadge(section) {
  // Update the tab button text count
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    if (btn.textContent.toLowerCase().includes("pending")) {
      const match = btn.textContent.match(/\((\d+)\)/);
      if (match) {
        const n = Math.max(0, parseInt(match[1]) - 1);
        btn.textContent = btn.textContent.replace(/\(\d+\)/, `(${n})`);
      }
    }
  });
}
