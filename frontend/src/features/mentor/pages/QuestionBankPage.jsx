import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, SlidersHorizontal } from 'lucide-react';
import useQuestionBank from '../hooks/useQuestionBank';
import { questionBankService } from '../services/questionBankService';
import QuestionStatsCards from '../components/questionBank/QuestionStatsCards';
import QuestionTable from '../components/questionBank/QuestionTable';
import QuestionSearch from '../components/questionBank/QuestionSearch';
import QuestionFilters from '../components/questionBank/QuestionFilters';
import QuestionBulkActions from '../components/questionBank/QuestionBulkActions';
import QuestionPagination from '../components/questionBank/QuestionPagination';
import QuestionEmptyState from '../components/questionBank/QuestionEmptyState';

export default function QuestionBankPage() {
  const navigate = useNavigate();
  const [currentTime, setCurrentTime] = useState(null);
  const [quizzes, setQuizzes] = useState([]);
  const [quizzesLoading, setQuizzesLoading] = useState(true);
  const [quizzesError, setQuizzesError] = useState('');
  const {
    questions, stats, loading, error, tags,
    filters, pagination, selectedIds,
    handleSearch, updateFilter, resetFilters, goToPage,
    toggleSelect, toggleSelectAll, clearSelection,
    deleteQuestion, deleteSelected
  } = useQuestionBank();

  const loadQuizzes = async () => {
    setQuizzesLoading(true);
    setQuizzesError('');
    try {
      setQuizzes(await questionBankService.getQuizzes());
    } catch (error) {
      setQuizzesError(error.message || 'Failed to load saved quizzes.');
    } finally {
      setQuizzesLoading(false);
    }
  };

  useEffect(() => {
    const refreshCurrentTime = () => setCurrentTime(Date.now());
    refreshCurrentTime();
    const interval = window.setInterval(refreshCurrentTime, 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    questionBankService.getQuizzes()
      .then((records) => {
        if (active) setQuizzes(records);
      })
      .catch((error) => {
        if (active) setQuizzesError(error.message || 'Failed to load saved quizzes.');
      })
      .finally(() => {
        if (active) setQuizzesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddQuestion = () => {
    navigate('/mentor/question-bank/create');
  };

  const handleGenerateQuiz = () => {
    navigate('/mentor/question-bank/quiz-builder');
  };

  const handleView = (q) => {
    navigate(`/mentor/question-bank/preview/${q.id}`);
  };

  const handleEdit = (q) => {
    navigate(`/mentor/question-bank/edit/${q.id}`);
  };

  const hasActiveFilters = !!(filters.search || filters.type || filters.difficulty || filters.tags.length > 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        flexWrap: 'wrap', gap: '16px',
      }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#111827', margin: 0 }}>
            Question Bank
          </h1>
          <p style={{ fontSize: '14px', color: '#6B7280', margin: '4px 0 0 0' }}>
            Create, organize and reuse questions across assessments.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <button
            onClick={handleGenerateQuiz}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 18px', borderRadius: '8px',
              border: '1px solid #E5E7EB', backgroundColor: '#FFFFFF',
              color: '#6B7280', fontSize: '14px', fontWeight: 600,
              cursor: 'pointer', transition: 'all 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#FFFFFF'}
          >
            <SlidersHorizontal size={15} /> Generate Quiz
          </button>
          <button
            onClick={handleAddQuestion}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '10px 18px', borderRadius: '8px',
              border: 'none', backgroundColor: '#2563EB',
              color: '#FFFFFF', fontSize: '14px', fontWeight: 600,
              cursor: 'pointer', transition: 'background-color 0.15s',
            }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#1D4ED8'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#2563EB'}
          >
            <Plus size={16} /> Add Question
          </button>
        </div>
      </div>

      <QuestionStatsCards stats={stats} />

      <section style={{
        display: 'flex', flexDirection: 'column', gap: '14px',
        padding: '18px 20px', borderRadius: '12px', border: '1px solid #E5E7EB',
        backgroundColor: '#FFFFFF',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <div>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: '#111827', margin: 0 }}>
              Created Quizzes
            </h2>
            <p style={{ fontSize: '13px', color: '#6B7280', margin: '4px 0 0' }}>
              Saved assessments created from your question bank.
            </p>
          </div>
          <button type="button" onClick={loadQuizzes} disabled={quizzesLoading} style={{
            padding: '8px 14px', borderRadius: '8px', border: '1px solid #E5E7EB',
            background: '#FFFFFF', color: '#374151', cursor: quizzesLoading ? 'wait' : 'pointer',
          }}>
            {quizzesLoading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
        {quizzesError ? (
          <div role="alert" style={{ color: '#B91C1C' }}>
            <p>{quizzesError}</p>
            <button type="button" onClick={loadQuizzes}>Try again</button>
          </div>
        ) : quizzesLoading ? (
          <p style={{ color: '#6B7280', margin: 0 }}>Loading saved quizzes...</p>
        ) : quizzes.length === 0 ? (
          <p style={{ color: '#6B7280', margin: 0 }}>No quizzes created yet.</p>
        ) : (
          <div style={{ display: 'grid', gap: '10px' }}>
            {quizzes.map((quiz) => {
              const canEdit = !quiz.scheduledAt
                || (currentTime !== null && new Date(quiz.scheduledAt).getTime() > currentTime);
              return (
              <article key={quiz.id} style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                gap: '16px', padding: '14px 16px', border: '1px solid #E5E7EB',
                borderRadius: '10px',
              }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', color: '#111827' }}>{quiz.name}</h3>
                  {quiz.description && (
                    <p style={{ margin: '5px 0 0', color: '#6B7280', fontSize: '13px' }}>
                      {quiz.description}
                    </p>
                  )}
                  <div style={{ marginTop: '7px', color: '#6B7280', fontSize: '12px' }}>
                    {quiz.questionCount} questions · {quiz.quizDuration} minutes · {new Date(quiz.createdAt).toLocaleDateString()}
                  </div>
                  <div style={{ marginTop: '4px', color: '#6B7280', fontSize: '12px' }}>
                    Scheduled: {quiz.scheduledAt ? new Date(quiz.scheduledAt).toLocaleString() : 'Not scheduled'}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => navigate(`/mentor/question-bank/quiz-builder?quizId=${encodeURIComponent(quiz.id)}`)}
                    style={{
                      padding: '7px 11px', borderRadius: '8px', border: '1px solid #D1D5DB',
                      background: '#FFFFFF', color: '#374151', fontSize: '12px',
                      cursor: canEdit ? 'pointer' : 'not-allowed',
                      opacity: canEdit ? 1 : 0.55,
                    }}
                  >
                    {canEdit ? 'Edit quiz' : 'Editing closed'}
                  </button>
                  <span style={{
                    padding: '4px 9px', borderRadius: '999px', background: '#D1FAE5',
                    color: '#047857', fontSize: '12px', fontWeight: 600,
                  }}>
                    {quiz.status === 'active' ? 'Published' : quiz.status}
                  </span>
                </div>
              </article>
              );
            })}
          </div>
        )}
      </section>

      <div style={{
        display: 'flex', flexDirection: 'column', gap: '16px',
        padding: '18px 20px', borderRadius: '12px', border: '1px solid #E5E7EB',
        backgroundColor: '#FFFFFF',
      }}>
        <div style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          flexWrap: 'wrap', gap: '16px',
        }}>
          <QuestionSearch value={filters.search} onChange={handleSearch} />
          <QuestionFilters
            filters={filters}
            onUpdateFilter={updateFilter}
            onReset={resetFilters}
            tags={tags}
          />
        </div>
      </div>

      <QuestionBulkActions
        selectedCount={selectedIds.length}
        onDelete={deleteSelected}
        onClearSelection={clearSelection}
      />

      {error ? (
        <div role="alert" style={{
          background: '#FEF2F2', color: '#B91C1C', borderRadius: '12px',
          border: '1px solid #FECACA', padding: '20px',
        }}>
          {error}
        </div>
      ) : !loading && questions.length === 0 ? (
        <div style={{
          background: '#FFFFFF', borderRadius: '12px', border: '1px solid #E5E7EB',
          padding: '40px',
        }}>
          <QuestionEmptyState onAddQuestion={handleAddQuestion} hasFilters={hasActiveFilters} />
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <QuestionTable
            questions={questions}
            loading={loading}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onView={handleView}
            onEdit={handleEdit}
            onDelete={deleteQuestion}
          />
          <QuestionPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            pageSize={filters.pageSize}
            onPageChange={goToPage}
          />
        </div>
      )}
    </div>
  );
}
