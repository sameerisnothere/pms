import jwt from "jsonwebtoken";
import { query } from "../db.js";

// Loads the user (with their role and permission codes) for a given id.
// Permissions come from the role_permissions join, so changing a role's
// access instantly changes every user who holds that role.
async function loadUser(userId) {
  const { rows } = await query(
    `SELECT u.id, u.full_name, u.email, u.is_active, r.name AS role,
            COALESCE(array_agg(p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS permissions
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       LEFT JOIN permissions p ON p.id = rp.permission_id
      WHERE u.id = $1
      GROUP BY u.id, r.name`,
    [userId]
  );
  return rows[0] || null;
}

// Verifies the Bearer token and attaches req.user. Rejects if missing,
// invalid, or the account has been deactivated.
export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Authentication required" });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await loadUser(payload.sub);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: "Account not found or inactive" });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

// RBAC guard: allow the request only if the user holds the given permission.
// Use after authenticate, e.g. router.post("/", requirePermission("patients.create"), ...)
export function requirePermission(code) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: "Authentication required" });
    if (!req.user.permissions.includes(code)) {
      return res.status(403).json({ error: "You do not have permission to do this" });
    }
    next();
  };
}
