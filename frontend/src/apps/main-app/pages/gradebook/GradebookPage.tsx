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

import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileSpreadsheet, History, LockKeyhole, ShieldCheck, TriangleAlert } from "lucide-react";
import { useAuthStore } from "../../../../stores/authStore";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { ExcelImportModal } from "./components/ExcelImportModal";
import { GradebookToolbar } from "./components/GradebookToolbar";
import { GradeMatrixTable } from "./components/GradeMatrixTable";
import { LockGradebookModal } from "./components/LockGradebookModal";
import { StructureWeightsCard } from "./components/StructureWeightsCard";
import { GradeAuditLogTab } from "./GradeAuditLogTab";
import { GradeEditMatrixModal } from "./GradeEditMatrixModal";
import { GradeEvidenceDrawer } from "./GradeEvidenceDrawer";
import { useGradebook } from "./hooks/useGradebook";

export const GradebookPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.me);
  const [activeTab, setActiveTab] = useState<"gradebook" | "audit">("gradebook");
  const gb = useGradebook(courseId);

  return (
    <TeacherLayout>
      <main id="main-content" className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <Link
          to={`/courses/${courseId}`}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-mm-text-secondary hover:text-mm-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mm-blue-hover"
        >
          <ArrowLeft size={17} /> Trở về môn học
        </Link>

        <GradebookToolbar
          courseName={gb.data?.course_name}
          isAdmin={me?.system_role === "ADMIN"}
          isLocked={Boolean(gb.publication?.is_locked)}
          busy={gb.busy}
          data={gb.data}
          onOpenImport={() => {
            gb.setImportPreview(null);
            gb.setImportModal(true);
          }}
          onRecalculate={() => void gb.recalculate()}
          onOpenLock={() => {
            gb.setLockPhrase("");
            gb.setLockDialog(true);
          }}
          onOpenUnlock={() => gb.setUnlockDialog(true)}
        />

        {gb.error && (
          <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            <TriangleAlert size={18} aria-hidden="true" />
            <p>{gb.error}</p>
          </div>
        )}
        {gb.notice && (
          <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <ShieldCheck size={18} />
            {gb.notice}
          </div>
        )}
        {gb.publication?.is_locked && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <span className="flex items-center gap-2 font-semibold">
              <LockKeyhole size={18} />
              Sổ điểm đã niêm phong · {gb.publication.locked_at ? new Date(gb.publication.locked_at).toLocaleString("vi-VN") : ""}
            </span>
            {gb.publication.unlock_expires_at && (
              <span className="text-xs">
                Thời hạn mở khóa khẩn cấp đã hết: {new Date(gb.publication.unlock_expires_at).toLocaleString("vi-VN")}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-b border-mm-border pb-3">
          <button
            type="button"
            onClick={() => setActiveTab("gradebook")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "gradebook" ? "bg-[#0F2236] text-white" : "bg-slate-100 text-[#4A5F75] hover:bg-slate-200"
            }`}
          >
            Bảng điểm &amp; Cấu hình
          </button>
          <button
            type="button"
            onClick={() => navigate(`/courses/${courseId}/reports`)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-[#4A5F75] transition-colors hover:bg-slate-200"
          >
            <FileSpreadsheet size={15} /> Báo cáo &amp; Xuất Excel
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("audit")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "audit" ? "bg-[#0F2236] text-white" : "bg-slate-100 text-[#4A5F75] hover:bg-slate-200"
            }`}
          >
            <History size={15} /> Lịch sử thay đổi điểm
          </button>
        </div>

        {activeTab === "audit" ? (
          <GradeAuditLogTab courseId={courseId} />
        ) : (
          <>
            <StructureWeightsCard
              data={gb.data}
              orderedCategories={gb.orderedCategories}
              categoryWeights={gb.categoryWeights}
              onChangeWeight={(key, value) => gb.setCategoryWeights((cur) => ({ ...cur, [key]: value }))}
              onSaveWeights={() => void gb.saveWeights()}
              isLocked={Boolean(gb.publication?.is_locked)}
              busy={gb.busy}
            />
            <GradeMatrixTable
              data={gb.data}
              students={gb.students}
              orderedCategories={gb.orderedCategories}
              query={gb.query}
              onQueryChange={gb.setQuery}
              busy={gb.busy}
              isLocked={Boolean(gb.publication?.is_locked)}
              onShowBreakdown={(s) => void gb.showBreakdown(s)}
              onEditStudent={gb.setEditStudent}
            />
          </>
        )}

        <GradeEvidenceDrawer
          isOpen={Boolean(gb.detail)}
          onClose={() => gb.setDetail(null)}
          student={gb.detail?.student ?? null}
          breakdown={gb.detail?.breakdown ?? null}
          courseId={courseId}
        />

        <GradeEditMatrixModal
          student={gb.editStudent}
          data={gb.data}
          isLocked={Boolean(gb.publication?.is_locked)}
          onClose={() => gb.setEditStudent(null)}
          onSaveCell={gb.saveScore}
          onSaveManualCategory={gb.saveManualCategory}
          onReload={gb.reload}
        />

        <ExcelImportModal
          open={gb.importModal}
          courseId={courseId}
          busy={gb.busy}
          importPreview={gb.importPreview}
          onClose={() => gb.setImportModal(false)}
          onSelectFile={(f) => void gb.handleImportFile(f)}
          onConfirm={() => void gb.handleConfirmImport()}
          onError={gb.setError}
        />

        <LockGradebookModal
          lockOpen={gb.lockDialog}
          onCloseLock={() => gb.setLockDialog(false)}
          lockPhrase={gb.lockPhrase}
          onChangeLockPhrase={gb.setLockPhrase}
          onConfirmLock={() => void gb.lockBook()}
          unlockOpen={gb.unlockDialog}
          onCloseUnlock={() => gb.setUnlockDialog(false)}
          unlockReference={gb.unlockReference}
          onChangeUnlockReference={gb.setUnlockReference}
          unlockReason={gb.unlockReason}
          onChangeUnlockReason={gb.setUnlockReason}
          onSubmitUnlock={() => void gb.requestEmergencyUnlock()}
          data={gb.data}
          busy={gb.busy}
        />
      </main>
    </TeacherLayout>
  );
};
