
import "./../styles/companyDashboard.css";
import { useCompanyDashboard } from "../hooks/useCompanyDashboard";

import ActivityFeed from "../components/ActivityFeed";
import QuickActions from "../components/QuickActions";
import CompanyStatsRow from "../components/CompanyStatsRow";
import CandidateFunnelChart from "../components/CandidateFunnelChart";
import CollegeParticipationTable from "../components/CollegeParticipationTable";

const CompanyDashboard = () => {
  const {
    stats,
    funnelData,
    collegeStats,
    activities,
    loading,
    error,
  } = useCompanyDashboard();

  if (loading) {
    return (
      <div className="dashboard-loading" role="status" aria-live="polite">
        <div className="dashboard-spinner" />
        <p>Loading dashboard data...</p>
      </div>
    );
  }

  return (
    <div className="company-dashboard">
      {/* Dashboard Header */}
      <header className="dashboard-header">
        <div className="dashboard-header-content">
          <h1>Dashboard</h1>
          <p>
            Welcome back! Here's what's happening with your recruitment.
          </p>
        </div>
      </header>

      {/* Error Message */}
      {error && (
        <div className="dashboard-error" role="alert">
          {error}
        </div>
      )}

      {/* Statistics */}
      <section
        className="dashboard-stats-section"
        aria-label="Recruitment statistics"
      >
        <CompanyStatsRow stats={stats} />
      </section>

      {/* Recruitment Insights */}
      <section className="dashboard-grid" aria-label="Recruitment insights">
        <div className="dashboard-panel funnel-panel">
          <CandidateFunnelChart data={funnelData} />
        </div>

        <div className="dashboard-panel college-panel">
          <CollegeParticipationTable data={collegeStats} />
        </div>
      </section>

      {/* Activity and Quick Actions */}
      <section className="dashboard-bottom-grid">
        <div className="dashboard-panel activity-panel">
          <ActivityFeed activities={activities} />
        </div>

        <div className="dashboard-panel actions-panel">
          <QuickActions />
        </div>
      </section>
    </div>
  );
};

export default CompanyDashboard;
