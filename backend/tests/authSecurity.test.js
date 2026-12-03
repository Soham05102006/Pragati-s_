import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import authMiddleware from "../middleware/authMiddleware.js";
import authenticateJWT from "../src/middleware/authenticateJWT.js";
import roleMiddleware from "../middleware/roleMiddleware.js";
import { login, DUMMY_USERS } from "../controllers/auth.controller.js";
import { login as studentLogin, register as studentRegister } from "../controllers/studentAuth.controller.js";
import { verifyPassword } from "../utils/authPassword.js";
import { pool } from "../config/db.js";
import { getFirebaseAdminAuth } from "../services/firebaseAdmin.service.js";
import express from "express";
import mentorSlotsRoutes from "../routes/mentor.slots.routes.js";
import mentorForumRoutes from "../routes/mentor.forum.routes.js";
import mentorProjectRoutes from "../routes/mentor.project.routes.js";
import activityRoutes from "../routes/activity.routes.js";

const TEST_SECRET = "test_super_secure_jwt_secret_for_audit_2026";

const mockResponse = () => {
  const res = {
    statusCode: 200,
    body: null,
    cookies: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    cookie(name, val, opts) {
      this.cookies[name] = { val, opts };
      return this;
    },
  };
  return res;
};

// ====================================================
// 1. JWT AUTHENTICATION MIDDLEWARE TESTS
// ====================================================
test("JWT: Missing Authorization header is rejected with 401", async () => {
  const req = { headers: {} };
  const res = mockResponse();
  let nextCalled = false;

  await authMiddleware(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.match(res.body.message, /No token provided/i);
});

test("JWT: Malformed token is rejected with 401", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const req = { headers: { authorization: "Bearer not.a.valid.jwt.token" } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
    assert.match(res.body.message, /Invalid token/i);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Token signed with invalid secret is rejected with 401", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const forgedToken = jwt.sign(
      { id: 10, role: "mentor", email: "attacker@example.com" },
      "completely_wrong_secret_123"
    );
    const req = { headers: { authorization: `Bearer ${forgedToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Expired token is rejected with 401 and TokenExpiredError", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const expiredToken = jwt.sign(
      { id: 10, role: "mentor", email: "mentor@pragati.com" },
      TEST_SECRET,
      { expiresIn: "-1s" }
    );
    const req = { headers: { authorization: `Bearer ${expiredToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.match(res.body.message, /Token expired/i);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Forged mentor token with wrong signature is rejected (no decode fallback)", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const forgedToken = jwt.sign(
      { id: 11, role: "mentor", email: "attacker@evil.com" },
      "attacker_custom_secret"
    );
    const req = { headers: { authorization: `Bearer ${forgedToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Forged admin token with wrong signature is rejected (no decode fallback)", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const forgedToken = jwt.sign(
      { id: 14, role: "admin", email: "attacker@evil.com" },
      "attacker_custom_secret"
    );
    const req = { headers: { authorization: `Bearer ${forgedToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Legitimate signed token is accepted by authMiddleware", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const validToken = jwt.sign(
      { id: 42, role: "mentor", email: "mentor@pragati.com" },
      TEST_SECRET,
      { expiresIn: "1h" }
    );
    const req = { headers: { authorization: `Bearer ${validToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(req.user.id, 42);
    assert.equal(req.user.role, "mentor");
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: Missing JWT_SECRET causes fail-secure 500 error in authMiddleware", async () => {
  const originalSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    const validToken = jwt.sign({ id: 1 }, "wfhjfhfhcnowhqwihdnfw");
    const req = { headers: { authorization: `Bearer ${validToken}` } };
    const res = mockResponse();
    let nextCalled = false;

    await authMiddleware(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("JWT: authenticateJWT middleware rejects forged tokens and accepts valid ones", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    // Forged
    const forgedToken = jwt.sign({ id: 99, role: "student" }, "bogus_secret");
    const reqForged = { headers: { authorization: `Bearer ${forgedToken}` } };
    const resForged = mockResponse();
    let nextForged = false;
    authenticateJWT(reqForged, resForged, () => { nextForged = true; });
    assert.equal(nextForged, false);
    assert.equal(resForged.statusCode, 401);

    // Valid
    const validToken = jwt.sign({ id: 99, role: "student" }, TEST_SECRET);
    const reqValid = { headers: { authorization: `Bearer ${validToken}` } };
    const resValid = mockResponse();
    let nextValid = false;
    authenticateJWT(reqValid, resValid, () => { nextValid = true; });
    assert.equal(nextValid, true);
    assert.equal(reqValid.user.id, 99);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Role: Student role is forbidden from mentor-only endpoint", () => {
  const req = { user: { id: 5, role: "student" } };
  const res = mockResponse();
  let nextCalled = false;

  const mw = roleMiddleware("mentor");
  mw(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

// ====================================================
// 2. PASSWORD AUTHENTICATION & VERIFICATION TESTS
// ====================================================
test("Password: Correct password and stored bcrypt hash match", async () => {
  const hash = await bcrypt.hash("SuperSecret2026!", 10);
  assert.equal(await verifyPassword("SuperSecret2026!", hash), true);
});

test("Password: Incorrect password fails", async () => {
  const hash = await bcrypt.hash("SuperSecret2026!", 10);
  assert.equal(await verifyPassword("WrongPassword!", hash), false);
});

test("Password: Case changes do not bypass password verification", async () => {
  const hash = await bcrypt.hash("Password123", 10);
  assert.equal(await verifyPassword("password123", hash), false);
  assert.equal(await verifyPassword("PASSWORD123", hash), false);
});

test("Password: Demo passwords list does not bypass real password hash", async () => {
  const realHash = await bcrypt.hash("MyRealComplexPassword99!", 10);
  const demoList = ["password123", "Pragati123", "admin123", "password", "12345678"];
  for (const demoPass of demoList) {
    assert.equal(await verifyPassword(demoPass, realHash), false);
  }
});

// ====================================================
// 3. DATABASE FAILURE & LOGIN FALLBACK TESTS
// ====================================================
test("Login: Database connection failure returns 503 and does not issue JWT", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;

  pool.query = async () => {
    const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    err.code = "ECONNREFUSED";
    throw err;
  };

  try {
    const req = {
      body: { email: "admin@pragati.com", password: "password123" }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.token, undefined);
    assert.match(res.body.message, /temporarily unavailable/i);
  } finally {
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Login: Real user rejects demo password bypass when real hash differs", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;

  const realPasswordHash = await bcrypt.hash("RealUserPassword456!", 10);

  pool.query = async (text) => {
    if (typeof text === "string" && text.includes("FROM auth_users")) {
      return {
        rows: [
          {
            auth_user_id: 1,
            uuid_id: "user-uuid-1",
            email: "mentor@pragati.com",
            role: "mentor",
            password_hash: realPasswordHash,
            user_id: 1,
            full_name: "Mentor User",
            student_id: null,
          }
        ]
      };
    }
    return { rows: [] };
  };

  try {
    const req = {
      body: { email: "mentor@pragati.com", password: "password123" }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.token, undefined);
    assert.match(res.body.message, /Invalid credentials/i);
  } finally {
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Login: Real user succeeds with correct password", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;

  const realPasswordHash = await bcrypt.hash("RealUserPassword456!", 10);

  pool.query = async (text) => {
    if (typeof text === "string" && text.includes("FROM auth_users")) {
      return {
        rows: [
          {
            auth_user_id: 1,
            uuid_id: "user-uuid-1",
            email: "mentor@pragati.com",
            role: "mentor",
            password_hash: realPasswordHash,
            user_id: 1,
            full_name: "Mentor User",
            student_id: null,
          }
        ]
      };
    }
    return { rows: [] };
  };

  try {
    const req = {
      body: { email: "mentor@pragati.com", password: "RealUserPassword456!" }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);

    const verified = jwt.verify(res.body.token, TEST_SECRET);
    assert.equal(verified.email, "mentor@pragati.com");
    assert.equal(verified.role, "mentor");
  } finally {
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Login: Production mode rejects predefined demo credentials when user is absent from database (401)", async () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    DEMO_AUTH_ENABLED: process.env.DEMO_AUTH_ENABLED,
    JWT_SECRET: process.env.JWT_SECRET,
  };
  const originalQuery = pool.query;

  process.env.NODE_ENV = "production";
  process.env.DEMO_AUTH_ENABLED = "true"; // Even if explicitly set to true, production must reject
  process.env.JWT_SECRET = TEST_SECRET;

  pool.query = async () => ({ rows: [] });

  try {
    const demoUser = DUMMY_USERS["admin@pragati.edu"];
    const req = {
      body: { email: "admin@pragati.edu", password: demoUser.password }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.token, undefined);
    assert.match(res.body.message, /Invalid credentials/i);
  } finally {
    pool.query = originalQuery;
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.DEMO_AUTH_ENABLED = originalEnv.DEMO_AUTH_ENABLED;
    process.env.JWT_SECRET = originalEnv.JWT_SECRET;
  }
});

test("Login: Unset or disabled demo flag rejects dummy credentials even in development (401)", async () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    DEMO_AUTH_ENABLED: process.env.DEMO_AUTH_ENABLED,
    JWT_SECRET: process.env.JWT_SECRET,
  };
  const originalQuery = pool.query;

  process.env.NODE_ENV = "development";
  delete process.env.DEMO_AUTH_ENABLED;
  process.env.JWT_SECRET = TEST_SECRET;

  pool.query = async () => ({ rows: [] });

  try {
    const demoUser = DUMMY_USERS["student@demo.edu"];
    const req1 = {
      body: { email: "student@demo.edu", password: demoUser.password }
    };
    const res1 = mockResponse();

    await login(req1, res1);

    assert.equal(res1.statusCode, 401);
    assert.equal(res1.body.success, false);
    assert.equal(res1.body.token, undefined);
    assert.match(res1.body.message, /Invalid credentials/i);

    // Also verify when DEMO_AUTH_ENABLED is explicitly "false"
    process.env.DEMO_AUTH_ENABLED = "false";
    const res2 = mockResponse();
    await login(req1, res2);

    assert.equal(res2.statusCode, 401);
    assert.equal(res2.body.success, false);
    assert.equal(res2.body.token, undefined);
  } finally {
    pool.query = originalQuery;
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.DEMO_AUTH_ENABLED = originalEnv.DEMO_AUTH_ENABLED;
    process.env.JWT_SECRET = originalEnv.JWT_SECRET;
  }
});

test("Login: Development mode with DEMO_AUTH_ENABLED='true' allows demo login for absent database user (200)", async () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    DEMO_AUTH_ENABLED: process.env.DEMO_AUTH_ENABLED,
    JWT_SECRET: process.env.JWT_SECRET,
  };
  const originalQuery = pool.query;

  process.env.NODE_ENV = "development";
  process.env.DEMO_AUTH_ENABLED = "true";
  process.env.JWT_SECRET = TEST_SECRET;

  pool.query = async () => ({ rows: [] });

  try {
    const demoUser = DUMMY_USERS["student@demo.edu"];
    const req = {
      body: { email: "student@demo.edu", password: demoUser.password }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);

    const verified = jwt.verify(res.body.token, TEST_SECRET);
    assert.equal(verified.email, "student@demo.edu");
    assert.equal(verified.role, "student");
    assert.equal(verified.id, demoUser.id);
  } finally {
    pool.query = originalQuery;
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.DEMO_AUTH_ENABLED = originalEnv.DEMO_AUTH_ENABLED;
    process.env.JWT_SECRET = originalEnv.JWT_SECRET;
  }
});

test("Login: Normal database-backed login remains unaffected in production with demo auth disabled", async () => {
  const originalEnv = {
    NODE_ENV: process.env.NODE_ENV,
    DEMO_AUTH_ENABLED: process.env.DEMO_AUTH_ENABLED,
    JWT_SECRET: process.env.JWT_SECRET,
  };
  const originalQuery = pool.query;

  process.env.NODE_ENV = "production";
  delete process.env.DEMO_AUTH_ENABLED;
  process.env.JWT_SECRET = TEST_SECRET;

  const realPasswordHash = await bcrypt.hash("LegitimateUserSecret123!", 10);

  pool.query = async (text) => {
    if (typeof text === "string" && text.includes("FROM auth_users")) {
      return {
        rows: [
          {
            auth_user_id: 42,
            uuid_id: "prod-user-uuid-42",
            email: "student.real@pragati.edu",
            role: "student",
            password_hash: realPasswordHash,
            user_id: 42,
            full_name: "Real Student",
            student_id: 1042,
          }
        ]
      };
    }
    return { rows: [] };
  };

  try {
    const req = {
      body: { email: "student.real@pragati.edu", password: "LegitimateUserSecret123!" }
    };
    const res = mockResponse();

    await login(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.token);

    const verified = jwt.verify(res.body.token, TEST_SECRET);
    assert.equal(verified.email, "student.real@pragati.edu");
    assert.equal(verified.role, "student");
    assert.equal(verified.id, 42);
    assert.equal(verified.studentId, 1042);
  } finally {
    pool.query = originalQuery;
    process.env.NODE_ENV = originalEnv.NODE_ENV;
    process.env.DEMO_AUTH_ENABLED = originalEnv.DEMO_AUTH_ENABLED;
    process.env.JWT_SECRET = originalEnv.JWT_SECRET;
  }
});

// ====================================================
// 4. STUDENT AUTHENTICATION SECURITY TESTS
// ====================================================
test("Student Auth: Missing JWT_SECRET causes fail-secure 500 error in student login", async () => {
  const originalSecret = process.env.JWT_SECRET;
  delete process.env.JWT_SECRET;
  try {
    const req = { body: { idToken: "fake-firebase-token" } };
    const res = mockResponse();

    await studentLogin(req, res);

    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
    assert.match(res.body.message, /Authentication configuration error/i);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Student Auth: Missing Firebase ID token is rejected with 400 and does NOT create a mock session", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  try {
    const req = { body: {} };
    const res = mockResponse();

    await studentLogin(req, res);

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
    assert.equal(res.body.student, undefined);
    assert.match(res.body.message, /Firebase ID token is required/i);
  } finally {
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Student Auth: Database initialization failure returns 503 and does NOT create a mock session", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;

  pool.query = async () => {
    const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    err.code = "ECONNREFUSED";
    throw err;
  };

  try {
    const req = { body: { idToken: "any-valid-token" } };
    const res = mockResponse();

    await studentLogin(req, res);

    assert.equal(res.statusCode, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
    assert.equal(res.body.student, undefined);
    assert.match(res.body.message, /temporarily unavailable/i);
  } finally {
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Student Auth: Firebase authentication failure returns 401 and does NOT create a mock session", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;
  const auth = getFirebaseAdminAuth();
  const originalVerify = auth.verifyIdToken;

  pool.query = async () => ({ rows: [] });
  auth.verifyIdToken = async () => {
    const err = new Error("Firebase ID token has expired");
    err.code = "auth/id-token-expired";
    throw err;
  };

  try {
    const req = { body: { idToken: "expired-or-invalid-token" } };
    const res = mockResponse();

    await studentLogin(req, res);

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.success, false);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
    assert.equal(res.body.student, undefined);
    assert.match(res.body.message, /Invalid authentication credentials/i);
  } finally {
    auth.verifyIdToken = originalVerify;
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Student Auth: Successful Firebase authentication issues legitimate token and sets refresh cookie", async () => {
  const originalSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;
  const originalQuery = pool.query;
  const auth = getFirebaseAdminAuth();
  const originalVerify = auth.verifyIdToken;

  auth.verifyIdToken = async () => ({
    uid: "test-firebase-uid-42",
    email: "student@pragati.edu",
    name: "Legit Student",
  });

  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("FROM students s")) {
      return {
        rows: [
          {
            student_id: 42,
            user_id: 100,
            email: "student@pragati.edu",
            name: "Legit Student",
            status: "active",
            firebase_uid: "test-firebase-uid-42",
            onboarding_step: 3,
            profile_completeness: 90,
            auth_user_id: 100,
            auth_uuid: "auth-uuid-42",
          },
        ],
      };
    }
    return { rows: [] };
  };

  try {
    const req = { body: { idToken: "valid-legit-firebase-token" } };
    const res = mockResponse();

    await studentLogin(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.accessToken);
    assert.ok(res.cookies["pragati_student_refresh"]);
    assert.equal(res.cookies["pragati_student_refresh"].opts.httpOnly, true);
    assert.equal(res.cookies["pragati_student_refresh"].opts.path, "/api/auth/student");
    assert.equal(res.body.student.id, 42);
    assert.equal(res.body.student.userId, 100);
    assert.equal(res.body.student.fullName, "Legit Student");
    assert.equal(res.body.student.email, "student@pragati.edu");
    assert.equal(res.body.student.onboardingStep, 3);
    assert.equal(res.body.student.profileComplete, 90);

    const decoded = jwt.verify(res.body.accessToken, TEST_SECRET);
    assert.equal(decoded.id, 100);
    assert.equal(decoded.studentId, 42);
    assert.equal(decoded.email, "student@pragati.edu");
    assert.equal(decoded.role, "student");
  } finally {
    auth.verifyIdToken = originalVerify;
    pool.query = originalQuery;
    process.env.JWT_SECRET = originalSecret;
  }
});

test("Student Register: Database initialization failure returns 503, does NOT return 201, and does NOT fabricate studentId", async () => {
  const originalQuery = pool.query;

  pool.query = async () => {
    const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
    err.code = "ECONNREFUSED";
    throw err;
  };

  try {
    const req = {
      body: {
        email: "offline-test@pragati.edu",
        fullName: "Offline Student",
        password: "Password123!",
        collegeId: 1,
      },
    };
    const res = mockResponse();

    await studentRegister(req, res);

    assert.notEqual(res.statusCode, 201);
    assert.equal(res.statusCode, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.studentId, undefined);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.body.token, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
    assert.match(res.body.message, /temporarily unavailable/i);
  } finally {
    pool.query = originalQuery;
  }
});

test("Student Register: Successful registration returns 201 with legitimate student details", async () => {
  const originalQuery = pool.query;
  const originalConnect = pool.connect;
  const auth = getFirebaseAdminAuth();
  const originalCreate = auth.createUser;

  auth.createUser = async () => ({ uid: "fb-reg-uid-77" });

  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("FROM colleges")) {
      return { rows: [{ id: 1 }] };
    }
    if (sql.includes("FROM auth_users")) {
      return { rows: [] };
    }
    return { rows: [] };
  };

  pool.connect = async () => ({
    query: async (text) => {
      const sql = String(text || "");
      if (sql.includes("INSERT INTO auth_users")) {
        return { rows: [{ id: 10, uuid_id: "auth-uuid-10" }] };
      }
      if (sql.includes("INSERT INTO users")) {
        return { rows: [{ id: 20 }] };
      }
      if (sql.includes("SELECT id, user_id, firebase_uid, status FROM students")) {
        return { rows: [] };
      }
      if (sql.includes("INSERT INTO students")) {
        return { rows: [{ id: 88 }] };
      }
      return { rows: [] };
    },
    release: () => {},
  });

  try {
    const req = {
      body: {
        email: "legit-student@college.edu",
        fullName: "Legit Candidate",
        password: "ValidPassword123!",
        collegeId: 1,
      },
    };
    const res = mockResponse();

    await studentRegister(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.studentId, 88);
    assert.equal(res.body.onboardingStep, 1);
    assert.match(res.body.message, /Registration successful/i);
    assert.equal(res.body.accessToken, undefined);
    assert.equal(res.body.token, undefined);
    assert.equal(res.cookies["pragati_student_refresh"], undefined);
  } finally {
    auth.createUser = originalCreate;
    pool.query = originalQuery;
    pool.connect = originalConnect;
  }
});


// ====================================================
// 5. STAGE 2: MENTOR SLOTS & BOOKINGS SECURITY TESTS
// ====================================================
let stage2Server;
let stage2BaseUrl;

const getStage2ServerUrl = async () => {
  if (stage2Server) return stage2BaseUrl;
  process.env.JWT_SECRET = process.env.JWT_SECRET || TEST_SECRET;
  process.env.ENABLE_STAGE2_TEST_MOCKS = "true";
  const app = express();
  app.use(express.json());
  app.use("/api/v1/slots", mentorSlotsRoutes);
  app.use("/api/v1/forum", mentorForumRoutes);
  app.use("/api/v1/project", mentorProjectRoutes);
  app.use("/api/v1/projects", mentorProjectRoutes);
  app.use("/api/projects", mentorProjectRoutes);
  app.use("/api/mentor", activityRoutes);
  app.use("/api/v1/mentor", activityRoutes);

  await new Promise((resolve) => {
    stage2Server = app.listen(0, "127.0.0.1", () => {
      stage2BaseUrl = `http://127.0.0.1:${stage2Server.address().port}`;
      resolve();
    });
  });
  return stage2BaseUrl;
};

const createTestJwt = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET || TEST_SECRET, { expiresIn: "1h" });
};

test("Slots: Missing token on GET /weekly is rejected with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/slots/weekly`);
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Slots: Forged token on GET /weekly is rejected with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const forged = jwt.sign({ id: "hacker", role: "mentor" }, "wrong_secret");
  const res = await fetch(`${baseUrl}/api/v1/slots/weekly`, {
    headers: { Authorization: `Bearer ${forged}` }
  });
  assert.equal(res.status, 401);
});

