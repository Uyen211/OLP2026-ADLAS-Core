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

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatFixedScore } from "../../../../../core/utils/numberFormat";
import { ApiError } from "../../../../../services/httpClient";
import { gradebookService } from "../../../../../services/gradebookService";
import { showToast } from "../../../components/Toast";
import type {
  CalculationBreakdown,
  GradeCategoryKey,
  GradebookPageData,
  StudentGrade,
} from "../../../../../types/gradebook";

export const CATEGORY_LABELS: Record<GradeCategoryKey, string> = {
  attendance: "Chuyên cần",
  assignments: "Bài tập",
  midterm: "Giữa kỳ",
  final: "Cuối kỳ",
};

export const CATEGORY_ORDER: GradeCategoryKey[] = ["attendance", "assignments", "midterm", "final"];
const CATEGORY_ORDER_INDEX: Record<GradeCategoryKey, number> = {
  attendance: 0,
  assignments: 1,
  midterm: 2,
  final: 3,
};

const gradebookCache = new Map<string, GradebookPageData>();
const publicationCache = new Map<string, Awaited<ReturnType<typeof gradebookService.getPublicationStatus>>>();

export const scoreText = (value: number | string | null | undefined) => formatFixedScore(value, 1);

export function useGradebook(courseId: string) {
  const cachedData = courseId ? (gradebookCache.get(courseId) ?? null) : null;
  const cachedPub = courseId ? (publicationCache.get(courseId) ?? null) : null;
  const [data, setData] = useState<GradebookPageData | null>(cachedData);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [detail, setDetail] = useState<{ student: StudentGrade; breakdown: CalculationBreakdown } | null>(null);
  const [editStudent, setEditStudent] = useState<StudentGrade | null>(null);
  const [importModal, setImportModal] = useState(false);
  const [importPreview, setImportPreview] = useState<Awaited<ReturnType<typeof gradebookService.previewImport>> | null>(null);
  const [importSourceType, setImportSourceType] = useState("EXCEL");
  const [groupWeights, setGroupWeights] = useState<Record<string, string>>({});
  const [groupSettings, setGroupSettings] = useState<
    Record<
      string,
      {
        category_scope: GradeCategoryKey;
        distribution_mode: "EQUAL" | "CUSTOM" | "MULTIPLIER";
        drop_lowest_count: number;
        is_hurdle: boolean;
        hurdle_min_score: number | null;
        is_active: boolean;
      }
    >
  >({});
  const [categoryWeights, setCategoryWeights] = useState<Record<GradeCategoryKey, string>>({
    assignments: "0",
    attendance: "0",
    final: "0",
    midterm: "0",
  });
  const [publication, setPublication] = useState<Awaited<ReturnType<typeof gradebookService.getPublicationStatus>> | null>(cachedPub);
  const [lockDialog, setLockDialog] = useState(false);
  const [lockPhrase, setLockPhrase] = useState("");
  const [unlockDialog, setUnlockDialog] = useState(false);
  const [unlockReference, setUnlockReference] = useState("");
  const [unlockReason, setUnlockReason] = useState("");

  const load = useCallback(async () => {
    if (!courseId) return;
    if (!gradebookCache.has(courseId)) setBusy(true);
    setError("");
    try {
      const [next, pub] = await Promise.all([
        gradebookService.get(courseId),
        gradebookService.getPublicationStatus(courseId),
      ]);
      gradebookCache.set(courseId, next);
      publicationCache.set(courseId, pub);
      setData(next);
      setPublication(pub);
      setCategoryWeights(
        Object.fromEntries(next.categories.map((c) => [c.category_key, String(c.weight_percent)])) as Record<GradeCategoryKey, string>
      );
      setGroupWeights(Object.fromEntries(next.groups.map((g) => [g.id, String(g.weight_percent)])));
      setGroupSettings(
        Object.fromEntries(
          next.groups.map((g) => [
            g.id,
            {
              category_scope: g.category_scope,
              distribution_mode: g.distribution_mode,
              drop_lowest_count: g.drop_lowest_count,
              is_hurdle: g.is_hurdle,
              hurdle_min_score: g.hurdle_min_score,
              is_active: g.is_active,
            },
          ])
        )
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Chưa thể tải sổ điểm. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  const columns = useMemo(
    () =>
      data?.groups.flatMap((group) =>
        group.columns
          .filter((column) => column.is_active)
          .map((column) => ({ ...column, groupName: group.group_name, groupWeight: group.weight_percent }))
      ) ?? [],
    [data]
  );

  const columnById = useMemo(
    () => new Map(columns.map((column) => [column.id, column])),
    [columns]
  );

  const orderedCategories = useMemo(() => {
    if (!data?.categories) return [];
    return [...data.categories].sort(
      (a, b) => CATEGORY_ORDER_INDEX[a.category_key] - CATEGORY_ORDER_INDEX[b.category_key]
    );
  }, [data]);

  const students = useMemo(() => {
    const list = data?.students ?? [];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    if (!normalizedQuery) return list;
    return list.filter((s) =>
      `${s.full_name} ${s.user_code ?? ""} ${s.email}`.toLocaleLowerCase().includes(normalizedQuery)
    );
  }, [data, query]);

  const saveScore = async (student: StudentGrade, columnId: string, raw: string): Promise<boolean> => {
    const column = columnById.get(columnId);
    if (!column) return false;
    const value = raw.trim() === "" ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > column.max_points)) {
      setError(`Điểm cần nằm từ 0 đến ${column.max_points}.`);
      return false;
    }
    const cell = student.cells[columnId];
    try {
      const saved = await gradebookService.updateScore(courseId, {
        column_id: columnId,
        user_id: student.user_id,
        official_score: value,
        expected_version: cell?.version ?? 0,
      });
      const updateRow = (row: StudentGrade): StudentGrade =>
        row.user_id !== student.user_id
          ? row
          : {
              ...row,
              cells: {
                ...row.cells,
                [columnId]: {
                  grade_id: saved.grade_id,
                  official_score: value,
                  proposed_ai_score: cell?.proposed_ai_score ?? null,
                  is_overridden: true,
                  version: saved.version,
                },
              },
              category_scores: saved.category_scores ?? row.category_scores,
              total_score_10: saved.total_score_10 ?? row.total_score_10,
              letter_grade: saved.letter_grade !== undefined ? saved.letter_grade : row.letter_grade,
              gpa_4: saved.gpa_4 !== undefined ? saved.gpa_4 : row.gpa_4,
            };
      setData((current) => (current ? { ...current, students: current.students.map(updateRow) } : current));
      setEditStudent((current) => (current ? updateRow(current) : null));
      setNotice(`Đã lưu điểm của ${student.full_name}.`);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không lưu được điểm. Tải lại dữ liệu để kiểm tra phiên bản mới nhất.");
      return false;
    }
  };

  const saveManualCategory = async (
    student: StudentGrade,
    categoryKey: GradeCategoryKey,
    raw: string,
    options?: { skipReload?: boolean },
  ): Promise<boolean> => {
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0 || value > 10) {
      setError("Điểm nhóm cần nằm từ 0 đến 10.");
      return false;
    }
    try {
      await gradebookService.upsertManualCategoryScore(courseId, {
        category_key: categoryKey,
        user_id: student.user_id,
        score: value,
        source_type: "MANUAL",
      });
      if (!options?.skipReload) {
        await load();
      }
      setNotice(`Đã lưu điểm ${CATEGORY_LABELS[categoryKey]} cho ${student.full_name}.`);
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không lưu được điểm nhóm.");
      return false;
    }
  };

  const handleImportFile = async (file: File) => {
    setBusy(true);
    setError("");
    try {
      setImportSourceType(file.name.toLowerCase().endsWith(".csv") ? "CSV" : "EXCEL");
      setImportPreview(await gradebookService.previewImport(courseId, file));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không đọc được tệp điểm.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview?.items.length) return;
    setBusy(true);
    setError("");
    try {
      const res = await gradebookService.confirmImport(courseId, importPreview.items, importSourceType);
      setImportModal(false);
      setImportPreview(null);
      await load();
      setNotice(`Đã nhập thành công ${res.updated_count} ô điểm từ ${res.source_type}.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không lưu được dữ liệu nhập.");
    } finally {
      setBusy(false);
    }
  };

  const recalculate = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await gradebookService.recalculate(courseId);
      await load();
      setNotice(`Đã tính lại ${result.students_calculated} sinh viên; ${result.is_provisional_count} kết quả còn tạm tính.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Chưa thể tính lại sổ điểm.");
    } finally {
      setBusy(false);
    }
  };

  const saveWeights = async () => {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      const groups = data.groups.map(({ id, version, group_name }) => ({
        id,
        version,
        group_name,
        ...groupSettings[id],
        weight_percent: Number(groupWeights[id] ?? 0),
      }));
      const categories = data.categories.map((c) => ({ ...c, weight_percent: Number(categoryWeights[c.category_key] ?? 0) }));
      await gradebookService.updateStructure(courseId, { expected_version: data.structure_version, categories, groups });
      await load();
      setNotice("Đã lưu trọng số 4 nhóm điểm.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không lưu được trọng số.");
    } finally {
      setBusy(false);
    }
  };

  const showBreakdown = async (student: StudentGrade) => {
    try {
      setDetail({ student, breakdown: await gradebookService.breakdown(courseId, student.user_id) });
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Chưa có dữ liệu điểm thành phần hoặc cấu trúc trọng số chưa đạt 100% để xem bằng chứng.";
      setError(msg);
      showToast("warning", msg);
    }
  };

  const lockBook = async () => {
    if (!data) return;
    setBusy(true);
    setError("");
    try {
      const result = await gradebookService.lock(courseId, lockPhrase, data.structure_version);
      setLockDialog(false);
      setPublication((c) => (c ? { ...c, is_locked: true, locked_at: result.locked_at, lock_version: result.lock_version } : c));
      setLockPhrase("");
      await load();
      setNotice(`Đã khóa sổ điểm. ${result.pass_count} đạt · ${result.fail_count} chưa đạt · trung bình ${formatFixedScore(result.average_score_10, 1)}/10.`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không khóa được sổ điểm.");
    } finally {
      setBusy(false);
    }
  };

  const requestEmergencyUnlock = async () => {
    setBusy(true);
    setError("");
    try {
      await gradebookService.requestUnlock(courseId, unlockReference, unlockReason);
      setUnlockDialog(false);
      setUnlockReference("");
      setUnlockReason("");
      setNotice("Đã gửi yêu cầu mở khóa đến quản trị viên; sổ điểm vẫn giữ trạng thái chỉ đọc.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không gửi được yêu cầu mở khóa.");
    } finally {
      setBusy(false);
    }
  };

  return {
    data, query, setQuery, busy, error, setError, notice, detail, setDetail,
    editStudent, setEditStudent, importModal, setImportModal, importPreview, setImportPreview,
    categoryWeights, setCategoryWeights, publication, lockDialog, setLockDialog,
    lockPhrase, setLockPhrase, unlockDialog, setUnlockDialog, unlockReference, setUnlockReference,
    unlockReason, setUnlockReason, orderedCategories, students,
    saveScore, saveManualCategory, reload: load, handleImportFile, handleConfirmImport,
    recalculate, saveWeights, showBreakdown, lockBook, requestEmergencyUnlock,
  };
}
