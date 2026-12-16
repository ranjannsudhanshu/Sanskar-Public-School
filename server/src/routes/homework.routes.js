import { Router } from "express";
import express from "express";
import { z } from "zod";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePasswordChanged } from "../middleware/auth.middleware.js";
import { putHomeworkFile, getHomeworkFile, deleteHomeworkFile, validateHomeworkFile, HOMEWORK_MAX_FILE_BYTES } from "../services/homework-file-storage.js";

const router=express.Router();
router.use(requireAuth,requirePasswordChanged);

const FILE_TYPES=[
  "application/pdf","application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "image/jpeg","image/png","image/webp","text/plain"
];
const rawFile=express.raw({type:FILE_TYPES,limit:HOMEWORK_MAX_FILE_BYTES});
const cleanName=value=>String(value||"homework-file").replaceAll("/", "_").replaceAll(String.fromCharCode(92), "_").replaceAll(String.fromCharCode(13), "_").replaceAll(String.fromCharCode(10), "_").replaceAll('"', "_").trim().slice(0,255)||"homework-file";

async function teacherProfile(userId,db=pool){
  const r=await db.query("SELECT id FROM teachers WHERE user_id=$1 AND status='active' LIMIT 1",[userId]);
  return r.rows[0]||null;
}
async function studentProfile(userId,db=pool){
  const r=await db.query("SELECT id,class_id,section_id FROM students WHERE user_id=$1 AND status='active' LIMIT 1",[userId]);
  return r.rows[0]||null;
}
async function teacherOwnsHomework(teacherId,homeworkId,db=pool){
  const r=await db.query("SELECT * FROM homework WHERE id=$1 AND teacher_id=$2 LIMIT 1",[homeworkId,teacherId]);
  return r.rows[0]||null;
}
function sendDownload(res,file,name){
  if(!file)return res.status(404).json({success:false,message:"File not found."});
  const safe=cleanName(name).replace(/[^a-zA-Z0-9._ -]/g,"_");
  res.set("Content-Type",file.contentType);
  res.set("Content-Length",String(file.buffer.length));
  res.set("Content-Disposition",`attachment; filename="${safe}"`);
  res.set("Cache-Control","private, no-store");
  return res.send(file.buffer);
}

// Teacher: list homework created by the signed-in teacher.
router.get("/teacher",requireRole("teacher"),async(req,res,next)=>{
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const r=await pool.query(`SELECT h.id,h.title,h.instructions,h.subject,h.class_id,c.name AS class_name,
      h.section_id,s.name AS section_name,h.due_date,h.status,h.attachment_name,h.attachment_size,h.created_at,
      (SELECT COUNT(*)::int FROM homework_submissions hs WHERE hs.homework_id=h.id) AS submissions_count
      FROM homework h JOIN classes c ON c.id=h.class_id LEFT JOIN sections s ON s.id=h.section_id
      WHERE h.teacher_id=$1 ORDER BY h.created_at DESC`,[teacher.id]);
    res.set("Cache-Control","no-store");res.json({success:true,homework:r.rows});
  }catch(e){next(e);}
});

// Teacher: create homework only for an assigned class/section/subject.
router.post("/teacher",requireRole("teacher"),async(req,res,next)=>{
  const parsed=z.object({
    assignment_id:z.string().uuid(),
    title:z.string().trim().min(3).max(180),
    instructions:z.string().trim().max(5000).optional().nullable(),
    due_date:z.string().datetime({offset:true}),
    status:z.enum(["draft","published"]).default("published")
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter a title, assigned class and valid due date."});
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const a=await pool.query(`SELECT id,class_id,section_id,subject FROM teacher_class_assignments
      WHERE id=$1 AND teacher_id=$2 AND is_active=TRUE LIMIT 1`,[parsed.data.assignment_id,teacher.id]);
    if(!a.rowCount)return res.status(403).json({success:false,message:"This class assignment is not available to you."});
    const d=parsed.data,assignment=a.rows[0];
    const saved=await pool.query(`INSERT INTO homework(teacher_id,assignment_id,class_id,section_id,subject,title,instructions,due_date,status)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,title,instructions,subject,class_id,section_id,due_date,status,created_at`,
      [teacher.id,assignment.id,assignment.class_id,assignment.section_id,assignment.subject,d.title,d.instructions||null,d.due_date,d.status]);
    await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'homework.created','homework',$2,$3::jsonb)",
      [req.user.id,saved.rows[0].id,JSON.stringify({class_id:assignment.class_id,section_id:assignment.section_id,subject:assignment.subject})]);
    res.status(201).json({success:true,homework:saved.rows[0]});
  }catch(e){next(e);}
});