test("Slots: Student role is forbidden from POST / (create slot) with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: "stud-1", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({ time: "10:00 AM", day: "Monday" })
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Slots: Mentor can create slot with valid payload (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ time: "09:00 AM", day: "Friday", date: "2026-11-20" })
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.createdBy, "m-audit-1");
});

test("Slots: Creating a slot without a valid date rejects with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-audit-1", role: "mentor" });
  const res1 = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ time: "10:00 AM", day: "Monday" })
  });
  assert.equal(res1.status, 400);
  const data1 = await res1.json();
  assert.match(data1.message, /valid slot date/i);

  const res2 = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ time: "10:00 AM", day: "Monday", date: "invalid-date" })
  });
  assert.equal(res2.status, 400);
});

test("Slots: Mentor slot creation rejects invalid time or day with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-audit-1", role: "mentor" });
  const res1 = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ time: "", day: "Monday" })
  });
  assert.equal(res1.status, 400);

  const res2 = await fetch(`${baseUrl}/api/v1/slots`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ time: "10:00 AM", day: "" })
  });
  assert.equal(res2.status, 400);
});

test("Slots: Nonexistent booking query returns 404 without fabricated link", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${baseUrl}/api/v1/slots/bookings/nonexistent-slot-999`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /not found/i);
});

test("Slots: Student cannot view another student's booking (403)", async () => {
  const baseUrl = await getStage2ServerUrl();
  // slot-2 is booked by stud-1. Caller is stud-2.
  const otherStudentToken = createTestJwt({ id: "stud-2", studentId: "stud-2", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/slots/bookings/slot-2`, {
    headers: { Authorization: `Bearer ${otherStudentToken}` }
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Slots: Student can view own booking (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  // slot-2 is booked by stud-1. Caller is stud-1.
  const ownerToken = createTestJwt({ id: "stud-1", studentId: "stud-1", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/slots/bookings/slot-2`, {
    headers: { Authorization: `Bearer ${ownerToken}` }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(data.link);
});

test("Slots: Mentor can view any slot booking (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${baseUrl}/api/v1/slots/bookings/slot-2`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.bookingId, "booking-1");
});

test("Slots: Student cannot cancel another student's booking (403)", async () => {
  const baseUrl = await getStage2ServerUrl();
  // booking-1 is for stud-1 on slot-2. Caller is stud-2.
  const otherStudentToken = createTestJwt({ id: "stud-2", studentId: "stud-2", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/slots/bookings/booking-1/cancel`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${otherStudentToken}`
    },
    body: JSON.stringify({ reason: "Unauthorized attempt" })
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Slots: GET /weekly sanitizes booked student info for student viewers", async () => {
  const baseUrl = await getStage2ServerUrl();
  // Caller is stud-1. slot-5 is booked by stud-2.
  const studentToken = createTestJwt({ id: "stud-1", studentId: "stud-1", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/slots/weekly`, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data));
  const slot5 = data.find((s) => s.id === "slot-5");
  assert.ok(slot5);
  assert.equal(slot5.student, "Booked");
  assert.equal(slot5.studentId, undefined);
});

test("Slots: GET /weekly propagates service-level 403 and 500 without converting to mock 200", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;

  try {
    // 1. Service-level 403 (mentor profile not found in database)
    pool.query = async (text) => {
      const sql = String(text || "");
      if (sql.includes("FROM mentors")) return { rows: [] };
      return { rows: [] };
    };

    const mentorToken = createTestJwt({ id: 9999, role: "mentor" });
    const res403 = await fetch(`${baseUrl}/api/v1/slots/weekly`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res403.status, 403);
    const data403 = await res403.json();
    assert.equal(data403.success, false);

    // 2. Service-level database error (500)
    pool.query = async () => {
      const err = new Error("syntax error in SQL");
      err.code = "42601";
      throw err;
    };

    const res500 = await fetch(`${baseUrl}/api/v1/slots/weekly`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res500.status, 500);
  } finally {
    pool.query = originalQuery;
  }
});

test("Slots: Production mode rejects mock slot creation on service failure (500)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalEnv = process.env.NODE_ENV;
  const originalQuery = pool.query;

  try {
    process.env.NODE_ENV = "production";
    pool.query = async () => {
      const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      err.code = "ECONNREFUSED";
      throw err;
    };

    const mentorToken = createTestJwt({ id: 10, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/v1/slots`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({ time: "09:00 AM", day: "Friday", date: "2026-11-20" })
    });
    assert.equal(res.status, 500);
    const data = await res.json();
    assert.equal(data.success, false);
  } finally {
    process.env.NODE_ENV = originalEnv;
    pool.query = originalQuery;
  }
});

// ====================================================
// 6. STAGE 2: MENTOR FORUM SECURITY TESTS
// ====================================================
test("Forum: GET /threads is publicly accessible without token (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/forum/threads`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data));
});

test("Forum: POST /threads is rejected with 401 if unauthenticated", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/forum/threads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "New Thread", description: "Hello" })
  });
  assert.equal(res.status, 401);
});

