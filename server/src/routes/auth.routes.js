import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { rateLimit } from "express-rate-limit";
import pool from "../config/db.js";
import { requireAuth } from "../middleware/auth.middleware.js";
import { sendOtpEmail, sendUserIdRecoveryEmail } from "../services/email.service.js";

const router = Router();

const loginSchema = z.object({
  user_id: z.string().trim().min(3).max(60),
  password: z.string().min(1).max(128),
});
const passwordSchema = z.object({
  current_password: z.string().min(1).max(128),
  new_password: z.string().min(12).max(128),
});
const recoveryRequestSchema = z.object({
  email: z.string().trim().email().max(255),
});
const passwordRecoveryRequestSchema = z.object({
  user_id: z.string().trim().min(3).max(60),
  email: z.string().trim().email().max(255),
});
const otpSchema = z.string().trim().regex(/^\d{6}$/);
const passwordResetSchema = z.object({
  user_id: z.string().trim().min(3).max(60),
  email: z.string().trim().email().max(255),
  otp: otpSchema,
  new_password: z.string().min(12).max(128),
});

const sessionHours = Math.min(24, Math.max(1, Number(process.env.SESSION_EXPIRES_HOURS) || 12));
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Try again later." },
});
const recoveryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false,
  message: { success: false, message: "Too many recovery attempts. Please try again later." },
});

async function createSession(client, userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  await client.query(
    `INSERT INTO user_sessions (user_id, token_hash, expires_at)
     VALUES ($1, $2, NOW() + ($3 * INTERVAL '1 hour'))`,
    [userId, tokenHash, sessionHours]
  );
  await client.query("UPDATE users SET last_login = NOW(), updated_at = NOW() WHERE id = $1", [userId]);
  return token;
}

function publicUser(user) {
  return {
    id: user.id, user_id: user.user_id, full_name: user.full_name,
    email: user.email, role: user.role, status: user.status,
    must_change_password: user.must_change_password,
  };
}

async function issueRecoveryOtp(email, purpose) {
  const otp = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  const otpHash = await bcrypt.hash(otp, 10);
  const client = await pool.connect();
  let otpId;
  try {
    await client.query("BEGIN");
    await client.query(
      "UPDATE auth_otps SET consumed_at = NOW() WHERE LOWER(email) = $1 AND purpose = $2 AND consumed_at IS NULL",
      [email, purpose]
    );
    const inserted = await client.query(
      `INSERT INTO auth_otps (email, otp_hash, purpose, attempts, expires_at)
       VALUES ($1, $2, $3, 0, NOW() + INTERVAL '5 minutes') RETURNING id`,
      [email, otpHash, purpose]
    );
    otpId = inserted.rows[0].id;
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  try {
    await sendOtpEmail(email, otp, purpose);
  } catch (error) {
    await pool.query("UPDATE auth_otps SET consumed_at = NOW() WHERE id = $1", [otpId]).catch(() => {});
    console.error("Recovery email delivery failed:", error.message);
    throw new Error("RECOVERY_EMAIL_FAILED");
  }
}

// USER ID + PASSWORD LOGIN
router.post("/login", loginLimiter, async (req, res, next) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Enter valid login details." });
  const { user_id, password } = parsed.data;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT id, user_id, full_name, email, role, status, password_hash, must_change_password
       FROM users WHERE LOWER(user_id) = LOWER($1) LIMIT 1 FOR UPDATE`,
      [user_id]
    );
    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(401).json({ success: false, message: "Invalid User ID or password." });
    }
    const user = result.rows[0];
    if (user.status !== "active" || !user.password_hash || !(await bcrypt.compare(password, user.password_hash))) {
      await client.query("ROLLBACK");
      return res.status(401).json({ success: false, message: "Invalid User ID or password." });
    }
    const token = await createSession(client, user.id);
    await client.query("COMMIT");
    return res.json({ success: true, message: "Login successful", token, user: publicUser(user), expiresInHours: sessionHours });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// FORGOT USER ID: send a one-time code only to the account's registered email.
router.post("/forgot-user-id/request", recoveryLimiter, async (req, res, next) => {
  const parsed = recoveryRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Enter a valid registered email address." });
  const email = parsed.data.email.toLowerCase();
  try {
    const account = await pool.query(
      "SELECT id FROM users WHERE LOWER(email) = $1 AND status = 'active' LIMIT 1",
      [email]
    );
    if (account.rows.length) await issueRecoveryOtp(email, "recover_user_id");
    return res.json({ success: true, message: "If an active account uses this email, a verification code has been sent." });
  } catch (error) {
    if (error.message === "RECOVERY_EMAIL_FAILED") {
      return res.json({ success: true, message: "If an active account uses this email, a verification code has been sent. If it does not arrive, contact the school office." });
    }
    next(error);
  }
});

router.post("/forgot-user-id/verify", recoveryLimiter, async (req, res, next) => {
  const parsed = z.object({ email: recoveryRequestSchema.shape.email, otp: otpSchema }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Enter the email address and 6-digit code." });
  const email = parsed.data.email.toLowerCase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const otpResult = await client.query(
      `SELECT id, otp_hash, attempts FROM auth_otps
       WHERE LOWER(email) = $1 AND purpose = 'recover_user_id'
         AND consumed_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [email]
    );
    if (!otpResult.rows.length || otpResult.rows[0].attempts >= 5) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Code is invalid or expired. Request a new code." });
    }
    const record = otpResult.rows[0];
    const valid = await bcrypt.compare(parsed.data.otp, record.otp_hash);
    if (!valid) {
      await client.query("UPDATE auth_otps SET attempts = attempts + 1 WHERE id = $1", [record.id]);
      await client.query("COMMIT");
      return res.status(400).json({ success: false, message: "Code is incorrect. Please try again." });
    }
    const account = await client.query(
      "SELECT user_id FROM users WHERE LOWER(email) = $1 AND status = 'active' LIMIT 1",
      [email]
    );
    await client.query("UPDATE auth_otps SET consumed_at = NOW() WHERE id = $1", [record.id]);
    await client.query("COMMIT");
    if (account.rows[0]?.user_id) {
      try {
        await sendUserIdRecoveryEmail(email, account.rows[0].user_id);
      } catch (mailError) {
        console.error("User ID recovery email delivery failed:", mailError.message);
      }
    }
    return res.json({ success: true, message: "If an active account matches, its User ID has been sent to the registered email. If it does not arrive, contact the school office." });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// FORGOT PASSWORD: OTP is sent only when User ID and registered email match.
