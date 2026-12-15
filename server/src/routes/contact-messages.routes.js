import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePasswordChanged } from "../middleware/auth.middleware.js";

const router = Router();

const messageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many messages. Please try again later." },
});

const messageSchema = z.object({
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().min(7).max(20),
  message: z.string().trim().min(5).max(2000),
});

// Public contact form submission
router.post("/", messageLimiter, async (req, res, next) => {
  const parsed = messageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Please enter a valid name, email, phone number and message." });
  }

  try {
    const { name, email, phone, message } = parsed.data;
    const result = await pool.query(
      `INSERT INTO contact_messages (name, email, phone, message, status)
       VALUES ($1, $2, $3, $4, 'unread')
       RETURNING id, name, submitted_at`,
      [name, email, phone, message]
    );
    return res.status(201).json({
      success: true,
      message: "Thank you! Your message has been sent to Sanskar Public School.",
      enquiry: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// Admin and Super Admin message inbox
router.get("/", requireAuth, requireRole("admin", "super_admin"), requirePasswordChanged, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, name, email, phone, subject, message, status, created_at
       FROM contact_messages
       ORDER BY created_at DESC
       LIMIT 500`
    );
    res.json({ success: true, count: result.rows.length, messages: result.rows });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/status", requireAuth, requireRole("admin", "super_admin"), requirePasswordChanged, async (req, res, next) => {
  const parsed = z.object({ status: z.enum(["unread", "read", "resolved"]) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, message: "Choose a valid message status." });

  try {
    const result = await pool.query(
      `UPDATE contact_messages SET status = $1 WHERE id = $2
       RETURNING id, status`,
      [parsed.data.status, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: "Message not found." });
    res.json({ success: true, message: "Message status updated.", enquiry: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

export default router;
