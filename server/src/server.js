import studentRoutes from "./routes/students.routes.js";
import profilePhotoRoutes from "./routes/profile-photos.routes.js";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { testDatabaseConnection } from "./config/db.js";

import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import admissionRoutes from "./routes/admissions.routes.js";
import contactMessageRoutes from "./routes/contact-messages.routes.js";
import websiteMediaRoutes from "./routes/website-media.routes.js";
import websiteContentRoutes from "./routes/website-content.routes.js";
import staffRoutes from "./routes/staff.routes.js";
import schoolManagementRoutes from "./routes/school-management.routes.js";
import teacherRoutes from "./routes/teachers.routes.js";
import homeworkRoutes from "./routes/homework.routes.js";


dotenv.config({ path: process.env.ENV_FILE || ".env" });

const app = express();

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173",
  credentials: true,
}));

app.use(express.json({ limit: "2mb" }));

app.use("/api", rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-8",
  legacyHeaders: false,
}));

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Sanskar Public School API",
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    application: "Sanskar Public School",
  });
});

app.get("/api/db-check", async (req, res, next) => {
  try {
    const database = await testDatabaseConnection();

    res.json({
      success: true,
      message: "PostgreSQL connected successfully",
      database: database.database_name,
      connectedAt: database.connected_at,
    });
  } catch (error) {
    next(error);
  }
});

// API ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/admins", adminRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/profile-photos", profilePhotoRoutes);
app.use("/api/admissions", admissionRoutes);
app.use("/api/contact-messages", contactMessageRoutes);
app.use("/api/website-media", websiteMediaRoutes);
app.use("/api/website-content", websiteContentRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/school-management", schoolManagementRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/homework", homeworkRoutes);

// GLOBAL ERROR HANDLER
app.use((err, req, res, next) => {
  console.error("API error:", err.message);
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Uploaded file is too large." });
  }

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log("-----------------------------------");
  console.log(" SANSKAR PUBLIC SCHOOL BACKEND");
  console.log(` Server running on port ${PORT}`);
  console.log("-----------------------------------");
});
