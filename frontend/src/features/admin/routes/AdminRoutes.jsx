import { Route } from "react-router-dom";
import AdminLayout from "../adminLayout";
import AdminDashboard from "../adminDashboard/AdminDashboard";
import CompanyManagement from "../pages/CompanyManagement";
import CollegeManagement from "../pages/CollegeManagement";
import StudentDetail from "../pages/StudentDetail";
import CollegeDetail from "../pages/CollegeDetail";
import StudentManagement from "../pages/StudentManagement";
import MentorManagement from "../pages/MentorManagement";
import MentorDetail from "../pages/MentorDetail";
import TrainingManagement from "../pages/TrainingManagement";
import DriveManagement from "../pages/DriveManagement";
import DriveDetail from "../pages/DriveDetail";
import AdminNotifications from "../adminNotifications/AdminNotifications";
import DisputeManagement from "../pages/DisputeManagement";
import DisputeDetail from "../pages/DisputeDetail";
import AssessmentManagement from "../pages/AssessmentManagement";
import AssessmentDetail from "../pages/AssessmentDetail";
import QuestionFormPage from "../components/QuestionFormPage";
import AssignAssessment from "../components/AssignAssessmentModal";
import TrainingProgramDetail from "../pages/TrainingProgramDetail";
import AdminProfile from "../pages/AdminProfile";
import PrivateRoute from "../../../routes/PrivateRoute";
import RoleRoute from "../../../routes/RoleRoute";
import CompanyDetail from "../pages/CompanyDetail";
import ActiveDrives from "../pages/ActiveDrives";
import CompanyRankings from "../pages/CompanyRankings";
import RequestCommunicationPage from "../../requests/RequestCommunicationPage";
import EmailManagementPage from "../../email/EmailManagementPage";

const AdminRoute = (
  <Route element={<PrivateRoute />}>
    <Route element={<RoleRoute allowedRoles={["admin"]} />}>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path='profile' element={<AdminProfile />} />
        <Route path='companies' element={<CompanyManagement />} />
        <Route path="companies/rankings" element={<CompanyRankings />} />
        <Route path="companies/:id" element={<CompanyDetail />} />
        <Route path="companies/active-drives" element={<ActiveDrives />} />
        <Route path='colleges' element={<CollegeManagement />} />
        <Route path='colleges/:id' element={<CollegeDetail />} />
        <Route path='students' element={<StudentManagement />} />
        <Route path='students/:id' element={<StudentDetail />} />
        <Route path='mentors' element={<MentorManagement />} />
        <Route path='mentors/:id' element={<MentorDetail />} />
        {/* Assessments */}
        <Route path='assessments' element={<AssessmentManagement />} />
        <Route path='assesments' element={<AssessmentManagement />} />
        <Route path='assessments/:id' element={<AssessmentDetail />} />
        <Route path='assesments/:id' element={<AssessmentDetail />} />
        <Route path='assessments/:id/questions' element={<QuestionFormPage />} />
        <Route path='assesments/:id/questions' element={<QuestionFormPage />} />
        <Route path='assessments/:id/assign' element={<AssignAssessment />} />
        <Route path='assesments/:id/assign' element={<AssignAssessment />} />
        {/* Training */}
        <Route path='training' element={<TrainingManagement />} />
        <Route path='training/:id' element={<TrainingProgramDetail />} />
        {/* Drives */}
        <Route path='drives' element={<DriveManagement />} />
        <Route path='drives/:id' element={<DriveDetail />} />
        {/* Communications */}
        <Route path='notification' element={<AdminNotifications />} />
        <Route path='notifications' element={<AdminNotifications />} />
        <Route path='requests' element={<RequestCommunicationPage />} />
        <Route path='email' element={<EmailManagementPage actorRole="admin" />} />
        <Route path='disputes' element={<DisputeManagement />} />
        <Route path='disputes/:id' element={<DisputeDetail />} />
      </Route>
    </Route>
  </Route>
);

export default AdminRoute;
