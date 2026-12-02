// import { useState, useMemo } from "react";
// import { useOutletContext } from "react-router-dom";
// import {
//   Plus,
//   Search,
//   Megaphone,
//   CheckCircle2,
//   FileEdit,
// } from "lucide-react";

// import { useAnnouncements } from "../hooks/useAnnouncements";
// import AnnouncementCard from "../components/announcements/AnnouncementCard";
// import AnnouncementDetails from "../components/announcements/AnnouncementDetails";
// import AnnouncementForm from "../components/forms/AnnouncementForm";
// import EditAnnouncementForm from "../components/forms/EditAnnouncementForm";

// const AnnouncementsPage = () => {
//   const outletContext = useOutletContext() || {};
//   const darkMode = outletContext.darkMode || false;

//   const {
//     announcements = [],
//     loading,
//     error,
//     addAnnouncement,
//     editAnnouncement,
//     removeAnnouncement,
//     publish,
//     unpublish,
//   } = useAnnouncements();

//   const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
//   const [showCreateForm, setShowCreateForm] = useState(false);
//   const [showEditForm, setShowEditForm] = useState(false);
//   const [activeTab, setActiveTab] = useState("published"); // "published" | "draft"
//   const [search, setSearch] = useState("");

//   // Statistics calculation
//   const stats = useMemo(() => {
//     const total = announcements.length;
//     const published = announcements.filter((a) => a.status === "Published").length;
//     const draft = announcements.filter((a) => a.status === "Draft").length;
//     return { total, published, draft };
//   }, [announcements]);

//   // Filter announcements by search and active tab
//   const filteredAnnouncements = useMemo(() => {
//     return announcements
//       .filter((a) => (activeTab === "published" ? a.status === "Published" : a.status === "Draft"))
//       .filter((a) => a.title.toLowerCase().includes(search.toLowerCase()));
//   }, [announcements, activeTab, search]);

//   if (showCreateForm) {
//     return (
//       <AnnouncementForm
//         onSubmit={async (data) => {
//           await addAnnouncement(data);
//           setShowCreateForm(false);
//         }}
//         onCancel={() => setShowCreateForm(false)}
//       />
//     );
//   }

//   if (showEditForm) {
//     return (
//       <EditAnnouncementForm
//         announcement={selectedAnnouncement}
//         onUpdate={async (data) => {
//           await editAnnouncement(selectedAnnouncement.id, data);
//           setShowEditForm(false);
//         }}
//         onCancel={() => setShowEditForm(false)}
//       />
//     );
//   }

//   return (
//     <div className="space-y-6 p-6 max-w-7xl mx-auto">
//       {/* Header */}
//       <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
//         <div>
//           <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
//             Communication & Announcements
//           </h1>
//           <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
//             Manage, publish, and schedule college placement notices.
//           </p>
//         </div>

//         <button
//           onClick={() => setShowCreateForm(true)}
//           className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition-all"
//         >
//           <Plus size={18} /> New Announcement
//         </button>
//       </div>

//       {error && (
//         <div className="rounded-xl bg-red-100 p-4 text-sm text-red-700 border border-red-200">
//           {error}
//         </div>
//       )}

//       {/* KPI Stats Grid */}
//       <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//         <div className={`p-5 rounded-2xl border flex items-center gap-4 ${darkMode ? "border-slate-800 bg-[#151D30]" : "border-slate-200 bg-white shadow-sm"}`}>
//           <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
//             <Megaphone size={22} />
//           </div>
//           <div>
//             <p className="text-xs font-semibold uppercase text-slate-400">Total Notices</p>
//             <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{stats.total}</p>
//           </div>
//         </div>

//         <div className={`p-5 rounded-2xl border flex items-center gap-4 ${darkMode ? "border-slate-800 bg-[#151D30]" : "border-slate-200 bg-white shadow-sm"}`}>
//           <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
//             <CheckCircle2 size={22} />
//           </div>
//           <div>
//             <p className="text-xs font-semibold uppercase text-slate-400">Published</p>
//             <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{stats.published}</p>
//           </div>
//         </div>

//         <div className={`p-5 rounded-2xl border flex items-center gap-4 ${darkMode ? "border-slate-800 bg-[#151D30]" : "border-slate-200 bg-white shadow-sm"}`}>
//           <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
//             <FileEdit size={22} />
//           </div>
//           <div>
//             <p className="text-xs font-semibold uppercase text-slate-400">Drafts</p>
//             <p className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{stats.draft}</p>
//           </div>
//         </div>
//       </div>

