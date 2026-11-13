import { useNavigate } from "react-router-dom";
import CompanyStatusBadge from "./CompanyStatusBadge";

export default function ActiveDrivesTable({ drives, darkMode = false }) {
    const navigate = useNavigate();

    const formatDate = (date) => {
        if (!date) return "-";
        const d = new Date(date);
        return isNaN(d.getTime()) ? "-" : d.toLocaleDateString(
            "en-GB",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
            }
        );
    };

    const driveList = Array.isArray(drives) ? drives : [];

    return (
        <div className={`overflow-x-auto rounded-2xl border shadow-sm w-full ${
            darkMode ? "bg-[#242424] border-[#383838] text-white" : "bg-white border-gray-100 text-gray-900"
        }`}>
            <table className="w-full">
                <thead>
                    <tr className={`border-b ${darkMode ? "bg-[#1E1E1E] border-[#383838] text-gray-400" : "bg-gray-50/70 border-gray-100 text-gray-500"}`}>
                        <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider">
                            Company
                        </th>

                        <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider">
                            Status
                        </th>

                        <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider">
                            Drive Name
                        </th>

                        <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider">
                            Dates
                        </th>

                        <th className="p-3 text-left text-xs font-semibold uppercase tracking-wider">
                            Action
                        </th>
                    </tr>
                </thead>

                <tbody>
                    {driveList.map((drive, idx) => (
                        <tr
                            key={drive.id || drive.driveId || idx}
                            className={`border-b transition-colors ${darkMode ? "border-[#2D2D2D] hover:bg-[#2A2A2A]/60" : "border-gray-50 hover:bg-orange-50/20"}`}
                        >
                            <td className="p-3 font-medium">
                                {drive.companyName || drive.name || "-"}
                            </td>

                            <td className="p-3">
                                <CompanyStatusBadge
                                    status={drive.companyStatus || drive.status || "Approved"}
                                />
                            </td>

                            <td className="p-3">
                                {drive.driveName || drive.driveTitle || "-"}
                            </td>

                            <td className="p-3 text-sm text-gray-400">
                                {formatDate(drive.startDate)}&nbsp;-&nbsp;{formatDate(drive.endDate)}
                            </td>

                            <td className="p-3">
                                <button
                                    onClick={() =>
                                        navigate(
                                            `/admin/companies/${drive.companyId || drive.id}`
                                        )
                                    }
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${darkMode ? "border-[#383838] text-gray-300 hover:text-white hover:bg-[#2A2A2A]" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                                >
                                    View Details
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
