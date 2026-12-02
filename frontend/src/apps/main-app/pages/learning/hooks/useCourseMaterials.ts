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

import { useCallback, useEffect, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type { LearningMaterial, LearningModule } from "../../../../../types/learning";
import { showToast } from "../../../components/Toast";

export function useCourseMaterials(courseId: string, canEdit: boolean, sourceId: string | null) {
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [viewingMaterial, setViewingMaterial] = useState<LearningMaterial | null>(null);
  const [completedMaterials, setCompletedMaterials] = useState<Record<string, boolean>>({});
  const [deletingModule, setDeletingModule] = useState<LearningModule | null>(null);
  const [deletingMaterial, setDeletingMaterial] = useState<LearningMaterial | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadModules = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await learningService.listModules(courseId);
      setModules(data);
      const initialExpanded: Record<string, boolean> = {};
      data.forEach((m, idx) => {
        initialExpanded[m.id] = idx < 2;
      });
      setExpandedModules((prev) => ({ ...initialExpanded, ...prev }));
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Không thể tải danh sách bài học.";
      setLoadError(msg);
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadModules();
  }, [loadModules]);

  useEffect(() => {
    if (!sourceId) return;
    const source = modules
      .filter((module) => canEdit || !module.is_locked)
      .flatMap((module) => module.materials)
      .find((item) => item.id === sourceId);
    if (source) setViewingMaterial(source);
  }, [canEdit, modules, sourceId]);

  const toggleExpand = useCallback((modId: string) => {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  }, []);

  const handleReorder = useCallback(
    async (index: number, direction: -1 | 1) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= modules.length) return;
      const newList = [...modules];
      const [moved] = newList.splice(index, 1);
      newList.splice(targetIdx, 0, moved);
      setModules(newList);
      try {
        const reordered = await learningService.reorderModules(
          courseId,
          newList.map((m) => m.id)
        );
        setModules(reordered);
        showToast("success", "Đã cập nhật thứ tự bài học.");
      } catch (err) {
        showToast("error", err instanceof ApiError ? err.message : "Lỗi khi sắp xếp bài học.");
        await loadModules();
      }
    },
    [courseId, loadModules, modules]
  );

  const handleToggleModulePublish = useCallback(
    async (mod: LearningModule) => {
      try {
        const updated = await learningService.toggleModulePublish(courseId, mod.id, !mod.is_published);
        setModules((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        showToast("success", `Đã ${updated.is_published ? "xuất bản" : "chuyển về nháp"} bài học.`);
      } catch (err) {
        showToast("error", err instanceof ApiError ? err.message : "Lỗi khi đổi trạng thái bài học.");
      }
    },
    [courseId]
  );

  const handleDeleteModule = useCallback(async () => {
    if (!deletingModule) return;
    setActionLoading(true);
    try {
      await learningService.deleteModule(courseId, deletingModule.id);
      showToast("success", `Đã xóa bài học: ${deletingModule.title}`);
      setDeletingModule(null);
      await loadModules();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa bài học.");
    } finally {
      setActionLoading(false);
    }
  }, [courseId, deletingModule, loadModules]);

  const handleToggleMaterialPublish = useCallback(
    async (mat: LearningMaterial) => {
      try {
        const updated = await learningService.toggleMaterialPublish(courseId, mat.id, !mat.is_published);
        setModules((prev) =>
          prev.map((m) =>
            m.id === updated.module_id
              ? { ...m, materials: m.materials.map((x) => (x.id === updated.id ? updated : x)) }
              : m
          )
        );
        showToast("success", `Đã ${updated.is_published ? "công bố" : "ẩn"} học liệu.`);
      } catch (err) {
        showToast("error", err instanceof ApiError ? err.message : "Lỗi khi cập nhật học liệu.");
      }
    },
    [courseId]
  );

  const handleDeleteMaterial = useCallback(async () => {
    if (!deletingMaterial) return;
    setActionLoading(true);
    try {
      await learningService.deleteMaterial(courseId, deletingMaterial.id);
      showToast("success", `Đã xóa học liệu: ${deletingMaterial.title}`);
      setDeletingMaterial(null);
      await loadModules();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa học liệu.");
    } finally {
      setActionLoading(false);
    }
  }, [courseId, deletingMaterial, loadModules]);

  const handleDownloadMaterial = useCallback(
    async (mat: LearningMaterial) => {
      if (!mat.file_url) return;
      if (mat.file_url.startsWith("http://") || mat.file_url.startsWith("https://")) {
        window.open(mat.file_url, "_blank");
        return;
      }
      const ext = mat.file_url.split(".").pop() || "bin";
      try {
        await learningService.downloadMaterialFile(courseId, mat.id, `${mat.title}.${ext}`);
      } catch (err) {
        showToast(
          "error",
          err instanceof ApiError ? err.message : "Không thể tải xuống tệp học liệu."
        );
      }
    },
    [courseId]
  );

  return {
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
  };
}
