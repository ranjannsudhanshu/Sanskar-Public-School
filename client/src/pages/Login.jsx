import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  ShieldCheck,
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  KeyRound,
  Heart,
} from "lucide-react";
import api from "../lib/api";
import "./Login.css";

function Login({ onBack, onLogin }) {
  const [schoolLogo, setSchoolLogo] = useState("");
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api.get("/website-media/public")
      .then((response) => {
        if (active) setSchoolLogo(response.data.media?.school_logo?.image_url || "");
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const handleAuthenticated = (data) => {
    localStorage.setItem("sanskar_token", data.token);
    if (data.user.must_change_password) {
      setMustChangePassword(true);
      setMessage("Please change your temporary password to continue.");
      return;
    }
    onLogin?.(data.user);
  };

  const passwordLogin = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      setLoading(true);
      const response = await api.post("/auth/login", {
        user_id: userId.trim(),
        password,
      });
      if (response.data.success && response.data.token) {
        handleAuthenticated(response.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (newPassword.length < 12) {
      setError("New password must contain at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    try {
      setLoading(true);
      const response = await api.post("/auth/change-password", {
        current_password: password,
        new_password: newPassword,
      });
      if (response.data.success) {
        setMustChangePassword(false);
        setPassword("");
        setNewPassword("");
        setConfirmPassword("");
        const me = await api.get("/auth/me");
        onLogin?.(me.data.user);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to change password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div className="login-background-shape login-shape-one" />
      <div className="login-background-shape login-shape-two" />

      <button className="login-back-button" onClick={onBack} type="button">
        <ArrowLeft size={18} />
        Back to Website
      </button>

      <section className="login-card">
        <div className="login-brand">
          <div className="login-brand-icon">
            {schoolLogo ? (
              <img src={schoolLogo} alt="Sanskar Public School logo" />
            ) : (
              <GraduationCap size={34} />
            )}
          </div>
          <div>
            <h1>SANSKAR</h1>
            <span>PUBLIC SCHOOL</span>
          </div>
        </div>

        <div className="login-divider" />

        {mustChangePassword ? (
          <>
            <div className="login-heading">
              <span className="login-eyebrow">ACCOUNT SECURITY</span>
              <h2>Change Password</h2>
              <p>Your temporary password must be changed before continuing.</p>
            </div>
            <form className="login-form" onSubmit={changePassword}>
              <label>Temporary Password</label>
              <div className="login-input-wrap">
                <KeyRound size={19} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </div>
              <label>New Password</label>
              <div className="login-input-wrap">
                <LockKeyhole size={19} />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </div>
              <label>Confirm New Password</label>
              <div className="login-input-wrap">
                <LockKeyhole size={19} />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={12}
                  required
                />
              </div>
              <button className="login-submit-button" disabled={loading}>
                {loading ? "Updating..." : "Change Password"}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="login-heading">
              <span className="login-eyebrow">SECURE SCHOOL ERP ACCESS</span>
              <h2>Welcome Back</h2>
              <p>Sign in using the User ID and password issued by your school administrator.</p>
            </div>

            <form className="login-form" onSubmit={passwordLogin}>
              <label htmlFor="login-userid">User ID</label>
              <div className="login-input-wrap">
                <UserRound size={19} />
                <input
                  id="login-userid"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter your User ID"
                  autoComplete="username"
                  required
                  disabled={loading}
                />
              </div>

              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap">
                <LockKeyhole size={19} />
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="login-eye-button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button className="login-submit-button" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          </>
        )}

        {error && <div className="login-alert login-error">{error}</div>}
        {message && <div className="login-alert login-success">{message}</div>}

        <div className="login-security-note">
          <ShieldCheck size={18} />
          <span>Role-based access is applied to your verified school account.</span>
        </div>
      </section>

      <footer className="login-footer">
        <span>© {new Date().getFullYear()} <strong>Sanskar Public School</strong>. All rights reserved.</span>
        <span className="login-footer-credit">Made with <Heart size={12} fill="currentColor" /> by <a href="https://github.com/srcyberlabs" target="_blank" rel="noopener noreferrer">SR CyberLabs</a></span>
      </footer>
    </main>
  );
}

export default Login;
