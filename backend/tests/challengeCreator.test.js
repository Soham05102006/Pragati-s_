import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import challengeRoutes from "../routes/challenge.routes.js";
import { listChallenges } from "../services/studentCoding.service.js";

const TEST_SECRET = process.env.JWT_SECRET || "challenge_creator_integration_test_secret";
process.env.JWT_SECRET = TEST_SECRET;

let server;
let baseUrl;
let mentorAuthId;
let mentorUserId;
let mentorId;
let challengeId;

const makeToken = (id) => jwt.sign({ id, uid: id, role: "mentor" }, TEST_SECRET, { expiresIn: "1h" });

const startServer = async () => {
  const tag = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const au = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id`,
    [`cc_mentor_${tag}@pragati.test`]
  );
  mentorAuthId = au.rows[0].id;
  const u = await pool.query(
    `INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'Challenge Mentor') RETURNING id`,
    [mentorAuthId, `cc_mentor_${tag}@pragati.test`]
  );
  mentorUserId = u.rows[0].id;
  const m = await pool.query(`INSERT INTO mentors (user_id) VALUES ($1) RETURNING id`, [mentorUserId]);
  mentorId = m.rows[0].id;

  const app = express();
  app.use(express.json());
  app.use("/api/v1", challengeRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  return makeToken(mentorUserId);
};

const request = (path, token, options = {}) => fetch(`${baseUrl}${path}`, {
  ...options,
  headers: {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    Authorization: `Bearer ${token}`,
    ...options.headers,
  },
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (challengeId) {
    await pool.query("DELETE FROM challenge_submissions WHERE challenge_id = $1", [challengeId]);
    await pool.query("DELETE FROM assessment_questions WHERE assessment_id = $1", [challengeId]);
    await pool.query("DELETE FROM coding_test_cases WHERE challenge_id = $1", [challengeId]);
    await pool.query("DELETE FROM coding_languages WHERE challenge_id = $1", [challengeId]);
    await pool.query(
      "DELETE FROM assessments WHERE id = $1 AND created_by = $2",
      [challengeId, mentorUserId],
    );
  }
  if (mentorId) await pool.query("DELETE FROM mentors WHERE id = $1", [mentorId]);
  if (mentorUserId) await pool.query("DELETE FROM users WHERE id = $1", [mentorUserId]);
  if (mentorAuthId) await pool.query("DELETE FROM auth_users WHERE id = $1", [mentorAuthId]);
  await pool.end();
});

test("mentor challenge API creates, publishes, lists, and scopes database challenges", async () => {
  const token = await startServer();

  const createResponse = await request("/api/v1/challenges", token, {
    method: "POST",
    body: JSON.stringify({
      title: `Challenge Creator Integration ${Date.now()}`,
      description: "Integration fixture for challenge persistence.",
      maxScore: 100,
      allowedLanguages: [
        { languageId: 71, languageName: "Python 3" },
        { languageId: 63, languageName: "JavaScript (Node.js)" },
      ],
    }),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  challengeId = created.challengeId;
  assert.ok(challengeId);

  const databaseRecord = await pool.query(
    "SELECT created_by, status FROM assessments WHERE id = $1",
    [challengeId],
  );
  assert.equal(databaseRecord.rows[0]?.created_by, mentorUserId);
  assert.equal(databaseRecord.rows[0]?.status, "draft");

  const casesResponse = await request(`/api/v1/challenges/${challengeId}/testcases`, token, {
    method: "POST",
    body: JSON.stringify({
      testCases: [{
        input: "5",
        expectedOutput: "5",
        isHidden: false,
        weightPct: 100,
        timeLimitMs: 2000,
      }],
    }),
  });
  assert.equal(casesResponse.status, 201);

  const question = await pool.query(
    `SELECT type, language_support, sample_input, sample_output
     FROM assessment_questions
     WHERE assessment_id = $1`,
    [challengeId],
  );
  assert.equal(question.rows.length, 1);
  assert.equal(question.rows[0].type, "Coding");
  assert.deepEqual(question.rows[0].language_support, ["javascript", "python"]);

  const listResponse = await request("/api/v1/challenges", token);
  assert.equal(listResponse.status, 200);
  const list = await listResponse.json();
  const listedChallenge = list.challenges.find((challenge) => challenge.id === challengeId);
  assert.ok(listedChallenge, "Published challenge must appear in the database-backed list");
  assert.equal(listedChallenge.status, "active");
  assert.equal(listedChallenge.testCaseCount, 1);
  assert.deepEqual(listedChallenge.languages, ["JavaScript (Node.js)", "Python 3"]);

  const refreshResponse = await request("/api/v1/challenges", token);
  assert.equal(refreshResponse.status, 200);
  const refreshed = await refreshResponse.json();
  assert.ok(refreshed.challenges.some((challenge) => challenge.id === challengeId));

  const otherUserResult = await pool.query(
    "SELECT id FROM users WHERE id <> $1 ORDER BY id LIMIT 1",
    [mentorUserId],
  );
  assert.ok(otherUserResult.rows[0], "A second database user is required to verify ownership scoping");
  const otherMentorToken = makeToken(otherUserResult.rows[0].id);
  const otherMentorResponse = await request("/api/v1/challenges", otherMentorToken);
  assert.equal(otherMentorResponse.status, 200);
  const otherMentorList = await otherMentorResponse.json();
  assert.equal(
    otherMentorList.challenges.some((challenge) => challenge.id === challengeId),
    false,
  );

  const studentList = await listChallenges(1);
  const studentChallenge = studentList.find((challenge) => challenge.id === challengeId);
  assert.ok(studentChallenge, "Published challenge must satisfy the student coding list query");
  assert.deepEqual(studentChallenge.languageSupport, ["javascript", "python"]);
});
