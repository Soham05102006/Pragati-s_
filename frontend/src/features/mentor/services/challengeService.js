import api from '../../../services/api';

// Judge0 language ids understood by the backend (coding_languages.language_id)
const LANGUAGE_IDS = {
  'Python 3': 71,
  'JavaScript (Node.js)': 63,
  'C++': 54,
  'Java': 62,
  'C': 50,
  'TypeScript': 74,
  'Go': 60,
  'Rust': 73,
};

const toLanguageObjects = (languages = []) =>
  languages
    .map((l) => (typeof l === 'string'
      ? { languageId: LANGUAGE_IDS[l], languageName: l }
      : l))
    .filter((l) => l && l.languageId && l.languageName);

const apiMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

export const challengeService = {

  // ── GET challenges owned by the authenticated mentor ──
  getChallenges: async () => {
    try {
      const res = await api.get('/v1/challenges');
      if (!Array.isArray(res.data?.challenges)) {
        throw new Error('Invalid challenge list response');
      }
      return res.data.challenges;
    } catch (err) {
      throw new Error(apiMessage(err, 'Failed to load challenges'), { cause: err });
    }
  },

  // ── 1. POST create challenge (Mentor) ──
  // Backend contract: { title, description, maxScore, allowedLanguages:[{languageId, languageName}] } -> { challengeId }
  createChallenge: async (challengeData) => {
    const payload = {
      title: (challengeData.title || '').trim(),
      description: (challengeData.description || '').trim(),
      maxScore: Number(challengeData.maxScore),
      allowedLanguages: toLanguageObjects(challengeData.allowedLanguages),
    };

    if (payload.title.length < 3) throw new Error('Title must be at least 3 characters');
    if (!payload.description) throw new Error('Description is required');
    if (!Number.isSafeInteger(payload.maxScore) || payload.maxScore <= 0) {
      throw new Error('Max score must be a positive whole number');
    }
    if (payload.allowedLanguages.length === 0) throw new Error('Select at least one language');

    try {
      const res = await api.post('/v1/challenges', payload);
      if (!res.data?.challengeId) throw new Error('Invalid challenge creation response');
      return { challengeId: res.data.challengeId };
    } catch (err) {
      throw new Error(apiMessage(err, 'Failed to create challenge'), { cause: err });
    }
  },

  // ── 2. POST add test cases (Mentor) ──
  // Backend contract: { testCases:[{ input, expectedOutput, weightPct:number, isHidden, timeLimitMs }] }, weights must total 100
  addTestCases: async (challengeId, testCasesPayload) => {
    const testCases = (testCasesPayload.testCases || []).map((tc) => ({
      input: String(tc.input ?? '').trim(),
      expectedOutput: String(tc.expectedOutput ?? tc.output ?? '').trim(),
      weightPct: Number(tc.weightPct ?? tc.weight) || 0,
      isHidden: Boolean(tc.isHidden ?? tc.hidden),
      timeLimitMs: Number(tc.timeLimitMs ?? tc.timeLimit) || 2000,
    }));

    if (testCases.length === 0) throw new Error('Add at least one test case');
    if (testCases.some((tc) => !tc.input || !tc.expectedOutput)) {
      throw new Error('Every test case needs an input and an expected output');
    }
    if (Math.round(testCases.reduce((s, tc) => s + tc.weightPct, 0)) !== 100) {
      throw new Error('Test case weights must total 100%');
    }

    try {
      await api.post(`/v1/challenges/${challengeId}/testcases`, { testCases });
      return { success: true };
    } catch (err) {
      throw new Error(apiMessage(err, 'Failed to save test cases'), { cause: err });
    }
  },

  // ── 3. POST submit code (Student) ──
  // Contract: Body { languageId, sourceCode } -> Res { submissionId, totalScore, passedTestCases, judge0Verdict, executionTimeMs }
  submitCode: async (challengeId, payload) => {
    await simulateNetwork(2000); // 2 seconds of Judge0 "thinking" time
    
    console.log(`🚀 [MOCK API] POST /api/v1/challenges/${challengeId}/submit | Evaluating...`);
    
    return {
      submissionId: "sub_" + Math.random().toString(36).substr(2, 9),
      totalScore: 100,
      passedTestCases: 45,
      judge0Verdict: "Accepted",
      executionTimeMs: 42
    };
  },

  // ── 4. GET leaderboard (Shared) ──
  // Contract: Res { leaderboard: [{ rank, studentName, score, executionTimeMs }] }
  getLeaderboard: async (challengeId) => {
    await simulateNetwork(500);
    
    console.log(`🚀 [MOCK API] GET /api/v1/challenges/${challengeId}/leaderboard`);
    
    return {
      leaderboard: [
        { rank: 1, studentName: "Sarah Jenkins", score: 100, executionTimeMs: 12 },
        { rank: 2, studentName: "Marcus Rossi", score: 100, executionTimeMs: 14 },
        { rank: 3, studentName: "David Chen", score: 95, executionTimeMs: 15 },
        { rank: 4, studentName: "Test Student (You)", score: 90, executionTimeMs: 42 }
      ]
    };
  }
};