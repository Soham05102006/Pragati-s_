import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import adminAssessmentRoutes from "../routes/admin.assessment.routes.js";
import adminDriveRoutes from "../routes/admin.drive.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "development-jwt-secret-not-for-production-change-in-env";
let server;
let baseUrl;
let adminToken;
let studentToken;
let testAssessmentId;
let testDriveId;
let mcqQuestionId;
let codingQuestionId;

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured");

  // Get real admin user from DB for foreign key constraint on created_by
  const adminRes = await pool.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  let adminUserId = adminRes.rows[0]?.id;
  if (!adminUserId) {
    const userRes = await pool.query("SELECT id FROM users LIMIT 1");
    adminUserId = userRes.rows[0]?.id || 1;
  }

  const studentRes = await pool.query("SELECT id FROM users WHERE role = 'student' LIMIT 1");
  let studentUserId = studentRes.rows[0]?.id || 998;

  adminToken = jwt.sign(
    { id: adminUserId, userId: adminUserId, role: "admin" },
    TEST_SECRET,
    { expiresIn: "1h" }
  );

  studentToken = jwt.sign(
    { id: studentUserId, userId: studentUserId, role: "student" },
    TEST_SECRET,
    { expiresIn: "1h" }
  );

  // Find or create a test drive
  const driveRes = await pool.query("SELECT id FROM recruitment_drives LIMIT 1");
  if (driveRes.rows.length > 0) {
    testDriveId = driveRes.rows[0].id;
  } else {
    // Check if company exists
    const compRes = await pool.query("SELECT id FROM companies LIMIT 1");
    let companyId;
    if (compRes.rows.length > 0) {
      companyId = compRes.rows[0].id;
    } else {
      const newComp = await pool.query("INSERT INTO companies (name) VALUES ('Assessment Test Company') RETURNING id");
      companyId = newComp.rows[0].id;
    }
    const newDrive = await pool.query(
      "INSERT INTO recruitment_drives (title, company_id, status) VALUES ('Test Drive', $1, 'active') RETURNING id",
      [companyId]
    );
    testDriveId = newDrive.rows[0].id;
  }

  const app = express();
  app.use(express.json());
  app.use("/api/v1/admin/assessments", adminAssessmentRoutes);
  app.use("/api/v1/admin/drives", adminDriveRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (testAssessmentId) {
    try {
      await pool.query("DELETE FROM assessment_assignments WHERE assessment_id = $1", [testAssessmentId]);
      await pool.query("UPDATE recruitment_drives SET assigned_test_id = NULL WHERE assigned_test_id = $1", [testAssessmentId]);
      await pool.query("DELETE FROM assessments WHERE id = $1", [testAssessmentId]);
    } catch (e) {
      console.error("Cleanup error in after():", e.message);
    }
  }
  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
  await pool.end();
});

test("1. RBAC: Unauthenticated requests to /api/v1/admin/assessments return 401", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/assessments`);
  assert.equal(res.status, 401);

  const postRes = await fetch(`${baseUrl}/api/v1/admin/assessments/1/questions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questionText: "Test", options: ["A", "B"] }),
  });
  assert.equal(postRes.status, 401);
});

test("2. RBAC: Non-admin users (students) receive 403 on admin assessment endpoints", async () => {
  const postRes = await fetch(`${baseUrl}/api/v1/admin/assessments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${studentToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title: "Student assessment attempt" }),
  });
  assert.equal(postRes.status, 403);

  const qRes = await fetch(`${baseUrl}/api/v1/admin/assessments/1/questions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${studentToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ questionText: "Test", options: ["A", "B"] }),
  });
  assert.equal(qRes.status, 403);
});

test("3. CRUD: Admin can create a new assessment", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/assessments`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: "Integration Test Assessment",
      description: "Assessment for automated test verification",
      type: "MCQ",
      difficulty: "Medium",
      timeLimitMinutes: 45,
      totalMarks: 100,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 201, `Expected 201 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);
  assert.ok(data.assessment?.id, "Assessment must have an id");
  testAssessmentId = data.assessment.id;
});

test("4. Question CRUD: Admin can add an MCQ question (POST /:id/questions)", async () => {
  assert.ok(testAssessmentId, "testAssessmentId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}/questions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "MCQ",
      questionText: "What is the capital of France?",
      options: ["Berlin", "Madrid", "Paris", "Rome"],
      correctAnswer: "C",
      correctOption: 2,
      marks: 5,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 201, `Expected 201 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);
  assert.ok(data.question?.id, "New question must have an id");
  mcqQuestionId = data.question.id;
  assert.equal(data.question.type, "MCQ");
  assert.equal(data.question.marks, 5);
  assert.equal(data.question.options.length, 4);
});

test("5. Question CRUD: Admin can add a Coding question (POST /:id/questions)", async () => {
  assert.ok(testAssessmentId, "testAssessmentId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}/questions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "CODING",
      problemStatement: "Write a function to reverse a string.",
      languages: ["JavaScript", "Python", "Java"],
      sampleInput: "hello",
      sampleOutput: "olleh",
      marks: 20,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 201, `Expected 201 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);
  assert.ok(data.question?.id, "Coding question must have an id");
  codingQuestionId = data.question.id;
  assert.equal(data.question.type, "CODING");
  assert.ok(Array.isArray(data.question.languages));
  assert.equal(data.question.languages.length, 3);
});

test("6. Question CRUD: Admin can update a question (PUT /:id/questions/:questionId)", async () => {
  assert.ok(mcqQuestionId, "mcqQuestionId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}/questions/${mcqQuestionId}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      questionText: "What is the capital of France? (Updated)",
      marks: 10,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 200, `Expected 200 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);
  assert.equal(data.question.questionText, "What is the capital of France? (Updated)");
  assert.equal(data.question.marks, 10);
});

test("7. Question CRUD: Admin can delete a question (DELETE /:id/questions/:questionId)", async () => {
  assert.ok(codingQuestionId, "codingQuestionId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}/questions/${codingQuestionId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${adminToken}`,
    },
  });

  const bodyText = await res.text();
  assert.equal(res.status, 200, `Expected 200 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);

  // Confirm deleted from assessment
  const getRes = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  const questions = getData.assessment.questions || [];
  const found = questions.some((q) => String(q.id) === String(codingQuestionId));
  assert.equal(found, false, "Deleted question should not be in questions array");
});

test("8. Drive Assignment: Admin can assign assessment to drive via POST /api/v1/admin/assessments/:id/assign", async () => {
  assert.ok(testAssessmentId, "testAssessmentId must be set");
  assert.ok(testDriveId, "testDriveId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/assessments/${testAssessmentId}/assign`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      driveId: testDriveId,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 200, `Expected 200 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.equal(data.success, true);
  assert.equal(data.assessmentId, testAssessmentId);
  assert.equal(data.driveId, testDriveId);
});

test("9. Drive Assignment Alias: Admin can assign test via POST /api/v1/admin/drives/:id/assign-test", async () => {
  assert.ok(testAssessmentId, "testAssessmentId must be set");
  assert.ok(testDriveId, "testDriveId must be set");

  const res = await fetch(`${baseUrl}/api/v1/admin/drives/${testDriveId}/assign-test`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      testId: testAssessmentId,
    }),
  });

  const bodyText = await res.text();
  assert.equal(res.status, 200, `Expected 200 but got ${res.status}: ${bodyText}`);
  const data = JSON.parse(bodyText);
  assert.ok(data.message.includes("Assessment linked to drive"));
});
