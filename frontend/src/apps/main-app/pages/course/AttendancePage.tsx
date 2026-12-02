// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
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
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs sm:text-sm text-rose-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-500" />
              <span>{data.error}</span>
            </div>
            <button onClick={() => data.setError("")} className="text-rose-500 font-bold">&times;</button>
          </div>
        )}
        {data.notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs sm:text-sm text-emerald-700 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <span>{data.notice}</span>
            </div>
            <button onClick={() => data.setNotice("")} className="text-emerald-500 font-bold">&times;</button>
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

        {data.isQrModalOpen && data.activeSession && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/85 flex flex-col items-center justify-center p-6 text-white"
          >
            <div className="bg-white p-6 rounded-3xl text-center text-slate-900 max-w-sm w-full space-y-4 shadow-2xl">
              <h3 className="font-extrabold text-lg">MÃ QR ĐIỂM DANH BUỔI HỌC</h3>
              <div className="p-3 bg-white border border-slate-200 rounded-2xl inline-block">
                <QRCodeSVG value={data.activeSession.qr_payload} size={260} level="H" />
              </div>
              <div className="text-4xl font-extrabold font-mono tracking-widest text-[#a15809]">
                {data.activeSession.pin}
              </div>
              <p className="text-xs text-slate-500">Mã tự làm mới sau 30 giây để chống gian lận.</p>
              <button
                type="button"
                onClick={() => data.setIsQrModalOpen(false)}
                className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#0f2236] text-white hover:bg-slate-800"
              >
                Đóng cửa sổ
              </button>
            </div>
          </div>
        )}
      </div>
    </CourseWorkspaceLayout>
  );
};
