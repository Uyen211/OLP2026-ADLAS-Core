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
import { CheckCircle2, Lock } from "lucide-react";
import type { MaterialCheckpoint } from "../../../../types/learning";
import { VideoCheckpointPopup } from "./components/VideoCheckpointPopup";
import { useInteractiveVideo } from "./hooks/useInteractiveVideo";

export interface InteractiveVideoPlayerProps {
  courseId: string;
  src: string;
  storageKey?: string;
  checkpoints: MaterialCheckpoint[];
  isCompleted: boolean;
  onCheckpointPassed: (checkpointId: string) => void;
  onReadyToComplete: () => void;
}

export const InteractiveVideoPlayer: React.FC<InteractiveVideoPlayerProps> = ({
  courseId,
  src,
  storageKey,
  checkpoints,
  isCompleted,
  onCheckpointPassed,
  onReadyToComplete,
}) => {
  const player = useInteractiveVideo(
    courseId,
    storageKey,
    checkpoints,
    isCompleted,
    onCheckpointPassed,
    onReadyToComplete
  );

  return (
    <div
      className="space-y-4"
      onKeyDown={(e) => {
        if (!player.activeCheckpoint) return;
        if (["ArrowLeft", "ArrowRight", "MediaPlayPause"].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
        } else if (e.key === " " && (e.target as HTMLElement)?.tagName !== "BUTTON") {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-xl">
        <video
          ref={player.videoRef}
          controls={!player.activeCheckpoint}
          preload="metadata"
          src={src}
          onLoadedMetadata={(e) => player.setDuration(e.currentTarget.duration || 0)}
          onPlay={() => {
            if (player.activeCheckpoint && player.videoRef.current) {
              player.videoRef.current.pause();
            }
          }}
          onTimeUpdate={player.handleTimeUpdate}
          onSeeking={player.handleSeeking}
          onEnded={player.handleEnded}
          className="h-full w-full object-contain"
        />

        {player.activeCheckpoint && (
          <VideoCheckpointPopup
            checkpoint={player.activeCheckpoint}
            submitting={player.submitting}
            feedback={player.feedback}
            failStreak={player.activeFailStreak}
            onSelectOption={player.handleSelectOption}
            onManualRewind={player.handleManualRewind}
          />
        )}
      </div>

      {checkpoints.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-50 text-blue-600 font-bold text-xs">
                {checkpoints.filter((c) => c.is_passed).length}/{checkpoints.length}
              </div>
              <span className="font-bold text-slate-900">Mốc kiểm tra nhận thức trên Video</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                player.allBlockingPassed
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {player.allBlockingPassed ? (
                <>
                  <CheckCircle2 className="h-3 w-3" />
                  Đã hoàn thành tất cả mốc bắt buộc
                </>
              ) : (
                <>
                  <Lock className="h-3 w-3" />
                  Chặn tua vượt qua mốc chưa đạt
                </>
              )}
            </span>
          </div>

          <div className="relative my-3 h-2 w-full rounded-full bg-slate-100">
            {player.duration > 0 &&
              checkpoints.map((chk, idx) => {
                const pos = Math.min(98, Math.max(2, ((chk.stop_time_seconds ?? 0) / player.duration) * 100));
                return (
                  <div
                    key={chk.id}
                    style={{ left: `${pos}%` }}
                    title={`Mốc ${idx + 1} (${chk.stop_time_seconds ?? 0}s): ${chk.question_text}`}
                    className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                  >
                    <div
                      className={`h-4 w-4 rounded-full border-2 border-white shadow-md transition-transform group-hover:scale-125 ${
                        chk.is_passed
                          ? "bg-emerald-500 ring-2 ring-emerald-200"
                          : chk.is_blocking
                          ? "bg-amber-500 ring-2 ring-amber-200"
                          : "bg-blue-500 ring-2 ring-blue-200"
                      }`}
                    />
                  </div>
                );
              })}
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {checkpoints.map((chk, idx) => {
              const mm = Math.floor((chk.stop_time_seconds ?? 0) / 60);
              const ss = String(Math.floor((chk.stop_time_seconds ?? 0) % 60)).padStart(2, "0");
              return (
                <div
                  key={chk.id}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all ${
                    chk.is_passed
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-700"
                  }`}
                >
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {mm}:{ss}
                  </span>
                  <span>Mốc {idx + 1}</span>
                  {chk.is_passed ? (
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  ) : chk.is_blocking ? (
                    <Lock className="h-3 w-3 text-amber-600" />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
