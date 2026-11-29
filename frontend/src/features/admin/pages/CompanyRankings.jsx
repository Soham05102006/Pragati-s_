import { useState, useEffect } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import useCompanyRankings from "../hooks/useCompanyRankings";
import RankingsTable from "../components/RankingsTable";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

export default function CompanyRankings() {
    const { darkMode } = useOutletContext();
    const navigate = useNavigate();
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());

    const {
        rankings,
        loading,
    } = useCompanyRankings();

    const rankingList = Array.isArray(rankings) ? rankings : [];
    const totalItems = rankingList.length;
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
    const paginatedRankings = rankingList.slice(startIndex, startIndex + itemsPerPage);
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

    return (
        <div
            className={`p-4 transition ${darkMode
                ? "text-white"
                : "text-slate-900"
                }`}
        >
            <h1 className="text-2xl font-bold mb-2">
                Company Rankings
            </h1>

            <p
                className={`mb-6 ${darkMode
                    ? "text-slate-300"
                    : "text-gray-500"
                    }`}
            >
                View company performance rankings and hiring metrics.
            </p>

            {loading ? (
                <div
                    className={`rounded-lg p-6 ${darkMode
                        ? "bg-slate-950 border border-slate-700"
                        : "bg-white"
                        }`}
                >
                    <div className="space-y-4">
                        {[1, 2, 3, 4, 5].map((i) => (
                            <div key={i} className={`animate-pulse h-12 rounded ${darkMode ? "bg-slate-800" : "bg-gray-200"}`}></div>
                        ))}
                    </div>
                </div>
            ) : totalItems > 0 ? (
                <>
                    <RankingsTable
                        rankings={paginatedRankings}
                        darkMode={darkMode}
                    />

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
            ) : (
                <div
                    className={`rounded-lg p-12 transition text-center ${darkMode
                        ? "bg-slate-950 border border-slate-700"
                        : "bg-white border border-slate-200"
                        }`}
                >
                    <div className="text-4xl mb-3">📊</div>
                    <h2 className={`text-xl font-bold mb-2 ${darkMode ? "text-white" : "text-slate-900"}`}>
                        No Rankings Available
                    </h2>
                    <p className={`${darkMode ? "text-slate-400" : "text-gray-500"}`}>
                        Rankings will appear once companies start their hiring drives.
                    </p>
                </div>
            )}
            <button
                onClick={() => navigate("/admin/companies")}
                className={`mt-4 px-4 py-2 border rounded-lg cursor-pointer transition ${darkMode ? "bg-orange-500 border-orange-500 text-white hover:bg-orange-400" : "bg-orange-400 border-orange-400 text-white hover:bg-orange-500"}`}
            >
                ← Back to Companies
            </button>
        </div>
    );
}