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

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type {
  LearningMaterial,
  MaterialCheckpoint,
  MaterialStructuredContent,
} from "../../../../../types/learning";
import { showToast } from "../../../components/Toast";
import { formatTimecode } from "../VideoTimelineTrack";
import { useCheckpointAiDistribute } from "./useCheckpointAiDistribute";
import { useCheckpointForm } from "./useCheckpointForm";

export type CheckpointPanelMode = "list" | "form" | "ai_distribute";

export function useCheckpointEditor(
  open: boolean,
  courseId: string,
  material: LearningMaterial | null
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [checkpoints, setCheckpoints] = useState<MaterialCheckpoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [structuredContent, setStructuredContent] = useState<MaterialStructuredContent | null>(null);
  const [structuredLoading, setStructuredLoading] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(1);

  const [panelMode, setPanelMode] = useState<CheckpointPanelMode>("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isVideo = material?.material_type === "VIDEO";
  const supportsAiDoc =
    !isVideo && (material?.material_type === "PDF" || material?.material_type === "SLIDE");

  const sortedCheckpoints = useMemo(
    () =>
      [...checkpoints].sort((a, b) =>
        isVideo
          ? (a.stop_time_seconds ?? 0) - (b.stop_time_seconds ?? 0)
          : (a.section_index ?? 1) - (b.section_index ?? 1)
      ),
    [checkpoints, isVideo]
  );

  const loadCheckpoints = useCallback(async () => {
    if (!material) return;
    setLoading(true);
    try {
      setCheckpoints(await learningService.listCheckpoints(courseId, material.id));
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải danh sách điểm dừng.");
    } finally {
      setLoading(false);
    }
  }, [courseId, material]);

  const form = useCheckpointForm(courseId, material, isVideo, loadCheckpoints, (id) => {
    setSelectedId(id);
    setPanelMode("list");
  });
  const { resetForm } = form;

  const ai = useCheckpointAiDistribute(
    courseId,
    material,
    loadCheckpoints,
    () => setPanelMode("list"),
    () => setPanelMode("ai_distribute")
  );
  const { resetAiDistribute } = ai;

  useEffect(() => {
    if (!open || !material) return;
    resetForm(0);
    setPanelMode("list");
    setSelectedId(null);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setCurrentPageIndex(1);
    setStructuredContent(null);
    resetAiDistribute();
    void loadCheckpoints();

    let createdUrl: string | null = null;
    if (isVideo && material.file_url) {
      if (material.file_url.startsWith("http")) {
        setVideoUrl(material.file_url);
      } else {
        learningService
          .fetchMaterialPreviewBlob(courseId, material.id)
          .then(({ blob }) => {
            createdUrl = URL.createObjectURL(blob);
            setVideoUrl(createdUrl);
          })
          .catch(() => setVideoUrl(null));
      }
    } else {
      setVideoUrl(null);
      if (material.file_url && !material.file_url.startsWith("http")) {
        setStructuredLoading(true);
        learningService
          .getMaterialStructuredContent(courseId, material.id)
          .then((res) => setStructuredContent(res))
          .catch(() => setStructuredContent(null))
          .finally(() => setStructuredLoading(false));
      }
    }
    return () => {
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [open, material, isVideo, courseId, loadCheckpoints, resetForm, resetAiDistribute]);

  const seekVideoTo = useCallback(
    (secs: number, pauseAfterSeek = false) => {
      const clamped = Math.max(0, duration > 0 ? Math.min(duration, secs) : secs);
      setCurrentTime(clamped);
      if (videoRef.current) {
        videoRef.current.currentTime = clamped;
        if (pauseAfterSeek) {
          videoRef.current.pause();
          setIsPlaying(false);
        }
      }
    },
    [duration]
  );

  const togglePlayPause = useCallback(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleOpenAddAtCurrentTime = () => {
    if (videoRef.current && !videoRef.current.paused) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
    resetForm(Math.floor(currentTime));
    setSelectedId(null);
    setPanelMode("form");
  };

  const handleOpenAddAtSection = (targetSection: number) => {
    resetForm(0);
    form.setSectionIndex(targetSection);
    setSelectedId(null);
    setPanelMode("form");
  };

  const handleSelectCheckpoint = (chk: MaterialCheckpoint) => {
    setSelectedId(chk.id);
    if (isVideo && chk.stop_time_seconds !== null && chk.stop_time_seconds !== undefined) {
      seekVideoTo(chk.stop_time_seconds, true);
    } else if (!isVideo && chk.section_index) {
      setCurrentPageIndex(chk.section_index);
    }
  };

  const handleMoveSectionCheckpoint = async (checkpointId: string, newSectionIndex: number) => {
    const previous = checkpoints;
    setCheckpoints((prev) =>
      prev.map((c) => (c.id === checkpointId ? { ...c, section_index: newSectionIndex } : c))
    );
    setSelectedId(checkpointId);
    setCurrentPageIndex(newSectionIndex);
    if (form.editingId === checkpointId) form.setSectionIndex(newSectionIndex);
    try {
      await learningService.updateCheckpoint(courseId, checkpointId, { section_index: newSectionIndex });
      showToast("success", `Đã chuyển câu hỏi sang Trang/Slide ${newSectionIndex}`);
    } catch (err) {
      setCheckpoints(previous);
      showToast("error", err instanceof ApiError ? err.message : "Không thể dời vị trí câu hỏi.");
    }
  };

  const handleEdit = (chk: MaterialCheckpoint) => {
    setSelectedId(chk.id);
    form.populateFromCheckpoint(chk);
    setPanelMode("form");
    if (isVideo && chk.stop_time_seconds !== null && chk.stop_time_seconds !== undefined) {
      seekVideoTo(chk.stop_time_seconds, true);
    }
  };

  const handleMoveCheckpoint = async (checkpointId: string, newSeconds: number) => {
    const previous = checkpoints;
    setCheckpoints((prev) =>
      prev.map((c) => (c.id === checkpointId ? { ...c, stop_time_seconds: newSeconds } : c))
    );
    setSelectedId(checkpointId);
    if (form.editingId === checkpointId) form.setStopTimeSeconds(newSeconds);
    try {
      await learningService.updateCheckpoint(courseId, checkpointId, { stop_time_seconds: newSeconds });
      showToast("success", `Đã dời mốc câu hỏi đến ${formatTimecode(newSeconds)}`);
    } catch (err) {
      setCheckpoints(previous);
      showToast("error", err instanceof ApiError ? err.message : "Không thể cập nhật vị trí mốc.");
    }
  };

  const handleDelete = async (checkpointId: string) => {
    try {
      await learningService.deleteCheckpoint(courseId, checkpointId);
      showToast("success", "Đã xóa điểm dừng kiểm tra.");
      if (form.editingId === checkpointId) {
        resetForm(0);
        setPanelMode("list");
      }
      if (selectedId === checkpointId) setSelectedId(null);
      await loadCheckpoints();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa điểm dừng.");
    }
  };

  return {
    videoRef,
    checkpoints,
    sortedCheckpoints,
    loading,
    videoUrl,
    duration,
    setDuration,
    currentTime,
    setCurrentTime,
    isPlaying,
    setIsPlaying,
    structuredContent,
    structuredLoading,
    currentPageIndex,
    setCurrentPageIndex,
    panelMode,
    setPanelMode,
    selectedId,
    isVideo,
    supportsAiDoc,
    seekVideoTo,
    togglePlayPause,
    handleOpenAddAtCurrentTime,
    handleOpenAddAtSection,
    handleSelectCheckpoint,
    handleMoveSectionCheckpoint,
    handleEdit,
    handleMoveCheckpoint,
    handleDelete,
    ...form,
    ...ai,
  };
}
