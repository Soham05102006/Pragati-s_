import { pool } from "../config/db.js";
import { resolveUserIntId } from "../utils/userResolver.js";
import {
  issueCertificate,
  getCertificateById,
  verifyCertificateByCode,
  revokeCertificateById,
} from "../services/certificate.service.js";
import { triggerBadgeEvaluation } from "../jobs/badgeEvaluation.job.js";

const resolveRequestIntUserId = async (req) => {
  const raw = req.user?.authUserId || req.user?.userId || req.user?.id || req.user?.uid;
  const resolved = await resolveUserIntId(raw);
  if (resolved) return Number(resolved);
  const direct = Number(req.user?.id ?? req.user?.userId);
  return Number.isInteger(direct) && direct > 0 ? direct : null;
};

const isMentorAuthorizedForCertificate = async (mentorUserId, certificate) => {
  if (!mentorUserId || !certificate) return false;
  const { rows } = await pool.query(
    `SELECT 1
     FROM mentors m
     WHERE m.user_id = $1
       AND (
         ($2::int IS NOT NULL AND EXISTS (
           SELECT 1 FROM recruitment_drives rd WHERE rd.id = $2 AND rd.mentor_id = $1
         ))
         OR ($3::int IS NOT NULL AND EXISTS (
           SELECT 1 FROM courses c WHERE c.id = $3 AND c.mentor_id = m.id
         ))
         OR EXISTS (
           SELECT 1 FROM students s
           WHERE s.user_id = $4
             AND (
               EXISTS (SELECT 1 FROM assignments a WHERE a.mentor_id = m.id AND (a.student_id = s.id OR a.student_id = $4))
               OR EXISTS (
                 SELECT 1 FROM mentor_course_student_access mcsa
                 JOIN courses c ON c.id = mcsa.course_id
                 WHERE c.mentor_id = m.id AND (mcsa.student_id = s.id OR mcsa.student_id = $4)
               )
               OR EXISTS (
                 SELECT 1 FROM mentor_batch_assignments mba
                 WHERE mba.mentor_id = m.id
                   AND (mba.department IS NULL OR LOWER(COALESCE(s.department, '')) = LOWER(mba.department))
                   AND (mba.batch IS NULL OR LOWER(COALESCE(s.batch, '')) = LOWER(mba.batch))
               )
             )
         )
       )
     LIMIT 1`,
    [
      mentorUserId,
      certificate.drive_id || null,
      certificate.source_mentor_course_id || null,
      certificate.student_id || null,
    ]
  );
  return rows.length > 0;
};

export const generateCertificate = async (req, res) => {
  try {
    const { studentId, driveId } = req.body;

    if (!studentId || !driveId) {
      return res.status(400).json({
        success: false,
        message: "studentId and driveId are required",
      });
    }

    // The certificate service always recomputes the authoritative eligibility
    // score and drive thresholds. Client-provided score/minScore values are
    // intentionally ignored so they cannot be used to mint an invalid cert.
    const certificate = await issueCertificate({
      studentId: Number(studentId),
      driveId: Number(driveId),
    });

    try {
      await triggerBadgeEvaluation(studentId);
    } catch (jobErr) {
      console.error("Non-fatal: Failed to run badge evaluation job after certificate generation:", jobErr);
    }

    return res.status(201).json({
      success: true,
      certificate,
    });
  } catch (error) {
    console.error("Certificate generation error:", error);
    return res.status(error.statusCode || 400).json({
      success: false,
      message: error.message || "Failed to generate certificate",
      details: error.details || undefined,
    });
  }
};

export const getCertificate = async (req, res) => {
  try {
    const { id } = req.params;
    const certificate = await getCertificateById(Number(id));

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found",
      });
    }

    const userId = await resolveRequestIntUserId(req);
    const isOwner = userId !== null && Number(certificate.student_id) === Number(userId);
    const isAdmin = req.user?.role === "admin";
    const isAuthorizedMentor =
      req.user?.role === "mentor" && (await isMentorAuthorizedForCertificate(userId, certificate));

    if (!isOwner && !isAdmin && !isAuthorizedMentor) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You are not authorized to view this certificate",
      });
    }

    return res.status(200).json({
      success: true,
      certificate,
    });
  } catch (error) {
    console.error("Error retrieving certificate:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export const verifyCertificate = async (req, res) => {
  try {
    const verificationCode = req.params.verificationCode || req.params.uuid || req.params.code;
    if (!verificationCode) {
      return res.status(400).json({ valid: false, message: "Verification code is required" });
    }

    const certificate = await verifyCertificateByCode(verificationCode);
    if (!certificate) {
      return res.status(404).json({
        valid: false,
        verified: false,
        message: "No certificate found for this verification code",
      });
    }

    if (certificate.revoked) {
      return res.status(410).json({
        valid: false,
        verified: false,
        message: "Certificate has been revoked",
        verificationCode: certificate.verificationCode,
      });
    }

    return res.status(200).json({
      valid: true,
      verified: true,
      studentName: certificate.studentName,
      collegeName: certificate.collegeName,
      driveName: certificate.driveName,
      companyName: certificate.companyName,
      skillDomain: certificate.skillDomain,
      issuedAt: certificate.issuedAt,
      issuedBy: certificate.issuedBy,
      verificationCode: certificate.verificationCode,
    });
  } catch (error) {
    console.error("Error verifying certificate:", error);
    return res.status(500).json({
      valid: false,
      verified: false,
      message: "Internal Server Error",
    });
  }
};

export const revokeCertificate = async (req, res) => {
  try {
    const { id } = req.params;
    const certificate = await revokeCertificateById(Number(id));

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found or already revoked",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Certificate revoked successfully",
    });
  } catch (error) {
    console.error("Error revoking certificate:", error);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};
