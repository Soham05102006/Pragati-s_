import { useMemo } from "react";
import useDisputes from "../hooks/useDisputes";
import DisputeFilters from "../components/DisputeFilters";
import DisputeTable from "../components/DisputeTable";
import { useOutletContext } from "react-router-dom";

const STATUS_TABS = [
  { key: "", label: "All" },
  { key: "open", label: "Open" },
  { key: "in_review", label: "In Review" },
  { key: "resolved", label: "Resolved" },
  { key: "escalated", label: "Escalated" },
];

const DisputeManagement = () => {
  const {
    disputes,
    loading,
    error,
    page,
    limit,
    total,
    filters,
    setFilters,
    setPage,
  } = useDisputes();

  const { darkMode } = useOutletContext();

  // Status tab is derived directly from filters.status to avoid redundant sync effects
  const activeTab = filters.status || "";

  const handleTabClick = (key) => {
    if (activeTab === key) return;
    setFilters((prev) => ({
      ...prev,
      status: key,
    }));
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  const PageSkeleton = () => (
    <div className="space-y-6 animate-pulse p-6">
      <div
        className={`h-8 w-72 ${
          darkMode ? "bg-gray-700" : "bg-gray-300"
        } rounded`}
      ></div>

      <div
        className={`${
          darkMode ? "bg-gray-800" : "bg-white"
        } rounded-lg p-4 shadow`}
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className={`h-10 ${
                darkMode ? "bg-gray-700" : "bg-gray-200"
              } rounded`}
            ></div>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div
            key={index}
            className={`h-10 w-28 ${
              darkMode ? "bg-gray-700" : "bg-gray-200"
            } rounded`}
          ></div>
        ))}
      </div>
    </div>
  );

  const counts = useMemo(() => {
    const normalize = (s) => (s || "").toLowerCase().replace(/\s+/g, "_");
    return {
      all: total,
      open: disputes.filter((d) => normalize(d.status) === "open").length,
      in_review: disputes.filter((d) => normalize(d.status) === "in_review").length,
      resolved: disputes.filter((d) => normalize(d.status) === "resolved").length,
      escalated: disputes.filter((d) => normalize(d.status) === "escalated").length,
    };
  }, [disputes, total]);

  if (loading && disputes.length === 0) {
    return <PageSkeleton />;
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Dispute Resolution Center</h1>
        <p className="text-gray-500 mt-1">
          View, review, mediate, and resolve platform disputes raised by users.
        </p>
      </div>

      {/* Filters */}
      <DisputeFilters
        filters={filters}
        setFilters={setFilters}
        setPage={setPage}
      />

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-3">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === "" ? counts.all : counts[tab.key] ?? 0;

          return (
            <button
              key={tab.label}
              onClick={() => handleTabClick(tab.key)}
              className={`px-5 py-2 rounded-lg transition font-medium text-sm ${
                activeTab === tab.key
                  ? "bg-blue-600 text-white shadow-sm"
                  : `${
                      darkMode
                        ? "bg-gray-700 text-gray-200 hover:bg-gray-600"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`
              }`}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="border border-red-300 bg-red-50 rounded-lg p-4">
          <h3 className="font-semibold text-red-700">Failed to load disputes</h3>
          <p className="text-red-500 mt-1">{error}</p>
        </div>
      )}

      {/* Table */}
      <DisputeTable disputes={disputes} loading={loading} error="" />

      {/* Pagination */}
      <div className="flex justify-between items-center">
        <button
          disabled={page === 1}
          onClick={() => setPage((prev) => Math.max(1, prev - 1))}
          className={`px-4 py-2 rounded font-medium text-sm transition ${
            page === 1
              ? `${
                  darkMode ? "bg-gray-700" : "bg-gray-200"
                } text-gray-400 cursor-not-allowed`
              : `${
                  darkMode
                    ? "bg-gray-700 text-white hover:bg-gray-600"
                    : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                }`
          }`}
        >
          Previous
        </button>

        <span className="font-medium text-sm">
          Page {page} of {totalPages}
        </span>

        <button
          disabled={page >= totalPages}
          onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
          className={`px-4 py-2 rounded font-medium text-sm transition ${
            page >= totalPages
              ? `${
                  darkMode ? "bg-gray-700" : "bg-gray-200"
                } text-gray-400 cursor-not-allowed`
              : `${
                  darkMode
                    ? "bg-gray-700 text-white hover:bg-gray-600"
                    : "bg-gray-100 text-gray-800 hover:bg-gray-200"
                }`
          }`}
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default DisputeManagement;
