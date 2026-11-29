import { Eye, Pencil, Trash2, MapPin, Mail, CalendarDays } from "lucide-react";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

const CompanyRow = ({ company, onView, onEdit, onDelete, darkMode }) => {
  const status = company.status || "Not specified";

  return (
    <tr className={`border-b transition ${darkMode ? "border-[#3D3D3D] hover:bg-[#1A1A1A]" : "hover:bg-slate-50"}`}>
      <td className={`px-4 py-4 font-medium whitespace-nowrap ${darkMode ? "text-white" : "text-slate-800"}`}>
        {company.name || company.company || "-"}
      </td>

      <td className="px-4 py-4">
        <div className="flex items-start gap-2 min-w-0">
          <MapPin size={16} className="text-red-500 shrink-0 mt-1" />
          <span className={`min-w-0 break-words whitespace-normal ${darkMode ? "text-gray-300" : "text-slate-700"}`}>
            {company.location || "-"}
          </span>
        </div>
      </td>

      <td className={`px-4 py-4 font-semibold whitespace-nowrap ${darkMode ? "text-[#00bea3]" : "text-green-600"}`}>
        {company.package || "-"}
      </td>

      <td className={`px-4 py-4 text-sm ${darkMode ? "text-gray-300" : "text-slate-600"}`}>
        <div className="flex items-center gap-2 min-w-[180px]">
          <Mail size={16} className="shrink-0 text-blue-500" />
          {company.email ? (
            <a href={`mailto:${company.email}`} className="break-all hover:underline">
              {company.email}
            </a>
          ) : "-"}
        </div>
      </td>

      <td className="px-4 py-4 whitespace-nowrap">
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
          darkMode ? "bg-[#00bea3]/10 text-[#00bea3]" : "bg-green-50 text-green-700"
        }`}>
          {status}
        </span>
      </td>

      <td className={`px-4 py-4 whitespace-nowrap text-sm ${darkMode ? "text-gray-300" : "text-slate-600"}`}>
        <div className="flex items-center gap-2">
          <CalendarDays size={16} className="shrink-0 text-blue-500" />
          {formatDate(company.createdAt || company.created_at)}
        </div>
      </td>

      <td className="px-4 py-4">
        <div className="flex justify-center gap-3">
          <button type="button" title="View company" aria-label="View company" onClick={() => onView(company)}
            className={darkMode ? "text-[#ff6d34] hover:text-[#ff6d34]/80" : "text-blue-600 hover:text-blue-800"}>
            <Eye size={18} />
          </button>
          <button type="button" title="Edit company" aria-label="Edit company" onClick={() => onEdit(company)}
            className="text-yellow-500 hover:text-yellow-700">
            <Pencil size={18} />
          </button>
          <button type="button" title="Delete company" aria-label="Delete company" onClick={() => onDelete(company.id)}
            className="text-red-500 hover:text-red-700">
            <Trash2 size={18} />
          </button>
        </div>
      </td>
    </tr>
  );
};

export default CompanyRow;
