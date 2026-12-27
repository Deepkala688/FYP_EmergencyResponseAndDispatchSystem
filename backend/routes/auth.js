import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { pool } from "../db.js";

const router = Router();
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post("/register", authLimit, async (req, res) => {
  try {
    const { fullName, email, password } = req.body;
    if (!fullName?.trim() || !email?.trim() || !password) return res.status(400).json({ message: "Name, email and password are required." });
    if (password.length < 8) return res.status(400).json({ message: "Password must contain at least 8 characters." });
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, 'citizen') RETURNING id, full_name, email, role`,
      [fullName.trim(), normalizedEmail, passwordHash]
    );
    return res.status(201).json({ message: "Account created. You can now sign in.", user: result.rows[0] });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ message: "An account with this email already exists." });
    console.error(error);
    return res.status(500).json({ message: "Could not create account." });
  }
});

router.post("/activate-responder", authLimit, async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password || password.length < 8) {
    return res.status(400).json({ message: "A valid invitation token and a password of at least 8 characters are required." });
  }
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inviteResult = await client.query(
      `SELECT ri.id, ri.user_id, u.email FROM responder_invites ri
       JOIN users u ON u.id = ri.user_id
       WHERE ri.token_hash = $1 AND ri.consumed_at IS NULL AND ri.expires_at > NOW()
         AND u.role = 'responder' AND u.is_active = FALSE
       FOR UPDATE OF ri`,
      [tokenHash]
    );
    const invite = inviteResult.rows[0];
    if (!invite) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "This invitation is invalid, expired, or has already been used. Contact your administrator for a new invitation." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    await client.query("UPDATE users SET password_hash = $1, is_active = TRUE WHERE id = $2", [passwordHash, invite.user_id]);
    await client.query("UPDATE responder_invites SET consumed_at = NOW() WHERE id = $1", [invite.id]);
    await client.query("COMMIT");
    return res.json({ message: "Your responder account is activated. You can now sign in.", email: invite.email });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    return res.status(500).json({ message: "Could not activate responder account." });
  } finally {
    client.release();
  }
});

router.post("/login", authLimit, async (req, res) => {
  try {
    const { email, password, rememberMe = false } = req.body;
    if (!email?.trim() || !password) return res.status(400).json({ message: "Email and password are required." });
    const result = await pool.query(
      "SELECT id, full_name, email, password_hash, role, is_active FROM users WHERE email = $1",
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: rememberMe === true ? "7d" : "8h" }
    );
    return res.json({ token, user: { id: user.id, name: user.full_name, email: user.email, role: user.role } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Could not sign in." });
  }
});

export default router;
