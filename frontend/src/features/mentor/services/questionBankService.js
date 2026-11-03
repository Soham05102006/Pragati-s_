import api from "../../../services/api";

const QUESTION_TYPES = {
  mcq: "MCQ",
  multi_select: "Multiple Select",
  true_false: "True/False",
  fill_blank: "Short Answer",
  match_following: "Match the Following",
};

const API_QUESTION_TYPES = {
  MCQ: "mcq",
  "Multiple Select": "multi_select",
  "True/False": "true_false",
  "Short Answer": "fill_blank",
  "Match the Following": "match_following",
};

const capitalize = (value) => {
  const normalized = String(value || "medium").toLowerCase();
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
};

const fromApiQuestion = (question) => {
  const options = question.options_json ?? question.options ?? [];
  const correct = question.correct_json ?? question.correct;
  return {
    id: question.id,
    title: question.title || question.body.slice(0, 60),
    question: question.body,
    type: QUESTION_TYPES[String(question.type).toLowerCase()] || question.type,
    difficulty: capitalize(question.difficulty),
    tags: question.tags || [],
    estimatedTime: question.time_limit_sec ?? question.timeLimitSec ?? 60,
    marks: Number(question.marks) || 1,
    createdAt: question.created_at ?? question.createdAt,
    updatedAt: question.updated_at ?? question.updatedAt ?? question.created_at ?? question.createdAt,
    status: "published",
    options: Array.isArray(options) ? options : [],
    correctAnswer: correct,
    explanation: question.explanation || "",
  };
};

const toApiQuestion = (question) => {
  const type = API_QUESTION_TYPES[question.type];
  if (!type) {
    throw new Error(`Question type "${question.type}" is not supported by the database question bank.`);
  }
  const optionCorrectAnswers = (question.options || [])
    .filter((option) => option.isCorrect)
    .map((option) => option.id);
  const correct = question.correctAnswer !== undefined && question.correctAnswer !== ""
    ? question.correctAnswer
    : optionCorrectAnswers;
  return {
    type,
    difficulty: String(question.difficulty || "Medium").toLowerCase(),
    body: String(question.question || "").trim(),
    options: question.options || null,
    correct,
    timeLimitSec: Number(question.estimatedTime) || 60,
    tags: question.tags || [],
  };
};

const shuffle = (items) => {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
};

const generateMockAttempts = (count = 30) => {
  const students = [
    "Aarav Sharma", "Priya Patel", "Rahul Kumar", "Sneha Gupta", "Vikram Singh",
    "Anjali Reddy", "Karan Mehta", "Divya Nair", "Arjun Das", "Meera Iyer",
    "Rohit Verma", "Pooja Joshi", "Aditya Rao", "Neha Kapoor", "Siddharth Bose",
  ];
  const quizNames = [
    "Midterm Evaluation - Fall 2024", "JavaScript Fundamentals", "React Advanced",
    "Data Structures Quiz", "Algorithm Design Test", "CSS Mastery Quiz",
    "Full Stack Assessment", "System Design Basics",
  ];
  const statuses = ["passed", "failed", "in-progress"];
  return Array.from({ length: count }, (_, index) => {
    const score = Math.floor(Math.random() * 100);
    const totalMarks = 100;
    const timeTaken = Math.floor(Math.random() * 60) + 10;
    const submitted = new Date();
    submitted.setDate(submitted.getDate() - Math.floor(Math.random() * 30));
    return {
      id: `att-${String(index + 1).padStart(4, "0")}`,
      studentName: students[Math.floor(Math.random() * students.length)],
      studentEmail: `student${index + 1}@example.com`,
      quizName: quizNames[Math.floor(Math.random() * quizNames.length)],
      score,
      totalMarks,
      percentage: Math.round((score / totalMarks) * 100),
      timeTaken: `${timeTaken} mins`,
      status: score >= 60 ? "passed" : score >= 40 ? "failed" : statuses[Math.floor(Math.random() * statuses.length)],
      submittedAt: submitted.toISOString(),
      answers: Array.from({ length: 10 }, (_, answerIndex) => ({
        questionId: `q-${String(answerIndex + 1).padStart(4, "0")}`,
        questionText: `Sample Question ${answerIndex + 1}`,
        selectedAnswer: "Option B",
        correctAnswer: "Option A",
        isCorrect: Math.random() > 0.4,
        marks: Math.floor(Math.random() * 5) + 1,
        maxMarks: 5,
      })),
      feedback: score >= 60
        ? "Good performance! Keep up the great work."
        : "Needs improvement. Please review the topics and try again.",
    };
  });
};

// Retained legacy attempt examples; attempt history now loads from PostgreSQL.
// eslint-disable-next-line no-unused-vars
const mockAttempts = generateMockAttempts();

