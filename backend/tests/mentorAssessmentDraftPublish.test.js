import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import activityRoutes from "../routes/activity.routes.js";
import studentAssessmentService from "../services/studentAssessment.service.js";

const TEST_SECRET = process.env.JWT_SECRET || "test_super_secure_jwt_secret_for_audit_2026";
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = TEST_SECRET;
}

const makeToken = (payload) => jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" });

let server;
let baseUrl;

const ensureServer = async () => {
  if (server) return baseUrl;
  const app = express();
  app.use(express.json());
  app.use("/api/mentor", activityRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
  return baseUrl;
};

const createInMemoryAssessmentsStore = () => {
  let nextId = 500;
  const rows = [];

  const query = async (text, params = []) => {
    const sql = String(text || "");

    if (sql.includes("INSERT INTO assessments")) {
      const row = {
        id: nextId++,
        title: params[0],
        type: params[1],
        activity_type: params[2],
        difficulty: params[3],
        time_limit_minutes: params[4],
        max_attempts: params[5],
        shuffle_questions: params[6],
        total_marks: params[7],
        status: params[8],
        published_at: params[8] === "active" ? new Date().toISOString() : null,
        created_by: params[9],
        description: params[10],
        activity_instructions: params[11],
        due_at: params[12],
        available_from: params[13],
        assign_to: params[14],
        activity_tags: params[15],
        activity_configuration: typeof params[16] === "string" ? JSON.parse(params[16]) : (params[16] || {}),
        enable_discussion: params[17],
        allow_file_submissions: params[18],
        add_to_calendar: params[19],
        archived: false,
        archived_at: null,
        review_enabled: false,
        review_available_at: null,
        shuffle_options: true,
        passing_percentage: 40,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      rows.push(row);
      return { rows: [row], rowCount: 1 };
    }

    if (sql.includes("SELECT * FROM assessments WHERE id = $1")) {
      const id = Number(params[0]);
      const found = rows.filter((r) => r.id === id);
      return { rows: found.map((r) => ({ ...r })), rowCount: found.length };
    }

    if (sql.includes("UPDATE assessments") && sql.includes("WHERE id = $20")) {
      const id = Number(params[19]);
      const idx = rows.findIndex((r) => r.id === id && r.status !== "archived" && r.archived !== true);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const existing = rows[idx];
      const nextStatus = params[8];
      const updated = {
        ...existing,
        title: params[0],
        type: params[1],
        activity_type: params[2],
        difficulty: params[3],
        time_limit_minutes: params[4],
        max_attempts: params[5],
        shuffle_questions: params[6],
        total_marks: params[7],
        status: nextStatus,
        published_at: nextStatus === "active" ? (existing.published_at || new Date().toISOString()) : existing.published_at,
        description: params[9],
        activity_instructions: params[10],
        due_at: params[11],
        available_from: params[12],
        assign_to: params[13],
        activity_tags: params[14],
        activity_configuration: typeof params[15] === "string" ? JSON.parse(params[15]) : (params[15] || {}),
        enable_discussion: params[16],
        allow_file_submissions: params[17],
        add_to_calendar: params[18],
        updated_at: new Date().toISOString(),
      };
      rows[idx] = updated;
      return { rows: [{ ...updated }], rowCount: 1 };
    }

    if (sql.includes("UPDATE assessments") && sql.includes("SET status = 'active'")) {
      const id = Number(params[0]);
      const idx = rows.findIndex((r) => r.id === id && r.status !== "archived" && r.archived !== true);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const existing = rows[idx];
      const updated = {
        ...existing,
        status: "active",
        published_at: existing.published_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      rows[idx] = updated;
      return { rows: [{ ...updated }], rowCount: 1 };
    }

    if (sql.includes("FROM assessments a") && sql.includes("(a.created_by = $1) AS is_owner")) {
      const userId = Number(params[0]);
      const matched = rows
        .filter((r) => (r.status === "active" && !r.archived) || (r.created_by === userId && r.status !== "archived" && !r.archived))
        .map((r) => ({ ...r, is_owner: r.created_by === userId }));
      return { rows: matched, rowCount: matched.length };
    }

    if (sql.includes("FROM assessments") && sql.includes("WHERE status = 'active'")) {
      const matched = rows.filter((r) => r.status === "active" && !r.archived).map((r) => ({ ...r }));
      return { rows: matched, rowCount: matched.length };
    }

    if (sql.includes("FROM assessments a") && sql.includes("LOWER(a.status) = 'active'")) {
      const now = Date.now();
      const matched = rows
        .filter((r) => String(r.status).toLowerCase() === "active" && !r.archived)
        .filter((r) => !r.available_from || new Date(r.available_from).getTime() <= now)
        .map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          type: r.type,
          difficulty: r.difficulty,
          timeLimitMinutes: r.time_limit_minutes,
          totalMarks: r.total_marks,
          status: r.status,
          availableFrom: r.available_from,
          dueAt: r.due_at,
          maxAttempts: r.max_attempts,
          reviewEnabled: r.review_enabled,
          reviewAvailableAt: r.review_available_at,
          shuffleQuestions: r.shuffle_questions,
          shuffleOptions: r.shuffle_options,
          passingPercentage: r.passing_percentage,
          questionsCount: 0,
          attemptsUsed: 0,
          activeAttempts: 0,
        }));
      return { rows: matched, rowCount: matched.length };
    }

    return { rows: [], rowCount: 0 };
  };

  return { rows, query };
};

