import { Routes, Route, Navigate } from "react-router-dom";

// ── Auth Pages ──
import LoginPage from "./features/auth/LoginPage";
import RegisterPage from "./features/auth/RegisterPage";
import StudentLoginPage from "./features/auth/StudentLoginPage";
import StudentRegisterPage from "./features/auth/StudentRegisterPage";
import ForgotPasswordPage from "./features/auth/ForgotPasswordPage";
import ResetPasswordPage from "./features/auth/ResetPasswordPage";
import VerifyEmailPage from "./features/auth/VerifyEmailPage";

// ── Student Module ───────────────────────────────────────────────────────────
import { AuthProvider } from "./context/AuthContext";
import VerificationPage from "./features/student/pages/public/VerificationPage";
import StudentRoutes from "./features/student/routes/StudentRoutes";
import AdminRoute from "./features/admin/routes/AdminRoutes";
import mentorRoute from "./features/mentor/routes/MentorRoutes";
import collegeRoute from "./features/college/routes/AppRoutes";
import NotFoundPage from "./routes/NotFoundPage";
import CompanyRoute from "./features/company/routes/CompanyRoute";

import { ThemeProvider } from "./context/ThemeContext";

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Existing shared authentication remains unchanged. */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          {/* PRD SM-01 dedicated student Firebase auth entry points. */}
          <Route path="/student/login" element={<StudentLoginPage />} />
          <Route path="/student/register" element={<StudentRegisterPage />} />

          {mentorRoute}
          {AdminRoute}
          {StudentRoutes}
          {collegeRoute}
          {CompanyRoute}

          <Route path="/verify/:code" element={<VerificationPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
