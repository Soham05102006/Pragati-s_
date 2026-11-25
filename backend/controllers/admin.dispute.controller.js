// backend/controllers/admin.dispute.controller.js

import {
  listDisputes,
  getDisputeById as getDisputeByIdService,
  markInReview,
  resolveDispute as resolveDisputeService,
  escalateDispute as escalateDisputeService,
  addInternalNote,
} from "../services/admin.dispute.service.js";

// Helper: strictly verify admin authorization
const checkAdminAuth = (req, res) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      message: "Forbidden: Admin access required",
    });
    return false;
  }
  return true;
};

// Helper: safely resolve actor integer ID from authenticated identity
const getActorId = (user) => {
  if (!user) return null;
  const rawId = user.id ?? user.userId ?? user.uid;
  const numId = Number(rawId);
  return Number.isSafeInteger(numId) && numId > 0 ? numId : null;
};

// Helper: validate dispute ID param
const parseDisputeId = (idParam) => {
  const num = Number(idParam);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
};

// GET /api/v1/admin/disputes
export const getDisputes = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const { type, status, priority, search, page, limit } = req.query;

    const result = await listDisputes({
      type,
      status,
      priority,
      search,
      page,
      limit,
    });

    return res.status(200).json({
      success: true,
      data: {
        disputes: result.disputes,
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit) || 1,
      },
    });
  } catch (error) {
    console.error("Error in getDisputes:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// GET /api/v1/admin/disputes/:id
export const getDispute = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const disputeId = parseDisputeId(req.params.id);
    if (!disputeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid dispute ID",
      });
    }

    const dispute = await getDisputeByIdService(disputeId, { includeNotes: true });

    if (!dispute) {
      return res.status(404).json({
        success: false,
        message: "Dispute not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: dispute,
    });
  } catch (error) {
    console.error("Error in getDispute:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// PATCH /api/v1/admin/disputes/:id/review
export const reviewDispute = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const disputeId = parseDisputeId(req.params.id);
    if (!disputeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid dispute ID",
      });
    }

    const reviewerId = getActorId(req.user);
    if (!reviewerId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: reviewer identity could not be verified",
      });
    }

    const result = await markInReview(disputeId, reviewerId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Dispute not found",
      });
    }

    if (result.invalidTransition) {
      return res.status(400).json({
        success: false,
        message: `Cannot move dispute to in_review from ${result.currentStatus}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dispute marked as in review",
      data: result,
    });
  } catch (error) {
    console.error("Error in reviewDispute:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// PATCH /api/v1/admin/disputes/:id/resolve
export const resolveDispute = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const disputeId = parseDisputeId(req.params.id);
    if (!disputeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid dispute ID",
      });
    }

    const { resolution } = req.body;
    if (!resolution || typeof resolution !== 'string' || !resolution.trim()) {
      return res.status(400).json({
        success: false,
        message: "Resolution details are required",
      });
    }

    const resolverId = getActorId(req.user);
    if (!resolverId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: resolver identity could not be verified",
      });
    }

    const result = await resolveDisputeService(disputeId, resolution.trim(), resolverId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Dispute not found",
      });
    }

    if (result.invalidTransition) {
      return res.status(400).json({
        success: false,
        message: `Cannot resolve dispute from ${result.currentStatus}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dispute resolved successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error in resolveDispute:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// PATCH /api/v1/admin/disputes/:id/escalate
export const escalateDispute = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const disputeId = parseDisputeId(req.params.id);
    if (!disputeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid dispute ID",
      });
    }

    const { reason } = req.body;
    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Escalation reason is required",
      });
    }

    const escalatorId = getActorId(req.user);
    if (!escalatorId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: escalator identity could not be verified",
      });
    }

    const result = await escalateDisputeService(disputeId, reason.trim(), escalatorId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Dispute not found",
      });
    }

    if (result.invalidTransition) {
      return res.status(400).json({
        success: false,
        message: `Cannot escalate dispute from ${result.currentStatus}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dispute escalated successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error in escalateDispute:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// POST /api/v1/admin/disputes/:id/notes
export const addDisputeNote = async (req, res) => {
  try {
    if (!checkAdminAuth(req, res)) return;

    const disputeId = parseDisputeId(req.params.id);
    if (!disputeId) {
      return res.status(400).json({
        success: false,
        message: "Invalid dispute ID",
      });
    }

    const { note } = req.body;
    if (!note || typeof note !== 'string' || !note.trim()) {
      return res.status(400).json({
        success: false,
        message: "Internal note text is required",
      });
    }

    const adminId = getActorId(req.user);
    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: admin identity could not be verified",
      });
    }

    const result = await addInternalNote(disputeId, note.trim(), adminId);

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Dispute not found",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Internal note added successfully",
      data: result,
    });
  } catch (error) {
    console.error("Error in addDisputeNote:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
