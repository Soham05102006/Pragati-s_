const service = require("../services/companyAssessment.service");

const getAssessments = async (req, res, next) => {
  try {
    const data = await service.getAssessmentsService({
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 10,
      search: req.query.search || "",
      type: req.query.type || "",
      difficulty: req.query.difficulty || "",
    });

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getAssessmentById = async (
  req,
  res,
  next
) => {
  try {
    const data =
      await service.getAssessmentByIdService(
        req.params.id
      );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: "Assessment not found",
      });
    }

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const createAssessment = async (
  req,
  res,
  next
) => {
  try {
    const data =
      await service.createAssessmentService(
        { ...req.body, createdBy: req.user.id || req.user.userId || req.user.uid }
      );

    res.status(201).json({
      success: true,
      message:
        "Assessment created successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateAssessment = async (
  req,
  res,
  next
) => {
  try {
    await service.updateAssessmentService(
      req.params.id,
      req.body
    );

    res.status(200).json({
      success: true,
      message:
        "Assessment updated successfully",
    });
  } catch (error) {
    next(error);
  }
};

const deleteAssessment = async (
  req,
  res,
  next
) => {
  try {
    await service.archiveAssessmentService(
      req.params.id
    );

    res.status(200).json({
      success: true,
      message:
        "Assessment archived successfully",
    });
  } catch (error) {
    next(error);
  }
};

const assignAssessment = async (
  req,
  res,
  next
) => {
  try {
    await service.assignAssessmentService(
      req.params.id,
      req.body.driveId
    );

    res.status(200).json({
      success: true,
      message:
        "Assessment assigned successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAssessments,
  getAssessmentById,
  createAssessment,
  updateAssessment,
  deleteAssessment,
  assignAssessment
};