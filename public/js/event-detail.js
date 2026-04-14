// ─── event-detail.js — Event detail page interactions ────────────────────────
// Handles RSVP, bookmark, and owner-only actions (edit/delete).

const ev   = window.__EVENT__;       // injected by Handlebars template
const user = getUser();

// ── On load: set up role-gated UI ────────────────────────────────────────────
(function init() {
  if (!ev) return;

  // RSVP section — logged-in users only
  if (user) {
    const rsvpSection = document.getElementById("rsvp-section");
    if (rsvpSection) rsvpSection.style.display = "";
    updateRSVPState();
  }

  // Bookmark button state
  const bookmarks = new Set(JSON.parse(localStorage.getItem("ss_bookmarks") || "[]"));
  const bookmarkBtn = document.getElementById("bookmark-btn");
  if (bookmarkBtn && bookmarks.has(ev.id || ev._id?.toString())) {
    bookmarkBtn.textContent = "🔖 Saved";
    bookmarkBtn.style.background = "var(--ink)";
    bookmarkBtn.style.color = "#fff";
  }

  // Owner / admin: show edit & delete + attendee list
  if (user && (user.role === "admin" || (ev.organizer && (ev.organizer._id || ev.organizer)?.toString() === user.id))) {
    const ownerActions = document.getElementById("owner-actions");
    if (ownerActions) ownerActions.style.display = "flex";
    loadAttendees();
  }
})();

// ── RSVP ─────────────────────────────────────────────────────────────────────
let userHasRSVP = false;

function updateRSVPState() {
  // Fetch current event state to check RSVP
  fetch(`/api/events/${ev.id || ev._id}`)
    .then((r) => r.json())
    .then((data) => {
      const rsvps = data.rsvps || [];
      userHasRSVP = rsvps.some((r) => r.user === user.id);
      const btn    = document.getElementById("rsvp-btn");
      const count  = document.getElementById("rsvp-count");
      if (btn)   btn.textContent   = userHasRSVP ? "✓ Going — Cancel RSVP" : "RSVP to this Event";
      if (btn)   btn.style.background = userHasRSVP ? "var(--sage)" : "";
      if (count) count.textContent = rsvps.length + " going";
    });
}

async function toggleRSVP() {
  if (!user) { window.location.href = "/login"; return; }
  const btn = document.getElementById("rsvp-btn");
  btn.disabled = true;
  try {
    const method = userHasRSVP ? "DELETE" : "POST";
    const res    = await authFetch(`/api/events/${ev.id || ev._id}/rsvp`, { method });
    const data   = await res.json();
    if (!res.ok) throw new Error(data.error);
    userHasRSVP = !userHasRSVP;
    btn.textContent   = userHasRSVP ? "✓ Going — Cancel RSVP" : "RSVP to this Event";
    btn.style.background = userHasRSVP ? "var(--sage)" : "";
    const countEl = document.getElementById("rsvp-count");
    if (countEl) countEl.textContent = data.rsvpCount + " going";
    showToast(userHasRSVP ? "You''re going! 🎉" : "RSVP cancelled");
  } catch (e) {
    showToast(e.message || "Something went wrong");
  } finally {
    btn.disabled = false;
  }
}

// ── Bookmark ──────────────────────────────────────────────────────────────────
async function toggleBookmarkDetail() {
  if (!user) { window.location.href = "/login"; return; }
  const eventId = ev.id || ev._id?.toString();
  const bookmarks = new Set(JSON.parse(localStorage.getItem("ss_bookmarks") || "[]"));
  const isBookmarked = bookmarks.has(eventId);
  const btn = document.getElementById("bookmark-btn");

  if (isBookmarked) bookmarks.delete(eventId); else bookmarks.add(eventId);
  localStorage.setItem("ss_bookmarks", JSON.stringify([...bookmarks]));

  btn.textContent    = isBookmarked ? "📌 Save Event" : "🔖 Saved";
  btn.style.background = isBookmarked ? "var(--cream)" : "var(--ink)";
  btn.style.color      = isBookmarked ? "var(--ink)"   : "#fff";

  try {
    await authFetch(`/api/events/${eventId}/bookmark`, { method: "PUT" });
    showToast(isBookmarked ? "Bookmark removed" : "Event saved! 🔖");
  } catch { showToast("Could not update bookmark"); }
}

// ── Attendee list (organizer / admin) ────────────────────────────────────────
function loadAttendees() {
  authFetch(`/api/events/${ev.id || ev._id}`)
    .then((r) => r.json())
    .then((data) => {
      const section = document.getElementById("attendees-section");
      const list    = document.getElementById("attendees-list");
      if (!section || !list) return;
      const rsvps = data.rsvps || [];
      if (!rsvps.length) return;
      section.style.display = "";
      list.innerHTML = rsvps.map((r) =>
        `<li style="display:flex; align-items:center; gap:10px; padding:8px 12px; background:var(--cream); border-radius:8px; font-size:.88rem">
          <span>👤</span><strong>${r.name || "Anonymous"}</strong>
        </li>`
      ).join("");
    });
}

// ── Delete event ──────────────────────────────────────────────────────────────
async function deleteEvent(id) {
  if (!confirm("Delete this event permanently?")) return;
  try {
    const res = await authFetch(`/api/events/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); throw new Error(d.error); }
    showToast("Event deleted");
    setTimeout(() => { window.location.href = "/"; }, 1000);
  } catch (e) { showToast(e.message || "Could not delete event"); }
}
