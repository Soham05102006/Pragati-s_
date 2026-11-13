export default function MentorBatchHistory({
  batches,
  darkMode
}) {
  if (!batches || batches.length === 0) {
    return null;
  }

  return (
    <div
      className={`rounded-lg shadow p-6 mt-6 ${
        darkMode
          ? "bg-[#242424] border border-[#383838]"
          : "bg-white"
      }`}
    >

      <h2 className="text-xl font-bold mb-6">
        Batch History
      </h2>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr
              className={`border-b ${
                darkMode
                  ? "bg-[#1E1E1E] border-[#383838] text-gray-400"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              <th className="text-left p-3">Drive ID</th>
              <th className="text-left p-3">Batch ID</th>
              <th className="text-left p-3">Title</th>
              <th className="text-left p-3">Status</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((batch) => (
              <tr
                key={batch.batchId}
                className={`border-b ${
                  darkMode
                    ? "border-[#2D2D2D] hover:bg-[#2A2A2A]/60"
                    : "border-slate-100 hover:bg-gray-50"
                }`}
              >
                <td className="p-3">{batch.driveId}</td>

                <td className="p-3">{batch.batchId}</td>

                <td className="p-3 font-medium">{batch.title}</td>

                <td className="p-3">
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-medium ${
                      batch.status === "active"
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : "bg-gray-500/10 text-gray-400 border border-gray-500/20"
                    }`}
                  >
                    {batch.status.charAt(0).toUpperCase() +
                      batch.status.slice(1)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

    </div>
  );
}