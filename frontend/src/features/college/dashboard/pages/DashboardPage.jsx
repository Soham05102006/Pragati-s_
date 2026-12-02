// import { useOutletContext } from "react-router-dom";
// import AdmissionsChart from "../components/charts/AdmissionsChart";
// import PlacementChart from "../components/charts/PlacementChart";
// import RevenueChart from "../components/charts/RevenueChart";
// import StatsGrid from "../components/stats/StatsGrid";
// import StatsSkeleton from "../components/stats/StatsSkeleton";
// import useDashboardData from "../hooks/useDashboardData";
// import ActivityFeed from "../components/activity/ActivityFeed";
// import RecentUpdates from "../components/activity/RecentUpdates";

// const DashboardPage = () => {
//   const { darkMode } = useOutletContext();
//   const { 
//     dashboardStats, 
//     dashboardActivities,
//     dashboardUpdates,
//     placementAnalytics,
//     revenueAnalytics,
//     admissionsAnalytics,
//     isLoading,
//     error,
//   } = useDashboardData();

//   return (
//     <div className="flex flex-col gap-8">
//       {/* Header */}
//       <div>
//         <h1 className={`text-2xl font-bold ${darkMode ? "text-white" : "text-[#2D3436]"}`}>
//           College Dashboard
//         </h1>

//         <p className={`mt-1 ${darkMode ? "text-gray-400" : "text-gray-500"}`}>
//           Monitor student analytics, placement drives and performance.
//         </p>
//       </div>

//       {/* Stats */}
//       {isLoading ? (
//         <StatsSkeleton darkMode={darkMode} />
//       ) : (
//         <StatsGrid darkMode={darkMode} stats={dashboardStats} />
//       )}

//       {/* Charts */}
//       <div>
//         <h2 className={`mb-5 text-lg font-semibold ${darkMode ? "text-white" : "text-[#2D3436]"}`}>
//           Analytics & Trends
//         </h2>

//         <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
//           <AdmissionsChart darkMode={darkMode} data={admissionsAnalytics} />
//           <PlacementChart darkMode={darkMode} data={placementAnalytics} />
//         </div>

//         <div className="mt-6">
//           <RevenueChart darkMode={darkMode} data={revenueAnalytics} />
//         </div>

// {/* Recent Activity Section */}
// <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
//   <ActivityFeed
//     darkMode={darkMode}
//     activities={dashboardActivities}
//     loading={isLoading}
//     error={error}
//   />
//   <RecentUpdates
//     darkMode={darkMode}
//     updates={dashboardUpdates}
//     loading={isLoading}
//     error={error}
//   />
// </div>
//       </div>
//     </div>
//   );
// };

// export default DashboardPage;



import { useOutletContext } from "react-router-dom";

import AdmissionsChart from "../components/charts/AdmissionsChart";
import PlacementChart from "../components/charts/PlacementChart";
import RevenueChart from "../components/charts/RevenueChart";
import StatsGrid from "../components/stats/StatsGrid";
import StatsSkeleton from "../components/stats/StatsSkeleton";
import useDashboardData from "../hooks/useDashboardData";
import ActivityFeed from "../components/activity/ActivityFeed";
import RecentUpdates from "../components/activity/RecentUpdates";

