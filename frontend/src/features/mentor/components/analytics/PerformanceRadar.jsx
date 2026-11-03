import { useMemo } from "react";

export default function PerformanceRadar({ data }) {
  const scores = useMemo(() => {
    return {
      architecture: data?.architecture,
      codeQuality: data?.codeQuality,
      documentation: data?.documentation,
      testing: data?.testing,
      problemSolving: data?.problemSolving,
    };
  }, [data]);

  // Map 5 points radially from center (110, 110) with radius 80
  // angles in radians for 5 vertices: -90deg, -18deg, 54deg, 126deg, 198deg
  const polygonPoints = useMemo(() => {
    const cx = 110;
    const cy = 110;
    const maxR = 75;

    const angles = [-Math.PI / 2, -Math.PI / 10, (3 * Math.PI) / 10, (7 * Math.PI) / 10, (11 * Math.PI) / 10];
    const metricValues = [
      scores.architecture,
      scores.codeQuality,
      scores.documentation,
      scores.testing,
      scores.problemSolving,
    ];

    const points = angles.map((angle, i) => {
      const val = Math.max(15, Math.min(100, metricValues[i])) / 100;
      const r = maxR * val;
      const x = Math.round(cx + r * Math.cos(angle));
      const y = Math.round(cy + r * Math.sin(angle));
      return `${x},${y}`;
    });

    return points.join(" ");
  }, [scores]);

  if (!data) {
    return (
      <div className="bg-white border rounded-xl p-6 h-full flex flex-col">
        <h2 className="text-xl font-semibold mb-1 text-slate-800">Performance Radar</h2>
        <p className="text-xs text-slate-400 mb-4">Competency breakdown & skill balance</p>
        <div className="flex flex-1 items-center justify-center text-center text-sm text-slate-400">
          No rubric competency scores are recorded for this scope.
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border rounded-xl p-6 h-full flex flex-col justify-between">
      <div>
        <h2 className="text-xl font-semibold mb-1 text-slate-800">
          Performance Radar
        </h2>
        <p className="text-xs text-slate-400 mb-4">Competency breakdown & skill balance</p>
      </div>

      <div className="flex justify-center my-auto">
        <svg width="230" height="230" viewBox="0 0 220 220" className="overflow-visible">
          {/* Outer Circles / Web */}
          <circle cx="110" cy="110" r="75" fill="none" stroke="#E2E8F0" strokeWidth="1" />
          <circle cx="110" cy="110" r="55" fill="none" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="110" cy="110" r="35" fill="none" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />

          {/* Radial Axis Lines */}
          <line x1="110" y1="35" x2="110" y2="185" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="38" y1="87" x2="182" y2="133" stroke="#E2E8F0" strokeWidth="1" />
          <line x1="66" y1="171" x2="154" y2="49" stroke="#E2E8F0" strokeWidth="1" />

          {/* Dynamic Polygon */}
          <polygon
            points={polygonPoints}
            fill="#2563EB2A"
            stroke="#2563EB"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {/* Metric Labels with Dynamic Values */}
      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mt-4 border-t pt-3">
        <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg">
          <span className="font-medium text-slate-500">Architecture</span>
          <span className="font-bold text-blue-600">{scores.architecture}%</span>
        </div>

        <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg">
          <span className="font-medium text-slate-500">Code Quality</span>
          <span className="font-bold text-blue-600">{scores.codeQuality}%</span>
        </div>

        <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg">
          <span className="font-medium text-slate-500">Docs & Specs</span>
          <span className="font-bold text-blue-600">{scores.documentation}%</span>
        </div>

        <div className="flex justify-between items-center bg-slate-50 px-2.5 py-1.5 rounded-lg">
          <span className="font-medium text-slate-500">Testing</span>
          <span className="font-bold text-blue-600">{scores.testing}%</span>
        </div>
      </div>
    </div>
  );
}