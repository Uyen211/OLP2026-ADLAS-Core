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

import { useCallback, useEffect, useMemo, useState } from "react";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";
import { ApiError } from "../../../../../services/httpClient";
import type { AssignmentDetail, RubricCriterionPayload, RubricResponse } from "../../../../../types/assessment";
import type { LOResponse } from "../../../../../types/course";
import { showToast } from "../../../components/Toast";
import { createEmptyCriterion, MASTERY_META, normalizeLevels, roundTenth, type EditableCriterion } from "./rubricTypes";

export function useRubricBuilder(courseId: string, assignmentId: string) {

  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [rubricMeta, setRubricMeta] = useState<RubricResponse | null>(null);
  const [learningObjectives, setLearningObjectives] = useState<LOResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [rubricTitle, setRubricTitle] = useState("Bảng tiêu chí đánh giá (Rubric)");
  const [criteria, setCriteria] = useState<EditableCriterion[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!courseId || !assignmentId) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const [detail, rubric, los] = await Promise.all([
        assessmentService.getAssignmentDetail(assignmentId),
        assessmentService.getRubric(assignmentId),
        courseService.listLearningObjectives(courseId).catch(() => [] as LOResponse[]),
      ]);
      setAssignment(detail);
      setRubricMeta(rubric);
      setLearningObjectives(los);

      if (rubric.exists && rubric.criteria.length > 0) {
        setRubricTitle(rubric.title || "Bảng tiêu chí đánh giá (Rubric)");
        setCriteria(
          rubric.criteria.map((c, idx) => ({
            _key: c.id || `loaded-${idx}`,
            title: c.title,
            description: c.description ?? "",
            lo_id: c.lo_id ?? "",
            competency_code: c.competency_code ?? "",
            max_points: roundTenth(Number(c.max_points) || 0),
            rating_levels: normalizeLevels(c.rating_levels, Number(c.max_points) || 0),
          }))
        );
      } else {
        setRubricTitle(`Rubric — ${detail.title}`);
        setCriteria([
          createEmptyCriterion(1, 4.0),
          createEmptyCriterion(2, 3.0),
          createEmptyCriterion(3, 3.0),
        ]);
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu bảng tiêu chí Rubric.";
      setErrorBanner(msg);
      showToast("error", msg);
    } finally {
      setLoading(false);
    }
  }, [courseId, assignmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Tính tổng điểm bằng số nguyên phần mười để khớp tuyệt đối Decimal("10.0") ở Backend
  const totalTenths = useMemo(
    () =>
      criteria.reduce(
        (sum, item) => sum + Math.round((Number(item.max_points) || 0) * 10),
        0
      ),
    [criteria]
  );
  const totalPoints = totalTenths / 10;
  const isTotalExact = totalTenths === 100;
  const submissionCount = rubricMeta?.submission_count ?? 0;
  const isFrozen = Boolean(rubricMeta?.is_frozen) || submissionCount > 0;
  const progressPct = Math.min(100, Math.max(0, (totalPoints / 10) * 100));

  const updateCriterion = (
    key: string,
    updater: (prev: EditableCriterion) => EditableCriterion
  ) => {
    if (isFrozen) return;
    setCriteria((prev) =>
      prev.map((item) => (item._key === key ? updater(item) : item))
    );
  };

  const redistributeEqual = (items: EditableCriterion[]): EditableCriterion[] => {
    if (items.length === 0) return items;
    const base = Math.floor(100 / items.length) / 10;
    const remainderTenths = 100 - Math.floor(100 / items.length) * items.length;
    return items.map((item, idx) => {
      const pts = roundTenth(base + (idx < remainderTenths ? 0.1 : 0));
      return {
        ...item,
        max_points: pts,
        rating_levels: item.rating_levels.map((lv) => {
          const meta = MASTERY_META.find((m) => m.level === lv.level);
          return { ...lv, points: roundTenth(pts * (meta?.ratio ?? 0)) };
        }),
      };
    });
  };

  const handleAddCriterion = () => {
    if (isFrozen) return;
    setCriteria((prev) => redistributeEqual([...prev, createEmptyCriterion(prev.length + 1, 0)]));
  };

  const handleRemoveCriterion = (key: string) => {
    if (isFrozen) return;
    setCriteria((prev) => redistributeEqual(prev.filter((item) => item._key !== key)));
  };

  const handleMoveCriterion = (index: number, direction: -1 | 1) => {
    if (isFrozen) return;
    const targetIdx = index + direction;
    setCriteria((prev) => {
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  const handleAutoDistributeLevels = (key: string) => {
    if (isFrozen) return;
    updateCriterion(key, (item) => ({
      ...item,
      rating_levels: item.rating_levels.map((lv) => {
        const meta = MASTERY_META.find((m) => m.level === lv.level);
        return {
          ...lv,
          points: roundTenth(item.max_points * (meta?.ratio ?? 0)),
        };
      }),
    }));
  };

  const handleSave = async () => {
    if (isFrozen) {
      showToast(
        "error",
        "E-RUB-02: Bảng Rubric đã bị đóng băng do đã có bài nộp của sinh viên."
      );
      return;
    }

    const cleanedTitle = rubricTitle.trim();
    if (!cleanedTitle) {
      setErrorBanner("Vui lòng nhập tên bảng Rubric.");
      return;
    }

    if (criteria.length === 0) {
      setErrorBanner("Bảng Rubric phải có ít nhất 1 tiêu chí đánh giá.");
      return;
    }

    if (!isTotalExact) {
      setErrorBanner(
        `E-RUB-01: Tổng điểm các tiêu chí phải đạt đúng 10.0 điểm (hiện tại ${totalPoints.toFixed(
          1
        )} điểm).`
      );
      return;
    }

    for (let i = 0; i < criteria.length; i += 1) {
      const c = criteria[i];
      if (!c.title.trim()) {
        setErrorBanner(`Vui lòng nhập tên cho Tiêu chí #${i + 1}.`);
        return;
      }
      if (!c.max_points || c.max_points <= 0) {
        setErrorBanner(`Điểm tối đa của Tiêu chí #${i + 1} phải lớn hơn 0.`);
        return;
      }
      for (const lv of c.rating_levels) {
        if (lv.points < 0 || lv.points > c.max_points) {
          setErrorBanner(
            `Điểm các mức độ của Tiêu chí #${i + 1} phải nằm trong khoảng từ 0 đến ${c.max_points.toFixed(
              1
            )}.`
          );
          return;
        }
      }
    }

    setErrorBanner(null);
    setSaving(true);

    try {
      const payloadCriteria: RubricCriterionPayload[] = criteria.map((c) => ({
        title: c.title.trim(),
        description: c.description.trim() || null,
        lo_id: c.lo_id || null,
        competency_code: c.competency_code || null,
        max_points: roundTenth(c.max_points),
        rating_levels: c.rating_levels.map((lv) => ({
          level: lv.level,
          label: lv.label || undefined,
          description: lv.description.trim(),
          points: roundTenth(lv.points),
        })),
      }));

      const saved = await assessmentService.saveRubric(assignmentId, {
        title: cleanedTitle,
        criteria: payloadCriteria,
      });
      setRubricMeta(saved);
      setCriteria(
        saved.criteria.map((c, idx) => ({
          _key: c.id || `saved-${idx}`,
          title: c.title,
          description: c.description ?? "",
          lo_id: c.lo_id ?? "",
          competency_code: c.competency_code ?? "",
          max_points: roundTenth(Number(c.max_points) || 0),
          rating_levels: normalizeLevels(c.rating_levels, Number(c.max_points) || 0),
        }))
      );
      showToast(
        "success",
        `Đã lưu bảng Rubric (Phiên bản v${saved.version}) thành công.`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể lưu bảng Rubric. Vui lòng thử lại.";
      setErrorBanner(msg);
      showToast("error", msg);
    } finally {
      setSaving(false);
    }
  };

  return {
    rubricTitle, setRubricTitle, criteria, assignment, rubricMeta, learningObjectives,
    loading, saving, errorBanner, setErrorBanner, totalPoints, isTotalExact,
    submissionCount, isFrozen, progressPct, updateCriterion,
    handleAddCriterion, handleRemoveCriterion, handleMoveCriterion,
    handleAutoDistributeLevels, handleSave,
  };
}
