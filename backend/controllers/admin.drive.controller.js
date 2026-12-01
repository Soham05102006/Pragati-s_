
// admin.drive.controller.js

import * as service from '../services/admin.drive.service.js';

// Convert drive_33 into integer 33
const parseDriveId = (id) => {
  const numericId = Number(
    String(id).replace(/^drive_/, '')
  );

  return Number.isInteger(numericId) && numericId > 0
    ? numericId
    : null;
};

export const listDrives = async (req, res) => {
  try {
    const { search, company, status, stage, page, limit } = req.query;

    const currentPage = parseInt(page, 10) || 1;
    const currentLimit = parseInt(limit, 10) || 20;

    const result = await service.listDrives({
      search,
      company,
      status,
      stage,
      page: currentPage,
      limit: currentLimit,
    });

    res.status(200).json({
      drives: result.drives,
      total: result.total,
      page: currentPage,
      limit: currentLimit,
    });
  } catch (err) {
    console.error('[listDrives] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const createDrive = async (req, res) => {
  try {
    const { title, companyId, criteria, applicationDeadline } = req.body;

    const drive = await service.createDrive({
      title,
      companyId,
      criteria,
      applicationDeadline,
      createdBy: req.user.userId,
    });

    res.status(201).json({
      message: 'Recruitment drive created successfully.',
      drive,
    });
  } catch (err) {
    console.error('[createDrive] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const getDriveById = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const drive = await service.getDriveById(driveId);

    if (!drive) {
      return res.status(404).json({ message: 'Drive not found' });
    }

    res.status(200).json(drive);
  } catch (err) {
    console.error('[getDriveById] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const updateDrive = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const drive = await service.updateDrive(driveId, req.body);

    if (!drive) {
      return res.status(404).json({ message: 'Drive not found' });
    }

    res.status(200).json({
      message: 'Drive updated successfully.',
      drive,
    });
  } catch (err) {
    console.error('[updateDrive] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const advanceDrive = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const result = await service.advanceDrive(driveId, req.user.userId);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    if (result.error === 'FROZEN') {
      return res.status(400).json({ error: 'Pipeline is frozen.' });
    }

    if (result.error === 'FINAL_STAGE') {
      return res.status(400).json({
        error: 'Drive is already at the final stage.',
      });
    }

    res.status(200).json({
      message: 'Drive advanced to next stage.',
      drive: { id: `drive_${driveId}`, ...result },
    });
  } catch (err) {
    console.error('[advanceDrive] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const freezeDrive = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const result = await service.freezeDrive(driveId, req.user.userId);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    if (result.error === 'ALREADY_FROZEN') {
      return res.status(400).json({ error: 'Drive is already frozen.' });
    }

    res.status(200).json({
      message: 'Pipeline frozen. No further changes allowed until unfrozen.',
      drive: { id: `drive_${driveId}`, ...result },
    });
  } catch (err) {
    console.error('[freezeDrive] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const unfreezeDrive = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const result = await service.unfreezeDrive(driveId);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    if (result.error === 'NOT_FROZEN') {
      return res.status(400).json({
        error: 'Drive is not currently frozen.',
      });
    }

    res.status(200).json({
      message: 'Pipeline unfrozen. Changes are now permitted.',
      drive: { id: `drive_${driveId}`, ...result },
    });
  } catch (err) {
    console.error('[unfreezeDrive] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const getCandidates = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const { stage, page, limit } = req.query;

    const currentPage = parseInt(page, 10) || 1;
    const currentLimit = parseInt(limit, 10) || 20;

    const result = await service.getCandidates(driveId, {
      stage,
      page: currentPage,
      limit: currentLimit,
    });

    res.status(200).json({
      driveId: `drive_${driveId}`,
      candidates: result.candidates,
      total: result.total,
      page: currentPage,
      limit: currentLimit,
    });
  } catch (err) {
    console.error('[getCandidates] Error:', err);
    res.status(500).json({ error: err.message });
  }
};
export const moveCandidate = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const { studentId, targetStage } = req.body;

    if (!studentId || !targetStage) {
      return res.status(400).json({
        error: 'studentId and targetStage are required.',
      });
    }

    // Convert stu_1 into integer 1
    const numericStudentId = Number(
      String(studentId).replace(/^stu_/, '')
    );

    if (!Number.isInteger(numericStudentId) || numericStudentId <= 0) {
      return res.status(400).json({
        error: 'Invalid student ID',
      });
    }

    const result = await service.moveCandidate(
      driveId,
      numericStudentId,
      targetStage
    );

    if (result.error === 'DRIVE_NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    if (result.error === 'STUDENT_NOT_FOUND') {
      return res.status(404).json({
        message: 'Student is not enrolled in this drive',
      });
    }

    if (result.error === 'FROZEN') {
      return res.status(400).json({ error: 'Pipeline is frozen.' });
    }

    return res.status(200).json({
      message: `Candidate moved to ${targetStage} stage.`,
      studentId: `stu_${numericStudentId}`,
      driveId: `drive_${driveId}`,
      previousStage: result.previousStage,
      currentStage: result.currentStage,
      movedAt: result.movedAt,
    });
  } catch (err) {
    console.error('[moveCandidate] Error:', err);
    return res.status(500).json({ error: err.message });
  }
};
    
export const shortlistCandidates = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const { criteria } = req.body;

    const result = await service.shortlistCandidates(driveId, criteria);

    if (result.error === 'NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    if (result.error === 'FROZEN') {
      return res.status(400).json({ error: 'Pipeline is frozen.' });
    }

    res.status(200).json({
      message: `Shortlisting criteria applied. ${result.shortlisted} candidates shortlisted.`,
      shortlisted: result.shortlisted,
      totalEvaluated: result.totalEvaluated,
      driveId: `drive_${driveId}`,
      stage: 'shortlist',
    });
  } catch (err) {
    console.error('[shortlistCandidates] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const assignTest = async (req, res) => {
  try {
    const rawAssessmentId = req.body.assessmentId || req.body.testId;

    const assessmentId = typeof rawAssessmentId === 'string'
      ? parseInt(rawAssessmentId.replace('assess_', ''), 10) || rawAssessmentId
      : rawAssessmentId;

    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const result = await service.assignTest(driveId, assessmentId);

    if (result.error === 'ASSESSMENT_NOT_FOUND') {
      return res.status(400).json({
        error: 'Assessment does not exist.',
      });
    }

    if (result.error === 'DRIVE_NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    res.status(200).json({
      message: 'Assessment linked to drive. Will activate at Screening stage.',
      driveId: `drive_${driveId}`,
      assessmentId,
    });
  } catch (err) {
    console.error('[assignTest] Error:', err);
    res.status(500).json({ error: err.message });
  }
};

export const assignCourse = async (req, res) => {
  try {
    const driveId = parseDriveId(req.params.id);

    if (!driveId) {
      return res.status(400).json({ error: 'Invalid drive ID' });
    }

    const { courseId } = req.body;

    const result = await service.assignCourse(driveId, courseId);

    if (result.error === 'COURSE_NOT_FOUND') {
      return res.status(400).json({ error: 'Course does not exist.' });
    }

    if (result.error === 'DRIVE_NOT_FOUND') {
      return res.status(404).json({ message: 'Drive not found' });
    }

    res.status(200).json({
      message: 'Training program linked to drive. Activates at Training stage.',
      driveId: `drive_${driveId}`,
      courseId,
    });
  } catch (err) {
    console.error('[assignCourse] Error:', err);
    res.status(500).json({ error: err.message });
  }
};
