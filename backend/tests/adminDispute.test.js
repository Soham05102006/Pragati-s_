import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import adminDisputeRoutes from "../routes/admin.dispute.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "development-jwt-secret-not-for-production-change-in-env";
let server;
let baseUrl;
let adminToken;
let studentToken;
let adminUserId;
let studentUserId;
let mentorUserId;
let testDisputeId1;
let testDisputeId2;

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured");

  // Locate or seed test users
  const adminRes = await pool.query("SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1");
  const studentRes = await pool.query("SELECT id FROM users WHERE role = 'student' ORDER BY id ASC LIMIT 1");
  const mentorRes = await pool.query("SELECT id FROM users WHERE role = 'mentor' ORDER BY id ASC LIMIT 1");

  if (adminRes.rows.length > 0) {
    adminUserId = adminRes.rows[0].id;
  } else {
    const createdAdmin = await pool.query(
      "INSERT INTO users (full_name, email, role, username) VALUES ('Test Admin', 'dispute.admin@test.com', 'admin', 'disputeadmin') RETURNING id"
    );
    adminUserId = createdAdmin.rows[0].id;
  }

  if (studentRes.rows.length > 0) {
    studentUserId = studentRes.rows[0].id;
  } else {
    const createdStudent = await pool.query(
      "INSERT INTO users (full_name, email, role, username) VALUES ('Test Student', 'dispute.student@test.com', 'student', 'disputestudent') RETURNING id"
    );
    studentUserId = createdStudent.rows[0].id;
  }

  mentorUserId = mentorRes.rows[0]?.id || studentUserId;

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

  // Seed two test dispute records
  const d1 = await pool.query(
    `INSERT INTO disputes (filed_by_id, filed_by_role, against_id, against_role, dispute_type, description, status, priority)
     VALUES ($1, 'student', $2, 'mentor', 'mentor', 'Mentor was unreachable for sessions', 'open', 'high')
     RETURNING id`,
    [studentUserId, mentorUserId]
  );
  testDisputeId1 = d1.rows[0].id;

  const d2 = await pool.query(
    `INSERT INTO disputes (filed_by_id, filed_by_role, against_id, against_role, dispute_type, description, status, priority)
     VALUES ($1, 'student', $2, 'mentor', 'payment', 'Extra unauthorized registration fee charged', 'open', 'medium')
     RETURNING id`,
    [studentUserId, mentorUserId]
  );
  testDisputeId2 = d2.rows[0].id;

  // Launch test Express application
  const app = express();
  app.use(express.json());
  app.use("/api/v1/admin/disputes", adminDisputeRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  // Clean up created disputes and logs
  const ids = [testDisputeId1, testDisputeId2].filter(Boolean);
  if (ids.length > 0) {
    try {
      await pool.query("DELETE FROM dispute_admin_audit_logs WHERE dispute_id = ANY($1)", [ids]);
      await pool.query("DELETE FROM dispute_notes WHERE dispute_id = ANY($1)", [ids]);
      await pool.query("DELETE FROM disputes WHERE id = ANY($1)", [ids]);
    } catch (e) {
      console.error("Cleanup error in after():", e);
    }
  }

  if (server) {
    await new Promise((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
  await pool.end();
});

test("1. RBAC: Unauthenticated requests to /api/v1/admin/disputes return 401", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes`);
  assert.equal(res.status, 401);
});

test("2. RBAC: Non-admin users (students) receive 403 on admin dispute endpoints", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(res.status, 403);
});

test("3. Listing: Admin can retrieve paginated dispute list with search and filter", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes?status=open&search=unreachable`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.ok(Array.isArray(json.data.disputes));
  assert.ok(json.data.total >= 1);
  const found = json.data.disputes.find((d) => d.id === testDisputeId1);
  assert.ok(found, "Created test dispute must be returned in query");
  assert.ok(found.filedBy, "dispute must contain populated filedBy object");
  assert.ok(found.against, "dispute must contain populated against object");
});

test("4. Details: Admin can retrieve full dispute details with notes and timeline", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.data.id, testDisputeId1);
  assert.ok(Array.isArray(json.data.timeline));
  assert.ok(json.data.timeline.length >= 1);
});

test("5. Lifecycle: Admin transitions dispute to in_review", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}/review`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.data.status, "in_review");

  // Verify DB state
  const dbCheck = await pool.query(
    "SELECT status, reviewed_by, review_started_at FROM disputes WHERE id = $1",
    [testDisputeId1]
  );
  assert.equal(dbCheck.rows[0].status, "in_review");
  assert.equal(dbCheck.rows[0].reviewed_by, adminUserId);
  assert.ok(dbCheck.rows[0].review_started_at);

  // Verify audit log creation
  const audit = await pool.query(
    "SELECT action, previous_status, new_status FROM dispute_admin_audit_logs WHERE dispute_id = $1 AND action = 'MARK_IN_REVIEW'",
    [testDisputeId1]
  );
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].new_status, "in_review");
});

test("6. State Safety: Transitioning an already reviewed dispute to in_review returns 400", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}/review`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 400);
  const json = await res.json();
  assert.equal(json.success, false);
});

test("7. Notes: Admin can add internal notes to a dispute", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}/notes`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ note: "Contacted mentor via phone; awaiting statement." }),
  });
  assert.equal(res.status, 201);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.data.note, "Contacted mentor via phone; awaiting statement.");

  // Check notes in details query
  const detailRes = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const detailJson = await detailRes.json();
  assert.ok(detailJson.data.notes.some((n) => n.note.includes("Contacted mentor")));
});

test("8. Resolution: Admin resolves an in_review dispute", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId1}/resolve`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ resolution: "Mentor warned; rescheduled sessions allotted to student." }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.data.status, "resolved");

  // Verify DB state
  const dbCheck = await pool.query(
    "SELECT status, resolved_by, resolved_at, resolution FROM disputes WHERE id = $1",
    [testDisputeId1]
  );
  assert.equal(dbCheck.rows[0].status, "resolved");
  assert.equal(dbCheck.rows[0].resolved_by, adminUserId);
  assert.ok(dbCheck.rows[0].resolved_at);

  // Verify resolution audit log
  const audit = await pool.query(
    "SELECT action, previous_status, new_status FROM dispute_admin_audit_logs WHERE dispute_id = $1 AND action = 'RESOLVE'",
    [testDisputeId1]
  );
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].new_status, "resolved");
});

test("9. Escalation: Admin escalates an open dispute to urgent priority", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/disputes/${testDisputeId2}/escalate`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({ reason: "Financial discrepancy over threshold limit" }),
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.success, true);
  assert.equal(json.data.status, "escalated");
  assert.equal(json.data.priority, "urgent");

  // Verify DB state
  const dbCheck = await pool.query(
    "SELECT status, priority, escalated_by, escalated_at FROM disputes WHERE id = $1",
    [testDisputeId2]
  );
  assert.equal(dbCheck.rows[0].status, "escalated");
  assert.equal(dbCheck.rows[0].priority, "urgent");
  assert.equal(dbCheck.rows[0].escalated_by, adminUserId);
  assert.ok(dbCheck.rows[0].escalated_at);

  // Verify escalation audit log
  const audit = await pool.query(
    "SELECT action, previous_status, new_status FROM dispute_admin_audit_logs WHERE dispute_id = $1 AND action = 'ESCALATE'",
    [testDisputeId2]
  );
  assert.equal(audit.rows.length, 1);
  assert.equal(audit.rows[0].new_status, "escalated");
});