test("Forum: POST /threads rejects empty title or description with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const token = createTestJwt({ id: "u-1", name: "Bob", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/forum/threads`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ title: "   ", description: "" })
  });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Forum: POST /threads creates thread and derives author from req.user (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const token = createTestJwt({ id: "u-1", name: "Bob Verified", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/forum/threads`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({
      title: "Preparation Strategies",
      description: "How should we organize mock interviews?",
      startedBy: "Spoofed Identity"
    })
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.startedBy, "Bob Verified");
});

test("Forum: POST /threads/:threadId/reply rejects unauthenticated with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/forum/threads/thread-1/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: "Great question!" })
  });
  assert.equal(res.status, 401);
});

test("Forum: POST /threads/:threadId/reply returns 404 for nonexistent thread", async () => {
  const baseUrl = await getStage2ServerUrl();
  const token = createTestJwt({ id: "u-1", name: "Bob", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/forum/threads/nonexistent-9999/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ content: "My reply" })
  });
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Forum: POST /threads/:threadId/reply rejects empty content with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const token = createTestJwt({ id: "u-1", name: "Bob", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/forum/threads/thread-1/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ content: "    " })
  });
  assert.equal(res.status, 400);
});

test("Forum: POST /threads/:threadId/reply derives author and isMentor from server-verified identity", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: "u-student-mock", name: "Real Student Name", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/forum/threads/thread-1/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      content: "Practice DSA everyday.",
      author: "Prof. Hacked",
      isMentor: true
    })
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.author, "Real Student Name");
  assert.equal(data.isMentor, false);
});

test("Forum: PUT /threads/:threadId/posts/:postId through wrong thread URL returns 404", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;

  // Post 10 belongs to thread 1, but request calls /threads/999/posts/10
  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("UPDATE mentor_forum_posts")) {
      return { rowCount: 0, rows: [] };
    }
    return { rows: [] };
  };

  try {
    const mentorToken = createTestJwt({ id: 10, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/v1/forum/threads/999/posts/10`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({ content: "Updated content across threads" })
    });
    assert.equal(res.status, 404);
  } finally {
    pool.query = originalQuery;
  }
});

