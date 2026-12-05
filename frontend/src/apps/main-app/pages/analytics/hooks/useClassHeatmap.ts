// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { useEffect, useMemo, useState } from "react";
import { createSwrCache } from "../../../../../core/utils/swrCache";
import {
  type AtRiskListResponse,
  type AtRiskStudent,
  type CellDetail,
  type HeatmapCell,
  type HeatmapMatrixResponse,
  type SourceFilter,
  heatmapService,
} from "../../../../../services/heatmapService";

export function cellKey(cell: HeatmapCell) {
  return `${cell.week_number}:${cell.lo_id}`;
}

const heatmapCache = createSwrCache<HeatmapMatrixResponse>();
const atRiskCache = createSwrCache<AtRiskListResponse>();

export function useClassHeatmap(courseId: string) {
  const [activeTab, setActiveTab] = useState<"heatmap" | "at-risk">("heatmap");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("ALL");
  const heatmapCacheKey = `${courseId}:${sourceFilter}`;
  const [matrix, setMatrix] = useState<HeatmapMatrixResponse | null>(() =>
    courseId ? (heatmapCache.get(heatmapCacheKey) ?? null) : null
  );
  const [atRisk, setAtRisk] = useState<AtRiskListResponse | null>(() =>
    courseId ? (atRiskCache.get(courseId) ?? null) : null
  );
  const [preferredCellKey, setPreferredCellKey] = useState<string | null>(null);
  const [preferredWeek, setPreferredWeek] = useState<number | null>(null);
  const [cellResult, setCellResult] = useState<{ cell: HeatmapCell; detail: CellDetail | null } | null>(null);
  const [loading, setLoading] = useState(() => !heatmapCache.has(heatmapCacheKey));
  const [recomputing, setRecomputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recipient, setRecipient] = useState<AtRiskStudent | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!courseId) return;
    let current = true;
    const cacheKey = `${courseId}:${sourceFilter}`;
    if (!heatmapCache.has(cacheKey)) setLoading(true);
    setError(null);
    void Promise.all([
      heatmapService.getHeatmap(courseId, sourceFilter),
      heatmapService.getAtRiskStudents(courseId),
    ])
      .then(([heatmapRes, atRiskRes]) => {
        heatmapCache.set(cacheKey, heatmapRes);
        atRiskCache.set(courseId, atRiskRes);
        if (!current) return;
        setMatrix(heatmapRes);
        setAtRisk(atRiskRes);
      })
      .catch((err) => {
        if (current) {
          setError(
            err instanceof Error
              ? err.message
              : "Không thể tải dữ liệu chẩn đoán sư phạm. Vui lòng thử lại."
          );
        }
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [courseId, sourceFilter]);

  const handleRecompute = async () => {
    if (!courseId) return;
    setRecomputing(true);
    try {
      const refreshed = await heatmapService.recomputeHeatmap(courseId);
      for (const key of heatmapCache.keys()) {
        if (key.startsWith(`${courseId}:`)) heatmapCache.delete(key);
      }
      heatmapCache.set(`${courseId}:ALL`, refreshed);
      setMatrix(refreshed);
      setPreferredWeek(null);
      setSourceFilter("ALL");
      const atRiskRes = await heatmapService.getAtRiskStudents(courseId);
      atRiskCache.set(courseId, atRiskRes);
      setAtRisk(atRiskRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Làm mới chẩn đoán thất bại.");
    } finally {
      setRecomputing(false);
    }
  };

  const sendReminder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!recipient || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      await heatmapService.sendReminder(courseId, recipient.student_id, message.trim());
      setNotice(`Đã gửi nhắc nhở riêng đến ${recipient.full_name}.`);
      setRecipient(null);
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi nhắc nhở.");
    } finally {
      setSending(false);
    }
  };

  const cellLookup = useMemo(() => {
    const map = new Map<string, HeatmapCell>();
    if (matrix?.course_id !== courseId || matrix.source_filter !== sourceFilter) return map;
    for (const cell of matrix.cells) {
      map.set(cellKey(cell), cell);
    }
    return map;
  }, [courseId, matrix, sourceFilter]);

  const focusedCell = useMemo(() => {
    const preferred = preferredCellKey ? cellLookup.get(preferredCellKey) : undefined;
    if (preferred && preferred.status !== "NO_DATA") return preferred;
    const cells = [...cellLookup.values()].filter((cell) => cell.status !== "NO_DATA");
    return cells.sort(
      (a, b) =>
        Number(a.is_low_coverage) - Number(b.is_low_coverage) ||
        (b.adjusted_rate ?? 0) - (a.adjusted_rate ?? 0)
    )[0];
  }, [cellLookup, preferredCellKey]);

  useEffect(() => {
    if (!focusedCell) return;
    let current = true;
    const { week_number: week, lo_id: loId } = focusedCell;
    void heatmapService
      .getCellDetail(courseId, week, loId, sourceFilter)
      .then((detail) => {
        if (current) setCellResult({ cell: focusedCell, detail });
      })
      .catch(() => {
        if (current) setCellResult({ cell: focusedCell, detail: null });
      });
    return () => {
      current = false;
    };
  }, [courseId, focusedCell, sourceFilter]);

  const activeDetail = cellResult?.cell === focusedCell ? cellResult : null;
  const selectedCell = activeDetail?.detail ?? null;
  const planWeek =
    preferredWeek !== null && matrix?.weeks.includes(preferredWeek)
      ? preferredWeek
      : focusedCell?.week_number ?? matrix?.weeks[0];
  const weekPlan = matrix?.teaching_plans.find((plan) => plan.week_number === planWeek);

  return {
    activeTab,
    setActiveTab,
    sourceFilter,
    setSourceFilter,
    matrix,
    atRisk,
    cellLookup,
    focusedCell,
    activeDetail,
    selectedCell,
    planWeek,
    weekPlan,
    setPreferredCellKey,
    setPreferredWeek,
    loading,
    recomputing,
    error,
    handleRecompute,
    recipient,
    setRecipient,
    message,
    setMessage,
    sending,
    notice,
    setNotice,
    sendReminder,
  };
}
