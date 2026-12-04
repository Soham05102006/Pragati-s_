import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import roleMiddleware from "../middleware/roleMiddleware.js";

import {
    createAssessment,
    getAssessments,
    getAssessmentById,
    updateAssessment,
    publishAssessment,
    archiveAssessment,
    createSubmission,
    getSubmissions,
    getAssessmentSubmissions
} from "../controllers/activity.controller.js";

const router = express.Router();

router.post("/assessments", authMiddleware, roleMiddleware("mentor", "admin"), createAssessment);

router.get("/assessments", authMiddleware, getAssessments);
router.get("/assessments/:assessmentId", authMiddleware, getAssessmentById);
router.put("/assessments/:assessmentId", authMiddleware, roleMiddleware("mentor", "admin"), updateAssessment);
router.patch("/assessments/:assessmentId", authMiddleware, roleMiddleware("mentor", "admin"), updateAssessment);
router.patch("/assessments/:assessmentId/publish", authMiddleware, roleMiddleware("mentor", "admin"), publishAssessment);
router.get("/assessments/:assessmentId/submissions", authMiddleware, roleMiddleware("mentor", "admin"), getAssessmentSubmissions);
router.delete("/assessments/:assessmentId", authMiddleware, roleMiddleware("mentor", "admin"), archiveAssessment);

router.post("/submissions", authMiddleware, createSubmission);

router.get("/submissions/:driveId", authMiddleware, roleMiddleware("mentor", "admin", "company"), getSubmissions);

export default router;
