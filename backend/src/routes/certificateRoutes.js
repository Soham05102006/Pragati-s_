import express from "express";
import authenticateJWT from "../middleware/authenticateJWT.js";
import authorizeStudent from "../middleware/authorizeStudent.js";
import {
  getCertificates,
  getCertificateDetails,
  downloadCertificate,
  getCertificateHistory,
  verifyCertificate,
  generateCertificate,
  reissueCertificate,
} from "../controllers/certificateController.js";
import {
  validateCertificateGeneration,
  validateCertificateIdParam,
  validateCertificateNumberParam,
} from "../validators/certificateValidation.js";

const router = express.Router();

router.use(authenticateJWT, authorizeStudent);

router.get("/certificates", getCertificates);
router.get("/certificates/history", getCertificateHistory);
router.get("/certificates/verify/:certificateNumber", validateCertificateNumberParam, verifyCertificate);
router.get("/certificates/:certificateId", validateCertificateIdParam, getCertificateDetails);
router.get("/certificates/:certificateId/download", validateCertificateIdParam, downloadCertificate);

router.post("/certificates/generate", validateCertificateGeneration, generateCertificate);
router.post("/certificates/:certificateId/reissue", validateCertificateIdParam, reissueCertificate);

export default router;
