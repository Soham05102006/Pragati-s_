const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F"];

export default function QuestionOptions({ options, selectedAnswer, onSelect, disabled }) {
  return (
    <div className="space-y-3 mt-4">
      {options.map((option, idx) => {
        const isSelected = selectedAnswer === option;
        return (
          <button
            key={idx}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(option)}
            className={`w-full text-left flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all
              ${isSelected
                ? "border-indigo-500 bg-gradient-to-r from-indigo-50 to-violet-50 shadow-sm"
                : "border-gray-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/40"}
              ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
          >
            <span
              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold transition
                ${isSelected
                  ? "bg-gradient-to-br from-indigo-500 to-violet-500 text-white"
                  : "bg-gray-100 text-gray-500"}`}
            >
              {OPTION_LETTERS[idx] || idx + 1}
            </span>
            <span className={`text-sm ${isSelected ? "text-indigo-900 font-medium" : "text-gray-800"}`}>
              {option}
            </span>
          </button>
        );
      })}
    </div>
  );
}
