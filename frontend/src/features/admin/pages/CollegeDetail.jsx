import useCollegeDetail from "../hooks/useCollegeDetail";
import CollegeStatusBadge from "../components/CollegeStatusBadge";
import CollegeStatsCard from "../components/CollegeStatsCard";
import CollegeActionButtons from "../components/CollegeActionButtons";
import { useNavigate, useOutletContext } from "react-router-dom";
import { getAdminTimezone } from "../utils/adminDateTime";

function CollegeDetail() {
    const { college, darkMode } = useOutletContext();
    const { college: collegeFromHook, loading, error, refreshCollege } = useCollegeDetail();
    const pageCollege = collegeFromHook || college;
    const navigate = useNavigate();

    if (loading && !pageCollege) {
        return (
            <div className={`p-12 flex flex-col items-center justify-center min-h-[300px] ${darkMode ? "text-slate-300" : "text-slate-600"}`}>
                <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-sm font-medium">Loading college details...</p>
            </div>
        );
    }

    if (error && !pageCollege) {
        return (
            <div className="p-6">
                <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/10 text-red-500 text-sm">
                    {error || "Failed to load college details"}
                </div>
            </div>
        );
    }

    if (!pageCollege) {
        return (
            <div className="p-6">
                College not found
            </div>
        );
    }

    const stats = pageCollege.stats || {
        totalStudentsEnrolled: pageCollege.studentStrength || 0,
        totalSelected: 0,
        activeDriveCount: 0,
        performanceRank: "-",
        participationRate: 0,
        selectionRate: 0,
    };

    return (
        <>
            <div className={`p-6 transition ${darkMode ? "bg-slate-950 text-white" : "bg-white text-slate-900"}`}>
                <h1 className={`text-3xl font-bold mb-4 ${darkMode ? "text-white" : "text-slate-900"}`}>
                    {pageCollege.name}
                </h1>

                <div className="flex items-center gap-4 mt-3 mb-4">
                    <CollegeStatusBadge
                        status={pageCollege.status}
                        collegeName={pageCollege.name}
                    />
                    <CollegeActionButtons
                        status={pageCollege.status}
                        collegeName={pageCollege.name}
                        collegeId={pageCollege.collegeId || pageCollege.id} refreshColleges={refreshCollege}
                    />
                </div>

                <div className={`rounded-2xl border shadow-sm p-6 space-y-4 transition ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
                    <p className={darkMode ? "text-slate-300" : "text-slate-700"}>
                        <strong>College ID:</strong>{" "}
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md font-mono text-xs font-semibold bg-orange-500/10 text-orange-500 border border-orange-500/20">
                            {pageCollege.profileCode || pageCollege.collegeCode || "Not Assigned"}
                        </span>
                    </p>
                    <p className={darkMode ? "text-slate-300" : "text-slate-700"}>
                        <strong>Email:</strong>
                        {" "}
                        {pageCollege.email}
                    </p>

                    <p className={darkMode ? "text-slate-300" : "text-slate-700"}>
                        <strong>Location:</strong>
                        {" "}
                        {pageCollege.location}
                    </p>

                    <p className={darkMode ? "text-slate-300" : "text-slate-700"}>
                        <strong>Students:</strong>
                        {" "}
                        {pageCollege.studentStrength}
                    </p>
                    {
                        pageCollege.status === "approved"
                        &&
                        pageCollege.verifiedAt
                        &&
                        <p>
                            <strong>
                                Verified:
                            </strong>
                            {" "}
                            {
                                new Date(
                                    pageCollege.verifiedAt
                                )
                                    .toLocaleDateString(undefined, { timeZone: getAdminTimezone() })
                            }
                        </p>
                    }

                    <div>
                        <strong>Departments:</strong>
                        <div className="flex gap-2 mt-2 flex-wrap">
                            {
                                pageCollege?.departments?.map(
                                    (dept, index) => (
                                        <span
                                            key={`${pageCollege.collegeId}-${index}`}
                                            className={`px-3 py-1 rounded-full text-xs font-semibold border ${darkMode ? "bg-orange-500/10 text-orange-400 border-orange-500/20" : "bg-orange-50 text-orange-700 border-orange-200"}`}
                                        >
                                            {dept}
                                        </span>
                                    )
                                )
                            }
                        </div>
                    </div>
                </div>
            </div>
            <div
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6"
            >
                <CollegeStatsCard
                    title="Total Enrolled"
                    value={
                        stats.totalStudentsEnrolled
                    }
                    darkMode={darkMode}
                />
                <CollegeStatsCard
                    title="Total Selected"
                    value={
                        stats.totalSelected ?? 0
                    }
                    darkMode={darkMode}
                />
                <CollegeStatsCard
                    title="Active Drives"
                    value={
                        stats.activeDriveCount
                    }
                    darkMode={darkMode}
                />
                <CollegeStatsCard
                    title="Performance Rank"
                    value={`#${stats.performanceRank}`}
                    darkMode={darkMode}
                />
            </div>
            <div className={`rounded-2xl border shadow-sm p-6 mt-6 space-y-6 transition ${darkMode ? "bg-[#242424] border-[#383838]" : "bg-white border-gray-100"}`}>
                {/* Participation */}
                <div>
                    <div className="flex justify-between mb-2">
                        <span>
                            Participation Rate
                        </span>
                        <span>
                            {stats.participationRate}%
                        </span>
                    </div>
                    <div className={`w-full rounded-full h-4 transition ${darkMode ? "bg-[#1E1E1E]" : "bg-gray-200"}`}>
                        <div className="bg-orange-500 h-4 rounded-full"
                            style={{
                                width:
                                    `${stats.participationRate}%`
                            }}
                        />
                    </div>
                </div>

                {/* Selection */}
                <div>
                    <div className="flex justify-between mb-2">
                        <span>
                            Selection Rate
                        </span>
                        <span>
                            {stats.selectionRate ?? 0}%
                        </span>
                    </div>
                    <div className={`w-full rounded-full h-4 transition ${darkMode ? "bg-[#1E1E1E]" : "bg-gray-200"}`}>
                        <div
                            className="bg-green-500 h-4 rounded-full"
                            style={{
                                width:
                                    `${stats.selectionRate}%`
                            }}
                        />
                    </div>
                </div>
            </div>

            {/* rejection/suspension */}
            {
                (
                    pageCollege.status === "rejected"
                    ||
                    pageCollege.status === "suspended"
                )
                &&
                <div className={`mt-6 p-4 rounded-lg border-l-4 transition
                                    ${pageCollege.status === "rejected"
                        ?
                        `${darkMode ? "bg-red-900 border-red-500 text-red-200" : "bg-red-200 border-red-500 text-red-700"}`
                        :
                        `${darkMode ? "bg-slate-800 border-slate-500 text-slate-200" : "bg-gray-200 border-gray-400 text-gray-700"}`
                    }
                                `} >
                    <h3 className="font-bold mb-2">
                        {
                            pageCollege.status === "rejected"
                                ?
                                "❌ Rejection Reason"
                                :
                                "⚠️ Suspension Reason"
                        }
                    </h3>
                    <p>
                        {
                            pageCollege.rejectionReason
                            ||
                            pageCollege.suspensionReason
                        }
                    </p>
                </div>
            }
            <div className="mt-6 flex">
                <button onClick={() => navigate("/admin/colleges")}
                    className="hidden"
                >
                    Back
                </button>
            </div>
        </>
    )
}

export default CollegeDetail;