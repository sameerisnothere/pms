import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();

// POST /api/auth/login  { email, password } -> { token, user }
router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const { rows } = await query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.is_active, r.name AS role,
              COALESCE(array_agg(p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
         FROM users u
         JOIN roles r ON r.id = u.role_id
         LEFT JOIN role_permissions rp ON rp.role_id = r.id
         LEFT JOIN permissions p ON p.id = rp.permission_id
        WHERE lower(u.email) = lower($1)
        GROUP BY u.id, r.name`,
      [email]
    );
    const user = rows[0];

    // Same response whether the email is unknown or the password is wrong,
    // so we don't reveal which accounts exist.
    if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    await query("UPDATE users SET last_login = now() WHERE id = $1", [user.id]);

    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    });

    // Never send the password hash back to the client.
    delete user.password_hash;
    res.json({ token, user });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me -> the current user (from a valid token)
router.get("/me", authenticate, (req, res) => {
  res.json({ user: req.user });
});

export default router;
