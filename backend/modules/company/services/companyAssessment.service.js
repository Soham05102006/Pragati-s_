const repository = require("../repositories/companyAssessment.repository");

const getAssessmentsService = async (params) => {
  return await repository.getAssessmentsRepo(params);
};

const getAssessmentByIdService = async (id) => {
  return await repository.getAssessmentByIdRepo(id);
};

const createAssessmentService = async (body) => {
  return await repository.createAssessmentRepo(body);
};

const updateAssessmentService = async (
  id,
  body
) => {
  return await repository.updateAssessmentRepo(id, body);
};

const archiveAssessmentService = async (id) => {
  return await repository.archiveAssessmentRepo(id);
};

const assignAssessmentService = async (
  assessmentId,
  driveId
) => {
  return await repository.assignAssessmentRepo(
    assessmentId,
    driveId
  );
};

module.exports = {
  getAssessmentsService,
  getAssessmentByIdService,
  createAssessmentService,
  updateAssessmentService,
  archiveAssessmentService,
  assignAssessmentService
};