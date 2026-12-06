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

import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { History, LockKeyhole, ShieldCheck, Table2, TriangleAlert } from "lucide-react";
import { GlassSegmentedTabs } from "../../../../components/ui";
import { useAuthStore } from "../../../../stores/authStore";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { ExcelImportModal } from "./components/ExcelImportModal";
import { GradebookToolbar } from "./components/GradebookToolbar";
import { GradeMatrixTable } from "./components/GradeMatrixTable";
import { LockGradebookModal } from "./components/LockGradebookModal";
import { StructureStatusBar } from "./components/StructureStatusBar";
import { CategoryBreakdownTable } from "./components/CategoryBreakdownTable";
import { StructureWeightsModal } from "./components/StructureWeightsModal";
import { GradeAuditLogTab } from "./GradeAuditLogTab";
import { GradeEditMatrixModal } from "./GradeEditMatrixModal";
import { GradeEvidenceDrawer } from "./GradeEvidenceDrawer";
import { useGradebook } from "./hooks/useGradebook";

export const GradebookPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((state) => state.me);
  const [activeTab, setActiveTab] = useState<"gradebook" | "audit">("gradebook");
  const [configOpen, setConfigOpen] = useState(false);
  const gb = useGradebook(courseId);
  const hurdleNum = Number(gb.hurdleMinScore) || 4.0;
  void navigate;

  return (
    <TeacherLayout>
      <div className="space-y-4">
        <GradebookToolbar
          courseName={gb.data?.course_name}
          isAdmin={me?.system_role === "ADMIN"}
          isLocked={Boolean(gb.publication?.is_locked)}
          busy={gb.busy}
          data={gb.data}
          onOpenConfig={() => setConfigOpen(true)}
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

        <div className="flex flex-wrap items-center justify-between gap-3">
          <GlassSegmentedTabs
            activeId={activeTab}
            onChange={setActiveTab}
            ariaLabel="Phân mục Sổ điểm"
            items={[
              { id: "gradebook", label: "Ma trận điểm", icon: <Table2 className="w-4 h-4" /> },
              { id: "audit", label: "Nhật ký kiểm toán", icon: <History className="w-4 h-4" /> },
            ]}
          />
        </div>

        {activeTab === "audit" ? (
          <GradeAuditLogTab courseId={courseId} />
        ) : (
          <>
            <StructureStatusBar
              orderedCategories={gb.orderedCategories}
              categoryWeights={gb.categoryWeights}
              hurdleMinScore={hurdleNum}
              isLocked={Boolean(gb.publication?.is_locked)}
              onOpenConfig={() => setConfigOpen(true)}
            />
            <CategoryBreakdownTable
              orderedCategories={gb.orderedCategories}
              groups={gb.data?.groups ?? []}
            />
            <GradeMatrixTable
              courseId={courseId}
              data={gb.data}
              students={gb.students}
              orderedCategories={gb.orderedCategories}
              query={gb.query}
              onQueryChange={gb.setQuery}
              busy={gb.busy}
              isLocked={Boolean(gb.publication?.is_locked)}
              hurdleMinScore={hurdleNum}
              onShowBreakdown={(s) => void gb.showBreakdown(s)}
              onEditStudent={gb.setEditStudent}
              onSaveScore={gb.saveScore}
              onOpenImport={() => {
                gb.setImportPreview(null);
                gb.setImportModal(true);
              }}
            />
          </>
        )}

        <StructureWeightsModal
          open={configOpen}
          onClose={() => setConfigOpen(false)}
          orderedCategories={gb.orderedCategories}
          categoryWeights={gb.categoryWeights}
          hurdleMinScore={gb.hurdleMinScore}
          onChangeWeight={(key, value) => gb.setCategoryWeights((cur) => ({ ...cur, [key]: value }))}
          onChangeHurdle={gb.setHurdleMinScore}
          onSave={() => {
            void gb.saveWeights().then(() => setConfigOpen(false));
          }}
          isLocked={Boolean(gb.publication?.is_locked)}
          busy={gb.busy}
        />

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
      </div>
    </TeacherLayout>
  );
};
