
import "dotenv/config";
import bcrypt from "bcryptjs";
import pool from "../src/config/db.js";

function readHiddenPassword(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;

    if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
      reject(new Error("Run this script directly in Windows CMD or terminal."));
      return;
    }

    let password = "";

    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");

    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write("\n");
    };

    const onData = (key) => {
      if (key === "\u0003") {
        cleanup();
        reject(new Error("Cancelled."));
        return;
      }

      if (key === "\r" || key === "\n") {
        cleanup();
        resolve(password);
        return;
      }

      if (key === "\u007f" || key === "\b") {
        password = password.slice(0, -1);
        return;
      }

      if (key >= " " && key <= "~") {
        password += key;
      }
    };

    stdin.on("data", onData);
  });
}

async function updateCredentials() {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();

  if (!email) {
    throw new Error("SUPER_ADMIN_EMAIL missing in .env");
  }

  const newUserId = "SUDHANSHU";
  const client = await pool.connect();

  try {
    const password = await readHiddenPassword(
      "Enter your new password (minimum 12 characters): "
    );

    if (password.length < 12 || password.length > 128) {
      throw new Error("Password must be 12 to 128 characters.");
    }

    const confirm = await readHiddenPassword("Confirm new password: ");

    if (password !== confirm) {
      throw new Error("Passwords do not match.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await client.query("BEGIN");

    const admin = await client.query(
      `SELECT id
       FROM users
       WHERE LOWER(email) = $1
         AND role = 'super_admin'
       FOR UPDATE`,
      [email]
    );

    if (admin.rowCount !== 1) {
      throw new Error("Expected exactly one Super Admin account.");
    }

    const duplicate = await client.query(
      `SELECT id FROM users
       WHERE LOWER(user_id) = LOWER($1)
         AND id <> $2`,
      [newUserId, admin.rows[0].id]
    );

    if (duplicate.rowCount > 0) {
      throw new Error("SUDHANSHU User ID is already in use.");
    }

    await client.query(
      `UPDATE users
       SET user_id = $1,
           password_hash = $2,
           must_change_password = FALSE,
           password_changed_at = NOW(),
           updated_at = NOW()
       WHERE id = $3`,
      [newUserId, passwordHash, admin.rows[0].id]
    );

    await client.query("COMMIT");

    console.log("\nSuper Admin credentials updated successfully.");
    console.log("User ID: SUDHANSHU");
    console.log("Password: Updated securely.");
    console.log("First-login password change: Not required.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

updateCredentials().catch(async (error) => {
  console.error("\nUpdate failed:", error.message);
  await pool.end().catch(() => {});
  process.exitCode = 1;
});
