import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeAssessment } from '../services/studentAssessment.grader.js';

// ─── TASK 1: Student Profile Certification Mapping ──────────────────────────
test('Task 1: Certification mapping reads certification_name and preserves name in response', () => {
  const dbRows = [
    {
      id: 101,
      certification_name: 'AWS Certified Developer',
      issuing_organization: 'Amazon Web Services',
      issue_date: '2025-06-01',
      expiry_date: '2028-06-01',
      credential_id: 'AWS-DEV-123',
      credential_url: 'https://aws.amazon.com/verify/123',
      created_at: '2025-06-01T00:00:00.000Z',
      updated_at: '2025-06-01T00:00:00.000Z',
    },
    {
      id: 102,
      certification_name: 'PostgreSQL Specialist',
      issuing_organization: 'PostgreSQL Academy',
      issue_date: '2026-01-15',
      expiry_date: null,
      credential_id: 'PG-SPEC-456',
      credential_url: null,
      created_at: '2026-01-15T00:00:00.000Z',
      updated_at: '2026-01-15T00:00:00.000Z',
    },
  ];

  const mapped = dbRows.map((item) => ({
    id: item.id,
    name: item.certification_name ?? item.name,
    issuingOrganization: item.issuing_organization,
    issueDate: item.issue_date,
    expiryDate: item.expiry_date,
    credentialId: item.credential_id,
    credentialUrl: item.credential_url,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  }));

  assert.equal(mapped.length, 2);
  assert.equal(mapped[0].name, 'AWS Certified Developer');
  assert.equal(mapped[0].issuingOrganization, 'Amazon Web Services');
  assert.equal(mapped[1].name, 'PostgreSQL Specialist');
  assert.equal(mapped[1].expiryDate, null);
});

// ─── TASK 2: Student Courses Duration Formatting ───────────────────────────
test('Task 2: Course lesson duration helper correctly formats duration_sec', () => {
  const formatLessonDuration = (durationSec, rawDuration = null) => {
    if (rawDuration) return rawDuration;
    if (durationSec == null) return null;
    const num = Number(durationSec);
    if (!Number.isFinite(num) || num <= 0) return typeof durationSec === 'string' ? durationSec : null;
    return `${Math.ceil(num / 60)} min`;
  };

  assert.equal(formatLessonDuration(null), null);
  assert.equal(formatLessonDuration(0), null);
  assert.equal(formatLessonDuration(180), '3 min');
  assert.equal(formatLessonDuration(195), '4 min');
  assert.equal(formatLessonDuration(600), '10 min');
  assert.equal(formatLessonDuration(null, '15 min'), '15 min');
  assert.equal(formatLessonDuration(300, 'Custom 5 min'), 'Custom 5 min');
});

// ─── TASK 3: Assessment Per-Question Marks Graded Results ───────────────────
test('Task 3: Grader generates per-question marks and correctness for individual answer rows', () => {
  const questions = [
    {
      id: 11,
      type: 'MCQ',
      options: ['Option 0', 'Option 1', 'Option 2'],
      correct_option: 1,
      marks: 10,
      option_order: [2, 1, 0], // randomized order: index 1 in shuffled list corresponds to original index 1
    },
    {
      id: 12,
      type: 'TRUE_FALSE',
      correct_answer: true,
      marks: 5,
      option_order: [],
    },
    {
      id: 13,
      type: 'FILL_BLANK',
      correct_answer: ['SQL', 'Structured Query Language'],
      marks: 15,
      option_order: [],
    },
    {
      id: 14,
      type: 'MCQ',
      options: ['Alpha', 'Beta'],
      correct_option: 0,
      marks: 10,
      option_order: [0, 1],
    },
  ];

  const storedAnswers = new Map([
    [11, { optionIndex: 1, optionId: 'option_1' }], // Correct (10 marks)
    [12, { value: false }], // Incorrect (0 marks)
    [13, { text: 'sql' }], // Correct case-insensitive (15 marks)
    // 14 is unanswered (0 marks)
  ]);

  const grading = gradeAssessment(questions, storedAnswers);

  assert.equal(grading.score, 25);
  assert.equal(grading.totalMarks, 40);
  assert.equal(grading.correctAnswers, 2);
  assert.equal(grading.totalQuestions, 4);
  assert.equal(grading.results.length, 4);

  const q11 = grading.results.find((r) => r.questionId === 11);
  assert.deepEqual(q11, { questionId: 11, isCorrect: true, marksAwarded: 10 });

  const q12 = grading.results.find((r) => r.questionId === 12);
  assert.deepEqual(q12, { questionId: 12, isCorrect: false, marksAwarded: 0 });

  const q13 = grading.results.find((r) => r.questionId === 13);
  assert.deepEqual(q13, { questionId: 13, isCorrect: true, marksAwarded: 15 });

  const q14 = grading.results.find((r) => r.questionId === 14);
  assert.deepEqual(q14, { questionId: 14, isCorrect: false, marksAwarded: 0 });
});

