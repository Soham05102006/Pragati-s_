import ResultStatusBadge from "./ResultStatusBadge";

export default function ScoreCard({ score, totalQuestions, percentage, status }) {
  const isPass = status === "Pass";
  const gradient = isPass
    ? "from-emerald-500 via-teal-500 to-cyan-500"
    : "from-rose-500 via-red-500 to-orange-500";

  return (
    <div className={`rounded-2xl p-6 text-center bg-gradient-to-br ${gradient} text-white shadow-lg`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-white/80">Your Score</p>
      <p className="text-5xl font-extrabold mt-2">
        {score}
        <span className="text-lg text-white/70 font-medium">/{totalQuestions}</span>
      </p>
      <p className="text-sm text-white/90 mt-1">{percentage}% overall</p>
      <div className="mt-4 flex justify-center">
        <ResultStatusBadge status={status} />
      </div>
    </div>
  );
}
