import { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, ChevronDown } from "lucide-react";
import { toast } from "react-hot-toast";
import { useActivityContext } from "../../context/activityContext";
import ActivityStatsRow from "./ActivityStatsRow";
import ActivityFilters from "./ActivityFilters";
import ActivityCard from "./ActivityCard";
import ActivitySidebar from "./ActivitySidebar";
import { formatDateRange } from "../../../../utils/dateUtils";

const toDateInputValue = (date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
};

const ActivityFeed = () => {
  const navigate = useNavigate();
  const { activities, stats, loading, error, publishActivity, removeActivity } =
    useActivityContext();
  const [activeTab, setActiveTab] = useState("feed");
  const [showDatePicker, setShowDatePicker] = useState(false);
  const datePickerRef = useRef(null);
  const dateRangeEdited = useRef(false);

  // Set default date range to last 30 days or based on activities
  const defaultDateRange = useMemo(() => {
    if (!activities || activities.length === 0) {
      const today = new Date();
      const past = new Date(today);
      past.setDate(past.getDate() - 30);
      return [{ startDate: past, endDate: today, key: "selection" }];
    }
    const validDates = activities
      .map((a) => new Date(a.createdAt))
      .filter((d) => !isNaN(d.getTime()));
    if (validDates.length === 0) {
      const today = new Date();
      const past = new Date(today);
      past.setDate(past.getDate() - 30);
      return [{ startDate: past, endDate: today, key: "selection" }];
    }
    const minDate = new Date(Math.min(...validDates));
    const maxDate = new Date(Math.max(...validDates));
    return [{ startDate: minDate, endDate: maxDate, key: "selection" }];
  }, [activities]);

  const [dateRange, setDateRange] = useState(defaultDateRange);
  useEffect(() => {
    if (!loading && !dateRangeEdited.current) setDateRange(defaultDateRange);
  }, [defaultDateRange, loading]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        datePickerRef.current &&
        !datePickerRef.current.contains(event.target)
      ) {
        setShowDatePicker(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const [filters, setFilters] = useState({
    search: "",
    type: "all",
    status: "all",
    mentee: "all",
  });

  // Filter logic based on tabs and dates
  const getFilteredActivities = () => {
    let filtered;
    switch (activeTab) {
      case "published":
        filtered = activities.filter((a) => a.status === "published");
        break;
      case "drafts":
        filtered = activities.filter((a) => a.status === "draft");
        break;
      case "analytics":
        return []; // handled separately
      case "feed":
      default:
        filtered = activities;
        break;
    }

    // Filter by search
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.title?.toLowerCase().includes(searchLower) ||
          a.type?.toLowerCase().includes(searchLower),
      );
    }

    // Filter by type
    if (filters.type !== "all") {
      filtered = filtered.filter((a) => a.type === filters.type);
    }

    // Filter by status
    if (filters.status !== "all") {
      filtered = filtered.filter((a) => a.status === filters.status);
    }

    if (filters.mentee !== "all") {
      filtered = filtered.filter((a) => a.assignTo === filters.mentee);
    }

    // Filter by dates
    return filtered.filter((activity) => {
      const activityDate = new Date(activity.createdAt);
      if (isNaN(activityDate.getTime())) return true;
      const start = dateRange[0].startDate;
      const end = dateRange[0].endDate;
      // Normalizing time for accurate day comparison
      const normActivityDate = new Date(activityDate.setHours(0, 0, 0, 0));
      const normStart = new Date(start).setHours(0, 0, 0, 0);
      const normEnd = new Date(end).setHours(23, 59, 59, 999);
      return normActivityDate >= normStart && normActivityDate <= normEnd;
    });
  };

  const displayedActivities = getFilteredActivities();

  return (
    <div className="printable-content">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 no-print">
        <nav
          className="flex flex-row overflow-x-auto gap-2 pb-2 scrollbar-hide"
          aria-label="Tabs"
        >
          <button
            onClick={() => setActiveTab("feed")}
            className={`px-3 py-2 text-sm font-medium rounded-full whitespace-nowrap ${activeTab === "feed" ? "text-white bg-indigo-600" : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"}`}
          >
            Activity Feed
          </button>
          <button
            onClick={() => setActiveTab("published")}
            className={`px-3 py-2 text-sm font-medium rounded-full whitespace-nowrap flex items-center ${activeTab === "published" ? "text-white bg-indigo-600" : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"}`}
          >
            Published{" "}
            <span
              className="ml-2 px-2 py-0.5 text-xs rounded-full bg-indigo-100 text-indigo-600"
            >
              {activities.filter((a) => a.status === "published").length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab("drafts")}
            className={`px-3 py-2 text-sm font-medium rounded-full whitespace-nowrap ${activeTab === "drafts" ? "text-white bg-indigo-600" : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"}`}
          >
            Drafts
          </button>
          <button
            onClick={() => setActiveTab("analytics")}
            className={`px-3 py-2 text-sm font-medium rounded-full whitespace-nowrap ${activeTab === "analytics" ? "text-white bg-indigo-600" : "text-gray-600 hover:text-gray-800 hover:bg-gray-100"}`}
          >
            Analytics
          </button>
        </nav>
        <div className="relative" ref={datePickerRef}>
          <button
            onClick={() => setShowDatePicker(!showDatePicker)}
            className="flex items-center text-sm text-gray-600 border border-gray-300 rounded-md px-3 py-2 bg-white hover:bg-gray-50 w-full md:w-auto justify-between"
          >
            <div className="flex items-center">
              <Calendar className="w-4 h-4 mr-2" />
              <span>{formatDateRange(toDateInputValue(dateRange[0].startDate), toDateInputValue(dateRange[0].endDate))}</span>
            </div>
            <ChevronDown className="w-4 h-4 ml-2" />
          </button>
          {showDatePicker && (
            <div className="absolute top-full right-0 z-10 mt-2 p-4 bg-white border border-gray-200 rounded-lg shadow-lg flex flex-col sm:flex-row gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Creation date from
                </label>
                <input
                  type="date"
                  aria-label="Activity creation date from"
                  className="p-2 border border-gray-300 rounded-md text-sm w-full outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  value={toDateInputValue(dateRange[0].startDate)}
                  onChange={(e) => {
                    const [year, month, day] = e.target.value.split("-").map(Number);
                    const newDate = new Date(year, month - 1, day);
                    if (!isNaN(newDate.getTime())) {
                      dateRangeEdited.current = true;
                      setDateRange([{ ...dateRange[0], startDate: newDate }]);
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Creation date to
                </label>
                <input
                  type="date"
                  aria-label="Activity creation date to"
                  className="p-2 border border-gray-300 rounded-md text-sm w-full outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                  value={toDateInputValue(dateRange[0].endDate)}
                  onChange={(e) => {
                    const [year, month, day] = e.target.value.split("-").map(Number);
                    const newDate = new Date(year, month - 1, day);
                    if (!isNaN(newDate.getTime())) {
                      dateRangeEdited.current = true;
                      setDateRange([{ ...dateRange[0], endDate: newDate }]);
                    }
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <ActivityStatsRow stats={stats} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-6">
        <div className="lg:col-span-2">
          {activeTab !== "analytics" && (
            <div className="no-print mb-6">
              <ActivityFilters filters={filters} setFilters={setFilters} activities={activities} />
            </div>
          )}
          {loading && <p className="text-center py-10">Loading...</p>}
          {error && (
            <p className="text-center py-10 text-red-500">
              {error}
            </p>
          )}
          {!loading && !error && activeTab !== "analytics" && (
            <div className="space-y-6">
              {displayedActivities.length === 0 ? (
                <div className="text-center py-10 bg-white border rounded-lg">
                  <p className="text-gray-500">
                    No activities found in this section.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedActivities.map((activity, index) => (
                    <ActivityCard
                      key={`act-${activity.id || index}`}
                      activity={activity}
                      onPublish={async () => {
                        try {
                          await publishActivity(activity.id);
                          toast.success("Activity published successfully!");
                        } catch (publishError) {
                          console.error("Failed to publish activity:", publishError);
                          toast.error(publishError.response?.data?.message || publishError.message || "Unable to publish activity.");
                        }
                      }}
                      removeActivity={async () => {
                        try {
                          await removeActivity(activity.id);
                          toast.success("Activity removed.");
                        } catch (removeError) {
                          console.error("Failed to remove activity:", removeError);
                          toast.error(removeError.response?.data?.message || removeError.message || "Unable to remove activity.");
                        }
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
          {!loading && !error && activeTab === "analytics" && (
            <div className="p-6 bg-white border border-gray-200 rounded-lg shadow-sm">
              <h3 className="text-lg font-semibold mb-4">Analytics Overview</h3>
              <p className="text-gray-600 mb-4">
                Counts are based on activities returned by the database. Submission and score metrics are not available in this activity API.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-indigo-50 rounded-md">
                  <h4 className="text-indigo-800 font-medium">Total Activities</h4>
                  <p className="text-2xl font-bold mt-2">{stats.total}</p>
                </div>
                <div className="p-4 bg-green-50 rounded-md">
                  <h4 className="text-green-800 font-medium">Published</h4>
                  <p className="text-2xl font-bold mt-2">{activities.filter((activity) => activity.status === "published").length}</p>
                </div>
                <div className="p-4 bg-gray-100 rounded-md">
                  <h4 className="text-gray-800 font-medium">Drafts</h4>
                  <p className="text-2xl font-bold mt-2">{stats.drafts}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  navigate("/mentor/analytics?context=assessment", {
                    state: { contextType: "assessment" },
                  })
                }
                className="mt-5 inline-flex items-center justify-center px-4 py-2.5 bg-[#004ac6] text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition shadow-xs cursor-pointer"
              >
                Open Detailed Assessment Analytics →
              </button>
            </div>
          )}
        </div>
        <div className="lg:col-span-1 no-print">
          <ActivitySidebar />
        </div>
      </div>
    </div>
  );
};

export default ActivityFeed;
