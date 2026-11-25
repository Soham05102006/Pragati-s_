import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
  getCompanyProfile,
  updateCompanyProfile,
  getCompanyTeam,
  createCompanyTeamMember,
  updateCompanyTeamMember,
  deleteCompanyTeamMember,
  getCompanySettings,
  updateCompanySettings,
  uploadCompanyLogo,
} from "../controllers/companyProfile.controller.js";

import authMiddleware from "../../../middleware/authMiddleware.js";
import roleMiddleware from "../../../middleware/roleMiddleware.js";

const router = express.Router();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logoDirectory = path.resolve(__dirname, "../../../uploads/logos");

fs.mkdirSync(logoDirectory, { recursive: true });

const logoUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, logoDirectory),
    filename: (req, file, cb) => {
      const extension = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${Math.round(Math.random() * 1e9)}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only PNG, JPG, JPEG and WebP images are allowed"));
    }
    cb(null, true);
  },
});

router.get("/settings", authMiddleware, getCompanySettings);
router.put("/settings", authMiddleware, updateCompanySettings);
router.post("/logo", authMiddleware, logoUpload.single("logo"), uploadCompanyLogo);

router.get("/profile", authMiddleware, getCompanyProfile);

router.put(
  "/profile",
  authMiddleware,
  roleMiddleware("company"),
  updateCompanyProfile,
);

router.get("/team", authMiddleware, getCompanyTeam);

router.post(
  "/team",
  authMiddleware,
  roleMiddleware("company"),
  createCompanyTeamMember,
);

router.patch(
  "/team/:id",
  authMiddleware,
  roleMiddleware("company"),
  updateCompanyTeamMember,
);

router.delete(
  "/team/:id",
  authMiddleware,
  roleMiddleware("company"),
  deleteCompanyTeamMember,
);

export default router;
