
import * as service from '../services/collegeReports.service.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';
import { resolveUserIntId } from '../utils/userResolver.js';
import { successResponse, errorResponse } from '../utils/responseHandler.js';

const resolveScopedCollegeId = async (req, res) => {
  if (req.user?.role === 'admin') return { allowed: true, collegeId: null };
  const collegeId = await resolveCollegeId(req.user);
  if (!collegeId) {
    res.status(404).json({
      success: false,
      message: 'College profile not found for this user.',
      data: null
    });
    return { allowed: false, collegeId: null };
  }
  return { allowed: true, collegeId };
};

const getReports = async (req, res, next) => {
  try {
    const scope = await resolveScopedCollegeId(req, res);
    if (!scope.allowed) return;

    res.status(200).json({
      success: true,
      data: await service.listReports(req.query, scope.collegeId)
    });
  } catch (error) {
    next(error);
  }
};

const generateReport = async (req, res, next) => {
  try {
    const collegeId = await resolveCollegeId(req.user);

    if (!collegeId) {
      return res.status(404).json({
        success: false,
        message: 'College profile not found for this user.',
        data: null
      });
    }

    const rawUserId =
      req.user?.id ||
      req.user?.uid ||
      req.user?.userId ||
      null;

    let userId = null;

    if (rawUserId) {
      userId = await resolveUserIntId(rawUserId);
    }

    const report = await service.generateReport(
      req.body,
      userId,
      collegeId
    );

    res.status(201).json({
      success: true,
      data: report
    });
  } catch (error) {
    next(error);
  }
};

const getReportById = async (req, res, next) => {
  try {
    const scope = await resolveScopedCollegeId(req, res);
    if (!scope.allowed) return;

    const report = await service.getReportById(req.params.id, scope.collegeId);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
        data: null
      });
    }

    res.status(200).json({
      success: true,
      data: report
    });
  } catch (error) {
    next(error);
  }
};

const deleteReport = async (req, res, next) => {
  try {
    const scope = await resolveScopedCollegeId(req, res);
    if (!scope.allowed) return;

    const deleted = await service.deleteReport(req.params.id, scope.collegeId);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
        data: null
      });
    }

    res.status(200).json({
      success: true,
      message: 'Report deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

const previewReport = async (req, res, next) => {
  try {
    const scope = await resolveScopedCollegeId(req, res);
    if (!scope.allowed) return;

    const preview = await service.previewReport(req.params.id, scope.collegeId);

    if (!preview) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
        data: null
      });
    }

    res.status(200).json({
      success: true,
      data: preview
    });
  } catch (error) {
    next(error);
  }
};

const downloadReport = async (req, res, next) => {
  try {
    const scope = await resolveScopedCollegeId(req, res);
    if (!scope.allowed) return;

    const result = await service.downloadReport(req.params.id, scope.collegeId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Report not found',
        data: null
      });
    }

    res.setHeader('Content-Type', result.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`
    );

    return res.send(result.buffer);
  } catch (error) {
    next(error);
  }
};

const exportAnalytics = async (req, res, next) => {
  try {
    const collegeId = await resolveCollegeId(req.user);

    if (!collegeId) {
      return errorResponse(res, 'College profile not found.', 404);
    }

    const format = req.path.includes('pdf') ? 'pdf' : 'excel';

    const result = await service.exportAnalytics(
      collegeId,
      format,
      req.query.reportType,
      req.query
    );

    res.setHeader('Content-Type', result.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`
    );

    return res.send(result.content);
  } catch (error) {
    next(error);
  }
};

const getAnalyticsReport = (reportType, message) => async (req, res, next) => {
  try {
    const collegeId = await resolveCollegeId(req.user);

    if (!collegeId) {
      return errorResponse(res, 'College profile not found.', 404);
    }

    const result = await service.exportAnalytics(
      collegeId,
      'excel',
      reportType,
      req.query
    );

    return successResponse(
      res,
      { report: result.content, filename: result.filename },
      message
    );
  } catch (error) {
    next(error);
  }
};

const getCompanyReport = getAnalyticsReport(
  'companies',
  'Company report generated successfully.'
);

const getDepartmentReport = getAnalyticsReport(
  'departments',
  'Department report generated successfully.'
);

const getStudentReport = getAnalyticsReport(
  'students',
  'Student report generated successfully.'
);

export {
  getReports,
  generateReport,
  getReportById,
  deleteReport,
  previewReport,
  downloadReport,
  exportAnalytics,
  getCompanyReport,
  getDepartmentReport,
  getStudentReport,
};

export default {
  getReports,
  generateReport,
  getReportById,
  deleteReport,
  previewReport,
  downloadReport,
  exportAnalytics,
  getCompanyReport,
  getDepartmentReport,
  getStudentReport,
};
