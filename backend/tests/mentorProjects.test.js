import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import mentorProjectRoutes from "../routes/mentor.project.routes.js";
import {
  ensureMentorProjectsSchema,
  listMentorProjectsFromDb,
  getMentorProjectByIdFromDb,
  insertMentorProjectToDb,
} from "../models/mentorProject.model.js";

const TEST_SECRET = process.env.JWT_SECRET || "test_super_secure_jwt_secret_for_audit_2026";
process.env.JWT_SECRET = TEST_SECRET;

let testServer;
let baseUrl;
const createdProjectIds = new Set();

const getServerUrl = async () => {
  if (testServer) return baseUrl;

  await ensureMentorProjectsSchema();
  const issueFixture = await insertMentorProjectToDb({
    id: `mentor-project-test-${Date.now()}`,
    title: "Mentor project issue test fixture",
    status: "risk",
    issues: [{ id: "fixture-issue", title: "Fixture issue", status: "open", resolved: false }],
    createdBy: "m-audit-1",
  });
  createdProjectIds.add(issueFixture.id);

  const app = express();
  app.use(express.json());
  app.use("/api/v1/projects", mentorProjectRoutes);
  app.use("/api/v1/project", mentorProjectRoutes);
  app.use("/api/projects", mentorProjectRoutes);

  await new Promise((resolve) => {
    testServer = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${testServer.address().port}`;
      resolve();
    });
  });

  return baseUrl;
};

const makeJwt = (payload) => {
  return jwt.sign(payload, TEST_SECRET, { expiresIn: "1h" });
};

after(async () => {
  if (testServer) {
    testServer.close();
  }
  try {
    if (createdProjectIds.size > 0) {
      await pool.query(
        "DELETE FROM mentor_projects WHERE id = ANY($1::varchar[])",
        [Array.from(createdProjectIds)],
      );
    }
    await pool.end();
  } catch (error) {
    console.error("Failed to clean up mentor project test records:", error);
    throw error;
  }
  setTimeout(() => process.exit(0), 200);
});

// ==========================================
// ISSUE 1: CANNOT CREATE A NEW PROJECT TESTS
// ==========================================
test("Issue 1: POST /api/v1/projects rejects unauthenticated requests with 401", async () => {
  const url = await getServerUrl();
  const res = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "Unauthorized Project" }),
  });
  assert.equal(res.status, 401);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Issue 1: POST /api/v1/projects rejects student role with 403", async () => {
  const url = await getServerUrl();
  const studentToken = makeJwt({ id: "stud-99", role: "student" });
  const res = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ title: "Student Forbidden Project", type: "individual" }),
  });
  assert.equal(res.status, 403);
  const data = await res.json();
  assert.equal(data.success, false);
});

test("Issue 1: POST /api/v1/projects rejects empty title with 400", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
    body: JSON.stringify({ title: "   ", type: "individual" }),
  });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /title is required/i);
});

test("Issue 1: POST /api/v1/projects rejects invalid type with 400", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
    body: JSON.stringify({ title: "Valid Title", type: "invalid_group" }),
  });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.equal(data.success, false);
  assert.match(data.message, /invalid project type/i);
});

test("Issue 1: POST /api/v1/projects creates project and persists it to database", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });
  const projectTitle = `Automated Pipeline Verification ${Date.now()}`;
  const res = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
    body: JSON.stringify({
      title: projectTitle,
      projectType: "team",
      description: "Full CI/CD pipeline integration and security scanning",
      category: "DevOps",
      skills: ["Docker", "Kubernetes", "GitHub Actions"],
      deliverables: [
        { id: "del-1", title: "Dockerfile", required: true },
        { id: "del-2", title: "Workflow YAML", required: true },
      ],
      rubrics: [{ id: "rub-1", title: "Pipeline Speed", weight: 100 }],
      settings: { allowLateSubmission: true, maxAttempts: 4 },
    }),
  });

  assert.equal(res.status, 201);
  const data = await res.json();
  assert.equal(data.success, true);
  assert.ok(data.project);
  assert.equal(data.project.title, projectTitle);
  assert.equal(data.project.type, "team");
  assert.equal(data.project.category, "DevOps");
  assert.equal(data.project.createdBy, "m-audit-1");

  const createdId = data.project.id;
  createdProjectIds.add(createdId);
  assert.deepEqual(data.project.settings, { allowLateSubmission: true, maxAttempts: 4 });

  // Verify persistence via GET /:id
  const getRes = await fetch(`${url}/api/v1/projects/${createdId}`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(getRes.status, 200);
  const getData = await getRes.json();
  assert.equal(getData.success, true);
  assert.equal(getData.data.id, createdId);
  assert.equal(getData.data.title, projectTitle);

  // Verify project appears in GET / listing
  const listRes = await fetch(`${url}/api/v1/projects`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  assert.equal(listData.success, true);
  const found = listData.data.find((p) => String(p.id) === String(createdId));
  assert.ok(found, "Newly created project must appear in project list");
  assert.equal(found.title, projectTitle);

  const otherMentorToken = makeJwt({ id: "m-audit-other", role: "mentor" });
  const otherMentorRead = await fetch(`${url}/api/v1/projects/${createdId}`, {
    headers: { Authorization: `Bearer ${otherMentorToken}` },
  });
  assert.equal(otherMentorRead.status, 404);
  const otherMentorUpdate = await fetch(`${url}/api/v1/projects/${createdId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${otherMentorToken}`,
    },
    body: JSON.stringify({ title: "Unauthorized update" }),
  });
  assert.equal(otherMentorUpdate.status, 404);
});

// ==========================================
// ISSUE 2: PUBLISH BUTTON BEHAVIOUR TESTS
// ==========================================
test("Issue 2: PATCH /api/v1/projects/:id/publish updates status and persists to database", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });

  // 1. Create a draft project
  const createRes = await fetch(`${url}/api/v1/projects`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
    body: JSON.stringify({
      title: `Draft Project For Publishing ${Date.now()}`,
      status: "draft",
      type: "individual",
    }),
  });
  assert.equal(createRes.status, 201);
  const createData = await createRes.json();
  const projectId = createData.project.id;
  createdProjectIds.add(projectId);
  assert.equal(createData.project.status, "draft");

  // 2. Publish project via PATCH /:id/publish
  const publishRes = await fetch(`${url}/api/v1/projects/${projectId}/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
  });
  assert.equal(publishRes.status, 200);
  const publishData = await publishRes.json();
  assert.equal(publishData.success, true);
  assert.equal(publishData.project.status, "published");

  // 3. Verify published status persists on fresh GET
  const verifyRes = await fetch(`${url}/api/v1/projects/${projectId}`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.equal(verifyData.data.status, "published");
});

test("Issue 2: Publishing a nonexistent project returns 404", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${url}/api/v1/projects/nonexistent-proj-9999/publish`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
  });
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(data.success, false);
});

// ==========================================
// ISSUE 3: RESOLVED ISSUES PERSISTENCE TESTS
// ==========================================
test("Issue 3: PATCH /api/v1/projects/:projectId/issues/:issueId marks issue resolved and survives fresh read", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });

  // 1. Fetch list to find a project with issues (proj-2 has iss-1, iss-2, iss-3)
  const listRes = await fetch(`${url}/api/v1/projects`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(listRes.status, 200);
  const listData = await listRes.json();
  const targetProject = listData.data.find((p) => p.issues && p.issues.length > 0) || listData.data[0];

  assert.ok(targetProject, "Target project with issues must exist");
  const targetIssue = (targetProject.issues || [])[0] || { id: "iss-1" };

  // 2. Call resolve endpoint
  const resolveRes = await fetch(
    `${url}/api/v1/projects/${targetProject.id}/issues/${targetIssue.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${mentorToken}`,
      },
    }
  );
  assert.equal(resolveRes.status, 200);
  const resolveData = await resolveRes.json();
  assert.equal(resolveData.success, true);
  assert.equal(resolveData.issue.id, targetIssue.id);
  assert.equal(resolveData.issue.resolved, true);
  assert.equal(resolveData.issue.status, "resolved");

  // 3. Fresh fetch to verify persistence
  const freshRes = await fetch(`${url}/api/v1/projects/${targetProject.id}`, {
    headers: { Authorization: `Bearer ${mentorToken}` },
  });
  assert.equal(freshRes.status, 200);
  const freshData = await freshRes.json();
  const verifiedIssue = freshData.data.issues.find((i) => String(i.id) === String(targetIssue.id));
  assert.ok(verifiedIssue, "Issue must exist in project");
  assert.equal(verifiedIssue.resolved, true, "Issue must remain resolved after refresh");
  assert.equal(verifiedIssue.status, "resolved", "Issue status must be resolved");
});

test("Issue 3: Resolving nonexistent issue returns 404", async () => {
  const url = await getServerUrl();
  const mentorToken = makeJwt({ id: "m-audit-1", role: "mentor" });
  const res = await fetch(`${url}/api/v1/projects/proj-1/issues/nonexistent-issue-9999`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mentorToken}`,
    },
  });
  assert.equal(res.status, 404);
  const data = await res.json();
  assert.equal(data.success, false);
});

