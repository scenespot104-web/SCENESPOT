// ─── Events Routes ────────────────────────────────────────────────────────────
const express = require("express");
const multer  = require("multer");
const path    = require("path");
const { v4: uuidv4 } = require("uuid");
const Event   = require("../models/Event");
const { verifyToken, requireRole, optionalAuth } = require("../middleware/auth");

const router = express.Router();

// ── Multer config — save uploads to /public/uploads with UUID filenames
const storage = multer.diskStorage({
  destination: path.join(__dirname, "../public/uploads"),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, uuidv4() + ext);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      return cb(new Error("Only image files are allowed"));
    }
    cb(null, true);
  },
});

// ── Helpers ──────────────────────────────────────────────────────────────────
function isOwnerOrAdmin(event, user) {
  return user.role === "admin" || event.organizer?.toString() === user.id;
}

// ── GET /api/events — public, returns approved events with optional filters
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

    // Date filters
    const today = new Date().toISOString().split("T")[0];
    if (date === "today") {
      events = events.filter((e) => e.date === today);
    } else if (date === "this weekend") {
      const now = new Date();
      const day = now.getDay();
      const sat = new Date(now); sat.setDate(now.getDate() + ((6 - day + 7) % 7));
      const sun = new Date(sat); sun.setDate(sat.getDate() + 1);
      const satStr = sat.toISOString().split("T")[0];
      const sunStr = sun.toISOString().split("T")[0];
      events = events.filter((e) => e.date === satStr || e.date === sunStr);
    } else if (date === "upcoming") {
      events = events.filter((e) => e.date >= today);
    }

    res.json(events);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/events/:id — public
router.get("/:id", async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate("organizer", "name email")
      .lean();
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/events — organizer or admin only; event starts as "pending"
router.post("/", verifyToken, requireRole("organizer", "admin"), async (req, res) => {
  try {
    const { title, description, date, time, location, category, emoji } = req.body;
    const emojiMap = { music: "🎵", sports: "🏅", food: "🍽️", family: "👨👩👧", community: "🏘️" };
    const event = await Event.create({
      title, description, date, time, location, category,
      organizer: req.user.id,
      organizerName: req.user.name,
      status: req.user.role === "admin" ? "approved" : "pending",
      emoji: emoji || emojiMap[category] || "📅",
    });
    res.status(201).json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/events/:id — organizer (own) or admin
router.put("/:id", verifyToken, requireRole("organizer", "admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    if (!isOwnerOrAdmin(event, req.user))
      return res.status(403).json({ error: "Not your event" });

    const fields = ["title", "description", "date", "time", "location", "category", "emoji"];
    fields.forEach((f) => { if (req.body[f] !== undefined) event[f] = req.body[f]; });

    // Re-submit for approval if organizer edits
    if (req.user.role === "organizer") event.status = "pending";
    await event.save();
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/events/:id — organizer (own) or admin
router.delete("/:id", verifyToken, requireRole("organizer", "admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    if (!isOwnerOrAdmin(event, req.user))
      return res.status(403).json({ error: "Not your event" });
    await event.deleteOne();
    res.json({ message: "Event deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/events/:id/approve — admin only
router.put("/:id/approve", verifyToken, requireRole("admin"), async (req, res) => {
  try {
    const { featured } = req.body;
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status: "approved", featured: !!featured },
      { new: true }
    );
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/events/:id/reject — admin only
router.put("/:id/reject", verifyToken, requireRole("admin"), async (req, res) => {
  try {
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { status: "rejected", featured: false },
      { new: true }
    );
    if (!event) return res.status(404).json({ error: "Event not found" });
    res.json(event);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/events/:id/feature — admin only (toggle featured)
router.put("/:id/feature", verifyToken, requireRole("admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    event.featured = !event.featured;
    await event.save();
    res.json({ featured: event.featured });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/events/:id/rsvp — user, organizer, admin
router.post("/:id/rsvp", verifyToken, requireRole("user", "organizer", "admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    const already = event.rsvps.find((r) => r.user?.toString() === req.user.id);
    if (already) return res.status(409).json({ error: "Already RSVPed" });
    event.rsvps.push({ user: req.user.id, name: req.user.name });
    await event.save();
    res.json({ rsvpCount: event.rsvps.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/events/:id/rsvp — user, organizer, admin
router.delete("/:id/rsvp", verifyToken, requireRole("user", "organizer", "admin"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    event.rsvps = event.rsvps.filter((r) => r.user?.toString() !== req.user.id);
    await event.save();
    res.json({ rsvpCount: event.rsvps.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/events/:id/image — organizer (own) or admin; multipart upload
router.post("/:id/image", verifyToken, requireRole("organizer", "admin"), upload.single("image"), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ error: "Event not found" });
    if (!isOwnerOrAdmin(event, req.user))
      return res.status(403).json({ error: "Not your event" });
    if (!req.file) return res.status(400).json({ error: "No image uploaded" });
    event.image = "/uploads/" + req.file.filename;
    await event.save();
    res.json({ image: event.image });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/events/:id/bookmark — user, organizer, admin (toggle bookmark)
router.put("/:id/bookmark", verifyToken, requireRole("user", "organizer", "admin"), async (req, res) => {
  try {
    const User = require("../models/User");
    const user = await User.findById(req.user.id);
    const eventId = req.params.id;
    const idx = user.bookmarks.indexOf(eventId);
    if (idx === -1) {
      user.bookmarks.push(eventId);
    } else {
      user.bookmarks.splice(idx, 1);
    }
    await user.save();
    res.json({ bookmarked: idx === -1, bookmarks: user.bookmarks });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/events/user/bookmarks — get current user bookmarks
router.get("/user/bookmarks", verifyToken, async (req, res) => {
  try {
    const User = require("../models/User");
    const user = await User.findById(req.user.id).populate("bookmarks");
    res.json(user.bookmarks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
