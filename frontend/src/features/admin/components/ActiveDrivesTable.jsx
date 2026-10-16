import { useNavigate } from "react-router-dom";
import CompanyStatusBadge from "./CompanyStatusBadge";

export default function ActiveDrivesTable({ drives, darkMode }) {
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
        <div className={`overflow-x-auto rounded-lg shadow ${darkMode
                ? "bg-slate-800 text-white"
                : "bg-white text-slate-900"
            }`}>
            <table className="w-full">
                <thead>
                    <tr className="border-b">
                        <th className="p-3 text-left">
                            Company
                        </th>

                        <th className="p-3 text-left">
                            Status
                        </th>

                        <th className="p-3 text-left">
                            Drive Name
                        </th>

                        <th className="p-3 text-left">
                            Dates
                        </th>

                        <th className="p-3 text-left">
                            Action
                        </th>
                    </tr>
                </thead>

                <tbody>
                    {driveList.map((drive, idx) => (
                        <tr key={drive.id || drive.driveId || idx} className="border-b">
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

                            <td className="p-3">
                                {formatDate(drive.startDate)}&nbsp;-&nbsp;{formatDate(drive.endDate)}
                            </td>

                            <td className="p-3">
                                <button
                                    onClick={() =>
                                        navigate(
                                            `/admin/companies/${drive.companyId || drive.id}`
                                        )
                                    }
                                    className="px-3 py-1 border rounded cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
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