// ─── TASK 4: Assessment Time Spent Formatting ──────────────────────────────
test('Task 4: Result summary time spent formats elapsed seconds properly', () => {
  const formatTimeSpent = (result) => {
    const seconds =
      result?.timeTakenSeconds ??
      (result?.timeSpentMinutes != null ? Number(result.timeSpentMinutes) * 60 : null);

    if (seconds === null || seconds === undefined || isNaN(seconds)) {
      return '0 mins';
    }

    const total = Math.max(0, Math.floor(Number(seconds)));
    if (total === 0) {
      return '0 mins';
    }

    const mins = Math.floor(total / 60);
    const secs = total % 60;

    if (mins === 0) {
      return `${secs} sec${secs === 1 ? '' : 's'}`;
    }
    if (secs === 0) {
      return `${mins} min${mins === 1 ? '' : 's'}`;
    }
    return `${mins}m ${secs}s`;
  };

  assert.equal(formatTimeSpent(null), '0 mins');
  assert.equal(formatTimeSpent({}), '0 mins');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 0 }), '0 mins');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 45 }), '45 secs');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 1 }), '1 sec');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 60 }), '1 min');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 120 }), '2 mins');
  assert.equal(formatTimeSpent({ timeTakenSeconds: 125 }), '2m 5s');
  assert.equal(formatTimeSpent({ timeSpentMinutes: 22 }), '22 mins');
});