// Teacher: upload or replace homework instructions attachment.
router.post("/teacher/:homeworkId/attachment",requireRole("teacher"),rawFile,async(req,res,next)=>{
  const mime=(req.headers["content-type"]||"").split(";")[0].trim().toLowerCase();
  if(!validateHomeworkFile(req.body,mime))return res.status(400).json({success:false,message:"Upload a valid PDF, DOC, DOCX, JPG, PNG, WebP or TXT file up to 15 MB."});
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const homework=await teacherOwnsHomework(teacher.id,req.params.homeworkId);
    if(!homework)return res.status(404).json({success:false,message:"Homework not found."});
    const name=cleanName(decodeURIComponent(String(req.headers["x-file-name"]||"homework-file")));
    const key=await putHomeworkFile("teacher",req.body,mime,name);
    try{
      await pool.query(`UPDATE homework SET attachment_key=$1,attachment_name=$2,attachment_mime=$3,attachment_size=$4,updated_at=NOW() WHERE id=$5`,
        [key,name,mime,req.body.length,homework.id]);
      if(homework.attachment_key)await deleteHomeworkFile(homework.attachment_key).catch(e=>console.error("Old homework file cleanup failed:",e.message));
    }catch(e){await deleteHomeworkFile(key).catch(()=>{});throw e;}
    res.status(201).json({success:true,message:"Homework file uploaded."});
  }catch(e){if(e.message?.includes("storage is not configured"))return res.status(503).json({success:false,message:"Homework file storage is not configured. Set HOMEWORK_FILES_BUCKET and S3 credentials."});next(e);}
});

// Download homework attachment: owner teacher or a student in the assigned class.
router.get("/:homeworkId/attachment",async(req,res,next)=>{
  try{
    const h=await pool.query("SELECT * FROM homework WHERE id=$1 AND attachment_key IS NOT NULL LIMIT 1",[req.params.homeworkId]);
    if(!h.rowCount)return res.status(404).json({success:false,message:"Homework attachment not found."});
    const row=h.rows[0];
    if(req.user.role==="teacher"){
      const teacher=await teacherProfile(req.user.id);
      if(!teacher||row.teacher_id!==teacher.id)return res.status(403).json({success:false,message:"Access denied."});
    }else if(req.user.role==="student"){
      const student=await studentProfile(req.user.id);
      if(!student||row.status!=="published"||student.class_id!==row.class_id||(row.section_id&&student.section_id!==row.section_id))return res.status(403).json({success:false,message:"This homework is not assigned to your class."});
    }else if(!["admin","super_admin"].includes(req.user.role))return res.status(403).json({success:false,message:"Access denied."});
    const file=await getHomeworkFile(row.attachment_key);
    return sendDownload(res,file,row.attachment_name);
  }catch(e){next(e);}
});

// Teacher: view submissions for homework they own.
router.get("/teacher/:homeworkId/submissions",requireRole("teacher"),async(req,res,next)=>{
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const homework=await teacherOwnsHomework(teacher.id,req.params.homeworkId);
    if(!homework)return res.status(404).json({success:false,message:"Homework not found."});
    const r=await pool.query(`SELECT hs.id,hs.student_id,hs.file_name,hs.file_size,hs.submitted_at,hs.status,hs.feedback,hs.marks,
      u.full_name,st.admission_number,st.roll_number
      FROM homework_submissions hs JOIN students st ON st.id=hs.student_id JOIN users u ON u.id=st.user_id
      WHERE hs.homework_id=$1 ORDER BY hs.submitted_at DESC`,[homework.id]);
    res.set("Cache-Control","no-store");res.json({success:true,submissions:r.rows});
  }catch(e){next(e);}
});

// Teacher: download a submission only for homework they own.
router.get("/teacher/submissions/:submissionId/file",requireRole("teacher"),async(req,res,next)=>{
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const r=await pool.query(`SELECT hs.file_key,hs.file_name FROM homework_submissions hs
      JOIN homework h ON h.id=hs.homework_id WHERE hs.id=$1 AND h.teacher_id=$2 LIMIT 1`,[req.params.submissionId,teacher.id]);
    if(!r.rowCount)return res.status(404).json({success:false,message:"Submission not found."});
    const file=await getHomeworkFile(r.rows[0].file_key);return sendDownload(res,file,r.rows[0].file_name);
  }catch(e){next(e);}
});

