import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { checkAccountAccessStatus } from '../utils/accountStatus.js';

// Protect routes
export const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    // Set token from Bearer token in header
    token = req.headers.authorization.split(' ')[1];
  }

  // Make sure token exists
  if (!token) {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = Number(decoded.id ?? decoded.uid ?? decoded.userId);

    // Look up real user in PostgreSQL users table
    const userRes = await pool.query(
      'SELECT id, email, full_name, role FROM users WHERE id = $1',
      [userId]
    );

    if (userRes.rows.length === 0) {
      return res.status(401).json({ success: false, error: 'User no longer exists' });
    }

    const row = userRes.rows[0];
    try {
      const accessCheck = await checkAccountAccessStatus({
        role: row.role,
        userId: row.id,
        authUserId: decoded.authUserId ?? null,
      });
      if (!accessCheck.allowed) {
        return res.status(accessCheck.statusCode).json({
          success: false,
          error: accessCheck.message,
          message: accessCheck.message,
        });
      }
    } catch {
      // Do not mask downstream DB failures as 401 Invalid token
    }
    req.user = {
      ...decoded,
      id: row.id,
      email: row.email,
      name: row.full_name,
      role: row.role,
    };

    next();
  } catch (err) {
    return res.status(401).json({ success: false, error: 'Not authorized to access this route' });
  }
};

// Grant access to specific roles
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `User role ${req.user ? req.user.role : 'guest'} is not authorized to access this route`
      });
    }
    next();
  };
};
