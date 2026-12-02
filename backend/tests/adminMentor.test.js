import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import adminMentorRoutes from "../routes/admin.mentor.routes.js";
import adminCourseRoutes from "../routes/admin.course.routes.js";
import mentorRoutes from "../routes/mentor.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "development-jwt-secret-not-for-production-change-in-env";
let server;
let baseUrl;
let adminToken;
let mentorToken;
let studentToken;
let testMentorId;
let testUserId;
let testNewMentorId;
let testDriveId;
let testCompanyId;

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured");

  // Create JWT tokens for testing
  adminToken = jwt.sign({ id: 999, userId: 999, role: "admin" }, TEST_SECRET, { expiresIn: "1h" });
  studentToken = jwt.sign({ id: 998, userId: 998, role: "student" }, TEST_SECRET, { expiresIn: "1h" });

  const app = express();
  app.use(express.json());
  app.use("/api/v1/admin/mentors", adminMentorRoutes);
  app.use("/api/v1/admin/courses", adminCourseRoutes);
  app.use("/api/v1/mentor", mentorRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  // Cleanup any created test entities
  if (testMentorId) {
    try {
      await pool.query("DELETE FROM mentor_batch_assignments WHERE mentor_id = $1", [testMentorId]);
      await pool.query("DELETE FROM mentor_admin_audit_logs WHERE mentor_id = $1", [testMentorId]);
      await pool.query("DELETE FROM mentors WHERE id = $1", [testMentorId]);
    } catch {}
  }
  if (testNewMentorId) {
    try {
      await pool.query("DELETE FROM mentor_batch_assignments WHERE mentor_id = $1", [testNewMentorId]);
      await pool.query("DELETE FROM mentor_admin_audit_logs WHERE mentor_id = $1", [testNewMentorId]);
      await pool.query("DELETE FROM mentors WHERE id = $1", [testNewMentorId]);
    } catch {}
  }
  if (testUserId) {
    try {
      await pool.query("DELETE FROM users WHERE id = $1", [testUserId]);
    } catch {}
  }
  if (testDriveId) {
    try {
      await pool.query("DELETE FROM mentor_batch_assignments WHERE drive_id = $1", [testDriveId]);
      await pool.query("DELETE FROM recruitment_drives WHERE id = $1", [testDriveId]);
    } catch {}
  }
  if (testCompanyId) {
    try {
      await pool.query("DELETE FROM companies WHERE id = $1", [testCompanyId]);
    } catch {}
  }
  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
  await pool.end();
});

test("RBAC: Unauthenticated requests to /api/v1/admin/mentors are rejected with 401", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/mentors`);
  assert.equal(res.status, 401);
});

test("RBAC: Non-admin users (students) receive 403 on admin mentor routes", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/mentors`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(res.status, 403);
});

test("Security: /api/v1/admin/courses/mentors is protected by admin authentication", async () => {
  const unauthRes = await fetch(`${baseUrl}/api/v1/admin/courses/mentors`);
  assert.equal(unauthRes.status, 401);

  const studentRes = await fetch(`${baseUrl}/api/v1/admin/courses/mentors`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(studentRes.status, 403);
});

test("Validation: Mentor registration rejects invalid payloads (missing password, short password)", async () => {
  const resNoPass = await fetch(`${baseUrl}/api/v1/admin/mentors`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Test Mentor",
      email: "test_nopass@pragati.edu",
      expertise: ["React"],
    }),
  });
  assert.equal(resNoPass.status, 400);

  const resShortPass = await fetch(`${baseUrl}/api/v1/admin/mentors`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Test Mentor",
      email: "test_shortpass@pragati.edu",
      password: "short",
      expertise: ["React"],
    }),
  });
  assert.equal(resShortPass.status, 400);
});

test("Onboarding & Audit: Admin can successfully register a new mentor", async () => {
  const uniqueEmail = `mentor_audit_${Date.now()}@pragati.test`;
  const res = await fetch(`${baseUrl}/api/v1/admin/mentors`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Audit Test Mentor",
      email: uniqueEmail,
      password: "SecurePassword123!",
      expertise: ["Node.js", "PostgreSQL"],
      bio: "Automated test mentor profile",
      phone: "+91 9999988888",
    }),
  });

  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.mentor?.id);
  assert.equal(data.mentor.email, uniqueEmail);

  testMentorId = data.mentor.id;
  testUserId = data.mentor.user_id;

  // Verify audit log entry
  const auditRes = await pool.query(
    "SELECT * FROM mentor_admin_audit_logs WHERE mentor_id = $1 AND action = 'REGISTER'",
    [testMentorId]
  );
  assert.equal(auditRes.rows.length, 1);
  assert.equal(auditRes.rows[0].action, "REGISTER");
});

