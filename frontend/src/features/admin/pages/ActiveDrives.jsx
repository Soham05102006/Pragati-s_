import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { getActiveDrives } from "../services/companyService";
import ActiveDrivesTable from "../components/ActiveDrivesTable";
import { useNavigate } from "react-router-dom";

export default function ActiveDrives() {
    const { darkMode } = useOutletContext();
    const [drives, setDrives] = useState([]);
    const [loading, setLoading] = useState(true);
    const navigate = useNavigate()

    useEffect(() => {
        const fetchDrives = async () => {
            try {
                const data = await getActiveDrives();
                const list = Array.isArray(data)
                    ? data
                    : Array.isArray(data?.companies)
                    ? data.companies
                    : Array.isArray(data?.drives)
                    ? data.drives
                    : [];
                setDrives(list);
            } catch (error) {
                console.error("Error fetching active drives:", error);
                setDrives([]);
            } finally {
                setLoading(false);
            }
        };

        fetchDrives();
    }, []);

    if (loading) {
        return (
            <div className="space-y-4 p-4">
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
            </div>
        );
    }

    const driveList = Array.isArray(drives) ? drives : [];

    return (
        <div
            className={`p-4 ${darkMode
                ? "text-white"
                : "text-slate-900"
                }`}
        >
            <h1 className="text-2xl font-bold mb-2">
                Active Drive Participants
            </h1>


            <p className="mb-6 text-gray-500">
                Companies participating in
                active recruitment drives.
            </p>
            <p className="font-medium mb-4">
                Showing {driveList.length} active drives
            </p>
            {
                driveList.length === 0 ? (
                    <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
                        No active drives found.
                    </div>
                ) : (
                    <ActiveDrivesTable drives={driveList} darkMode={darkMode} />
                )
            }
            <button
                onClick={() => navigate("/admin/companies")}
                className="mt-4 px-4 py-2 border rounded-lg bg-orange-400 text-white cursor-pointer"
            >
                ← Back to Companies
            </button>
        </div>
    );
}