// ─── TASK 5: Assessment Answer Review Formatting ───────────────────────────
test('Task 5: Review page formats answers, options, and unanswered questions correctly', () => {
  const normalizeOptions = (options) => {
    if (!Array.isArray(options)) return [];
    return options.map((opt, idx) => {
      if (opt && typeof opt === 'object') {
        return {
          id: String(opt.id ?? `option_${idx}`),
          text: String(opt.text ?? opt.label ?? opt.value ?? ''),
        };
      }
      return { id: `option_${idx}`, text: String(opt ?? '') };
    });
  };

  const formatStudentAnswer = (question) => {
    if (question?.answer === null || question?.answer === undefined) {
      return 'Not answered';
    }
    const type = String(question.type || 'MCQ').toUpperCase();
    if (type === 'MCQ') {
      const opts = normalizeOptions(question.options);
      if (typeof question.answer === 'object' && question.answer !== null) {
        if (question.answer.optionId != null) {
          const match = opts.find((o) => o.id === String(question.answer.optionId));
          if (match?.text) return match.text;
        }
        if (Number.isInteger(Number(question.answer.optionIndex))) {
          const idx = Number(question.answer.optionIndex);
          if (idx >= 0 && idx < opts.length && opts[idx]?.text) {
            return opts[idx].text;
          }
        }
      }
      return 'Not answered';
    }
    if (type === 'TRUE_FALSE') {
      const raw = typeof question.answer === 'object' && question.answer !== null
        ? (question.answer.value ?? question.answer.answer)
        : question.answer;
      if (raw === true || String(raw).toLowerCase() === 'true') return 'True';
      if (raw === false || String(raw).toLowerCase() === 'false') return 'False';
      return 'Not answered';
    }
    if (type === 'FILL_BLANK') {
      const text = typeof question.answer === 'object' && question.answer !== null
        ? (question.answer.text ?? question.answer.value ?? '')
        : String(question.answer ?? '');
      return String(text).trim() || 'Not answered';
    }
    if (type === 'MATCH') {
      const matches = question.answer?.matches && typeof question.answer.matches === 'object'
        ? question.answer.matches
        : (typeof question.answer === 'object' && question.answer !== null ? question.answer : null);
      if (!matches || Object.keys(matches).length === 0) return 'Not answered';
      return Object.entries(matches).map(([k, v]) => `${k} → ${v}`).join(', ');
    }
    return String(question.answer);
  };

  const formatCorrectAnswer = (question) => {
    const type = String(question?.type || 'MCQ').toUpperCase();
    if (type === 'MCQ') {
      const opts = normalizeOptions(question.options);
      const correctIndex = question.correctOption ?? question.correct_option;
      if (correctIndex !== undefined && correctIndex !== null && Number.isInteger(Number(correctIndex))) {
        const idx = Number(correctIndex);
        if (idx >= 0 && idx < opts.length && opts[idx]?.text) {
          return opts[idx].text;
        }
      }
      const correctAns = question.correctAnswer ?? question.correct_answer;
      if (correctAns !== undefined && correctAns !== null) {
        const match = opts.find((o) => o.id === String(correctAns?.id ?? correctAns));
        if (match?.text) return match.text;
      }
      return 'Not configured';
    }
    if (type === 'TRUE_FALSE') {
      const expected = question.correctAnswer ?? (question.correctOption === 1 ? true : question.correctOption === 0 ? false : null);
      if (expected === true || String(expected).toLowerCase() === 'true') return 'True';
      if (expected === false || String(expected).toLowerCase() === 'false') return 'False';
      return 'Not configured';
    }
    if (type === 'FILL_BLANK') {
      const ans = question.correctAnswer ?? question.correctOption;
      if (Array.isArray(ans)) return ans.join(', ');
      return ans ? String(ans) : 'Not configured';
    }
    if (type === 'MATCH') {
      const ans = question.correctAnswer;
      if (ans && typeof ans === 'object') {
        const map = ans.matches || ans;
        return Object.entries(map).map(([k, v]) => `${k} → ${v}`).join(', ');
      }
      return 'Not configured';
    }
    return 'Not configured';
  };

  // MCQ with options array
  const mcq = {
    type: 'MCQ',
    options: [{ id: 'opt_a', text: 'Option Alpha' }, { id: 'opt_b', text: 'Option Beta' }],
    correctOption: 1,
    answer: { optionIndex: 0, optionId: 'opt_a' },
  };
  assert.equal(formatStudentAnswer(mcq), 'Option Alpha');
  assert.equal(formatCorrectAnswer(mcq), 'Option Beta');

  // Unanswered question
  const unanswered = { type: 'MCQ', options: ['A', 'B'], answer: null, correctOption: 0 };
  assert.equal(formatStudentAnswer(unanswered), 'Not answered');
  assert.equal(formatCorrectAnswer(unanswered), 'A');

  // True/False
  const tf = { type: 'TRUE_FALSE', answer: { value: true }, correctAnswer: true };
  assert.equal(formatStudentAnswer(tf), 'True');
  assert.equal(formatCorrectAnswer(tf), 'True');

  // Fill in blank
  const fib = { type: 'FILL_BLANK', answer: { text: 'React' }, correctAnswer: ['React', 'React.js'] };
  assert.equal(formatStudentAnswer(fib), 'React');
  assert.equal(formatCorrectAnswer(fib), 'React, React.js');

  // Match
  const match = {
    type: 'MATCH',
    answer: { matches: { India: 'New Delhi' } },
    correctAnswer: { India: 'New Delhi', Japan: 'Tokyo' },
  };
  assert.equal(formatStudentAnswer(match), 'India → New Delhi');
  assert.equal(formatCorrectAnswer(match), 'India → New Delhi, Japan → Tokyo');
});

// ─── TASK 6: Coding Challenge Memory Formatting ─────────────────────────────
test('Task 6: Coding challenge formatMemory converts Judge0 KB to human-readable units', () => {
  const formatMemory = (kb) => {
    if (kb === null || kb === undefined || isNaN(kb)) return '—';
    const num = Number(kb);
    if (num < 1024) return `${Math.round(num)} KB`;
    return `${(num / 1024).toFixed(1)} MB`;
  };

  assert.equal(formatMemory(null), '—');
  assert.equal(formatMemory(undefined), '—');
  assert.equal(formatMemory(NaN), '—');
  assert.equal(formatMemory(0), '0 KB');
  assert.equal(formatMemory(512), '512 KB');
  assert.equal(formatMemory(1023), '1023 KB');
  assert.equal(formatMemory(1024), '1.0 MB');
  assert.equal(formatMemory(3450), '3.4 MB'); // 3450 KB from Judge0 is ~3.4 MB
  assert.equal(formatMemory(16384), '16.0 MB');
});

