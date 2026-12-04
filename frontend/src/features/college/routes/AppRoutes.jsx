import { Navigate, Route } from "react-router-dom";
import PrivateRoute from "../../../routes/PrivateRoute";
import RoleRoute from "../../../routes/RoleRoute";
import CollegeLayout from "../layouts/CollegeLayout";
import AnnouncementsPage from "../communication/pages/AnnouncementsPage";
import DashboardPage from "../dashboard/pages/DashboardPage";
import CollegeProfilePage from "../profile/pages/CollegeProfilePage";
import OrganizationProfile from "../profile/pages/AddCollegeProfile";
import StudentDatabasePage from "../students/pages/StudentDatabasePage";
import CollegeMentorManagementPage from "../mentors/pages/CollegeMentorManagementPage";
import ReportsPage from "../reports/pages/ReportsPage";
import StudentNominationPage from "../student-nomination/pages/StudentNominationPage";
import CompanyJobPostingsPage from "../company-job-postings/pages/CompanyJobPostingsPage";
import StudentProfilePage from "../student-profile/pages/StudentProfilePage";
import StudentPerformanceListPage from "../student-profile/pages/StudentPerformanceListPage";
import DepartmentsPage from "../departments/pages/DepartmentsPage";
import PlacementDrivesPage from "../placement-drives/pages/PlacementDrivesPage";
import AnalyticsDashboardPage from "../analytics/pages/AnalyticsDashboardPage";
import CollegeSettingsPage from "../pages/CollegeSettingsPage";
import CollegeHelpPage from "../pages/CollegeHelpPage";
import PlaceholderPage from "../pages/PlaceholderPage";
import RequestCommunicationPage from "../../requests/RequestCommunicationPage";

const collegeRoute = (
  <Route element={<PrivateRoute />}>
    <Route element={<RoleRoute allowedRoles={["college"]} />}>
      <Route path="college" element={<CollegeLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />

        {/* Profile */}
        <Route path="add-profile" element={<OrganizationProfile />} />
        <Route path="profile" element={<CollegeProfilePage />} />
        <Route path="update-profile" element={<OrganizationProfile />} />
        <Route path="update_profile" element={<OrganizationProfile />} />

        {/* Dashboard */}
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Departments */}
        <Route path="departments" element={<DepartmentsPage />} />

        {/* Students */}
        <Route path="student" element={<StudentDatabasePage />} />
        <Route path="mentors" element={<CollegeMentorManagementPage />} />
        <Route path="student-profile" element={<StudentPerformanceListPage />} />
        <Route path="student-profile/:id" element={<StudentProfilePage />} />
        <Route path="student-performance" element={<StudentPerformanceListPage />} />
        <Route path="student-performance/:id" element={<StudentProfilePage />} />
        <Route path="student_performance" element={<StudentPerformanceListPage />} />
        <Route path="student_performance/:id" element={<StudentProfilePage />} />
        <Route path="student performance" element={<StudentPerformanceListPage />} />
        <Route path="student performance/:id" element={<StudentProfilePage />} />

        {/* Student Nomination */}
        <Route
          path="student-nomination"
          element={<StudentNominationPage />}
        />
        <Route
          path="student%20nomination"
          element={<StudentNominationPage />}
        />
        <Route
          path="student nomination"
          element={<StudentNominationPage />}
        />
        <Route
          path="student_nomination"
          element={<StudentNominationPage />}
        />
        <Route
          path="nominations"
          element={<StudentNominationPage />}
        />

        {/* Companies */}
        <Route
          path="company-job-postings"
          element={<CompanyJobPostingsPage />}
        />
        <Route
          path="companies"
          element={<CompanyJobPostingsPage />}
        />

        {/* Announcements */}
        <Route
          path="announcements"
          element={<AnnouncementsPage />}
        />

        {/* Placement Drives */}
        <Route
          path="drives"
          element={<PlacementDrivesPage />}
        />
        <Route
          path="placement-drives"
          element={<PlacementDrivesPage />}
        />

        {/* Reports & Analytics */}
        <Route path="reports" element={<ReportsPage />} />
        <Route path="analytics" element={<AnalyticsDashboardPage />} />
        <Route path="requests" element={<RequestCommunicationPage />} />

        {/* Settings & Help */}
        <Route path="settings" element={<CollegeSettingsPage />} />
        <Route path="help" element={<CollegeHelpPage />} />

        {/* Fallback */}
        <Route path="*" element={<PlaceholderPage />} />
      </Route>
    </Route>
  </Route>
);

export default collegeRoute;