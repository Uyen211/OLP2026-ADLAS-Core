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

import React from "react";
import { BookmarkCheck, X } from "lucide-react";
import { useExamGuard } from "../../../../stores/examGuard";
import type { LOResponse } from "../../../../types/course";
import type { LearningMaterial } from "../../../../types/learning";
import { SocraticExerciseEditor } from "./SocraticExerciseEditor";
import { CheckpointAiSuggestPanel } from "./components/CheckpointAiSuggestPanel";
import { CheckpointFormPanel } from "./components/CheckpointFormPanel";
import { CheckpointListSidebar } from "./components/CheckpointListSidebar";
import { DocCheckpointStage } from "./components/DocCheckpointStage";
import { VideoCheckpointStage } from "./components/VideoCheckpointStage";
import { useCheckpointEditor } from "./hooks/useCheckpointEditor";

export interface CheckpointEditorModalProps {
  open: boolean;
  courseId: string;
  material: LearningMaterial | null;
  enableSocratic?: boolean;
  availableLos?: LOResponse[];
  onClose: () => void;
}

export const CheckpointEditorModal: React.FC<CheckpointEditorModalProps> = ({
  open,
  courseId,
  material,
  enableSocratic = false,
  availableLos = [],
  onClose,
}) => {
  const examLocked = useExamGuard((state) => state.locked);
  const state = useCheckpointEditor(open, courseId, material);

  if (!open || !material) return null;

  const renderRightPanel = () => {
    if (state.panelMode === "form") {
      return (
        <CheckpointFormPanel
          material={material}
          isVideo={state.isVideo}
          supportsAiDoc={state.supportsAiDoc}
          examLocked={examLocked}
          editingId={state.editingId}
          saving={state.saving}
          suggestingPage={state.suggestingPage}
          duration={state.duration}
          stopTimeSeconds={state.stopTimeSeconds}
          sectionIndex={state.sectionIndex}
          timeLimitSeconds={state.timeLimitSeconds}
          rewindSeconds={state.rewindSeconds}
          isBlocking={state.isBlocking}
          questionText={state.questionText}
          optA={state.optA}
          optB={state.optB}
          optC={state.optC}
          optD={state.optD}
          correctOption={state.correctOption}
          bloomLevel={state.bloomLevel}
          sourceCitation={state.sourceCitation}
          loId={state.loId}
          availableLos={availableLos}
          onStopTimeChange={(val) => {
            state.setStopTimeSeconds(val);
            state.seekVideoTo(val, true);
          }}
          onTimeLimitChange={state.setTimeLimitSeconds}
          onRewindChange={state.setRewindSeconds}
          onBlockingChange={state.setIsBlocking}
          onQuestionChange={state.setQuestionText}
          onOptChange={(key, val) => {
            if (key === "A") state.setOptA(val);
            if (key === "B") state.setOptB(val);
            if (key === "C") state.setOptC(val);
            if (key === "D") state.setOptD(val);
          }}
          onCorrectOptionChange={state.setCorrectOption}
          onBloomChange={state.setBloomLevel}
          onCitationChange={state.setSourceCitation}
          onLoChange={state.setLoId}
          onSuggestPage={state.handleSuggestCurrentPage}
          onCancel={() => {
            state.resetForm(0);
            state.setPanelMode("list");
          }}
          onSubmit={state.handleSubmit}
        />
      );
    }

    if (state.panelMode === "ai_distribute") {
      return (
        <CheckpointAiSuggestPanel
          examLocked={examLocked}
          loadingSections={state.loadingSections}
          scanError={state.scanError}
          sections={state.sections}
          selectedSectionIds={state.selectedSectionIds}
          bloomDist={state.bloomDist}
          aiLoId={state.aiLoId}
          availableLos={availableLos}
          generatingAi={state.generatingAi}
          aiSuggestions={state.aiSuggestions}
          editingTempId={state.editingTempId}
          savingBatch={state.savingBatch}
          onBack={() => state.setPanelMode("list")}
          onToggleSection={(sectionId) =>
            state.setSelectedSectionIds((prev) =>
              prev.includes(sectionId)
                ? prev.filter((x) => x !== sectionId)
                : [...prev, sectionId]
            )
          }
          onBloomDistChange={(key, value) =>
            state.setBloomDist((prev) => ({ ...prev, [key]: value }))
          }
          onAiLoChange={state.setAiLoId}
          onGenerateBatch={state.handleGenerateBatch}
          onToggleEditTemp={state.setEditingTempId}
          onEditSuggestionText={(tempId, text) =>
            state.setAiSuggestions((prev) =>
              prev.map((item) =>
                item.temp_id === tempId ? { ...item, question_text: text } : item
              )
            )
          }
          onApproveSuggestion={state.handleApproveSuggestion}
          onApproveAll={state.handleApproveAllSuggestions}
        />
      );
    }

    return (
      <CheckpointListSidebar
        isVideo={state.isVideo}
        supportsAiDoc={state.supportsAiDoc}
        loading={state.loading}
        sortedCheckpoints={state.sortedCheckpoints}
        selectedId={state.selectedId}
        currentTime={state.currentTime}
        currentPageIndex={state.currentPageIndex}
        onOpenAiDistribute={state.handleOpenAiDistribute}
        onAddAtCurrentTime={state.handleOpenAddAtCurrentTime}
        onAddAtSection={state.handleOpenAddAtSection}
        onSelectCheckpoint={state.handleSelectCheckpoint}
        onEditCheckpoint={state.handleEdit}
        onDeleteCheckpoint={state.handleDelete}
      />
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkpoint-studio-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-3"
    >
      <div className="flex h-[94vh] w-[96vw] max-w-7xl flex-col overflow-hidden rounded-2xl border border-mm-border bg-mm-surface shadow-2xl lg:h-[90vh]">
        <div className="flex items-center justify-between border-b border-mm-border bg-mm-surface px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600">
              <BookmarkCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 id="checkpoint-studio-title" className="font-mm-mid text-base font-bold text-mm-heading">
                {state.isVideo
                  ? "Video Checkpoint Studio (Kéo thả điểm dừng)"
                  : `Biên tập Câu hỏi Tài liệu (${material.material_type})`}
              </h3>
              <p className="text-xs text-mm-text-muted">{material.title}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-mm-border p-1.5 text-mm-text-muted transition-colors hover:bg-mm-surface-alt hover:text-mm-heading"
            aria-label="Đóng trình biên tập"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {state.isVideo ? (
            <VideoCheckpointStage
              videoRef={state.videoRef}
              videoUrl={state.videoUrl}
              duration={state.duration}
              currentTime={state.currentTime}
              isPlaying={state.isPlaying}
              checkpoints={state.checkpoints}
              selectedCheckpointId={state.selectedId}
              onSetDuration={state.setDuration}
              onSetCurrentTime={state.setCurrentTime}
              onSetIsPlaying={state.setIsPlaying}
              onTogglePlayPause={state.togglePlayPause}
              onSeekVideoTo={state.seekVideoTo}
              onAddAtCurrentTime={state.handleOpenAddAtCurrentTime}
              onSelectCheckpoint={state.handleSelectCheckpoint}
              onMoveCheckpoint={state.handleMoveCheckpoint}
            />
          ) : (
            <DocCheckpointStage
              courseId={courseId}
              materialId={material.id}
              structuredLoading={state.structuredLoading}
              structuredContent={state.structuredContent}
              currentPageIndex={state.currentPageIndex}
              checkpoints={state.checkpoints}
              sortedCheckpoints={state.sortedCheckpoints}
              selectedId={state.selectedId}
              onChangePageIndex={state.setCurrentPageIndex}
              onAddAtSection={state.handleOpenAddAtSection}
              onSelectCheckpoint={state.handleSelectCheckpoint}
              onMoveSectionCheckpoint={state.handleMoveSectionCheckpoint}
              onEditCheckpoint={state.handleEdit}
              onDeleteCheckpoint={state.handleDelete}
            />
          )}

          <div className="flex flex-col overflow-y-auto border-t border-mm-border bg-mm-surface p-4 sm:p-5 lg:col-span-5 lg:border-l lg:border-t-0">
            {!state.isVideo &&
              enableSocratic &&
              state.panelMode === "list" &&
              /\.(pdf|pptx|docx|md)$/i.test(material.file_url ?? "") &&
              state.structuredContent?.items.some((item) => item.index === state.currentPageIndex) && (
                <SocraticExerciseEditor
                  key={`${material.id}/${state.currentPageIndex}`}
                  courseId={courseId}
                  materialId={material.id}
                  sectionIndex={state.currentPageIndex}
                  defaultLoId={material.lo_id}
                  availableLos={availableLos}
                />
              )}
            {renderRightPanel()}
          </div>
        </div>
      </div>
    </div>
  );
};
