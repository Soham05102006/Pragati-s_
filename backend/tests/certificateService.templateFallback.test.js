import test from "node:test";
import assert from "node:assert/strict";

import certificateService from "../src/services/certificateService.js";
import Certificate from "../src/models/certificateModel.js";
import CertificateTemplate from "../src/models/certificateTemplateModel.js";
import CertificateEligibility from "../src/models/certificateEligibilityModel.js";

const restore = (originals) => {
  Object.entries(originals).forEach(([objectName, original]) => {
    if (originals[objectName].object && originals[objectName].key) {
      originals[objectName].object[originals[objectName].key] = original;
    }
  });
};

test("generateCertificate throws 404 when a referenced template does not exist", async () => {
  const originalTemplateFindByPk = CertificateTemplate.findByPk;

  CertificateTemplate.findByPk = async () => null;

  try {
    await assert.rejects(
      certificateService.generateCertificate(7, {
        courseName: "Test Course",
        templateId: 999,
        courseCompletion: true,
        assessmentCompletion: true,
        projectCompletion: true,
      }),
      (error) => {
        assert.equal(error.status, 404);
        assert.equal(error.message, "Certificate template not found");
        return true;
      },
    );
  } finally {
    CertificateTemplate.findByPk = originalTemplateFindByPk;
  }
});

test("generateCertificate succeeds with a valid templateId", async () => {
  const originalTemplateFindByPk = CertificateTemplate.findByPk;
  const originalCertificateCreate = Certificate.create;
  const originalEligibilityCreate = CertificateEligibility.create;

  CertificateTemplate.findByPk = async () => ({
    id: 2,
    name: "Standard Template",
    description: "Standard OAuth course",
  });
  Certificate.create = async (payload) => ({
    id: 8,
    certificateNumber: "CERT-7-DEF456",
    courseName: payload.courseName,
    issueDate: payload.issueDate,
    status: payload.status,
    eligibilityStatus: payload.eligibilityStatus,
  });
  CertificateEligibility.create = async () => ({ ok: true });

  try {
    const result = await certificateService.generateCertificate(7, {
      courseName: "Valid Template Course",
      templateId: 2,
      courseCompletion: true,
      assessmentCompletion: true,
      projectCompletion: true,
    });

    assert.equal(result.id, 8);
    assert.equal(result.template.name, "Standard Template");
    assert.equal(result.template.description, "Standard OAuth course");
  } finally {
    CertificateTemplate.findByPk = originalTemplateFindByPk;
    Certificate.create = originalCertificateCreate;
    CertificateEligibility.create = originalEligibilityCreate;
  }
});

test("generateCertificate succeeds without templateId when eligibility conditions are true", async () => {
  const originalTemplateFindByPk = CertificateTemplate.findByPk;
  const originalCertificateCreate = Certificate.create;
  const originalEligibilityCreate = CertificateEligibility.create;
  let capturedPayload = null;

  CertificateTemplate.findByPk = originalTemplateFindByPk;
  Certificate.create = async (payload) => {
    capturedPayload = payload;
    return {
      id: 9,
      certificateNumber: "CERT-7-GHI789",
      courseName: payload.courseName,
      issueDate: payload.issueDate,
      status: payload.status,
      eligibilityStatus: payload.eligibilityStatus,
    };
  };
  CertificateEligibility.create = async () => ({ ok: true });

  try {
    const result = await certificateService.generateCertificate(7, {
      courseName: "No Template Course",
      courseCompletion: true,
      assessmentCompletion: true,
      projectCompletion: true,
    });

    assert.equal(capturedPayload.templateId, null);
    assert.equal(result.id, 9);
  } finally {
    CertificateTemplate.findByPk = originalTemplateFindByPk;
    Certificate.create = originalCertificateCreate;
    CertificateEligibility.create = originalEligibilityCreate;
  }
});
