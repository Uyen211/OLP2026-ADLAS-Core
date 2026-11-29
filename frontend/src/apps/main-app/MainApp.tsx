/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "@fontsource/dm-sans/600.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/roboto/400.css";
import "@fontsource/roboto/500.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./theme/minimax.css";

import { authService } from "../../services/authService";
import { useAuthStore } from "../../stores/authStore";
import { ToastContainer } from "./components/Toast";
const ForgotPasswordPage = React.lazy(() => import("./pages/auth/ForgotPasswordPage").then((module) => ({ default: module.ForgotPasswordPage })));
const LoginPage = React.lazy(() => import("./pages/auth/LoginPage").then((module) => ({ default: module.LoginPage })));
const ProfileSettingsPage = React.lazy(() => import("./pages/auth/ProfileSettingsPage").then((module) => ({ default: module.ProfileSettingsPage })));
const RegisterPage = React.lazy(() => import("../../features/tv3/auth/pages/RegisterPage").then((module) => ({ default: module.RegisterPage })));
const ProjectGroupWorkspacePage = React.lazy(() => import("../../features/tv3/assessment/pages/ProjectGroupWorkspacePage").then((module) => ({ default: module.ProjectGroupWorkspacePage })));
const PeerReviewPage = React.lazy(() => import("../../features/tv3/assessment/pages/PeerReviewPage").then((module) => ({ default: module.PeerReviewPage })));
const QuestionBankPage = React.lazy(() => import("../../features/tv3/examination/pages/QuestionBankPage").then((module) => ({ default: module.QuestionBankPage })));
const MfaVerifyPage = React.lazy(() => import("./pages/auth/MfaVerifyPage").then((module) => ({ default: module.MfaVerifyPage })));
const ResetPasswordPage = React.lazy(() => import("./pages/auth/ResetPasswordPage").then((module) => ({ default: module.ResetPasswordPage })));
const CourseDetailPage = React.lazy(() => import("./pages/course/CourseDetailPage").then((module) => ({ default: module.CourseDetailPage })));
const CourseListPage = React.lazy(() => import("./pages/course/CourseListPage").then((module) => ({ default: module.CourseListPage })));
const StudentRosterPage = React.lazy(() => import("./pages/course/StudentRosterPage").then((module) => ({ default: module.StudentRosterPage })));
const AttendancePage = React.lazy(() => import("./pages/course/AttendancePage").then((module) => ({ default: module.AttendancePage })));
const AssignmentDetailPage = React.lazy(() => import("./pages/assessment/AssignmentDetailPage").then((module) => ({ default: module.AssignmentDetailPage })));
const RubricBuilderPage = React.lazy(() => import("./pages/assessment/RubricBuilderPage").then((module) => ({ default: module.RubricBuilderPage })));
const VivaSandboxPage = React.lazy(() => import("./pages/assessment/VivaSandboxPage").then((module) => ({ default: module.VivaSandboxPage })));
const ExamManagementPage = React.lazy(() => import("./pages/examination/ExamManagementPage").then((module) => ({ default: module.ExamManagementPage })));
const ExamResultPage = React.lazy(() => import("./pages/examination/ExamResultPage").then((module) => ({ default: module.ExamResultPage })));
const ExamTakingPage = React.lazy(() => import("./pages/examination/ExamTakingPage").then((module) => ({ default: module.ExamTakingPage })));
const GradeReportPage = React.lazy(() => import("./pages/reports/GradeReportPage").then((module) => ({ default: module.GradeReportPage })));
const GradebookPage = React.lazy(() => import("./pages/gradebook/GradebookPage").then((module) => ({ default: module.GradebookPage })));
const SpeedGraderPage = React.lazy(() => import("./pages/assessment/SpeedGraderPage").then((module) => ({ default: module.SpeedGraderPage })));
const MyGradesPage = React.lazy(() => import("./pages/gradebook/MyGradesPage").then((module) => ({ default: module.MyGradesPage })));
const GradebookUnlockAdminPage = React.lazy(() => import("./pages/gradebook/GradebookUnlockAdminPage").then((module) => ({ default: module.GradebookUnlockAdminPage })));

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const accessToken = useAuthStore((s) => s.accessToken);
  if (!accessToken) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

export const MainApp: React.FC = () => {
  const { accessToken, setMe, clearSession } = useAuthStore();

  useEffect(() => {
    if (!accessToken) return;
    authService
      .getMe()
      .then((profile) => setMe(profile))
      .catch(() => {
        // httpClient handles 401 refresh; if still invalid, clear session
        if (!useAuthStore.getState().accessToken) {
          clearSession();
        }
      });
  }, [accessToken, setMe, clearSession]);

  return (
    <div className="mm-root">
      <ToastContainer />
      <React.Suspense fallback={<div role="status" className="p-6 text-sm text-mm-text-secondary">Đang tải trang…</div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/mfa-verify" element={<MfaVerifyPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfileSettingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/courses"
          element={
            <ProtectedRoute>
              <CourseListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId"
          element={
            <ProtectedRoute>
              <CourseDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/roster"
          element={
            <ProtectedRoute>
              <StudentRosterPage />
            </ProtectedRoute>
          }
        />
        <Route path="/courses/:courseId/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
        <Route
          path="/courses/:courseId/assignments/:assignmentId"
          element={
            <ProtectedRoute>
              <AssignmentDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/assignments/:assignmentId/groups"
          element={
            <ProtectedRoute>
              <ProjectGroupWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/assignments/:assignmentId/groups"
          element={
            <ProtectedRoute>
              <ProjectGroupWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/assignments/:assignmentId/peer-review"
          element={
            <ProtectedRoute>
              <PeerReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/assignments/:assignmentId/peer-review"
          element={
            <ProtectedRoute>
              <PeerReviewPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/assignments/:assignmentId/rubric"
          element={
            <ProtectedRoute>
              <RubricBuilderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/assignments/:assignmentId/speedgrader"
          element={<ProtectedRoute><SpeedGraderPage /></ProtectedRoute>}
        />
        <Route
          path="/courses/:courseId/my-grades"
          element={<ProtectedRoute><MyGradesPage /></ProtectedRoute>}
        />
        <Route
          path="/admin"
          element={<ProtectedRoute><GradebookUnlockAdminPage /></ProtectedRoute>}
        />
        <Route
          path="/admin/gradebook-unlocks"
          element={<ProtectedRoute><GradebookUnlockAdminPage /></ProtectedRoute>}
        />
        <Route
          path="/courses/:courseId/reports"
          element={
            <ProtectedRoute>
              <GradeReportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/gradebook"
          element={
            <ProtectedRoute>
              <GradebookPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/grades"
          element={
            <ProtectedRoute>
              <GradeReportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/assignments/:assignmentId"
          element={
            <ProtectedRoute>
              <AssignmentDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/viva/:submissionId"
          element={
            <ProtectedRoute>
              <VivaSandboxPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/exams"
          element={
            <ProtectedRoute>
              <ExamManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/question-bank"
          element={
            <ProtectedRoute>
              <QuestionBankPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/exams/:quizId/take"
          element={
            <ProtectedRoute>
              <ExamTakingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/exams/:quizId/take-strict"
          element={
            <ProtectedRoute>
              <ExamTakingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/courses/:courseId/exams/:quizId/result"
          element={
            <ProtectedRoute>
              <ExamResultPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="*"
          element={
            accessToken ? (
              <Navigate to="/courses" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
      </React.Suspense>
    </div>
  );
};
