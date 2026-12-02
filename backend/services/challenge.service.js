import { pool } from "../config/db.js";
import fetch from "node-fetch";

const STUDENT_LANGUAGE_NAMES = { 63: "javascript", 71: "python", 62: "java", 54: "cpp" };

const JUDGE0_BASE_URL = process.env.JUDGE0_API_URL;
const JUDGE0_API_KEY = process.env.JUDGE0_API_KEY;

const resolveUserId = async (userReference) => {
  const numericUserId = Number(userReference);
  if (Number.isSafeInteger(numericUserId) && numericUserId > 0) {
    const userResult = await pool.query(
      `SELECT id FROM users WHERE id = $1`,
      [numericUserId],
    );
    if (userResult.rows[0]) return userResult.rows[0].id;
  }

  if (
    typeof userReference === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userReference)
  ) {
    const userResult = await pool.query(
      `SELECT users.id
       FROM users
       INNER JOIN auth_users ON auth_users.id = users.auth_user_id
       WHERE auth_users.uuid_id = $1::uuid`,
      [userReference],
    );
    return userResult.rows[0]?.id ?? null;
  }

  return null;
};

// ==========================================
// 1. CREATE CHALLENGE
// ==========================================
export const createChallengeService = async ({ userId, title, description, maxScore, allowedLanguages }) => {
  const dbUserId = await resolveUserId(userId);
  if (!dbUserId) return { statusCode: 403, success: false, message: "User not found" };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const assessmentRes = await client.query(
      `INSERT INTO assessments (title, description, type, difficulty, time_limit_minutes, total_marks, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [title.trim(), description.trim(), "Coding", "Medium", 60, maxScore, "draft", dbUserId]
    );
    const challengeId = assessmentRes.rows[0].id;

    const langValues = allowedLanguages.map((_, i) => `($1, $${i * 2 + 2}, $${i * 2 + 3})`).join(", ");
    const langParams = [challengeId];
    allowedLanguages.forEach((l) => langParams.push(l.languageId, l.languageName));

    await client.query(
      `INSERT INTO coding_languages (challenge_id, language_id, language_name) VALUES ${langValues}`,
      langParams
    );

    await client.query("COMMIT");
    return { statusCode: 201, success: true, challengeId };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};

export const listMentorChallengesService = async ({ userId }) => {
  const dbUserId = await resolveUserId(userId);
  if (!dbUserId) return { statusCode: 403, success: false, message: "User not found" };

  const result = await pool.query(
    `SELECT a.id,
            a.title,
            a.description,
            a.difficulty,
            a.total_marks AS "maxScore",
            a.status,
            a.created_at AS "createdAt",
            COALESCE(
              ARRAY_AGG(DISTINCT cl.language_name::text)
                FILTER (WHERE cl.language_name IS NOT NULL),
              ARRAY[]::text[]
            ) AS languages,
            COUNT(DISTINCT tc.id)::int AS "testCaseCount"
     FROM assessments a
     LEFT JOIN coding_languages cl ON cl.challenge_id = a.id
     LEFT JOIN coding_test_cases tc ON tc.challenge_id = a.id
     WHERE a.created_by = $1
       AND UPPER(a.type) = 'CODING'
       AND a.status <> 'archived'
       AND a.archived = FALSE
     GROUP BY a.id
     ORDER BY a.created_at DESC, a.id DESC`,
    [dbUserId],
  );

  return { statusCode: 200, success: true, challenges: result.rows };
};

// ==========================================
// 2. ADD TEST CASES
// ==========================================
export const addTestCasesService = async ({ challengeId, userId, testCases }) => {
  const dbUserId = await resolveUserId(userId);
  if (!dbUserId) return { statusCode: 403, success: false, message: "User not found" };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const challengeRes = await client.query(
      `SELECT id, title, description, total_marks, status
       FROM assessments
       WHERE id = $1 AND created_by = $2 AND UPPER(type) = 'CODING'
       FOR UPDATE`,
      [challengeId, dbUserId],
    );
    const challenge = challengeRes.rows[0];
    if (!challenge) {
      await client.query("ROLLBACK");
      return { statusCode: 404, success: false, message: "Challenge not found" };
    }

    if (challenge.status === "active") {
      const currentCases = await client.query(
        `SELECT input, expected_output AS "expectedOutput",
                is_hidden AS "isHidden", weight_pct AS "weightPct",
                time_limit_ms AS "timeLimitMs"
         FROM coding_test_cases
         WHERE challenge_id = $1
         ORDER BY id`,
        [challengeId],
      );
      const existingCases = currentCases.rows.map((testCase) => ({
        ...testCase,
        weightPct: Number(testCase.weightPct),
      }));
      const requestedCases = testCases.map((testCase) => ({
        input: testCase.input,
        expectedOutput: testCase.expectedOutput,
        isHidden: testCase.isHidden ?? true,
        weightPct: Number(testCase.weightPct),
        timeLimitMs: testCase.timeLimitMs ?? 2000,
      }));
      if (JSON.stringify(existingCases) !== JSON.stringify(requestedCases)) {
        await client.query("ROLLBACK");
        return { statusCode: 409, success: false, message: "Challenge has already been published" };
      }
      await client.query("COMMIT");
      return { statusCode: 200, success: true, inserted: currentCases.rowCount };
    }

    if (challenge.status !== "draft") {
      await client.query("ROLLBACK");
      return { statusCode: 409, success: false, message: "Challenge is not a draft" };
    }

    const valuesClause = testCases
      .map((_, i) => {
        const base = i * 5;
        return `($1, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
      })
      .join(", ");
    const params = [challengeId];
    testCases.forEach((testCase) => params.push(
      testCase.input,
      testCase.expectedOutput,
      testCase.isHidden ?? true,
      testCase.weightPct,
      testCase.timeLimitMs ?? 2000,
    ));
    await client.query(
      `INSERT INTO coding_test_cases
         (challenge_id, input, expected_output, is_hidden, weight_pct, time_limit_ms)
       VALUES ${valuesClause}`,
      params,
    );

    const languages = await client.query(
      `SELECT DISTINCT language_id AS "languageId", language_name AS "languageName"
       FROM coding_languages
       WHERE challenge_id = $1
       ORDER BY language_id`,
      [challengeId],
    );
    const languageSupport = languages.rows.map(({ languageId, languageName }) =>
      STUDENT_LANGUAGE_NAMES[languageId] || languageName.toLowerCase(),
    );
    const sampleCase = testCases.find((testCase) => !testCase.isHidden) || testCases[0];
    const questionResult = await client.query(
      `SELECT id FROM assessment_questions
       WHERE assessment_id = $1 AND LOWER(type) = 'coding'
       ORDER BY id LIMIT 1`,
      [challengeId],
    );

    if (questionResult.rows[0]) {
      await client.query(
        `UPDATE assessment_questions
         SET question_text = $1,
             problem_statement = $2,
             language_support = $3,
             sample_input = $4,
             sample_output = $5,
             marks = $6
         WHERE id = $7`,
        [
          challenge.title,
          challenge.description,
          languageSupport,
          sampleCase.input,
          sampleCase.expectedOutput,
          challenge.total_marks,
          questionResult.rows[0].id,
        ],
      );
    } else {
      await client.query(
        `INSERT INTO assessment_questions
           (assessment_id, type, question_text, problem_statement, language_support,
            sample_input, sample_output, marks)
         VALUES ($1, 'Coding', $2, $3, $4, $5, $6, $7)`,
        [
          challengeId,
          challenge.title,
          challenge.description,
          languageSupport,
          sampleCase.input,
          sampleCase.expectedOutput,
          challenge.total_marks,
        ],
      );
    }

    await client.query(
      `UPDATE assessments
       SET status = 'active', published_at = COALESCE(published_at, NOW()), updated_at = NOW()
       WHERE id = $1 AND created_by = $2`,
      [challengeId, dbUserId],
    );
    await client.query("COMMIT");
    return { statusCode: 201, success: true, inserted: testCases.length };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

// ==========================================
// 3. SUBMIT CODE — Judge0 batch evaluation
// ==========================================
export const submitCodeService = async ({ challengeId, userId, languageId, sourceCode }) => {
  const dbUserId = await resolveUserId(userId);
  if (!dbUserId) return { statusCode: 403, success: false, message: "Student not found" };

  const langRes = await pool.query(
    `SELECT id FROM coding_languages WHERE challenge_id = $1 AND language_id = $2`,
    [challengeId, languageId]
  );
  if (langRes.rows.length === 0) return { statusCode: 400, success: false, message: "Language not allowed for this challenge" };

  const tcRes = await pool.query(
    `SELECT id, input, expected_output, weight_pct, time_limit_ms FROM coding_test_cases WHERE challenge_id = $1`,
    [challengeId]
  );
  const testCases = tcRes.rows;
  if (testCases.length === 0) return { statusCode: 400, success: false, message: "No test cases found for this challenge" };

  let results;

  if (process.env.NODE_ENV !== "production" && process.env.JUDGE0_MOCK === "true") {
    results = testCases.map((_, i) => ({
      status: { id: i % 2 === 0 ? 3 : 4 },
      time: (Math.random() * 0.1 + 0.02).toFixed(3),
    }));
  } else {
    const submissions = testCases.map((tc) => ({
      source_code: Buffer.from(sourceCode).toString("base64"),
      language_id: languageId,
      stdin: Buffer.from(tc.input).toString("base64"),
      expected_output: Buffer.from(tc.expected_output).toString("base64"),
      cpu_time_limit: (tc.time_limit_ms / 1000).toFixed(2),
    }));

    const judge0Headers = {
      "Content-Type": "application/json",
      "X-RapidAPI-Key": JUDGE0_API_KEY,
      "X-RapidAPI-Host": "judge0-ce.p.rapidapi.com",
    };

    const batchRes = await fetch(`${JUDGE0_BASE_URL}/submissions/batch?base64_encoded=true`, {
      method: "POST",
      headers: judge0Headers,
      body: JSON.stringify({ submissions }),
    });
    if (!batchRes.ok) throw new Error(`Judge0 batch submit failed: ${batchRes.status}`);

    const tokens = await batchRes.json();
    const tokenList = tokens.map((t) => t.token).join(",");
    results = [];

    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const pollRes = await fetch(
        `${JUDGE0_BASE_URL}/submissions/batch?tokens=${tokenList}&base64_encoded=true&fields=status,stdout,time,stderr`,
        { headers: judge0Headers }
      );
      if (!pollRes.ok) throw new Error(`Judge0 poll failed: ${pollRes.status}`);
      const pollData = await pollRes.json();
      results = pollData.submissions;
      if (results.every((r) => r.status && r.status.id >= 3)) break;
    }
  }

  let totalScore = 0, passedCount = 0, maxExecTime = 0;
  for (let i = 0; i < testCases.length; i++) {
    const result = results[i];
    if (!result) continue;
    if (result.status?.id === 3) { totalScore += Number(testCases[i].weight_pct); passedCount++; }
    const execMs = result.time ? Math.round(parseFloat(result.time) * 1000) : 0;
    if (execMs > maxExecTime) maxExecTime = execMs;
  }

  const verdict = passedCount === 0 ? "Wrong Answer" : passedCount === testCases.length ? "Accepted" : "Partial Acceptance";

  const subRes = await pool.query(
    `INSERT INTO challenge_submissions
       (student_id, challenge_id, language_id, source_code, total_score, execution_time_ms, judge0_verdict, passed_test_cases, total_test_cases)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [dbUserId, challengeId, languageId, sourceCode, totalScore, maxExecTime, verdict, passedCount, testCases.length]
  );

  return {
    statusCode: 200, success: true,
    submissionId: subRes.rows[0].id,
    totalScore, passedTestCases: passedCount,
    totalTestCases: testCases.length,
    judge0Verdict: verdict, executionTimeMs: maxExecTime,
  };
};

// ==========================================
// 4. LEADERBOARD
// ==========================================
export const getLeaderboardService = async ({ challengeId }) => {
  const challengeRes = await pool.query(`SELECT id FROM assessments WHERE id = $1`, [challengeId]);
  if (challengeRes.rows.length === 0) return { statusCode: 404, success: false, message: "Challenge not found" };

  const lbRes = await pool.query(
    `SELECT
       RANK() OVER (ORDER BY cs.total_score DESC, cs.execution_time_ms ASC) AS rank,
       COALESCE(u.full_name, u.username, u.email) AS "studentName",
       cs.total_score AS score,
       cs.execution_time_ms AS "executionTimeMs",
       cs.submitted_at AS "submittedAt"
     FROM challenge_submissions cs
     INNER JOIN users u ON u.id = cs.student_id
     WHERE cs.challenge_id = $1
     ORDER BY cs.total_score DESC, cs.execution_time_ms ASC`,
    [challengeId]
  );

  return {
    statusCode: 200,
    challengeId: Number(challengeId),
    leaderboard: lbRes.rows.map((r) => ({
      rank: Number(r.rank),
      studentName: r.studentName,
      score: Number(r.score),
      executionTimeMs: r.executionTimeMs,
      submittedAt: r.submittedAt,
    })),
  };
};
