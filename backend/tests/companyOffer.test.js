const { test, after } = require("node:test");
const assert = require("node:assert/strict");

const { pool } = require("../config/db");
const offerService = require("../modules/company/services/companyOffer.service");
const companyOfferRoutes = require("../modules/company/routes/companyOffer.routes");

after(() => {
  pool.end().catch(() => {});
});

test("generateOfferLetterText formats offer details correctly into text file content", () => {
  const mockOffer = {
    offerLetterNumber: "OFFER-1001",
    createdAt: "2026-08-26",
    companyName: "Acme Corp",
    candidateName: "John Doe",
    candidateEmail: "john@example.com",
    role: "Senior Software Engineer",
    package: "18 LPA",
    joiningDate: "2026-09-15",
    status: "ACCEPTED"
  };

  const text = offerService.generateOfferLetterText(mockOffer);

  assert.ok(text.includes("OFFER LETTER"));
  assert.ok(text.includes("Reference Number: OFFER-1001"));
  assert.ok(text.includes("Dear John Doe"));
  assert.ok(text.includes("Position / Role: Senior Software Engineer"));
  assert.ok(text.includes("Annual Package : 18 LPA"));
  assert.ok(text.includes("Joining Date   : 2026-09-15"));
});

test("companyOffer.routes exposes GET /:id/download endpoint", () => {
  const downloadRoute = companyOfferRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/:id/download"
  );

  assert.ok(downloadRoute, "Expected route /:id/download to be defined");
  assert.equal(downloadRoute.route.methods.get, true);
});
