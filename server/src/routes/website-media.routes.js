import { Router } from "express";
import express from "express";
import crypto from "node:crypto";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePasswordChanged, requirePermission } from "../middleware/auth.middleware.js";

const router = Router();
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_BYTES = 8 * 1024 * 1024;

const SLOTS = {
  school_logo: "School logo",
  home_hero: "Homepage banner",
  home_hero_mobile: "Homepage Mobile Banner",
  about: "About school photo",
  about_mobile: "About school photo (mobile)",
  academic_nursery: "Nursery programme",
  academic_kindergarten: "LKG & UKG programme",
  academic_primary: "Classes I to V programme",
  academic_middle: "Classes VI to VIII programme",
  gallery_1: "Gallery photo 1",
  gallery_2: "Gallery photo 2",
  gallery_3: "Gallery photo 3",
  director: "Director",
  principal: "Principal",
  vice_principal: "Vice Principal",
  management_team: "Management Team",
  teaching_staff: "Teaching Staff",
  administrative_staff: "Administrative Staff",
  support_staff: "Support Staff",
  facility_classrooms: "Smart Classrooms",
  facility_science: "Science Learning",
  facility_library: "Library",
  facility_creative: "Creative Activities",
  facility_sports: "Sports and Games",
  facility_safety: "Safe Environment",
  facility_computers: "Computer Education",
  facility_reading: "Reading & Language Development",
  facility_activity: "Activity-Based Learning",
  facility_culture: "Art, Culture & Values",
  facility_cctv: "CCTV & Campus Security",
  facility_firstaid: "First Aid & Health Support",
  facility_hygiene: "Clean Drinking Water & Washrooms",
  facility_playground: "Playground & Outdoor Sports",
  facility_reading_corner: "Library & Reading Corner",
  facility_events: "Cultural Events & Activities"
};

function matchesImageSignature(buffer, mime) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mime === "image/jpeg") return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (mime === "image/webp") return buffer.length > 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (mime === "image/avif") return buffer.length > 12 && buffer.toString("ascii", 4, 8) === "ftyp" && ["avif", "avis"].includes(buffer.toString("ascii", 8, 12));
  return false;
}

function hmac(key, value, encoding) {
  return crypto.createHmac("sha256", key).update(value, "utf8").digest(encoding);
}

async function uploadToNeonStorage({ key, body, contentType }) {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const bucket = process.env.SCHOOL_MEDIA_BUCKET;
  const accessKey = process.env.AWS_ACCESS_KEY_ID;
  const secretKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || "ap-southeast-1";
  if (!endpoint || !bucket || !accessKey || !secretKey) {
    throw new Error("Website photo storage is not configured on the server.");
  }

  const url = new URL(endpoint);
  const prefix = url.pathname.replace(/\/$/, "");
  const objectPath = `${prefix}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  url.pathname = objectPath;
  const payloadHash = crypto.createHash("sha256").update(body).digest("hex");
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const host = url.host;
  const canonicalHeaders = `content-type:${contentType}\nhost:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = ["PUT", url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, crypto.createHash("sha256").update(canonicalRequest).digest("hex")].join("\n");
  const dateKey = hmac(`AWS4${secretKey}`, dateStamp);
  const regionKey = crypto.createHmac("sha256", dateKey).update(region).digest();
  const serviceKey = crypto.createHmac("sha256", regionKey).update("s3").digest();
  const signingKey = crypto.createHmac("sha256", serviceKey).update("aws4_request").digest();
  const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": contentType,
      "X-Amz-Date": amzDate,
      "X-Amz-Content-Sha256": payloadHash,
      Authorization: authorization
    },
    body
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Neon object storage upload failed:", response.status, detail.slice(0, 500));
    throw new Error("The image could not be saved to Neon Object Storage.");
  }
  return `${endpoint.replace(/\/$/, "")}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
}

router.get("/public", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT slot_key, image_url, alt_text, updated_at FROM website_media");
    const media = Object.fromEntries(result.rows.map((row) => [row.slot_key, row]));
    res.set("Cache-Control", "public, max-age=60");
    res.json({ success: true, media });
  } catch (error) {
    next(error);
  }
});

router.use(requireAuth, requireRole("admin", "super_admin"), requirePasswordChanged, requirePermission("website.manage"));

router.get("/", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT slot_key, image_url, alt_text, updated_at FROM website_media ORDER BY slot_key");
    const media = Object.fromEntries(result.rows.map((row) => [row.slot_key, row]));
    res.json({ success: true, media });
  } catch (error) {
    next(error);
  }
});

router.delete("/:slot", async(req,res,next)=>{
  const slot=req.params.slot;
  if(!Object.hasOwn(SLOTS,slot))return res.status(404).json({success:false,message:"Unknown website photo section."});
  try{
    const result=await pool.query("DELETE FROM website_media WHERE slot_key=$1 RETURNING slot_key",[slot]);
    await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,details) VALUES($1,'website.photo.removed','website_media',$2::jsonb)",[req.user.id,JSON.stringify({slot})]);
    res.json({success:true,message:result.rows.length?"Photo removed. The website will show its default design for this section.":"No uploaded photo was set for this section."});
  }catch(error){next(error);}
});

router.post(
  "/upload/:slot",
  express.raw({ type: [...IMAGE_TYPES], limit: MAX_BYTES }),
  async (req, res, next) => {
    const slot = req.params.slot;
    const contentType = (req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    if (!Object.hasOwn(SLOTS, slot)) {
      return res.status(404).json({ success: false, message: "Unknown website photo section." });
    }
    if (!IMAGE_TYPES.has(contentType) || !matchesImageSignature(req.body, contentType)) {
      return res.status(400).json({ success: false, message: "Upload a valid JPG, PNG, WebP or AVIF image." });
    }
    if (req.body.length > MAX_BYTES) {
      return res.status(413).json({ success: false, message: "Image must be 8 MB or smaller." });
    }

    try {
      const extension = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif" }[contentType];
      const objectKey = `website/${slot}/${crypto.randomUUID()}.${extension}`;
      const imageUrl = await uploadToNeonStorage({ key: objectKey, body: req.body, contentType });
      await pool.query(
        `INSERT INTO website_media (slot_key, image_url, object_key, alt_text, updated_by, updated_at)
         VALUES ($1, $2, $3, $4, $5, NOW())
         ON CONFLICT (slot_key) DO UPDATE SET
           image_url = EXCLUDED.image_url,
           object_key = EXCLUDED.object_key,
           alt_text = EXCLUDED.alt_text,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()`,
        [slot, imageUrl, objectKey, SLOTS[slot], req.user.id]
      );
      await pool.query(
        `INSERT INTO audit_logs (actor_id, action, entity_type, details)
         VALUES ($1, 'website.photo.replaced', 'website_media', $2::jsonb)`,
        [req.user.id, JSON.stringify({ slot, object_key: objectKey })]
      );
      res.status(201).json({ success: true, message: "Website photo replaced successfully.", media: { slot_key: slot, image_url: imageUrl, alt_text: SLOTS[slot] } });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