const DashboardPage = () => {
  const { darkMode } = useOutletContext();

  const {
    dashboardStats,
    dashboardActivities,
    dashboardUpdates,
    placementAnalytics,
    revenueAnalytics,
    admissionsAnalytics,
    isLoading,
    error,
    refresh,
  } = useDashboardData();

  const glassCard = darkMode
    ? "bg-slate-900/55 border border-blue-400/15 shadow-[0_8px_32px_rgba(0,0,0,0.2)]"
    : "bg-white/60 border border-white/80 shadow-[0_8px_32px_rgba(59,130,246,0.08)]";

  const headingColor = darkMode
    ? "text-white"
    : "text-slate-800";

  const mutedColor = darkMode
    ? "text-blue-100/50"
    : "text-slate-500";

  return (
    <div
      className={`relative isolate min-h-screen overflow-hidden rounded-2xl ${
        darkMode
          ? "bg-gradient-to-br from-[#0B1428] via-[#101F3A] to-[#102B48]"
          : "bg-gradient-to-br from-[#EDF6FF] via-[#E6F1FF] to-[#F4F9FF]"
      }`}
    >

      {/* Background Glass Decorations */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className={`absolute -top-32 -right-20 h-80 w-80 rounded-full blur-[100px] ${
          darkMode ? "bg-blue-600/20" : "bg-blue-400/25"
        }`} />

        <div className={`absolute top-[40%] -left-32 h-72 w-72 rounded-full blur-[100px] ${
          darkMode ? "bg-cyan-500/10" : "bg-sky-400/20"
        }`} />

        <div className={`absolute bottom-0 right-[20%] h-64 w-64 rounded-full blur-[100px] ${
          darkMode ? "bg-indigo-500/10" : "bg-indigo-300/15"
        }`} />
      </div>

      <div className="relative z-10 flex flex-col gap-7 p-4 sm:p-6 lg:p-7">

        {/* Dashboard Header */}
        <header className={`relative overflow-hidden rounded-2xl p-5 sm:p-7 backdrop-blur-2xl ${glassCard}`}>

          <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-blue-400/10 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">

            <div>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-7 w-1 rounded-full bg-gradient-to-b from-blue-400 to-cyan-400" />

                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-500">
                  College Management
                </span>
              </div>

              <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${headingColor}`}>
                College Dashboard
              </h1>

              <p className={`mt-2 text-sm ${mutedColor}`}>
                Monitor student analytics, placement drives and college performance.
              </p>
            </div>

            <div className={`inline-flex w-fit items-center gap-2 rounded-full border px-4 py-2 backdrop-blur-xl ${
              darkMode
                ? "bg-blue-400/10 border-blue-300/20"
                : "bg-blue-50/80 border-blue-200"
            }`}>
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
                <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
              </span>

              <span className={`text-xs font-semibold ${
                darkMode ? "text-blue-100" : "text-blue-700"
              }`}>
                Dashboard Overview
              </span>
            </div>

          </div>
        </header>

        {error && !isLoading && (
          <div
            role="alert"
            className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border px-5 py-4 text-sm ${
              darkMode
                ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                : "bg-rose-50 border-rose-200 text-rose-700"
            }`}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={refresh}
              className={`self-start sm:self-auto px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                darkMode
                  ? "bg-rose-500/20 hover:bg-rose-500/30 text-rose-200"
                  : "bg-white hover:bg-rose-100 border border-rose-200 text-rose-700"
              }`}
            >
              Retry
            </button>
          </div>
        )}


        {/* Statistics */}
        <section className="space-y-4">

          <div className="flex items-center justify-between">
            <div>
              <h2 className={`text-lg font-bold ${headingColor}`}>
                Performance Overview
              </h2>

              <p className={`mt-1 text-xs ${mutedColor}`}>
                Key college performance indicators
              </p>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-blue-500">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              Statistics
            </div>
          </div>

          <div className={`rounded-2xl p-3 sm:p-4 backdrop-blur-xl ${glassCard}`}>
            {isLoading ? (
              <StatsSkeleton darkMode={darkMode} />
            ) : (
              <StatsGrid
                darkMode={darkMode}
                stats={dashboardStats}
              />
            )}
          </div>

        </section>


        {/* Analytics */}
        <section className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className={`text-lg font-bold ${headingColor}`}>
                Analytics & Insights
              </h2>
              <p className={`mt-1 text-xs ${mutedColor}`}>
                Track admissions, placements and financial performance
              </p>
            </div>

            <div className={`hidden sm:block rounded-full border px-3 py-1.5 text-xs font-medium ${
              darkMode
                ? "border-blue-300/15 bg-blue-400/10 text-blue-200"
                : "border-blue-200 bg-white/70 text-blue-600"
            }`}>
              College Analytics
            </div>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-2 2xl:grid-cols-3">
            <div className="min-w-0">
              <AdmissionsChart
                darkMode={darkMode}
                data={admissionsAnalytics}
              />
            </div>

            <div className="min-w-0">
              <PlacementChart
                darkMode={darkMode}
                data={placementAnalytics}
              />
            </div>

            <div className="min-w-0">
              <RevenueChart
                darkMode={darkMode}
                data={revenueAnalytics}
              />
            </div>
          </div>
        </section>


        {/* Recent Activity */}
        <section className="space-y-5">

          <div>
            <h2 className={`text-lg font-bold ${headingColor}`}>
              Activity & Updates
            </h2>

            <p className={`mt-1 text-xs ${mutedColor}`}>
              Stay informed about recent college activities
            </p>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

            <div className={`min-w-0 rounded-2xl p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-1 ${glassCard}`}>
              <ActivityFeed
                darkMode={darkMode}
                activities={dashboardActivities}
                loading={isLoading}
                error={error}
              />
            </div>

            <div className={`min-w-0 rounded-2xl p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 hover:-translate-y-1 ${glassCard}`}>
              <RecentUpdates
                darkMode={darkMode}
                updates={dashboardUpdates}
                loading={isLoading}
                error={error}
              />
            </div>

          </div>

        </section>

      </div>
    </div>
  );
};

export default DashboardPage;