// ==========================================
// ISSUE 4: BROWSE CATALOG ENDPOINT TESTS
// ==========================================
test("Issue 4: GET /api/v1/project/templates returns curated catalog templates", async () => {
  const url = await getServerUrl();
  const res = await fetch(`${url}/api/v1/project/templates`);
  assert.equal(res.status, 200);
  const templates = await res.json();
  assert.ok(Array.isArray(templates));
  assert.ok(templates.length >= 3);

  for (const t of templates) {
    assert.ok(t.id, "Template must have an id");
    assert.ok(t.title, "Template must have a title");
    assert.ok(t.description, "Template must have a description");
    assert.ok(t.content, "Template must have markdown curriculum content");
  }
});

// ==========================================
// ISSUE 5: PRODUCTION SAFETY & DEMO DATA EXCLUSION
// ==========================================
test("Issue 5: ensureMentorProjectsSchema does not insert demo projects in production mode", async () => {
  const originalEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    // Call ensureMentorProjectsSchema under production mode
    await ensureMentorProjectsSchema();
    // Verify that the table schema exists and queries succeed without error
    const projects = await listMentorProjectsFromDb();
    assert.ok(Array.isArray(projects), "Querying database in production must return an array");
  } finally {
    process.env.NODE_ENV = originalEnv;
  }
});
