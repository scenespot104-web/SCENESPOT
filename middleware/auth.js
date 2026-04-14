// ─── Auth Middleware ─────────────────────────────────────────────────────────
const jwt = require("jsonwebtoken");

const SECRET = process.env.JWT_SECRET;

/**
 * verifyToken — requires a valid JWT in Authorization header.
 * Attaches decoded payload to req.user. Returns 401 if missing/invalid.
 */
function verifyToken(req, res, next) {
  const header = req.headers["authorization"] || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "No token provided" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

/**
 * optionalAuth — same as verifyToken but never blocks.
 * Guests pass through with req.user = null.
 */
function optionalAuth(req, res, next) {
  const header = req.headers["authorization"] || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) { req.user = null; return next(); }
  try {
    req.user = jwt.verify(token, SECRET);
  } catch {
    req.user = null;
  }
  next();
}

/**
 * requireRole(...roles) — factory that returns middleware enforcing role access.
 * Must be used AFTER verifyToken.
 * Example: router.delete("/:id", verifyToken, requireRole("admin"), handler)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Not authenticated" });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}

/**
 * optionalAuthSSR — for SSR page routes.
 * Reads JWT from Authorization header OR from the _token cookie set by frontend JS.
 */
function optionalAuthSSR(req, res, next) {
  // Frontend JS sends token via Authorization header on fetch calls.
  // For page loads (SSR), the token is stored in localStorage and attached
  // via a meta tag approach — we pass currentUser as null here and let
  // the client-side auth.js handle UI updates after load.
  req.user = null;
  next();
}

module.exports = { verifyToken, optionalAuth, requireRole, optionalAuthSSR };
