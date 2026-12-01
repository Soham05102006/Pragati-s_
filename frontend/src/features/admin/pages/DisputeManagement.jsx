import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import useDisputes from "../hooks/useDisputes";
import DisputeFilters from "../components/DisputeFilters";
import DisputeTable from "../components/DisputeTable";
import ResolveDisputeModal from "../components/ResolveDisputeModal";
import { getPreferredItemsPerPage } from "../hooks/useItemsPerPagePreference";

const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

const STATUS_TABS = [
  { key: "", label: "All Disputes" },
  { key: "open", label: "Open" },
  { key: "in_review", label: "In Review" },
  { key: "resolved", label: "Resolved" },
  { key: "escalated", label: "Escalated" },
];

export default function DisputeManagement() {
  const { darkMode } = useOutletContext();
  const {
    disputes,
    loading,
    error,
    page,
    setPage,
    totalPages: hookTotalPages,
    total,
    filters,
    setFilters,
    refreshDisputes,
    resolveDispute,
  } = useDisputes();

  const [itemsPerPage, setItemsPerPage] = useState(() => getPreferredItemsPerPage());
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);

  // Derive active tab from filters without an infinite-loop useEffect
  const activeTab = filters.status || "";

  const handleTabClick = (key) => {
    if (activeTab === key) return;
    setFilters((prev) => ({
      ...prev,
      status: key,
    }));
    setPage(1);
  };

  useEffect(() => {
    setPage(1);
  }, [filters, itemsPerPage, setPage]);

  const disputeList = Array.isArray(disputes) ? disputes : [];
  const totalItems = typeof total === "number" && total > 0 ? total : disputeList.length;
  const computedTotalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const totalPages =
    disputeList.length > itemsPerPage
      ? computedTotalPages
      : Math.min(computedTotalPages, Math.max(1, hookTotalPages || computedTotalPages));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages, setPage]);

  const startIndex = (page - 1) * itemsPerPage;
  const paginatedDisputes =
    disputeList.length > itemsPerPage
      ? disputeList.slice(startIndex, startIndex + itemsPerPage)
      : disputeList;

  const showingFrom = totalItems === 0 ? 0 : startIndex + 1;
  const showingTo = Math.min(startIndex + paginatedDisputes.length, totalItems);

  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, idx) => idx + 1);
    }
    const pages = new Set([1, totalPages, page - 1, page, page + 1]);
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
    <div className="space-y-6 pb-6">
      {/* Header */}
      <div>
        <h1
          className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${darkMode ? "text-white" : "text-[#2D3436]"
            }`}
        >
          Placement Dispute Resolution
        </h1>
        <p className="mt-1 text-xs text-gray-400">
          Review, mediate, and resolve corporate and institutional placement grievances.
        </p>
      </div>

      {/* Tabs & Filters */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-200 dark:border-[#383838] pb-3">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabClick(tab.key)}
              className={`inline-flex items-center justify-center shrink-0 whitespace-nowrap px-3 py-1.5 text-xs sm:text-sm font-medium rounded-full transition-all cursor-pointer ${activeTab === tab.key
                  ? "bg-orange-500 text-white shadow-sm shadow-orange-500/20"
                  : darkMode
                    ? "text-gray-400 hover:bg-[#282828] hover:text-white"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="border border-red-300 bg-red-50 rounded-lg p-4">
            <h3 className="font-semibold text-red-700">Failed to load disputes</h3>
            <p className="text-red-500 mt-1">{error}</p>
          </div>
        )}

        <DisputeFilters
          filters={filters}
          setFilters={setFilters}
          setPage={setPage}
          darkMode={darkMode}
        />
      </div>

      {/* Table & Content */}
      <div className="space-y-4">
        {loading ? (
          <div
            className={`rounded-2xl border p-6 space-y-4 animate-pulse ${darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
              }`}
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-gray-200 dark:bg-[#333333] rounded-xl"></div>
            ))}
          </div>
        ) : (
          <DisputeTable
            disputes={paginatedDisputes}
            darkMode={darkMode}
            onResolveClick={(dispute) => {
              setSelectedDispute(dispute);
              setIsResolveModalOpen(true);
            }}
          />
        )}

        {/* Pagination Controls: Show [5 v] per page • Showing X-Y of Z  |  < Prev 1 2 Next > */}
        {totalItems > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 text-xs">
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
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page === 1}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                  page === 1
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
                    onClick={() => setPage(pageNum)}
                    className={`min-w-[28px] h-7 px-2 rounded-lg font-semibold transition ${
                      page === pageNum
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
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page === totalPages}
                className={`px-2.5 py-1.5 rounded-lg font-medium transition ${
                  page === totalPages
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
        )}
      </div>

      {isResolveModalOpen && selectedDispute && (
        <ResolveDisputeModal
          dispute={selectedDispute}
          open={isResolveModalOpen}
          isOpen={isResolveModalOpen}
          onClose={() => {
            setIsResolveModalOpen(false);
            setSelectedDispute(null);
          }}
          onResolve={async (notes) => {
            await resolveDispute(selectedDispute.id, notes);
            setIsResolveModalOpen(false);
            setSelectedDispute(null);
          }}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}