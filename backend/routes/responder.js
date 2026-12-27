import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("responder"));

async function getResponderId(userId, client = pool) {
  const result = await client.query("SELECT id FROM responders WHERE user_id = $1", [userId]);
  return result.rows[0]?.id;
}

router.get("/me/dashboard", async (req, res) => {
  try {
    const responderResult = await pool.query(
      `SELECT id, phone, responder_type, capabilities, availability, latitude, longitude
       FROM responders WHERE user_id = $1`, [req.user.id]
    );
    const responder = responderResult.rows[0];
    if (!responder) return res.status(404).json({ message: "Responder profile was not found. Contact an administrator." });
    const assignmentsResult = await pool.query(
      `SELECT da.id AS assignment_id, da.outcome, da.assigned_at, da.accepted_at,
              e.id AS emergency_id, e.description, e.predicted_category AS category,
              COALESCE(e.final_priority, e.predicted_priority, 'unclassified') AS priority,
              e.status AS emergency_status, e.latitude, e.longitude, e.created_at AS reported_at
       FROM dispatch_assignments da
       JOIN emergencies e ON e.id = da.emergency_id
       WHERE da.responder_id = $1 AND (da.outcome IS NULL OR da.outcome = 'accepted')
       ORDER BY CASE WHEN da.outcome IS NULL THEN 0 ELSE 1 END, da.assigned_at DESC`,
      [responder.id]
    );
    const assignments = assignmentsResult.rows;
    res.json({
      responder,
      assignments,
      counts: {
        pending: assignments.filter(a => !a.outcome).length,
        active: assignments.filter(a => a.outcome === "accepted").length
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load responder dashboard." });
  }
});

router.patch("/availability", async (req, res) => {
  const { availability } = req.body;
  if (!["available", "unavailable"].includes(availability)) {
    return res.status(400).json({ message: "Choose available or unavailable. Active assignments control busy status." });
  }
  try {
    const responderId = await getResponderId(req.user.id);
    if (!responderId) return res.status(404).json({ message: "Responder profile not found." });
    const active = await pool.query("SELECT 1 FROM dispatch_assignments WHERE responder_id = $1 AND outcome = 'accepted' LIMIT 1", [responderId]);
    if (active.rowCount && availability === "unavailable") {
      return res.status(409).json({ message: "You have an active assignment. Complete it before going unavailable." });
    }
    const result = await pool.query(
      "UPDATE responders SET availability = $1, updated_at = NOW() WHERE id = $2 RETURNING availability",
      [availability, responderId]
    );
    res.json({ availability: result.rows[0].availability, message: "Availability updated." });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not update availability." });
  }
});

router.post("/location", async (req, res) => {
  const latitude = Number(req.body.latitude);
  const longitude = Number(req.body.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return res.status(400).json({ message: "A valid latitude and longitude are required." });
  }
  try {
    const responderId = await getResponderId(req.user.id);
    if (!responderId) return res.status(404).json({ message: "Responder profile not found." });
    await pool.query(
      "UPDATE responders SET latitude = $1, longitude = $2, updated_at = NOW() WHERE id = $3",
      [latitude, longitude, responderId]
    );
    res.json({ message: "Location updated.", latitude, longitude });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not update location." });
  }
});

router.post("/assignments/:assignmentId/decision", async (req, res) => {
  const { decision, reason = "" } = req.body;
  if (!["accepted", "rejected"].includes(decision)) return res.status(400).json({ message: "Decision must be accepted or rejected." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const responderId = await getResponderId(req.user.id, client);
    if (!responderId) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Responder profile not found." }); }
    const assignmentResult = await client.query(
      `SELECT da.id, da.emergency_id, da.outcome FROM dispatch_assignments da
       WHERE da.id = $1 AND da.responder_id = $2 FOR UPDATE`,
      [req.params.assignmentId, responderId]
    );
    const assignment = assignmentResult.rows[0];
    if (!assignment) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Assignment not found." }); }
    if (assignment.outcome !== null) { await client.query("ROLLBACK"); return res.status(409).json({ message: "This assignment has already been processed." }); }
    if (decision === "accepted") {
      await client.query("UPDATE dispatch_assignments SET outcome = 'accepted', accepted_at = NOW() WHERE id = $1", [assignment.id]);
      await client.query("UPDATE responders SET availability = 'busy', updated_at = NOW() WHERE id = $1", [responderId]);
      await client.query("UPDATE emergencies SET status = 'assigned' WHERE id = $1", [assignment.emergency_id]);
      await client.query("INSERT INTO emergency_updates (emergency_id, responder_id, status) VALUES ($1, $2, 'accepted')", [assignment.emergency_id, responderId]);
      await client.query("INSERT INTO dispatch_attempts (emergency_id, responder_id, result) VALUES ($1, $2, 'accepted')", [assignment.emergency_id, responderId]);
    } else {
      await client.query("UPDATE dispatch_assignments SET outcome = 'rejected', rejection_reason = $2 WHERE id = $1", [assignment.id, reason.trim() || null]);
      await client.query("INSERT INTO dispatch_attempts (emergency_id, responder_id, result, rejection_reason) VALUES ($1, $2, 'rejected', $3)", [assignment.emergency_id, responderId, reason.trim() || null]);
      await client.query("INSERT INTO emergency_updates (emergency_id, responder_id, status) VALUES ($1, $2, 'rejected')", [assignment.emergency_id, responderId]);
    }
    await client.query("COMMIT");
    res.json({ message: decision === "accepted" ? "Assignment accepted." : "Assignment rejected." });
  } catch (error) {
    await client.query("ROLLBACK"); console.error(error); res.status(500).json({ message: "Could not process assignment." });
  } finally { client.release(); }
});

router.post("/assignments/:assignmentId/status", async (req, res) => {
  const { status } = req.body;
  const allowed = ["en_route", "on_scene", "completed"];
  if (!allowed.includes(status)) return res.status(400).json({ message: "Invalid response status." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const responderId = await getResponderId(req.user.id, client);
    const found = await client.query(
      `SELECT da.id, da.emergency_id FROM dispatch_assignments da
       WHERE da.id = $1 AND da.responder_id = $2 AND da.outcome = 'accepted' FOR UPDATE`,
      [req.params.assignmentId, responderId]
    );
    if (!found.rowCount) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Active assignment not found." }); }
    const assignment = found.rows[0];
    await client.query("INSERT INTO emergency_updates (emergency_id, responder_id, status) VALUES ($1, $2, $3)", [assignment.emergency_id, responderId, status]);
    if (status === "completed") {
      await client.query("UPDATE dispatch_assignments SET outcome = 'completed', completed_at = NOW() WHERE id = $1", [assignment.id]);
      await client.query("UPDATE emergencies SET status = 'resolved' WHERE id = $1", [assignment.emergency_id]);
      await client.query("UPDATE responders SET availability = 'available', updated_at = NOW() WHERE id = $1", [responderId]);
    } else {
      await client.query("UPDATE emergencies SET status = $2 WHERE id = $1", [assignment.emergency_id, status]);
    }
    await client.query("COMMIT");
    res.json({ message: status === "completed" ? "Response marked completed." : "Response status updated." });
  } catch (error) {
    await client.query("ROLLBACK"); console.error(error); res.status(500).json({ message: "Could not update response status." });
  } finally { client.release(); }
});

export default router;
