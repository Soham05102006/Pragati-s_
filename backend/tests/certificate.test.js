import test from "node:test";
import assert from "node:assert/strict";

import {
  validateCertificateGeneration,
  validateCertificateIdParam,
  validateCertificateNumberParam,
} from "../src/validators/certificateValidation.js";
import {
  generateCertificateNumber,
  buildCertificateDownloadUrl,
  evaluateEligibility,
} from "../src/utils/certificateHelpers.js";
import certificateRoutes from "../src/routes/certificateRoutes.js";

const createMockResponse = () => {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
};

test("valid certificate generation validation accepts a well-formed payload", () => {
  const req = {
    body: {
      courseName: "Advanced JavaScript",
      templateId: 2,
      issueDate: "2024-01-01",
      courseCompletion: true,
      assessmentCompletion: true,
      projectCompletion: true,
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateGeneration(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, undefined);
  assert.equal(req.validatedBody.courseName, "Advanced JavaScript");
  assert.equal(req.validatedBody.templateId, 2);
});

test("invalid certificate generation validation returns a 400 response", () => {
  const req = {
    body: {
      courseName: "   ",
      templateId: 0,
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateGeneration(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /courseName|templateId/);
});

test("valid certificate ID validation accepts a positive integer parameter", () => {
  const req = {
    params: {
      certificateId: "42",
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateIdParam(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.validatedParams.certificateId, 42);
});

test("invalid certificate ID validation returns a 400 response", () => {
  const req = {
    params: {
      certificateId: "abc",
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateIdParam(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /certificateId/);
});

test("valid certificate number validation accepts a non-empty string parameter", () => {
  const req = {
    params: {
      certificateNumber: "CERT-42-ABC123",
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateNumberParam(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.validatedParams.certificateNumber, "CERT-42-ABC123");
});

test("invalid certificate number validation returns a 400 response", () => {
  const req = {
    params: {
      certificateNumber: "   ",
    },
  };
  const res = createMockResponse();
  let nextCalled = false;

  validateCertificateNumberParam(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /certificateNumber/);
});

test("certificate number generation includes the student ID and expected format", () => {
  const certificateNumber = generateCertificateNumber(42);

  assert.match(certificateNumber, /^CERT-42-[0-9A-F]{8}$/i);
  assert.equal(certificateNumber.startsWith("CERT-42-"), true);
});

test("eligibility is marked eligible only when all required completions are true", () => {
  const result = evaluateEligibility({
    courseCompletion: true,
    assessmentCompletion: true,
    projectCompletion: true,
  });

  assert.equal(result.eligible, true);
  assert.equal(result.eligibilityStatus, "Eligible");
  assert.equal(result.courseCompletion, true);
  assert.equal(result.assessmentCompletion, true);
  assert.equal(result.projectCompletion, true);
});

test("eligibility is marked not eligible when any required completion is false", () => {
  const result = evaluateEligibility({
    courseCompletion: true,
    assessmentCompletion: false,
    projectCompletion: true,
  });

  assert.equal(result.eligible, false);
  assert.equal(result.eligibilityStatus, "Not Eligible");
  assert.equal(result.assessmentCompletion, false);
  assert.equal(result.details.assessmentCompletion, false);
});

test("certificate download URL contains the certificate number and download path", () => {
  const originalBaseUrl = process.env.CERTIFICATE_BASE_URL;

  process.env.CERTIFICATE_BASE_URL = "https://example.test/certificates";

  try {
    const url = buildCertificateDownloadUrl("CERT-42-ABC123");
    assert.equal(url, "https://example.test/certificates/CERT-42-ABC123/download");
  } finally {
    if (originalBaseUrl === undefined) {
      delete process.env.CERTIFICATE_BASE_URL;
    } else {
      process.env.CERTIFICATE_BASE_URL = originalBaseUrl;
    }
  }
});

test("all required certificate routes are registered", () => {
  const routePaths = certificateRoutes.stack
    .filter((layer) => layer.route)
    .map((layer) => layer.route.path);

  assert.ok(routePaths.includes("/certificates"));
  assert.ok(routePaths.includes("/certificates/history"));
  assert.ok(routePaths.includes("/certificates/verify/:certificateNumber"));
  assert.ok(routePaths.includes("/certificates/:certificateId"));
  assert.ok(routePaths.includes("/certificates/:certificateId/download"));
  assert.ok(routePaths.includes("/certificates/generate"));
  assert.ok(routePaths.includes("/certificates/:certificateId/reissue"));
});
