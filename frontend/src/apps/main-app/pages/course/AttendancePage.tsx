// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Button, Modal } from "../../../../components/ui";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { AttendanceSessionListView } from "./components/AttendanceSessionListView";
import { AttendanceSessionLiveView } from "./components/AttendanceSessionLiveView";
import { AttendanceStudentView } from "./components/AttendanceStudentView";
import { useAttendanceData } from "./hooks/useAttendanceData";

export const AttendancePage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const data = useAttendanceData(courseId);

  return (
    <CourseWorkspaceLayout activeSegment="attendance">
      <div className="space-y-6">
        {data.error && (
          <div
            role="alert"
            className="rounded-[14px] border border-[#FECDD3] bg-[#FFF1F2]/92 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-[#9F1239] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-[#C83246]" aria-hidden="true" />
              <span>{data.error}</span>
            </div>
            <button
              type="button"
              onClick={() => data.setError("")}
              aria-label="Đóng thông báo lỗi"
              className="p-1 rounded-lg text-[#C83246] hover:bg-white/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {data.notice && (
          <div
            role="status"
            className="rounded-[14px] border border-[#A7F3D0] bg-[#ECFDF5]/92 backdrop-blur-md px-4 py-3 text-xs sm:text-sm text-[#1E5B42] flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2E7D5B]" aria-hidden="true" />
              <span>{data.notice}</span>
            </div>
            <button
              type="button"
              onClick={() => data.setNotice("")}
              aria-label="Đóng thông báo"
              className="p-1 rounded-lg text-[#2E7D5B] hover:bg-white/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {data.instructor ? (
          data.inspectingSessionId && data.inspectingSession ? (
            <AttendanceSessionLiveView
              inspectingSession={data.inspectingSession}
              activeSession={data.activeSession}
              records={data.records}
              remainingTime={data.remainingTime}
              qrRotationsLeft={data.qrRotationsLeft}
              onBack={() => {
                data.setInspectingSessionId(null);
                data.setActiveSession(null);
              }}
              onOpenQrModal={() => data.setIsQrModalOpen(true)}
              onExportExcel={data.handleExportExcel}
              onExportCsv={data.handleExportCsv}
              onCloseSession={(id) => void data.handleCloseSession(id)}
              onVoidSession={(id) => void data.handleVoidSession(id)}
              onUpdateStatus={(r, status) => void data.handleUpdateStudentStatus(r, status)}
            />
          ) : (
            <AttendanceSessionListView
              sessions={data.sessions}
              todaySessions={data.todaySessions}
              filteredSessions={data.filteredSessions}
              leaveRequests={data.leaveRequests}
              policy={data.policy}
              savingPolicy={data.savingPolicy}
              activeTab={data.activeTab}
              creationMode={data.creationMode}
              sessionTitle={data.sessionTitle}
              validMinutes={data.validMinutes}
              pastDate={data.pastDate}
              isSubmittingSession={data.isSubmittingSession}
              search={data.search}
              statusFilter={data.statusFilter}
              onChangeTab={data.setActiveTab}
              onChangeCreationMode={data.setCreationMode}
              onChangeSessionTitle={data.setSessionTitle}
              onChangeValidMinutes={data.setValidMinutes}
              onChangePastDate={data.setPastDate}
              onChangeSearch={data.setSearch}
              onChangeStatusFilter={data.setStatusFilter}
              onCreateSession={(e) => void data.handleCreateSession(e)}
              onInspectSession={(id) => void data.handleInspectSession(id)}
              onReviewLeave={(sid, uid, act) => void data.handleReviewLeaveRequest(sid, uid, act)}
              onSavePolicy={(next) => void data.handleSavePolicy(next)}
              onExportExcel={data.handleExportExcel}
              onExportCsv={data.handleExportCsv}
            />
          )
        ) : (
          <AttendanceStudentView
            sessions={data.sessions}
            leaveRequests={data.leaveRequests}
            studentPin={data.studentPin}
            leaveSessionId={data.leaveSessionId}
            leaveReason={data.leaveReason}
            submittingLeave={data.submittingLeave}
            onChangePin={data.setStudentPin}
            onChangeLeaveSessionId={data.setLeaveSessionId}
            onChangeLeaveReason={data.setLeaveReason}
            onChangeSubmittingLeave={data.setSubmittingLeave}
            onReloadSessions={data.loadSessions}
            onReloadLeaveRequests={data.loadLeaveRequests}
            onNotice={data.setNotice}
            onError={data.setError}
          />
        )}

        <Modal
          isOpen={Boolean(data.isQrModalOpen && data.activeSession)}
          onClose={() => data.setIsQrModalOpen(false)}
          title="Mã QR điểm danh buổi học"
          subtitle="Mã tự động làm mới mỗi 30 giây để chống điểm danh hộ."
          maxWidth="sm"
          footer={
            <Button variant="primary" className="w-full" onClick={() => data.setIsQrModalOpen(false)}>
              Đóng cửa sổ chiếu
            </Button>
          }
        >
          {data.activeSession && (
            <div className="text-center space-y-4">
              <div className="p-4 bg-white border border-[rgba(2,132,199,0.16)] rounded-[20px] inline-block shadow-sm">
                <QRCodeSVG value={data.activeSession.qr_payload} size={240} level="H" />
              </div>
              <div className="rounded-[14px] bg-[#F0F9FF] border border-[#BAE6FD] py-3 px-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
                  Mã PIN 6 số
                </p>
                <div className="text-4xl font-bold font-mono tracking-[0.22em] text-[#0F172A] tabular-nums mt-1">
                  {data.activeSession.pin}
                </div>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </CourseWorkspaceLayout>
  );
};
