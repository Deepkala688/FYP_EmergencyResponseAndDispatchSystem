import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth, requireRole("citizen"));

function validCoordinates(latitude, longitude) {
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

router.post("/emergencies", async (req, res) => {
  const category = String(req.body.category || "Other").trim();
  const description = String(req.body.description || "").trim();
  const latitude = Number(req.body.latitude);
  const longitude = Number(req.body.longitude);
  const allowedCategories = ["Medical", "Fire", "Road accident", "Rescue", "Crime / security", "Natural disaster", "Other"];
  if (!allowedCategories.includes(category)) return res.status(400).json({ message: "Choose a valid emergency category." });
  if (description.length < 10 || description.length > 2000) return res.status(400).json({ message: "Description must contain between 10 and 2,000 characters." });
  if (!validCoordinates(latitude, longitude)) return res.status(400).json({ message: "Capture a valid incident location before submitting." });
  try {
    const result = await pool.query(
      `INSERT INTO emergencies (reporter_id, reported_category, description, latitude, longitude, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING id, reported_category, description, latitude, longitude, status, created_at`,
      [req.user.id, category, description, latitude, longitude]
    );
    res.status(201).json({ message: "Your emergency report has been submitted.", emergency: result.rows[0] });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not submit your emergency report." });
  }
});

router.get("/emergencies", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, reported_category, description, latitude, longitude, status,
              COALESCE(final_priority, predicted_priority) AS priority, created_at
       FROM emergencies WHERE reporter_id = $1 ORDER BY created_at DESC`, [req.user.id]
    );
    res.json({ emergencies: result.rows });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not load your emergency reports." });
  }
});


router.get("/location", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT location_latitude, location_longitude, location_shared, location_updated_at
       FROM users WHERE id = $1 AND role = 'citizen'`, [req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Citizen account not found." });
    res.json({ location: result.rows[0] });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not load your location-sharing status." });
  }
});

router.post("/location", async (req, res) => {
  const latitude = Number(req.body.latitude);
  const longitude = Number(req.body.longitude);
  if (!validCoordinates(latitude, longitude)) return res.status(400).json({ message: "A valid latitude and longitude are required." });
  try {
    const result = await pool.query(
      `UPDATE users SET location_latitude = $1, location_longitude = $2,
       location_shared = TRUE, location_updated_at = NOW()
       WHERE id = $3 AND role = 'citizen'
       RETURNING location_latitude, location_longitude, location_updated_at`,
      [latitude, longitude, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: "Citizen account not found." });
    res.json({ message: "Location shared.", location: result.rows[0] });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not share your location." });
  }
});

router.delete("/location", async (req, res) => {
  try {
    await pool.query(
      `UPDATE users SET location_shared = FALSE, location_latitude = NULL,
       location_longitude = NULL, location_updated_at = NOW()
       WHERE id = $1 AND role = 'citizen'`, [req.user.id]
    );
    res.json({ message: "Location sharing turned off." });
  } catch (error) {
    console.error(error); res.status(500).json({ message: "Could not stop location sharing." });
  }
});

export default router;
