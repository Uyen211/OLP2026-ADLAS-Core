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

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, HelpCircle, Loader2, Lock } from "lucide-react";
import { learningService } from "../../../../services/learningService";
import { ApiError } from "../../../../services/httpClient";
import type { BloomLevel } from "../../../../types/course";
import type { MaterialCheckpoint } from "../../../../types/learning";
import { BloomBadge } from "../../components/BloomBadge";
import { MmButton } from "../../components/MmButton";
import { showToast } from "../../components/Toast";

const BLOOM_ORDER: Record<string, number> = {
  REMEMBER: 1,
  UNDERSTAND: 2,
  APPLY: 3,
  ANALYZE: 4,
  EVALUATE: 5,
  CREATE: 6,
};

export interface DocumentCheckpointsPanelProps {
  courseId: string;
  checkpoints: MaterialCheckpoint[];
  isCompleted: boolean;
  completing: boolean;
  onCheckpointPassed: (checkpointId: string) => void;
  onCompleteMaterial: () => void;
  onFocusSection?: (sectionIndex: number) => void;
}

export const DocumentCheckpointsPanel: React.FC<DocumentCheckpointsPanelProps> = ({
  courseId,
  checkpoints,
  isCompleted,
  completing,
  onCheckpointPassed,
  onCompleteMaterial,
  onFocusSection,
}) => {
  const [selectedMap, setSelectedMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [transitioning, setTransitioning] = useState(false);

  const orderedCheckpoints = useMemo(() => {
    return [...checkpoints].sort((a, b) => {
      const secDiff = (a.section_index ?? 1) - (b.section_index ?? 1);
      if (secDiff !== 0) return secDiff;
      const rankA = BLOOM_ORDER[(a.bloom_level || "UNDERSTAND").toUpperCase()] ?? 2;
      const rankB = BLOOM_ORDER[(b.bloom_level || "UNDERSTAND").toUpperCase()] ?? 2;
      return rankA - rankB;
    });
  }, [checkpoints]);

  const firstUnpassedIdx = useMemo(() => {
    const idx = orderedCheckpoints.findIndex((c) => !c.is_passed);
    return idx === -1 ? 0 : idx;
  }, [orderedCheckpoints]);

  const [activeIndex, setActiveIndex] = useState<number>(firstUnpassedIdx);

  useEffect(() => {
    setActiveIndex((prev) => {
      if (orderedCheckpoints.length === 0) return 0;
      if (prev >= orderedCheckpoints.length) return firstUnpassedIdx;
      return prev;
    });
  }, [orderedCheckpoints.length, firstUnpassedIdx]);

  const activeCheckpoint = orderedCheckpoints[activeIndex] ?? null;
  const blockingCheckpoints = orderedCheckpoints.filter((c) => c.is_blocking);
  const allBlockingPassed = blockingCheckpoints.every((c) => c.is_passed);

  const goToIndex = (nextIdx: number) => {
    if (nextIdx < 0 || nextIdx >= orderedCheckpoints.length) return;
    setActiveIndex(nextIdx);
    const target = orderedCheckpoints[nextIdx];
    if (target?.section_index && onFocusSection) {
      onFocusSection(target.section_index);
    }
  };

  const handleSubmitOne = async (chk: MaterialCheckpoint) => {
    const selected = selectedMap[chk.id];
    if (!selected) {
      showToast("warning", "Vui lòng chọn một phương án trước khi kiểm tra.");
      return;
    }
    setSubmittingId(chk.id);
    try {
      const res = await learningService.submitCheckpoint(courseId, chk.id, selected);
      setFeedbackMap((prev) => ({
        ...prev,
        [chk.id]: {
          ok: res.is_correct,
          text: res.is_correct
            ? "Chính xác! Đang chuẩn bị chuyển sang câu tiếp theo..."
            : res.message,
        },
      }));
      if (res.is_correct) {
        onCheckpointPassed(chk.id);
        const nextIdx = orderedCheckpoints.findIndex((c, i) => i > activeIndex && !c.is_passed);
        if (nextIdx !== -1) {
          setTransitioning(true);
          setTimeout(() => {
            setTransitioning(false);
            goToIndex(nextIdx);
          }, 1400);
        }
      }
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Lỗi khi kiểm tra đáp án.");
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-blue-600" />
          <h4 className="text-sm font-bold text-slate-900">
            Kiểm tra mức độ hiểu tài liệu ({orderedCheckpoints.filter((c) => c.is_passed).length}/{orderedCheckpoints.length} đã đạt)
          </h4>
        </div>

        <MmButton
          variant={allBlockingPassed ? "brand" : "secondary"}
          size="sm"
          disabled={!allBlockingPassed || completing || isCompleted}
          onClick={onCompleteMaterial}
        >
          {completing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : isCompleted ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : !allBlockingPassed ? (
            <Lock className="h-3.5 w-3.5" />
          ) : null}
          <span>
            {isCompleted
              ? "Đã hoàn thành"
              : allBlockingPassed
              ? "Xác nhận hoàn thành tài liệu"
              : "Hoàn thành câu hỏi bắt buộc để mở khóa"}
          </span>
        </MmButton>
      </div>

      {orderedCheckpoints.length === 0 ? (
        <p className="text-xs text-slate-500">
          Tài liệu này không có câu hỏi kiểm tra. Bạn có thể bấm nút xác nhận hoàn thành ở góc phải.
        </p>
      ) : (
        <div className="space-y-3">
          {/* Stepper Pills: allow reviewing passed questions, lock future unpassed ones */}
          <div className="flex flex-wrap items-center gap-1.5">
            {orderedCheckpoints.map((chk, idx) => {
              const isCurrent = idx === activeIndex;
              const canJump = chk.is_passed || idx <= firstUnpassedIdx || isCurrent;
              return (
                <button
                  key={chk.id}
                  type="button"
                  disabled={!canJump || transitioning}
                  onClick={() => goToIndex(idx)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all ${
                    isCurrent
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : chk.is_passed
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      : canJump
                      ? "border-slate-200 bg-white text-slate-700 hover:border-blue-300"
                      : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"
                  }`}
                >
                  <span>Câu {idx + 1}</span>
                  {chk.is_passed && !isCurrent && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                  {!canJump && <Lock className="h-3 w-3 text-slate-400" />}
                </button>
              );
            })}
          </div>

          {/* Single Active Question Card */}
          {activeCheckpoint && (
            <div
              key={activeCheckpoint.id}
              className={`rounded-xl border p-4 transition-all duration-300 ${
                transitioning ? "opacity-60 translate-x-1" : "opacity-100 translate-x-0"
              } ${
                activeCheckpoint.is_passed
                  ? "border-emerald-200 bg-emerald-50/40"
                  : "border-slate-200 bg-white shadow-2xs"
              }`}
            >
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 font-mono text-xs font-bold text-blue-600">
                    Câu {activeIndex + 1}/{orderedCheckpoints.length} • Mục {activeCheckpoint.section_index ?? 1}
                  </span>
                  {activeCheckpoint.bloom_level && (
                    <BloomBadge level={activeCheckpoint.bloom_level as BloomLevel} />
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      activeCheckpoint.is_blocking
                        ? "bg-rose-50 border border-rose-200 text-rose-700"
                        : "bg-slate-100 border border-slate-200 text-slate-600"
                    }`}
                  >
                    {activeCheckpoint.is_blocking ? "Bắt buộc" : "Tùy chọn"}
                  </span>
                </div>
                {activeCheckpoint.is_passed && (
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã đạt
                  </span>
                )}
              </div>

              <p className="mb-3 text-sm font-semibold text-slate-900 leading-snug">
                {activeCheckpoint.question_text}
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(activeCheckpoint.options || {}).map(([key, val]) => (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-all ${
                      selectedMap[activeCheckpoint.id] === key
                        ? "border-blue-500 bg-blue-50/80 text-blue-900 ring-1 ring-blue-500 font-medium"
                        : "border-slate-200 bg-slate-50/60 text-slate-700 hover:border-slate-300 hover:bg-slate-100/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`chk-${activeCheckpoint.id}`}
                      checked={selectedMap[activeCheckpoint.id] === key}
                      disabled={Boolean(activeCheckpoint.is_passed) || transitioning}
                      onChange={() =>
                        setSelectedMap((p) => ({ ...p, [activeCheckpoint.id]: key }))
                      }
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-slate-900">{key}.</strong> {val}
                    </span>
                  </label>
                ))}
              </div>

              {feedbackMap[activeCheckpoint.id] && (
                <div
                  className={`mt-3 flex items-center gap-2 rounded-lg border p-2.5 text-xs font-medium ${
                    feedbackMap[activeCheckpoint.id].ok
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  {feedbackMap[activeCheckpoint.id].ok ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <span>
                    {feedbackMap[activeCheckpoint.id].ok
                      ? feedbackMap[activeCheckpoint.id].text
                      : "Chưa chính xác! Hãy đọc lại nội dung mục tương ứng và thử lại."}
                  </span>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <div>
                  {activeIndex > 0 && (
                    <MmButton
                      variant="secondary"
                      size="sm"
                      disabled={transitioning}
                      onClick={() => goToIndex(activeIndex - 1)}
                    >
                      ← Câu trước
                    </MmButton>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {!activeCheckpoint.is_passed ? (
                    <MmButton
                      variant="brand"
                      size="sm"
                      disabled={submittingId === activeCheckpoint.id || transitioning}
                      onClick={() => handleSubmitOne(activeCheckpoint)}
                    >
                      {submittingId === activeCheckpoint.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      <span>Kiểm tra đáp án</span>
                    </MmButton>
                  ) : activeIndex < orderedCheckpoints.length - 1 ? (
                    <MmButton
                      variant="brand"
                      size="sm"
                      disabled={
                        !orderedCheckpoints[activeIndex + 1].is_passed &&
                        activeIndex + 1 > firstUnpassedIdx
                      }
                      onClick={() => goToIndex(activeIndex + 1)}
                    >
                      <span>Câu tiếp theo</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </MmButton>
                  ) : null}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
