import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeQuestion, gradeAssessment, normalizeQuestionType } from '../services/studentAssessment.grader.js';
import { isUnanswered, parsePositiveId } from '../controllers/studentAssessment.controller.js';

test('MCQ grading respects randomized option order', () => {
  const question = { type: 'MCQ', options: ['A', 'B', 'C'], correct_option: 2, marks: 10 };
  assert.equal(gradeQuestion(question, { optionIndex: 0 }, [2, 0, 1]), true);
  assert.equal(gradeQuestion(question, { optionIndex: 1 }, [2, 0, 1]), false);
});

test('True/False grading is normalized', () => {
  const question = { type: 'TRUE_FALSE', correct_answer: true, marks: 5 };
  assert.equal(gradeQuestion(question, { value: 'true' }), true);
  assert.equal(gradeQuestion(question, { value: 'false' }), false);
});

test('Fill blank accepts configured alternatives case-insensitively', () => {
  const question = { type: 'FILL_BLANK', correct_answer: ['map', 'Array.map'], marks: 5 };
  assert.equal(gradeQuestion(question, { text: 'MAP' }), true);
  assert.equal(gradeQuestion(question, { text: 'filter' }), false);
});

test('Match-the-following compares complete mappings', () => {
  const question = { type: 'MATCH', correct_answer: { A: '1', B: '2' }, marks: 10 };
  assert.equal(gradeQuestion(question, { matches: { A: '1', B: '2' } }), true);
  assert.equal(gradeQuestion(question, { matches: { A: '2', B: '1' } }), false);
});

test('Assessment aggregate grading reports score and correctness', () => {
  const questions = [
    { id: 1, type: 'MCQ', options: ['A', 'B'], correct_option: 1, marks: 10, option_order: [1, 0] },
    { id: 2, type: 'FILL_BLANK', correct_answer: ['node'], marks: 5, option_order: [] },
  ];
  const answers = new Map([[1, { optionIndex: 0 }], [2, { text: 'NODE' }]]);
  const result = gradeAssessment(questions, answers);
  assert.equal(result.score, 15);
  assert.equal(result.totalMarks, 15);
  assert.equal(result.correctAnswers, 2);
  assert.equal(result.totalQuestions, 2);
});

test('Unanswered MCQ is marked incorrect', () => {
  const question = {
    type: 'MCQ',
    options: ['A', 'B', 'C'],
    correct_option: 0,
    marks: 10,
  };

  assert.equal(gradeQuestion(question, {}), false);
  assert.equal(gradeQuestion(question, { optionIndex: '' }), false);
  assert.equal(gradeQuestion(question, { optionId: null }), false);
});

test('Empty True/False answer is marked incorrect but false remains valid', () => {
  const question = {
    type: 'TRUE_FALSE',
    correct_answer: false,
    marks: 5,
  };

  assert.equal(gradeQuestion(question, { value: '' }), false);
  assert.equal(gradeQuestion(question, { value: null }), false);
  assert.equal(gradeQuestion(question, { value: false }), true);
});

test('Empty Fill-in-the-Blank answer is marked incorrect', () => {
  const question = {
    type: 'FILL_BLANK',
    correct_answer: '',
    marks: 5,
  };

  assert.equal(gradeQuestion(question, { text: '' }), false);
  assert.equal(gradeQuestion(question, { text: '   ' }), false);
});

test('Unanswered questions receive zero marks in aggregate grading', () => {
  const questions = [
    {
      id: 1,
      type: 'MCQ',
      options: ['A', 'B'],
      correct_option: 0,
      marks: 10,
    },
    {
      id: 2,
      type: 'TRUE_FALSE',
      correct_answer: false,
      marks: 5,
    },
  ];

  const answers = new Map([
    [1, { optionIndex: '' }],
    [2, { value: '' }],
  ]);

  const result = gradeAssessment(questions, answers);

  assert.equal(result.score, 0);
  assert.equal(result.totalMarks, 15);
  assert.equal(result.correctAnswers, 0);
  assert.equal(result.results[0].isCorrect, false);
  assert.equal(result.results[0].marksAwarded, 0);
  assert.equal(result.results[1].isCorrect, false);
  assert.equal(result.results[1].marksAwarded, 0);
});