export const questionBankService = {
  async getQuestions({
    search = "",
    type = "",
    difficulty = "",
    tags = [],
    sort = "newest",
    page = 1,
    pageSize = 10,
  } = {}) {
    const response = await api.get("/v1/mentor/question-bank", {
      params: {
        search,
        type: API_QUESTION_TYPES[type] || type,
        difficulty: difficulty.toLowerCase(),
        tags,
        sort,
        page,
        pageSize,
      },
    });
    const result = response.data;
    if (!Array.isArray(result?.data)) {
      throw new Error("Invalid question bank response");
    }
    return {
      ...result,
      data: result.data.map(fromApiQuestion),
      totalPages: result.totalPages || Math.ceil(result.total / pageSize),
    };
  },

  async getQuizQuestions() {
    const firstPage = await this.getQuestions({ page: 1, pageSize: 1000 });
    const questions = [...firstPage.data];
    for (let page = 2; page <= firstPage.totalPages; page += 1) {
      const result = await this.getQuestions({ page, pageSize: 1000 });
      questions.push(...result.data);
    }
    return questions;
  },

  async getQuestionById(id) {
    const response = await api.get(`/v1/mentor/question-bank/${encodeURIComponent(id)}`);
    if (!response.data?.data) return null;
    return fromApiQuestion(response.data.data);
  },

  async createQuestion(questionData) {
    const response = await api.post("/v1/mentor/question-bank", toApiQuestion(questionData));
    return this.getQuestionById(response.data.questionId);
  },

  async updateQuestion(id, questionData) {
    await api.put(`/v1/mentor/question-bank/${encodeURIComponent(id)}`, toApiQuestion(questionData));
    return this.getQuestionById(id);
  },

  async deleteQuestion(id) {
    await api.delete(`/v1/mentor/question-bank/${encodeURIComponent(id)}`);
    return { success: true };
  },

  async deleteQuestions(ids) {
    await Promise.all(ids.map((id) => this.deleteQuestion(id)));
    return { success: true, deletedCount: ids.length };
  },

  async getStats() {
    const response = await api.get("/v1/mentor/question-bank/stats");
    return response.data;
  },

  async getTags() {
    const response = await api.get("/v1/mentor/question-bank/tags");
    if (!Array.isArray(response.data?.tags)) {
      throw new Error("Invalid question tags response");
    }
    return response.data.tags;
  },

  async createQuiz(quizData) {
    const response = await api.post("/v1/mentor/question-bank/quizzes", quizData);
    if (!response.data?.quiz?.id) {
      throw new Error("Invalid quiz creation response");
    }
    return response.data.quiz;
  },

  async updateQuiz(id, quizData) {
    try {
      const response = await api.put(
        `/v1/mentor/question-bank/quizzes/${encodeURIComponent(id)}`,
        quizData,
      );
      if (!response.data?.quiz?.id) {
        throw new Error("Invalid quiz update response");
      }
      return response.data.quiz;
    } catch (error) {
      throw new Error(
        error.response?.data?.message || error.message || "Failed to update quiz",
        { cause: error },
      );
    }
  },

  async getQuizzes() {
    const response = await api.get("/v1/mentor/question-bank/quizzes");
    if (!Array.isArray(response.data?.quizzes)) {
      throw new Error("Invalid quiz list response");
    }
    return response.data.quizzes;
  },

  async getRandomQuestions({
    totalCount = 10,
    categoryDistribution = {},
    difficultyDistribution = {},
  } = {}) {
    let candidates = await this.getQuizQuestions();
    const wantedTags = Object.entries(categoryDistribution)
      .filter(([, value]) => Number(value) > 0)
      .map(([tag]) => tag);
    if (wantedTags.length > 0) {
      const tagged = candidates.filter((question) =>
        (question.tags || []).some((tag) => wantedTags.includes(tag)),
      );
      if (tagged.length > 0) candidates = tagged;
    }

    const total = Math.max(1, Number(totalCount) || 10);
    const weights = Object.entries(difficultyDistribution)
      .filter(([, value]) => Number(value) > 0);
    const weightSum = weights.reduce((sum, [, value]) => sum + Number(value), 0);
    const selected = [];
    const selectedIds = new Set();

    if (weightSum > 0) {
      for (const [difficulty, weight] of weights) {
        const desiredCount = Math.round((Number(weight) / weightSum) * total);
        const targetCount = Math.min(selected.length + desiredCount, total);
        const matching = candidates.filter(
          (question) => question.difficulty.toLowerCase() === difficulty.toLowerCase(),
        );
        for (const question of shuffle(matching)) {
          if (selected.length >= targetCount) break;
          if (selectedIds.has(question.id)) continue;
          selectedIds.add(question.id);
          selected.push(question);
        }
      }
    }
    for (const question of shuffle(candidates)) {
      if (selected.length >= total) break;
      if (!selectedIds.has(question.id)) {
        selectedIds.add(question.id);
        selected.push(question);
      }
    }
    return shuffle(selected);
  },

  async getAttempts({ page = 1, pageSize = 10, search = "", status = "" } = {}) {
    const response = await api.get("/v1/mentor/question-bank/attempts", {
      params: { page, pageSize, search, status },
    });
    if (!Array.isArray(response.data?.attempts)) {
      throw new Error("Invalid quiz attempts response");
    }
    return { ...response.data, data: response.data.attempts };
  },

  async getAttemptById(id) {
    const response = await api.get(`/v1/mentor/question-bank/attempts/${encodeURIComponent(id)}`);
    if (!response.data?.attempt || typeof response.data.attempt !== "object") {
      throw new Error("Invalid quiz attempt response");
    }
    return response.data.attempt;
  },
};

export default questionBankService;
