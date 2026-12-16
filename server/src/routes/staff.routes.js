import { Router } from "express";
import express from "express";
import crypto from "node:crypto";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePasswordChanged } from "../middleware/auth.middleware.js";

const router = Router();
const CATEGORIES = new Set(["leadership", "teaching", "administrative", "support", "management"]);
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_BYTES = 8 * 1024 * 1024;

function validImage(buffer, mime) {
  if (!Buffer.isBuffer(buffer)) return false;
  if (mime === "image/jpeg") return buffer.length > 3 && buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  if (mime === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mime === "image/webp") return buffer.length > 12 && buffer.toString("ascii",0,4) === "RIFF" && buffer.toString("ascii",8,12) === "WEBP";
  if (mime === "image/avif") return buffer.length > 12 && buffer.toString("ascii",4,8) === "ftyp" && ["avif","avis"].includes(buffer.toString("ascii",8,12));
  return false;
}
function hmac(key, value) { return crypto.createHmac("sha256", key).update(value, "utf8").digest(); }

async function uploadPhoto(buffer, contentType) {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const bucket = process.env.SCHOOL_MEDIA_BUCKET;
  const accessKey = process.env.AWS_ACCESS_KEY_ID;
  const secretKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION || "ap-southeast-1";
  if (!endpoint || !bucket || !accessKey || !secretKey) throw new Error("Photo storage is not configured on the server.");
  const extension = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp", "image/avif":"avif" }[contentType];
  const key = `staff/${crypto.randomUUID()}.${extension}`;
  const url = new URL(endpoint);
  url.pathname = `${url.pathname.replace(/\/$/,"")}/${bucket}/${key}`;
  const payloadHash = crypto.createHash("sha256").update(buffer).digest("hex");
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g,"");
  const dateStamp = amzDate.slice(0,8);
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalHeaders = `content-type:${contentType}\nhost:${url.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const canonicalRequest = ["PUT",url.pathname,"",canonicalHeaders,signedHeaders,payloadHash].join("\n");
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256",amzDate,scope,crypto.createHash("sha256").update(canonicalRequest).digest("hex")].join("\n");
  const dateKey = hmac(`AWS4${secretKey}`,dateStamp);
  const regionKey = crypto.createHmac("sha256",dateKey).update(region).digest();
  const serviceKey = crypto.createHmac("sha256",regionKey).update("s3").digest();
  const signingKey = crypto.createHmac("sha256",serviceKey).update("aws4_request").digest();
  const signature = crypto.createHmac("sha256",signingKey).update(stringToSign).digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const response = await fetch(url,{method:"PUT",headers:{"Content-Type":contentType,"X-Amz-Date":amzDate,"X-Amz-Content-Sha256":payloadHash,Authorization:authorization},body:buffer});
  if (!response.ok) { console.error("Staff photo storage error:",response.status,(await response.text().catch(()=> "")).slice(0,300)); throw new Error("Staff photo upload failed."); }
  return `${endpoint.replace(/\/$/,"")}/${bucket}/${key}`;
}

const fields = "id, full_name, designation, category, qualification, subject, experience_years, bio, email, phone, photo_url, is_active, display_order, created_at, updated_at";

router.get("/public", async (req,res,next) => {
  try {
    const result = await pool.query(`SELECT ${fields} FROM staff_members WHERE is_active = TRUE ORDER BY category, display_order, full_name`);
    res.set("Cache-Control","public, max-age=60");
    res.json({success:true, staff:result.rows});
  } catch(error) { next(error); }
});

router.use(requireAuth,requireRole("admin","super_admin"),requirePasswordChanged);

router.get("/", async (req,res,next) => {
  try {
    const result = await pool.query(`SELECT ${fields} FROM staff_members ORDER BY category, display_order, full_name`);
    res.json({success:true,staff:result.rows});
  } catch(error) { next(error); }
});

router.post("/photo",express.raw({type:[...IMAGE_TYPES],limit:MAX_BYTES}),async(req,res,next)=>{
  const mime=(req.headers["content-type"]||"").split(";")[0].trim().toLowerCase();
  if(!IMAGE_TYPES.has(mime)||!validImage(req.body,mime)) return res.status(400).json({success:false,message:"Upload a valid JPG, PNG, WebP or AVIF photo."});
  if(req.body.length>MAX_BYTES) return res.status(413).json({success:false,message:"Photo must be 8 MB or smaller."});
  try { const photoUrl=await uploadPhoto(req.body,mime); res.status(201).json({success:true,photo_url:photoUrl}); }
  catch(error){ next(error); }
});

router.post("/",async(req,res,next)=>{
  const {full_name,designation,category,qualification,subject,experience_years,bio,email,phone,photo_url,display_order=0,is_active=true}=req.body||{};
  if(!String(full_name||"").trim()||!String(designation||"").trim()||!CATEGORIES.has(category)) return res.status(400).json({success:false,message:"Name, designation and a valid staff category are required."});
  try {
    const result=await pool.query(`INSERT INTO staff_members (full_name,designation,category,qualification,subject,experience_years,bio,email,phone,photo_url,display_order,is_active)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING ${fields}`,
      [full_name.trim(),designation.trim(),category,qualification||null,subject||null,Number(experience_years)||0,bio||null,email||null,phone||null,photo_url||null,Number(display_order)||0,Boolean(is_active)]);
    await pool.query("INSERT INTO audit_logs (actor_id,action,entity_type,entity_id,details) VALUES ($1,'staff.created','staff_members',$2,$3::jsonb)",[req.user.id,result.rows[0].id,JSON.stringify({full_name,category})]);
    res.status(201).json({success:true,staff:result.rows[0]});
  } catch(error){ next(error); }
});

router.patch("/:id",async(req,res,next)=>{
  const {full_name,designation,category,qualification,subject,experience_years,bio,email,phone,photo_url,display_order=0,is_active=true}=req.body||{};
  if(!String(full_name||"").trim()||!String(designation||"").trim()||!CATEGORIES.has(category)) return res.status(400).json({success:false,message:"Name, designation and a valid staff category are required."});
  try {
    const result=await pool.query(`UPDATE staff_members SET full_name=$2,designation=$3,category=$4,qualification=$5,subject=$6,experience_years=$7,bio=$8,email=$9,phone=$10,photo_url=$11,display_order=$12,is_active=$13,updated_at=NOW() WHERE id=$1 RETURNING ${fields}`,
      [req.params.id,full_name.trim(),designation.trim(),category,qualification||null,subject||null,Number(experience_years)||0,bio||null,email||null,phone||null,photo_url||null,Number(display_order)||0,Boolean(is_active)]);
    if(!result.rowCount) return res.status(404).json({success:false,message:"Staff member not found."});
    await pool.query("INSERT INTO audit_logs (actor_id,action,entity_type,entity_id,details) VALUES ($1,'staff.updated','staff_members',$2,$3::jsonb)",[req.user.id,result.rows[0].id,JSON.stringify({full_name,category})]);
    res.json({success:true,staff:result.rows[0]});
  } catch(error){ next(error); }
});

router.delete("/:id",async(req,res,next)=>{
  try {
    const result=await pool.query("DELETE FROM staff_members WHERE id=$1 RETURNING id,full_name",[req.params.id]);
    if(!result.rowCount) return res.status(404).json({success:false,message:"Staff member not found."});
    await pool.query("INSERT INTO audit_logs (actor_id,action,entity_type,entity_id,details) VALUES ($1,'staff.deleted','staff_members',$2,$3::jsonb)",[req.user.id,result.rows[0].id,JSON.stringify({full_name:result.rows[0].full_name})]);
    res.json({success:true,message:"Staff member deleted."});
  } catch(error){ next(error); }
});

export default router;
