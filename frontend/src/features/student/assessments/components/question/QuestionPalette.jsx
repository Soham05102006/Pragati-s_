export default function QuestionPalette({ questions, answers, currentIndex, onJump, disabled }) {
  return (
    <div className="border border-gray-200 rounded-2xl p-4 bg-white shadow-sm">
      <h4 className="text-sm font-semibold text-gray-700 mb-3">Questions</h4>
      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const isAnswered = answers[q.id] !== undefined;
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={q.id}
              disabled={disabled}
              onClick={() => onJump(idx)}
              className={`w-9 h-9 rounded-lg text-sm font-semibold flex items-center justify-center transition-all
                ${isCurrent ? "ring-2 ring-indigo-500 ring-offset-1 scale-105" : ""}
                ${isAnswered
                  ? "bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-sm"
                  : "bg-gray-100 text-gray-500"}
                ${disabled ? "opacity-50 cursor-not-allowed" : "hover:opacity-85"}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-4 mt-4 text-xs text-gray-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500" /> Answered
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-gray-300" /> Unanswered
        </span>
      </div>
    </div>
  );
}
