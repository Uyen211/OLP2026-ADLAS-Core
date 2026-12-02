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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { useEffect, useRef } from "react";
import { useExamGuard } from "../../../../stores/examGuard";
import type { LOResponse } from "../../../../types/course";
import type { LearningMaterial } from "../../../../types/learning";
import { DocumentCheckpointsPanel } from "./DocumentCheckpointsPanel";
import { SocraticExerciseCard } from "./SocraticExerciseCard";
import { MaterialDocumentStage } from "./components/MaterialDocumentStage";
import { MaterialViewerFooter, MaterialViewerHeader } from "./components/MaterialViewerToolbar";
import { useMaterialViewer } from "./hooks/useMaterialViewer";

interface Props {
  open?: boolean;
  courseId: string;
  material: LearningMaterial | null;
  initialPosition?: number;
  enableSocratic?: boolean;
  matchingLo?: LOResponse;
  isStudent?: boolean;
  isCompleted?: boolean;
  onClose: () => void;
  onCompleted?: (materialId: string) => void;
  onDownload?: (material: LearningMaterial) => void;
}

interface DialogProps {
  courseId: string;
  material: LearningMaterial;
  initialPosition?: number;
  enableSocratic: boolean;
  matchingLo?: LOResponse;
  isStudent: boolean;
  isCompleted: boolean;
  onClose: () => void;
  onCompleted?: (materialId: string) => void;
  onDownload?: (material: LearningMaterial) => void;
}

function MaterialViewerDialog({
  courseId,
  material,
  initialPosition = 1,
  enableSocratic,
  matchingLo,
  isStudent,
  isCompleted,
  onClose,
  onCompleted,
  onDownload,
}: DialogProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const examLocked = useExamGuard((state) => state.locked);

  const {
    loading,
    error,
    checkpoints,
    structuredContent,
    previewUrl,
    previewMime,
    textPreview,
    currentPageIndex,
    setCurrentPageIndex,
    completing,
    completedLocal,
    videoReadyToComplete,
    setVideoReadyToComplete,
    downloading,
    lockedFromIndex,
    visibleExercises,
    handleCheckpointPassed,
    handleCompleteMaterial,
    handleDownload,
  } = useMaterialViewer({ courseId, material, initialPosition, isCompleted, onCompleted });

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    modalRef.current?.focus();
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const allBlockingPassed = checkpoints
    .filter((cp) => cp.is_blocking)
    .every((cp) => Boolean(cp.is_passed));
  const canComplete =
    material.material_type === "VIDEO"
      ? videoReadyToComplete || allBlockingPassed || checkpoints.length === 0
      : allBlockingPassed;
  const effectiveMaterial =
    matchingLo && !material.lo_code ? { ...material, lo_code: matchingLo.code } : material;

  const triggerDownload = onDownload ? () => onDownload(material) : handleDownload;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={material.title}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl outline-none"
      >
        <MaterialViewerHeader
          material={effectiveMaterial}
          isCompleted={completedLocal}
          onClose={onClose}
        />

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              Đang tải học liệu...
            </div>
          ) : (
            <>
              <MaterialDocumentStage
                courseId={courseId}
                material={effectiveMaterial}
                structuredContent={structuredContent}
                previewUrl={previewUrl}
                previewMime={previewMime}
                textPreview={textPreview}
                checkpoints={checkpoints}
                currentPageIndex={currentPageIndex}
                lockedFromIndex={lockedFromIndex}
                isCompleted={completedLocal}
                onChangePageIndex={setCurrentPageIndex}
                onCheckpointPassed={handleCheckpointPassed}
                onVideoReadyToComplete={() => setVideoReadyToComplete(true)}
                onDownload={triggerDownload}
              />

              {material.material_type !== "VIDEO" && checkpoints.length > 0 && (
                <DocumentCheckpointsPanel
                  courseId={courseId}
                  checkpoints={checkpoints}
                  isCompleted={completedLocal}
                  completing={completing}
                  onCheckpointPassed={handleCheckpointPassed}
                  onCompleteMaterial={handleCompleteMaterial}
                  onFocusSection={setCurrentPageIndex}
                />
              )}

              {enableSocratic && visibleExercises.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-800">
                    Luyện tập đối thoại Socratic
                  </h3>
                  {examLocked ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
                      Trợ lý đối thoại Socratic đang tạm khóa trong thời gian bạn làm bài kiểm tra.
                    </div>
                  ) : (
                    visibleExercises.map((exercise) => (
                      <SocraticExerciseCard
                        key={exercise.id}
                        courseId={courseId}
                        materialId={material.id}
                        exercise={exercise}
                      />
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <MaterialViewerFooter
          material={effectiveMaterial}
          isStudent={isStudent}
          isCompleted={completedLocal}
          completing={completing}
          downloading={downloading}
          canComplete={canComplete}
          onDownload={triggerDownload}
          onComplete={handleCompleteMaterial}
          onClose={onClose}
        />
      </div>
    </div>
  );
}

export function MaterialViewerModal({
  open = true,
  material,
  enableSocratic = true,
  isStudent,
  isCompleted = false,
  ...rest
}: Props) {
  if (!open || !material) return null;
  return (
    <MaterialViewerDialog
      {...rest}
      material={material}
      enableSocratic={enableSocratic}
      isStudent={isStudent ?? enableSocratic}
      isCompleted={isCompleted}
    />
  );
}
