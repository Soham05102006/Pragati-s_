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

// The backend is unreachable (not started / proxy error / offline). In that
// case, and only that case, we fall back to the browser store so the mentor
// can still create challenges while developing the UI.
const isBackendDown = (err) =>
  !err?.response || [502, 503, 504].includes(err.response.status);

const apiMessage = (err, fallback) =>
  err?.response?.data?.message || err?.message || fallback;

const readDb = () => {
  try { return JSON.parse(localStorage.getItem('mock_db') || '{}'); } catch { return {}; }
};
const writeDb = (db) => localStorage.setItem('mock_db', JSON.stringify(db));

export const challengeService = {

  // ── 1. POST create challenge (Mentor) ──
  // Backend contract: { title, description, maxScore, allowedLanguages:[{languageId, languageName}] } -> { challengeId }
  createChallenge: async (challengeData) => {
    const payload = {
      title: (challengeData.title || '').trim(),
      description: (challengeData.description || '').trim(),
      maxScore: Number(challengeData.maxScore) || 100,
      allowedLanguages: toLanguageObjects(challengeData.allowedLanguages),
    };

    if (payload.title.length < 3) throw new Error('Title must be at least 3 characters');
    if (!payload.description) throw new Error('Description is required');
    if (payload.allowedLanguages.length === 0) throw new Error('Select at least one language');

    try {
      const res = await api.post('/v1/challenges', payload);
      return { challengeId: res.data.challengeId, savedTo: 'server' };
    } catch (err) {
      if (!isBackendDown(err)) throw new Error(apiMessage(err, 'Failed to create challenge'));
      const challengeId = 'chal_' + Math.random().toString(36).slice(2, 11);
      const db = readDb();
      db[challengeId] = { ...payload, id: challengeId, testCases: [], createdAt: new Date().toISOString() };
      writeDb(db);
      return { challengeId, savedTo: 'browser' };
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

    const db = readDb();
    if (String(challengeId).startsWith('chal_')) {
      // challenge was created in the browser store
      if (!db[challengeId]) throw new Error('Challenge not found');
      db[challengeId].testCases = testCases;
      db[challengeId].status = 'published';
      writeDb(db);
      return { success: true, savedTo: 'browser' };
    }

    try {
      await api.post(`/v1/challenges/${challengeId}/testcases`, { testCases });
      return { success: true, savedTo: 'server' };
    } catch (err) {
      throw new Error(apiMessage(err, 'Failed to save test cases'));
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