
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import pool from "../src/config/db.js";

async function repairSuperAdmin() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error("SUPER_ADMIN_EMAIL is missing in .env");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(20261215)");

    const result = await client.query(
      `SELECT id, user_id, status
       FROM users
       WHERE LOWER(email) = $1
         AND role = 'super_admin'
       FOR UPDATE`,
      [email]
    );

    if (result.rows.length !== 1) {
      throw new Error("Expected exactly one Super Admin account.");
    }

    const admin = result.rows[0];

    if (admin.status !== "active") {
      throw new Error("Super Admin account is not active.");
    }

    // Generate a unique User ID.
    let userId;
    let exists = true;

    while (exists) {
      userId = `SA${crypto.randomBytes(5).toString("hex").toUpperCase()}`;

      const check = await client.query(
        `SELECT 1 FROM users WHERE LOWER(user_id) = LOWER($1)`,
        [userId]
      );

      exists = check.rowCount > 0;
    }

    const temporaryPassword = crypto.randomBytes(24).toString("base64url");
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    await client.query(
      `UPDATE users
       SET user_id = $1,
           password_hash = $2,
           must_change_password = TRUE,
           password_changed_at = NULL,
           updated_at = NOW()
       WHERE id = $3`,
      [userId, passwordHash, admin.id]
    );

    await client.query("COMMIT");

    console.log("\n==================================");
    console.log("SUPER ADMIN ACCOUNT REPAIRED");
    console.log("==================================");
    console.log("User ID:", userId);
    console.log("Temporary Password:", temporaryPassword);
    console.log("Email:", email);
    console.log("Role: super_admin");
    console.log("First login password change: REQUIRED");
    console.log("\nSave these credentials securely.");
    console.log("This temporary password will not be shown again.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

repairSuperAdmin().catch(async (error) => {
  console.error("\nRepair failed:", error.message);
  await pool.end().catch(() => {});
  process.exitCode = 1;
});
