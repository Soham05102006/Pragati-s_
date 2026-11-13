import React, { useState } from "react";
import { useOutletContext } from "react-router-dom";
import useDisputes from "../hooks/useDisputes";
import DisputeFilters from "../components/DisputeFilters";
import DisputeTable from "../components/DisputeTable";
import ResolveDisputeModal from "../components/ResolveDisputeModal";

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
    totalPages,
    total,
    filters,
    setFilters,
    refreshDisputes,
    resolveDispute,
  } = useDisputes();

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1
          className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
            darkMode ? "text-white" : "text-[#2D3436]"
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
        <div className="flex gap-2 border-b border-gray-200 dark:border-[#383838] pb-3 overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => handleTabClick(tab.key)}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                activeTab === tab.key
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
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Total Grievances: {total}
        </p>

        {loading ? (
          <div
            className={`rounded-2xl border p-6 space-y-4 animate-pulse ${
              darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
            }`}
          >
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-gray-200 dark:bg-[#333333] rounded-xl"></div>
            ))}
          </div>
        ) : (
          <DisputeTable
            disputes={disputes}
            darkMode={darkMode}
            onResolveClick={(dispute) => {
              setSelectedDispute(dispute);
              setIsResolveModalOpen(true);
            }}
          />
        )}

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-3 pt-4">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                page === 1
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:bg-orange-500 hover:text-white cursor-pointer"
              } ${darkMode ? "border-[#383838] text-gray-300" : "border-gray-200 text-gray-700"}`}
            >
              Previous
            </button>
            <span className="text-xs font-medium text-gray-400">
              Page {page} of {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition ${
                page === totalPages
                  ? "opacity-40 cursor-not-allowed"
                  : "hover:bg-orange-500 hover:text-white cursor-pointer"
              } ${darkMode ? "border-[#383838] text-gray-300" : "border-gray-200 text-gray-700"}`}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {isResolveModalOpen && selectedDispute && (
        <ResolveDisputeModal
          dispute={selectedDispute}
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
