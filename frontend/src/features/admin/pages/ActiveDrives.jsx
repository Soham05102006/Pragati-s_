import { useEffect, useState } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { getActiveDrives } from "../services/companyService";
import ActiveDrivesTable from "../components/ActiveDrivesTable";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function ActiveDrives() {
    const { darkMode } = useOutletContext();
    const [drives, setDrives] = useState([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
    const navigate = useNavigate();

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

    const driveList = Array.isArray(drives) ? drives : [];
    const totalItems = driveList.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));

    useEffect(() => {
        setCurrentPage(1);
    }, [itemsPerPage]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedDrives = driveList.slice(startIndex, startIndex + itemsPerPage);
    const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
    const showingTo = Math.min(startIndex + itemsPerPage, totalItems);

    const getPageNumbers = () => {
        if (totalPages <= 7) {
            return Array.from({ length: totalPages }, (_, idx) => idx + 1);
        }
        const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
        const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
        const result = [];
        for (let i = 0; i < sorted.length; i++) {
            if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
                result.push("...");
            }
            result.push(sorted[i]);
        }
        return result;
    };

    if (loading) {
        return (
            <div className="space-y-4 p-4">
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
                <div className="h-12 bg-gray-200 rounded animate-pulse"></div>
            </div>
        );
    }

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
                Companies participating in active recruitment drives.
            </p>

            <p className="font-medium mb-4">
                Showing {showingFrom}–{showingTo} of {totalItems} active drives
            </p>

            {totalItems === 0 ? (
                <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
                    No active drives found.
                </div>
            ) : (
                <>
                    <ActiveDrivesTable drives={paginatedDrives} darkMode={darkMode} />

                    {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
                    <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
                        <div className="flex items-center gap-2 flex-wrap text-gray-400">
                            <span>Show</span>
                            <select
                                value={itemsPerPage}
                                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                                aria-label="Records per page"
                                className={`px-2.5 py-1 rounded-lg border font-semibold outline-none cursor-pointer transition ${
                                    darkMode
                                        ? "bg-[#242424] border-[#383838] text-white focus:border-orange-500"
                                        : "bg-white border-gray-200 text-gray-800 focus:border-orange-500"
                                }`}
                            >
                                {PAGE_SIZE_OPTIONS.map((size) => (
                                    <option
                                        key={size}
                                        value={size}
                                        className={darkMode ? "bg-[#242424] text-white" : "bg-white text-gray-900"}
                                    >
                                        {size}
                                    </option>
                                ))}
                            </select>
                            <span>per page</span>
                            <span>•</span>
                            <span className={darkMode ? "text-gray-300" : "text-gray-600"}>
                                Showing {showingFrom}–{showingTo} of {totalItems}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                                type="button"
                                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                                disabled={currentPage === 1}
                                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                                    currentPage === 1
                                        ? "opacity-40 cursor-not-allowed text-gray-500"
                                        : darkMode
                                        ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                                }`}
                            >
                                &lt; Prev
                            </button>

                            {getPageNumbers().map((pageNum, idx) =>
                                pageNum === "..." ? (
                                    <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500">
                                        ...
                                    </span>
                                ) : (
                                    <button
                                        key={pageNum}
                                        type="button"
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                                            currentPage === pageNum
                                                ? "bg-orange-500 text-white shadow-sm"
                                                : darkMode
                                                ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                                                : "text-gray-700 hover:bg-gray-100 cursor-pointer"
                                        }`}
                                    >
                                        {pageNum}
                                    </button>
                                )
                            )}

                            <button
                                type="button"
                                onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                                disabled={currentPage === totalPages}
                                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                                    currentPage === totalPages
                                        ? "opacity-40 cursor-not-allowed text-gray-500"
                                        : darkMode
                                        ? "text-gray-300 hover:bg-[#2C2C2C] hover:text-white cursor-pointer"
                                        : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer"
                                }`}
                            >
                                Next &gt;
                            </button>
                        </div>
                    </div>
                </>
            )}

            <button
                onClick={() => navigate("/admin/companies")}
                className="mt-4 px-4 py-2 border rounded-lg bg-orange-400 text-white cursor-pointer"
            >
                ← Back to Companies
            </button>
        </div>
    );
}