import CompanyRow from "./CompanyRow";

const CompanyTable = ({ companies = [], onView, onEdit, onDelete, darkMode }) => {
  return (
    <div className={`rounded-2xl border shadow-sm overflow-hidden ${darkMode ? "bg-[#151d30] border-slate-800" : "bg-white border-slate-200"}`}>
      <div className={`px-4 sm:px-6 py-4 border-b ${darkMode ? "border-slate-800" : "border-slate-200"}`}>
        <h2 className={`text-xl font-semibold ${darkMode ? "text-white" : "text-slate-700"}`}>
          Companies
        </h2>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] table-fixed">
          <colgroup>
            <col style={{ width: "190px" }} />
            <col style={{ width: "190px" }} />
            <col style={{ width: "110px" }} />
            <col style={{ width: "210px" }} />
            <col style={{ width: "110px" }} />
            <col style={{ width: "160px" }} />
            <col style={{ width: "130px" }} />
          </colgroup>
          <thead className={darkMode ? "bg-[#0b1220]" : "bg-slate-100"}>
            <tr>
              {["Company", "Location", "Package", "Email", "Status", "Created Date", "Actions"].map((heading) => (
                <th
                  key={heading}
                  className={`text-left px-4 py-3 text-sm font-semibold whitespace-nowrap ${darkMode ? "text-gray-300" : "text-slate-600"} ${heading === "Actions" ? "text-center" : ""}`}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {companies.length > 0 ? (
              companies.map((company) => (
                <CompanyRow
                  key={company.id}
                  company={company}
                  onView={onView}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  darkMode={darkMode}
                />
              ))
            ) : (
              <tr>
                <td colSpan={7} className={`px-4 py-8 text-center ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
                  No companies found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default CompanyTable;



