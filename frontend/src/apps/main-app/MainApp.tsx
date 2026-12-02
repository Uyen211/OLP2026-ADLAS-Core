// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import { authService } from "../../services/authService";
import { useAuthStore } from "../../stores/authStore";
import { TutorWidget } from "./components/TutorWidget";
import { ToastContainer } from "./components/Toast";

const ForgotPasswordPage = React.lazy(() =>
  import("./pages/auth/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage }))
);
const LoginPage = React.lazy(() =>
  import("./pages/auth/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = React.lazy(() =>
  import("./pages/auth/RegisterPage").then((m) => ({ default: m.RegisterPage }))
);
const MfaVerifyPage = React.lazy(() =>
  import("./pages/auth/MfaVerifyPage").then((m) => ({ default: m.MfaVerifyPage }))
);
const ResetPasswordPage = React.lazy(() =>
  import("./pages/auth/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage }))
);
const ProfileSettingsPage = React.lazy(() =>
  import("./pages/auth/ProfileSettingsPage").then((m) => ({ default: m.ProfileSettingsPage }))
);

const CourseListPage = React.lazy(() =>
  import("./pages/course/CourseListPage").then((m) => ({ default: m.CourseListPage }))
);
const CourseDetailPage = React.lazy(() =>
  import("./pages/course/CourseDetailPage").then((m) => ({ default: m.CourseDetailPage }))
);
const StudentRosterPage = React.lazy(() =>
  import("./pages/course/StudentRosterPage").then((m) => ({ default: m.StudentRosterPage }))
);
const AttendancePage = React.lazy(() =>
  import("./pages/course/AttendancePage").then((m) => ({ default: m.AttendancePage }))
);

const AssignmentDetailPage = React.lazy(() =>
  import("./pages/assessment/AssignmentDetailPage").then((m) => ({ default: m.AssignmentDetailPage }))
);
const RubricBuilderPage = React.lazy(() =>
  import("./pages/assessment/RubricBuilderPage").then((m) => ({ default: m.RubricBuilderPage }))
);
const VivaSandboxPage = React.lazy(() =>
  import("./pages/assessment/VivaSandboxPage").then((m) => ({ default: m.VivaSandboxPage }))
);
const SpeedGraderPage = React.lazy(() =>
  import("./pages/assessment/SpeedGraderPage").then((m) => ({ default: m.SpeedGraderPage }))
);
const ProjectGroupWorkspacePage = React.lazy(() =>
  import("../../features/tv3/assessment/pages/ProjectGroupWorkspacePage").then((m) => ({
    default: m.ProjectGroupWorkspacePage,
  }))
);
const PeerReviewPage = React.lazy(() =>
  import("../../features/tv3/assessment/pages/PeerReviewPage").then((m) => ({
    default: m.PeerReviewPage,
  }))
);

const ExamManagementPage = React.lazy(() =>
  import("./pages/examination/ExamManagementPage").then((m) => ({ default: m.ExamManagementPage }))
);
const QuestionBankPage = React.lazy(() =>
  import("../../features/tv3/examination/pages/QuestionBankPage").then((m) => ({
    default: m.QuestionBankPage,
  }))
);
const ExamTakingPage = React.lazy(() =>
  import("./pages/examination/ExamTakingPage").then((m) => ({ default: m.ExamTakingPage }))
);
const ExamResultPage = React.lazy(() =>
  import("./pages/examination/ExamResultPage").then((m) => ({ default: m.ExamResultPage }))
);

const GradebookPage = React.lazy(() =>
  import("./pages/gradebook/GradebookPage").then((m) => ({ default: m.GradebookPage }))
);
const MyGradesPage = React.lazy(() =>
  import("./pages/gradebook/MyGradesPage").then((m) => ({ default: m.MyGradesPage }))
);
const GradeReportPage = React.lazy(() =>
  import("./pages/reports/GradeReportPage").then((m) => ({ default: m.GradeReportPage }))
);
const ClassHeatmapPage = React.lazy(() =>
  import("./pages/analytics/ClassHeatmapPage").then((m) => ({ default: m.ClassHeatmapPage }))
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (!accessToken) {
    const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
    return <Navigate to={`/login?redirect=${returnUrl}`} replace />;
  }
  return <>{children}</>;
};

export const MainApp: React.FC = () => {
  const { accessToken, me, setMe, clearSession } = useAuthStore();

  useEffect(() => {
    if (!accessToken || me) return;
    authService
      .getMe()
      .then((profile) => setMe(profile))
      .catch(() => {
        if (!useAuthStore.getState().accessToken) {
          clearSession();
        }
      });
  }, [accessToken, me, setMe, clearSession]);

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236]">
      <ToastContainer />
      <TutorWidget />
      <React.Suspense fallback={null}>
      <Routes>
          <Route path="/register" element={<RegisterPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/mfa-verify" element={<MfaVerifyPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route path="/profile" element={<ProtectedRoute><ProfileSettingsPage /></ProtectedRoute>} />
          <Route path="/courses" element={<ProtectedRoute><CourseListPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId" element={<ProtectedRoute><CourseDetailPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/assignments" element={<ProtectedRoute><CourseDetailPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/materials" element={<ProtectedRoute><CourseDetailPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/roster" element={<ProtectedRoute><StudentRosterPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />

          <Route path="/courses/:courseId/assignments/:assignmentId" element={<ProtectedRoute><AssignmentDetailPage /></ProtectedRoute>} />
          <Route path="/assignments/:assignmentId" element={<ProtectedRoute><AssignmentDetailPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/assignments/:assignmentId/groups" element={<ProtectedRoute><ProjectGroupWorkspacePage /></ProtectedRoute>} />
          <Route path="/assignments/:assignmentId/groups" element={<ProtectedRoute><ProjectGroupWorkspacePage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/assignments/:assignmentId/peer-review" element={<ProtectedRoute><PeerReviewPage /></ProtectedRoute>} />
          <Route path="/assignments/:assignmentId/peer-review" element={<ProtectedRoute><PeerReviewPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/assignments/:assignmentId/rubric" element={<ProtectedRoute><RubricBuilderPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/assignments/:assignmentId/speedgrader" element={<ProtectedRoute><SpeedGraderPage /></ProtectedRoute>} />

          <Route path="/viva/:submissionId" element={<ProtectedRoute><VivaSandboxPage /></ProtectedRoute>} />

          <Route path="/courses/:courseId/exams" element={<ProtectedRoute><ExamManagementPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/question-bank" element={<ProtectedRoute><QuestionBankPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/exams/:quizId/take" element={<ProtectedRoute><ExamTakingPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/exams/:quizId/take-strict" element={<ProtectedRoute><ExamTakingPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/exams/:quizId/result" element={<ProtectedRoute><ExamResultPage /></ProtectedRoute>} />

          <Route path="/courses/:courseId/gradebook" element={<ProtectedRoute><GradebookPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/my-grades" element={<ProtectedRoute><MyGradesPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/grades" element={<ProtectedRoute><MyGradesPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/reports" element={<ProtectedRoute><GradeReportPage /></ProtectedRoute>} />
          <Route path="/courses/:courseId/heatmap" element={<ProtectedRoute><ClassHeatmapPage /></ProtectedRoute>} />

          <Route
            path="*"
            element={accessToken ? <Navigate to="/courses" replace /> : <Navigate to="/login" replace />}
          />
        </Routes>
      </React.Suspense>
    </div>
  );
};
