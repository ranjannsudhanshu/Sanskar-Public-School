import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import pool from "../config/db.js";
import { requireAuth, requireRole, requirePermission, requirePasswordChanged } from "../middleware/auth.middleware.js";

const router = Router();
router.use(requireAuth, requirePasswordChanged);

const assignmentSchema = z.object({
  class_id: z.string().uuid(),
  section_id: z.string().uuid().optional().nullable(),
  subject: z.string().trim().min(2).max(100),
});

async function getTeacher(userId, db = pool) {
  const result = await db.query(
    "SELECT id,user_id,employee_number,qualification,subject,joining_date,address,status FROM teachers WHERE user_id=$1 AND status='active' LIMIT 1",
    [userId]
  );
  return result.rows[0] || null;
}

async function teacherHasAssignment(teacherId, classId, sectionId, subject, db = pool) {
  const result = await db.query(
    `SELECT id FROM teacher_class_assignments
     WHERE teacher_id=$1 AND class_id=$2 AND is_active=TRUE
       AND (section_id IS NULL OR section_id IS NOT DISTINCT FROM $3::uuid)
       AND ($4::text IS NULL OR lower(subject)=lower($4))
     LIMIT 1`,
    [teacherId,classId,sectionId||null,subject||null]
  );
  return result.rows[0] || null;
}

// Admin: class and section options for teacher assignment controls.
router.get("/classes",requireRole("admin","super_admin"),requirePermission("teachers.view"),async(req,res,next)=>{
  try{
    const [classes,sections]=await Promise.all([
      pool.query("SELECT id,name FROM classes ORDER BY display_order,name"),
      pool.query("SELECT id,class_id,name FROM sections ORDER BY name")
    ]);
    res.json({success:true,classes:classes.rows,sections:sections.rows});
  }catch(e){next(e);}
});

// Admin: list teacher accounts and their class assignments.
router.get("/", requireRole("admin","super_admin"), requirePermission("teachers.view"), async(req,res,next)=>{
  try {
    const result=await pool.query(`
      SELECT t.id AS teacher_id,t.employee_number,t.qualification,t.subject,t.joining_date,t.status,
        u.id AS user_id,u.user_id AS login_id,u.full_name,u.email,u.phone,u.status AS account_status,(u.profile_photo_key IS NOT NULL) AS has_photo,
        COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'class_id',a.class_id,'class_name',c.name,
          'section_id',a.section_id,'section_name',s.name,'subject',a.subject,'is_active',a.is_active))
          FILTER (WHERE a.id IS NOT NULL),'[]'::jsonb) AS assignments
      FROM teachers t JOIN users u ON u.id=t.user_id
      LEFT JOIN teacher_class_assignments a ON a.teacher_id=t.id
      LEFT JOIN classes c ON c.id=a.class_id
      LEFT JOIN sections s ON s.id=a.section_id
      GROUP BY t.id,u.id ORDER BY u.full_name`);
    res.set("Cache-Control","no-store");
    res.json({success:true,teachers:result.rows});
  }catch(e){next(e);}
});