test("Listing: listMentors returns coalesced names, emails, and active batch counts", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/mentors?search=Audit`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.mentors));
  assert.ok(data.total >= 1);

  const found = data.mentors.find((m) => m.id === testMentorId);
  assert.ok(found, "Registered test mentor should be present in search results");
  assert.equal(found.name, "Audit Test Mentor");
  assert.equal(found.email.toLowerCase(), found.email);
  assert.equal(typeof found.activeBatches, "number");
});

test("Status Management: Admin can toggle mentor status and changes are audited", async () => {
  // Deactivate mentor
  const toggleRes = await fetch(`${baseUrl}/api/v1/admin/mentors/${testMentorId}/status`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ isActive: false }),
  });
  assert.equal(toggleRes.status, 200);
  const toggleData = await toggleRes.json();
  assert.equal(toggleData.data.isActive, false);

  // Verify in database
  const dbCheck = await pool.query("SELECT is_active FROM mentors WHERE id = $1", [testMentorId]);
  assert.equal(dbCheck.rows[0].is_active, false);

  // Inactive mentor is blocked by mentorAuth.middleware
  mentorToken = jwt.sign({ id: testUserId, userId: testUserId, role: "mentor" }, TEST_SECRET, { expiresIn: "1h" });
  const profileRes = await fetch(`${baseUrl}/api/v1/mentor/profile`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(profileRes.status, 403, "Inactive mentor must be blocked with 403");

  // Reactivate mentor
  const reactivateRes = await fetch(`${baseUrl}/api/v1/admin/mentors/${testMentorId}/status`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ isActive: true }),
  });
  assert.equal(reactivateRes.status, 200);
});

test("Assignment & Replacement: Assigning and replacing mentor preserves audit and sets status", async () => {
  // Register second mentor for replacement
  const newEmail = `replacement_${Date.now()}@pragati.test`;
  const regRes = await fetch(`${baseUrl}/api/v1/admin/mentors`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: "Replacement Mentor",
      email: newEmail,
      password: "SecurePassword123!",
      expertise: ["React", "TypeScript"],
    }),
  });
  assert.equal(regRes.status, 201);
  const regData = await regRes.json();
  testNewMentorId = regData.mentor.id;

  // Ensure a valid recruitment_drive exists on clean/unseeded databases
  const compRes = await pool.query(
    `INSERT INTO companies (name, email, status)
     VALUES ($1, $2, 'approved')
     RETURNING id`,
    [`Mentor Test Corp ${Date.now()}`, `mentor_corp_${Date.now()}@pragati.test`]
  );
  testCompanyId = compRes.rows[0].id;
  const drvRes = await pool.query(
    `INSERT INTO recruitment_drives (title, company_id, status)
     VALUES ($1, $2, 'active')
     RETURNING id`,
    [`Mentor Test Drive ${Date.now()}`, testCompanyId]
  );
  testDriveId = drvRes.rows[0].id;

  // Assign original mentor to a batch
  const testBatchId = `TEST-BATCH-${Date.now()}`;
  const assignRes = await fetch(`${baseUrl}/api/v1/admin/mentors/${testMentorId}/assign`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      courseId: 1,
      driveId: testDriveId,
      batchId: testBatchId,
      title: "Automated Test Batch",
    }),
  });
  assert.equal(assignRes.status, 200);
  const assignData = await assignRes.json();
  assert.equal(assignData.assignment.status, "active");

  // Replace mentor
  const replaceRes = await fetch(`${baseUrl}/api/v1/admin/mentors/${testMentorId}/replace`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      newMentorId: testNewMentorId,
      batchId: testBatchId,
      reason: "Scheduling conflict for semester cohort",
    }),
  });
  assert.equal(replaceRes.status, 200);
  const replaceData = await replaceRes.json();
  assert.equal(replaceData.assignment.mentor_id, testNewMentorId);
  assert.equal(replaceData.assignment.status, "active");

  // Verify old assignment is marked 'replaced' with reason
  const oldAssignCheck = await pool.query(
    "SELECT * FROM mentor_batch_assignments WHERE mentor_id = $1 AND batch_id = $2",
    [testMentorId, testBatchId]
  );
  assert.equal(oldAssignCheck.rows[0].status, "replaced");
  assert.equal(oldAssignCheck.rows[0].replacement_reason, "Scheduling conflict for semester cohort");
  assert.equal(oldAssignCheck.rows[0].replaced_by_mentor_id, testNewMentorId);

  // Verify audit log contains REPLACE action
  const auditCheck = await pool.query(
    "SELECT * FROM mentor_admin_audit_logs WHERE mentor_id = $1 AND action = 'REPLACE'",
    [testMentorId]
  );
  assert.equal(auditCheck.rows.length, 1);
});

