
import nodemailer from "nodemailer";

export async function sendOtpEmail(email, otp) {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    EMAIL_FROM,
  } = process.env;

  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !EMAIL_FROM) {
    throw new Error("EMAIL_SERVICE_NOT_CONFIGURED");
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT || 587) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: EMAIL_FROM,
    to: email,
    subject: "Sanskar Public School - Login OTP",
    text: `Your login OTP is ${otp}. It expires in 5 minutes. Do not share this code with anyone.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:500px;margin:auto;padding:25px">
        <h2 style="color:#172943">Sanskar Public School</h2>
        <p>Your secure login verification code is:</p>
        <h1 style="letter-spacing:8px;color:#b38b45">${otp}</h1>
        <p>This code expires in 5 minutes.</p>
        <p>Never share your OTP with anyone.</p>
      </div>
    `,
  });
}