//       {/* Controls Bar: Search & Tabs */}
//       <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
//         <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/50 w-full sm:w-auto">
//           <button
//             onClick={() => setActiveTab("published")}
//             className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
//               activeTab === "published"
//                 ? "bg-white dark:bg-[#151D30] text-blue-600 dark:text-blue-400 shadow-sm"
//                 : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
//             }`}
//           >
//             Published ({stats.published})
//           </button>
//           <button
//             onClick={() => setActiveTab("draft")}
//             className={`flex-1 sm:flex-none px-4 py-1.5 text-xs font-semibold rounded-lg transition-all ${
//               activeTab === "draft"
//                 ? "bg-white dark:bg-[#151D30] text-blue-600 dark:text-blue-400 shadow-sm"
//                 : "text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
//             }`}
//           >
//             Drafts ({stats.draft})
//           </button>
//         </div>

//         <div className="relative w-full sm:w-72">
//           <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
//           <input
//             type="text"
//             placeholder="Search announcements..."
//             value={search}
//             onChange={(e) => setSearch(e.target.value)}
//             className={`w-full pl-9 pr-4 py-2 text-xs rounded-xl border focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
//               darkMode ? "bg-[#151D30] border-slate-800 text-slate-100" : "bg-white border-slate-200 text-slate-900 shadow-sm"
//             }`}
//           />
//         </div>
//       </div>

//       {/* Main Grid View */}
//       {loading ? (
//         <div className="p-12 text-center text-slate-400">Loading announcements...</div>
//       ) : (
//         <AnnouncementCard
//           announcements={filteredAnnouncements}
//           onView={(a) => setSelectedAnnouncement(a)}
//           onEdit={(a) => {
//             setSelectedAnnouncement(a);
//             setShowEditForm(true);
//           }}
//           onDelete={(a) => removeAnnouncement(a.id)}
//           onPublish={(a) => publish(a.id)}
//           onUnpublish={(a) => unpublish(a.id)}
//         />
//       )}

//       {/* Details Drawer */}
//       <AnnouncementDetails
//         announcement={selectedAnnouncement}
//         isOpen={selectedAnnouncement !== null && !showEditForm}
//         onClose={() => setSelectedAnnouncement(null)}
//       />
//     </div>
//   );
// };

// export default AnnouncementsPage;



import { useState, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  Plus,
  Search,
  Megaphone,
  CheckCircle2,
  FileEdit,
  Bell,
  ArrowUpRight,
  FileText,
  Sparkles,
  X,
} from "lucide-react";

import { useAnnouncements } from "../hooks/useAnnouncements";
import AnnouncementCard from "../components/announcements/AnnouncementCard";
import AnnouncementDetails from "../components/announcements/AnnouncementDetails";
import AnnouncementForm from "../components/forms/AnnouncementForm";
import EditAnnouncementForm from "../components/forms/EditAnnouncementForm";

