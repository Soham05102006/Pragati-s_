import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { resolveUserIntId } from '../utils/userResolver.js';

const mentorAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== "mentor") {
      return res.status(403).json({
        success: false,
        message: "Access forbidden: mentor role required",
      });
    }

    const rawId = decoded.userId || decoded.id || decoded.uid;
    const resolvedUserId = await resolveUserIntId(rawId);

    const mentorRes = await pool.query(
      `SELECT id, is_active FROM mentors WHERE user_id = $1 OR id = $1 LIMIT 1`,
      [resolvedUserId || rawId]
    );

    if (mentorRes.rows.length === 0 || !mentorRes.rows[0].is_active) {
      return res.status(403).json({
        success: false,
        message: "Mentor account is inactive or not found",
      });
    }

    decoded.mentorId = mentorRes.rows[0].id;
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expired" });
    }
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
};

export default mentorAuth;
