import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";

const DisputeFilters = ({ filters, setFilters, setPage }) => {
  const [search, setSearch] = useState(filters.search || "");
  const { darkMode } = useOutletContext();

  // 300ms debounce for search: only fire when user input actually diverges from current filter state
  useEffect(() => {
    if (search.trim() === (filters.search || "").trim()) {
      return;
    }

    const timer = setTimeout(() => {
      setFilters((prev) => {
        if ((prev.search || "").trim() === search.trim()) return prev;
        return {
          ...prev,
          search: search.trim(),
        };
      });
      setPage(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [search, filters.search, setFilters, setPage]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFilters((prev) => {
      if (prev[name] === value) return prev;
      return {
        ...prev,
        [name]: value,
      };
    });

    setPage(1);
  };

  return (
    <div
      className={`${
        darkMode ? "bg-gray-800" : "bg-white"
      } rounded-lg shadow p-4 mb-6`}
    >
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Search */}
        <input
          type="text"
          placeholder="Search by ID, user, description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${darkMode ? 'bg-gray-700 text-white placeholder:text-gray-400 border-gray-600' : 'bg-white text-gray-700 placeholder:text-gray-500 border-gray-300'} border rounded-md px-3 py-2 w-full focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500`}
        />

        {/* Type */}
        <select
          name="type"
          value={filters.type}
          onChange={handleChange}
          className={`${
            darkMode
              ? "bg-gray-700 text-white border-gray-600"
              : "bg-white text-gray-700 border-gray-300"
          } border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500`}
        >
          <option value="">All Types</option>
          <option value="mentor">Mentor</option>
          <option value="fraud">Fraud</option>
          <option value="drive">Drive</option>
          <option value="payment">Payment</option>
          <option value="attendance">Attendance</option>
          <option value="assessment">Assessment</option>
          <option value="system">System</option>
        </select>

        {/* Status */}
        <select
          name="status"
          value={filters.status}
          onChange={handleChange}
          className={`${
            darkMode
              ? "bg-gray-700 text-white border-gray-600"
              : "bg-white text-gray-700 border-gray-300"
          } border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500`}
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_review">In Review</option>
          <option value="resolved">Resolved</option>
          <option value="escalated">Escalated</option>
        </select>

        {/* Priority */}
        <select
          name="priority"
          value={filters.priority}
          onChange={handleChange}
          className={`${
            darkMode
              ? "bg-gray-700 text-white border-gray-600"
              : "bg-white text-gray-700 border-gray-300"
          } border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500`}
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
    </div>
  );
};

export default DisputeFilters;
