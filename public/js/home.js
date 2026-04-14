// ─── home.js — Home page interactions ────────────────────────────────────────
// Handles bookmark toggle on event cards. Search/filter uses SSR (form submit).

// ── Bookmarks ─────────────────────────────────────────────────────────────────
// Bookmarks are stored in localStorage (array of event IDs) as a client-side cache.
// The server also stores them per user via /api/events/:id/bookmark.

function getBookmarks() {
  return new Set(JSON.parse(localStorage.getItem("ss_bookmarks") || "[]"));
}
function saveBookmarks(set) {
  localStorage.setItem("ss_bookmarks", JSON.stringify([...set]));
}

// Toggle bookmark on click of the 📌 button in a card
async function toggleBookmark(e, id) {
  e.preventDefault();   // stop card <a> navigation
  e.stopPropagation();

  const user = getUser();
  if (!user) {
    showToast("Sign in to save events");
    setTimeout(() => { window.location.href = "/login"; }, 1200);
    return;
  }

  const btn = e.currentTarget;
  const bookmarks = getBookmarks();
  const isBookmarked = bookmarks.has(id);

  // Optimistic UI update
  btn.textContent = isBookmarked ? "📌" : "🔖";
  if (isBookmarked) bookmarks.delete(id); else bookmarks.add(id);
  saveBookmarks(bookmarks);

  // Update saved count in nav
  const countEl = document.getElementById("saved-count");
  if (countEl) countEl.textContent = bookmarks.size > 0 ? "(" + bookmarks.size + ")" : "";

  // Persist to server
  try {
    const res = await authFetch(`/api/events/${id}/bookmark`, { method: "PUT" });
    if (!res.ok) throw new Error();
    showToast(isBookmarked ? "Bookmark removed" : "Event saved! 🔖");
  } catch {
    // Revert on failure
    if (isBookmarked) bookmarks.add(id); else bookmarks.delete(id);
    saveBookmarks(bookmarks);
    btn.textContent = isBookmarked ? "🔖" : "📌";
    showToast("Could not save event. Please try again.");
  }
}

// ── Sync bookmark icons on page load ─────────────────────────────────────────
(function syncBookmarkIcons() {
  const bookmarks = getBookmarks();
  document.querySelectorAll(".bookmark-btn[data-id]").forEach((btn) => {
    if (bookmarks.has(btn.dataset.id)) btn.textContent = "🔖";
  });
})();