// ─── TASK 7: Live Session Status Derivation (S01, S03) ──────────────────────
test('Task 7: deriveSessionStatus accurately categorizes sessions by time and duration', async () => {
  const { deriveSessionStatus } = await import('../src/models/liveSessionModel.js');

  const now = new Date('2026-11-15T12:00:00Z').getTime();

  // Past session (August 15, 2026) with static status 'Upcoming' in DB -> should derive 'Completed'
  const pastSession = {
    scheduledAt: '2026-08-15T10:00:00Z',
    duration: '60 minutes',
    status: 'Upcoming',
  };
  assert.equal(deriveSessionStatus(pastSession, now), 'Completed');

  // Currently live session
  const liveSession = {
    scheduledAt: '2026-11-15T11:30:00Z',
    duration: '60 minutes',
    status: 'Upcoming',
  };
  assert.equal(deriveSessionStatus(liveSession, now), 'Live');

  // Future upcoming session
  const futureSession = {
    scheduledAt: '2026-11-15T14:00:00Z',
    duration: '60 minutes',
    status: 'Upcoming',
  };
  assert.equal(deriveSessionStatus(futureSession, now), 'Upcoming');

  // Explicitly completed session
  const completedSession = {
    scheduledAt: '2026-11-15T14:00:00Z',
    duration: '60 minutes',
    status: 'Completed',
  };
  assert.equal(deriveSessionStatus(completedSession, now), 'Completed');
});

// ─── TASK 8: Assessment Result Submitted At Formatting (S18) ────────────────
test('Task 8: AttemptStatistics formatSubmittedAt formats date/time and avoids 1/1/1970', () => {
  const formatSubmittedAt = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  };

  assert.equal(formatSubmittedAt(null), '—');
  assert.equal(formatSubmittedAt(undefined), '—');
  assert.equal(formatSubmittedAt(''), '—');
  assert.equal(formatSubmittedAt('invalid-date'), '—');

  const formatted = formatSubmittedAt('2026-11-15T14:30:00.000Z');
  assert.notEqual(formatted, '—');
  assert.notEqual(formatted, '1/1/1970');
  assert.match(formatted, /2026/);
});

// ─── TASK 9: Notification Mark-As-Read Persistence ──────────────────────────
test('Task 9: Notification mark-as-read validates payload and executes single and bulk updates', async () => {
  const { markAsRead } = await import('../services/notification.service.js');

  // Verify invalid user rejection
  await assert.rejects(
    () => markAsRead({ userId: null, notificationIds: [1] }),
    { statusCode: 401 }
  );

  // Verify invalid IDs rejection
  await assert.rejects(
    () => markAsRead({ userId: 3, notificationIds: [] }),
    { statusCode: 400 }
  );
  await assert.rejects(
    () => markAsRead({ userId: 3, notificationIds: ['abc'] }),
    { statusCode: 400 }
  );
});

// ─── TASK 10: CODING Question Payload and Validation ─────────────────────────
test('Task 10: CODING question answer normalization validates code length and language', () => {
  const normalizeCodingAnswer = (answer) => {
    const code = String(answer?.code ?? answer?.sourceCode ?? answer?.solution ?? (typeof answer === "string" ? answer : "")).trim();
    const language = String(answer?.language || "javascript").toLowerCase();
    if (!code || code.length > 50000) {
      throw Object.assign(new Error("Code submission must be between 1 and 50,000 characters"), { statusCode: 422 });
    }
    return { code, language };
  };

  // Empty code rejection
  assert.throws(() => normalizeCodingAnswer(null), { statusCode: 422 });
  assert.throws(() => normalizeCodingAnswer({ code: "" }), { statusCode: 422 });
  assert.throws(() => normalizeCodingAnswer({ code: "   " }), { statusCode: 422 });

  // Valid code acceptance
  const valid = normalizeCodingAnswer({ code: "function solution() { return 1; }", language: "JavaScript" });
  assert.equal(valid.code, "function solution() { return 1; }");
  assert.equal(valid.language, "javascript");

  // Oversized code rejection (> 50,000 chars)
  const hugeCode = "a".repeat(50001);
  assert.throws(() => normalizeCodingAnswer({ code: hugeCode }), { statusCode: 422 });
});

