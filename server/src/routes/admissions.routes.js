import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import pool from "../config/db.js";
import {
  requireAuth,
  requireRole,
  requirePasswordChanged,
  requirePermission,
} from "../middleware/auth.middleware.js";

const router = Router();

const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many admission enquiries. Please try again later.",
  },
});

const enquirySchema = z.object({
  applicant_name: z.string().trim().min(2).max(150),
  date_of_birth: z.string().trim().max(10).optional().or(z.literal("")),
  applying_for_class: z.string().trim().min(1).max(50),
  guardian_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255).optional().or(z.literal("")),
  phone: z.string().trim().min(7).max(20),
  address: z.string().trim().max(1000).optional().or(z.literal("")),
});

const statusSchema = z.object({
  status: z.enum(["pending", "reviewing", "approved", "rejected"]),
  remarks: z.string().trim().max(1000).optional(),
});

// PUBLIC: SUBMIT AN ADMISSION ENQUIRY
router.post("/", enquiryLimiter, async (req, res, next) => {
  const parsed = enquirySchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Please check the admission enquiry details.",
      errors: parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  const data = parsed.data;

  try {
    const result = await pool.query(
      `INSERT INTO admissions (
         applicant_name,
         date_of_birth,
         applying_for_class,
         guardian_name,
         email,
         phone,
         address,
         status
       )
       VALUES ($1, NULLIF($2, '')::date, $3, $4, NULLIF($5, ''), $6, NULLIF($7, ''), 'pending')
       RETURNING id, applicant_name, applying_for_class, status, submitted_at`,
      [
        data.applicant_name,
        data.date_of_birth || "",
        data.applying_for_class,
        data.guardian_name,
        data.email || "",
        data.phone,
        data.address || "",
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Your admission enquiry has been submitted successfully. Our school office will contact you.",
      enquiry: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// PROTECTED: ADMIN / SUPER ADMIN ADMISSION MANAGEMENT
router.use(requireAuth);
router.use(requireRole("super_admin", "admin"));
router.use(requirePasswordChanged);
router.use(requirePermission("admissions.manage"));

// LIST ADMISSION ENQUIRIES
router.get("/", async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT id, applicant_name, date_of_birth, applying_for_class,
              guardian_name, email, phone, address, status, submitted_at,
              reviewed_by, remarks
       FROM admissions
       ORDER BY
         CASE status
           WHEN 'pending' THEN 1
           WHEN 'reviewing' THEN 2
           WHEN 'approved' THEN 3
           ELSE 4
         END,
         submitted_at DESC
       LIMIT 500`
    );

    res.json({
      success: true,
      count: result.rows.length,
      admissions: result.rows,
    });
  } catch (error) {
    next(error);
  }
});

// UPDATE ENQUIRY STATUS
router.patch("/:id/status", async (req, res, next) => {
  const parsed = statusSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      success: false,
      message: "Select a valid enquiry status and remarks.",
    });
  }

  const { status, remarks = "" } = parsed.data;

  try {
    const result = await pool.query(
      `UPDATE admissions
       SET status = $1,
           remarks = $2,
           reviewed_by = $3
       WHERE id = $4
       RETURNING id, status, remarks, reviewed_by`,
      [status, remarks, req.user.id, req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Admission enquiry not found.",
      });
    }

    await pool.query(
      `INSERT INTO audit_logs
         (actor_id, action, entity_type, entity_id, details)
       VALUES ($1, 'admission.enquiry.status.updated', 'admission', $2, $3::jsonb)`,
      [
        req.user.id,
        req.params.id,
        JSON.stringify({ status }),
      ]
    );

    res.json({
      success: true,
      message: "Admission enquiry updated successfully.",
      enquiry: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

export default router;
