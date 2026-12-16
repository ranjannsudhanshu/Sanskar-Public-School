import { Router } from "express";
import express from "express";
import crypto from "node:crypto";
import pool from "../config/db.js";
import { requireAuth, requirePasswordChanged } from "../middleware/auth.middleware.js";
import { putPrivatePhoto, getPrivatePhoto, deletePrivatePhoto } from "../services/private-photo-storage.js";

const router=Router();
const MIME=new Set(["image/jpeg","image/png","image/webp"]);
const LIMIT=5*1024*1024;
const raw=express.raw({type:[...MIME],limit:LIMIT});
function validImage(b,m){
 if(!Buffer.isBuffer(b))return false;
 if(m==="image/jpeg")return b.length>3&&b[0]===255&&b[1]===216&&b[2]===255;
 if(m==="image/png")return b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(m==="image/webp")return b.length>12&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
 return false;
}
function extension(m){return {"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[m];}
async function uploadForUser(userId,req,res,next){
 const mime=(req.headers["content-type"]||"").split(";")[0].trim().toLowerCase(), body=req.body;
 if(!MIME.has(mime)||!validImage(body,mime))return res.status(400).json({success:false,message:"Upload a valid JPG, PNG or WebP image."});
 if(body.length>LIMIT)return res.status(413).json({success:false,message:"Photo must be 5 MB or smaller."});
 const key=`profile-photos/${userId}/${crypto.randomUUID()}.${extension(mime)}`;
 try{
  const old=await pool.query("SELECT profile_photo_key FROM users WHERE id=$1",[userId]);
  if(!old.rows.length)return res.status(404).json({success:false,message:"Account not found."});
  await putPrivatePhoto(key,body,mime);
  await pool.query("UPDATE users SET profile_photo_key=$1,profile_photo_type=$2,updated_at=NOW() WHERE id=$3",[key,mime,userId]);
  if(old.rows[0].profile_photo_key)deletePrivatePhoto(old.rows[0].profile_photo_key).catch(e=>console.error("Old private photo cleanup failed:",e.message));
  await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'profile_photo.updated','user',$2,$3::jsonb)",[req.user.id,userId,JSON.stringify({target_role:res.locals.targetRole||"self"})]);
  res.status(201).json({success:true,message:"Profile photo updated."});
 }catch(e){
  const cause=e.cause||e;
  console.error("[profile-photos] upload failed:", {
   name:cause.name, code:cause.Code||cause.code,
   httpStatusCode:cause.$metadata?.httpStatusCode,
   requestId:cause.$metadata?.requestId, message:cause.message
  });
  if(e.message?.includes("storage is not configured"))return res.status(503).json({success:false,message:"Private photo storage credentials are missing for this backend environment. Configure the Neon branch storage variables and restart the server."});
  if(e.code==="42703")return res.status(503).json({success:false,message:"Student photo database migration is missing on the connected database branch. Apply migration 002_private_profile_photos.sql to the development branch."});
  if(e.message?.includes("Private photo upload failed"))return res.status(502).json({success:false,message:"Private photo storage rejected the upload. Check that this backend uses the matching Neon branch storage credentials."});
  next(e);
 }
}
async function sendPhoto(userId,res,next){
 try{
  const row=await pool.query("SELECT profile_photo_key,profile_photo_type FROM users WHERE id=$1",[userId]);
  if(!row.rows.length||!row.rows[0].profile_photo_key)return res.status(404).json({success:false,message:"No profile photo uploaded."});
  const file=await getPrivatePhoto(row.rows[0].profile_photo_key);
  if(!file)return res.status(404).json({success:false,message:"Photo not found."});
  res.set({"Content-Type":row.rows[0].profile_photo_type||file.contentType,"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff"});
  res.send(file.buffer);
 }catch(e){
  const cause=e.cause||e;
  console.error("[profile-photos] photo read failed:", {
   name:cause.name, code:cause.Code||cause.code,
   httpStatusCode:cause.$metadata?.httpStatusCode,
   requestId:cause.$metadata?.requestId, message:cause.message
  });
  if(e.message?.includes("storage is not configured"))return res.status(503).json({success:false,message:"Private photo storage credentials are missing for this backend environment."});
  if(e.code==="42703")return res.status(503).json({success:false,message:"Student photo database migration is missing on the connected database branch."});
  next(e);
 }
}
router.use(requireAuth,requirePasswordChanged);

// Every role can read only its own private photo.
router.get("/me",async(req,res,next)=>sendPhoto(req.user.id,res,next));

// Only Super Admin can update any staff/admin profile photo or their own photo.
router.post("/me",raw,async(req,res,next)=>{
 if(req.user.role!=="super_admin")return res.status(403).json({success:false,message:"Only Super Admin can change profile photos."});
 res.locals.targetRole=req.user.role;return uploadForUser(req.user.id,req,res,next);
});
router.delete("/me",async(req,res,next)=>{
 if(req.user.role!=="super_admin")return res.status(403).json({success:false,message:"Only Super Admin can remove profile photos."});
 try{const old=await pool.query("SELECT profile_photo_key FROM users WHERE id=$1",[req.user.id]);await pool.query("UPDATE users SET profile_photo_key=NULL,profile_photo_type=NULL,updated_at=NOW() WHERE id=$1",[req.user.id]);if(old.rows[0]?.profile_photo_key)await deletePrivatePhoto(old.rows[0].profile_photo_key);res.json({success:true});}catch(e){next(e);}
});

// Admin/Super Admin may view student photos; only these roles can upload/remove them.
router.get("/students/:studentId",async(req,res,next)=>{
 if(!["super_admin","admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Access denied."});
 if(req.user.role==="admin"){const p=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='students.view'",[req.user.id]);if(!p.rows[0]?.granted)return res.status(403).json({success:false,message:"Student view permission required."});}
 const r=await pool.query("SELECT user_id FROM students WHERE id=$1",[req.params.studentId]);
 if(!r.rows.length)return res.status(404).json({success:false,message:"Student not found."});
 sendPhoto(r.rows[0].user_id,res,next);
});
router.post("/students/:studentId",raw,async(req,res,next)=>{
 if(!["super_admin","admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Only Admin or Super Admin can manage student photos."});
 if(req.user.role==="admin"){
  const p=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='students.manage'",[req.user.id]);
  if(!p.rows[0]?.granted)return res.status(403).json({success:false,message:"Student management permission required."});
 }
 const r=await pool.query("SELECT user_id FROM students WHERE id=$1",[req.params.studentId]);
 if(!r.rows.length)return res.status(404).json({success:false,message:"Student not found."});
 res.locals.targetRole="student";return uploadForUser(r.rows[0].user_id,req,res,next);
});
router.delete("/students/:studentId",async(req,res,next)=>{
 if(!["super_admin","admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Access denied."});
 if(req.user.role==="admin"){
  const p=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='students.manage'",[req.user.id]);
  if(!p.rows[0]?.granted)return res.status(403).json({success:false,message:"Student management permission required."});
 }
 try{
  const old=await pool.query("SELECT u.profile_photo_key FROM users u JOIN students s ON s.user_id=u.id WHERE s.id=$1",[req.params.studentId]);
  if(!old.rows.length)return res.status(404).json({success:false,message:"Student not found."});
  await pool.query("UPDATE users u SET profile_photo_key=NULL,profile_photo_type=NULL,updated_at=NOW() FROM students s WHERE s.id=$1 AND s.user_id=u.id",[req.params.studentId]);
  if(old.rows[0].profile_photo_key)await deletePrivatePhoto(old.rows[0].profile_photo_key);
  res.json({success:true,message:"Student photo removed."});
 }catch(e){next(e);}
});

// Super Admin only: directory and profile photo management for Admin and Teacher accounts.
router.get("/directory",async(req,res,next)=>{
 if(req.user.role!=="super_admin")return res.status(403).json({success:false,message:"Super Admin access required."});
 try{
  const r=await pool.query("SELECT id,full_name,user_id,email,role,status,(profile_photo_key IS NOT NULL) AS has_photo FROM users WHERE role IN ('admin','teacher') ORDER BY role,full_name");
  res.set("Cache-Control","no-store");res.json({success:true,users:r.rows});
 }catch(e){next(e);}
});

// Super Admin only: read/update/remove Admin and Teacher profile photos.
router.get("/users/:userId",async(req,res,next)=>{
 if(!["super_admin","admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Staff photo access denied."});
 if(req.user.role==="admin"){
  const p=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='teachers.view'",[req.user.id]);
  if(!p.rows[0]?.granted)return res.status(403).json({success:false,message:"Teacher view permission required."});
 }
 const r=await pool.query("SELECT role FROM users WHERE id=$1 AND role IN ('admin','teacher')",[req.params.userId]);
 if(!r.rows.length)return res.status(404).json({success:false,message:"Staff account not found."});
 sendPhoto(req.params.userId,res,next);
});
router.post("/users/:userId",raw,async(req,res,next)=>{
 if(!["super_admin","admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Staff photo management access denied."});
 if(req.user.role==="admin"){
  const p=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='teachers.manage'",[req.user.id]);
  if(!p.rows[0]?.granted)return res.status(403).json({success:false,message:"Teacher management permission required."});
 }
 const r=await pool.query("SELECT role FROM users WHERE id=$1 AND role='teacher'",[req.params.userId]);
 if(!r.rows.length)return res.status(404).json({success:false,message:"Teacher account not found."});
 res.locals.targetRole=r.rows[0].role;return uploadForUser(req.params.userId,req,res,next);
});
router.delete("/users/:userId",async(req,res,next)=>{
 if(req.user.role!=="super_admin")return res.status(403).json({success:false,message:"Super Admin access required."});
 try{const old=await pool.query("SELECT profile_photo_key FROM users WHERE id=$1 AND role IN ('admin','teacher')",[req.params.userId]);if(!old.rowCount)return res.status(404).json({success:false,message:"Staff account not found."});await pool.query("UPDATE users SET profile_photo_key=NULL,profile_photo_type=NULL,updated_at=NOW() WHERE id=$1",[req.params.userId]);if(old.rows[0].profile_photo_key)await deletePrivatePhoto(old.rows[0].profile_photo_key);res.json({success:true,message:"Profile photo removed."});}catch(e){next(e);}
});
export default router;
