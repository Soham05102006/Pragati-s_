/**
 * useQuizBuilder Hook
 * Manages quiz configuration state: general info, question selection, timer, passing rules, answer reveal.
 */
import { useState, useCallback, useMemo } from 'react';
import { questionBankService } from '../services/questionBankService';

const defaultConfig = {
  name: '',
  description: '',
  scheduledAt: '',
  selectionMode: 'manual', // 'manual' | 'random'
  selectedQuestionIds: [],
  selectedQuestionMarks: {},
  // Random config
  totalQuestions: 10,
  categoryDistribution: {},
  difficultyDistribution: { Easy: 30, Medium: 50, Hard: 20 },
  randomSeed: '',
  // Timer
  quizDuration: 60,
  perQuestionTimer: 0,
  // Passing rules
  passingPercentage: 60,
  negativeMarking: false,
  negativeMarkValue: 0.25,
  shuffleQuestions: true,
  shuffleOptions: true,
  // Answer reveal
  answerReveal: 'after_submission', // 'immediately' | 'after_submission' | 'never'
};

export function useQuizBuilder() {
  const [config, setConfig] = useState({ ...defaultConfig });
  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const updateConfig = useCallback((key, value) => {
    setConfig(prev => ({ ...prev, [key]: value }));
  }, []);

  const updateMultiple = useCallback((updates) => {
    setConfig(prev => ({ ...prev, ...updates }));
  }, []);

  const resetConfig = useCallback(() => {
    setConfig({ ...defaultConfig });
    setGeneratedQuestions([]);
  }, []);

  const generateRandomQuestions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const questions = await questionBankService.getRandomQuestions({
        totalCount: config.totalQuestions,
        categoryDistribution: config.categoryDistribution,
        difficultyDistribution: config.difficultyDistribution,
      });
      setGeneratedQuestions(questions);
      return questions;
    } catch (err) {
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, [config.totalQuestions, config.categoryDistribution, config.difficultyDistribution]);

  const saveQuiz = useCallback(async (questions) => {
    try {
      setLoading(true);
      setError(null);
      const { quizId, ...quizData } = config;
      const payload = {
        ...quizData,
        scheduledAt: new Date(config.scheduledAt).toISOString(),
        questions,
      };
      return quizId
        ? await questionBankService.updateQuiz(quizId, payload)
        : await questionBankService.createQuiz(payload);
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [config]);

  const summary = useMemo(() => {
    const questionCount = config.selectionMode === 'random' && !config.quizId
      ? generatedQuestions.length || config.totalQuestions
      : config.selectedQuestionIds.length;

    const selectedQuestions = config.selectionMode === 'random' && !config.quizId
      ? generatedQuestions
      : config.selectedQuestionIds;
    const totalMarks = selectedQuestions.reduce((sum, question) => {
      const marks = typeof question === 'object'
        ? Number(question.marks) || 1
        : Number(config.selectedQuestionMarks?.[question]) || 1;
      return sum + marks;
    }, 0);

    return {
      name: config.name || 'Untitled Quiz',
      questionCount,
      duration: config.quizDuration,
      passingPercentage: config.passingPercentage,
      negativeMarking: config.negativeMarking,
      shuffleQuestions: config.shuffleQuestions,
      shuffleOptions: config.shuffleOptions,
      answerReveal: config.answerReveal,
      totalMarks,
      estimatedTime: `${config.quizDuration} mins`,
    };
  }, [config, generatedQuestions]);

  return {
    config, generatedQuestions, loading, error, summary,
    updateConfig, updateMultiple, resetConfig,
    generateRandomQuestions, saveQuiz,
  };
}

export default useQuizBuilder;
