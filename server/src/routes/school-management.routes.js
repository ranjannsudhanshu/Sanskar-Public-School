import { Router } from "express";
import { z } from "zod";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePermission, requirePasswordChanged } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/public/notices", async(req,res,next)=>{try{const r=await pool.query("SELECT id,title,description,category,publish_date FROM notices WHERE published=TRUE AND (publish_date IS NULL OR publish_date<=NOW()) ORDER BY publish_date DESC NULLS LAST,created_at DESC LIMIT 12");res.set("Cache-Control","public, max-age=60");res.json({success:true,notices:r.rows});}catch(e){next(e);}});
router.get("/public/timing", async(req,res,next)=>{try{const r=await pool.query("SELECT setting_value FROM school_settings WHERE setting_key='school_timing' LIMIT 1");res.set("Cache-Control","public, max-age=60");res.json({success:true,timing:r.rows[0]?.setting_value||null});}catch(e){next(e);}});

router.use(requireAuth, requireRole("super_admin", "admin"), requirePasswordChanged);

const requireAnyPermission = (...keys) => async(req,res,next)=>{
  if(req.user?.role==="super_admin") return next();
  try { const r=await pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key=ANY($2::text[])",[req.user.id,keys]); if(r.rows.some(x=>x.granted)) return next(); return res.status(403).json({success:false,message:"Permission not granted"}); } catch(e){next(e);}
};

const noticeSchema = z.object({
  title:z.string().trim().min(3).max(180),
  description:z.string().trim().max(5000).optional().nullable(),
  category:z.string().trim().max(60).optional().nullable(),
  published:z.boolean().default(true),
  publish_date:z.string().optional().nullable()
});

router.get("/notices", requireRole("super_admin"), requirePermission("notices.manage"), async (req,res,next)=>{
  try { const r=await pool.query("SELECT * FROM notices ORDER BY created_at DESC"); res.json({success:true,notices:r.rows}); } catch(e){next(e);}
});
router.post("/notices", requireRole("super_admin"), requirePermission("notices.manage"), async(req,res,next)=>{
  const p=noticeSchema.safeParse(req.body); if(!p.success)return res.status(400).json({success:false,message:"Invalid notice details"});
  try { const d=p.data; const r=await pool.query("INSERT INTO notices(title,description,category,published,publish_date,created_by) VALUES($1,$2,$3,$4,COALESCE($5::timestamptz,NOW()),$6) RETURNING *",[d.title,d.description||null,d.category||"General",d.published,d.publish_date||null,req.user.id]); res.status(201).json({success:true,notice:r.rows[0]}); } catch(e){next(e);}
});
router.patch("/notices/:id", requireRole("super_admin"), requirePermission("notices.manage"), async(req,res,next)=>{
  const p=noticeSchema.partial().safeParse(req.body); if(!p.success)return res.status(400).json({success:false,message:"Invalid notice details"});
  try { const d=p.data; const r=await pool.query("UPDATE notices SET title=COALESCE($1,title),description=COALESCE($2,description),category=COALESCE($3,category),published=COALESCE($4,published),publish_date=COALESCE($5::timestamptz,publish_date) WHERE id=$6 RETURNING *",[d.title??null,d.description??null,d.category??null,d.published??null,d.publish_date??null,req.params.id]); if(!r.rows.length)return res.status(404).json({success:false,message:"Notice not found"}); res.json({success:true,notice:r.rows[0]}); } catch(e){next(e);}
});
router.delete("/notices/:id", requireRole("super_admin"), requirePermission("notices.manage"), async(req,res,next)=>{
  try { const r=await pool.query("DELETE FROM notices WHERE id=$1 RETURNING id",[req.params.id]); if(!r.rows.length)return res.status(404).json({success:false,message:"Notice not found"}); res.json({success:true,message:"Notice deleted"}); } catch(e){next(e);}
});

router.get("/timing", requirePermission("timetable.manage"), async(req,res,next)=>{
  try { const r=await pool.query("SELECT setting_value FROM school_settings WHERE setting_key='school_timing' LIMIT 1"); res.json({success:true,timing:r.rows[0]?.setting_value||{start_time:"08:00",end_time:"14:00",working_days:["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],enabled:true}}); } catch(e){next(e);}
});
router.put("/timing", requirePermission("timetable.manage"), async(req,res,next)=>{
  const p=z.object({start_time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),end_time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),working_days:z.array(z.string()).max(7),enabled:z.boolean()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:"Enter valid school timings"});
  try { await pool.query("INSERT INTO school_settings(setting_key,setting_value,updated_by) VALUES('school_timing',$1::jsonb,$2) ON CONFLICT(setting_key) DO UPDATE SET setting_value=EXCLUDED.setting_value,updated_by=EXCLUDED.updated_by,updated_at=NOW()",[JSON.stringify(p.data),req.user.id]); res.json({success:true,message:"School timings saved",timing:p.data}); } catch(e){next(e);}
});

// CLASS ATTENDANCE: ADMIN VIEW AND BULK MARKING
router.get("/attendance", requireAnyPermission("attendance.view","attendance.manage"), async(req,res,next)=>{
  try {
    const attendanceDate=typeof req.query.attendance_date==="string"?req.query.attendance_date:new Date().toISOString().slice(0,10);
    const classId=typeof req.query.class_id==="string"&&req.query.class_id?req.query.class_id:null;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate))return res.status(400).json({success:false,message:"Select a valid attendance date"});
    if(classId&&!/^[0-9a-f-]{36}$/i.test(classId))return res.status(400).json({success:false,message:"Select a valid class"});
    const [classes,students,permission]=await Promise.all([
      pool.query("SELECT id,name FROM classes ORDER BY display_order,name"),
      pool.query(`SELECT s.id,s.admission_number,s.roll_number,s.guardian_name,u.full_name,c.name AS class_name,sec.name AS section_name,
        a.status AS attendance_status,a.remarks
        FROM students s JOIN users u ON u.id=s.user_id
        LEFT JOIN classes c ON c.id=s.class_id
        LEFT JOIN sections sec ON sec.id=s.section_id
        LEFT JOIN attendance a ON a.student_id=s.id AND a.attendance_date=$2::date
        WHERE s.status='active' AND ($1::uuid IS NULL OR s.class_id=$1::uuid)
        ORDER BY c.display_order,c.name,sec.name,u.full_name`,[classId,attendanceDate]),
      req.user.role==="super_admin" ? Promise.resolve({rows:[{granted:true}]}) : pool.query("SELECT granted FROM admin_permissions WHERE user_id=$1 AND permission_key='attendance.manage' LIMIT 1",[req.user.id])
    ]);
    res.set("Cache-Control","no-store");
    res.json({success:true,classes:classes.rows,students:students.rows,attendance_date:attendanceDate,can_manage:permission.rows[0]?.granted===true});
  } catch(e){next(e);}
});

router.post("/attendance/bulk", requirePermission("attendance.manage"), async(req,res,next)=>{
  const schema=z.object({
    attendance_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    records:z.array(z.object({
      student_id:z.string().uuid(),
      status:z.enum(["present","absent","late","leave"]),
      remarks:z.string().trim().max(1000).optional().nullable()
    })).min(1).max(500)
  });
  const parsed=schema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:parsed.error.issues[0]?.message||"Enter valid attendance records"});
  const seen=new Set();
  for(const item of parsed.data.records){if(seen.has(item.student_id))return res.status(400).json({success:false,message:"A student appears more than once"});seen.add(item.student_id);}
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    for(const item of parsed.data.records){
      const student=await client.query("SELECT class_id FROM students WHERE id=$1 AND status='active' FOR UPDATE",[item.student_id]);
      if(!student.rows.length){await client.query("ROLLBACK");return res.status(404).json({success:false,message:"One or more selected students are no longer active"});}
      await client.query(`INSERT INTO attendance(student_id,class_id,attendance_date,status,marked_by,remarks)
        VALUES($1,$2,$3::date,$4,$5,$6)
        ON CONFLICT(student_id,attendance_date) DO UPDATE
        SET class_id=EXCLUDED.class_id,status=EXCLUDED.status,marked_by=EXCLUDED.marked_by,remarks=EXCLUDED.remarks`,
        [item.student_id,student.rows[0].class_id,parsed.data.attendance_date,item.status,req.user.id,item.remarks||null]);
    }
    await client.query("COMMIT");
    res.json({success:true,count:parsed.data.records.length,message:"Attendance saved successfully"});
  }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});


