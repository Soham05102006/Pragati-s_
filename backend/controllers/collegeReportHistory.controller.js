import * as service from '../services/collegeReportHistory.service.js';
import { resolveCollegeId } from '../services/collegeContext.service.js';

const resolveScopedCollegeId = async (req, res) => {
    if (req.user?.role === 'admin') return { allowed: true, collegeId: null };
    const collegeId = await resolveCollegeId(req.user);
    if (!collegeId) {
        res.status(404).json({
            success: false,
            message: 'College profile not found for this user.',
        });
        return { allowed: false, collegeId: null };
    }
    return { allowed: true, collegeId };
};

const getHistory = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const history = await service.listHistory(req.query, scope.collegeId);

        res.status(200).json({
            success: true,
            data: history,
        });
    } catch (error) {
        next(error);
    }
};

const getHistoryById = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const historyItem = await service.getHistoryById(req.params.id, scope.collegeId);

        if (!historyItem) {
            return res.status(404).json({
                success: false,
                message: 'History record not found',
            });
        }

        res.status(200).json({
            success: true,
            data: historyItem,
        });
    } catch (error) {
        next(error);
    }
};

const deleteHistoryById = async (req, res, next) => {
    try {
        const scope = await resolveScopedCollegeId(req, res);
        if (!scope.allowed) return;
        const deleted = await service.deleteHistoryById(req.params.id, scope.collegeId);

        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: 'History record not found',
            });
        }

        res.status(200).json({
            success: true,
            message: 'History record deleted successfully',
        });
    } catch (error) {
        next(error);
    }
};

export {
    getHistory,
    getHistoryById,
    deleteHistoryById,
};