const AnnouncementsPage = () => {
  const outletContext = useOutletContext() || {};
  const darkMode = outletContext.darkMode || false;

  const {
    announcements = [],
    loading,
    error,
    addAnnouncement,
    editAnnouncement,
    removeAnnouncement,
    publish,
    unpublish,
  } = useAnnouncements();

  const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [activeTab, setActiveTab] = useState("published");
  const [search, setSearch] = useState("");

  const isDark = darkMode;

  const stats = useMemo(() => {
    const published = announcements.filter(
      (a) => a.status?.toLowerCase() === "published"
    ).length;

    const draft = announcements.filter(
      (a) => a.status?.toLowerCase() === "draft"
    ).length;

    return {
      total: announcements.length,
      published,
      draft,
    };
  }, [announcements]);

  const filteredAnnouncements = useMemo(() => {
    return announcements
      .filter((a) =>
        activeTab === "published"
          ? a.status?.toLowerCase() === "published"
          : a.status?.toLowerCase() === "draft"
      )
      .filter((a) =>
        a.title?.toLowerCase().includes(search.toLowerCase())
      );
  }, [announcements, activeTab, search]);

  const cardStyle = isDark
    ? "bg-[#151d30] border-slate-800"
    : "bg-white border-slate-200";

  const mutedText = isDark
    ? "text-slate-400"
    : "text-slate-500";

  const headingText = isDark
    ? "text-white"
    : "text-slate-900";

  if (showCreateForm) {
    return (
      <AnnouncementForm
        onSubmit={async (data) => {
          await addAnnouncement(data);
          setShowCreateForm(false);
        }}
        onCancel={() => setShowCreateForm(false)}
      />
    );
  }

  if (showEditForm) {
    return (
      <EditAnnouncementForm
        announcement={selectedAnnouncement}
        onUpdate={async (data) => {
          await editAnnouncement(selectedAnnouncement.id, data);
          setShowEditForm(false);
        }}
        onCancel={() => setShowEditForm(false)}
      />
    );
  }

  const statCards = [
    {
      title: "Total Announcements",
      value: stats.total,
      subtitle: "All college announcements",
      icon: Megaphone,
      iconBg: isDark ? "bg-blue-500/10" : "bg-blue-50",
      iconColor: "text-blue-500",
      accent: "border-l-blue-500",
    },
    {
      title: "Published",
      value: stats.published,
      subtitle: "Visible to your audience",
      icon: CheckCircle2,
      iconBg: isDark ? "bg-emerald-500/10" : "bg-emerald-50",
      iconColor: "text-emerald-500",
      accent: "border-l-emerald-500",
    },
    {
      title: "Drafts",
      value: stats.draft,
      subtitle: "Saved for later publishing",
      icon: FileEdit,
      iconBg: isDark ? "bg-amber-500/10" : "bg-amber-50",
      iconColor: "text-amber-500",
      accent: "border-l-amber-500",
    },
  ];

  return (
    <div
      className={`min-h-screen p-4 sm:p-6 lg:p-8 transition-colors duration-300 ${
        isDark ? "bg-[#0b1220]" : "bg-[#f8fafc]"
      }`}
    >
      <div className="max-w-7xl mx-auto space-y-7">

        {/* PAGE HEADER */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">

          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center justify-center h-9 w-9 rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
                <Megaphone size={19} />
              </div>

              <span className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
                College Communication
              </span>
            </div>

            <h1 className={`text-2xl sm:text-3xl font-bold tracking-tight ${headingText}`}>
              Announcements
            </h1>

            <p className={`text-sm sm:text-base ${mutedText}`}>
              Create, manage and publish important college updates.
            </p>
          </div>

          <button
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition-all duration-200 hover:-translate-y-0.5"
          >
            <Plus size={19} />
            Create Announcement
          </button>
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <Bell size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* STATISTICS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {statCards.map((stat) => {
            const Icon = stat.icon;

            return (
              <div
                key={stat.title}
                className={`relative overflow-hidden rounded-2xl border border-l-4 ${stat.accent} p-5 shadow-sm transition-all duration-200 hover:shadow-md ${cardStyle}`}
              >
                <div className="flex items-start justify-between">
                  <div className="space-y-3">
                    <p className={`text-sm font-medium ${mutedText}`}>
                      {stat.title}
                    </p>

                    <h2 className={`text-3xl font-bold tracking-tight ${headingText}`}>
                      {stat.value}
                    </h2>

                    <p className={`text-xs ${mutedText}`}>
                      {stat.subtitle}
                    </p>
                  </div>

                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${stat.iconBg} ${stat.iconColor}`}>
                    <Icon size={23} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* ANNOUNCEMENTS MANAGEMENT */}
        <div className={`overflow-hidden rounded-2xl border shadow-sm ${cardStyle}`}>

          {/* SECTION HEADER */}
          <div className={`flex flex-col gap-2 border-b px-5 py-5 sm:px-6 ${
            isDark ? "border-slate-800" : "border-slate-100"
          }`}>
            <div className="flex items-center gap-2">
              <FileText size={19} className="text-blue-500" />
              <h2 className={`text-lg font-bold ${headingText}`}>
                Manage Announcements
              </h2>
            </div>

            <p className={`text-sm ${mutedText}`}>
              View and manage your published announcements and saved drafts.
            </p>
          </div>

          {/* FILTERS */}
          <div className="flex flex-col gap-4 px-5 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">

            {/* TABS */}
            <div className={`inline-flex w-full sm:w-fit rounded-xl p-1 ${
              isDark ? "bg-[#0b1220]" : "bg-slate-100"
            }`}>
              <button
                onClick={() => setActiveTab("published")}
                className={`flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
                  activeTab === "published"
                    ? isDark
                      ? "bg-[#1e293b] text-emerald-400 shadow-sm"
                      : "bg-white text-emerald-700 shadow-sm"
                    : mutedText
                }`}
              >
                <CheckCircle2 size={16} />
                Published
                <span className={`rounded-md px-2 py-0.5 text-xs ${
                  activeTab === "published"
                    ? "bg-emerald-500/10"
                    : isDark ? "bg-slate-800" : "bg-slate-200"
                }`}>
                  {stats.published}
                </span>
              </button>

              <button
                onClick={() => setActiveTab("draft")}
                className={`flex flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-all ${
                  activeTab === "draft"
                    ? isDark
                      ? "bg-[#1e293b] text-amber-400 shadow-sm"
                      : "bg-white text-amber-700 shadow-sm"
                    : mutedText
                }`}
              >
                <FileEdit size={16} />
                Drafts
                <span className={`rounded-md px-2 py-0.5 text-xs ${
                  activeTab === "draft"
                    ? "bg-amber-500/10"
                    : isDark ? "bg-slate-800" : "bg-slate-200"
                }`}>
                  {stats.draft}
                </span>
              </button>
            </div>

            {/* SEARCH */}
            <div className="relative w-full lg:max-w-sm">
              <Search
                size={18}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="text"
                placeholder="Search announcements..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`w-full rounded-xl border py-3 pl-10 pr-10 text-sm outline-none transition-all focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 ${
                  isDark
                    ? "border-slate-700 bg-[#0b1220] text-white placeholder:text-slate-500"
                    : "border-slate-200 bg-white text-slate-900 placeholder:text-slate-400"
                }`}
              />

              {search && (
                <button
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* CONTENT */}
          <div className={`border-t px-5 py-6 sm:px-6 ${
            isDark ? "border-slate-800" : "border-slate-100"
          }`}>

            {/* CONTENT HEADING */}
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h3 className={`text-base font-bold ${headingText}`}>
                  {activeTab === "published"
                    ? "Published Announcements"
                    : "Saved Drafts"}
                </h3>

                <p className={`mt-1 text-xs ${mutedText}`}>
                  {filteredAnnouncements.length}{" "}
                  {filteredAnnouncements.length === 1
                    ? "announcement"
                    : "announcements"}{" "}
                  found
                </p>
              </div>

              <div className={`hidden sm:flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${
                isDark
                  ? "bg-slate-800 text-slate-300"
                  : "bg-slate-50 text-slate-500"
              }`}>
                <Sparkles size={14} className="text-blue-500" />
                {activeTab === "published" ? "Live updates" : "Work in progress"}
              </div>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-16">
                <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
                <p className={`mt-4 text-sm ${mutedText}`}>
                  Loading announcements...
                </p>
              </div>
            ) : filteredAnnouncements.length === 0 ? (
              <div className={`flex flex-col items-center justify-center rounded-xl border border-dashed py-14 px-5 text-center ${
                isDark
                  ? "border-slate-700 bg-slate-900/30"
                  : "border-slate-200 bg-slate-50/70"
              }`}>
                <div className={`mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
                  isDark ? "bg-slate-800" : "bg-blue-50"
                }`}>
                  {activeTab === "published" ? (
                    <Megaphone size={25} className="text-blue-500" />
                  ) : (
                    <FileEdit size={25} className="text-amber-500" />
                  )}
                </div>

                <h3 className={`text-base font-bold ${headingText}`}>
                  {search
                    ? "No matching announcements"
                    : activeTab === "published"
                      ? "No published announcements yet"
                      : "No saved drafts"}
                </h3>

                <p className={`mt-2 max-w-sm text-sm ${mutedText}`}>
                  {search
                    ? "Try another search term to find an announcement."
                    : activeTab === "published"
                      ? "Create an announcement and publish it to share important college updates."
                      : "Announcements saved as drafts will appear here until you publish them."}
                </p>

                {!search && activeTab === "published" && (
                  <button
                    onClick={() => setShowCreateForm(true)}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Plus size={17} />
                    Create Announcement
                  </button>
                )}
              </div>
            ) : (
              <AnnouncementCard
                announcements={filteredAnnouncements}
                onView={(a) => setSelectedAnnouncement(a)}
                onEdit={(a) => {
                  setSelectedAnnouncement(a);
                  setShowEditForm(true);
                }}
                onDelete={(a) => removeAnnouncement(a.id)}
                onPublish={(a) => publish(a.id)}
                onUnpublish={(a) => unpublish(a.id)}
              />
            )}
          </div>
        </div>

        {/* FOOTER INFORMATION */}
        <div className={`flex items-center justify-center gap-2 py-2 text-xs ${mutedText}`}>
          <ArrowUpRight size={14} />
          Keep your college community informed with timely announcements.
        </div>

      </div>

      {/* DETAILS DRAWER */}
      <AnnouncementDetails
        announcement={selectedAnnouncement}
        isOpen={selectedAnnouncement !== null && !showEditForm}
        onClose={() => setSelectedAnnouncement(null)}
      />
    </div>
  );
};

export default AnnouncementsPage;
