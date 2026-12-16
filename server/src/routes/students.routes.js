
import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";

import pool from "../config/db.js";
import {
  requireAuth,
  requireRole,
  requirePermission,
  requirePasswordChanged,
} from "../middleware/auth.middleware.js";

const router = Router();

router.use(requireAuth);

const studentSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(20).optional().nullable(),
  admission_number: z.string().trim().min(1).max(50),
  roll_number: z.string().trim().max(30).optional().nullable(),
  class_id: z.string().uuid().optional().nullable(),
  section_id: z.string().uuid().optional().nullable(),
  date_of_birth: z.string().optional().nullable(),
  gender: z.string().trim().max(20).optional().nullable(),
  address: z.string().trim().max(2000).optional().nullable(),
  admission_date: z.string().optional().nullable(),
  guardian_name: z.string().trim().max(150).optional().nullable(),
  guardian_phone: z.string().trim().max(20).optional().nullable(),
});

const statusSchema = z.object({
  status: z.enum(["active", "inactive", "transferred"]),
});

function generateCredentials() {
  return {
    userId: `STU${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
    temporaryPassword: crypto.randomBytes(18).toString("base64url"),
  };
}

// STUDENT: VIEW OWN PROFILE
router.get(
  "/me",
  requireRole("student"),
  requirePasswordChanged,
  async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT
            s.id AS student_record_id,
            s.admission_number,
            s.roll_number,
            s.date_of_birth,
            s.gender,
            s.address,
            s.admission_date,
            s.class_id,
            s.section_id,
            s.guardian_name,
            s.guardian_phone,
            s.status AS student_status,
            u.id AS user_id,
            u.user_id AS login_id,
            u.full_name,
            u.email,
            u.phone,
            (u.profile_photo_key IS NOT NULL) AS has_photo,
            c.name AS class_name,
            sec.name AS section_name
         FROM students s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN sections sec ON sec.id = s.section_id
         WHERE s.user_id = $1
         LIMIT 1`,
        [req.user.id]
      );

      if (!result.rows.length) {
        return res.status(404).json({
          success: false,
          message: "Student profile not found",
        });
      }

      res.json({
        success: true,
        student: result.rows[0],
      });
    } catch (error) {
      next(error);
    }
  }
);


 // STUDENT: VIEW ONLY THEIR OWN FEE LEDGER AND EXAM RESULTS
router.get("/me/records", requireRole("student"), requirePasswordChanged, async (req,res,next)=>{
  try {
    const own=await pool.query("SELECT id FROM students WHERE user_id=$1 LIMIT 1",[req.user.id]);
    if(!own.rows.length)return res.status(404).json({success:false,message:"Student profile not found"});
    const studentId=own.rows[0].id;
    const [summary,invoices,payments,results]=await Promise.all([
      pool.query("SELECT COALESCE(SUM(total_amount),0) AS total_fees,COALESCE(SUM(paid_amount),0) AS paid_fees,COALESCE(SUM(total_amount-paid_amount),0) AS pending_fees,COUNT(*) FILTER (WHERE status IN ('pending','partial'))::int AS pending_invoices FROM fee_invoices WHERE student_id=$1 AND status <> 'cancelled'",[studentId]),
      pool.query("SELECT id,invoice_number,total_amount,paid_amount,(total_amount-paid_amount) AS balance_amount,due_date,status,created_at FROM fee_invoices WHERE student_id=$1 AND status <> 'cancelled' ORDER BY created_at DESC",[studentId]),
      pool.query("SELECT p.id,p.amount,p.payment_method,p.transaction_reference,p.receipt_number,p.payment_date,p.notes,i.invoice_number FROM fee_payments p JOIN fee_invoices i ON i.id=p.invoice_id WHERE p.student_id=$1 ORDER BY p.payment_date DESC",[studentId]),
      pool.query("SELECT r.id,e.id AS examination_id,r.subject,r.maximum_marks,r.obtained_marks,r.remarks,e.name AS examination_name,e.academic_year,e.exam_date,ROUND(100.0*r.obtained_marks/NULLIF(r.maximum_marks,0),1) AS percentage FROM results r JOIN examinations e ON e.id=r.examination_id WHERE r.student_id=$1 ORDER BY e.exam_date DESC NULLS LAST,e.created_at DESC,r.subject",[studentId])
    ]);
    res.set("Cache-Control","no-store");
    res.json({success:true,records:{fees:{summary:summary.rows[0],invoices:invoices.rows,payments:payments.rows},results:results.rows}});
  } catch(error){next(error);}
});

