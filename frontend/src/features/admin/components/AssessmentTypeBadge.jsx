const AssessmentTypeBadge = ({ type }) => {
  const isCoding = type?.toUpperCase() === "CODING";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
        isCoding
          ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
          : "bg-orange-500/10 text-orange-400 border-orange-500/20"
      }`}
    >
      {type}
    </span>
  );
};

export default AssessmentTypeBadge;
