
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
      <div className="dashboard-loading">
        <div className="dashboard-spinner"></div>
        <p>Loading dashboard data...</p>
      </div>
    );
  }

  return (
    <main className="company-dashboard">

      {/* Dashboard Header */}
      <header className="dashboard-header">
        <div>
          <h1>Dashboard</h1>
          <p>
            Welcome back! Here's what's happening
            with your recruitment.
          </p>
        </div>
      </header>

      {/* Error Message */}
      {error && (
        <div className="dashboard-error">
          {error}
        </div>
      )}

      {/* Statistics */}
      <section className="dashboard-stats-section">
        <CompanyStatsRow stats={stats} />
      </section>

      {/* Charts and College Statistics */}
      <section className="dashboard-grid">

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

    </main>
  );
};

export default CompanyDashboard;
