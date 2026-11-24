import test from "node:test";
import assert from "node:assert/strict";
import { pool } from "../../config/db.js";
import { archiveAssessment, createAssessment } from "../../controllers/activity.controller.js";

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("Activity creation persists authenticated owner and activity fields", async () => {
  const originalQuery = pool.query;
  let capturedQuery = "";
  let capturedValues = [];
  pool.query = async (query, values) => {
    capturedQuery = query;
    capturedValues = values;
    return {
      rows: [{
        id: 25,
        title: "SQL Practice",
        type: "MCQ",
        activity_type: "quiz",
        status: "active",
        created_by: 7,
      }],
    };
  };
  const res = createResponse();

  try {
    await createAssessment({
      user: { id: 7, role: "mentor" },
      body: {
        title: "SQL Practice",
        type: "MCQ",
        activity_type: "quiz",
        total_marks: 50,
        status: "published",
        description: "Query exercises",
        activity_instructions: "Submit your answers",
        due_at: "2026-10-30",
        available_from: "2026-10-29",
        assign_to: "all",
        activity_tags: ["SQL"],
        enable_discussion: false,
        allow_file_submissions: true,
        add_to_calendar: false,
      },
    }, res);
  } finally {
    pool.query = originalQuery;
  }

  assert.equal(res.statusCode, 201);
  assert.equal(res.body.assessment.id, 25);
  assert.match(capturedQuery, /INSERT INTO assessments/);
  assert.match(capturedQuery, /activity_type/);
  assert.match(capturedQuery, /activity_instructions/);
  assert.equal(capturedValues[2], "quiz");
  assert.equal(capturedValues[6], true);
  assert.equal(capturedValues[7], 50);
  assert.equal(capturedValues[8], "active");
  assert.equal(capturedValues[9], 7);
  assert.equal(capturedValues[14], "all");
  assert.deepEqual(capturedValues[15], ["SQL"]);
});

test("Activity removal archives only the authenticated mentor's record", async () => {
  const originalQuery = pool.query;
  let capturedQuery = "";
  let capturedValues = [];
  pool.query = async (query, values) => {
    capturedQuery = query;
    capturedValues = values;
    return { rowCount: 1 };
  };
  const res = createResponse();

  try {
    await archiveAssessment({
      params: { assessmentId: "25" },
      user: { id: 7, role: "mentor" },
    }, res);
  } finally {
    pool.query = originalQuery;
  }

  assert.equal(res.statusCode, 200);
  assert.match(capturedQuery, /UPDATE assessments/);
  assert.match(capturedQuery, /created_by = \$3/);
  assert.deepEqual(capturedValues, [25, false, 7]);
});
