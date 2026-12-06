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

import React, { useContext, useLayoutEffect, useState } from "react";
import { AlertCircle, FolderPlus, Plus, Presentation } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { SidebarCollapseContext } from "../../../../components/layouts/AppShell";
import type { ContextualRole, LOResponse } from "../../../../types/course";
import type { LearningMaterial, LearningModule } from "../../../../types/learning";
import { ConfirmModal } from "../../components/ConfirmModal";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { CheckpointEditorModal } from "./CheckpointEditorModal";
import { MaterialFormModal } from "./MaterialFormModal";
import { MaterialViewerModal } from "./MaterialViewerModal";
import { ModuleFormModal } from "./ModuleFormModal";
import { OPEN_MATERIAL_LABEL } from "./components/MaterialItemRow";
import { ModuleAccordionCard } from "./components/ModuleAccordionCard";
import { useCourseMaterials } from "./hooks/useCourseMaterials";

export interface CourseMaterialsTabProps {
  courseId: string;
  canEdit: boolean;
  socraticRole?: ContextualRole | null;
  availableLos: LOResponse[];
}

export const CourseMaterialsTab: React.FC<CourseMaterialsTabProps> = ({
  courseId,
  canEdit,
  socraticRole,
  availableLos,
}) => {
  const { search } = useLocation();
  const navigate = useNavigate();
  const sourceParams = new URLSearchParams(search);
  const sourceId = sourceParams.get("tutorMaterial");
  const sourcePosition = Number(sourceParams.get("position"));

  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<LearningModule | null>(null);
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [targetModuleId, setTargetModuleId] = useState("");
  const [editingMaterial, setEditingMaterial] = useState<LearningMaterial | null>(null);
  const [checkpointMaterial, setCheckpointMaterial] = useState<LearningMaterial | null>(null);

  const {
    modules,
    loading,
    loadError,
    expandedModules,
    viewingMaterial,
    setViewingMaterial,
    completedMaterials,
    setCompletedMaterials,
    deletingModule,
    setDeletingModule,
    deletingMaterial,
    setDeletingMaterial,
    actionLoading,
    loadModules,
    toggleExpand,
    handleReorder,
    handleToggleModulePublish,
    handleDeleteModule,
    handleToggleMaterialPublish,
    handleDeleteMaterial,
    handleDownloadMaterial,
  } = useCourseMaterials(courseId, canEdit, sourceId);

  const setSidebarTemporarilyCollapsed = useContext(SidebarCollapseContext);
  const isMaterialWorkspaceOpen = !loading && !loadError && Boolean(viewingMaterial || checkpointMaterial);
  useLayoutEffect(() => {
    if (!isMaterialWorkspaceOpen) return;
    setSidebarTemporarilyCollapsed(true);
    return () => setSidebarTemporarilyCollapsed(false);
  }, [isMaterialWorkspaceOpen, setSidebarTemporarilyCollapsed]);

  const nextMaterial = !canEdit
    ? modules
        .filter((module) => !module.is_locked)
        .flatMap((module) => module.materials)
        .find((item) => item.is_mandatory && item.file_url && !completedMaterials[item.id])
    : undefined;

  if (loading) {
    return (
      <div role="status" className="flex flex-col items-center justify-center gap-3 py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-mm-brand border-t-transparent" />
        <p className="font-mm-ui text-sm text-mm-text-muted">Đang tải danh sách bài học và học liệu...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <MmCard variant="standard" radius="card" padding="lg">
        <div className="flex flex-col items-center justify-center py-10 text-center">
          <AlertCircle className="mb-3 h-10 w-10 text-mm-danger" />
          <h3 className="font-mm-mid text-base font-medium text-mm-heading">
            Không thể tải dữ liệu học liệu
          </h3>
          <p role="alert" className="mt-1 max-w-md font-mm-ui text-sm text-mm-text-secondary">
            {loadError}
          </p>
          <MmButton variant="secondary" className="mt-4" onClick={loadModules}>
            Thử lại
          </MmButton>
        </div>
      </MmCard>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-mm-divider bg-mm-surface p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-mm-mid text-[22px] font-semibold text-mm-heading">
            Học liệu & Bài giảng
          </h2>
          <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
            {canEdit
              ? "Thêm học liệu vào từng chương và công bố khi đã sẵn sàng."
              : "Mở một chương để xem video, đọc tài liệu và làm câu hỏi trong bài."}
          </p>
        </div>

        {canEdit && (
          <MmButton
            variant="brand"
            onClick={() => {
              setEditingModule(null);
              setModuleModalOpen(true);
            }}
          >
            <FolderPlus className="h-4 w-4" />
            <span>Thêm chương</span>
          </MmButton>
        )}
      </div>

      {sourceId &&
        !viewingMaterial &&
        !modules.some(
          (module) =>
            (canEdit || !module.is_locked) &&
            module.materials.some((item) => item.id === sourceId)
        ) && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
          >
            <span>
              Chưa mở được tài liệu từ liên kết này. Có thể chương đang khoá hoặc học liệu chưa được công bố.
            </span>
            <MmButton variant="secondary" size="sm" onClick={loadModules}>
              Thử lại
            </MmButton>
          </div>
        )}

      {nextMaterial && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-mm-divider border-l-4 border-l-mm-brand bg-mm-surface p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-mm-text-secondary">Học liệu bắt buộc gợi ý</p>
            <p className="break-words font-semibold text-mm-heading">{nextMaterial.title}</p>
          </div>
          <MmButton variant="primary" className="min-h-11" onClick={() => setViewingMaterial(nextMaterial)}>
            {OPEN_MATERIAL_LABEL[nextMaterial.material_type]}
          </MmButton>
        </div>
      )}

      {modules.length === 0 ? (
        <MmCard variant="standard" radius="card" padding="lg">
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Presentation className="mb-3 h-12 w-12 text-mm-text-muted" />
            <h3 className="font-mm-mid text-lg font-medium text-mm-heading">
              Chưa có bài học nào trong môn học này
            </h3>
            <p className="mt-1 max-w-md text-sm text-mm-text-secondary">
              {canEdit
                ? "Bắt đầu thiết kế khóa học bằng cách tạo chương đầu tiên và tải lên slide, tài liệu hoặc video bài giảng."
                : "Giảng viên chưa công bố bài học nào cho môn học này."}
            </p>
            {canEdit && (
              <MmButton
                variant="brand"
                className="mt-4"
                onClick={() => {
                  setEditingModule(null);
                  setModuleModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                <span>Tạo bài học đầu tiên</span>
              </MmButton>
            )}
          </div>
        </MmCard>
      ) : (
        <div className="space-y-4">
          {modules.map((mod, idx) => (
            <ModuleAccordionCard
              key={mod.id}
              module={mod}
              index={idx}
              totalModules={modules.length}
              isExpanded={Boolean(expandedModules[mod.id])}
              canEdit={canEdit}
              availableLos={availableLos}
              completedMaterials={completedMaterials}
              onToggleExpand={() => toggleExpand(mod.id)}
              onReorder={(dir) => handleReorder(idx, dir)}
              onTogglePublish={() => handleToggleModulePublish(mod)}
              onAddMaterial={() => {
                setTargetModuleId(mod.id);
                setEditingMaterial(null);
                setMaterialModalOpen(true);
              }}
              onEditModule={() => {
                setEditingModule(mod);
                setModuleModalOpen(true);
              }}
              onDeleteModule={() => setDeletingModule(mod)}
              onViewMaterial={setViewingMaterial}
              onDownloadMaterial={handleDownloadMaterial}
              onToggleMaterialPublish={handleToggleMaterialPublish}
              onOpenCheckpoints={setCheckpointMaterial}
              onEditMaterial={(mat) => {
                setTargetModuleId(mod.id);
                setEditingMaterial(mat);
                setMaterialModalOpen(true);
              }}
              onDeleteMaterial={setDeletingMaterial}
            />
          ))}
        </div>
      )}

      <ModuleFormModal
        open={moduleModalOpen}
        courseId={courseId}
        existingModules={modules}
        editingModule={editingModule}
        onClose={() => {
          setModuleModalOpen(false);
          setEditingModule(null);
        }}
        onSaved={loadModules}
      />

      <MaterialFormModal
        open={materialModalOpen}
        courseId={courseId}
        moduleId={targetModuleId}
        availableLos={availableLos}
        editingMaterial={editingMaterial}
        onClose={() => {
          setMaterialModalOpen(false);
          setEditingMaterial(null);
        }}
        onSaved={loadModules}
      />

      <ConfirmModal
        open={Boolean(deletingModule)}
        title="Xác nhận xóa bài học"
        description={`Bạn có chắc chắn muốn xóa bài học "${deletingModule?.title}"? Tất cả học liệu bên trong cũng sẽ bị xóa vĩnh viễn.`}
        confirmLabel={actionLoading ? "Đang xóa..." : "Xác nhận xóa"}
        danger
        loading={actionLoading}
        onCancel={() => setDeletingModule(null)}
        onConfirm={handleDeleteModule}
      />

      <ConfirmModal
        open={Boolean(deletingMaterial)}
        title="Xác nhận xóa học liệu"
        description={`Bạn có chắc chắn muốn xóa học liệu "${deletingMaterial?.title}" khỏi bài học?`}
        confirmLabel={actionLoading ? "Đang xóa..." : "Xác nhận xóa"}
        danger
        loading={actionLoading}
        onCancel={() => setDeletingMaterial(null)}
        onConfirm={handleDeleteMaterial}
      />

      <CheckpointEditorModal
        open={Boolean(checkpointMaterial)}
        courseId={courseId}
        material={checkpointMaterial}
        enableSocratic={socraticRole === "INSTRUCTOR"}
        availableLos={availableLos}
        onClose={() => setCheckpointMaterial(null)}
      />

      <MaterialViewerModal
        open={Boolean(viewingMaterial)}
        courseId={courseId}
        material={viewingMaterial}
        initialPosition={
          viewingMaterial?.id === sourceId && Number.isSafeInteger(sourcePosition)
            ? Math.max(sourcePosition, 1)
            : 1
        }
        enableSocratic={socraticRole === "STUDENT"}
        matchingLo={availableLos.find((lo) => lo.id === viewingMaterial?.lo_id)}
        isCompleted={Boolean(viewingMaterial && completedMaterials[viewingMaterial.id])}
        onCompleted={(materialId) =>
          setCompletedMaterials((previous) => ({ ...previous, [materialId]: true }))
        }
        onClose={() => {
          setViewingMaterial(null);
          if (sourceId) navigate(`/courses/${courseId}/materials`, { replace: true });
          if (!canEdit) {
            void loadModules();
          }
        }}
        onDownload={handleDownloadMaterial}
      />
    </div>
  );
};