// STUDENT: VIEW ONLY THEIR OWN ATTENDANCE HISTORY
router.get("/me/attendance", requireRole("student"), requirePasswordChanged, async (req,res,next)=>{
  try {
    const own=await pool.query("SELECT id FROM students WHERE user_id=$1 LIMIT 1",[req.user.id]);
    if(!own.rows.length)return res.status(404).json({success:false,message:"Student profile not found"});
    const studentId=own.rows[0].id;
    const today=new Date().toISOString().slice(0,10);
    const from=typeof req.query.from==="string"?req.query.from:`${today.slice(0,4)}-01-01`;
    const to=typeof req.query.to==="string"?req.query.to:today;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^[\d]{4}-\d{2}-\d{2}$/.test(to)||from>to)
      return res.status(400).json({success:false,message:"Select a valid attendance date range"});
    const [records,timingResult]=await Promise.all([
      pool.query("SELECT attendance_date,status,remarks FROM attendance WHERE student_id=$1 AND attendance_date BETWEEN $2::date AND $3::date ORDER BY attendance_date",[studentId,from,to]),
      pool.query("SELECT setting_value FROM school_settings WHERE setting_key='school_timing' LIMIT 1")
    ]);
    const timing=timingResult.rows[0]?.setting_value||{};
    const workingDays=Array.isArray(timing.working_days)&&timing.working_days.length?timing.working_days:["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
    const workingSet=new Set(workingDays);
    let totalWorkingDays=0;
    for(let d=new Date(`${from}T12:00:00`);d<=new Date(`${to}T12:00:00`);d.setDate(d.getDate()+1)){
      if(workingSet.has(d.toLocaleDateString("en-US",{weekday:"long"})))totalWorkingDays++;
    }
    const rows=records.rows.filter(r=>workingSet.has(new Date(String(r.attendance_date).slice(0,10)+"T12:00:00").toLocaleDateString("en-US",{weekday:"long"})));
    const present=rows.filter(r=>r.status==="present").length;
    const absent=rows.filter(r=>r.status==="absent").length;
    const late=rows.filter(r=>r.status==="late").length;
    const leave=rows.filter(r=>r.status==="leave").length;
    const marked=rows.length;
    const summary={
      total_days:marked,present_days:present,absent_days:absent,late_days:late,leave_days:leave,
      total_working_days:totalWorkingDays,unmarked_working_days:Math.max(0,totalWorkingDays-marked),
      attendance_percentage:marked?Number((100*(present+late)/marked).toFixed(1)):0
    };
    res.set("Cache-Control","no-store");
    res.json({success:true,range:{from,to},working_days:workingDays,attendance:{summary,records:rows}});
  }catch(error){next(error);}
});

// STUDENT: VIEW ONLY THEIR OWN CLASS / SECTION TIMETABLE
router.get("/me/timetable", requireRole("student"), requirePasswordChanged, async(req,res,next)=>{
  try {
    const own=await pool.query("SELECT class_id,section_id FROM students WHERE user_id=$1 LIMIT 1",[req.user.id]);
    if(!own.rows.length)return res.status(404).json({success:false,message:"Student profile not found"});
    const {class_id,section_id}=own.rows[0];
    if(!class_id)return res.json({success:true,timetable:[]});
    const result=await pool.query(`SELECT DISTINCT ON (t.day_of_week,t.period_number)
      t.id,t.day_of_week,t.period_number,t.subject,t.start_time,t.end_time,t.teacher_name,t.room,
      c.name AS class_name,s.name AS section_name
      FROM class_timetable t
      JOIN classes c ON c.id=t.class_id
      LEFT JOIN sections s ON s.id=t.section_id
      WHERE t.class_id=$1 AND (t.section_id IS NULL OR t.section_id=$2)
      ORDER BY t.day_of_week,t.period_number,(t.section_id IS NOT NULL) DESC`,[class_id,section_id]);
    const order={Monday:1,Tuesday:2,Wednesday:3,Thursday:4,Friday:5,Saturday:6,Sunday:7};
    result.rows.sort((a,b)=>(order[a.day_of_week]||8)-(order[b.day_of_week]||8)||a.period_number-b.period_number);
    res.set("Cache-Control","no-store");
    res.json({success:true,timetable:result.rows});
  } catch(error){next(error);}
});