// Admin: create a teacher login and teacher record. Temporary password is shown once.
router.post("/", requireRole("admin","super_admin"), requirePermission("teachers.manage"), async(req,res,next)=>{
  const parsed=z.object({
    full_name:z.string().trim().min(2).max(150),
    email:z.string().trim().email().max(255),
    phone:z.string().trim().max(25).optional().nullable(),
    qualification:z.string().trim().max(500).optional().nullable(),
    subject:z.string().trim().max(100).optional().nullable(),
    joining_date:z.string().optional().nullable(),
    assignments:z.array(assignmentSchema).max(20).default([]),
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter valid teacher details."});
  const d=parsed.data, email=d.email.toLowerCase();
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const duplicate=await client.query("SELECT id FROM users WHERE lower(email)=$1 LIMIT 1",[email]);
    if(duplicate.rowCount){await client.query("ROLLBACK");return res.status(409).json({success:false,message:"This email already belongs to an account."});}
    const userId="TCH"+crypto.randomBytes(5).toString("hex").toUpperCase();
    const employeeNumber="EMP"+crypto.randomBytes(5).toString("hex").toUpperCase();
    const temporaryPassword=crypto.randomBytes(18).toString("base64url");
    const passwordHash=await bcrypt.hash(temporaryPassword,12);
    const user=await client.query(`INSERT INTO users(user_id,full_name,email,phone,role,status,password_hash,must_change_password,created_by)
      VALUES($1,$2,$3,$4,'teacher','active',$5,TRUE,$6) RETURNING id,user_id,full_name,email,role`,
      [userId,d.full_name,email,d.phone||null,passwordHash,req.user.id]);
    const teacher=await client.query(`INSERT INTO teachers(user_id,employee_number,qualification,subject,joining_date,status)
      VALUES($1,$2,$3,$4,$5,'active') RETURNING id,employee_number,qualification,subject,joining_date,status`,
      [user.rows[0].id,employeeNumber,d.qualification||null,d.subject||null,d.joining_date||null]);
    for(const assignment of d.assignments){
      if(assignment.section_id){
        const section=await client.query("SELECT id FROM sections WHERE id=$1 AND class_id=$2",[assignment.section_id,assignment.class_id]);
        if(!section.rowCount)throw Object.assign(new Error("Selected section does not belong to this class."),{status:400});
      }
      await client.query(`INSERT INTO teacher_class_assignments(teacher_id,class_id,section_id,subject,assigned_by)
        VALUES($1,$2,$3,$4,$5)`,[teacher.rows[0].id,assignment.class_id,assignment.section_id||null,assignment.subject,req.user.id]);
    }
    await client.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'teacher.created','teacher',$2,$3::jsonb)",
      [req.user.id,teacher.rows[0].id,JSON.stringify({employee_number:employeeNumber,login_id:userId,email,assignment_count:d.assignments.length})]);
    await client.query("COMMIT");
    res.status(201).json({success:true,teacher:{...teacher.rows[0],...user.rows[0]},credentials:{user_id:userId,temporary_password:temporaryPassword},warning:"Save these credentials securely. The temporary password is shown only once."});
  }catch(e){await client.query("ROLLBACK").catch(()=>{});if(e.status===400)return res.status(400).json({success:false,message:e.message});if(e.code==="23505")return res.status(409).json({success:false,message:"Teacher account already exists. Check email or employee number."});next(e);}
  finally{client.release();}
});

// Admin: assign a teacher to a class/section/subject.
router.post("/:teacherId/assignments", requireRole("admin","super_admin"), requirePermission("teachers.manage"), async(req,res,next)=>{
  const parsed=assignmentSchema.safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter a valid class, section and subject."});
  const d=parsed.data;
  try{
    const teacher=await pool.query("SELECT id FROM teachers WHERE id=$1 AND status='active'",[req.params.teacherId]);
    if(!teacher.rowCount)return res.status(404).json({success:false,message:"Active teacher not found."});
    if(d.section_id){const section=await pool.query("SELECT id FROM sections WHERE id=$1 AND class_id=$2",[d.section_id,d.class_id]);if(!section.rowCount)return res.status(400).json({success:false,message:"Selected section does not belong to this class."});}
    const saved=await pool.query(`INSERT INTO teacher_class_assignments(teacher_id,class_id,section_id,subject,assigned_by)
      VALUES($1,$2,$3,$4,$5) RETURNING *`,[req.params.teacherId,d.class_id,d.section_id||null,d.subject,req.user.id]);
    await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'teacher.assignment.created','teacher',$2,$3::jsonb)",
      [req.user.id,req.params.teacherId,JSON.stringify(d)]);
    res.status(201).json({success:true,assignment:saved.rows[0]});
  }catch(e){if(e.code==="23505")return res.status(409).json({success:false,message:"This teacher is already assigned to that class, section and subject."});next(e);}
});

