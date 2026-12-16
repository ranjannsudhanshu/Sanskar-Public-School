import { useEffect, useState } from "react";
import {
  ArrowLeft, ArrowRight, GraduationCap, ShieldCheck, LockKeyhole,
  UserRound, Eye, EyeOff, KeyRound, Heart, Mail,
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
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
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

  const clearAlerts = () => { setError(""); setMessage(""); };
  const openRecovery = (nextMode) => {
    setMode(nextMode);
    setOtp("");
    setOtpSent(false);
    setNewPassword("");
    setConfirmPassword("");
    clearAlerts();
  };
  const backToLogin = () => {
    setMode("login");
    setOtp("");
    setOtpSent(false);
    setNewPassword("");
    setConfirmPassword("");
    clearAlerts();
  };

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
    clearAlerts();
    try {
      setLoading(true);
      const response = await api.post("/auth/login", { user_id: userId.trim(), password });
      if (response.data.success && response.data.token) handleAuthenticated(response.data);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to login. Please try again.");
    } finally { setLoading(false); }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    clearAlerts();
    if (newPassword.length < 12) return setError("New password must contain at least 12 characters.");
    if (newPassword !== confirmPassword) return setError("New password and confirmation do not match.");
    try {
      setLoading(true);
      const response = await api.post("/auth/change-password", { current_password: password, new_password: newPassword });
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
    } finally { setLoading(false); }
  };

  const requestRecoveryOtp = async (event) => {
    event.preventDefault();
    clearAlerts();
    try {
      setLoading(true);
      const endpoint = mode === "forgot-user-id" ? "/auth/forgot-user-id/request" : "/auth/forgot-password/request";
      const payload = mode === "forgot-user-id" ? { email: email.trim() } : { user_id: userId.trim(), email: email.trim() };
      const response = await api.post(endpoint, payload);
      setOtpSent(true);
      setMessage(response.data.message || "If the account details match, a verification code has been sent to the registered email.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to send verification code. Please try again.");
    } finally { setLoading(false); }
  };

  const verifyUserIdOtp = async (event) => {
    event.preventDefault();
    clearAlerts();
    try {
      setLoading(true);
      const response = await api.post("/auth/forgot-user-id/verify", { email: email.trim(), otp: otp.trim() });
      setMessage(response.data.message || "If an active account matches, its User ID has been sent to your registered email.");
      setOtp("");
      setOtpSent(false);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to verify code. Please request a new one.");
    } finally { setLoading(false); }
  };

  const resetForgottenPassword = async (event) => {
    event.preventDefault();
    clearAlerts();
    if (newPassword.length < 12) return setError("New password must contain at least 12 characters.");
    if (newPassword !== confirmPassword) return setError("New password and confirmation do not match.");
    try {
      setLoading(true);
      const response = await api.post("/auth/forgot-password/reset", {
        user_id: userId.trim(), email: email.trim(), otp: otp.trim(), new_password: newPassword,
      });
      setMessage(response.data.message || "Password reset successfully. Please sign in.");
      setMode("login");
      setPassword("");
      setOtp("");
      setOtpSent(false);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to reset password. Please check your details and code.");
    } finally { setLoading(false); }
  };

  const isRecovery = mode === "forgot-user-id" || mode === "forgot-password";

  return (
    <main className="login-page">
      <div className="login-background-shape login-shape-one" />
      <div className="login-background-shape login-shape-two" />
      <button className="login-back-button" onClick={onBack} type="button">
        <ArrowLeft size={18} /> Back to Website
      </button>

      <section className="login-card">
        <div className="login-brand">
          <div className="login-brand-icon">
            {schoolLogo ? <img src={schoolLogo} alt="Sanskar Public School logo" /> : <GraduationCap size={34} />}
          </div>
          <div><h1>SANSKAR</h1><span>PUBLIC SCHOOL</span></div>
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
              <div className="login-input-wrap"><KeyRound size={19} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /></div>
              <label>New Password</label>
              <div className="login-input-wrap"><LockKeyhole size={19} /><input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={12} required /></div>
              <label>Confirm New Password</label>
              <div className="login-input-wrap"><LockKeyhole size={19} /><input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={12} required /></div>
              <button className="login-submit-button" disabled={loading}>{loading ? "Updating..." : "Change Password"} {!loading && <ArrowRight size={18} />}</button>
            </form>
          </>
        ) : isRecovery ? (
          <>
            <div className="login-heading">
              <span className="login-eyebrow">ACCOUNT RECOVERY · EMAIL OTP</span>
              <h2>{mode === "forgot-user-id" ? "Recover User ID" : "Reset Password"}</h2>
              <p>{mode === "forgot-user-id" ? "Enter your registered email. We will verify it and email your User ID." : "Enter your User ID and registered email to receive a one-time verification code."}</p>
            </div>
            <form className="login-form" onSubmit={otpSent ? (mode === "forgot-user-id" ? verifyUserIdOtp : resetForgottenPassword) : requestRecoveryOtp}>
              {mode === "forgot-password" && (
                <>
                  <label htmlFor="recovery-userid">User ID</label>
                  <div className="login-input-wrap"><UserRound size={19} /><input id="recovery-userid" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Enter your User ID" autoComplete="username" required disabled={otpSent} /></div>
                </>
              )}
              <label htmlFor="recovery-email">Registered Email</label>
              <div className="login-input-wrap"><Mail size={19} /><input id="recovery-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter your registered email" autoComplete="email" required disabled={otpSent} /></div>
              {!otpSent ? (
                <button className="login-submit-button" disabled={loading}>{loading ? "Sending..." : "Send Email OTP"} {!loading && <ArrowRight size={18} />}</button>
              ) : (
                <>
                  <label htmlFor="recovery-otp">6-digit Email OTP</label>
                  <div className="login-input-wrap"><KeyRound size={19} /><input id="recovery-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Enter 6-digit code" required /></div>
                  {mode === "forgot-password" && (
                    <>
                      <label htmlFor="recovery-new-password">New Password</label>
                      <div className="login-input-wrap"><LockKeyhole size={19} /><input id="recovery-new-password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" minLength={12} placeholder="At least 12 characters" required /></div>
                      <label htmlFor="recovery-confirm-password">Confirm New Password</label>
                      <div className="login-input-wrap"><LockKeyhole size={19} /><input id="recovery-confirm-password" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={12} placeholder="Re-enter new password" required /></div>
                    </>
                  )}
                  <button className="login-submit-button" disabled={loading || otp.length !== 6}>
                    {loading ? "Verifying..." : mode === "forgot-user-id" ? "Verify & Email User ID" : "Verify & Reset Password"}
                    {!loading && <ArrowRight size={18} />}
                  </button>
                  <div className="login-resend"><button type="button" onClick={() => { setOtpSent(false); setOtp(""); clearAlerts(); }}>Request a new code</button></div>
                </>
              )}
              <button className="login-text-back" type="button" onClick={backToLogin}>Back to Sign In</button>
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
              <div className="login-input-wrap"><UserRound size={19} /><input id="login-userid" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Enter your User ID" autoComplete="username" required disabled={loading} /></div>
              <label htmlFor="login-password">Password</label>
              <div className="login-input-wrap">
                <LockKeyhole size={19} />
                <input id="login-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" required disabled={loading} />
                <button type="button" className="login-eye-button" onClick={() => setShowPassword(!showPassword)} aria-label="Toggle password visibility">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <div className="login-recovery-links">
                <button type="button" onClick={() => openRecovery("forgot-user-id")}>Forgot User ID?</button>
                <button type="button" onClick={() => openRecovery("forgot-password")}>Forgot Password?</button>
              </div>
              <button className="login-submit-button" disabled={loading}>{loading ? "Signing in..." : "Sign In"} {!loading && <ArrowRight size={18} />}</button>
            </form>
          </>
        )}

        {error && <div className="login-alert login-error" role="alert">{error}</div>}
        {message && <div className="login-alert login-success" role="status">{message}</div>}
        <div className="login-security-note"><ShieldCheck size={18} /><span>Role-based access is applied to your verified school account.</span></div>
      </section>

      <footer className="login-footer">
        <span>© {new Date().getFullYear()} <strong>Sanskar Public School</strong>. All rights reserved.</span>
        <span className="login-footer-credit">Made with <Heart size={12} fill="currentColor" /> by <a href="https://github.com/srcyberlabs" target="_blank" rel="noopener noreferrer">SR CyberLabs</a></span>
      </footer>
    </main>
  );
}

export default Login;
