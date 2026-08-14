export default function TimeProgressBar({ progressPercentage, isWarning }) {
  const barColor = isWarning
    ? "bg-gradient-to-r from-red-500 to-rose-500"
    : "bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500";

  return (
    <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full ${barColor} transition-all duration-1000 ease-linear rounded-full`}
        style={{ width: `${progressPercentage}%` }}
      />
    </div>
  );
}
