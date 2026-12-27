import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import nodemailer from "nodemailer";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

function makeMailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || "false") === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id AS user_id, u.full_name, u.email, u.is_active, u.created_at,
              r.id AS responder_id, r.phone, r.responder_type, r.capabilities, r.availability,
              r.latitude, r.longitude
       FROM users u JOIN responders r ON r.user_id = u.id
       ORDER BY u.created_at DESC`
    );
    res.json({ responders: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load responders. Check that the responder migration has been run." });
  }
});

router.post("/", async (req, res) => {
  const { fullName, email, phone = "", responderType, capabilities = [] } = req.body;
  if (!fullName?.trim() || !email?.trim() || !responderType?.trim()) {
    return res.status(400).json({ message: "Name, email and responder type are required." });
  }
  if (!Array.isArray(capabilities) || capabilities.length > 20) {
    return res.status(400).json({ message: "Capabilities must be a list." });
  }
  const normalizedEmail = email.trim().toLowerCase();
  const mailer = makeMailer();
  if (process.env.NODE_ENV === "production" && !mailer) {
    return res.status(503).json({ message: "Email is not configured. Configure SMTP before creating responder invitations." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const temporaryHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);
    const userResult = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'responder', FALSE)
       RETURNING id, full_name, email`,
      [fullName.trim(), normalizedEmail, temporaryHash]
    );
    const user = userResult.rows[0];
    await client.query(
      `INSERT INTO responders (user_id, phone, responder_type, capabilities, availability)
       VALUES ($1, $2, $3, $4, 'unavailable')`,
      [user.id, phone.trim() || null, responderType.trim(), capabilities.map(v => String(v).trim()).filter(Boolean)]
    );
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    await client.query(
      `INSERT INTO responder_invites (user_id, token_hash, expires_at)
       VALUES ($1, $2, NOW() + INTERVAL '24 hours')`,
      [user.id, tokenHash]
    );
    await client.query(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES ($1, 'responder_invited', 'user', $2, $3)`,
      [req.user.id, user.id, JSON.stringify({ email: user.email, responderType: responderType.trim() })]
    );
    const frontend = (process.env.FRONTEND_URL || process.env.CLIENT_ORIGIN || "http://localhost:5173").replace(/\/$/, "");
    const activationUrl = `${frontend}/activate#token=${rawToken}`;
    if (mailer) {
      await mailer.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: "Activate your ResQ responder account",
        text: `Hello ${user.full_name},\n\nAn administrator has created a ResQ responder account for you. Set your password using this one-time link (valid for 24 hours):\n${activationUrl}\n\nIf you were not expecting this invitation, contact your administrator.`,
        html: `<p>Hello ${escapeHtml(user.full_name)},</p><p>An administrator has created a ResQ responder account for you.</p><p><a href="${activationUrl}">Set your ResQ password</a></p><p>This one-time link expires in 24 hours. If you were not expecting this invitation, contact your administrator.</p>`
      });
      await client.query("COMMIT");
      return res.status(201).json({ message: `Responder created. An activation email was sent to ${user.email}.` });
    }

    // Development-only convenience. Never return activation tokens in production.
    console.warn(`[DEV ONLY] Responder activation link for ${user.email}: ${activationUrl}`);
    await client.query("COMMIT");
    return res.status(201).json({
      message: "Responder created. SMTP is not configured, so the development activation link is shown below.",
      developmentActivationUrl: activationUrl
    });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ message: "An account with this email already exists." });
    console.error(error);
    return res.status(500).json({ message: "Could not create responder." });
  } finally {
    client.release();
  }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}

export default router;
