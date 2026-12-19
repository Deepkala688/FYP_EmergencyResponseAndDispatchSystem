import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/summary", requireAuth, requireRole("admin"), async (_req, res) => {
  try {
    const [emergencies, responders, recent] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE status NOT IN ('resolved','cancelled'))::int AS active,
          COUNT(*) FILTER (WHERE lower(final_priority) = 'critical' AND status NOT IN ('resolved','cancelled'))::int AS critical,
          COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS today
        FROM emergencies
      `),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE availability = 'available')::int AS available,
          COUNT(*) FILTER (WHERE availability = 'busy')::int AS busy
        FROM responders
      `),
      pool.query(`
        SELECT e.id, e.predicted_category AS category, COALESCE(e.final_priority, e.predicted_priority, 'unclassified') AS priority,
               e.status, e.created_at
        FROM emergencies e ORDER BY e.created_at DESC LIMIT 6
      `)
    ]);
    res.json({
      emergencies: emergencies.rows[0],
      responders: responders.rows[0],
      recent: recent.rows
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Could not load dashboard summary." });
  }
});

export default router;
