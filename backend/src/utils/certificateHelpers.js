import { randomUUID } from "crypto";

export const generateCertificateNumber = (studentId) => {
  const uniqueSuffix = randomUUID().split("-")[0].toUpperCase();
  return `CERT-${studentId}-${uniqueSuffix}`;
};

export const buildCertificateDownloadUrl = (certificateNumber) => {
  const baseUrl = process.env.CERTIFICATE_BASE_URL || "https://pragati.example.com/certificates";
  return `${baseUrl}/${encodeURIComponent(certificateNumber)}/download`;
};

export const evaluateEligibility = (payload) => {
  const courseCompletion = payload.courseCompletion === true;
  const assessmentCompletion = payload.assessmentCompletion === true;
  const projectCompletion = payload.projectCompletion === true;

  const eligible = courseCompletion && assessmentCompletion && projectCompletion;

  return {
    courseCompletion,
    assessmentCompletion,
    projectCompletion,
    eligible,
    eligibilityStatus: eligible ? "Eligible" : "Not Eligible",
    details: {
      courseCompletion,
      assessmentCompletion,
      projectCompletion,
    },
  };
};
