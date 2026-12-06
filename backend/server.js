const express = require("express");
const cors    = require("cors");
const path    = require("node:path");
const { createAuth } = require("./auth");

const PORT = process.env.PORT || 5001;
const HOST = process.env.HOST || "127.0.0.1";
const secure = process.env.NODE_ENV === "production";
const allowedOrigins = new Set();
if (!secure) {
  for (const host of ["localhost", "127.0.0.1"]) {
    allowedOrigins.add(`http://${host}:${PORT}`);
    allowedOrigins.add(`http://${host}:8080`);
  }
}
if (process.env.GYMOS_APP_ORIGIN) {
  const origin = new URL(process.env.GYMOS_APP_ORIGIN);
  if (secure && origin.protocol !== "https:") throw new Error("GymOS requires an HTTPS origin in production.");
  allowedOrigins.add(origin.origin);
} else if (secure) {
  throw new Error("Set GYMOS_APP_ORIGIN to your HTTPS origin in production.");
}
const auth = createAuth({
  username: process.env.GYMOS_ADMIN_USERNAME,
  passwordHash: process.env.GYMOS_ADMIN_PASSWORD_HASH,
  secure,
  allowedOrigins,
});

// Route modules
const membersRouter  = require("./routes/members");
const trainersRouter = require("./routes/trainers");
const paymentsRouter = require("./routes/payments");
const plansRouter    = require("./routes/plans");

// Startup DB connection check (exits if MySQL unreachable)
require("./db");

const app  = express();

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({
  origin: (origin, callback) => callback(null, allowedOrigins.has(origin)),
  credentials: true,
}));
app.use(auth.rejectForeignOrigin);
app.use(express.json());

app.post("/auth/login", auth.login);
app.get("/auth/session", auth.requireSession, (_req, res) => res.json({ success: true }));
app.post("/auth/logout", auth.logout);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use("/members",  auth.requireSession, membersRouter);
app.use("/trainers", auth.requireSession, trainersRouter);
app.use("/payments", auth.requireSession, paymentsRouter);
app.use("/plans",    auth.requireSession, plansRouter);

const frontendRoot = path.resolve(__dirname, "..");
for (const file of ["gym.html", "gym.css", "gym.js", "members.html", "members.css", "members.js"]) {
  app.get("/" + file, (_req, res) => res.sendFile(file, { root: frontendRoot }));
}

// ── Health check ──────────────────────────────────────────────────────────────
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Gym Management System API is running 🏋️",
    version: "2.0.0",
    endpoints: ["/members", "/trainers", "/payments", "/plans"],
  });
});

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: err.message || "Internal server error." });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, HOST, () => {
  console.log(`🚀  GymOS is running on ${HOST}:${PORT}`);
});
