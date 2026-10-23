export default function TeamComparisonTable({ data = [], title = "Performance Breakdown" }) {
  const teams = Array.isArray(data) ? data : [];

  const badgeClasses = {
    Passed: "bg-green-100 text-green-700",
    Reviewed: "bg-blue-100 text-blue-700",
    Failed: "bg-red-100 text-red-700",
    "In Progress": "bg-amber-100 text-amber-700",
    Submitted: "bg-sky-100 text-sky-700",
  };

  const handleExportCSV = () => {
    if (teams.length === 0) return;

    const headers = [
      "Entity / Module",
      "Overall",
      "Architecture",
      "Code Quality",
      "Status",
    ];

    const rows = teams.map((team) => [
      `"${team.team || ""}"`,
      team.overall ?? "",
      team.architecture ?? "",
      team.codeQuality ?? "",
      team.status ?? "",
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "analytics-breakdown.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border rounded-xl p-6 h-full flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-center mb-5">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">{title}</h2>
            <p className="text-xs text-slate-400 mt-0.5">Detailed evaluation by entity or component</p>
          </div>

          {teams.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="text-blue-600 text-xs font-semibold hover:underline bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100 transition cursor-pointer"
            >
              Export CSV
            </button>
          )}
        </div>

        {teams.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-sm">
            No itemized breakdown available for this entity.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-indigo-50 text-gray-600 rounded-lg">
                <tr>
                  <th className="text-left p-3 font-semibold">Entity / Module</th>
                  <th className="text-center font-semibold">Overall</th>
                  <th className="text-center font-semibold">Arch.</th>
                  <th className="text-center font-semibold">Code Q.</th>
                  <th className="text-center font-semibold">Status</th>
                </tr>
              </thead>

              <tbody>
                {teams.map((team, idx) => (
                  <tr
                    key={team.team || idx}
                    className="border-b border-slate-100 hover:bg-slate-50 transition"
                  >
                    <td className="p-3 font-medium text-slate-800">
                      {team.team}
                    </td>

                    <td className="text-center font-bold text-slate-700">
                      {team.overall}
                    </td>

                    <td className="text-center text-slate-600">
                      {team.architecture}
                    </td>

                    <td className="text-center text-slate-600">
                      {team.codeQuality}
                    </td>

                    <td className="text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                          badgeClasses[team.status] || "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {team.status || "Completed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}