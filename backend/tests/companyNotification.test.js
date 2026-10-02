const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  validateRecipient,
  sendNotification,
  scheduleNotification
} = require("../modules/company/controllers/companyNotification.controller");
const companyNotificationRoutes = require("../modules/company/routes/companyNotification.routes");

test("validateRecipient rejects missing, null, or empty recipient with 400 validation error message", () => {
  const missingResult = validateRecipient({});
  assert.equal(missingResult.valid, false);
  assert.equal(missingResult.message, "Please select a recipient");

  const nullResult = validateRecipient({ recipientGroup: null });
  assert.equal(nullResult.valid, false);
  assert.equal(nullResult.message, "Please select a recipient");

  const emptyResult = validateRecipient({ recipientGroup: "" });
  assert.equal(emptyResult.valid, false);
  assert.equal(emptyResult.message, "Please select a recipient");

  const whitespaceResult = validateRecipient({ recipientGroup: "   " });
  assert.equal(whitespaceResult.valid, false);
  assert.equal(whitespaceResult.message, "Please select a recipient");
});

test("validateRecipient rejects invalid recipient group", () => {
  const invalidResult = validateRecipient({ recipientGroup: "non_existent_group" });
  assert.equal(invalidResult.valid, false);
  assert.equal(invalidResult.message, "Invalid recipient specified");
});

test("validateRecipient accepts valid recipient groups and IDs", () => {
  const validGroups = ["all", "shortlisted", "interview", "offer", "custom"];
  for (const group of validGroups) {
    const res = validateRecipient({ recipientGroup: group });
    assert.equal(res.valid, true);
    assert.equal(res.value, group);
  }

  const idResult = validateRecipient({ recipientId: 42 });
  assert.equal(idResult.valid, true);
  assert.equal(idResult.value, 42);
});

test("sendNotification controller returns 400 Bad Request when recipient is missing", async () => {
  const req = {
    body: {
      title: "Interview Reminder",
      message: "Please attend your interview tomorrow."
    }
  };

  let statusCode = null;
  let jsonResponse = null;
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          jsonResponse = data;
          return data;
        }
      };
    }
  };

  await sendNotification(req, res, () => {});

  assert.equal(statusCode, 400);
  assert.equal(jsonResponse.success, false);
  assert.equal(jsonResponse.error, "Please select a recipient");
});

test("sendNotification controller returns 400 Bad Request when recipient is invalid", async () => {
  const req = {
    body: {
      recipientGroup: "unknown_target",
      title: "Interview Reminder",
      message: "Please attend your interview tomorrow."
    }
  };

  let statusCode = null;
  let jsonResponse = null;
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          jsonResponse = data;
          return data;
        }
      };
    }
  };

  await sendNotification(req, res, () => {});

  assert.equal(statusCode, 400);
  assert.equal(jsonResponse.success, false);
  assert.equal(jsonResponse.error, "Invalid recipient specified");
});

test("scheduleNotification controller returns 400 Bad Request when recipient is missing", async () => {
  const req = {
    body: {
      title: "Scheduled Notice",
      message: "Will send later."
    }
  };

  let statusCode = null;
  let jsonResponse = null;
  const res = {
    status: (code) => {
      statusCode = code;
      return {
        json: (data) => {
          jsonResponse = data;
          return data;
        }
      };
    }
  };

  await scheduleNotification(req, res, () => {});

  assert.equal(statusCode, 400);
  assert.equal(jsonResponse.success, false);
  assert.equal(jsonResponse.error, "Please select a recipient");
});

test("companyNotification.routes defines POST /send and POST /schedule endpoints", () => {
  const sendRoute = companyNotificationRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/send"
  );
  assert.ok(sendRoute, "Expected route /send to be defined");
  assert.equal(sendRoute.route.methods.post, true);

  const scheduleRoute = companyNotificationRoutes.stack.find(
    (layer) => layer.route && layer.route.path === "/schedule"
  );
  assert.ok(scheduleRoute, "Expected route /schedule to be defined");
  assert.equal(scheduleRoute.route.methods.post, true);
});
