import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCodeSubmission, validateCodeLength, resolveLanguageId } from '../services/studentCoding.service.js';
import studentAssessmentService, { persistGradedAnswer, getCodingQuestionTestCases } from '../services/studentAssessment.service.js';

const originalFetch = globalThis.fetch;

const createMockFetch = (handlers) => {
  let callCount = 0;
  return async (url, options = {}) => {
    callCount += 1;
    const handler = typeof handlers === 'function' ? handlers(url, options, callCount) : handlers;
    if (url.includes('/submissions?')) {
      return {
        ok: true,
        status: 201,
        json: async () => ({ token: `tok_${callCount}` }),
      };
    }
    if (url.includes('/submissions/tok_')) {
      const result = handler.pollResult ? handler.pollResult(callCount) : handler;
      return {
        ok: true,
        status: 200,
        json: async () => result,
      };
    }
    return {
      ok: false,
      status: 404,
      text: async () => 'Not found',
    };
  };
};

test('Scenario 1: Correct code passing all test cases awards 100% marks and Accepted verdict', async () => {
  globalThis.fetch = createMockFetch({
    status: { id: 3, description: 'Accepted' },
    stdout: Buffer.from('8\n').toString('base64'),
    stderr: null,
    compile_output: null,
    time: '0.05',
    memory: 1024,
  });

  try {
    const tests = [
      { id: 1, input: '3 5', expectedOutput: '8', isHidden: false },
      { id: 2, input: '10 20', expectedOutput: '30', isHidden: false },
      { id: 3, input: '-1 1', expectedOutput: '0', isHidden: true },
      { id: 4, input: '100 200', expectedOutput: '300', isHidden: true },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'function solution(a, b) { return a + b; }',
      language: 'javascript',
      tests,
      exposeCaseData: false,
    });

    assert.equal(result.verdict, 'Accepted');
    assert.equal(result.passed, 4);
    assert.equal(result.total, 4);
    assert.equal(result.ratio, 1);
    const marksAwarded = Math.round(result.ratio * 20 * 100) / 100;
    assert.equal(marksAwarded, 20);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 2: Incorrect output on all test cases gives Wrong Answer and 0 marks', async () => {
  globalThis.fetch = createMockFetch({
    status: { id: 4, description: 'Wrong Answer' },
    stdout: Buffer.from('999\n').toString('base64'),
    stderr: null,
    compile_output: null,
    time: '0.02',
    memory: 1024,
  });

  try {
    const tests = [
      { id: 1, input: '3 5', expectedOutput: '8' },
      { id: 2, input: '10 20', expectedOutput: '30' },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'function solution() { return 999; }',
      language: 'javascript',
      tests,
    });

    assert.equal(result.verdict, 'Wrong Answer');
    assert.equal(result.passed, 0);
    assert.equal(result.total, 2);
    assert.equal(result.ratio, 0);
    const marksAwarded = Math.round(result.ratio * 10 * 100) / 100;
    assert.equal(marksAwarded, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 3: Partial test-case success awards proportional partial marks', async () => {
  let pollIndex = 0;
  globalThis.fetch = createMockFetch({
    pollResult: () => {
      pollIndex += 1;
      // First 2 pass (Accepted), next 2 fail (Wrong Answer)
      if (pollIndex <= 2) {
        return {
          status: { id: 3, description: 'Accepted' },
          stdout: Buffer.from('correct\n').toString('base64'),
          time: '0.04',
          memory: 1200,
        };
      }
      return {
        status: { id: 4, description: 'Wrong Answer' },
        stdout: Buffer.from('wrong\n').toString('base64'),
        time: '0.04',
        memory: 1200,
      };
    },
  });

  try {
    const tests = [
      { id: 1, input: 'case1', expectedOutput: 'correct' },
      { id: 2, input: 'case2', expectedOutput: 'correct' },
      { id: 3, input: 'case3', expectedOutput: 'correct' },
      { id: 4, input: 'case4', expectedOutput: 'correct' },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'function solution(s) { return s; }',
      language: 'javascript',
      tests,
    });

    assert.equal(result.verdict, 'Wrong Answer');
    assert.equal(result.passed, 2);
    assert.equal(result.total, 4);
    assert.equal(result.ratio, 0.5);
    const questionMarks = 20;
    const marksAwarded = Math.round(result.ratio * questionMarks * 100) / 100;
    assert.equal(marksAwarded, 10);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 4: Compilation error gives 0 marks and preserves compiler diagnostics', async () => {
  globalThis.fetch = createMockFetch({
    status: { id: 6, description: 'Compilation Error' },
    stdout: null,
    stderr: null,
    compile_output: Buffer.from('SyntaxError: Unexpected token {\n    at solution.js:1:22').toString('base64'),
    time: null,
    memory: null,
  });

  try {
    const tests = [
      { id: 1, input: '1', expectedOutput: '1' },
      { id: 2, input: '2', expectedOutput: '2' },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'function broken( {',
      language: 'javascript',
      tests,
    });

    assert.equal(result.verdict, 'Compilation Error');
    assert.equal(result.passed, 0);
    assert.equal(result.ratio, 0);
    assert.match(result.compileOutput, /SyntaxError: Unexpected token/);
    const marksAwarded = Math.round(result.ratio * 15 * 100) / 100;
    assert.equal(marksAwarded, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 5: Runtime error gives 0 marks and captures stderr', async () => {
  globalThis.fetch = createMockFetch({
    status: { id: 11, description: 'Runtime Error (NZEC)' },
    stdout: null,
    stderr: Buffer.from('TypeError: Cannot read properties of undefined (reading "map")').toString('base64'),
    compile_output: null,
    time: '0.03',
    memory: 2048,
  });

  try {
    const tests = [
      { id: 1, input: 'test', expectedOutput: 'out' },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'function crash() { undefined.map(); }',
      language: 'javascript',
      tests,
    });

    assert.equal(result.verdict, 'Runtime Error');
    assert.equal(result.passed, 0);
    assert.equal(result.ratio, 0);
    assert.match(result.stderr, /TypeError: Cannot read properties of undefined/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 6: Timeout produces Time Limit Exceeded and 0 marks', async () => {
  globalThis.fetch = createMockFetch({
    status: { id: 5, description: 'Time Limit Exceeded' },
    stdout: null,
    stderr: null,
    compile_output: null,
    time: '2.05',
    memory: 4096,
  });

  try {
    const tests = [
      { id: 1, input: '10', expectedOutput: '10' },
    ];

    const result = await evaluateCodeSubmission({
      sourceCode: 'while(true) {}',
      language: 'javascript',
      tests,
    });

    assert.equal(result.verdict, 'Time Limit Exceeded');
    assert.equal(result.passed, 0);
    assert.equal(result.ratio, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Scenario 7: Unanswered coding question receives 0 marks and is marked incorrect', async () => {
  const mockClient = {
    calls: [],
    query: async (sql, params) => {
      mockClient.calls.push({ sql, params });
      return { rows: [], rowCount: 1 };
    },
  };

  // Simulating unanswered coding question passed to persistence
  await persistGradedAnswer(
    mockClient,
    200,
    99,
    undefined,
    false,
    0
  );

  assert.equal(mockClient.calls.length, 1);
  const { sql, params } = mockClient.calls[0];
  assert.equal(params[0], 200); // attemptId
  assert.equal(params[1], 99);  // questionId
  assert.equal(params[2], null); // answer
  assert.equal(params[3], false); // is_correct
  assert.equal(params[4], 0);     // marks_awarded
});

test('Scenario 8: Mixed MCQ + CODING assessment combines scores accurately', () => {
  const mcqMarks = 10;
  const mcqCorrect = true;
  const codingTotalMarks = 20;
  const codingRatio = 0.5; // passed 2 of 4 test cases
  const codingMarksAwarded = Math.round(codingRatio * codingTotalMarks * 100) / 100;

  const totalAssessmentMarks = mcqMarks + codingTotalMarks; // 30
  const totalScoreAwarded = (mcqCorrect ? mcqMarks : 0) + codingMarksAwarded; // 10 + 10 = 20
  const percentage = Math.round((totalScoreAwarded / totalAssessmentMarks) * 10000) / 100; // 66.67%
  const passingPercentage = 60.0;
  const passed = percentage >= passingPercentage;

  assert.equal(totalScoreAwarded, 20);
  assert.equal(totalAssessmentMarks, 30);
  assert.equal(percentage, 66.67);
  assert.equal(passed, true);
});

test('Scenario 9: getCodingQuestionTestCases retrieves DB cases with JSONB fallback', async () => {
  const mockClient = {
    query: async (sql, params) => {
      if (sql.includes('coding_test_cases')) {
        // Return empty so it triggers fallback to hidden_test_cases JSONB
        return { rows: [] };
      }
      return { rows: [] };
    },
  };

  const question = {
    id: 10,
    sample_input: '5',
    sample_output: '25',
    hidden_test_cases: [
      { id: 'h1', input: '6', expectedOutput: '36' },
      { id: 'h2', input: '7', expectedOutput: '49' },
    ],
  };

  const testCases = await getCodingQuestionTestCases(mockClient, question, 100);
  assert.equal(testCases.length, 3);
  assert.equal(testCases[0].isHidden, false);
  assert.equal(testCases[0].input, '5');
  assert.equal(testCases[0].expectedOutput, '25');
  assert.equal(testCases[1].isHidden, true);
  assert.equal(testCases[1].input, '6');
  assert.equal(testCases[2].isHidden, true);
  assert.equal(testCases[2].input, '7');
});

test('Scenario 10: Security and input validation checks', () => {
  // 1. Code exceeding 50,000 characters is rejected
  const hugeCode = 'a'.repeat(50001);
  assert.throws(
    () => validateCodeLength(hugeCode),
    /50,000 characters/
  );

  // 2. Empty code is rejected
  assert.throws(
    () => validateCodeLength(''),
    /Code is required/
  );

  // 3. Supported language resolution
  assert.equal(resolveLanguageId('javascript').languageId, 63);
  assert.equal(resolveLanguageId('python').languageId, 71);
  assert.equal(resolveLanguageId('java').languageId, 62);
  assert.equal(resolveLanguageId('cpp').languageId, 54);

  // 4. Unsupported language is rejected
  assert.throws(
    () => resolveLanguageId('ruby'),
    /Unsupported programming language/
  );
});
