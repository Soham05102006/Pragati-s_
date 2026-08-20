export default function ResultStatusBadge({ status }) {
  const isPass = status === "Pass";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-sm font-bold px-3.5 py-1.5 rounded-full shadow-sm
        ${isPass
          ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white"
          : "bg-gradient-to-r from-red-500 to-rose-500 text-white"}`}
    >
      <span className="w-2 h-2 rounded-full bg-white/80" />
      {status}
    </span>
  );
}
