import { RotateCcw } from "lucide-react";

export default function AnalyticsFilters({
  filters = {},
  onFilterChange,
  entities = { projects: [], mentees: [], assessments: [], batches: [] },
  onResetGlobal,
}) {
  const currentScope = filters.contextType || "global";

  const handleScopeChange = (scope) => {
    if (scope === "global") {
      if (onResetGlobal) onResetGlobal();
    } else if (scope === "project") {
      const firstProject = entities.projects?.[0];
      if (!firstProject) return;
      onFilterChange("contextType", "project", {
        projectId: firstProject.id,
        projectTitle: firstProject.title,
        menteeId: null,
        menteeName: null,
        assessmentId: null,
        assessmentTitle: null,
      });
    } else if (scope === "mentee") {
      const firstMentee = entities.mentees?.[0];
      if (!firstMentee) return;
      onFilterChange("contextType", "mentee", {
        menteeId: firstMentee.id,
        menteeName: firstMentee.name,
        projectId: null,
        projectTitle: null,
        assessmentId: null,
        assessmentTitle: null,
      });
    } else if (scope === "assessment") {
      const firstAssessment = entities.assessments?.[0];
      if (!firstAssessment) return;
      onFilterChange("contextType", "assessment", {
        assessmentId: firstAssessment.id,
        assessmentTitle: firstAssessment.title,
        projectId: null,
        projectTitle: null,
        menteeId: null,
        menteeName: null,
      });
    }
  };

  const handleEntitySelect = (e) => {
    const val = e.target.value;
    if (currentScope === "project") {
      const match = entities.projects?.find((p) => String(p.id) === String(val));
      onFilterChange("projectId", val, { projectTitle: match?.title });
    } else if (currentScope === "mentee") {
      const match = entities.mentees?.find((m) => String(m.id) === String(val));
      onFilterChange("menteeId", val, { menteeName: match?.name });
    } else if (currentScope === "assessment") {
      const match = entities.assessments?.find((a) => String(a.id) === String(val));
      onFilterChange("assessmentId", val, { assessmentTitle: match?.title });
    }
  };

  return (
    <div className="mt-6 mb-6 bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
      <div className="flex flex-wrap items-center gap-3">
        {/* Scope Selector */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Analytics Scope
          </label>
          <select
            value={currentScope}
            onChange={(e) => handleScopeChange(e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold bg-slate-50 text-slate-700 outline-none focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6]"
          >
            <option value="global">Global (All Entities)</option>
            <option value="project" disabled={!entities.projects?.length}>Project Analytics</option>
            <option value="mentee" disabled={!entities.mentees?.length}>Mentee Analytics</option>
            <option value="assessment" disabled={!entities.assessments?.length}>Assessment Analytics</option>
          </select>
        </div>

        {/* Entity Selector (Contextual) */}
        {currentScope !== "global" && (
          <div className="flex flex-col gap-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {currentScope === "project"
                ? "Select Project"
                : currentScope === "mentee"
                ? "Select Mentee"
                : "Select Assessment"}
            </label>

            <select
              value={
                currentScope === "project"
                  ? filters.projectId || ""
                  : currentScope === "mentee"
                  ? filters.menteeId || ""
                  : filters.assessmentId || ""
              }
              onChange={handleEntitySelect}
              className="border border-blue-200 rounded-xl px-3.5 py-2 text-xs font-bold bg-blue-50/50 text-[#004ac6] outline-none focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6]"
            >
              {currentScope === "project" && !entities.projects?.length && (
                <option value="">No projects available</option>
              )}
              {currentScope === "mentee" && !entities.mentees?.length && (
                <option value="">No mentees available</option>
              )}
              {currentScope === "assessment" && !entities.assessments?.length && (
                <option value="">No assessments available</option>
              )}
              {currentScope === "project" &&
                (entities.projects || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}

              {currentScope === "mentee" &&
                (entities.mentees || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} {m.batch ? `(${m.batch})` : ""}
                  </option>
                ))}

              {currentScope === "assessment" &&
                (entities.assessments || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} {a.type ? `(${a.type})` : ""}
                  </option>
                ))}
            </select>
          </div>
        )}

        {/* Batch Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Cohort / Batch
          </label>
          <select
            value={filters.batch || "All Batches"}
            onChange={(e) => onFilterChange("batch", e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold bg-slate-50 text-slate-700 outline-none focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6]"
          >
            {(entities.batches || ["All Batches"]).map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        {/* Period Filter */}
        <div className="flex flex-col gap-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Timeframe
          </label>
          <select
            value={filters.period || "All Time"}
            onChange={(e) => onFilterChange("period", e.target.value)}
            className="border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold bg-slate-50 text-slate-700 outline-none focus:border-[#004ac6] focus:ring-1 focus:ring-[#004ac6]"
          >
            <option value="All Time">All Time</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
          </select>
        </div>

        {/* Reset to Global Analytics button if scoped */}
        {currentScope !== "global" && (
          <div className="flex flex-col gap-1 self-end">
            <button
              type="button"
              onClick={onResetGlobal}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer"
              title="Reset all filters back to global overview"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to Global
            </button>
          </div>
        )}
      </div>
    </div>
  );
}