// ADMIN / SUPER ADMIN: VIEW STUDENTS
router.get(
  "/",
  requireRole("super_admin", "admin"),
  requirePasswordChanged,
  requirePermission("students.view"),
  async (req, res, next) => {
    try {
      const result = await pool.query(
        `SELECT
            s.id,
            s.admission_number,
            s.roll_number,
            s.date_of_birth,
            s.gender,
            s.admission_date,
            s.class_id,
            s.section_id,
            s.address,
            s.guardian_name,
            s.guardian_phone,
            COALESCE(s.status,'active') AS status,
            u.user_id AS login_id,
            u.full_name,
            u.email,
            u.phone,
            c.name AS class_name,
            sec.name AS section_name
         FROM students s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN sections sec ON sec.id = s.section_id
         ORDER BY s.created_at DESC`
      );

      res.json({
        success: true,
        count: result.rows.length,
        students: result.rows,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ADMIN / SUPER ADMIN: CREATE STUDENT LOGIN AND ADMISSION RECORD
router.post(
  "/",
  requireRole("super_admin", "admin"),
  requirePasswordChanged,
  requirePermission("students.manage"),
  async (req, res, next) => {
    const validation = studentSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid student details",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    const data = validation.data;
    const email = data.email.toLowerCase();

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Check duplicate email.
      const existingEmail = await client.query(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
        [email]
      );

      if (existingEmail.rows.length) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "This email already belongs to an account.",
        });
      }

      // Check duplicate admission number.
      const existingAdmission = await client.query(
        "SELECT id FROM students WHERE admission_number = $1 LIMIT 1",
        [data.admission_number]
      );

      if (existingAdmission.rows.length) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Admission number already exists.",
        });
      }

      // Validate class.
      if (data.class_id) {
        const classResult = await client.query(
          "SELECT id FROM classes WHERE id = $1",
          [data.class_id]
        );

        if (!classResult.rows.length) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Selected class does not exist.",
          });
        }
      }

      // Validate section and its class.
      if (data.section_id) {
        if (!data.class_id) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Select a class before assigning a section.",
          });
        }

        const sectionResult = await client.query(
          `SELECT id FROM sections
           WHERE id = $1 AND class_id = $2`,
          [data.section_id, data.class_id]
        );

        if (!sectionResult.rows.length) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Selected section does not belong to this class.",
          });
        }
      }

      const { userId, temporaryPassword } = generateCredentials();
      const passwordHash = await bcrypt.hash(temporaryPassword, 12);

      // Create login account.
      const userResult = await client.query(
        `INSERT INTO users (
            user_id,
            full_name,
            email,
            phone,
            role,
            status,
            password_hash,
            must_change_password,
            created_by
         )
         VALUES ($1, $2, $3, $4, 'student', 'active', $5, TRUE, $6)
         RETURNING id`,
        [
          userId,
          data.full_name,
          email,
          data.phone || null,
          passwordHash,
          req.user.id,
        ]
      );

      const newUserId = userResult.rows[0].id;

      // Create student admission record.
      const studentResult = await client.query(
        `INSERT INTO students (
            user_id,
            admission_number,
            roll_number,
            class_id,
            section_id,
            date_of_birth,
            gender,
            address,
            admission_date,
            guardian_name,
            guardian_phone,
            status
         )
         VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, COALESCE($9::date, CURRENT_DATE),
            $10, $11, 'active'
         )
         RETURNING id, admission_number`,
        [
          newUserId,
          data.admission_number,
          data.roll_number || null,
          data.class_id || null,
          data.section_id || null,
          data.date_of_birth || null,
          data.gender || null,
          data.address || null,
          data.admission_date || null,
          data.guardian_name || null,
          data.guardian_phone || null,
        ]
      );

      // Record activity without storing the temporary password.
      await client.query(
        `INSERT INTO audit_logs (
            actor_id,
            action,
            entity_type,
            entity_id,
            details
         )
         VALUES ($1, 'STUDENT_CREATED', 'student', $2, $3::jsonb)`,
        [
          req.user.id,
          studentResult.rows[0].id,
          JSON.stringify({
            admission_number: data.admission_number,
            login_id: userId,
          }),
        ]
      );

      await client.query("COMMIT");

      res.status(201).json({
        success: true,
        message: "Student account created successfully.",
        student: {
          id: studentResult.rows[0].id,
          admission_number: studentResult.rows[0].admission_number,
          full_name: data.full_name,
          email,
        },
        credentials: {
          user_id: userId,
          temporary_password: temporaryPassword,
          must_change_password: true,
        },
        warning: "Save these credentials securely. The temporary password is shown only once.",
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      next(error);
    } finally {
      client.release();
    }
  }
);

