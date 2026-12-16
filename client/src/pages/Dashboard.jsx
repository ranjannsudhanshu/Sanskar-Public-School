
import { useEffect, useLayoutEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ShieldCheck,
  BookOpen,
  UserCircle,
  LogOut,
  RefreshCw,
  Menu,
  X,
  AlertCircle,
  School,
  ClipboardList,
  CalendarDays,
  Mail,
  Images,
  MapPin,
  CalendarCheck,
  UserCheck,
  UserX,
  ClipboardCheck,
  Clock3,
  Phone,
  AtSign,
  BadgeCheck,
  Wallet,
  Bell,
  BarChart3
} from "lucide-react";
import api from "../lib/api";
import "./Dashboard.css";
import Admissions from "./Admissions";
import Messages from "./Messages";
import WebsitePhotos from "./WebsitePhotos";
import StaffManagement from "./StaffManagement";
import AdminManagement from "./AdminManagement";
import StudentManagement from "./StudentManagement";
import SchoolOperations from "./SchoolOperations";
import StudentRecords from "./StudentRecords";
import StudentReportCenter from "./StudentReportCenter";
import ExamResultsManagement from "./ExamResultsManagement";
import AttendanceManagement from "./AttendanceManagement";
import Reports from "./Reports";
import ProfilePhotos from "./ProfilePhotos";
import PrivatePhoto from "../components/PrivatePhoto";
import TeacherPortal from "./TeacherPortal";
import TeacherManagement from "./TeacherManagement";
import StudentHomework from "./StudentHomework";