router.post("/forgot-password/request", recoveryLimiter, async (req, res, next) => {
  const parsed = passwordRecoveryRequestSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Enter a valid User ID and registered email." });
  const { user_id } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  try {
    const account = await pool.query(
      `SELECT id FROM users
       WHERE LOWER(user_id) = LOWER($1) AND LOWER(email) = $2 AND status = 'active'
       LIMIT 1`,
      [user_id, email]
    );
    if (account.rows.length) await issueRecoveryOtp(email, "reset_password");
    return res.json({ success: true, message: "If the active account details match, a verification code has been sent." });
  } catch (error) {
    if (error.message === "RECOVERY_EMAIL_FAILED") {
      return res.json({ success: true, message: "If the active account details match, a verification code has been sent. If it does not arrive, contact the school office." });
    }
    next(error);
  }
});

router.post("/forgot-password/reset", recoveryLimiter, async (req, res, next) => {
  const parsed = passwordResetSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Enter valid details. New password must be at least 12 characters." });
  const { user_id, otp, new_password } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const account = await client.query(
      `SELECT id, user_id FROM users
       WHERE LOWER(user_id) = LOWER($1) AND LOWER(email) = $2 AND status = 'active'
       LIMIT 1 FOR UPDATE`,
      [user_id, email]
    );
    if (!account.rows.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Recovery details are invalid or expired." });
    }
    const otpResult = await client.query(
      `SELECT id, otp_hash, attempts FROM auth_otps
       WHERE LOWER(email) = $1 AND purpose = 'reset_password'
         AND consumed_at IS NULL AND expires_at > NOW()
       ORDER BY created_at DESC LIMIT 1 FOR UPDATE`,
      [email]
    );
    if (!otpResult.rows.length || otpResult.rows[0].attempts >= 5) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Code is invalid or expired. Request a new code." });
    }
    const record = otpResult.rows[0];
    if (!(await bcrypt.compare(otp, record.otp_hash))) {
      await client.query("UPDATE auth_otps SET attempts = attempts + 1 WHERE id = $1", [record.id]);
      await client.query("COMMIT");
      return res.status(400).json({ success: false, message: "Code is incorrect. Please try again." });
    }
    const passwordHash = await bcrypt.hash(new_password, 12);
    await client.query(
      `UPDATE users SET password_hash = $1, must_change_password = FALSE,
       password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [passwordHash, account.rows[0].id]
    );
    await client.query("UPDATE auth_otps SET consumed_at = NOW() WHERE id = $1", [record.id]);
    await client.query(
      "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
      [account.rows[0].id]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'account.password.reset', 'user', $1, $2::jsonb)`,
      [account.rows[0].id, JSON.stringify({ recovery_method: "email_otp" })]
    );
    await client.query("COMMIT");
    return res.json({ success: true, message: "Password reset successfully. Please sign in using your new password." });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally {
    client.release();
  }
});

// Email OTP login remains disabled; OTP is used only for account recovery.
router.post("/request-otp", (req, res) => res.status(410).json({
  success: false, message: "Email OTP login is disabled. Sign in with your school User ID and password.",
}));
router.post("/verify-otp", (req, res) => res.status(410).json({
  success: false, message: "Email OTP login is disabled. Sign in with your school User ID and password.",
}));

// CHANGE TEMPORARY PASSWORD
router.post("/change-password", requireAuth, async (req, res, next) => {
  try {
    const parsed = passwordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ success: false, message: "New password must contain at least 12 characters." });
    const { current_password, new_password } = parsed.data;
    if (current_password === new_password) return res.status(400).json({ success: false, message: "New password must be different." });
    const result = await pool.query("SELECT password_hash FROM users WHERE id = $1 AND status = 'active'", [req.user.id]);
    if (!result.rows.length || !result.rows[0].password_hash) return res.status(400).json({ success: false, message: "Password change is not available for this account." });
    const valid = await bcrypt.compare(current_password, result.rows[0].password_hash);
    if (!valid) return res.status(400).json({ success: false, message: "Current password is incorrect." });
    const passwordHash = await bcrypt.hash(new_password, 12);
    await pool.query(
      `UPDATE users SET password_hash = $1, must_change_password = FALSE,
       password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [passwordHash, req.user.id]
    );
    return res.json({ success: true, message: "Password changed successfully." });
  } catch (error) { next(error); }
});

router.get("/me", requireAuth, async (req, res) => {
  res.json({ success: true, user: req.user });
});

router.post("/logout", requireAuth, async (req, res, next) => {
  try {
    await pool.query("UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1", [req.user.session_id]);
    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) { next(error); }
});

export default router;
