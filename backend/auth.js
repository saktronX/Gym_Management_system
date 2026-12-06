const { createHash, randomBytes } = require("node:crypto");
const { hashPattern, verifyPassword } = require("./password");

const sessionLifetime = 8 * 60 * 60 * 1000;
const attemptWindow = 60 * 1000;
const maxFailures = 5;
const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const digest = token => createHash("sha256").update(token).digest("hex");

function createAuth({ username, passwordHash, secure, allowedOrigins }) {
  if (!username || !hashPattern.test(passwordHash || "")) {
    throw new Error("Set GYMOS_ADMIN_USERNAME and GYMOS_ADMIN_PASSWORD_HASH before starting GymOS.");
  }

  const sessions = new Map();
  const cookieName = secure ? "__Host-gymos_session" : "gymos_session";
  const cookieOptions = { httpOnly: true, sameSite: "strict", secure, path: "/" };
  let failures = 0;
  let windowEnds = 0;
  let loginInProgress = false;

  function sessionKey(req) {
    const cookies = (req.get("Cookie") || "").split(";");
    const token = cookies.find(cookie => cookie.trim().startsWith(cookieName + "="))
      ?.trim().slice(cookieName.length + 1);
    return token && /^[a-f0-9]{64}$/.test(token) ? digest(token) : null;
  }

  function rejectForeignOrigin(req, res, next) {
    const origin = req.get("Origin");
    const fetchSite = req.get("Sec-Fetch-Site");
    if (!safeMethods.has(req.method) && (origin
      ? !allowedOrigins.has(origin)
      : fetchSite && fetchSite !== "same-origin" && fetchSite !== "none")) {
      return res.status(403).json({ success: false, message: "Origin is not allowed." });
    }
    next();
  }

  function requireSession(req, res, next) {
    res.set("Cache-Control", "no-store");
    const key = sessionKey(req);
    const expires = sessions.get(key);
    if (!expires || expires <= Date.now()) {
      sessions.delete(key);
      return res.status(401).json({ success: false, message: "Sign in to continue." });
    }
    next();
  }

  async function login(req, res, next) {
    res.set("Cache-Control", "no-store");
    if (!req.is("application/json")) {
      return res.status(415).json({ success: false, message: "Expected a JSON request." });
    }
    const { username: suppliedUser, password } = req.body || {};
    if (typeof suppliedUser !== "string" || typeof password !== "string" || Buffer.byteLength(password) > 1024) {
      return res.status(400).json({ success: false, message: "Enter a username and password." });
    }
    const now = Date.now();
    if (now >= windowEnds) {
      failures = 0;
      windowEnds = now + attemptWindow;
    }
    if (loginInProgress || failures >= maxFailures) {
      res.set("Retry-After", String(loginInProgress ? 1 : Math.ceil((windowEnds - now) / 1000)));
      return res.status(429).json({ success: false, message: "Too many sign-in attempts. Try again shortly." });
    }
    loginInProgress = true;
    try {
      const validPassword = await verifyPassword(password, passwordHash);
      if (!validPassword || suppliedUser !== username) {
        failures++;
        return res.status(401).json({ success: false, message: "Invalid username or password." });
      }
      failures = 0;
      sessions.delete(sessionKey(req));
      for (const [key, expires] of sessions) {
        if (expires <= Date.now()) sessions.delete(key);
      }
      if (sessions.size >= 64) sessions.delete(sessions.keys().next().value);
      const token = randomBytes(32).toString("hex");
      sessions.set(digest(token), Date.now() + sessionLifetime);
      res.cookie(cookieName, token, { ...cookieOptions, maxAge: sessionLifetime });
      res.json({ success: true });
    } catch (error) {
      next(error);
    } finally {
      loginInProgress = false;
    }
  }

  function logout(req, res) {
    sessions.delete(sessionKey(req));
    res.set("Cache-Control", "no-store");
    res.clearCookie(cookieName, cookieOptions);
    res.json({ success: true });
  }

  return { login, logout, rejectForeignOrigin, requireSession };
}

module.exports = { createAuth };
