import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import adminProfileRoutes from "../routes/admin.profile.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "development-jwt-secret-not-for-production-change-in-env";
let server;
let baseUrl;
let adminToken;
let studentToken;
let adminUserId;
let originalAdmin;

before(async () => {
  assert.ok(TEST_SECRET, "JWT_SECRET must be configured");

  // Get or seed real admin user from DB
  const adminRes = await pool.query("SELECT * FROM users WHERE role = 'admin' LIMIT 1");
  if (adminRes.rows.length > 0) {
    originalAdmin = adminRes.rows[0];
    adminUserId = originalAdmin.id;
  } else {
    const createdAdmin = await pool.query(
      `INSERT INTO users (full_name, email, role, username, bio, department, designation, settings, preferences)
       VALUES ('Integration Test Admin', 'profile.admin@pragati.test', 'admin', 'profileadmin', 'Initial Bio', 'Administration', 'Super Admin', '{}'::jsonb, '{}'::jsonb)
       RETURNING *`
    );
    originalAdmin = createdAdmin.rows[0];
    adminUserId = originalAdmin.id;
  }

  // Get or seed student user
  const studentRes = await pool.query("SELECT id FROM users WHERE role = 'student' LIMIT 1");
  let studentUserId = studentRes.rows[0]?.id;
  if (!studentUserId) {
    const createdStudent = await pool.query(
      "INSERT INTO users (full_name, email, role, username) VALUES ('Test Student', 'profile.student@pragati.test', 'student', 'profilestudent') RETURNING id"
    );
    studentUserId = createdStudent.rows[0].id;
  }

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
  app.use("/api/v1/admin/profile", adminProfileRoutes);

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  // Restore original admin record if needed
  if (adminUserId && originalAdmin) {
    try {
      await pool.query(
        `UPDATE users
         SET full_name = $1,
             phone = $2,
             bio = $3,
             department = $4,
             designation = $5,
             settings = $6::jsonb,
             preferences = $7::jsonb,
             updated_at = NOW()
         WHERE id = $8`,
        [
          originalAdmin.full_name,
          originalAdmin.phone,
          originalAdmin.bio,
          originalAdmin.department,
          originalAdmin.designation,
          JSON.stringify(originalAdmin.settings || {}),
          JSON.stringify(originalAdmin.preferences || {}),
          adminUserId
        ]
      );
    } catch (e) {
      console.error("Cleanup error in after():", e.message);
    }
  }

  if (server) {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
  await pool.end();
});

test("1. RBAC: Unauthenticated requests to /api/v1/admin/profile return 401", async () => {
  const getRes = await fetch(`${baseUrl}/api/v1/admin/profile`);
  assert.equal(getRes.status, 401);

  const putRes = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fullName: "New Name" }),
  });
  assert.equal(putRes.status, 401);
});

test("2. RBAC: Non-admin users (students) receive 403 on admin profile endpoints", async () => {
  const getRes = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(getRes.status, 403);

  const putRes = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${studentToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ fullName: "Hacker Admin" }),
  });
  assert.equal(putRes.status, 403);
});

test("3. GET: Admin can retrieve live profile and settings from PostgreSQL", async () => {
  const res = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.profile, "Response must include profile object");
  assert.equal(data.profile.id, adminUserId);
  assert.equal(data.profile.role, "admin");
  assert.ok(Array.isArray(data.profile.permissions), "Profile must include permissions array");
  assert.ok(data.profile.permissions.includes("manage_drives"));
  assert.ok(data.profile.contactInfo, "Profile must include contactInfo");
});

test("4. PUT: Admin can update profile fields (bio, phone, department, designation)", async () => {
  const updatedBio = "Chief Executive Systems Officer for Pragati Enterprise Placement Grid";
  const updatedPhone = "+91-9876543299";
  const updatedDept = "Enterprise Infrastructure Operations";
  const updatedDesig = "Executive Director of IT";

  const res = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      bio: updatedBio,
      phone: updatedPhone,
      department: updatedDept,
      designation: updatedDesig,
    }),
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.profile.bio, updatedBio);
  assert.equal(data.profile.phone, updatedPhone);
  assert.equal(data.profile.department, updatedDept);
  assert.equal(data.profile.designation, updatedDesig);

  // Directly verify database persistence in PostgreSQL users table
  const dbCheck = await pool.query(
    "SELECT bio, phone, department, designation FROM users WHERE id = $1",
    [adminUserId]
  );
  assert.equal(dbCheck.rows[0].bio, updatedBio);
  assert.equal(dbCheck.rows[0].phone, updatedPhone);
  assert.equal(dbCheck.rows[0].department, updatedDept);
  assert.equal(dbCheck.rows[0].designation, updatedDesig);
});

test("5. PUT: Admin can update settings and portal preferences JSON", async () => {
  const newPreferences = {
    emailNotifications: false,
    weeklyDigest: true,
    autoArchive: true,
    twoFactorAuth: true,
    systemAlerts: false,
    itemsPerPage: "50",
    timezone: "Europe/London",
  };

  const res = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${adminToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      preferences: newPreferences,
      settings: newPreferences,
      contactInfo: {
        timezone: "Europe/London",
      },
    }),
  });

  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.profile.preferences.autoArchive, true);
  assert.equal(data.profile.preferences.itemsPerPage, "50");
  assert.equal(data.profile.contactInfo.timezone, "Europe/London");

  // Verify subsequent GET reflects updated settings
  const getRes = await fetch(`${baseUrl}/api/v1/admin/profile`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  assert.equal(getData.profile.preferences.autoArchive, true);
  assert.equal(getData.profile.preferences.twoFactorAuth, true);
  assert.equal(getData.profile.preferences.timezone, "Europe/London");

  // Verify PostgreSQL JSONB column persistence
  const dbCheck = await pool.query(
    "SELECT preferences, settings FROM users WHERE id = $1",
    [adminUserId]
  );
  assert.equal(dbCheck.rows[0].preferences.autoArchive, true);
  assert.equal(dbCheck.rows[0].preferences.timezone, "Europe/London");
});

