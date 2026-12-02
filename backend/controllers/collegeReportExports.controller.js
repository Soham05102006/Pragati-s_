import * as service from '../services/collegeReportExports.service.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';

const resolveScopedCollegeId = async (req, res) => {
    if (req.user?.role === 'admin') return { allowed: true, collegeId: null };
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
        res.status(404).json({
            success: false,
            message: 'College profile not found for this user.',
            data: null,
        });
        return { allowed: false, collegeId: null };
    }
    return { allowed: true, collegeId };
};

const getExports = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const exportsData = await service.listExports(req.query, scope.collegeId);
        res.status(200).json({
            success: true,
            data: exportsData,
        });
    } catch (error) {
        next(error);
    }
};

const createExport = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const exportRecord = await service.createExport(req.body, scope.collegeId);
        res.status(201).json({
            success: true,
            data: exportRecord,
        });
    } catch (error) {
        if (error?.statusCode === 404) {
            return res.status(404).json({ success: false, message: error.message, data: null });
        }
        next(error);
    }
};

const getExportById = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const exportRecord = await service.getExportById(req.params.id, scope.collegeId);
        if (!exportRecord) {
            return res.status(404).json({
                success: false,
                message: 'Export record not found',
                data: null,
            });
        }
        res.status(200).json({
            success: true,
            data: exportRecord,
        });
    } catch (error) {
        next(error);
    }
};

const streamExport = async (req, res, next, format) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const result = await service.exportReport(req.params.id, format, scope.collegeId);
        res.setHeader('Content-Type', result.contentType);
        res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
        return res.send(result.buffer);
    } catch (error) {
        if (error?.statusCode === 404) {
            return res.status(404).json({ success: false, message: error.message, data: null });
        }
        next(error);
    }
};

const exportReportPdf = (req, res, next) => streamExport(req, res, next, 'pdf');
const exportReportExcel = (req, res, next) => streamExport(req, res, next, 'excel');
const exportReportCsv = (req, res, next) => streamExport(req, res, next, 'csv');

export {
    getExports,
    createExport,
    getExportById,
    exportReportPdf,
    exportReportExcel,
    exportReportCsv,
};
export default {
    getExports,
    createExport,
    getExportById,
    exportReportPdf,
    exportReportExcel,
    exportReportCsv,
};
