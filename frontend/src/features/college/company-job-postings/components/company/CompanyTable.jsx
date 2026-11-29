import CompanyRow from "./CompanyRow";

const CompanyTable = ({ companies = [], onView, onEdit, onDelete, darkMode }) => {
  return (
    <div className={`rounded-xl shadow-md overflow-hidden ${darkMode ? "bg-[#2D2D2D] border border-[#3D3D3D]" : "bg-white"}`}>
      <div className={`px-4 sm:px-6 py-4 border-b ${darkMode ? "border-[#3D3D3D]" : ""}`}>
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
          <thead className={darkMode ? "bg-[#1A1A1A]" : "bg-slate-100"}>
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
