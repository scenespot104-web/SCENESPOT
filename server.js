// ─── SceneSpot Server ─────────────────────────────────────────────────────────
require("dotenv").config();

const express    = require("express");
const { engine } = require("express-handlebars");
const mongoose   = require("mongoose");
const cors       = require("cors");
const path       = require("path");

const app = express();

// ── Handlebars setup ──────────────────────────────────────────────────────────
app.engine(
  "hbs",
  engine({
    extname: ".hbs",
    defaultLayout: "main",
    layoutsDir: path.join(__dirname, "views/layouts"),
    helpers: {
      eq: (a, b) => a === b,
      ucfirst: (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : "",
      json: (obj) => JSON.stringify(obj),
    },
  })
);
app.set("view engine", "hbs");
app.set("views", path.join(__dirname, "views"));

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/api/auth",   require("./routes/auth"));
app.use("/api/events", require("./routes/events"));
app.use("/api/users",  require("./routes/users"));
app.use("/",           require("./routes/pages"));

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).render("404", { message: "Page not found" });
});

// ── Seed Admin & Start ────────────────────────────────────────────────────────
async function seedAdmin() {
  const User = require("./models/User");

  // Remove any old admin accounts first
  await User.deleteMany({ role: "admin" });

  // Create the real admin account
  await User.create({
    name: "Ericfx",
    email: "ericfx@scenespot.com",
    passwordHash: "5qejifyd",
    role: "admin",
  });

  console.log("  ✓ Admin account ready — username: Ericfx");
}

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log("✓ MongoDB connected");
    await seedAdmin();
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
      console.log(`✓ SceneSpot running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("✗ MongoDB connection failed:", err.message);
    process.exit(1);
  });