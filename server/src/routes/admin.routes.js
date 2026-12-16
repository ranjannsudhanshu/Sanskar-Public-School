
import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import pool from "../config/db.js";
import {
  requireAuth,
  requireRole,
  requirePasswordChanged,
} from "../middleware/auth.middleware.js";

const router = Router();

const PERMISSIONS = [
  "students.view",
  "students.manage",
  "teachers.view",
  "teachers.manage",
  "admissions.manage",
  "fees.view",
  "fees.manage",
  "attendance.view",
  "attendance.manage",
  "exams.manage",
  "results.manage",
  "timetable.manage",
  "notices.manage",
  "gallery.manage",
  "website.manage",
  "reports.view",
];

router.use(requireAuth);
router.use(requireRole("super_admin"));
router.use(requirePasswordChanged);

// GET ALL ADMINS
router.get("/", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id,
         u.user_id,
         u.full_name,
         u.email,
         u.phone,
         u.status,
         u.must_change_password,
         u.created_at,
         COALESCE(
           jsonb_object_agg(ap.permission_key, ap.granted)
             FILTER (WHERE ap.permission_key IS NOT NULL),
           '{}'::jsonb
         ) AS permissions
       FROM users u
       LEFT JOIN admin_permissions ap ON ap.user_id = u.id
       WHERE u.role = 'admin'
       GROUP BY u.id
       ORDER BY u.created_at DESC`
    );

    res.json({
      success: true,
      admins: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// CREATE ADMIN WITH TEMPORARY CREDENTIALS
router.post("/", async (req, res, next) => {
  const parsed = z.object({
    full_name: z.string().trim().min(2).max(150),
    email: z.string().trim().email().max(255),
    phone: z.string().trim().max(25).optional(),
    permissions: z.array(z.string()).max(PERMISSIONS.length).default([]),
  }).safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid admin details or permissions",
    });
  }

  const { full_name, phone, permissions } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  if (
    new Set(permissions).size !== permissions.length ||
    permissions.some((permission) => !PERMISSIONS.includes(permission))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid or duplicate permission",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      `SELECT id FROM users
       WHERE LOWER(email) = $1
       FOR UPDATE`,
      [email]
    );

    if (existing.rows.length) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    // Generate unique Admin User ID.
    const userId = `ADM${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

    // Generate a cryptographically random temporary password.
    const temporaryPassword = crypto.randomBytes(18).toString("base64url");

    // Store only the bcrypt hash.
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const created = await client.query(
      `INSERT INTO users
        (
          user_id,
          full_name,
          email,
          phone,
          role,
          status,
          password_hash,
          must_change_password,
          created_by
        )
       VALUES ($1, $2, $3, $4, 'admin', 'active', $5, TRUE, $6)
       RETURNING
         id, user_id, full_name, email, phone,
         role, status, must_change_password, created_at`,
      [
        userId,
        full_name,
        email,
        phone || null,
        passwordHash,
        req.user.id,
      ]
    );

    const admin = created.rows[0];

    for (const permission of permissions) {
      await client.query(
        `INSERT INTO admin_permissions
          (user_id, permission_key, granted)
         VALUES ($1, $2, TRUE)`,
        [admin.id, permission]
      );
    }

    await client.query(
      `INSERT INTO audit_logs
        (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'admin.created', 'user', $2, $3::jsonb)`,
      [
        req.user.id,
        admin.id,
        JSON.stringify({
          email,
          user_id: userId,
          permissions,
        }),
      ]
    );

    await client.query("COMMIT");

    // Show temporary password only in this creation response.
    return res.status(201).json({
      success: true,
      message: "Admin account created successfully. Save the temporary credentials now.",
      admin,
      credentials: {
        user_id: userId,
        temporary_password: temporaryPassword,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Duplicate account or User ID. Please retry.",
      });
    }

    next(error);
  } finally {
    client.release();
  }
});

