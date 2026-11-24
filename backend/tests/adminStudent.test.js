import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { pool } from "../config/db.js";
import adminStudentRoutes from "../routes/admin.student.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "development-jwt-secret-not-for-production-change-in-env";
let server;
let baseUrl;
let adminToken;
let studentToken;
let adminUserId;
let testStudentId;
let testStudentEmail;

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured");

  // Get or seed admin user
  const adminRes = await pool.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  if (adminRes.rows.length > 0) {
    adminUserId = adminRes.rows[0].id;
  } else {
    const createdAdmin = await pool.query(
      `INSERT INTO users (full_name, email, role, username)
       VALUES ('Integration Admin', 'student.admin@pragati.test', 'admin', 'studentadmin')
       RETURNING id`
    );
    adminUserId = createdAdmin.rows[0].id;
  }

  // Get or seed student user
  const studentUserRes = await pool.query("SELECT id FROM users WHERE role = 'student' LIMIT 1");
  let studentUserId = studentUserRes.rows[0]?.id;
  if (!studentUserId) {
    const createdStudentUser = await pool.query(
      `INSERT INTO users (full_name, email, role, username)
       VALUES ('Regular Student', 'regular.student@pragati.test', 'student', 'regstudent')
       RETURNING id`
    );
    studentUserId = createdStudentUser.rows[0].id;
  }

  // Create or get a student record in `students`
  testStudentEmail = `test_student_${Date.now()}@pragati.test`;
  const studentRecordRes = await pool.query(
    `INSERT INTO students (name, email, status, gpa, enrollment_year)
     VALUES ('Reset Test Student', $1, 'verified', 8.5, 2024)
     RETURNING id`,
    [testStudentEmail]
  );
  testStudentId = studentRecordRes.rows[0].id;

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

  const app = express();
  app.use(express.json());
  app.use("/api/v1/admin/students", adminStudentRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  // Cleanup test student data
  if (testStudentId) {
    try {
      await pool.query("DELETE FROM admin_audit_log WHERE target_type = 'student' AND target_id = $1", [testStudentId]);
      await pool.query("DELETE FROM students WHERE id = $1", [testStudentId]);
      await pool.query("DELETE FROM auth_users WHERE LOWER(email) = LOWER($1)", [testStudentEmail]);
      await pool.query("DELETE FROM users WHERE LOWER(email) = LOWER($1)", [testStudentEmail]);
    } catch (e) {
      console.error("Cleanup error in after():", e.message);
    }
  }

  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
  await pool.end();
});

test("1. RBAC: Unauthenticated requests to /api/v1/admin/students return 401", async () => {
  const getRes = await fetch(`${baseUrl}/api/v1/admin/students`);
  assert.equal(getRes.status, 401);

  const resetRes = await fetch(`${baseUrl}/api/v1/admin/students/${testStudentId}/reset-pw`, {
    method: "POST",
  });
  assert.equal(resetRes.status, 401);
});

test("2. RBAC: Non-admin users (students) receive 403 on admin student endpoints", async () => {
  const getRes = await fetch(`${baseUrl}/api/v1/admin/students`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(getRes.status, 403);

  const resetRes = await fetch(`${baseUrl}/api/v1/admin/students/${testStudentId}/reset-pw`, {
    method: "POST",
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(resetRes.status, 403);
});

test("3. Listing: Admin can retrieve paginated student list", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/students`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);

  const data = await res.json();
  assert.ok(Array.isArray(data.students || data));
});

test("4. Password Reset: Admin can reset student password, generating temporary credentials", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/students/${testStudentId}/reset-pw`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 200);

  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.temporaryPassword, "Temporary password must be generated");
  assert.ok(data.temporaryPassword.length >= 8, "Password must be at least 8 characters");

  // Verify auth_users has the new bcrypt password hash
  const authRes = await pool.query(
    "SELECT password_hash FROM auth_users WHERE LOWER(email) = LOWER($1)",
    [testStudentEmail]
  );
  assert.ok(authRes.rows.length > 0, "auth_users record must exist");

  const isBcryptMatch = await bcrypt.compare(data.temporaryPassword, authRes.rows[0].password_hash);
  assert.equal(isBcryptMatch, true, "Bcrypt hash in database must match the temporary password");

  // Verify audit log
  const auditRes = await pool.query(
    "SELECT * FROM admin_audit_log WHERE action = 'RESET_STUDENT_PASSWORD' AND target_id = $1",
    [testStudentId]
  );
  assert.ok(auditRes.rows.length > 0, "Audit log entry must be created");
});

test("5. Error Handling: Resetting password for non-existent student returns 404", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/students/99999999/reset-pw`, {
    method: "POST",
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(res.status, 404);
});

