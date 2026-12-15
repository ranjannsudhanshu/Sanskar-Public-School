
import crypto from "node:crypto";
import pool from "../config/db.js";

export async function requireAuth(req, res, next) {
  try {
    const authorization = req.headers.authorization || "";
    const token = authorization.startsWith("Bearer ")
      ? authorization.slice(7)
      : "";

    if (!token || token.length > 200) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const result = await pool.query(
      `SELECT
        u.id,
        u.user_id,
        u.full_name,
        u.email,
        u.role,
        u.status,
        u.must_change_password,
        s.id AS session_id
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1
         AND s.revoked_at IS NULL
         AND s.expires_at > NOW()
         AND u.status = 'active'
       LIMIT 1`,
      [tokenHash]
    );

    if (!result.rows.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired session",
      });
    }

    req.user = result.rows[0];
    next();
  } catch (error) {
    next(error);
  }
}

export function requirePasswordChanged(req, res, next) {
  if (req.user?.must_change_password) {
    return res.status(403).json({
      success: false,
      code: "PASSWORD_CHANGE_REQUIRED",
      message: "Please change your temporary password.",
    });
  }

  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission",
      });
    }

    next();
  };
}

export function requirePermission(permissionKey) {
  return async (req, res, next) => {
    try {
      if (req.user?.role === "super_admin") {
        return next();
      }

      if (req.user?.role !== "admin") {
        return res.status(403).json({
          success: false,
          message: "Admin access required",
        });
      }

      const result = await pool.query(
        `SELECT granted
         FROM admin_permissions
         WHERE user_id = $1 AND permission_key = $2`,
        [req.user.id, permissionKey]
      );

      if (!result.rows[0]?.granted) {
        return res.status(403).json({
          success: false,
          message: "Permission not granted",
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
