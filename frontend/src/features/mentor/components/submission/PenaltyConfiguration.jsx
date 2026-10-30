import { Settings2 } from "lucide-react";

export default function PenaltyConfiguration() {
  return <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"><div className="mb-3 flex items-center gap-2"><Settings2 className="h-5 w-5 text-gray-500" /><h3 className="text-sm font-semibold text-gray-800">Late Submission Policy</h3></div><p className="text-sm text-gray-600">Late penalties are calculated from each assignment's saved due date, grace period, and penalty-per-day settings. Edit those values in the assignment settings to change the policy.</p></div>;
}