test("Forum: DELETE /threads/:threadId/posts/:postId through wrong thread URL returns 404", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;

  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("UPDATE mentor_forum_posts SET deleted_at")) {
      return { rowCount: 0, rows: [] };
    }
    return { rows: [] };
  };

  try {
    const mentorToken = createTestJwt({ id: 10, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/v1/forum/threads/999/posts/10`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res.status, 404);
  } finally {
    pool.query = originalQuery;
  }
});

test("Forum: POST /threads/:threadId/posts/:postId/vote rejects invalid vote directions with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: 10, role: "mentor" });

  const res1 = await fetch(`${baseUrl}/api/v1/forum/threads/1/posts/10/vote`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ direction: "diagonal" })
  });
  assert.equal(res1.status, 400);
  const data1 = await res1.json();
  assert.match(data1.message, /invalid vote direction/i);

  const res2 = await fetch(`${baseUrl}/api/v1/forum/threads/1/posts/10/vote`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ value: 99 })
  });
  assert.equal(res2.status, 400);
});

// ====================================================
// 7. STAGE 2: MENTOR PROJECTS SECURITY & ALIASES TESTS
// ====================================================
test("Projects: GET /templates is publicly accessible without token (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/project/templates`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data));
});

test("Projects: GET / without token is rejected with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/v1/project`);
  assert.equal(res.status, 401);
});

