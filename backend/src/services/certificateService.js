import Certificate from "../models/certificateModel.js";
import CertificateTemplate from "../models/certificateTemplateModel.js";
import CertificateVerification from "../models/certificateVerificationModel.js";
import CertificateDownload from "../models/certificateDownloadModel.js";
import CertificateEligibility from "../models/certificateEligibilityModel.js";
import { generateCertificateNumber, buildCertificateDownloadUrl, evaluateEligibility } from "../utils/certificateHelpers.js";

const getCertificatesForStudent = async (studentId) => {
  const certificates = await Certificate.findAll({
    where: { studentId },
    order: [["created_at", "DESC"]],
  });
  return certificates;
};

const getCertificateDetails = async (studentId, certificateId) => {
  const certificate = await Certificate.findOne({
    where: { id: certificateId, studentId },
  });

  if (!certificate) {
    const error = new Error("Certificate not found or access denied");
    error.status = 404;
    throw error;
  }

  return certificate;
};

const downloadCertificate = async (studentId, certificateId) => {
  const certificate = await getCertificateDetails(studentId, certificateId);

  const [downloadRecord, created] = await CertificateDownload.findOrCreate({
    where: { certificateId: certificate.id },
    defaults: {
      downloadCount: 1,
      lastDownloadedAt: new Date(),
      downloadUrl: buildCertificateDownloadUrl(certificate.certificateNumber),
    },
  });

  if (!created) {
    downloadRecord.downloadCount += 1;
    downloadRecord.lastDownloadedAt = new Date();
    downloadRecord.downloadUrl = buildCertificateDownloadUrl(certificate.certificateNumber);
    await downloadRecord.save();
  }

  return {
    certificateId: certificate.id,
    certificateNumber: certificate.certificateNumber,
    downloadUrl: downloadRecord.downloadUrl,
    downloadCount: downloadRecord.downloadCount,
    lastDownloadedAt: downloadRecord.lastDownloadedAt,
  };
};

const getCertificateHistory = async (studentId) => {
  const history = await Certificate.findAll({
    where: { studentId },
    order: [["updated_at", "DESC"]],
  });

  return history.map((record) => ({
    id: record.id,
    certificateNumber: record.certificateNumber,
    courseName: record.courseName,
    status: record.status,
    eligibilityStatus: record.eligibilityStatus,
    issueDate: record.issueDate,
    reissued: record.reissued,
    updatedAt: record.updatedAt,
  }));
};

const verifyCertificate = async (certificateNumber) => {
  const certificate = await Certificate.findOne({
    where: { certificateNumber },
  });

  if (!certificate) {
    const error = new Error("Certificate not found");
    error.status = 404;
    throw error;
  }

  const [verification] = await CertificateVerification.findOrCreate({
    where: { certificateId: certificate.id, certificateNumber },
    defaults: {
      status: "Verified",
      verifierDetails: JSON.stringify({ verifiedAt: new Date().toISOString() }),
      notes: "Certificate verified successfully",
      verifiedAt: new Date(),
    },
  });

  if (verification.status !== "Verified") {
    verification.status = "Verified";
    verification.verifierDetails = JSON.stringify({ verifiedAt: new Date().toISOString() });
    verification.notes = "Certificate verified successfully";
    verification.verifiedAt = new Date();
    await verification.save();
  }

  return {
    certificateId: certificate.id,
    certificateNumber: certificate.certificateNumber,
    status: verification.status,
    certificateDetails: {
      studentId: certificate.studentId,
      courseName: certificate.courseName,
      issueDate: certificate.issueDate,
      eligibilityStatus: certificate.eligibilityStatus,
      status: certificate.status,
      reissued: certificate.reissued,
    },
    verification: {
      id: verification.id,
      verifiedAt: verification.verifiedAt,
      verifierDetails: verification.verifierDetails,
      notes: verification.notes,
    },
  };
};

const generateCertificate = async (studentId, payload) => {
  const eligibility = evaluateEligibility(payload);

  if (!eligibility.eligible) {
    const error = new Error("Student is not eligible for certificate generation");
    error.status = 400;
    throw error;
  }

  const certificateNumber = generateCertificateNumber(studentId);
  const template = payload.templateId
    ? await CertificateTemplate.findByPk(payload.templateId)
    : null;

  if (payload.templateId && !template) {
    const error = new Error("Certificate template not found");
    error.status = 404;
    throw error;
  }

  const templateId = template ? template.id : null;

  const certificate = await Certificate.create({
    studentId,
    templateId,
    certificateNumber,
    courseName: payload.courseName,
    issueDate: payload.issueDate || new Date(),
    status: "Issued",
    eligibilityStatus: eligibility.eligibilityStatus,
    courseCompletion: eligibility.courseCompletion,
    assessmentCompletion: eligibility.assessmentCompletion,
    projectCompletion: eligibility.projectCompletion,
  });

  await CertificateEligibility.create({
    studentId,
    courseCompletion: eligibility.courseCompletion,
    assessmentCompletion: eligibility.assessmentCompletion,
    projectCompletion: eligibility.projectCompletion,
    eligible: eligibility.eligible,
    eligibilityStatus: eligibility.eligibilityStatus,
    details: eligibility.details,
  });

  return {
    id: certificate.id,
    certificateNumber: certificate.certificateNumber,
    courseName: certificate.courseName,
    issueDate: certificate.issueDate,
    status: certificate.status,
    eligibilityStatus: certificate.eligibilityStatus,
    template: template
      ? {
          id: template.id,
          name: template.name,
          description: template.description,
        }
      : null,
  };
};

const reissueCertificate = async (studentId, certificateId) => {
  const certificate = await getCertificateDetails(studentId, certificateId);

  certificate.reissued = true;
  certificate.reissuedAt = new Date();
  certificate.status = "Reissued";
  await certificate.save();

  return {
    id: certificate.id,
    certificateNumber: certificate.certificateNumber,
    status: certificate.status,
    reissued: certificate.reissued,
    reissuedAt: certificate.reissuedAt,
  };
};

export default {
  getCertificatesForStudent,
  getCertificateDetails,
  downloadCertificate,
  getCertificateHistory,
  verifyCertificate,
  generateCertificate,
  reissueCertificate,
};
