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

import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type { MaterialCheckpoint } from "../../../../../types/learning";
import { showToast } from "../../../components/Toast";

export function useInteractiveVideo(
  courseId: string,
  storageKey: string | undefined,
  checkpoints: MaterialCheckpoint[],
  isCompleted: boolean,
  onCheckpointPassed: (checkpointId: string) => void,
  onReadyToComplete: () => void
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState(0);
  const [maxWatched, setMaxWatched] = useState<number>(() => {
    if (!storageKey) return 0;
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? Number(saved) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  });
  const [activeCheckpoint, setActiveCheckpoint] = useState<MaterialCheckpoint | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [failStreakMap, setFailStreakMap] = useState<Record<string, number>>({});
  const [completionTriggered, setCompletionTriggered] = useState(isCompleted);
  const lastTriggeredRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!storageKey) {
      setMaxWatched(0);
      return;
    }
    try {
      const saved = localStorage.getItem(storageKey);
      const parsed = saved ? Number(saved) : 0;
      setMaxWatched(Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
    } catch {
      setMaxWatched(0);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || maxWatched <= 0) return;
    try {
      localStorage.setItem(storageKey, String(Math.floor(maxWatched)));
    } catch {
      // Ignore storage quota errors
    }
  }, [storageKey, maxWatched]);

  const earliestBlockingStop = useMemo(() => {
    const unpassed = checkpoints
      .filter((c) => c.is_blocking && !c.is_passed && c.stop_time_seconds !== null && c.stop_time_seconds !== undefined)
      .sort((a, b) => (a.stop_time_seconds ?? 0) - (b.stop_time_seconds ?? 0));
    return unpassed.length > 0 ? unpassed[0].stop_time_seconds! : Infinity;
  }, [checkpoints]);

  const lastPassedStop = useMemo(() => {
    const passed = checkpoints
      .filter((c) => c.is_passed && c.stop_time_seconds !== null && c.stop_time_seconds !== undefined)
      .map((c) => c.stop_time_seconds!);
    return passed.length > 0 ? Math.max(...passed) : 0;
  }, [checkpoints]);

  const allBlockingPassed = useMemo(
    () => checkpoints.filter((c) => c.is_blocking).every((c) => c.is_passed),
    [checkpoints]
  );

  const rewindAndResume = (chk: MaterialCheckpoint, msg: string) => {
    setFeedback({ type: "err", text: msg });
    lastTriggeredRef.current[chk.id] = Date.now();
    setTimeout(() => {
      setActiveCheckpoint(null);
      setFeedback(null);
      if (videoRef.current) {
        const stopAt = chk.stop_time_seconds ?? videoRef.current.currentTime;
        const rewindDelta = Math.min(chk.rewind_seconds ?? 15, stopAt);
        videoRef.current.currentTime = Math.max(0, stopAt - rewindDelta);
        videoRef.current.play().catch(() => {});
      }
    }, 1500);
  };

  const handleTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || activeCheckpoint) return;
    const current = vid.currentTime;

    const nextMax = current > maxWatched && current <= earliestBlockingStop + 0.5 ? current : maxWatched;
    if (nextMax > maxWatched) setMaxWatched(nextMax);

    const pending = checkpoints
      .filter((c) => !c.is_passed && c.stop_time_seconds !== null && c.stop_time_seconds !== undefined)
      .sort((a, b) => (a.stop_time_seconds ?? 0) - (b.stop_time_seconds ?? 0));

    for (const chk of pending) {
      const stopAt = chk.stop_time_seconds!;
      if (Date.now() - (lastTriggeredRef.current[chk.id] || 0) < 3000) continue;
      if (current >= stopAt) {
        vid.pause();
        if (Math.abs(current - stopAt) > 1.5) vid.currentTime = stopAt;
        setActiveCheckpoint(chk);
        setFeedback(null);
        break;
      }
    }

    if (!completionTriggered && duration > 0 && Math.max(current, nextMax) / duration >= 0.8 && allBlockingPassed) {
      setCompletionTriggered(true);
      onReadyToComplete();
    }
  };

  const handleSeeking = () => {
    const vid = videoRef.current;
    if (!vid) return;
    const cap = Math.min(Math.max(maxWatched + 1, lastPassedStop + 1, 0), earliestBlockingStop);
    if (vid.currentTime > cap + 0.8) {
      vid.currentTime = Math.max(0, cap - 0.5);
      showToast("warning", "Bạn cần hoàn thành các mốc kiểm tra trước khi tua vượt.");
    }
  };

  const handleEnded = () => {
    if (!completionTriggered && allBlockingPassed) {
      setCompletionTriggered(true);
      onReadyToComplete();
    } else if (!allBlockingPassed) {
      showToast("warning", "Bạn vẫn còn câu hỏi điểm dừng bắt buộc chưa hoàn thành.");
    }
  };

  const handleSelectOption = async (optKey: string) => {
    if (!activeCheckpoint || submitting || feedback?.type === "ok") return;
    setSubmitting(true);
    try {
      const res = await learningService.submitCheckpoint(courseId, activeCheckpoint.id, optKey);
      if (res.is_correct) {
        setFailStreakMap((prev) => ({ ...prev, [activeCheckpoint.id]: 0 }));
        setFeedback({ type: "ok", text: "Chính xác! Video sẽ tiếp tục phát." });
        onCheckpointPassed(activeCheckpoint.id);
        setTimeout(() => {
          setActiveCheckpoint(null);
          setFeedback(null);
          videoRef.current?.play().catch(() => {});
        }, 1200);
      } else {
        const nextStreak = (failStreakMap[activeCheckpoint.id] || 0) + 1;
        setFailStreakMap((prev) => ({ ...prev, [activeCheckpoint.id]: nextStreak }));
        if (nextStreak >= 3) {
          setFeedback({
            type: "err",
            text: "Chưa chính xác! Hãy đọc kỹ gợi ý bên dưới và chọn lại đáp án.",
          });
        } else {
          rewindAndResume(activeCheckpoint, res.message);
        }
      }
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể gửi câu trả lời.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualRewind = () => {
    if (!activeCheckpoint) return;
    rewindAndResume(
      activeCheckpoint,
      `Đang lùi lại ${Math.min(activeCheckpoint.rewind_seconds ?? 15, activeCheckpoint.stop_time_seconds ?? 0)} giây để bạn nghe lại.`
    );
  };

  return {
    videoRef,
    duration,
    setDuration,
    activeCheckpoint,
    submitting,
    feedback,
    activeFailStreak: activeCheckpoint ? failStreakMap[activeCheckpoint.id] || 0 : 0,
    allBlockingPassed,
    handleTimeUpdate,
    handleSeeking,
    handleEnded,
    handleSelectOption,
    handleManualRewind,
  };
}
