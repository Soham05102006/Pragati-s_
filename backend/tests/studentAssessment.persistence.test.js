
import test from "node:test";
import assert from "node:assert/strict";
import { persistGradedAnswer } from "../services/studentAssessment.service.js";

const createMockClient = () => {
  const calls = [];

  return {
    calls,
    query: async (sql, params) => {
      calls.push({ sql, params });
      return { rows: [], rowCount: 1 };
    },
  };
};

test("Unanswered question is inserted with NULL answer and zero marks", async () => {
  const client = createMockClient();

  await persistGradedAnswer(
    client,
    101,
    25,
    undefined,
    false,
    0
  );

  assert.equal(client.calls.length, 1);

  const { sql, params } = client.calls[0];

  assert.match(sql, /INSERT INTO student_assessment_answers/i);
  assert.match(sql, /ON CONFLICT/i);
  assert.match(sql, /\$3::jsonb/i);

  assert.deepEqual(params, [101, 25, null, false, 0]);

  assert.doesNotMatch(
    sql.split("DO UPDATE SET")[1],
    /\banswered_at\s*=/i
  );
  assert.doesNotMatch(
    sql.split("DO UPDATE SET")[1],
    /\banswer\s*=/i
  );
});

test("Answered question is inserted with its answer and awarded marks", async () => {
  const client = createMockClient();

  await persistGradedAnswer(
    client,
    101,
    26,
    { optionIndex: 1, optionId: "option_1" },
    true,
    10
  );

  assert.equal(client.calls.length, 1);

  const { sql, params } = client.calls[0];

  assert.match(sql, /INSERT INTO student_assessment_answers/i);
  assert.match(sql, /ON CONFLICT/i);
  assert.match(sql, /\$3::jsonb/i);

  assert.deepEqual(params, [
    101,
    26,
    JSON.stringify({ optionIndex: 1, optionId: "option_1" }),
    true,
    10,
  ]);

  assert.doesNotMatch(
    sql.split("DO UPDATE SET")[1],
    /\banswered_at\s*=/i
  );
  assert.doesNotMatch(
    sql.split("DO UPDATE SET")[1],
    /\banswer\s*=/i
  );
});
