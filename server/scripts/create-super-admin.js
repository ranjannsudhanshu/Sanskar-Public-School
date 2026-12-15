
import "dotenv/config";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import pool from "../src/config/db.js";

async function createSuperAdmin() {
  const name = process.env.SUPER_ADMIN_NAME?.trim();
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const confirmation = process.env.BOOTSTRAP_CONFIRM;

  if (!name || !email || confirmation !== "CREATE_SUPER_ADMIN") {
    throw new Error(
      "Set SUPER_ADMIN_NAME, SUPER_ADMIN_EMAIL and BOOTSTRAP_CONFIRM=CREATE_SUPER_ADMIN in .env"
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Invalid Super Admin email address");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      "SELECT pg_advisory_xact_lock(20261215)"
    );

    const existingSuperAdmin = await client.query(
      `SELECT id FROM users
       WHERE role = 'super_admin'
       LIMIT 1`
    );

    if (existingSuperAdmin.rows.length > 0) {
      throw new Error("A Super Admin already exists. Bootstrap cancelled.");
    }

    const existingUser = await client.query(
      `SELECT id FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email]
    );

    if (existingUser.rows.length > 0) {
      throw new Error("This email already belongs to an account.");
    }

    const userId = `SA${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
    const temporaryPassword = crypto.randomBytes(18).toString("base64url");
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const result = await client.query(
      `INSERT INTO users
        (
          user_id,
          full_name,
          email,
          role,
          status,
          password_hash,
          must_change_password
        )
       VALUES ($1, $2, $3, 'super_admin', 'active', $4, TRUE)
       RETURNING
         id, user_id, full_name, email, role, status,
         must_change_password, created_at`,
      [userId, name, email, passwordHash]
    );

    await client.query("COMMIT");

    console.log("\n====================================");
    console.log("SUPER ADMIN CREATED SUCCESSFULLY");
    console.log("====================================");
    console.table(result.rows);

    console.log("\nTEMPORARY LOGIN CREDENTIALS");
    console.log("User ID:", userId);
    console.log("Temporary Password:", temporaryPassword);

    console.log("\nSave these credentials securely.");
    console.log("The temporary password is displayed only once.");
    console.log("You must change it after your first login.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

createSuperAdmin().catch(async (error) => {
  console.error("\nSuper Admin creation failed:", error.message);
  await pool.end().catch(() => {});
  process.exitCode = 1;
});
