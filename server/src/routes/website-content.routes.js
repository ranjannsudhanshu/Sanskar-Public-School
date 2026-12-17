import { Router } from "express";
import { z } from "zod";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePasswordChanged } from "../middleware/auth.middleware.js";

const router = Router();
const CONTENT_SLUG = "main";

router.get("/public", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT content, updated_at FROM website_pages WHERE slug = $1 AND published = TRUE LIMIT 1",
      [CONTENT_SLUG]
    );
    res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
    res.json({ success: true, content: result.rows[0]?.content || {}, updated_at: result.rows[0]?.updated_at || null });
  } catch (error) { next(error); }
});

// Website copy is controlled exclusively by the Super Admin.
router.use(requireAuth, requireRole("super_admin"), requirePasswordChanged);

router.get("/", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT content, published, updated_at FROM website_pages WHERE slug = $1 LIMIT 1",
      [CONTENT_SLUG]
    );
    res.json({ success: true, content: result.rows[0]?.content || {}, published: result.rows[0]?.published ?? false, updated_at: result.rows[0]?.updated_at || null });
  } catch (error) { next(error); }
});

router.put("/", async (req, res, next) => {
  const parsed = z.object({
    content: z.record(z.string().max(160), z.string().max(6000)).refine((value) => Object.keys(value).length <= 400, "Too many content fields (maximum 400)")
  }).safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ success: false, message: "Invalid website content. Each field must be text and within the allowed size." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const saved = await client.query(
      `INSERT INTO website_pages (slug, title, content, published, updated_by, updated_at)
       VALUES ($1, 'Main Website Content', $2::jsonb, TRUE, $3, NOW())
       ON CONFLICT (slug) DO UPDATE SET
         content = EXCLUDED.content,
         published = TRUE,
         updated_by = EXCLUDED.updated_by,
         updated_at = NOW()
       RETURNING content, published, updated_at`,
      [CONTENT_SLUG, JSON.stringify(parsed.data.content), req.user.id]
    );
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, entity_type, details)
       VALUES ($1, 'website.content.updated', 'website_pages', $2::jsonb)`,
      [req.user.id, JSON.stringify({ fields_updated: Object.keys(parsed.data.content).length })]
    );
    await client.query("COMMIT");
    res.json({ success: true, message: "Website content saved and published.", ...saved.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    next(error);
  } finally { client.release(); }
});

export default router;