// ADMIN / SUPER ADMIN: UPDATE STUDENT DETAILS
router.put("/:id", requireRole("super_admin","admin"), requirePasswordChanged, requirePermission("students.manage"), async(req,res,next)=>{
  const validation=studentSchema.safeParse(req.body);
  if(!validation.success)return res.status(400).json({success:false,message:"Invalid student details"});
  const d=validation.data, client=await pool.connect();
  try{
    await client.query("BEGIN");
    if(d.class_id){const classCheck=await client.query("SELECT id FROM classes WHERE id=$1",[d.class_id]);if(!classCheck.rows.length){await client.query("ROLLBACK");return res.status(400).json({success:false,message:"Selected class does not exist."});}}
    if(d.section_id){if(!d.class_id){await client.query("ROLLBACK");return res.status(400).json({success:false,message:"Select a class before assigning a section."});}const sectionCheck=await client.query("SELECT id FROM sections WHERE id=$1 AND class_id=$2",[d.section_id,d.class_id]);if(!sectionCheck.rows.length){await client.query("ROLLBACK");return res.status(400).json({success:false,message:"Selected section does not belong to this class."});}}
    const current=await client.query("SELECT user_id FROM students WHERE id=$1 FOR UPDATE",[req.params.id]);
    if(!current.rows.length){await client.query("ROLLBACK");return res.status(404).json({success:false,message:"Student not found"});}
    const userId=current.rows[0].user_id;
    const duplicate=await client.query("SELECT id FROM users WHERE LOWER(email)=LOWER($1) AND id<>$2",[d.email,userId]);
    if(duplicate.rows.length){await client.query("ROLLBACK");return res.status(409).json({success:false,message:"Email already belongs to another account"});}
    await client.query("UPDATE users SET full_name=$1,email=$2,phone=$3,updated_at=NOW() WHERE id=$4",[d.full_name,d.email.toLowerCase(),d.phone||null,userId]);
    await client.query(`UPDATE students SET admission_number=$1,roll_number=$2,class_id=$3,section_id=$4,date_of_birth=$5,gender=$6,address=$7,admission_date=$8,guardian_name=$9,guardian_phone=$10 WHERE id=$11`,[d.admission_number,d.roll_number||null,d.class_id||null,d.section_id||null,d.date_of_birth||null,d.gender||null,d.address||null,d.admission_date||null,d.guardian_name||null,d.guardian_phone||null,req.params.id]);
    await client.query("INSERT INTO audit_logs(actor_id,action,entity_type,entity_id,details) VALUES($1,'STUDENT_UPDATED','student',$2,$3::jsonb)",[req.user.id,req.params.id,JSON.stringify({admission_number:d.admission_number})]);
    await client.query("COMMIT");res.json({success:true,message:"Student details updated"});
  }catch(e){await client.query("ROLLBACK").catch(()=>{});next(e);}finally{client.release();}
});