test("Projects: Student role is forbidden from POST / (create project) with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: "s-1", role: "student" });
  const res = await fetch(`${baseUrl}/api/v1/project`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({ title: "My Capstone", type: "individual" })
  });
  assert.equal(res.status, 403);
});

test("Projects: Mentor can create project with valid payload (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-proj-1", role: "mentor" });
  const res = await fetch(`${baseUrl}/api/v1/project`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ title: "Distributed Cache Service", type: "team" })
  });
  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.equal(data.project.title, "Distributed Cache Service");
  assert.equal(data.project.createdBy, "m-proj-1");
});

test("Projects: Project creation rejects invalid type with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: "m-proj-1", role: "mentor" });
  const res = await fetch(`${baseUrl}/api/v1/project`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({ title: "Bad Project", type: "invalid_type" })
  });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Projects: Route aliases (/api/v1/projects, /api/projects) enforce identical access control", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res1 = await fetch(`${baseUrl}/api/v1/projects`);
  assert.equal(res1.status, 401);

  const res2 = await fetch(`${baseUrl}/api/projects`);
  assert.equal(res2.status, 401);

  const mentorToken = createTestJwt({ id: "m-proj-1", role: "mentor" });
  const res3 = await fetch(`${baseUrl}/api/projects`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(res3.status, 200);
});

test("Projects: Production mode rejects mock persistence on database failure", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalEnv = process.env.NODE_ENV;
  const originalQuery = pool.query;

  try {
    process.env.NODE_ENV = "production";
    pool.query = async () => {
      const err = new Error("connect ECONNREFUSED 127.0.0.1:5432");
      err.code = "ECONNREFUSED";
      throw err;
    };

    const mentorToken = createTestJwt({ id: "m-proj-1", role: "mentor" });
    const res = await fetch(`${baseUrl}/api/v1/project`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({ title: "Prod Offline Project", type: "team" })
    });
    assert.equal(res.status, 500);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Failed to create project/i);
  } finally {
    process.env.NODE_ENV = originalEnv;
    pool.query = originalQuery;
  }
});

// ====================================================
// 8. STAGE 2: ACTIVITY & ASSESSMENT SECURITY TESTS
// ====================================================
test("Activity: POST /assessments rejects unauthenticated with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Test", type: "MCQ" })
  });
  assert.equal(res.status, 401);
});

test("Activity: Student role is forbidden from creating assessment with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: "stud-1", role: "student" });
  const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({ title: "Unauthorized Assessment", type: "MCQ" })
  });
  assert.equal(res.status, 403);
});

