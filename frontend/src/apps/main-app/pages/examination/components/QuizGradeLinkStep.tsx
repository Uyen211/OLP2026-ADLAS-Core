/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useState } from "react";
import { gradebookService } from "../../../../../services/gradebookService";
import type { GradeGroup } from "../../../../../types/gradebook";
import { FormField, mmInputClass } from "../../../components/FormField";

export const QuizGradeLinkStep: React.FC<{
  open: boolean;
  courseId: string;
  gradeCategory: "assignments" | "midterm" | "final" | "NONE";
  setGradeCategory: (v: "assignments" | "midterm" | "final" | "NONE") => void;
  gradeGroupId: string;
  setGradeGroupId: (v: string) => void;
  weightPercent: number;
  setWeightPercent: (v: number) => void;
}> = ({
  open, courseId, gradeCategory, setGradeCategory, gradeGroupId, setGradeGroupId, weightPercent, setWeightPercent,
}) => {
  const [groups, setGroups] = useState<GradeGroup[]>([]);

  useEffect(() => {
    if (!open || !courseId) return;
    let active = true;
    gradebookService.get(courseId).then((data) => {
      if (active) setGroups(data.groups || []);
    }).catch(() => {
      if (active) setGroups([]);
    });
    return () => { active = false; };
  }, [open, courseId]);

  const matchingGroups = groups.filter((g) => g.category_scope === gradeCategory);

  useEffect(() => {
    if (gradeCategory === "NONE") {
      if (gradeGroupId) setGradeGroupId("");
      return;
    }
    if (matchingGroups.length > 0 && !matchingGroups.some((g) => g.id === gradeGroupId)) {
      setGradeGroupId(matchingGroups[0].id);
    }
  }, [gradeCategory, groups, gradeGroupId, matchingGroups, setGradeGroupId]);

  return (
    <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#7FBBDD]/60 bg-[#F5FBFD] p-3.5 sm:grid-cols-3">
      <FormField label="Tính vào loại điểm" htmlFor="quiz-grade-category">
        <select
          id="quiz-grade-category"
          value={gradeCategory}
          onChange={(e) => setGradeCategory(e.target.value as "assignments" | "midterm" | "final" | "NONE")}
          className={mmInputClass(false)}
        >
          <option value="assignments">Điểm bài tập</option>
          <option value="midterm">Điểm giữa kỳ</option>
          <option value="final">Điểm cuối kỳ</option>
          <option value="NONE">Không tính điểm (Luyện tập)</option>
        </select>
      </FormField>

      <FormField label="Nhóm điểm trong Sổ điểm" htmlFor="quiz-grade-group">
        <select
          id="quiz-grade-group"
          disabled={gradeCategory === "NONE"}
          value={gradeCategory === "NONE" ? "" : gradeGroupId}
          onChange={(e) => setGradeGroupId(e.target.value)}
          className={mmInputClass(false)}
        >
          {gradeCategory === "NONE" ? (
            <option value="">Không liên kết sổ điểm</option>
          ) : matchingGroups.length === 0 ? (
            <option value="">Chưa có nhóm điểm phù hợp</option>
          ) : (
            matchingGroups.map((g) => (
              <option key={g.id} value={g.id}>{g.group_name}</option>
            ))
          )}
        </select>
      </FormField>

      <FormField label="Trọng số (%) trong nhóm điểm" htmlFor="quiz-weight-percent">
        <input
          id="quiz-weight-percent"
          type="number"
          min={0}
          max={100}
          disabled={gradeCategory === "NONE"}
          value={gradeCategory === "NONE" ? 0 : weightPercent}
          onChange={(e) => setWeightPercent(Number(e.target.value))}
          className={mmInputClass(false)}
        />
      </FormField>
    </div>
  );
};
