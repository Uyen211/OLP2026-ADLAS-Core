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

  const hasSidePanel =
    (material.material_type !== "VIDEO" && checkpoints.length > 0) ||
    visibleExercises.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/28 p-3 sm:p-5 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label={material.title}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="flex max-h-[94vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-[24px] glass-surface-3 outline-none"
      >
        <MaterialViewerHeader
          material={effectiveMaterial}
          isCompleted={completedLocal}
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto scroll-contain p-5">
          {error && (
            <div className="mb-4 rounded-[14px] border border-[#FECDD3] bg-[#FFF1F2] px-4 py-3 text-xs text-[#9F1239]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex h-72 items-center justify-center text-sm text-[#475569]">
              Đang tải học liệu...
            </div>
          ) : (
            <div
              className={
                hasSidePanel
                  ? "grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start"
                  : "space-y-5"
              }
            >
              <div className="min-w-0">
                <MaterialDocumentStage
                  courseId={courseId}
                  material={effectiveMaterial}
                  structuredContent={structuredContent}
                  previewUrl={previewUrl}
                  previewMime={previewMime}
                  textPreview={textPreview}
                  checkpoints={checkpoints}
                  currentPageIndex={currentPageIndex}
                  lockedFromIndex={isStudent ? lockedFromIndex : null}
                  isCompleted={completedLocal}
                  onChangePageIndex={setCurrentPageIndex}
                  onCheckpointPassed={handleCheckpointPassed}
                  onVideoReadyToComplete={() => setVideoReadyToComplete(true)}
                  onDownload={triggerDownload}
                />
              </div>

              {hasSidePanel && (
                <div className="min-w-0 space-y-4">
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

                  {visibleExercises.length > 0 && (
                    <div className="space-y-3 rounded-[18px] border border-[rgba(2,132,199,0.16)] bg-white/80 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#0F172A]">
                          Luyện tập đối thoại Socratic AI
                        </h3>
                        {!enableSocratic && (
                          <span className="rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-[11px] font-semibold text-[#0369A1]">
                            Chế độ Giảng viên
                          </span>
                        )}
                      </div>
                      {examLocked ? (
                        <div className="rounded-[12px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                          Trợ lý đối thoại Socratic đang tạm khóa trong thời gian bạn làm bài kiểm tra.
                        </div>
                      ) : !enableSocratic ? (
                        <div className="space-y-2">
                          {visibleExercises.map((exercise) => (
                            <div
                              key={exercise.id}
                              className="rounded-[12px] border border-[rgba(15,23,42,0.08)] bg-white p-3 text-xs text-[#334155]"
                            >
                              <p className="font-semibold text-[#0F172A]">{exercise.question_text}</p>
                              <p className="mt-1 text-[11px] text-[#64748B]">
                                Sinh viên sẽ trả lời và đối thoại tối đa 3 lượt với Gia sư Socratic AI cho câu hỏi này.
                              </p>
                            </div>
                          ))}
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
                </div>
              )}
            </div>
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