function Dashboard({ user, onLogout }) {
  const [activeTab, setActiveTab] = useState(user?.role === "teacher" ? "teacher-workspace" : "overview");
  const [students, setStudents] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [studentRecords, setStudentRecords] = useState({ fees: { summary: {}, invoices: [], payments: [] }, results: [] });
  const [studentAttendance, setStudentAttendance] = useState({ summary: {}, records: [] });
  const [studentNotices, setStudentNotices] = useState([]);
  const [studentTimetable, setStudentTimetable] = useState([]);
  const [schoolLogo, setSchoolLogo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // Reset every possible scroll container before and after changing dashboard sections.
  const resetDashboardScroll = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    document.querySelectorAll(".dash-content, .dash-main, .school-dashboard").forEach((node) => {
      node.scrollTop = 0;
      node.scrollLeft = 0;
    });
  };

  const navigateToTab = (tab) => {
    resetDashboardScroll();
    setActiveTab(tab);
    requestAnimationFrame(resetDashboardScroll);
  };

  useLayoutEffect(() => {
    resetDashboardScroll();
  }, [activeTab]);

  const role = user?.role || "student";
  const isSuperAdmin = role === "super_admin";
  const isAdmin = role === "admin";
  const isStudent = role === "student";
  const isTeacher = role === "teacher";

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    try {
  if (isTeacher) {
    navigation.push({ id: "teacher-workspace", label: "Teacher Workspace", icon: BookOpen });
  }

  if (isTeacher) {
    navigation.push({ id: "teacher-workspace", label: "Teacher Workspace", icon: BookOpen });
  }

  if (isStudent) {
        const [profileResponse, recordsResponse] = await Promise.all([api.get("/students/me"), api.get("/students/me/records")]);
        const data = profileResponse.data;
        setStudentProfile(data.student || data.profile || data.data || data);
        setStudentRecords(recordsResponse.data.records || { fees: { summary: {}, invoices: [], payments: [] }, results: [] });
        const extras = await Promise.allSettled([api.get("/students/me/attendance"), api.get("/school-management/public/notices"), api.get("/students/me/timetable")]);
        setStudentAttendance(extras[0].status === "fulfilled" ? extras[0].value.data.attendance || { summary: {}, records: [] } : { summary: {}, records: [] });
        setStudentNotices(extras[1].status === "fulfilled" ? extras[1].value.data.notices || [] : []);
        setStudentTimetable(extras[2].status === "fulfilled" ? extras[2].value.data.timetable || [] : []);
      }

      if (isAdmin || isSuperAdmin) {
        const requests = [api.get("/students")];

        if (isSuperAdmin) {
          requests.push(api.get("/admins"));
        }

        const responses = await Promise.allSettled(requests);

        if (responses[0].status === "fulfilled") {
          const data = responses[0].value.data;
          setStudents(data.students || data.data || []);
        } else {
          setStudents([]);
          setError(
            responses[0].reason?.response?.data?.message ||
            "Unable to load student records. Check your permissions."
          );
        }

        if (isSuperAdmin && responses[1].status === "fulfilled") {
          const data = responses[1].value.data;
          setAdmins(data.admins || data.data || []);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Dashboard data could not be loaded. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [role]);

  useEffect(() => {
    let active = true;
    api.get("/website-media/public").then((response) => { if (active) setSchoolLogo(response.data.media?.school_logo?.image_url || ""); }).catch(() => { if (active) setSchoolLogo(""); });
    return () => { active = false; };
  }, []);

  const navigation = [
    { id: "overview", label: "Overview", icon: LayoutDashboard }
  ];

  if (isSuperAdmin) {
    navigation.push(
      { id: "admins", label: "Admin Management", icon: ShieldCheck },
      { id: "profile-photos", label: "Profile Photos", icon: UserCircle },
      { id: "students", label: "Students", icon: GraduationCap },
      { id: "admissions", label: "Admissions", icon: ClipboardList },
      { id: "messages", label: "Messages", icon: Mail },
      { id: "website-photos", label: "Website Photos", icon: Images },
      { id: "fees", label: "Fee Management", icon: Wallet },
      { id: "results", label: "Exam Results", icon: ClipboardCheck },
      { id: "notices", label: "Notices", icon: Bell },
      { id: "attendance", label: "Attendance", icon: CalendarCheck },
      { id: "school-timing", label: "School Timing", icon: Clock3 },
      { id: "timetable", label: "Class Timetable", icon: CalendarDays },
      { id: "staff-management", label: "Staff Management", icon: Users },
      { id: "teacher-management", label: "Teacher Management", icon: UserCheck }
    );
  }

  if (isAdmin) {
    navigation.push(
      { id: "students", label: "Students", icon: GraduationCap },
      { id: "admissions", label: "Admissions", icon: ClipboardList },
      { id: "messages", label: "Messages", icon: Mail },
      { id: "website-photos", label: "Website Photos", icon: Images },
      { id: "fees", label: "Fee Management", icon: Wallet },
      { id: "results", label: "Exam Results", icon: ClipboardCheck },
      { id: "notices", label: "Notices", icon: Bell },
      { id: "attendance", label: "Attendance", icon: CalendarCheck },
      { id: "school-timing", label: "School Timing", icon: Clock3 },
      { id: "timetable", label: "Class Timetable", icon: CalendarDays },
      { id: "teacher-management", label: "Teacher Management", icon: UserCheck }
    );
  }

  if (isAdmin || isSuperAdmin) navigation.push({ id: "reports", label: "Reports & Audit", icon: BarChart3 });

  if (isTeacher) {
    navigation.push({ id: "teacher-workspace", label: "Teacher Workspace", icon: BookOpen });
  }

  if (isStudent) {
    navigation.push(
      { id: "profile", label: "My Profile", icon: UserCircle },
      { id: "attendance", label: "My Attendance", icon: CalendarDays },
      { id: "fees", label: "My Fees", icon: Wallet },
      { id: "results", label: "My Results", icon: ClipboardCheck },
      { id: "timetable", label: "My Timetable", icon: CalendarDays },
      { id: "notices", label: "School Notices", icon: Bell },
      { id: "homework", label: "Homework", icon: BookOpen }
    );
  }

  const displayName = user?.full_name || user?.name || "User";

  const StatCard = ({ title, value, icon: Icon, description }) => (
    <div className="dash-stat-card">
      <div className="dash-stat-top">
        <div>
          <span>{title}</span>
          <h2>{value}</h2>
        </div>
        <div className="dash-stat-icon">
          <Icon size={23} />
        </div>
      </div>
      <p>{description}</p>
    </div>
  );

  const renderOverview = () => {
    if (isStudent) {
      return (
        <>
          <div className="dash-welcome">
            <div>
              <span className="dash-eyebrow">STUDENT PORTAL</span>
              <h2>Welcome, {displayName}!</h2>
              <p>Your personal school dashboard.</p>
            </div>
            <PrivatePhoto endpoint="/profile-photos/me" name={displayName} className="dash-welcome-photo" />
          </div>

          <div className="dash-stats">
            <StatCard title="Admission Number" value={studentProfile?.admission_number || "—"} icon={BadgeCheck} description="Your school admission ID" />
            <StatCard title="Class & Section" value={[studentProfile?.class_name, studentProfile?.section_name].filter(Boolean).join(" / ") || "Not assigned"} icon={BookOpen} description="Your current academic placement" />
            <StatCard title="Account Status" value={studentProfile?.student_status || "Active"} icon={UserCheck} description="Your student account status" />
          </div>
          <div className="dash-panel student-academic-strip">
            <div><span>Roll Number</span><strong>{studentProfile?.roll_number || "Not assigned"}</strong></div>
            <div><span>Admission Date</span><strong>{studentProfile?.admission_date ? new Date(studentProfile.admission_date).toLocaleDateString("en-IN") : "Not available"}</strong></div>
            <div><span>Guardian</span><strong>{studentProfile?.guardian_name || "Not provided"}</strong></div>
            <div><span>Guardian Contact</span><strong>{studentProfile?.guardian_phone || "Not provided"}</strong></div>
          </div>

          <div className="dash-panel">
            <div className="dash-panel-heading">
              <div>
                <h3><ClipboardList size={20} /> Student Information</h3>
                <p>Your admission and academic identity details.</p>
              </div>
              <button className="dash-refresh" onClick={() => navigateToTab("profile")}>
                <UserCircle size={16} /> View Full Profile
              </button>
            </div>
            {studentProfile ? (
              <div className="dash-profile-grid">
                <ProfileField label="Student Name" value={studentProfile.full_name || studentProfile.name} />
                <ProfileField label="Admission Number" value={studentProfile.admission_number} />
                <ProfileField label="Roll Number" value={studentProfile.roll_number} />
                <ProfileField label="Class" value={studentProfile.class_name} />
                <ProfileField label="Section" value={studentProfile.section_name} />
                <ProfileField label="Admission Date" value={studentProfile.admission_date} />
              </div>
            ) : (
              <p className="dash-muted">Your student profile is not available yet.</p>
            )}
          </div>

          {studentProfile && (
            <div className="dash-panel">
              <h3><UserCircle size={20} /> Contact & Guardian Details</h3>
              <div className="dash-profile-grid">
                <ProfileField label="Student Email" value={studentProfile.email} />
                <ProfileField label="Student Phone" value={studentProfile.phone} />
                <ProfileField label="Parent / Guardian" value={studentProfile.guardian_name} />
                <ProfileField label="Guardian Phone" value={studentProfile.guardian_phone} />
                <ProfileField label="Date of Birth" value={studentProfile.date_of_birth} />
                <ProfileField label="Gender" value={studentProfile.gender} />
              </div>
              <div className="dash-profile-address">
                <MapPin size={18} />
                <div><span>Home Address</span><strong>{studentProfile.address || "Not provided"}</strong></div>
              </div>
            </div>
          )}
        </>
      );
    }

    return (
      <>
        <div className="dash-welcome">
          <div>
            <span className="dash-eyebrow">
              {isSuperAdmin ? "SUPER ADMIN CONTROL PANEL" : "SCHOOL ADMINISTRATION"}
            </span>
            <h2>Welcome, {displayName}!</h2>
            <p>Manage school information from your dashboard.</p>
          </div>
          <PrivatePhoto endpoint="/profile-photos/me" name={displayName} className="dash-welcome-photo" />
        </div>

        <div className="dash-stats">
          <StatCard title="Total Students" value={students.length} icon={GraduationCap} description="Registered student records" />
          <StatCard title="Active Students" value={students.filter(x => (x.status || "active") === "active").length} icon={UserCheck} description="Accounts currently marked active" />
          <StatCard title="Inactive Students" value={students.filter(x => x.status === "inactive").length} icon={UserX} description="Deactivated student records" />
          <StatCard title="Transferred Students" value={students.filter(x => x.status === "transferred").length} icon={UserX} description="Students marked as transferred" />
          {isSuperAdmin && <StatCard title="Total Admins" value={admins.length} icon={ShieldCheck} description="Administrator accounts" />}
          <StatCard title="Class Not Assigned" value={students.filter(x => !x.class_name).length} icon={School} description="Students without a class allocation" />
          <StatCard title="Your Access" value={isSuperAdmin ? "Super Admin" : "Admin"} icon={UserCircle} description="Your account access level" />
        </div>
        <div className="dash-panel">
          <div className="dash-panel-heading"><div><h3><Clock3 size={20}/> Recent Student Admissions</h3><p>Latest student records available in the school system.</p></div><button className="dash-refresh" onClick={() => navigateToTab("students")}><GraduationCap size={16}/> View All Students</button></div>
          {students.length ? <div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Student</th><th>Admission No.</th><th>Class / Section</th><th>Admission Date</th><th>Status</th></tr></thead><tbody>{[...students].sort((a,b)=>new Date(b.admission_date||0)-new Date(a.admission_date||0)).slice(0,6).map(st=><tr key={st.id}><td>{st.full_name||"—"}</td><td>{st.admission_number||"—"}</td><td>{[st.class_name,st.section_name].filter(Boolean).join(" / ")||"Not assigned"}</td><td>{st.admission_date?new Date(st.admission_date).toLocaleDateString("en-IN"):"—"}</td><td><span className={`dash-status ${st.status||"active"}`}>{st.status||"active"}</span></td></tr>)}</tbody></table></div> : <p className="dash-muted">No student records are available yet.</p>}
        </div>

        <div className="dash-panel">
          <h3><LayoutDashboard size={20} /> School Management Quick Access</h3>
          <div className="dash-quick-grid">
            {isSuperAdmin && <button onClick={() => navigateToTab("admins")}><ShieldCheck/><span>Admin Accounts & Permissions</span></button>}
            <button onClick={() => navigateToTab("students")}><GraduationCap/><span>Student Records & Profiles</span></button>
            <button onClick={() => navigateToTab("admissions")}><ClipboardList/><span>Admission Enquiries</span></button>
            <button onClick={() => navigateToTab("messages")}><Mail/><span>Parent & Public Messages</span></button>
            <button onClick={() => navigateToTab("website-photos")}><Images/><span>Website Photos</span></button>
            <button onClick={() => navigateToTab("fees")}><Wallet/><span>Fee Management</span></button>
            <button onClick={() => navigateToTab("results")}><ClipboardCheck/><span>Exam Results</span></button>
            <button onClick={() => navigateToTab("notices")}><Bell/><span>School Notices</span></button>
            <button onClick={() => navigateToTab("school-timing")}><Clock3/><span>School Timing</span></button>
            {isSuperAdmin && <button onClick={() => navigateToTab("staff-management")}><Users/><span>Staff Directory</span></button>}
          </div>
        </div>
      </>
    );
  };

  const renderStudents = () => (
    <div className="dash-panel">
      <div className="dash-panel-heading">
        <div>
          <h3><GraduationCap size={21} /> Student Records</h3>
          <p>Student information registered in the school ERP.</p>
        </div>
        <button className="dash-refresh" onClick={loadDashboard}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {students.length === 0 ? (
        <div className="dash-empty">
          <Users size={35} />
          <h4>No student records found</h4>
          <p>Student records will appear here when available.</p>
        </div>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Admission No.</th>
                <th>Student Name</th>
                <th>Class</th>
                <th>Section</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td>{student.admission_number || "—"}</td>
                  <td>{student.full_name || student.name || "—"}</td>
                  <td>{student.class_name || "—"}</td>
                  <td>{student.section_name || "—"}</td>
                  <td>
                    <span className={`dash-status ${student.status || "active"}`}>
                      {student.status || "active"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderAdmins = () => (
    <div className="dash-panel">
      <div className="dash-panel-heading">
        <div>
          <h3><ShieldCheck size={21} /> Admin Management</h3>
          <p>Administrator accounts managed by Super Admin.</p>
        </div>
        <button className="dash-refresh" onClick={loadDashboard}>
          <RefreshCw size={16} /> Refresh
        </button>
      </div>

      {admins.length === 0 ? (
        <div className="dash-empty">
          <ShieldCheck size={35} />
          <h4>No additional admins found</h4>
          <p>Administrator accounts will appear here.</p>
        </div>
      ) : (
        <div className="dash-table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>User ID</th>
                <th>Email</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((admin) => (
                <tr key={admin.id}>
                  <td>{admin.full_name || "—"}</td>
                  <td>{admin.user_id || "—"}</td>
                  <td>{admin.email || "—"}</td>
                  <td>
                    <span className={`dash-status ${admin.status || "active"}`}>
                      {admin.status || "active"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const renderProfile = () => (
    <div className="dash-panel">
      <h3><UserCircle size={21} /> My Student Profile</h3>
      {studentProfile ? (
        <>
          <div className="dash-profile-banner"><PrivatePhoto endpoint="/profile-photos/me" name={studentProfile.full_name || studentProfile.name || "Student"} className="dash-profile-avatar" /><div><span>STUDENT IDENTITY</span><h2>{studentProfile.full_name || studentProfile.name}</h2><p>{studentProfile.admission_number || "Admission number pending"} · {studentProfile.student_status || "Active"}</p></div></div>
          <h4 className="dash-profile-section-title"><GraduationCap size={18}/> Academic & Admission Information</h4>
          <div className="dash-profile-grid">
            <ProfileField label="Admission Number" value={studentProfile.admission_number} />
            <ProfileField label="Roll Number" value={studentProfile.roll_number} />
            <ProfileField label="Class" value={studentProfile.class_name} />
            <ProfileField label="Section" value={studentProfile.section_name} />
            <ProfileField label="Admission Date" value={studentProfile.admission_date ? new Date(studentProfile.admission_date).toLocaleDateString("en-IN") : null} />
            <ProfileField label="Student Status" value={studentProfile.student_status} />
          </div>
          <h4 className="dash-profile-section-title"><UserCircle size={18}/> Personal & Contact Information</h4>
          <div className="dash-profile-grid">
            <ProfileField label="Date of Birth" value={studentProfile.date_of_birth ? new Date(studentProfile.date_of_birth).toLocaleDateString("en-IN") : null} />
            <ProfileField label="Gender" value={studentProfile.gender} />
            <ProfileField label="Student Email" value={studentProfile.email} />
            <ProfileField label="Student Phone" value={studentProfile.phone} />
            <ProfileField label="Guardian Name" value={studentProfile.guardian_name} />
            <ProfileField label="Guardian Phone" value={studentProfile.guardian_phone} />
            <ProfileField label="Home Address" value={studentProfile.address} />
          </div>
        </>
      ) : (
        <p className="dash-muted">Profile information is not available.</p>
      )}
    </div>
  );

  return (
    <div className="school-dashboard">
      <aside className={`dash-sidebar ${menuOpen ? "open" : ""}`}>
        <div className="dash-brand">
          <div className={"dash-brand-icon " + (schoolLogo ? "has-school-logo" : "")}>{schoolLogo ? <img src={schoolLogo} alt="Sanskar Public School logo" /> : <GraduationCap size={28} />}</div>
          <div>
            <strong>SANSKAR</strong>
            <span>PUBLIC SCHOOL</span>
          </div>
          <button className="dash-mobile-close" onClick={() => setMenuOpen(false)}>
            <X />
          </button>
        </div>

        <div className="dash-user-card">
          <PrivatePhoto endpoint="/profile-photos/me" name={displayName} className="dash-avatar"/>
          <div>
            <strong>{displayName}</strong>
            <span>{role.replace("_", " ")}</span>
          </div>
        </div>

        <span className="dash-nav-label">MAIN MENU</span>
        <nav className="dash-navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={activeTab === id ? "active" : ""}
              onClick={() => {
                navigateToTab(id);
                setMenuOpen(false);
              }}
            >
              <Icon size={19} />
              {label}
            </button>
          ))}
        </nav>

        <div className="dash-sidebar-bottom">
          <div className="dash-sidebar-note">
            <School size={20} />
            <span>Learning today,<br />leading tomorrow.</span>
          </div>
          <button className="dash-logout" onClick={onLogout}>
            <LogOut size={19} /> Sign Out
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="dash-mobile-overlay"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <section className="dash-main">
        <header className="dash-topbar">
          <button className="dash-mobile-menu" onClick={() => setMenuOpen(true)}>
            <Menu />
          </button>
          <div>
            <span className="dash-topbar-school"><span className="dash-topbar-logo">{schoolLogo ? <img src={schoolLogo} alt="School logo" /> : <School size={18}/>}</span>Sanskar Public School</span>
            <strong>{navigation.find((item) => item.id === activeTab)?.label || "Dashboard"}</strong>
          </div>
          <button className="dash-top-refresh" onClick={loadDashboard} title="Refresh dashboard">
            <RefreshCw size={18} />
          </button>
        </header>

        <main className="dash-content">
          {loading ? (
            <div className="dash-loading">
              <RefreshCw className="dash-spin" size={28} />
              <p>Loading your dashboard...</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="dash-error">
                  <AlertCircle size={18} />
                  {error}
                </div>
              )}

              {activeTab === "overview" && renderOverview()}
              {activeTab === "students" && (isAdmin || isSuperAdmin) && <StudentManagement canCreate={true} canManage={true} />}
              {activeTab === "admissions" && (isAdmin || isSuperAdmin) && <Admissions />}
              {activeTab === "messages" && (isAdmin || isSuperAdmin) && <Messages />}
              {activeTab === "website-photos" && (isAdmin || isSuperAdmin) && <WebsitePhotos />}
              {activeTab === "staff-management" && (isAdmin || isSuperAdmin) && <StaffManagement />}
              {activeTab === "teacher-management" && (isAdmin || isSuperAdmin) && <TeacherManagement />}
              {activeTab === "teacher-workspace" && isTeacher && <TeacherPortal />}
              {activeTab === "homework" && isStudent && <StudentHomework />}
              {activeTab === "admins" && isSuperAdmin && <AdminManagement />}
              {activeTab === "profile-photos" && isSuperAdmin && <ProfilePhotos user={user} />}
              {activeTab === "fees" && (isAdmin || isSuperAdmin) && <SchoolOperations section="fees" />}
              {activeTab === "fees" && isStudent && <StudentReportCenter section="fees" records={studentRecords} student={studentProfile||{}} />}
              {activeTab === "attendance" && isStudent && <StudentReportCenter section="attendance" attendance={studentAttendance} student={studentProfile||{}} />}
              {activeTab === "attendance" && (isAdmin || isSuperAdmin) && <AttendanceManagement />}
              {activeTab === "results" && (isAdmin || isSuperAdmin) && <ExamResultsManagement />}
              {activeTab === "results" && isStudent && <StudentReportCenter section="results" records={studentRecords} student={studentProfile||{}} />}
              {activeTab === "notices" && isStudent && <StudentRecords section="notices" notices={studentNotices} />}
              {activeTab === "timetable" && isStudent && <StudentRecords section="timetable" timetable={studentTimetable} />}
              {activeTab === "timetable" && (isAdmin || isSuperAdmin) && <SchoolOperations section="timetable" />}
              {activeTab === "notices" && (isAdmin || isSuperAdmin) && <SchoolOperations section="notices" />}
              {activeTab === "school-timing" && (isAdmin || isSuperAdmin) && <SchoolOperations section="timing" />}
              {activeTab === "reports" && (isAdmin || isSuperAdmin) && <Reports />}
              {activeTab === "profile" && isStudent && renderProfile()}
            </>
          )}

          <footer className="dash-footer">
            © {new Date().getFullYear()} Sanskar Public School. All rights reserved.
          </footer>
        </main>
      </section>
    </div>
  );
}

function ProfileField({ label, value }) {
  return (
    <div className="dash-profile-field">
      <span>{label}</span>
      <strong>{value || "Not available"}</strong>
    </div>
  );
}

export default Dashboard;
