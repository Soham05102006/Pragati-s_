const ProgressBar = ({
  value = 0,
  showLabel = true,
  size = 'md',
  colorOverride,
  className = '',
}) => {
  const pct = Math.min(100, Math.max(0, Number(value) || 0));
  const color = colorOverride ??
    (pct >= 75 ? 'bg-green-500' : pct >= 40 ? 'bg-yellow-500' : 'bg-red-500');

  const heights = { sm: 'h-1.5', md: 'h-2', lg: 'h-3' };

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="flex justify-end mb-1">
          <span className="text-xs font-medium text-gray-400">{pct}%</span>
        </div>
      )}
      <div className={`w-full ${heights[size] || heights.md} rounded-full bg-gray-800 overflow-hidden`}>
        <div
          className={`${heights[size] || heights.md} rounded-full transition-all duration-700 ease-out ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

export default ProgressBar;