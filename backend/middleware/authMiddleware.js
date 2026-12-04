import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { pool } from "../config/db.js";
import { checkAccountAccessStatus } from "../utils/accountStatus.js";

dotenv.config();

// In-memory throttling cache to prevent repeated database writes on every HTTP request
const userLastActiveCache = new Map();
const ACTIVE_THROTTLE_MS = 15 * 60 * 1000; // 15 minutes

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "No token provided",
      });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({
        success: false,
        error: "Configuration error",
        message: "Authentication configuration error",
      });
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (verifyErr) {
      if (verifyErr.name === "TokenExpiredError") {
        return res.status(401).json({ success: false, error: "Token expired", message: "Token expired" });
      }
      return res.status(401).json({ success: false, error: "Invalid token", message: "Invalid token" });
    }

    const numericId = Number(decoded.id ?? decoded.uid);
    if (Number.isInteger(numericId) && numericId > 0) {
      decoded.id = numericId;
      decoded.uid = decoded.uid ?? numericId;
    }
    if (!decoded.userId) {
      decoded.userId = decoded.id ?? decoded.uid;
    }

    req.user = decoded;

    try {
      const accessCheck = await checkAccountAccessStatus({
        role: decoded.role,
        userId: decoded.userPk ?? decoded.id ?? decoded.uid,
        authUserId: decoded.authUserId ?? null,
      });
      if (!accessCheck.allowed) {
        return res.status(accessCheck.statusCode).json({
          success: false,
          message: accessCheck.message,
        });
      }
    } catch {
      // Do not mask downstream DB failures as 401 Invalid token
    }

    // Keep a lightweight activity timestamp for student notification digests.
    // Throttle writes via in-memory cache so authenticated traffic does not issue DB queries on every request.
    const authenticatedUserId = Number(decoded.id ?? decoded.uid);
    if (Number.isInteger(authenticatedUserId) && authenticatedUserId > 0) {
      const now = Date.now();
      const lastUpdate = userLastActiveCache.get(authenticatedUserId);
      if (!lastUpdate || now - lastUpdate > ACTIVE_THROTTLE_MS) {
        userLastActiveCache.set(authenticatedUserId, now);
        if (userLastActiveCache.size > 10000) {
          for (const [uid, timestamp] of userLastActiveCache) {
            if (now - timestamp > ACTIVE_THROTTLE_MS) userLastActiveCache.delete(uid);
          }
        }
        try {
          await pool.query(
            `UPDATE users
             SET last_active_at = NOW()
             WHERE id = $1
               AND (last_active_at IS NULL OR last_active_at < NOW() - INTERVAL '15 minutes')`,
            [authenticatedUserId],
          );
        } catch (activityError) {
          // silently ignore
        }
      }
    }

    if (decoded.role === "company") {
      const userId = decoded.id || decoded.uid;
      try {
        const result = await pool.query("SELECT id FROM companies WHERE user_id = $1", [userId]);
        if (result.rows.length > 0) {
          req.user.companyId = result.rows[0].id;
        }
      } catch (compErr) {}
    }

    next();
  } catch (error) {
    req.user = undefined;
    return res.status(401).json({ success: false, error: "Invalid token", message: "Unauthorized" });
  }
};

export const optionalAuthMiddleware = async (req, res, next) => {
  req.user = undefined;
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];
      const jwtSecret = process.env.JWT_SECRET;
      if (jwtSecret) {
        try {
          const decoded = jwt.verify(token, jwtSecret);
          if (decoded && typeof decoded === 'object') {
            const numericId = Number(decoded.id ?? decoded.uid);
            if (Number.isInteger(numericId) && numericId > 0) {
              decoded.id = numericId;
              decoded.uid = decoded.uid ?? numericId;
            }
            if (!decoded.userId) {
              decoded.userId = decoded.id ?? decoded.uid;
            }
            req.user = decoded;

    try {
      const accessCheck = await checkAccountAccessStatus({
        role: decoded.role,
        userId: decoded.userPk ?? decoded.id ?? decoded.uid,
        authUserId: decoded.authUserId ?? null,
      });
      if (!accessCheck.allowed) {
        return res.status(accessCheck.statusCode).json({
          success: false,
          message: accessCheck.message,
        });
      }
    } catch {
      // Do not mask downstream DB failures as 401 Invalid token
    }
          }
        } catch (_) {
          // Token invalid/expired - strictly ensure unauthenticated
          req.user = undefined;
        }
      }
    }
  } catch (_) {
    // Strictly proceed unauthenticated
    req.user = undefined;
  }
  next();
};

export default authMiddleware;
