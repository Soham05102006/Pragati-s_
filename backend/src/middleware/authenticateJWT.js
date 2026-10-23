import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

export const authenticateJWT = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      return res.status(500).json({ error: "Authentication configuration error" });
    }

    const token = authHeader.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, jwtSecret);
    } catch (verifyErr) {
      if (verifyErr.name === "TokenExpiredError") {
        return res.status(401).json({ error: "Token expired" });
      }
      return res.status(401).json({ error: "Invalid token" });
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
    next();
  } catch (error) {
    return res.status(401).json({ error: "Unauthorized" });
  }
};

export default authenticateJWT;
