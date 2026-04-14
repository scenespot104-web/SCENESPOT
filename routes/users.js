// ─── Users Routes (Admin only) ───────────────────────────────────────────────
const express = require("express");
const User  = require("../models/User");
const { verifyToken, requireRole } = require("../middleware/auth");

const router = express.Router();

// All routes below require admin role
router.use(verifyToken, requireRole("admin"));

// GET /api/users — list all users
router.get("/", async (req, res) => {
  try {
    const users = await User.find().select("-passwordHash").lean();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/users/:id/role — change a user role
router.put("/:id/role", async (req, res) => {
  try {
    const { role } = req.body;
    const allowed = ["user", "organizer", "admin"];
    if (!allowed.includes(role))
      return res.status(400).json({ error: "Invalid role" });

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select("-passwordHash");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/users/:id — delete a user
router.delete("/:id", async (req, res) => {
  try {
    // Prevent admin from deleting themselves
    if (req.params.id === req.user.id)
      return res.status(400).json({ error: "Cannot delete your own account" });
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ message: "User deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