router.delete("/attendance/:studentId", requirePermission("attendance.manage"), async(req,res,next)=>{
  try {
    const attendanceDate=typeof req.query.attendance_date==="string"?req.query.attendance_date:"";
    if(!/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate))return res.status(400).json({success:false,message:"Select a valid attendance date"});
    const removed=await pool.query("DELETE FROM attendance WHERE student_id=$1 AND attendance_date=$2::date RETURNING id",[req.params.studentId,attendanceDate]);
    if(!removed.rows.length)return res.status(404).json({success:false,message:"No attendance mark found for this student and date"});
    await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'attendance.removed','attendance',$2,$3::jsonb)",[req.user.id,removed.rows[0].id,JSON.stringify({student_id:req.params.studentId,attendance_date:attendanceDate})]);
    res.json({success:true,message:"Attendance mark removed"});
  } catch(e){next(e);}
});

const timetableSchema = z.object({
  class_id: z.string().uuid(),
  section_id: z.string().uuid().optional().nullable(),
  day_of_week: z.enum(["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]),
  period_number: z.coerce.number().int().min(1).max(12),
  subject: z.string().trim().min(2).max(100),
  start_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  teacher_name: z.string().trim().max(150).optional().nullable(),
  room: z.string().trim().max(80).optional().nullable()
}).refine(d => d.start_time < d.end_time, { message: "End time must be later than start time" });

router.get("/timetable", requirePermission("timetable.manage"), async(req,res,next)=>{
  try {
    const [classes, sections, entries] = await Promise.all([
      pool.query("SELECT id,name FROM classes ORDER BY display_order,name"),
      pool.query("SELECT id,class_id,name FROM sections ORDER BY name"),
      pool.query(`SELECT t.*,c.name AS class_name,s.name AS section_name
        FROM class_timetable t
        JOIN classes c ON c.id=t.class_id
        LEFT JOIN sections s ON s.id=t.section_id
        ORDER BY CASE t.day_of_week WHEN 'Monday' THEN 1 WHEN 'Tuesday' THEN 2 WHEN 'Wednesday' THEN 3 WHEN 'Thursday' THEN 4 WHEN 'Friday' THEN 5 WHEN 'Saturday' THEN 6 ELSE 7 END,t.period_number,c.display_order,c.name`)
    ]);
    res.json({success:true,classes:classes.rows,sections:sections.rows,timetable:entries.rows});
  } catch(e){next(e);}
});

router.post("/timetable", requirePermission("timetable.manage"), async(req,res,next)=>{
  const p=timetableSchema.safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:p.error.issues[0]?.message||"Enter valid timetable details"});
  try {
    const d=p.data;
    if(d.section_id){
      const section=await pool.query("SELECT id FROM sections WHERE id=$1 AND class_id=$2",[d.section_id,d.class_id]);
      if(!section.rows.length)return res.status(400).json({success:false,message:"Selected section does not belong to this class"});
    }
    const saved=await pool.query(`INSERT INTO class_timetable(class_id,section_id,day_of_week,period_number,subject,start_time,end_time,teacher_name,room,created_by)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,[d.class_id,d.section_id||null,d.day_of_week,d.period_number,d.subject,d.start_time,d.end_time,d.teacher_name||null,d.room||null,req.user.id]);
    res.status(201).json({success:true,timetable:saved.rows[0],message:"Timetable period added"});
  } catch(e){if(e.code==="23505")return res.status(409).json({success:false,message:"A period already exists for this class, section, day and period number"});next(e);}
});

router.put("/timetable/:id", requirePermission("timetable.manage"), async(req,res,next)=>{
  const p=timetableSchema.safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:p.error.issues[0]?.message||"Enter valid timetable details"});
  try {
    const d=p.data;
    if(d.section_id){
      const section=await pool.query("SELECT id FROM sections WHERE id=$1 AND class_id=$2",[d.section_id,d.class_id]);
      if(!section.rows.length)return res.status(400).json({success:false,message:"Selected section does not belong to this class"});
    }
    const saved=await pool.query(`UPDATE class_timetable SET class_id=$1,section_id=$2,day_of_week=$3,period_number=$4,subject=$5,start_time=$6,end_time=$7,teacher_name=$8,room=$9,updated_at=NOW()
      WHERE id=$10 RETURNING *`,[d.class_id,d.section_id||null,d.day_of_week,d.period_number,d.subject,d.start_time,d.end_time,d.teacher_name||null,d.room||null,req.params.id]);
    if(!saved.rows.length)return res.status(404).json({success:false,message:"Timetable period not found"});
    res.json({success:true,timetable:saved.rows[0],message:"Timetable period updated"});
  } catch(e){if(e.code==="23505")return res.status(409).json({success:false,message:"A period already exists for this class, section, day and period number"});next(e);}
});

router.delete("/timetable/:id", requirePermission("timetable.manage"), async(req,res,next)=>{
  try {const r=await pool.query("DELETE FROM class_timetable WHERE id=$1 RETURNING id",[req.params.id]);if(!r.rows.length)return res.status(404).json({success:false,message:"Timetable period not found"});res.json({success:true,message:"Timetable period deleted"});}catch(e){next(e);}
});

router.get("/fees", requireAnyPermission("fees.view","fees.manage"), async(req,res,next)=>{
  try {
    const [structures,students,invoices,classes]=await Promise.all([
      pool.query("SELECT f.*,c.name AS class_name FROM fee_structures f LEFT JOIN classes c ON c.id=f.class_id ORDER BY f.created_at DESC"),
      pool.query("SELECT s.id,s.admission_number,u.full_name,c.name AS class_name FROM students s JOIN users u ON u.id=s.user_id LEFT JOIN classes c ON c.id=s.class_id WHERE s.status='active' ORDER BY u.full_name"),
      pool.query("SELECT i.*,u.full_name,s.admission_number FROM fee_invoices i JOIN students s ON s.id=i.student_id JOIN users u ON u.id=s.user_id ORDER BY i.created_at DESC LIMIT 100"),
      pool.query("SELECT id,name FROM classes ORDER BY display_order,name")
    ]);
    res.json({success:true,structures:structures.rows,students:students.rows,invoices:invoices.rows,classes:classes.rows});
  } catch(e){next(e);}
});
router.post("/fees/structures", requirePermission("fees.manage"), async(req,res,next)=>{
  const p=z.object({fee_name:z.string().trim().min(2).max(120),amount:z.coerce.number().positive().max(10000000),class_id:z.string().uuid().optional().nullable(),academic_year:z.string().trim().min(4).max(20),due_date:z.string().optional().nullable()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:"Enter valid fee details"});
  try { const d=p.data; const r=await pool.query("INSERT INTO fee_structures(fee_name,amount,class_id,academic_year,due_date) VALUES($1,$2,$3,$4,$5) RETURNING *",[d.fee_name,d.amount,d.class_id||null,d.academic_year,d.due_date||null]); res.status(201).json({success:true,structure:r.rows[0]}); } catch(e){next(e);}
});
router.patch("/fees/structures/:id", requirePermission("fees.manage"), async(req,res,next)=>{
  const p=z.object({fee_name:z.string().trim().min(2).max(120),amount:z.coerce.number().positive().max(10000000),class_id:z.string().uuid().optional().nullable(),academic_year:z.string().trim().min(4).max(20),due_date:z.string().optional().nullable()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:"Enter valid fee details"});
  try {const d=p.data;const r=await pool.query("UPDATE fee_structures SET fee_name=$1,amount=$2,class_id=$3,academic_year=$4,due_date=$5 WHERE id=$6 RETURNING *",[d.fee_name,d.amount,d.class_id||null,d.academic_year,d.due_date||null,req.params.id]);if(!r.rows.length)return res.status(404).json({success:false,message:"Fee structure not found"});res.json({success:true,structure:r.rows[0]});}catch(e){next(e);}
});
router.delete("/fees/structures/:id", requirePermission("fees.manage"), async(req,res,next)=>{
  try { const r=await pool.query("DELETE FROM fee_structures WHERE id=$1 RETURNING id",[req.params.id]); if(!r.rows.length)return res.status(404).json({success:false,message:"Fee structure not found"}); res.json({success:true,message:"Fee structure removed"}); } catch(e){next(e);}
});
router.post("/fees/invoices", requirePermission("fees.manage"), async(req,res,next)=>{
  const p=z.object({student_id:z.string().uuid(),total_amount:z.coerce.number().positive(),due_date:z.string().optional().nullable()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:"Select a student and valid amount"});
  try {
    const invoiceNumber="SPS-"+Date.now().toString(36).toUpperCase();
    const r=await pool.query("INSERT INTO fee_invoices(student_id,invoice_number,total_amount,paid_amount,due_date,status) VALUES($1,$2,$3,0,$4,'pending') RETURNING *",[p.data.student_id,invoiceNumber,p.data.total_amount,p.data.due_date||null]);
    res.status(201).json({success:true,invoice:r.rows[0]});
  } catch(e){next(e);}
});
router.post("/fees/payments", requirePermission("fees.manage"), async(req,res,next)=>{
  const p=z.object({invoice_id:z.string().uuid(),amount:z.coerce.number().positive(),payment_method:z.string().trim().min(2).max(40),transaction_reference:z.string().max(120).optional().nullable(),notes:z.string().max(1000).optional().nullable()}).safeParse(req.body);
  if(!p.success)return res.status(400).json({success:false,message:"Enter valid payment details"});
  const client=await pool.connect();
  try {
    await client.query("BEGIN");
    const inv=await client.query("SELECT * FROM fee_invoices WHERE id=$1 FOR UPDATE",[p.data.invoice_id]);
    if(!inv.rows.length){await client.query("ROLLBACK");return res.status(404).json({success:false,message:"Invoice not found"});}
    const balance=Number(inv.rows[0].total_amount)-Number(inv.rows[0].paid_amount);
    if(p.data.amount>balance){await client.query("ROLLBACK");return res.status(400).json({success:false,message:"Payment cannot exceed invoice balance"});}
    await client.query("INSERT INTO fee_payments(invoice_id,student_id,amount,payment_method,transaction_reference,receipt_number,recorded_by,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[p.data.invoice_id,inv.rows[0].student_id,p.data.amount,p.data.payment_method,p.data.transaction_reference||null,"RCP-"+Date.now().toString(36).toUpperCase(),req.user.id,p.data.notes||null]);
    const paid=Number(inv.rows[0].paid_amount)+p.data.amount, status=paid>=Number(inv.rows[0].total_amount)?"paid":"partial";
    await client.query("UPDATE fee_invoices SET paid_amount=$1,status=$2 WHERE id=$3",[paid,status,p.data.invoice_id]);
    await client.query("COMMIT"); res.json({success:true,message:"Payment recorded"});
  } catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);} finally{client.release();}
});


const resultSchema=z.object({
 student_id:z.string().uuid(),examination_name:z.string().trim().min(2).max(120),
 academic_year:z.string().trim().min(4).max(20),exam_date:z.string().optional().nullable(),
 subject:z.string().trim().min(2).max(100),maximum_marks:z.coerce.number().positive().max(10000),
 obtained_marks:z.coerce.number().min(0).max(10000),remarks:z.string().max(1000).optional().nullable()
}).refine(d=>d.obtained_marks<=d.maximum_marks,{message:"Obtained marks cannot exceed maximum marks"});

router.get("/results",requirePermission("results.manage"),async(req,res,next)=>{
 try {
  const [marks,students]=await Promise.all([
   pool.query("SELECT r.id,r.student_id,r.examination_id,r.subject,r.maximum_marks,r.obtained_marks,r.remarks,teacher_user.full_name AS teacher_name,e.name AS examination_name,e.academic_year,e.exam_date,u.full_name,s.admission_number,s.roll_number,s.guardian_name,c.name AS class_name,sec.name AS section_name,ROUND(100.0*r.obtained_marks/NULLIF(r.maximum_marks,0),1) AS percentage FROM results r JOIN examinations e ON e.id=r.examination_id JOIN students s ON s.id=r.student_id JOIN users u ON u.id=s.user_id LEFT JOIN classes c ON c.id=s.class_id LEFT JOIN sections sec ON sec.id=s.section_id LEFT JOIN teachers result_teacher ON result_teacher.id=r.teacher_id LEFT JOIN users teacher_user ON teacher_user.id=result_teacher.user_id ORDER BY e.exam_date DESC NULLS LAST,e.created_at DESC,u.full_name,r.subject LIMIT 500"),
   pool.query("SELECT s.id,s.admission_number,u.full_name,c.name AS class_name FROM students s JOIN users u ON u.id=s.user_id LEFT JOIN classes c ON c.id=s.class_id WHERE s.status='active' ORDER BY u.full_name")
  ]);
  res.json({success:true,results:marks.rows,students:students.rows});
 }catch(e){next(e);}
});
router.post("/results/bulk",requirePermission("results.manage"),async(req,res,next)=>{
 const bodySchema=z.object({
  student_id:z.string().uuid(),examination_name:z.string().trim().min(2).max(120),
  academic_year:z.string().trim().min(4).max(20),exam_date:z.string().optional().nullable(),
  subjects:z.array(z.object({
   subject:z.string().trim().min(2).max(100),maximum_marks:z.coerce.number().positive().max(10000),
   obtained_marks:z.coerce.number().min(0).max(10000),remarks:z.string().max(1000).optional().nullable()
  }).refine(d=>d.obtained_marks<=d.maximum_marks,{message:"Obtained marks cannot exceed maximum marks"})).min(1).max(30)
 });
 const parsed=bodySchema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({success:false,message:parsed.error.issues[0]?.message||"Enter valid marks for every subject"});
 const d=parsed.data;
 const seen=new Set();
 for(const item of d.subjects){const key=item.subject.toLowerCase();if(seen.has(key))return res.status(400).json({success:false,message:"A subject is entered more than once."});seen.add(key);}
 const client=await pool.connect();
 try{
  await client.query("BEGIN");
  const st=await client.query("SELECT class_id FROM students WHERE id=$1",[d.student_id]);
  if(!st.rows.length){await client.query("ROLLBACK");return res.status(404).json({success:false,message:"Student not found"});}
  let ex=await client.query("SELECT id FROM examinations WHERE name=$1 AND academic_year=$2 AND class_id IS NOT DISTINCT FROM $3 ORDER BY created_at DESC LIMIT 1",[d.examination_name,d.academic_year,st.rows[0].class_id]);
  if(!ex.rows.length)ex=await client.query("INSERT INTO examinations(name,class_id,academic_year,exam_date) VALUES($1,$2,$3,$4) RETURNING id",[d.examination_name,st.rows[0].class_id,d.academic_year,d.exam_date||null]);
  else if(d.exam_date)await client.query("UPDATE examinations SET exam_date=$1 WHERE id=$2",[d.exam_date,ex.rows[0].id]);
  const saved=[];
  for(const item of d.subjects){
   const result=await client.query("INSERT INTO results(examination_id,student_id,subject,maximum_marks,obtained_marks,remarks) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(examination_id,student_id,subject) DO UPDATE SET maximum_marks=EXCLUDED.maximum_marks,obtained_marks=EXCLUDED.obtained_marks,remarks=EXCLUDED.remarks RETURNING *",[ex.rows[0].id,d.student_id,item.subject,item.maximum_marks,item.obtained_marks,item.remarks||null]);
   saved.push(result.rows[0]);
  }
  await client.query("COMMIT");res.status(201).json({success:true,count:saved.length,results:saved,message:"All subject results saved."});
 }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});

router.post("/results",requirePermission("results.manage"),async(req,res,next)=>{
 const p=resultSchema.safeParse(req.body);
 if(!p.success)return res.status(400).json({success:false,message:p.error.issues[0]?.message||"Enter valid result details"});
 const client=await pool.connect();
 try {
  await client.query("BEGIN");
  const d=p.data,st=await client.query("SELECT class_id FROM students WHERE id=$1",[d.student_id]);
  if(!st.rows.length){await client.query("ROLLBACK");return res.status(404).json({success:false,message:"Student not found"});}
  let ex=await client.query("SELECT id FROM examinations WHERE name=$1 AND academic_year=$2 AND class_id IS NOT DISTINCT FROM $3 ORDER BY created_at DESC LIMIT 1",[d.examination_name,d.academic_year,st.rows[0].class_id]);
  if(!ex.rows.length)ex=await client.query("INSERT INTO examinations(name,class_id,academic_year,exam_date) VALUES($1,$2,$3,$4) RETURNING id",[d.examination_name,st.rows[0].class_id,d.academic_year,d.exam_date||null]);
  else if(d.exam_date)await client.query("UPDATE examinations SET exam_date=$1 WHERE id=$2",[d.exam_date,ex.rows[0].id]);
  const saved=await client.query("INSERT INTO results(examination_id,student_id,subject,maximum_marks,obtained_marks,remarks) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(examination_id,student_id,subject) DO UPDATE SET maximum_marks=EXCLUDED.maximum_marks,obtained_marks=EXCLUDED.obtained_marks,remarks=EXCLUDED.remarks RETURNING *",[ex.rows[0].id,d.student_id,d.subject,d.maximum_marks,d.obtained_marks,d.remarks||null]);
  await client.query("COMMIT");res.status(201).json({success:true,result:saved.rows[0],message:"Result saved"});
 }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});
router.put("/results/:id",requirePermission("results.manage"),async(req,res,next)=>{
 const p=z.object({subject:z.string().trim().min(2).max(100),maximum_marks:z.coerce.number().positive().max(10000),obtained_marks:z.coerce.number().min(0).max(10000),remarks:z.string().max(1000).optional().nullable(),examination_name:z.string().trim().min(2).max(120),academic_year:z.string().trim().min(4).max(20),exam_date:z.string().optional().nullable()}).refine(d=>d.obtained_marks<=d.maximum_marks).safeParse(req.body);
 if(!p.success)return res.status(400).json({success:false,message:"Enter valid result details"});
 try {
  const d=p.data,r=await pool.query("UPDATE results SET subject=$1,maximum_marks=$2,obtained_marks=$3,remarks=$4 WHERE id=$5 RETURNING examination_id",[d.subject,d.maximum_marks,d.obtained_marks,d.remarks||null,req.params.id]);
  if(!r.rows.length)return res.status(404).json({success:false,message:"Result not found"});
  await pool.query("UPDATE examinations SET name=$1,academic_year=$2,exam_date=$3 WHERE id=$4",[d.examination_name,d.academic_year,d.exam_date||null,r.rows[0].examination_id]);
  res.json({success:true,message:"Result updated"});
 }catch(e){next(e);}
});
router.delete("/results/:id",requirePermission("results.manage"),async(req,res,next)=>{
 try{const r=await pool.query("DELETE FROM results WHERE id=$1 RETURNING id",[req.params.id]);if(!r.rows.length)return res.status(404).json({success:false,message:"Result not found"});res.json({success:true,message:"Result deleted"});}catch(e){next(e);}
});


 
// ADMIN REPORTS: AGGREGATED SCHOOL OPERATIONS AND AUDIT ACTIVITY
router.get("/reports/summary", requirePermission("reports.view"), async(req,res,next)=>{
  try {
    const from=typeof req.query.from==="string"?req.query.from:new Date(Date.now()-30*24*60*60*1000).toISOString().slice(0,10);
    const to=typeof req.query.to==="string"?req.query.to:new Date().toISOString().slice(0,10);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to)
      return res.status(400).json({success:false,message:"Select a valid date range"});
    const [students,fees,payments,attendance,results,activity]=await Promise.all([
      pool.query("SELECT COUNT(*)::int AS total,COUNT(*) FILTER (WHERE status='active')::int AS active,COUNT(*) FILTER (WHERE status IN ('inactive','transferred','suspended'))::int AS inactive FROM students"),
      pool.query("SELECT COALESCE(SUM(total_amount),0) AS total_fees,COALESCE(SUM(paid_amount),0) AS paid_fees,COALESCE(SUM(total_amount-paid_amount),0) AS pending_fees,COUNT(*)::int AS invoices FROM fee_invoices WHERE status <> 'cancelled'"),
      pool.query("SELECT COALESCE(SUM(amount),0) AS collected,COUNT(*)::int AS transactions FROM fee_payments WHERE payment_date::date BETWEEN $1::date AND $2::date",[from,to]),
      pool.query("SELECT COUNT(*)::int AS marked_days,COUNT(*) FILTER (WHERE status='present')::int AS present,COUNT(*) FILTER (WHERE status='absent')::int AS absent,COUNT(*) FILTER (WHERE status='late')::int AS late,COUNT(*) FILTER (WHERE status='leave')::int AS leave FROM attendance WHERE attendance_date BETWEEN $1::date AND $2::date",[from,to]),
      pool.query("SELECT COUNT(*)::int AS subject_entries,COALESCE(ROUND(AVG(100.0*r.obtained_marks/NULLIF(r.maximum_marks,0)),1),0) AS average_percentage FROM results r JOIN examinations e ON e.id=r.examination_id WHERE e.exam_date BETWEEN $1::date AND $2::date",[from,to]),
      pool.query("SELECT l.action,l.entity_type,l.created_at,u.full_name AS actor_name FROM audit_logs l LEFT JOIN users u ON u.id=l.actor_id WHERE l.created_at >= $1::date AND l.created_at < ($2::date + INTERVAL '1 day') ORDER BY l.created_at DESC LIMIT 30",[from,to])
    ]);
    res.set("Cache-Control","no-store");
    res.json({success:true,range:{from,to},students:students.rows[0],fees:fees.rows[0],payments:payments.rows[0],attendance:attendance.rows[0],results:results.rows[0],recent_activity:activity.rows});
  } catch(e){next(e);}
});

export default router;