test('isUnanswered correctly classifies missing, empty, and valid answers', () => {
  // Missing / empty values
  assert.equal(isUnanswered(null), true);
  assert.equal(isUnanswered(undefined), true);
  assert.equal(isUnanswered(''), true);
  assert.equal(isUnanswered('   '), true);
  assert.equal(isUnanswered({}), true);

  // MCQ optionIndex
  assert.equal(isUnanswered({ optionIndex: '' }), true);
  assert.equal(isUnanswered({ optionIndex: null }), true);
  assert.equal(isUnanswered({ optionIndex: undefined }), true);
  assert.equal(isUnanswered({ optionIndex: -1 }), true);
  assert.equal(isUnanswered({ optionIndex: 'abc' }), true);
  assert.equal(isUnanswered({ optionIndex: true }), true);
  assert.equal(isUnanswered({ optionIndex: 0 }), false);
  assert.equal(isUnanswered({ optionIndex: 2 }), false);

  // True/False value
  assert.equal(isUnanswered({ value: null }), true);
  assert.equal(isUnanswered({ value: '' }), true);
  assert.equal(isUnanswered({ value: false }), false);
  assert.equal(isUnanswered({ value: true }), false);
  assert.equal(isUnanswered({ answer: false }), false);
  assert.equal(isUnanswered({ answer: true }), false);

  // Fill in the blank text
  assert.equal(isUnanswered({ text: '' }), true);
  assert.equal(isUnanswered({ text: '   ' }), true);
  assert.equal(isUnanswered({ text: 'answer' }), false);

  // Match the following matches
  assert.equal(isUnanswered({ matches: {} }), true);
  assert.equal(isUnanswered({ matches: null }), true);
  assert.equal(isUnanswered({ matches: { A: '1' } }), false);
});

test('parsePositiveId correctly parses prefixed and numeric IDs and rejects invalid', () => {
  assert.equal(parsePositiveId('attempt_42', 'attemptId'), 42);
  assert.equal(parsePositiveId('assess_10', 'assessmentId'), 10);
  assert.equal(parsePositiveId('99', 'id'), 99);
  assert.equal(parsePositiveId(123, 'id'), 123);

  assert.throws(() => parsePositiveId('invalid', 'attemptId'), {
    message: 'attemptId must be a positive integer',
  });
  assert.throws(() => parsePositiveId(-1, 'id'), {
    message: 'id must be a positive integer',
  });
  assert.throws(() => parsePositiveId(0, 'id'), {
    message: 'id must be a positive integer',
  });
});

test('normalizeQuestionType handles CODING question aliases', () => {
  assert.equal(normalizeQuestionType('Coding'), 'CODING');
  assert.equal(normalizeQuestionType('coding'), 'CODING');
  assert.equal(normalizeQuestionType('CODE'), 'CODING');
  assert.equal(normalizeQuestionType('PROGRAMMING'), 'CODING');
});

test('CODING question grading safely grades answers without awarding unearned marks', () => {
  const codingQuestion = {
    id: 6,
    type: 'Coding',
    marks: 100,
    problem_statement: 'Maximum contiguous subarray',
    correct_answer: null,
  };

  // Missing / empty code is not correct
  assert.equal(gradeQuestion(codingQuestion, null), false);
  assert.equal(gradeQuestion(codingQuestion, {}), false);
  assert.equal(gradeQuestion(codingQuestion, { code: '' }), false);
  assert.equal(gradeQuestion(codingQuestion, { code: '   ' }), false);

  // Valid submitted code with no exact expected solution evaluates safely as pending/false (zero unearned marks)
  assert.equal(gradeQuestion(codingQuestion, { code: 'function maxSubArray() { return 6; }', language: 'javascript' }), false);

  // When exact solution is configured, exact match awards correct
  const questionWithSolution = {
    ...codingQuestion,
    correct_answer: 'return 6;',
  };
  assert.equal(gradeQuestion(questionWithSolution, { code: 'return 6;' }), true);
  assert.equal(gradeQuestion(questionWithSolution, { code: 'return 0;' }), false);
});

test('Mixed assessment aggregate grading with MCQ and CODING questions calculates score and total correctly', () => {
  const questions = [
    { id: 1, type: 'MCQ', options: ['A', 'B'], correct_option: 0, marks: 10, option_order: [0, 1] },
    { id: 2, type: 'Coding', marks: 100, problem_statement: 'Write function', correct_answer: null },
  ];

  // Student answers MCQ correctly and submits code for question 2
  const answers = new Map([
    [1, { optionIndex: 0 }],
    [2, { code: 'function solve() { return 42; }', language: 'javascript' }],
  ]);

  const result = gradeAssessment(questions, answers);
  assert.equal(result.totalMarks, 110);
  assert.equal(result.score, 10); // 10 from MCQ, 0 unearned from pending coding
  assert.equal(result.correctAnswers, 1);
  assert.equal(result.totalQuestions, 2);
  assert.equal(result.results[0].isCorrect, true);
  assert.equal(result.results[0].marksAwarded, 10);
  assert.equal(result.results[1].isCorrect, false);
  assert.equal(result.results[1].marksAwarded, 0);
});

test('isUnanswered correctly classifies CODING answers', () => {
  assert.equal(isUnanswered({ code: '' }), true);
  assert.equal(isUnanswered({ code: '   ', language: 'javascript' }), true);
  assert.equal(isUnanswered({ code: 'console.log("hello");', language: 'javascript' }), false);
});