test("Activity: Mentor can create assessment with valid payload (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  pool.query = async (text, params) => {
    return {
      rows: [{
        id: 101,
        title: params[0],
        type: params[1],
        activity_type: params[2],
        difficulty: params[3],
        time_limit_minutes: params[4],
        max_attempts: params[5],
        shuffle_questions: params[6],
        total_marks: params[7],
        status: params[8],
        created_by: params[9]
      }]
    };
  };

  try {
    const mentorToken = createTestJwt({ id: 99, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({
        title: "React Architecture Evaluation",
        type: "Technical",
        time_limit_minutes: 45,
        total_marks: 100
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.assessment.created_by, 99);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Client-supplied created_by cannot control assessment ownership", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedCreatedBy = null;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("INSERT INTO assessments")) {
      capturedCreatedBy = params[9];
      return {
        rows: [{
          id: 202,
          title: params[0],
          type: params[1],
          activity_type: params[2],
          difficulty: params[3],
          time_limit_minutes: params[4],
          max_attempts: params[5],
          shuffle_questions: params[6],
          total_marks: params[7],
          status: params[8],
          created_by: params[9]
        }]
      };
    }
    return { rows: [] };
  };

  try {
    // Authenticated mentor has user id 77. Client supplies created_by: 99999.
    const mentorToken = createTestJwt({ id: 77, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({
        title: "Ownership Tampering Test",
        type: "Technical",
        created_by: 99999
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(capturedCreatedBy, 77);
    assert.equal(data.assessment.created_by, 77);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Assessment creation rejects session lacking canonical user ID with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  let queryExecuted = false;
  const originalQuery = pool.query;
  pool.query = async () => {
    queryExecuted = true;
    return { rows: [] };
  };

  try {
    const invalidToken = createTestJwt({ role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${invalidToken}`
      },
      body: JSON.stringify({
        title: "No Canonical ID Test",
        type: "Technical"
      })
    });
    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.equal(queryExecuted, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Assessment creation rejects non-positive time_limit or marks with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: 99, role: "mentor" });
  const res1 = await fetch(`${baseUrl}/api/mentor/assessments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({
      title: "Bad Timing",
      type: "Technical",
      time_limit_minutes: -10
    })
  });
  assert.equal(res1.status, 400);

  const res2 = await fetch(`${baseUrl}/api/mentor/assessments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`
    },
    body: JSON.stringify({
      title: "Bad Marks",
      type: "Technical",
      total_marks: 0
    })
  });
  assert.equal(res2.status, 400);
});

test("Activity: GET /assessments for student retrieves only active assessments and excludes drafts (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";

  pool.query = async (text) => {
    capturedSql = String(text || "");
    return {
      rows: [
        { id: 1, title: "Active Technical Assessment", status: "active", time_limit_minutes: 45, total_marks: 100 }
      ]
    };
  };

  try {
    const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.assessments.length, 1);
    assert.equal(data.assessments[0].status, "active");
    assert.match(capturedSql, /status\s*=\s*'active'/i);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.ok(!capturedSql.includes("status = 'draft'"));
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments for mentor retrieves active assessments and own draft assessments (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";
  let capturedParams = [];

  pool.query = async (text, params) => {
    capturedSql = String(text || "");
    capturedParams = params || [];
    return {
      rows: [
        { id: 1, title: "Active Assessment", status: "active", created_by: 10 },
        { id: 2, title: "Mentor's Own Draft", status: "draft", created_by: 77 }
      ]
    };
  };

  try {
    const mentorToken = createTestJwt({ id: 77, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.assessments.length, 2);
    assert.match(capturedSql, /created_by\s*=\s*\$1/i);
    assert.match(capturedSql, /status\s*=\s*'active'/i);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.equal(capturedParams[0], 77);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments for mentor rejects session lacking canonical user ID with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const invalidMentorToken = createTestJwt({ role: "mentor" });
  const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
    headers: { Authorization: `Bearer ${invalidMentorToken}` }
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /Canonical user identity could not be verified/i);
});

test("Activity: GET /assessments for admin retrieves all assessments without status filtering (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";

  pool.query = async (text) => {
    capturedSql = String(text || "");
    return {
      rows: [
        { id: 1, title: "Active Assessment", status: "active" },
        { id: 2, title: "Pending Draft", status: "draft" },
        { id: 3, title: "Archived Assessment", status: "archived" }
      ]
    };
  };

  try {
    const adminToken = createTestJwt({ id: 1, role: "admin" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.assessments.length, 3);
    assert.ok(!capturedSql.includes("WHERE status = 'active'"));
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments for company retrieves active assessments and own created assessments (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";
  let capturedParams = [];

  pool.query = async (text, params) => {
    capturedSql = String(text || "");
    capturedParams = params || [];
    return {
      rows: [
        { id: 1, title: "Active Assessment", status: "active", created_by: 99 },
        { id: 2, title: "Company Custom Screening", status: "draft", created_by: 55 }
      ]
    };
  };

  try {
    const companyToken = createTestJwt({ id: 55, role: "company" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${companyToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.assessments.length, 2);
    assert.match(capturedSql, /created_by\s*=\s*\$1/i);
    assert.match(capturedSql, /status\s*=\s*'active'/i);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.equal(capturedParams[0], 55);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments rejects unauthorized or unknown role with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const unknownRoleToken = createTestJwt({ id: 99, role: "unauthorized_role" });
  const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
    headers: { Authorization: `Bearer ${unknownRoleToken}` }
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /Insufficient role permissions/i);
});

test("Activity: GET /assessments prevents non-owner mentor from retrieving archived assessments with active status", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";
  let capturedParams = [];

  const mockDbRows = [
    { id: 1, title: "Active Assessment", status: "active", archived: false, created_by: 99 },
    { id: 2, title: "Archived Assessment with active status", status: "active", archived: true, created_by: 99 },
    { id: 3, title: "Mentor Own Draft", status: "draft", archived: false, created_by: 77 }
  ];

  pool.query = async (text, params) => {
    capturedSql = String(text || "");
    capturedParams = params || [];
    // Simulate SQL filter: (status = 'active' AND (archived IS FALSE OR archived IS NULL)) OR created_by = $1
    const matchingRows = mockDbRows.filter((r) =>
      ((r.status === "active" && !r.archived) || r.created_by === params[0])
    );
    return { rows: matchingRows };
  };

  try {
    const mentorToken = createTestJwt({ id: 77, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.match(capturedSql, /created_by\s*=\s*\$1/i);
    assert.equal(capturedParams[0], 77);
    // Non-owner archived assessment must NOT be present
    assert.ok(!data.assessments.some((a) => a.id === 2));
    // Non-owner active non-archived assessment is present
    assert.ok(data.assessments.some((a) => a.id === 1));
    // Mentor's own draft is present
    assert.ok(data.assessments.some((a) => a.id === 3));
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments prevents company user from retrieving another user's archived active assessment", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";
  let capturedParams = [];

  const mockDbRows = [
    { id: 10, title: "Other Company Active", status: "active", archived: false, created_by: 99 },
    { id: 11, title: "Other Company Archived Active", status: "active", archived: true, created_by: 99 },
    { id: 12, title: "Company Own Custom Draft", status: "draft", archived: false, created_by: 55 }
  ];

  pool.query = async (text, params) => {
    capturedSql = String(text || "");
    capturedParams = params || [];
    const matchingRows = mockDbRows.filter((r) =>
      ((r.status === "active" && !r.archived) || r.created_by === params[0])
    );
    return { rows: matchingRows };
  };

  try {
    const companyToken = createTestJwt({ id: 55, role: "company" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${companyToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.match(capturedSql, /created_by\s*=\s*\$1/i);
    assert.equal(capturedParams[0], 55);
    // Other company's archived active assessment must NOT be returned
    assert.ok(!data.assessments.some((a) => a.id === 11));
    // Other company's active non-archived assessment is returned
    assert.ok(data.assessments.some((a) => a.id === 10));
    // Company's own draft is returned
    assert.ok(data.assessments.some((a) => a.id === 12));
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /assessments restricts college role to published, non-archived assessments", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedSql = "";

  const mockDbRows = [
    { id: 1, title: "Published Active Assessment", status: "active", archived: false },
    { id: 2, title: "Archived Assessment", status: "active", archived: true },
    { id: 3, title: "Draft Assessment", status: "draft", archived: false }
  ];

  pool.query = async (text) => {
    capturedSql = String(text || "");
    const matchingRows = mockDbRows.filter((r) =>
      r.status === "active" && !r.archived
    );
    return { rows: matchingRows };
  };

  try {
    const collegeToken = createTestJwt({ id: 88, role: "college" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${collegeToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.match(capturedSql, /status\s*=\s*'active'/i);
    assert.match(capturedSql, /archived\s+IS\s+FALSE/i);
    assert.equal(data.assessments.length, 1);
    assert.equal(data.assessments[0].id, 1);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: POST /submissions rejects unauthenticated with 401", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ student_id: 1, drive_id: 2, activity_title: "Screening" })
  });
  assert.equal(res.status, 401);
});

test("Activity: Student cannot submit activity on behalf of another student with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
  const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      student_id: 999,
      drive_id: 1,
      activity_title: "Hacked Submission"
    })
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /Forbidden/i);
});

test("Activity: Student can submit activity for themselves (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("INSERT INTO activity_submissions")) {
      return {
        rows: [{
          id: 501,
          student_id: params[0],
          drive_id: params[1],
          activity_title: params[2],
          status: params[4],
          score: params[5]
        }]
      };
    }
    return { rows: [] };
  };

  try {
    const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        student_id: 45,
        drive_id: 1,
        activity_title: "Mock Interview Round",
        score: 85
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.submission.student_id, 45);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Student submission rejects when canonical student profile mapping is missing (403)", async () => {
  const baseUrl = await getStage2ServerUrl();
  let insertExecuted = false;
  const originalQuery = pool.query;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("FROM students WHERE user_id")) {
      return { rows: [] }; // No student profile mapped to this user
    }
    if (sql.includes("INSERT INTO activity_submissions")) {
      insertExecuted = true;
      return { rows: [{ id: 999 }] };
    }
    return { rows: [] };
  };

  try {
    // Student JWT has user id 12, but NO studentId claim in token
    const unmappedStudentToken = createTestJwt({ id: 12, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${unmappedStudentToken}`
      },
      body: JSON.stringify({
        student_id: 12,
        drive_id: 1,
        activity_title: "Screening Assessment"
      })
    });
    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /student profile could not be resolved/i);
    assert.equal(insertExecuted, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Student can submit activity with resolved canonical student profile (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let insertedStudentId = null;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("FROM students WHERE user_id")) {
      return { rows: [{ id: 105 }] }; // Canonical student profile ID in DB
    }
    if (sql.includes("INSERT INTO activity_submissions")) {
      insertedStudentId = params[0];
      return {
        rows: [{
          id: 601,
          student_id: params[0],
          drive_id: params[1],
          activity_title: params[2],
          status: params[4],
          score: params[5]
        }]
      };
    }
    return { rows: [] };
  };

  try {
    // Student JWT only has user ID 20 (no studentId claim in token). DB resolves canonical studentId to 105.
    const studentToken = createTestJwt({ id: 20, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        student_id: 105,
        drive_id: 2,
        activity_title: "System Design Mock",
        score: 92
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(insertedStudentId, 105);
    assert.equal(data.submission.student_id, 105);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Submission rejects float or non-integer student_id and drive_id with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });

  const res1 = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      drive_id: 1.5,
      activity_title: "Test"
    })
  });
  assert.equal(res1.status, 400);

  const res2 = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      student_id: 45.2,
      drive_id: 1,
      activity_title: "Test"
    })
  });
  assert.equal(res2.status, 400);
});

test("Activity: Submission rejects negative score or invalid driveId with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
  const res1 = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      student_id: 45,
      drive_id: 1,
      activity_title: "Test",
      score: -5
    })
  });
  assert.equal(res1.status, 400);

  const res2 = await fetch(`${baseUrl}/api/mentor/submissions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`
    },
    body: JSON.stringify({
      student_id: 45,
      drive_id: "not_a_number",
      activity_title: "Test"
    })
  });
  assert.equal(res2.status, 400);
});

test("Activity: Student role is forbidden from viewing drive submissions with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  const studentToken = createTestJwt({ id: 45, role: "student" });
  const res = await fetch(`${baseUrl}/api/mentor/submissions/1`, {
    headers: { Authorization: `Bearer ${studentToken}` }
  });
  assert.equal(res.status, 403);
});

test("Activity: Assessment creation persists validated quiz settings and numeric values (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedTimeLimit = null;
  let capturedMaxAttempts = null;
  let capturedShuffle = null;
  let capturedTotalMarks = null;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("INSERT INTO assessments")) {
      capturedTimeLimit = params[4];
      capturedMaxAttempts = params[5];
      capturedShuffle = params[6];
      capturedTotalMarks = params[7];
      return {
        rows: [{
          id: 701,
          title: params[0],
          type: params[1],
          activity_type: params[2],
          difficulty: params[3],
          time_limit_minutes: params[4],
          max_attempts: params[5],
          shuffle_questions: params[6],
          total_marks: params[7],
          status: params[8],
          created_by: params[9],
          activity_configuration: JSON.parse(params[16])
        }]
      };
    }
    return { rows: [] };
  };

  try {
    const mentorToken = createTestJwt({ id: 88, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/assessments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`
      },
      body: JSON.stringify({
        title: "Frontend Numeric String Assessment",
        type: "MCQ",
        activity_type: "quiz",
        time_limit_minutes: "45",
        max_attempts: "3",
        shuffle_questions: false,
        total_marks: "100",
        activity_configuration: { quiz: { timeLimit: 45, maxAttempts: 3, randomizeOrder: false } }
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(capturedTimeLimit, 45);
    assert.equal(typeof capturedTimeLimit, "number");
    assert.equal(capturedMaxAttempts, 3);
    assert.equal(capturedShuffle, false);
    assert.equal(capturedTotalMarks, 100);
    assert.equal(typeof capturedTotalMarks, "number");
    assert.equal(data.assessment.time_limit_minutes, 45);
    assert.equal(data.assessment.max_attempts, 3);
    assert.equal(data.assessment.shuffle_questions, false);
    assert.equal(data.assessment.total_marks, 100);
    assert.deepEqual(data.assessment.activity_configuration, { quiz: { timeLimit: 45, maxAttempts: 3, randomizeOrder: false } });
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Mentor can only view attempts for owned assessments (200/403)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let includeAttempts = false;
  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("SELECT id, created_by FROM assessments")) {
      return { rows: [{ id: 702, created_by: 88 }] };
    }
    if (sql.includes("FROM student_assessment_attempts saa")) {
      includeAttempts = true;
      return { rows: [{ id: 1, student_id: 3, student_name: "Test Student", status: "submitted" }] };
    }
    return { rows: [] };
  };

  try {
    const ownerToken = createTestJwt({ id: 88, role: "mentor" });
    const ownerResponse = await fetch(`${baseUrl}/api/mentor/assessments/702/submissions`, {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    assert.equal(ownerResponse.status, 200);
    assert.equal((await ownerResponse.json()).attempts[0].student_name, "Test Student");
    assert.equal(includeAttempts, true);

    includeAttempts = false;
    const otherMentorToken = createTestJwt({ id: 89, role: "mentor" });
    const forbiddenResponse = await fetch(`${baseUrl}/api/mentor/assessments/702/submissions`, {
      headers: { Authorization: `Bearer ${otherMentorToken}` }
    });
    assert.equal(forbiddenResponse.status, 403);
    assert.equal(includeAttempts, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Student submission accepts valid numeric strings for student_id and drive_id (201)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let capturedStudentId = null;
  let capturedDriveId = null;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("INSERT INTO activity_submissions")) {
      capturedStudentId = params[0];
      capturedDriveId = params[1];
      return {
        rows: [{
          id: 801,
          student_id: params[0],
          drive_id: params[1],
          activity_title: params[2],
          status: params[4],
          score: params[5]
        }]
      };
    }
    return { rows: [] };
  };

  try {
    const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        student_id: "45",
        drive_id: "1",
        activity_title: "Valid Numeric String Submission",
        score: 90
      })
    });
    assert.equal(res.status, 201);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(capturedStudentId, 45);
    assert.equal(typeof capturedStudentId, "number");
    assert.equal(capturedDriveId, 1);
    assert.equal(typeof capturedDriveId, "number");
    assert.equal(data.submission.student_id, 45);
    assert.equal(data.submission.drive_id, 1);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: Student submission rejects mismatched numeric string student_id with 403", async () => {
  const baseUrl = await getStage2ServerUrl();
  let insertExecuted = false;
  const originalQuery = pool.query;

  pool.query = async (text) => {
    const sql = String(text || "");
    if (sql.includes("INSERT INTO activity_submissions")) {
      insertExecuted = true;
      return { rows: [{ id: 999 }] };
    }
    return { rows: [] };
  };

  try {
    const studentToken = createTestJwt({ id: 45, studentId: 45, role: "student" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        student_id: "99",
        drive_id: "1",
        activity_title: "Tampered Numeric String Identity"
      })
    });
    assert.equal(res.status, 403);
    const data = await res.json();
    assert.equal(data.success, false);
    assert.match(data.message, /Forbidden.*another student/i);
    assert.equal(insertExecuted, false);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /submissions/1 with string route parameter successfully queries with normalized integer (200)", async () => {
  const baseUrl = await getStage2ServerUrl();
  const originalQuery = pool.query;
  let queriedDriveId = null;

  pool.query = async (text, params) => {
    const sql = String(text || "");
    if (sql.includes("FROM activity_submissions") && sql.includes("drive_id")) {
      queriedDriveId = params[0];
      return {
        rows: [{
          id: 901,
          student_id: 45,
          drive_id: params[0],
          activity_title: "Drive Assessment Activity"
        }]
      };
    }
    return { rows: [] };
  };

  try {
    const mentorToken = createTestJwt({ id: 10, role: "mentor" });
    const res = await fetch(`${baseUrl}/api/mentor/submissions/1`, {
      headers: { Authorization: `Bearer ${mentorToken}` }
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(queriedDriveId, 1);
    assert.equal(typeof queriedDriveId, "number");
    assert.equal(data.submissions.length, 1);
    assert.equal(data.submissions[0].drive_id, 1);
  } finally {
    pool.query = originalQuery;
  }
});

test("Activity: GET /submissions/:driveId rejects malformed, zero, negative, or fractional route parameter with 400", async () => {
  const baseUrl = await getStage2ServerUrl();
  const mentorToken = createTestJwt({ id: 10, role: "mentor" });

  const resMalformed = await fetch(`${baseUrl}/api/mentor/submissions/abc`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(resMalformed.status, 400);

  const resZero = await fetch(`${baseUrl}/api/mentor/submissions/0`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(resZero.status, 400);

  const resNegative = await fetch(`${baseUrl}/api/mentor/submissions/-1`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(resNegative.status, 400);

  const resFractional = await fetch(`${baseUrl}/api/mentor/submissions/1.5`, {
    headers: { Authorization: `Bearer ${mentorToken}` }
  });
  assert.equal(resFractional.status, 400);
});

test("Activity: Route aliases (/api/mentor, /api/v1/mentor) apply identical access control", async () => {
  const baseUrl = await getStage2ServerUrl();
  const res1 = await fetch(`${baseUrl}/api/mentor/assessments`);
  assert.equal(res1.status, 401);

  const res2 = await fetch(`${baseUrl}/api/v1/mentor/assessments`);
  assert.equal(res2.status, 401);

  const res3 = await fetch(`${baseUrl}/api/v1/mentor/submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ student_id: 1, drive_id: 1, activity_title: "Test" })
  });
  assert.equal(res3.status, 401);
});

after(() => {
  if (stage2Server) {
    stage2Server.close();
  }
  pool.end().catch(() => {});
});