// ADMIN / SUPER ADMIN: CLASS AND SECTION OPTIONS FOR STUDENT ADMISSION
router.get(
  "/meta/classes",
  requireRole("super_admin", "admin"),
  requirePasswordChanged,
  requirePermission("students.view"),
  async (req, res, next) => {
    try {
      await pool.query("INSERT INTO sections (class_id, name) SELECT id, 'A' FROM classes ON CONFLICT (class_id, name) DO NOTHING");
      const result = await pool.query(
        `SELECT c.id, c.name,
                COALESCE(
                  json_agg(json_build_object('id', sec.id, 'name', sec.name))
                  FILTER (WHERE sec.id IS NOT NULL),
                  '[]'::json
                ) AS sections
         FROM classes c
         LEFT JOIN sections sec ON sec.class_id = c.id
         GROUP BY c.id, c.name, c.display_order
         ORDER BY c.display_order, c.name`
      );
      res.json({ success: true, classes: result.rows });
    } catch (error) {
      next(error);
    }
  }
);

// ADMIN / SUPER ADMIN: COMPLETE STUDENT PROFILE WITH ACADEMIC, ATTENDANCE AND FEE SUMMARY
router.get(
  "/:id/profile",
  requireRole("super_admin", "admin"),
  requirePasswordChanged,
  requirePermission("students.view"),
  async (req, res, next) => {
    try {
      let access = { attendance: req.user.role === "super_admin", fees: req.user.role === "super_admin", results: req.user.role === "super_admin" };
      if (req.user.role === "admin") {
        const permissions = await pool.query(
          `SELECT permission_key, granted FROM admin_permissions
           WHERE user_id = $1 AND permission_key = ANY($2::text[])`,
          [req.user.id, ["attendance.view", "fees.view", "results.manage"]]
        );
        for (const permission of permissions.rows) {
          if (permission.permission_key === "attendance.view") access.attendance = permission.granted;
          if (permission.permission_key === "fees.view") access.fees = permission.granted;
          if (permission.permission_key === "results.manage") access.results = permission.granted;
        }
      }

      const profileResult = await pool.query(
        `SELECT
            s.id, s.admission_number, s.roll_number, s.date_of_birth,
            s.gender, s.address, s.admission_date, s.guardian_name,
            s.guardian_phone, s.status, s.created_at,
            u.user_id AS login_id, u.full_name, u.email, u.phone,
            u.status AS account_status,
            (u.profile_photo_key IS NOT NULL) AS has_photo,
            c.name AS class_name, sec.name AS section_name
         FROM students s
         JOIN users u ON u.id = s.user_id
         LEFT JOIN classes c ON c.id = s.class_id
         LEFT JOIN sections sec ON sec.id = s.section_id
         WHERE s.id = $1
         LIMIT 1`,
        [req.params.id]
      );

      if (!profileResult.rows.length) {
        return res.status(404).json({ success: false, message: "Student not found." });
      }

      const [attendanceResult, feeResult, invoicesResult, resultsResult] = await Promise.all([
        access.attendance ? pool.query(
          `SELECT
              COUNT(*)::int AS total_days,
              COUNT(*) FILTER (WHERE status = 'present')::int AS present_days,
              COUNT(*) FILTER (WHERE status = 'absent')::int AS absent_days,
              COUNT(*) FILTER (WHERE status = 'late')::int AS late_days,
              COUNT(*) FILTER (WHERE status = 'leave')::int AS leave_days,
              COALESCE(ROUND(
                100.0 * COUNT(*) FILTER (WHERE status IN ('present','late'))
                / NULLIF(COUNT(*), 0), 1
              ), 0) AS attendance_percentage
           FROM attendance WHERE student_id = $1`,
          [req.params.id]
        ) : Promise.resolve({ rows: [{ total_days: 0, present_days: 0, absent_days: 0, late_days: 0, leave_days: 0, attendance_percentage: 0 }] }),
        access.fees ? pool.query(
          `SELECT
              COALESCE(SUM(total_amount), 0) AS total_fees,
              COALESCE(SUM(paid_amount), 0) AS paid_fees,
              COALESCE(SUM(total_amount - paid_amount), 0) AS balance_fees,
              COUNT(*) FILTER (WHERE status IN ('pending','partial'))::int AS pending_invoices
           FROM fee_invoices WHERE student_id = $1 AND status <> 'cancelled'`,
          [req.params.id]
        ) : Promise.resolve({ rows: [{ total_fees: 0, paid_fees: 0, balance_fees: 0, pending_invoices: 0 }] }),
        access.fees ? pool.query(
          `SELECT id, invoice_number, total_amount, paid_amount,
                  (total_amount - paid_amount) AS balance_amount,
                  due_date, status, created_at
           FROM fee_invoices WHERE student_id = $1
           ORDER BY created_at DESC LIMIT 10`,
          [req.params.id]
        ) : Promise.resolve({ rows: [] }),
        access.results ? pool.query(
          `SELECT r.subject, r.maximum_marks, r.obtained_marks, r.remarks,
                  e.name AS examination_name, e.academic_year, e.exam_date,
                  ROUND(100.0 * r.obtained_marks / NULLIF(r.maximum_marks, 0), 1) AS percentage
           FROM results r
           JOIN examinations e ON e.id = r.examination_id
           WHERE r.student_id = $1
           ORDER BY e.exam_date DESC NULLS LAST, e.created_at DESC
           LIMIT 20`,
          [req.params.id]
        ) : Promise.resolve({ rows: [] })
      ]);

      const recentAttendance = access.attendance ? await pool.query(
        `SELECT attendance_date, status, remarks
         FROM attendance WHERE student_id = $1
         ORDER BY attendance_date DESC LIMIT 15`,
        [req.params.id]
      ) : { rows: [] };

      res.json({
        success: true,
        student: profileResult.rows[0],
        access,
        attendance: { summary: attendanceResult.rows[0], recent: recentAttendance.rows },
        fees: { summary: feeResult.rows[0], invoices: invoicesResult.rows },
        results: resultsResult.rows,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ADMIN / SUPER ADMIN: CHANGE STUDENT STATUS
router.patch(
  "/:id/status",
  requireRole("super_admin", "admin"),
  requirePasswordChanged,
  requirePermission("students.manage"),
  async (req, res, next) => {
    const validation = statusSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Status must be active, inactive or transferred.",
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const studentResult = await client.query(
        `SELECT id, user_id
         FROM students
         WHERE id = $1
         FOR UPDATE`,
        [req.params.id]
      );

      if (!studentResult.rows.length) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Student not found.",
        });
      }

      const student = studentResult.rows[0];
      const { status } = validation.data;

      await client.query(
        "UPDATE students SET status = $1 WHERE id = $2",
        [status, student.id]
      );

      // Inactive/transferred students cannot log in.
      const accountStatus = status === "active" ? "active" : "inactive";

      await client.query(
        "UPDATE users SET status = $1, updated_at = NOW() WHERE id = $2",
        [accountStatus, student.user_id]
      );

      if (accountStatus !== "active") {
        await client.query(
          `UPDATE user_sessions
           SET revoked_at = NOW()
           WHERE user_id = $1 AND revoked_at IS NULL`,
          [student.user_id]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (
            actor_id, action, entity_type, entity_id, details
         )
         VALUES ($1, 'STUDENT_STATUS_UPDATED', 'student', $2, $3::jsonb)`,
        [
          req.user.id,
          student.id,
          JSON.stringify({ status }),
        ]
      );

      await client.query("COMMIT");

      res.json({
        success: true,
        message: "Student status updated successfully.",
        status,
      });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      next(error);
    } finally {
      client.release();
    }
  }
);

export default router;
