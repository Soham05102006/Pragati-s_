import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { ArrowLeft, BookOpen, Shuffle } from 'lucide-react';
import useQuizBuilder from '../hooks/useQuizBuilder';
import { questionBankService } from '../services/questionBankService';
import QuizConfigurationCard from '../components/quizBuilder/QuizConfigurationCard';
import RandomQuestionSelector from '../components/quizBuilder/RandomQuestionSelector';
import CategoryDistribution from '../components/quizBuilder/CategoryDistribution';
import TimerConfiguration from '../components/quizBuilder/TimerConfiguration';
import PassingCriteria from '../components/quizBuilder/PassingCriteria';
import AnswerRevealSettings from '../components/quizBuilder/AnswerRevealSettings';
import QuizSummaryCard from '../components/quizBuilder/QuizSummaryCard';

export default function QuizBuilderPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const quizId = searchParams.get('quizId');
  const {
    config, generatedQuestions, loading, summary,
    updateConfig, updateMultiple, resetConfig,
    generateRandomQuestions, saveQuiz
  } = useQuizBuilder();

  const [questionsList, setQuestionsList] = useState([]);
  const [saving, setSaving] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [pageError, setPageError] = useState('');
  const [editLocked, setEditLocked] = useState(false);
  const [editingDeadline, setEditingDeadline] = useState(null);
  const [questionOverrides, setQuestionOverrides] = useState({});

  useEffect(() => {
    let active = true;
    const toLocalDateTime = (value) => {
      if (!value) return '';
      const date = new Date(value);
      return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
    };

    async function loadBuilder() {
      setInitialLoading(true);
      setPageError('');
      setEditLocked(false);
      setEditingDeadline(null);
      setQuestionOverrides({});
      if (!quizId) resetConfig();
      try {
        const bankQuestions = await questionBankService.getQuizQuestions();
        if (!active) return;
        setQuestionsList(bankQuestions);
        if (quizId) {
          const records = await questionBankService.getQuizzes();
          const quiz = records.find((record) => String(record.id) === String(quizId));
          if (!quiz) throw new Error('Quiz not found or you are not authorized to edit it.');
          const scheduledTime = quiz.scheduledAt ? new Date(quiz.scheduledAt).getTime() : null;
          setEditingDeadline(scheduledTime);
          if (scheduledTime !== null && scheduledTime <= Date.now()) {
            setEditLocked(true);
            return;
          }

          const quizQuestions = (quiz.questions || []).map((question) => ({
            ...question,
            question: question.body,
            options: question.options || [],
            correctAnswer: question.correct,
            marks: Number(question.marks) || 1,
          }));
          const questionMap = new Map(bankQuestions.map((question) => [question.id, question]));
          quizQuestions.forEach((question) => questionMap.set(question.id, question));
          setQuestionsList([...questionMap.values()]);
          const quizSettings = quiz.activityConfiguration?.quiz || {};
          updateMultiple({
            quizId: quiz.id,
            name: quiz.name,
            description: quiz.description || '',
            scheduledAt: toLocalDateTime(quiz.scheduledAt),
            selectionMode: quizSettings.selectionMode === 'random' ? 'random' : 'manual',
            selectedQuestionIds: quizQuestions.map((question) => question.id),
            selectedQuestionMarks: Object.fromEntries(
              quizQuestions.map((question) => [question.id, question.marks]),
            ),
            quizDuration: Number(quiz.quizDuration) || 60,
            totalQuestions: Number(quizSettings.totalQuestions) || quizQuestions.length,
            perQuestionTimer: Number(quizSettings.perQuestionTimer) || 0,
            passingPercentage: Number(quiz.passingPercentage) || 0,
            negativeMarking: Boolean(quizSettings.negativeMarking),
            negativeMarkValue: Number(quizSettings.negativeMarkValue) || 0,
            shuffleQuestions: Boolean(quiz.shuffleQuestions),
            shuffleOptions: Boolean(quiz.shuffleOptions),
            answerReveal: quizSettings.answerReveal || 'after_submission',
            categoryDistribution: quizSettings.categoryDistribution || {},
            difficultyDistribution: quizSettings.difficultyDistribution || {},
            randomSeed: quizSettings.randomSeed || '',
          });
        }
      } catch (err) {
        if (active) {
          setPageError(err.message || 'Failed to load the quiz editor.');
          toast.error(err.message || 'Failed to load the quiz editor.');
        }
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    loadBuilder();
    return () => {
      active = false;
    };
  }, [quizId, resetConfig, updateMultiple]);

  useEffect(() => {
    if (!config.quizId || editingDeadline === null) return undefined;
    let timeout;
    const enforceDeadline = () => {
      const remaining = editingDeadline - Date.now();
      if (remaining <= 0) {
        setEditLocked(true);
        return;
      }
      timeout = window.setTimeout(enforceDeadline, Math.min(remaining, 2147483647));
    };
    enforceDeadline();
    return () => window.clearTimeout(timeout);
  }, [config.quizId, editingDeadline]);

  const handleManualSelectToggle = (id) => {
    const current = config.selectedQuestionIds || [];
    const updated = current.includes(id)
      ? current.filter(x => x !== id)
      : [...current, id];
    updateConfig('selectedQuestionIds', updated);
  };

  const updateQuestionOverride = (id, field, value) => {
    setQuestionOverrides((current) => ({
      ...current,
      [id]: { ...current[id], [field]: value },
    }));
  };

  const buildQuestionSpecs = () => {
    const selectedQuestions = config.selectionMode === 'random' && !config.quizId
      ? generatedQuestions
      : config.selectedQuestionIds.map((id) => questionsList.find((question) => question.id === id))
        .filter(Boolean);

    return selectedQuestions.map((question) => {
      const override = questionOverrides[question.id] || {};
      const marks = Number(override.marks ?? config.selectedQuestionMarks?.[question.id] ?? question.marks) || 1;
      const spec = { id: question.id, marks };
      if (!config.quizId) return spec;

      const originalBody = question.question ?? question.body ?? '';
      if (override.body !== undefined && override.body !== originalBody) spec.body = override.body;
      const originalOptions = JSON.stringify(question.options ?? []);
      if (override.optionsText !== undefined && override.optionsText !== originalOptions) {
        spec.options = JSON.parse(override.optionsText);
      }
      const originalCorrect = JSON.stringify(question.correctAnswer ?? question.correct);
      if (override.correctText !== undefined && override.correctText !== originalCorrect) {
        spec.correct = JSON.parse(override.correctText);
      }
      return spec;
    });
  };

  const handleSave = async () => {
    if (!config.name) {
      toast.error('Please enter a quiz name');
      return;
    }
    if (!config.scheduledAt || Number.isNaN(new Date(config.scheduledAt).getTime())) {
      toast.error('Please select a valid scheduled date and time');
      return;
    }
    if (new Date(config.scheduledAt).getTime() <= Date.now()) {
      toast.error('The scheduled date must be in the future');
      return;
    }
    if (config.selectionMode === 'manual' && config.selectedQuestionIds.length === 0) {
      toast.error('Please select at least one question');
      return;
    }
    if (config.selectionMode === 'random' && !config.quizId && generatedQuestions.length === 0) {
      toast.error('Please generate questions first');
      return;
    }

    setSaving(true);
    try {
      const questions = buildQuestionSpecs();
      await saveQuiz(questions);
      toast.success(config.quizId ? 'Quiz updated successfully!' : 'Quiz created successfully!');
      navigate('/mentor/question-bank');
    } catch (err) {
      toast.error(err.message || 'Failed to save quiz');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateRandom = async () => {
    const q = await generateRandomQuestions();
    if (q.length > 0) {
      toast.success(`Successfully generated ${q.length} questions!`);
    } else {
      toast.error('No questions matched the criteria.');
    }
  };

  const modeBtnStyle = (active) => ({
    flex: 1, padding: '14px', borderRadius: '10px',
    border: active ? '2px solid #2563EB' : '1px solid #E5E7EB',
    backgroundColor: active ? '#EFF6FF' : '#FFFFFF',
    color: active ? '#2563EB' : '#6B7280',
    fontSize: '14px', fontWeight: 600, cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
    transition: 'all 0.15s',
  });

  if (initialLoading) {
    return <p role="status">Loading quiz editor...</p>;
  }

  if (editLocked) {
    return (
      <div role="alert" style={{ padding: '24px', border: '1px solid #FECACA', borderRadius: '12px', color: '#B91C1C' }}>
        <p>This quiz can no longer be edited because its scheduled date has arrived.</p>
        <button type="button" onClick={() => navigate('/mentor/question-bank')}>Back to Question Bank</button>
      </div>
    );
  }

  if (pageError) {
    return (
      <div role="alert" style={{ padding: '24px', border: '1px solid #FECACA', borderRadius: '12px', color: '#B91C1C' }}>
        <p>{pageError}</p>
        <button type="button" onClick={() => navigate('/mentor/question-bank')}>Back to Question Bank</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '28px' }}>
        <button
          onClick={() => navigate('/mentor/question-bank')}
          style={{
            width: '36px', height: '36px', borderRadius: '10px',
            border: '1px solid #E5E7EB', backgroundColor: '#FFFFFF',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', transition: 'all 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = '#FFFFFF'}
        >
          <ArrowLeft size={18} color="#6B7280" />
        </button>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#111827', margin: 0 }}>
            {config.quizId ? 'Edit Quiz' : 'Generate Quiz'}
          </h1>
          <p style={{ fontSize: '14px', color: '#6B7280', margin: '2px 0 0 0' }}>
            {config.quizId
              ? 'Update quiz details and selected questions before the scheduled date.'
              : 'Create a scheduled quiz from your reusable question bank.'}
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.8fr 1.2fr', gap: '24px', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <QuizConfigurationCard config={config} onUpdate={updateConfig} />

          <div style={{
            padding: '24px', borderRadius: '12px', border: '1px solid #E5E7EB',
            backgroundColor: '#FFFFFF',
          }}>
            <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#111827', margin: '0 0 16px 0' }}>
              Question Selection
            </h3>
            {!config.quizId && <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
              <button
                onClick={() => updateConfig('selectionMode', 'manual')}
                style={modeBtnStyle(config.selectionMode === 'manual')}
              >
                <BookOpen size={16} /> Manual Selection
              </button>
              <button
                onClick={() => updateConfig('selectionMode', 'random')}
                style={modeBtnStyle(config.selectionMode === 'random')}
              >
                <Shuffle size={16} /> Random Selection
              </button>
            </div>}

            {config.selectionMode === 'random' && !config.quizId ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <RandomQuestionSelector config={config} onUpdate={updateConfig} />
                <CategoryDistribution
                  distribution={config.difficultyDistribution}
                  onChange={dist => updateConfig('difficultyDistribution', dist)}
                />
                <button
                  onClick={handleGenerateRandom}
                  disabled={loading}
                  style={{
                    padding: '12px', borderRadius: '8px', border: 'none',
                    backgroundColor: '#2563EB', color: '#FFFFFF', fontSize: '14px',
                    fontWeight: 600, cursor: 'pointer', transition: 'background-color 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#1D4ED8'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = '#2563EB'}
                >
                  {loading ? 'Generating...' : '⚡ Generate Quiz Questions'}
                </button>
              </div>
            ) : (
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#111827', marginBottom: '12px' }}>
                  Select Questions from Bank ({config.selectedQuestionIds.length} selected)
                </label>
                <div style={{
                  maxHeight: '400px', overflowY: 'auto', border: '1px solid #E5E7EB',
                  borderRadius: '8px', display: 'flex', flexDirection: 'column',
                }}>
                  {questionsList.map(q => {
                    const isSelected = config.selectedQuestionIds.includes(q.id);
                    return (
                      <div key={q.id}>
                        <div
                          style={{
                            display: 'flex', alignItems: 'center', gap: '12px',
                            padding: '12px 16px', borderBottom: '1px solid #F1F5F9',
                            backgroundColor: isSelected ? '#EFF6FF' : '#FFFFFF',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleManualSelectToggle(q.id)}
                            style={{ accentColor: '#2563EB' }}
                          />
                          <div style={{ flex: 1, fontSize: '13px', color: '#111827', fontWeight: 500 }}>
                            {q.question || q.body}
                          </div>
                          <div style={{ fontSize: '11px', color: '#6B7280', fontWeight: 600 }}>
                            {q.difficulty}
                          </div>
                        </div>
                        {config.quizId && isSelected && (
                          <div style={{ padding: '12px 16px', borderBottom: '1px solid #E5E7EB' }}>
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                            Question text
                          </label>
                          <textarea
                            value={questionOverrides[q.id]?.body ?? q.question ?? q.body ?? ''}
                            onChange={(event) => updateQuestionOverride(q.id, 'body', event.target.value)}
                            rows={2}
                            style={{ width: '100%', boxSizing: 'border-box', marginBottom: '10px' }}
                          />
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                            Options (JSON)
                          </label>
                          <textarea
                            value={questionOverrides[q.id]?.optionsText ?? JSON.stringify(q.options ?? [], null, 2)}
                            onChange={(event) => updateQuestionOverride(q.id, 'optionsText', event.target.value)}
                            rows={4}
                            style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace', marginBottom: '10px' }}
                          />
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                            Correct answer (JSON)
                          </label>
                          <textarea
                            value={questionOverrides[q.id]?.correctText ?? JSON.stringify(q.correctAnswer ?? q.correct, null, 2)}
                            onChange={(event) => updateQuestionOverride(q.id, 'correctText', event.target.value)}
                            rows={2}
                            style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'monospace', marginBottom: '10px' }}
                          />
                          <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                            Marks
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={questionOverrides[q.id]?.marks ?? config.selectedQuestionMarks?.[q.id] ?? q.marks ?? 1}
                            onChange={(event) => updateQuestionOverride(q.id, 'marks', event.target.value)}
                          />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <TimerConfiguration config={config} onUpdate={updateConfig} />

          <PassingCriteria config={config} onUpdate={updateConfig} />

          <AnswerRevealSettings value={config.answerReveal} onChange={v => updateConfig('answerReveal', v)} />
        </div>

        <div>
          <QuizSummaryCard
            summary={summary}
            onSave={handleSave}
            onCancel={() => navigate('/mentor/question-bank')}
            saving={saving}
          />
        </div>
      </div>
    </div>
  );
}
