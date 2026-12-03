import test, { after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";
import questionBankRoutes from "../routes/questionBank.routes.js";

const TEST_SECRET = process.env.JWT_SECRET || "question_bank_quiz_integration_test_secret";
process.env.JWT_SECRET = TEST_SECRET;

let server;
let baseUrl;
let mentorId;
let mentorUserId;
let mentorUuid;
let questionId;
let assessmentId;
let clonedQuestionId;

const makeToken = (id, userId) => jwt.sign(
  { id, uid: id, userId, role: "mentor" },
  TEST_SECRET,
  { expiresIn: "1h" },
);

const request = (path, token, options = {}) => fetch(`${baseUrl}${path}`, {
  ...options,
  headers: {
    ...(options.body ? { "Content-Type": "application/json" } : {}),
    Authorization: `Bearer ${token}`,
    ...options.headers,
  },
});

let mentorAuthId;

const startServer = async () => {
  const tag = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const email = `qb_mentor_${tag}@pragati.test`;
  const au = await pool.query(
    `INSERT INTO auth_users (email, password_hash, role) VALUES ($1, 'x', 'mentor') RETURNING id, uuid_id`,
    [email]
  );
  mentorAuthId = au.rows[0].id;
  mentorUuid = au.rows[0].uuid_id;
  const u = await pool.query(
    `INSERT INTO users (auth_user_id, email, role, full_name) VALUES ($1, $2, 'mentor', 'QB Mentor') RETURNING id`,
    [mentorAuthId, email]
  );
  mentorUserId = u.rows[0].id;
  const m = await pool.query(`INSERT INTO mentors (user_id) VALUES ($1) RETURNING id`, [mentorUserId]);
  mentorId = m.rows[0].id;

  const app = express();
  app.use(express.json());
  app.use("/api/v1/mentor", questionBankRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`;
      resolve();
    });
  });
  return makeToken(mentorUserId, mentorUuid);
};

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  if (assessmentId) {
    await pool.query("DELETE FROM quiz_attempts WHERE assessment_id = $1", [assessmentId]);
    await pool.query("DELETE FROM assessments WHERE id = $1 AND created_by = $2", [assessmentId, mentorUserId]);
  }
  if (clonedQuestionId) {
    await pool.query("DELETE FROM question_bank WHERE id = $1 AND mentor_id = $2", [clonedQuestionId, mentorId]);
  }
  if (questionId) {
    await pool.query("DELETE FROM question_bank WHERE id = $1 AND mentor_id = $2", [questionId, mentorId]);
  }
  if (mentorId) await pool.query("DELETE FROM mentors WHERE id = $1", [mentorId]);
  if (mentorUserId) await pool.query("DELETE FROM users WHERE id = $1", [mentorUserId]);
  if (mentorAuthId) await pool.query("DELETE FROM auth_users WHERE id = $1", [mentorAuthId]);
  await pool.end();
});

test("mentor can create a quiz, persist its question and settings, and reload it from the Question Bank", async () => {
  const token = await startServer();

  const questionResponse = await request("/api/v1/mentor/question-bank", token, {
    method: "POST",
    body: JSON.stringify({
      type: "mcq",
      difficulty: "medium",
      body: `Quiz persistence question ${Date.now()}`,
      options: [
        { id: "a", text: "Correct choice", isCorrect: true },
        { id: "b", text: "Other choice", isCorrect: false },
      ],
      correct: ["a"],
      timeLimitSec: 60,
      tags: ["integration-test"],
    }),
  });
  assert.equal(questionResponse.status, 201);
  questionId = (await questionResponse.json()).questionId;

  const bankResponse = await request(
    "/api/v1/mentor/question-bank?page=1&pageSize=1000",
    token,
  );
  assert.equal(bankResponse.status, 200);
  const bankQuestions = (await bankResponse.json()).data;
  const bankQuestion = bankQuestions.find((question) => question.id === questionId);
  assert.ok(bankQuestion, "Question Builder candidates come from the mentor's database question bank");
  assert.deepEqual(bankQuestion.options, [
    { id: "a", text: "Correct choice", isCorrect: true },
    { id: "b", text: "Other choice", isCorrect: false },
  ]);
  assert.deepEqual(bankQuestion.correct, ["a"]);

  const quizPayload = {
    name: `Question Bank Quiz ${Date.now()}`,
    description: "Persistent quiz integration test.",
    scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    selectionMode: "manual",
    questions: [questionId],
    totalQuestions: 1,
    categoryDistribution: { "integration-test": 100 },
    difficultyDistribution: { Easy: 20, Medium: 60, Hard: 20 },
    randomSeed: "integration-seed",
    quizDuration: 25,
    perQuestionTimer: 45,
    passingPercentage: 72,
    negativeMarking: true,
    negativeMarkValue: 0.5,
    shuffleQuestions: false,
    shuffleOptions: false,
    answerReveal: "after_submission",
  };
  const createResponse = await request("/api/v1/mentor/question-bank/quizzes", token, {
    method: "POST",
    body: JSON.stringify(quizPayload),
  });
  assert.equal(createResponse.status, 201);
  const created = await createResponse.json();
  assessmentId = created.quiz.id;
  assert.equal(created.quiz.status, "active");

  const persisted = await pool.query(
    `SELECT a.created_by, a.status, a.time_limit_minutes, a.passing_percentage,
            a.shuffle_questions, a.shuffle_options, a.activity_configuration,
            qb.options_json, qb.correct_json, aqb.question_id
     FROM assessments a
     JOIN assessment_question_bank aqb ON aqb.assessment_id = a.id
     JOIN question_bank qb ON qb.id = aqb.question_id
     WHERE a.id = $1`,
    [assessmentId],
  );
  assert.equal(persisted.rowCount, 1);
  assert.equal(persisted.rows[0].created_by, mentorUserId);
  assert.equal(persisted.rows[0].status, "active");
  assert.equal(Number(persisted.rows[0].time_limit_minutes), 25);
  assert.equal(Number(persisted.rows[0].passing_percentage), 72);
  assert.equal(persisted.rows[0].shuffle_questions, false);
  assert.equal(persisted.rows[0].shuffle_options, false);
  assert.deepEqual(persisted.rows[0].options_json, [
    { id: "a", text: "Correct choice", isCorrect: true },
    { id: "b", text: "Other choice", isCorrect: false },
  ]);
  assert.deepEqual(persisted.rows[0].correct_json, ["a"]);
  assert.deepEqual(persisted.rows[0].activity_configuration.quiz, {
    selectionMode: "manual",
    totalQuestions: 1,
    categoryDistribution: { "integration-test": 100 },
    difficultyDistribution: { Easy: 20, Medium: 60, Hard: 20 },
    randomSeed: "integration-seed",
    perQuestionTimer: 45,
    negativeMarking: true,
    negativeMarkValue: 0.5,
    answerReveal: "after_submission",
    questionIds: [questionId],
  });

  const listResponse = await request("/api/v1/mentor/question-bank/quizzes", token);
  assert.equal(listResponse.status, 200);
  const quizzes = (await listResponse.json()).quizzes;
  const listedQuiz = quizzes.find((quiz) => quiz.id === assessmentId);
  assert.ok(listedQuiz, "Created quiz appears in the mentor quiz list");
  assert.equal(listedQuiz.questionCount, 1);
  assert.deepEqual(listedQuiz.questions[0].options, persisted.rows[0].options_json);
  assert.deepEqual(listedQuiz.questions[0].correct, persisted.rows[0].correct_json);

  const refreshedResponse = await request("/api/v1/mentor/question-bank/quizzes", token);
  assert.equal(refreshedResponse.status, 200);
  assert.ok((await refreshedResponse.json()).quizzes.some((quiz) => quiz.id === assessmentId));

  const student = await pool.query(
    "SELECT id FROM users WHERE id <> $1 ORDER BY id LIMIT 1",
    [mentorUserId],
  );
  assert.ok(student.rows[0], "A second user is required to verify attempt preservation");
  const attempt = await pool.query(
    `INSERT INTO quiz_attempts (
       student_id, assessment_id, attempt_number, score, responses_json, started_at, completed_at
     )
     VALUES ($1, $2, 1, 1, $3::jsonb, NOW(), NOW())
     RETURNING id`,
    [student.rows[0].id, assessmentId, JSON.stringify([{ questionId, selectedAnswer: "a" }])],
  );
  const attemptId = attempt.rows[0].id;
  const editedQuestionText = `Edited question ${Date.now()}`;
  const updateResponse = await request(
    `/api/v1/mentor/question-bank/quizzes/${assessmentId}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({
        ...quizPayload,
        name: "Updated persisted quiz",
        description: "Updated before the scheduled date.",
        questions: [{
          id: questionId,
          marks: 3,
          body: editedQuestionText,
          options: [
            { id: "a", text: "Former correct choice", isCorrect: false },
            { id: "b", text: "New correct choice", isCorrect: true },
          ],
          correct: ["b"],
        }],
      }),
    },
  );
  assert.equal(updateResponse.status, 200);
  const updatedQuiz = (await updateResponse.json()).quiz;
  assert.equal(updatedQuiz.name, "Updated persisted quiz");
  assert.equal(Number(updatedQuiz.totalMarks), 3);

  const updatedQuestion = await pool.query(
    `SELECT aqb.question_id, aqb.marks, qb.body, qb.options_json, qb.correct_json
     FROM assessment_question_bank aqb
     JOIN question_bank qb ON qb.id = aqb.question_id
     WHERE aqb.assessment_id = $1`,
    [assessmentId],
  );
  assert.equal(updatedQuestion.rowCount, 1);
  clonedQuestionId = updatedQuestion.rows[0].question_id;
  assert.notEqual(clonedQuestionId, questionId, "Quiz-specific edits must not mutate the reusable bank question");
  assert.equal(Number(updatedQuestion.rows[0].marks), 3);
  assert.equal(updatedQuestion.rows[0].body, editedQuestionText);
  assert.deepEqual(updatedQuestion.rows[0].correct_json, ["b"]);
  const preservedAttempt = await pool.query(
    "SELECT responses_json FROM quiz_attempts WHERE id = $1",
    [attemptId],
  );
  assert.deepEqual(preservedAttempt.rows[0].responses_json, [{ questionId, selectedAnswer: "a" }]);

  await pool.query("UPDATE assessments SET available_from = NOW() WHERE id = $1", [assessmentId]);
  const lockedUpdateResponse = await request(
    `/api/v1/mentor/question-bank/quizzes/${assessmentId}`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({ ...quizPayload, name: "Must remain locked" }),
    },
  );
  assert.equal(lockedUpdateResponse.status, 409);

  const otherMentor = await pool.query(
    `SELECT m.id AS mentor_id, u.id AS user_id, au.uuid_id
     FROM mentors m
     JOIN users u ON u.id = m.user_id
     JOIN auth_users au ON au.id = u.auth_user_id
     WHERE m.id <> $1
     ORDER BY m.id
     LIMIT 1`,
    [mentorId],
  );
  assert.ok(otherMentor.rows[0], "A second mentor is required to verify ownership");
  const otherResponse = await request(
    "/api/v1/mentor/question-bank/quizzes",
    makeToken(otherMentor.rows[0].user_id, otherMentor.rows[0].uuid_id),
  );
  assert.equal(otherResponse.status, 200);
  assert.equal(
    (await otherResponse.json()).quizzes.some((quiz) => quiz.id === assessmentId),
    false,
  );
  const otherQuestionToken = makeToken(otherMentor.rows[0].user_id, otherMentor.rows[0].uuid_id);
  const rejectedQuizResponse = await request("/api/v1/mentor/question-bank/quizzes", otherQuestionToken, {
    method: "POST",
    body: JSON.stringify({ ...quizPayload, name: "Must not use another mentor's question" }),
  });
  assert.equal(rejectedQuizResponse.status, 400);
});
