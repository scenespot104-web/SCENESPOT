// ─── Event Model ─────────────────────────────────────────────────────────────
// status: pending (awaiting admin approval) | approved | rejected
const mongoose = require("mongoose");

const rsvpSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  name: String,
  date: { type: Date, default: Date.now },
});

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    date: { type: String, required: true },   // "YYYY-MM-DD"
    time: { type: String, required: true },   // "HH:MM"
    location: { type: String, required: true },
    category: {
      type: String,
      enum: ["music", "sports", "food", "family", "community"],
      required: true,
    },
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    organizerName: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    featured: { type: Boolean, default: false },
    image: { type: String, default: null },   // path to uploaded image
    emoji: { type: String, default: "📅" },
    rsvps: [rsvpSchema],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);
