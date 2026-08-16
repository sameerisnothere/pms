import rateLimit from "express-rate-limit";

// General throttle for the whole API — guards against runaway clients.
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300, // max requests per IP per window
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});

// Stricter throttle for login to slow brute-force attempts. Only failed logins
// count toward the limit, so a legitimate user is never locked out by success.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "Too many login attempts, please try again in 15 minutes." },
});