// Teacher: review submission with optional marks and feedback.
router.patch("/teacher/submissions/:submissionId/review",requireRole("teacher"),async(req,res,next)=>{
  const parsed=z.object({feedback:z.string().trim().max(3000).optional().nullable(),marks:z.coerce.number().min(0).max(10000).optional().nullable()}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter valid feedback or marks."});
  try{
    const teacher=await teacherProfile(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const r=await pool.query(`UPDATE homework_submissions hs SET feedback=$1,marks=$2,status='reviewed',reviewed_by=$3,reviewed_at=NOW()
      FROM homework h WHERE hs.id=$4 AND hs.homework_id=h.id AND h.teacher_id=$5 RETURNING hs.id,hs.status,hs.feedback,hs.marks,hs.reviewed_at`,
      [parsed.data.feedback||null,parsed.data.marks??null,req.user.id,req.params.submissionId,teacher.id]);
    if(!r.rowCount)return res.status(404).json({success:false,message:"Submission not found."});
    res.json({success:true,submission:r.rows[0],message:"Homework submission reviewed."});
  }catch(e){next(e);}
});

// Student: list homework assigned to their own class/section and own submission state.
router.get("/student",requireRole("student"),async(req,res,next)=>{
  try{
    const student=await studentProfile(req.user.id);
    if(!student)return res.status(404).json({success:false,message:"Student profile not found."});
    if(!student.class_id)return res.json({success:true,homework:[]});
    const r=await pool.query(`SELECT h.id,h.title,h.instructions,h.subject,h.due_date,h.attachment_name,h.attachment_size,
      c.name AS class_name,s.name AS section_name,u.full_name AS teacher_name,
      hs.id AS submission_id,hs.file_name AS submission_file_name,hs.submitted_at,hs.status AS submission_status,
      hs.feedback,hs.marks,hs.reviewed_at
      FROM homework h JOIN classes c ON c.id=h.class_id JOIN users u ON u.id=(SELECT user_id FROM teachers WHERE id=h.teacher_id)
      LEFT JOIN sections s ON s.id=h.section_id
      LEFT JOIN homework_submissions hs ON hs.homework_id=h.id AND hs.student_id=$1
      WHERE h.class_id=$2 AND (h.section_id IS NULL OR h.section_id=$3)
        AND h.status='published'
      ORDER BY h.due_date ASC,h.created_at DESC`,[student.id,student.class_id,student.section_id]);
    res.set("Cache-Control","no-store");res.json({success:true,homework:r.rows});
  }catch(e){next(e);}
});

// Student: upload or replace own homework submission. One current submission per homework.
router.post("/student/:homeworkId/submission",requireRole("student"),rawFile,async(req,res,next)=>{
  const mime=(req.headers["content-type"]||"").split(";")[0].trim().toLowerCase();
  if(!validateHomeworkFile(req.body,mime))return res.status(400).json({success:false,message:"Upload a valid PDF, DOC, DOCX, JPG, PNG, WebP or TXT file up to 15 MB."});
  try{
    const student=await studentProfile(req.user.id);
    if(!student)return res.status(404).json({success:false,message:"Student profile not found."});
    const h=await pool.query(`SELECT id,due_date,class_id,section_id,status FROM homework
      WHERE id=$1 AND class_id=$2 AND (section_id IS NULL OR section_id=$3) LIMIT 1`,
      [req.params.homeworkId,student.class_id,student.section_id]);
    if(!h.rowCount||h.rows[0].status!=="published")return res.status(404).json({success:false,message:"Homework not found for your class."});
    const name=cleanName(decodeURIComponent(String(req.headers["x-file-name"]||"submission-file")));
    const key=await putHomeworkFile("submissions",req.body,mime,name);
    try{
      const old=await pool.query("SELECT file_key FROM homework_submissions WHERE homework_id=$1 AND student_id=$2",[h.rows[0].id,student.id]);
      const status=new Date()>new Date(h.rows[0].due_date)?"late":"submitted";
      await pool.query(`INSERT INTO homework_submissions(homework_id,student_id,file_key,file_name,file_mime,file_size,status)
        VALUES($1,$2,$3,$4,$5,$6,$7)
        ON CONFLICT(homework_id,student_id) DO UPDATE SET file_key=EXCLUDED.file_key,file_name=EXCLUDED.file_name,
        file_mime=EXCLUDED.file_mime,file_size=EXCLUDED.file_size,submitted_at=NOW(),status=EXCLUDED.status,
        feedback=NULL,marks=NULL,reviewed_by=NULL,reviewed_at=NULL`,
        [h.rows[0].id,student.id,key,name,mime,req.body.length,status]);
      if(old.rows[0]?.file_key)await deleteHomeworkFile(old.rows[0].file_key).catch(e=>console.error("Old submission cleanup failed:",e.message));
    }catch(e){await deleteHomeworkFile(key).catch(()=>{});throw e;}
    res.status(201).json({success:true,message:"Homework submitted successfully."});
  }catch(e){if(e.message?.includes("storage is not configured"))return res.status(503).json({success:false,message:"Homework file storage is not configured. Contact the school administrator."});next(e);}
});

export default router;
