// admin.college.controller.js

import * as service from '../services/admin.college.service.js';
import { sendApprovalEmail }   from '../services/college.email.service.js';
import { sendRejectionEmail }  from '../services/college.email.service.js';
import { sendSuspensionEmail } from '../services/college.email.service.js';

const listColleges = async (req, res) => {
    try {
        const { colleges, total } = await service.listColleges(req.query);
        res.status(200).json({
            colleges,
            total,
            page:  parseInt(req.query.page)  || 1,
            limit: parseInt(req.query.limit) || 20,
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const getCollegeById = async (req, res) => {
    try {
        const college = await service.getCollegeById(req.params.id);
        if (!college) {
            return res.status(404).json({ message: 'College not found' });
        }
        res.json(college);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const getCollegeStats = async (req, res) => {
    try {
        const stats = await service.getCollegeStats(req.params.id);
        if (!stats) {
            return res.status(404).json({ message: 'Stats not found' });
        }
        res.json(stats);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const approveCollege = async (req, res) => {
    try {
        const college = await service.approveCollege(req.params.id);

        if (!college) {
            return res.status(404).json({ message: 'College not found' });
        }
        if (college.alreadyApproved) {
            return res.status(400).json({ error: 'College is already approved.' });
        }

        try {
            await sendApprovalEmail(college.email, college.name);
        } catch (emailErr) {
            console.error('Approval email failed:', emailErr.message);
        }

        res.json({
            success: true,
            message: 'College approved and notification email sent.',
            college: {
                collegeId:  college.collegeId,
                status:     college.status,
                verifiedAt: college.verifiedAt,
            },
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const rejectCollege = async (req, res) => {
    try {
        const { reason } = req.body;
        const college = await service.rejectCollege(req.params.id, reason);

        if (!college) {
            return res.status(404).json({ message: 'College not found' });
        }

        try {
            await sendRejectionEmail(college.email, college.name, reason);
        } catch (emailErr) {
            console.error('Rejection email failed:', emailErr.message);
        }

        res.json({
            success: true,
            message: 'College rejected and notification email sent.',
            college: {
                collegeId:       college.collegeId,
                status:          college.status,
                rejectionReason: college.rejectionReason,
            },
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const suspendCollege = async (req, res) => {
    try {
        const { reason } = req.body;
        const college = await service.suspendCollege(req.params.id, reason);

        if (!college) {
            return res.status(404).json({ message: 'College not found' });
        }

        try {
            await sendSuspensionEmail(college.email, college.name, reason);
        } catch (emailErr) {
            console.error('Suspension email failed:', emailErr.message);
        }

        res.json({
            success: true,
            message: 'College suspended and notification email sent.',
            college: {
                collegeId:        college.collegeId,
                status:           college.status,
                suspensionReason: college.suspensionReason,
            },
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const getCollegeRankings = async (req, res) => {
    try {
        const data = await service.getCollegeRankings();
        res.json({ rankings: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const getCollegesNeedingDrives = async (req, res) => {
    try {
        const data = await service.getCollegesNeedingDrives();
        res.json({ colleges: data });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const generateCollegeCode = async (req, res) => {
    try {
        const code = await service.generateUniqueCollegeCode();
        res.status(200).json({ success: true, profileCode: code, collegeCode: code });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

const createCollege = async (req, res) => {
    try {
        const college = await service.createCollege(req.body || {});
        res.status(201).json({
            success: true,
            message: 'College created successfully',
            college,
        });
    } catch (err) {
        res.status(err.statusCode || 500).json({ success: false, error: err.message, message: err.message });
    }
};

const assignCollegeCode = async (req, res) => {
    try {
        const updated = await service.assignCollegeCode(req.params.id, req.body || {});
        if (!updated) {
            return res.status(404).json({ success: false, message: 'College not found' });
        }
        return res.status(200).json({
            success: true,
            message: 'College ID updated successfully',
            college: updated,
        });
    } catch (err) {
        return res.status(err.statusCode || 500).json({ success: false, error: err.message, message: err.message });
    }
};

export {
    listColleges,
    getCollegeById,
    getCollegeStats,
    approveCollege,
    rejectCollege,
    suspendCollege,
    getCollegeRankings,
    getCollegesNeedingDrives,
    generateCollegeCode,
    createCollege,
    assignCollegeCode,
};
