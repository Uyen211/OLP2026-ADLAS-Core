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
import { Loader2, Pause, Play, Plus, RotateCcw, RotateCw } from "lucide-react";
import type { MaterialCheckpoint } from "../../../../../types/learning";
import { VideoTimelineTrack, formatTimecode } from "../VideoTimelineTrack";

interface Props {
  videoRef: React.RefObject<HTMLVideoElement>;
  videoUrl: string | null;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  checkpoints: MaterialCheckpoint[];
  selectedCheckpointId: string | null;
  onSetDuration: (d: number) => void;
  onSetCurrentTime: (t: number) => void;
  onSetIsPlaying: (p: boolean) => void;
  onTogglePlayPause: () => void;
  onSeekVideoTo: (sec: number, pauseAfterSeek?: boolean) => void;
  onAddAtCurrentTime: () => void;
  onSelectCheckpoint: (chk: MaterialCheckpoint) => void;
  onMoveCheckpoint: (checkpointId: string, newSeconds: number) => void;
}

export const VideoCheckpointStage: React.FC<Props> = ({
  videoRef,
  videoUrl,
  duration,
  currentTime,
  isPlaying,
  checkpoints,
  selectedCheckpointId,
  onSetDuration,
  onSetCurrentTime,
  onSetIsPlaying,
  onTogglePlayPause,
  onSeekVideoTo,
  onAddAtCurrentTime,
  onSelectCheckpoint,
  onMoveCheckpoint,
}) => {
  return (
    <div className="flex flex-col justify-between gap-3 overflow-y-auto bg-slate-950 p-5 lg:col-span-7">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black shadow-lg">
        {videoUrl ? (
          <video
            ref={videoRef}
            src={videoUrl}
            preload="metadata"
            onClick={onTogglePlayPause}
            onLoadedMetadata={(e) => onSetDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => onSetCurrentTime(e.currentTarget.currentTime)}
            onPlay={() => onSetIsPlaying(true)}
            onPause={() => onSetIsPlaying(false)}
            onEnded={() => onSetIsPlaying(false)}
            className="h-full w-full cursor-pointer object-contain"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Đang tải nguồn video...
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePlayPause}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white text-slate-950 shadow transition-transform hover:scale-105"
            title={isPlaying ? "Tạm dừng" : "Phát video"}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => onSeekVideoTo(currentTime - 5)}
              className="inline-flex items-center gap-0.5 rounded px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Lùi 5 giây"
            >
              <RotateCcw className="h-3 w-3" />
              <span>5s</span>
            </button>
            <button
              type="button"
              onClick={() => onSeekVideoTo(currentTime - 1)}
              className="rounded px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Lùi 1 giây"
            >
              -1s
            </button>
            <button
              type="button"
              onClick={() => onSeekVideoTo(currentTime + 1)}
              className="rounded px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Tiến 1 giây"
            >
              +1s
            </button>
            <button
              type="button"
              onClick={() => onSeekVideoTo(currentTime + 5)}
              className="inline-flex items-center gap-0.5 rounded px-2 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Tiến 5 giây"
            >
              <span>5s</span>
              <RotateCw className="h-3 w-3" />
            </button>
          </div>

          <span className="ml-2 font-mono text-sm font-bold text-white">
            {formatTimecode(currentTime)}{" "}
            <span className="font-normal text-slate-400">/ {formatTimecode(duration)}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onAddAtCurrentTime}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md transition-colors hover:bg-amber-400"
        >
          <Plus className="h-4 w-4" />
          <span>Thêm câu hỏi tại {formatTimecode(currentTime)}</span>
        </button>
      </div>

      <VideoTimelineTrack
        duration={duration}
        currentTime={currentTime}
        checkpoints={checkpoints}
        selectedCheckpointId={selectedCheckpointId}
        onScrubVideo={(sec) => onSeekVideoTo(sec, true)}
        onSelectCheckpoint={onSelectCheckpoint}
        onMoveCheckpoint={onMoveCheckpoint}
      />
    </div>
  );
};
