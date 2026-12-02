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

import { useCallback, useEffect, useMemo, useState } from "react";
import { learningService, socraticService } from "../../../../../services/learningService";
import { useExamGuard } from "../../../../../stores/examGuard";
import type {
  LearningMaterial,
  MaterialCheckpoint,
  MaterialStructuredContent,
  SocraticExercise,
} from "../../../../../types/learning";

export function isExternalHttpUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url));
}

export function extractYoutubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  );
  return match ? match[1] : null;
}

export function computeDocLockedFromIndex(
  checkpoints: MaterialCheckpoint[],
  passedIds: Set<string>
): number | null {
  let minLocked: number | null = null;
  for (const cp of checkpoints) {
    const passed = cp.is_passed || passedIds.has(cp.id);
    if (cp.is_blocking && !passed && cp.section_index !== null && cp.section_index !== undefined) {
      if (minLocked === null || cp.section_index < minLocked) {
        minLocked = cp.section_index;
      }
    }
  }
  return minLocked;
}

interface UseMaterialViewerArgs {
  courseId: string;
  material: LearningMaterial;
  initialPosition?: number;
  isCompleted: boolean;
  onCompleted?: (materialId: string) => void;
}

export function useMaterialViewer({
  courseId,
  material,
  initialPosition = 1,
  isCompleted,
  onCompleted,
}: UseMaterialViewerArgs) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkpoints, setCheckpoints] = useState<MaterialCheckpoint[]>([]);
  const [passedIds, setPassedIds] = useState<Set<string>>(() => new Set());
  const [socraticExercises, setSocraticExercises] = useState<SocraticExercise[]>([]);
  const [structuredContent, setStructuredContent] = useState<MaterialStructuredContent | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState("");
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [completedLocal, setCompletedLocal] = useState(isCompleted);
  const [videoReadyToComplete, setVideoReadyToComplete] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setCompletedLocal(isCompleted);
  }, [isCompleted, material.id]);

  useEffect(() => {
    useExamGuard.setState({
      context: { course: courseId, material_id: material.id, section_index: currentPageIndex },
    });
    return () => {
      useExamGuard.setState({ context: undefined });
    };
  }, [courseId, material.id, currentPageIndex]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    const socraticController = new AbortController();

    const load = async () => {
      setLoading(true);
      setError(null);
      setStructuredContent(null);
      setPreviewUrl(null);
      setPreviewMime("");
      setTextPreview(null);
      setCurrentPageIndex(Math.max(0, initialPosition - 1));
      setVideoReadyToComplete(false);

      try {
        const [cpList, exList] = await Promise.all([
          learningService.listCheckpoints(courseId, material.id).catch(() => []),
          socraticService
            .listExercises(courseId, material.id, socraticController.signal)
            .catch(() => []),
        ]);
        if (!active) return;

        setCheckpoints(cpList);
        setPassedIds(new Set(cpList.filter((cp) => cp.is_passed).map((cp) => cp.id)));
        setSocraticExercises(exList.filter((ex) => !ex.archived_at));

        const fileUrl = material.file_url;
        if (!fileUrl) return;

        if (isExternalHttpUrl(fileUrl)) {
          return;
        }

        if (material.material_type !== "VIDEO") {
          const structured = await learningService
            .getMaterialStructuredContent(courseId, material.id)
            .catch(() => null);
          if (!active) return;
          if (structured && structured.content_kind !== "UNSUPPORTED" && structured.items.length > 0) {
            setStructuredContent(structured);
            return;
          }
        }

        const { blob, contentType } = await learningService.fetchMaterialPreviewBlob(
          courseId,
          material.id
        );
        if (!active) return;
        setPreviewMime(contentType);

        if (contentType.startsWith("text/")) {
          setTextPreview(await blob.text());
        } else {
          objectUrl = URL.createObjectURL(blob);
          setPreviewUrl(objectUrl);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Không thể tải nội dung học liệu.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
      socraticController.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [courseId, material.id, material.file_url, material.material_type]);

  const handleCheckpointPassed = useCallback((checkpointId: string) => {
    setPassedIds((prev) => {
      const next = new Set(prev);
      next.add(checkpointId);
      return next;
    });
    setCheckpoints((prev) =>
      prev.map((cp) => (cp.id === checkpointId ? { ...cp, is_passed: true } : cp))
    );
  }, []);

  const handleCompleteMaterial = useCallback(async () => {
    if (completing || completedLocal) return;
    setCompleting(true);
    setError(null);
    try {
      await learningService.completeMaterial(courseId, material.id);
      setCompletedLocal(true);
      onCompleted?.(material.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đánh dấu hoàn thành học liệu.");
    } finally {
      setCompleting(false);
    }
  }, [completing, completedLocal, courseId, material.id, onCompleted]);

  const handleDownload = useCallback(async () => {
    if (!material.file_url || downloading) return;
    setDownloading(true);
    try {
      const filename = material.file_url.split("/").pop() || `${material.title}.bin`;
      await learningService.downloadMaterialFile(courseId, material.id, filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải xuống tệp học liệu.");
    } finally {
      setDownloading(false);
    }
  }, [courseId, material.id, material.file_url, material.title, downloading]);

  const lockedFromIndex = useMemo(
    () => computeDocLockedFromIndex(checkpoints, passedIds),
    [checkpoints, passedIds]
  );

  const visibleExercises = useMemo(() => {
    if (material.material_type === "VIDEO") return socraticExercises;
    const hasStructured = Boolean(structuredContent && structuredContent.items.length > 0);
    if (!hasStructured) return socraticExercises;
    return socraticExercises.filter((ex) => ex.section_index === currentPageIndex);
  }, [socraticExercises, material.material_type, structuredContent, currentPageIndex]);

  return {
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
  };
}
