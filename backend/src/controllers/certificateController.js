import certificateService from "../services/certificateService.js";

export const getCertificates = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const certificates = await certificateService.getCertificatesForStudent(studentId);
    res.status(200).json({ success: true, data: certificates });
  } catch (error) {
    next(error);
  }
};

export const getCertificateDetails = async (req, res, next) => {
  try {
    const { certificateId } = req.validatedParams || req.params;
    const studentId = req.user.id;
    const certificate = await certificateService.getCertificateDetails(studentId, certificateId);
    res.status(200).json({ success: true, data: certificate });
  } catch (error) {
    next(error);
  }
};

export const downloadCertificate = async (req, res, next) => {
  try {
    const { certificateId } = req.validatedParams || req.params;
    const studentId = req.user.id;
    const downloadData = await certificateService.downloadCertificate(studentId, certificateId);
    res.status(200).json({ success: true, data: downloadData });
  } catch (error) {
    next(error);
  }
};

export const getCertificateHistory = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const history = await certificateService.getCertificateHistory(studentId);
    res.status(200).json({ success: true, data: history });
  } catch (error) {
    next(error);
  }
};

export const verifyCertificate = async (req, res, next) => {
  try {
    const { certificateNumber } = req.validatedParams || req.params;
    const verificationResult = await certificateService.verifyCertificate(certificateNumber);
    res.status(200).json({ success: true, data: verificationResult });
  } catch (error) {
    next(error);
  }
};

export const generateCertificate = async (req, res, next) => {
  try {
    const studentId = req.user.id;
    const payload = req.validatedBody || req.body;
    const certificate = await certificateService.generateCertificate(studentId, payload);
    res.status(201).json({ success: true, data: certificate });
  } catch (error) {
    next(error);
  }
};

export const reissueCertificate = async (req, res, next) => {
  try {
    const { certificateId } = req.validatedParams || req.params;
    const studentId = req.user.id;
    const certificate = await certificateService.reissueCertificate(studentId, certificateId);
    res.status(200).json({ success: true, data: certificate });
  } catch (error) {
    next(error);
  }
};

export default {
  getCertificates,
  getCertificateDetails,
  downloadCertificate,
  getCertificateHistory,
  verifyCertificate,
  generateCertificate,
  reissueCertificate,
};