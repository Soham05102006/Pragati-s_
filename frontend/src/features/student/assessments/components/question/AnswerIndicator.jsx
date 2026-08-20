export default function AnswerIndicator({ isAnswered }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ring-1 ${
        isAnswered
          ? "bg-emerald-100 text-emerald-700 ring-emerald-200"
          : "bg-orange-50 text-orange-600 ring-orange-200"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isAnswered ? "bg-emerald-500" : "bg-orange-400"}`} />
      {isAnswered ? "Answered" : "Unanswered"}
    </span>
  );
}