// AVAILABLE PERMISSIONS
router.get("/permissions", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT
         u.id,
         u.user_id,
         u.full_name,
         u.email,
         COALESCE(
           jsonb_object_agg(ap.permission_key, ap.granted)
             FILTER (WHERE ap.permission_key IS NOT NULL),
           '{}'::jsonb
         ) AS permissions
       FROM users u
       LEFT JOIN admin_permissions ap ON ap.user_id = u.id
       WHERE u.role = 'admin'
       GROUP BY u.id
       ORDER BY u.full_name`
    );

    res.json({
      success: true,
      availablePermissions: PERMISSIONS,
      admins: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// UPDATE ADMIN PERMISSION
router.patch("/:id/permissions", async (req, res, next) => {
  const parsed = z.object({
    permission_key: z.string(),
    granted: z.boolean(),
  }).safeParse(req.body);

  if (
    !parsed.success ||
    !PERMISSIONS.includes(parsed.data.permission_key)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid permission update",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const admin = await client.query(
      `SELECT id FROM users
       WHERE id = $1 AND role = 'admin'
       FOR UPDATE`,
      [req.params.id]
    );

    if (!admin.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    const { permission_key, granted } = parsed.data;

    await client.query(
      `INSERT INTO admin_permissions
        (user_id, permission_key, granted)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, permission_key)
       DO UPDATE SET granted = EXCLUDED.granted`,
      [req.params.id, permission_key, granted]
    );

    await client.query(
      `INSERT INTO audit_logs
        (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'admin.permission.updated', 'user', $2, $3::jsonb)`,
      [
        req.user.id,
        req.params.id,
        JSON.stringify({ permission_key, granted }),
      ]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Admin permission updated successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// ACTIVATE / DEACTIVATE / SUSPEND ADMIN
router.patch("/:id/status", async (req, res, next) => {
  const parsed = z.object({
    status: z.enum(["active", "inactive", "suspended"]),
  }).safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid admin status",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE users
       SET status = $1, updated_at = NOW()
       WHERE id = $2 AND role = 'admin'
       RETURNING id, user_id, full_name, email, status`,
      [parsed.data.status, req.params.id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    if (parsed.data.status !== "active") {
      await client.query(
        `UPDATE user_sessions
         SET revoked_at = NOW()
         WHERE user_id = $1 AND revoked_at IS NULL`,
        [req.params.id]
      );
    }

    await client.query(
      `INSERT INTO audit_logs
        (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'admin.status.updated', 'user', $2, $3::jsonb)`,
      [
        req.user.id,
        req.params.id,
        JSON.stringify({ status: parsed.data.status }),
      ]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Admin status updated successfully",
      admin: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// REMOVE ADMIN ACCESS SAFELY WHILE RETAINING AUDIT AND SCHOOL RECORD HISTORY
router.delete("/:id", async (req, res, next) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const admin = await client.query(
      `SELECT id, user_id, full_name, email
       FROM users
       WHERE id = $1 AND role = 'admin'
       FOR UPDATE`,
      [req.params.id]
    );

    if (!admin.rows.length) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Admin not found",
      });
    }

    await client.query(
      `INSERT INTO audit_logs
        (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'admin.access.removed', 'user', $2, $3::jsonb)`,
      [
        req.user.id,
        req.params.id,
        JSON.stringify({
          user_id: admin.rows[0].user_id,
          email: admin.rows[0].email,
          full_name: admin.rows[0].full_name,
        }),
      ]
    );

    await client.query(
      `UPDATE users SET status = 'inactive', updated_at = NOW()
       WHERE id = $1 AND role = 'admin'`,
      [req.params.id]
    );
    await client.query(
      `UPDATE user_sessions SET revoked_at = NOW()
       WHERE user_id = $1 AND revoked_at IS NULL`,
      [req.params.id]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Admin access removed. Account history and records have been retained.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

export default router;