test("Mentor Assessment Lifecycle: Create Draft -> Invisible to Students -> Edit & Publish -> Visible to Students", async () => {
  const url = await ensureServer();
  const originalQuery = pool.query;
  const store = createInMemoryAssessmentsStore();
  pool.query = store.query;

  try {
    const mentorToken = makeToken({ id: 42, role: "mentor" });
    const otherMentorToken = makeToken({ id: 99, role: "mentor" });
    const studentToken = makeToken({ id: 101, role: "student" });

    // 1. Mentor creates Draft assessment
    const createRes = await fetch(`${url}/api/mentor/assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${mentorToken}` },
      body: JSON.stringify({
        title: "System Design Draft",
        type: "Technical",
        activity_type: "assignment",
        total_marks: 50,
        status: "draft",
        description: "Initial draft notes",
        assign_to: "all",
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).assessment;
    assert.equal(created.status, "draft");
    assert.equal(created.published_at, null);

    // 2. Draft visible to owning mentor, invisible to students (both /mentor/assessments and studentAssessmentService)
    const mentorListDraft = await fetch(`${url}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${mentorToken}` },
    });
    assert.equal(mentorListDraft.status, 200);
    assert.equal((await mentorListDraft.json()).assessments.length, 1);

    const studentListDraftRes = await fetch(`${url}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentListDraftRes.status, 200);
    assert.equal((await studentListDraftRes.json()).assessments.length, 0);

    const studentServiceDraft = await studentAssessmentService.listAssessments(101);
    assert.equal(studentServiceDraft.length, 0);

    const studentSingleDraftRes = await fetch(`${url}/api/mentor/assessments/${created.id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentSingleDraftRes.status, 404);

    // 3. Unauthorized mutations must be rejected
    const unauthRes = await fetch(`${url}/api/mentor/assessments/${created.id}/publish`, { method: "PATCH" });
    assert.equal(unauthRes.status, 401);

    const studentPublishRes = await fetch(`${url}/api/mentor/assessments/${created.id}/publish`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentPublishRes.status, 403);

    const foreignEditRes = await fetch(`${url}/api/mentor/assessments/${created.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${otherMentorToken}` },
      body: JSON.stringify({ title: "Hijacked", activity_type: "assignment", status: "published" }),
    });
    assert.equal(foreignEditRes.status, 403);

    // 4. Owning Mentor edits Draft while keeping it Draft -> preserves ID & stays invisible to students
    const editDraftRes = await fetch(`${url}/api/mentor/assessments/${created.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${mentorToken}` },
      body: JSON.stringify({
        title: "System Design Assessment v2",
        activity_type: "assignment",
        total_marks: 100,
        status: "draft",
        description: "Updated instructions",
        due_at: "2026-12-20",
      }),
    });
    assert.equal(editDraftRes.status, 200);
    const edited = (await editDraftRes.json()).assessment;
    assert.equal(edited.id, created.id);
    assert.equal(edited.title, "System Design Assessment v2");
    assert.equal(edited.total_marks, 100);
    assert.equal(edited.status, "draft");
    assert.equal((await studentAssessmentService.listAssessments(101)).length, 0);

    // 5. Owning Mentor publishes the existing Draft without recreating it
    const publishRes = await fetch(`${url}/api/mentor/assessments/${created.id}/publish`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${mentorToken}` },
    });
    assert.equal(publishRes.status, 200);
    const published = (await publishRes.json()).assessment;
    assert.equal(published.id, created.id);
    assert.equal(published.status, "active");
    assert.ok(published.published_at);
    assert.equal(store.rows.length, 1);

    // 6. Now visible to Students in both Student Assessment service and Activity endpoint
    const studentVisible = await studentAssessmentService.listAssessments(101);
    assert.equal(studentVisible.length, 1);
    assert.equal(studentVisible[0].id, `assess_${created.id}`);
    assert.equal(studentVisible[0].title, "System Design Assessment v2");

    const studentActivityRes = await fetch(`${url}/api/mentor/assessments`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal((await studentActivityRes.json()).assessments.length, 1);

    // 7. Re-create Draft and publish directly via PUT update (Edit + Publish in one step)
    const draft2Res = await fetch(`${url}/api/mentor/assessments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${mentorToken}` },
      body: JSON.stringify({
        title: "Quiz Draft",
        activity_type: "quiz",
        total_marks: 40,
        status: "draft",
      }),
    });
    const draft2 = (await draft2Res.json()).assessment;

    const editAndPublishRes = await fetch(`${url}/api/mentor/assessments/${draft2.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${mentorToken}` },
      body: JSON.stringify({
        title: "Quiz Published via Edit",
        activity_type: "quiz",
        total_marks: 60,
        status: "published",
        due_at: "2026-12-25",
      }),
    });
    assert.equal(editAndPublishRes.status, 200);
    const draft2Published = (await editAndPublishRes.json()).assessment;
    assert.equal(draft2Published.id, draft2.id);
    assert.equal(draft2Published.status, "active");
    assert.equal(draft2Published.title, "Quiz Published via Edit");

    // Archived assessments reject updates/publishing with 409
    store.rows[0].status = "archived";
    store.rows[0].archived = true;
    const archivedPublishRes = await fetch(`${url}/api/mentor/assessments/${created.id}/publish`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${mentorToken}` },
    });
    assert.equal(archivedPublishRes.status, 409);
  } finally {
    pool.query = originalQuery;
  }
});

after(() => {
  if (server) server.close();
  pool.end().catch(() => {});
});
