// ─── SSR Page Routes ──────────────────────────────────────────────────────────
// These routes render Handlebars templates server-side.
// currentUser is always null here (client JS handles auth state from localStorage).
// Data is fetched from MongoDB and injected into templates.
const express = require("express");
const Event   = require("../models/Event");
const User    = require("../models/User");

const router = express.Router();

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmtDate(d) {
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
function fmtTime(t) {
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${ampm}`;
}
const today = () => new Date().toISOString().split("T")[0];

// ── GET / — Home page ─────────────────────────────────────────────────────────
router.get("/", async (req, res) => {
  try {
    const { search, category, date } = req.query;
    const query = { status: "approved" };

    if (category && category !== "all") query.category = category;
    if (search) {
      const re = new RegExp(search, "i");
      query.$or = [{ title: re }, { description: re }, { location: re }];
    }

    let events = await Event.find(query).sort({ date: 1 }).lean();

    // Date filter
    const td = today();
    if (date === "today") {
      events = events.filter((e) => e.date === td);
    } else if (date === "this weekend") {
      const now = new Date();
      const day = now.getDay();
      const sat = new Date(now); sat.setDate(now.getDate() + ((6 - day + 7) % 7));
      const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
      const satStr = sat.toISOString().split("T")[0];
      const sunStr = sun.toISOString().split("T")[0];
      events = events.filter((e) => e.date === satStr || e.date === sunStr);
    }

    // Only show upcoming events by default
    events = events.filter((e) => e.date >= td);

    // Attach formatted dates
    events = events.map((e) => ({
      ...e,
      id: e._id.toString(),
      fmtDate: fmtDate(e.date),
      fmtTime: fmtTime(e.time),
      locationShort: e.location.split(",")[0],
    }));

    const featuredEvents = events.filter((e) => e.featured);
    const otherEvents    = events.filter((e) => !e.featured);

    res.render("home", {
      events,
      featuredEvents,
      otherEvents,
      totalCount: events.length,
      featuredCount: featuredEvents.length,
      search: search || "",
      category: category || "all",
      date: date || "all",
      // Active filter helpers
      dateAll:     !date || date === "all",
      dateToday:   date === "today",
      dateWeekend: date === "this weekend",
      dateUpcoming: date === "upcoming",
      catAll:       !category || category === "all",
      catMusic:     category === "music",
      catSports:    category === "sports",
      catFood:      category === "food",
      catFamily:    category === "family",
      catCommunity: category === "community",
    });
  } catch (err) {
    res.status(500).send("Server error: " + err.message);
  }
});

// ── GET /events/:id — Event detail page ──────────────────────────────────────
router.get("/events/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("organizer", "name email")
      .lean();
    if (!event || event.status !== "approved")
      return res.status(404).render("404", { message: "Event not found" });

    const mapQuery = encodeURIComponent(event.location);
    res.render("event-detail", {
      event: {
        ...event,
        id: event._id.toString(),
        fmtDate: fmtDate(event.date),
        fmtTime: fmtTime(event.time),
        rsvpCount: event.rsvps?.length || 0,
        mapQuery,
      },
    });
  } catch (err) {
    res.status(500).send("Server error: " + err.message);
  }
});

// ── GET /login ────────────────────────────────────────────────────────────────
router.get("/login", (req, res) => res.render("login"));

// ── GET /register ─────────────────────────────────────────────────────────────
router.get("/register", (req, res) => res.render("register"));

// ── GET /add-event ────────────────────────────────────────────────────────────
// Guard is client-side; server also guards via JS auth check on template load
router.get("/add-event", (req, res) => res.render("add-event", { editMode: false }));

// ── GET /edit-event/:id ───────────────────────────────────────────────────────
router.get("/edit-event/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).lean();
    if (!event) return res.status(404).send("Event not found");
    res.render("add-event", {
      editMode: true,
      event: { ...event, id: event._id.toString() },
    });
  } catch (err) {
    res.status(500).send("Server error: " + err.message);
  }
});

// ── GET /admin ────────────────────────────────────────────────────────────────
router.get("/admin", async (req, res) => {
  try {
    const [pendingEvents, allEvents, allUsers] = await Promise.all([
      Event.find({ status: "pending" }).lean(),
      Event.find().sort({ createdAt: -1 }).lean(),
      User.find().select("-passwordHash").lean(),
    ]);

    res.render("admin", {
      pendingEvents: pendingEvents.map((e) => ({
        ...e,
        id: e._id.toString(),
        fmtDate: fmtDate(e.date),
      })),
      allEvents: allEvents.map((e) => ({
        ...e,
        id: e._id.toString(),
        fmtDate: fmtDate(e.date),
        isPending:  e.status === "pending",
        isApproved: e.status === "approved",
        isRejected: e.status === "rejected",
      })),
      allUsers: allUsers.map((u) => ({
        ...u,
        id: u._id.toString(),
        isUser:      u.role === "user",
        isOrganizer: u.role === "organizer",
        isAdmin:     u.role === "admin",
      })),
      pendingCount: pendingEvents.length,
      userCount:    allUsers.length,
    });
  } catch (err) {
    res.status(500).send("Server error: " + err.message);
  }
});

// ── GET /saved ────────────────────────────────────────────────────────────────
router.get("/saved", (req, res) => res.render("saved"));

module.exports = router;
