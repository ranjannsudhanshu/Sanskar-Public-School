import nodemailer from "nodemailer";

function getTransporter() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) {
    throw new Error("EMAIL_SERVICE_NOT_CONFIGURED");
  }
  const port = Number(SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export async function sendOtpEmail(email, otp, purpose = "login") {
  const transporter = getTransporter();
  const isPasswordReset = purpose === "reset_password";
  const subject = isPasswordReset
    ? "Sanskar Public School - Password Reset Verification"
    : "Sanskar Public School - User ID Recovery Verification";
  const heading = isPasswordReset ? "Password reset verification" : "User ID recovery verification";
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject,
    text: `Your Sanskar Public School verification code is ${otp}. It expires in 5 minutes. If you did not request this, ignore this email. Never share this code.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:26px;color:#172943">
        <h2 style="color:#172943">Sanskar Public School</h2>
        <p>${heading}. Use this one-time code to continue:</p>
        <div style="font-size:32px;font-weight:700;letter-spacing:9px;color:#a8792d;padding:12px 0">${otp}</div>
        <p>This code expires in 5 minutes and can be used only once.</p>
        <p>If you did not request this code, you can safely ignore this email.</p>
        <p style="color:#718096;font-size:12px">Never share your verification code with anyone.</p>
      </div>
    `,
  });
}

export async function sendUserIdRecoveryEmail(email, userId) {
  const transporter = getTransporter();
  await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to: email,
    subject: "Sanskar Public School - Your User ID",
    text: `Your Sanskar Public School User ID is ${userId}. If you did not request this, contact the school office.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:26px;color:#172943">
        <h2>Sanskar Public School</h2>
        <p>Your verified account User ID is:</p>
        <div style="font-size:24px;font-weight:700;color:#a8792d;padding:12px 0">${userId}</div>
        <p>Keep this information private. If you did not request this, contact the school office.</p>
      </div>
    `,
  });
}
