import QuestionOptions from "./QuestionOptions";
import AnswerIndicator from "./AnswerIndicator";

export default function QuestionCard({
  question,
  index,
  total,
  selectedAnswer,
  onSelect,
  disabled,
}) {
  return (
    <div className="border border-gray-200 rounded-2xl p-5 bg-white shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 text-white">
          Question {index + 1} of {total}
        </span>
        <AnswerIndicator isAnswered={selectedAnswer !== undefined} />
      </div>
      <h3 className="text-base font-semibold text-gray-900">{question.question}</h3>
      <QuestionOptions
        options={question.options}
        selectedAnswer={selectedAnswer}
        onSelect={(option) => onSelect(question.id, option)}
        disabled={disabled}
      />
    </div>
  );
}
