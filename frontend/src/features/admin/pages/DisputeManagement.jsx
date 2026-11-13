import React, { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import useDisputes from "../hooks/useDisputes";
import DisputeFilters from "../components/DisputeFilters";
import DisputeTable from "../components/DisputeTable";
import ResolveDisputeModal from "../components/ResolveDisputeModal";
import { AlertCircle } from "lucide-react";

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

  const [activeTab, setActiveTab] = useState(filters.status || "");
  const [selectedDispute, setSelectedDispute] = useState(null);
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);

  useEffect(() => {
    setFilters((prev) => ({ ...prev, status: activeTab }));
    setPage(1);
  }, [activeTab]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight ${
          darkMode ? "text-white" : "text-[#2D3436]"
        }`}>
          Placement Dispute Resolution
        </h1>
        <p className="mt-1 text-xs text-gray-400">
          Review, mediate, and resolve corporate and institutional placement grievances.
        </p>
      </div>

      {/* Tabs & Filters */}
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-gray-200 dark:border-[#383838] pb-3 overflow-x-auto">
          {[
            { key: "", label: "All Disputes" },
            { key: "open", label: "Open" },
            { key: "in review", label: "In Review" },
            { key: "resolved", label: "Resolved" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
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

        <DisputeFilters
          filters={filters}
          setFilters={setFilters}
          darkMode={darkMode}
        />
      </div>

      {/* Table & Content */}
      <div className="space-y-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
          Total Grievances: {total}
        </p>

        {loading ? (
          <div className={`rounded-2xl border p-6 space-y-4 animate-pulse ${
            darkMode ? "bg-[#282828] border-[#383838]" : "bg-white border-gray-100"
          }`}>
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
                page === 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-orange-500 hover:text-white cursor-pointer"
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
                page === totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-orange-500 hover:text-white cursor-pointer"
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
          }}
          darkMode={darkMode}
        />
      )}
    </div>
  );
}
