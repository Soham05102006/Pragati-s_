export default function QuestionNavigator({
  currentIndex,
  total,
  onPrevious,
  onNext,
  disabled,
}) {
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === total - 1;

  return (
    <div className="flex items-center justify-between mt-5">
      <button
        onClick={onPrevious}
        disabled={isFirst || disabled}
        className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition disabled:opacity-40 disabled:cursor-not-allowed"
      >
        ← Previous
      </button>
      <button
        onClick={onNext}
        disabled={isLast || disabled}
        className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-indigo-500 to-violet-500 rounded-xl hover:from-indigo-600 hover:to-violet-600 transition disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
      >
        Next →
      </button>
    </div>
  );
}