router.delete("/:teacherId/assignments/:assignmentId", requireRole("admin","super_admin"), requirePermission("teachers.manage"), async(req,res,next)=>{
  try{
    const result=await pool.query("UPDATE teacher_class_assignments SET is_active=FALSE WHERE id=$1 AND teacher_id=$2 RETURNING id",[req.params.assignmentId,req.params.teacherId]);
    if(!result.rowCount)return res.status(404).json({success:false,message:"Assignment not found."});
    await pool.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'teacher.assignment.disabled','teacher',$2,$3::jsonb)",
      [req.user.id,req.params.teacherId,JSON.stringify({assignment_id:req.params.assignmentId})]);
    res.json({success:true,message:"Teacher assignment disabled."});
  }catch(e){next(e);}
});

// Teacher: own profile and assigned classes only.
router.get("/me", requireRole("teacher"), async(req,res,next)=>{
  try{
    const teacher=await getTeacher(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found. Contact the school administrator."});
    res.json({success:true,teacher:{...teacher,full_name:req.user.full_name,email:req.user.email,login_id:req.user.user_id}});
  }catch(e){next(e);}
});

router.get("/me/assignments", requireRole("teacher"), async(req,res,next)=>{
  try{
    const teacher=await getTeacher(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const result=await pool.query(`SELECT a.id,a.class_id,c.name AS class_name,a.section_id,s.name AS section_name,a.subject
      FROM teacher_class_assignments a JOIN classes c ON c.id=a.class_id
      LEFT JOIN sections s ON s.id=a.section_id
      WHERE a.teacher_id=$1 AND a.is_active=TRUE ORDER BY c.display_order,c.name,s.name,a.subject`,[teacher.id]);
    res.json({success:true,assignments:result.rows});
  }catch(e){next(e);}
});

// Teacher: view assigned-class attendance for a selected date.
router.get("/me/attendance", requireRole("teacher"), async(req,res,next)=>{
  try{
    const teacher=await getTeacher(req.user.id);
    if(!teacher)return res.status(404).json({success:false,message:"Teacher profile not found."});
    const classId=String(req.query.class_id||"");
    const sectionId=req.query.section_id?String(req.query.section_id):null;
    const date=String(req.query.date||new Date().toISOString().slice(0,10));
    if(!/^[0-9a-f-]{36}$/i.test(classId)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date))return res.status(400).json({success:false,message:"Select a valid class and date."});
    if(!await teacherHasAssignment(teacher.id,classId,sectionId,null))return res.status(403).json({success:false,message:"This class is not assigned to you."});
    const result=await pool.query(`SELECT st.id AS student_id,st.admission_number,st.roll_number,u.full_name,
      a.status,a.remarks FROM students st JOIN users u ON u.id=st.user_id
      LEFT JOIN attendance a ON a.student_id=st.id AND a.attendance_date=$3::date
      WHERE st.class_id=$1 AND ($2::uuid IS NULL OR st.section_id=$2) AND st.status='active'
      ORDER BY st.roll_number NULLS LAST,u.full_name`,[classId,sectionId,date]);
    res.set("Cache-Control","no-store");
    res.json({success:true,date,students:result.rows});
  }catch(e){next(e);}
});

// Teacher: mark attendance only for assigned class/section students.
router.post("/me/attendance", requireRole("teacher"), async(req,res,next)=>{
  const parsed=z.object({class_id:z.string().uuid(),section_id:z.string().uuid().optional().nullable(),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),records:z.array(z.object({student_id:z.string().uuid(),status:z.enum(["present","absent","late","leave"]),remarks:z.string().max(500).optional().nullable()})).min(1).max(300)}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter valid attendance details."});
  const d=parsed.data,client=await pool.connect();
  try{
    await client.query("BEGIN");
    const teacher=await getTeacher(req.user.id,client);
    if(!teacher||!await teacherHasAssignment(teacher.id,d.class_id,d.section_id,null,client)){await client.query("ROLLBACK");return res.status(403).json({success:false,message:"This class is not assigned to you."});}
    const seen=new Set();
    for(const item of d.records){
      if(seen.has(item.student_id)){await client.query("ROLLBACK");return res.status(400).json({success:false,message:"Duplicate student in attendance list."});}
      seen.add(item.student_id);
      const student=await client.query("SELECT id,class_id,section_id FROM students WHERE id=$1 AND status='active' FOR UPDATE",[item.student_id]);
      if(!student.rowCount||student.rows[0].class_id!==d.class_id||(d.section_id&&student.rows[0].section_id!==d.section_id)){await client.query("ROLLBACK");return res.status(403).json({success:false,message:"One or more students are outside your assigned class."});}
      await client.query(`INSERT INTO attendance(student_id,class_id,attendance_date,status,marked_by,remarks)
        VALUES($1,$2,$3::date,$4,$5,$6) ON CONFLICT(student_id,attendance_date) DO UPDATE
        SET status=EXCLUDED.status,marked_by=EXCLUDED.marked_by,remarks=EXCLUDED.remarks,class_id=EXCLUDED.class_id`,
        [item.student_id,d.class_id,d.date,item.status,req.user.id,item.remarks||null]);
    }
    await client.query("COMMIT");
    res.json({success:true,count:d.records.length,message:"Attendance saved."});
  }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});

// Teacher: enter or update marks only for assigned subject and class.
router.post("/me/results", requireRole("teacher"), async(req,res,next)=>{
  const parsed=z.object({
    class_id:z.string().uuid(),section_id:z.string().uuid().optional().nullable(),
    subject:z.string().trim().min(2).max(100),examination_name:z.string().trim().min(2).max(120),
    academic_year:z.string().trim().min(4).max(20),exam_date:z.string().optional().nullable(),
    records:z.array(z.object({student_id:z.string().uuid(),maximum_marks:z.coerce.number().positive().max(10000),obtained_marks:z.coerce.number().min(0).max(10000),remarks:z.string().max(1000).optional().nullable()})).min(1).max(300)
  }).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({success:false,message:"Enter valid examination and marks details."});
  const d=parsed.data;
  if(d.records.some(x=>x.obtained_marks>x.maximum_marks))return res.status(400).json({success:false,message:"Obtained marks cannot exceed maximum marks."});
  const client=await pool.connect();
  try{
    await client.query("BEGIN");
    const teacher=await getTeacher(req.user.id,client);
    if(!teacher||!await teacherHasAssignment(teacher.id,d.class_id,d.section_id,d.subject,client)){await client.query("ROLLBACK");return res.status(403).json({success:false,message:"This subject and class are not assigned to you."});}
    let exam=await client.query("SELECT id FROM examinations WHERE name=$1 AND academic_year=$2 AND class_id=$3 ORDER BY created_at DESC LIMIT 1",[d.examination_name,d.academic_year,d.class_id]);
    if(!exam.rowCount)exam=await client.query("INSERT INTO examinations(name,class_id,academic_year,exam_date) VALUES($1,$2,$3,$4) RETURNING id",[d.examination_name,d.class_id,d.academic_year,d.exam_date||null]);
    for(const item of d.records){
      const student=await client.query("SELECT id,class_id,section_id FROM students WHERE id=$1 AND status='active'",[item.student_id]);
      if(!student.rowCount||student.rows[0].class_id!==d.class_id||(d.section_id&&student.rows[0].section_id!==d.section_id)){await client.query("ROLLBACK");return res.status(403).json({success:false,message:"One or more students are outside your assigned class."});}
      await client.query(`INSERT INTO results(examination_id,student_id,subject,maximum_marks,obtained_marks,remarks,teacher_id)
        VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(examination_id,student_id,subject)
        DO UPDATE SET maximum_marks=EXCLUDED.maximum_marks,obtained_marks=EXCLUDED.obtained_marks,remarks=EXCLUDED.remarks,teacher_id=EXCLUDED.teacher_id`,
        [exam.rows[0].id,item.student_id,d.subject,item.maximum_marks,item.obtained_marks,item.remarks||null,teacher.id]);
    }
    await client.query("COMMIT");
    res.json({success:true,message:"Examination marks saved.",count:d.records.length});
  }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});

export default router;
