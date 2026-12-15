
import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import pool from "../config/db.js";
import { sendOtpEmail } from "../services/email.service.js";
import { requireAuth } from "../middleware/auth.middleware.js";

const router = Router();

const emailSchema = z.string().trim().email().max(255);
const roleSchema = z.enum(["super_admin", "admin", "student"]);

const loginSchema = z.object({
  user_id: z.string().trim().min(3).max(60),
  password: z.string().min(1).max(128),
  selected_role: roleSchema,
});

const otpRequestSchema = z.object({
  email: emailSchema,
});

const otpSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/),
  selected_role: roleSchema,
});

const passwordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: z.string().min(12).max(128),
});

const otpMinutes = Math.min(
  5,
  Math.max(1, Number(process.env.OTP_EXPIRES_MINUTES) || 5)
);

const maxAttempts = Math.min(
  5,
  Math.max(1, Number(process.env.OTP_MAX_ATTEMPTS) || 5)
);

const sessionHours = Math.min(
  24,
  Math.max(1, Number(process.env.SESSION_EXPIRES_HOURS) || 12)
);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Try again later.",
  },
});

async function createSession(client, userId) {
  const token = crypto.randomBytes(32).toString("hex");

  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  await client.query(
    `INSERT INTO user_sessions
      (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 hour'))`,
    [userId, tokenHash, sessionHours]
  );

  await client.query(
    `UPDATE users
     SET last_login = NOW(), updated_at = NOW()
     WHERE id = $1`,
    [userId]
  );

  return token;
}

function publicUser(user) {
  return {
    id: user.id,
    user_id: user.user_id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    status: user.status,
    must_change_password: user.must_change_password,
  };
}

// USER ID + PASSWORD LOGIN
router.post("/login", loginLimiter, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Enter valid login details.",
    });
  }

  const { user_id, password, selected_role } = parsed.data;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `SELECT id, user_id, full_name, email, role, status,
              password_hash, must_change_password
       FROM users
       WHERE LOWER(user_id) = LOWER($1)
       LIMIT 1
       FOR UPDATE`,
      [user_id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Invalid User ID or password.",
      });
    }

    const user = result.rows[0];

    if (
      user.status !== "active" ||
      !user.password_hash
    ) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Invalid User ID or password.",
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      await client.query("ROLLBACK");
      return res.status(401).json({
        success: false,
        message: "Invalid User ID or password.",
      });
    }

    if (user.role !== selected_role) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Selected role does not match your account.",
      });
    }

    const token = await createSession(client, user.id);

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: publicUser(user),
      expiresInHours: sessionHours,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// REQUEST EMAIL OTP
router.post("/request-otp", loginLimiter, async (req, res, next) => {
  try {
    const parsed = otpRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    const email = parsed.data.email.toLowerCase();

    const userResult = await pool.query(
      `SELECT id FROM users
       WHERE LOWER(email) = $1
         AND status = 'active'
       LIMIT 1`,
      [email]
    );

    if (!userResult.rows.length) {
      return res.json({
        success: true,
        message: "If the account is eligible, an OTP will be sent.",
      });
    }

    const recent = await pool.query(
      `SELECT COUNT(*)::int AS total
       FROM auth_otps
       WHERE email = $1
         AND created_at > NOW() - INTERVAL '15 minutes'`,
      [email]
    );

    if (recent.rows[0].total >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many OTP requests. Try again later.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await bcrypt.hash(otp, 12);

    await pool.query(
      `UPDATE auth_otps
       SET consumed_at = NOW()
       WHERE email = $1
         AND purpose = 'login'
         AND consumed_at IS NULL`,
      [email]
    );

    await pool.query(
      `INSERT INTO auth_otps
       (email, otp_hash, purpose, expires_at)
       VALUES ($1, $2, 'login',
               NOW() + ($3 * INTERVAL '1 minute'))`,
      [email, otpHash, otpMinutes]
    );

    try {
      await sendOtpEmail(email, otp);
    } catch (mailError) {
      await pool.query(
        `UPDATE auth_otps
         SET consumed_at = NOW()
         WHERE email = $1
           AND purpose = 'login'
           AND consumed_at IS NULL`,
        [email]
      );

      if (mailError.message === "EMAIL_SERVICE_NOT_CONFIGURED") {
        return res.status(503).json({
          success: false,
          message: "Email service is not configured.",
        });
      }

      throw mailError;
    }

    return res.json({
      success: true,
      message: `OTP sent successfully. It expires in ${otpMinutes} minutes.`,
    });
  } catch (error) {
    next(error);
  }
});

// VERIFY EMAIL OTP
router.post("/verify-otp", loginLimiter, async (req, res, next) => {
  const parsed = otpSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid email, OTP or role.",
    });
  }

  const { otp, selected_role } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const otpResult = await client.query(
      `SELECT id, otp_hash, attempts
       FROM auth_otps
       WHERE email = $1
         AND purpose = 'login'
         AND consumed_at IS NULL
         AND expires_at > NOW()
         AND attempts < $2
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [email, maxAttempts]
    );

    if (!otpResult.rows.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "OTP invalid or expired. Request a new OTP.",
      });
    }

    const otpRecord = otpResult.rows[0];

    await client.query(
      `UPDATE auth_otps
       SET attempts = attempts + 1
       WHERE id = $1`,
      [otpRecord.id]
    );

    const valid = await bcrypt.compare(otp, otpRecord.otp_hash);

    if (!valid) {
      await client.query("COMMIT");
      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
      });
    }

    const userResult = await client.query(
      `SELECT id, user_id, full_name, email, role, status,
              must_change_password
       FROM users
       WHERE LOWER(email) = $1
       FOR UPDATE`,
      [email]
    );

    if (
      !userResult.rows.length ||
      userResult.rows[0].status !== "active"
    ) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Account is not active.",
      });
    }

    const user = userResult.rows[0];

    if (user.role !== selected_role) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Selected role does not match your account.",
      });
    }

    await client.query(
      `UPDATE auth_otps
       SET consumed_at = NOW()
       WHERE id = $1`,
      [otpRecord.id]
    );

    const token = await createSession(client, user.id);

    await client.query("COMMIT");

    return res.json({
      success: true,
      message: "Login successful",
      token,
      user: publicUser(user),
      expiresInHours: sessionHours,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// CHANGE TEMPORARY PASSWORD
router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const parsed = passwordSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: "New password must contain at least 12 characters.",
      });
    }

    const { current_password, new_password } = parsed.data;

    if (current_password === new_password) {
      return res.status(400).json({
        success: false,
        message: "New password must be different.",
      });
    }

    const result = await pool.query(
      `SELECT password_hash
       FROM users
       WHERE id = $1 AND status = 'active'`,
      [req.user.id]
    );

    if (!result.rows.length || !result.rows[0].password_hash) {
      return res.status(400).json({
        success: false,
        message: "Password change is not available for this account.",
      });
    }

    const valid = await bcrypt.compare(
      current_password,
      result.rows[0].password_hash
    );

    if (!valid) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const passwordHash = await bcrypt.hash(new_password, 12);

    await pool.query(
      `UPDATE users
       SET password_hash = $1,
           must_change_password = FALSE,
           password_changed_at = NOW(),
           updated_at = NOW()
       WHERE id = $2`,
      [passwordHash, req.user.id]
    );

    return res.json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    next(error);
  }
});

// CURRENT USER
router.get("/me", requireAuth, async (req, res) => {
  res.json({
    success: true,
    user: req.user,
  });
});

// LOGOUT
router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await pool.query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE id = $1`,
      [req.user.session_id]
    );

    res.json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    next(error);
  }
});

export default router;
