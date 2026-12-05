// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useMemo, useState } from "react";
import type {
  GradeCategoryKey,
  GradebookPageData,
  StudentGrade,
} from "../../../../types/gradebook";
import { MmButton } from "../../components/MmButton";
import { SlideOverDrawer } from "../../../../components/ui/Drawer";

interface GradeEditMatrixModalProps {
  student: StudentGrade | null;
  data: GradebookPageData | null;
  isLocked: boolean;
  onClose: () => void;
  onSaveCell: (
    student: StudentGrade,
    columnId: string,
    raw: string
  ) => Promise<boolean | void>;
  onSaveManualCategory: (
    student: StudentGrade,
    categoryKey: GradeCategoryKey,
    raw: string,
    options?: { skipReload?: boolean }
  ) => Promise<boolean | void>;
  onReload?: () => Promise<void>;
}

const CATEGORY_ORDER: GradeCategoryKey[] = ["attendance", "assignments", "midterm", "final"];

const CATEGORY_LABELS: Record<GradeCategoryKey, string> = {
  attendance: "Chuyên cần", assignments: "Bài tập", midterm: "Giữa kỳ", final: "Cuối kỳ",
};

function toLetterAndGpa(score10: number | null): {
  letter: string;
  gpa4: string;
} {
  if (score10 == null) return { letter: "—", gpa4: "—" };
  if (score10 >= 8.5) return { letter: "A", gpa4: "4.0" };
  if (score10 >= 8.0) return { letter: "B+", gpa4: "3.5" };
  if (score10 >= 7.0) return { letter: "B", gpa4: "3.0" };
  if (score10 >= 6.5) return { letter: "C+", gpa4: "2.5" };
  if (score10 >= 5.5) return { letter: "C", gpa4: "2.0" };
  if (score10 >= 5.0) return { letter: "D+", gpa4: "1.5" };
  if (score10 >= 4.0) return { letter: "D", gpa4: "1.0" };
  return { letter: "F", gpa4: "0.0" };
}

export const GradeEditMatrixModal: React.FC<GradeEditMatrixModalProps> = ({
  student,
  data,
  isLocked,
  onClose,
  onSaveCell,
  onSaveManualCategory,
  onReload,
}) => {
  const [draftCells, setDraftCells] = useState<Record<string, string>>({});
  const [draftManualCats, setDraftManualCats] = useState<
    Record<string, string>
  >({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!student || !data) return;
    const nextCells: Record<string, string> = {};
    for (const grp of data.groups) {
      for (const col of grp.columns) {
        const val = student.cells[col.id]?.official_score;
        nextCells[col.id] = val == null ? "" : String(val);
      }
    }
    setDraftCells(nextCells);

    const nextManual: Record<string, string> = {};
    for (const key of CATEGORY_ORDER) {
      const val = student.category_scores[key];
      nextManual[key] = val == null ? "" : String(val);
    }
    setDraftManualCats(nextManual);
    // Only reset draft inputs when switching to a different student
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student?.user_id]);

  const liveSummary = useMemo(() => {
    if (!data || !student) {
      return {
        categoryTotals: {} as Record<GradeCategoryKey, number | null>,
        total10: null as number | null,
      };
    }

    const categoryTotals = {} as Record<GradeCategoryKey, number | null>;
    let weightedSum = 0;
    let hasAny = false;

    for (const key of CATEGORY_ORDER) {
      const cat = data.categories.find((c) => c.category_key === key);
      const catWeight = cat?.weight_percent ?? 0;
      const groups = data.groups.filter(
        (g) => g.category_scope === key && g.is_active
      );
      const cols = groups.flatMap((g) => g.columns.filter((c) => c.is_active));

      if (cols.length === 0) {
        const raw = (draftManualCats[key] ?? "").trim();
        const num = raw === "" ? null : Number(raw);
        categoryTotals[key] =
          num !== null && Number.isFinite(num) ? num : null;
      } else {
        let sumScore = 0;
        let sumWeight = 0;
        for (const col of cols) {
          const raw = (draftCells[col.id] ?? "").trim();
          if (raw === "") continue;
          const num = Number(raw);
          if (!Number.isFinite(num)) continue;
          const norm10 = col.max_points > 0 ? (num / col.max_points) * 10 : num;
          const w = col.weight_within_group ?? col.multiplier ?? 1;
          sumScore += norm10 * w;
          sumWeight += w;
        }
        categoryTotals[key] = sumWeight > 0 ? sumScore / sumWeight : null;
      }

      const catScore = categoryTotals[key];
      if (catScore !== null) {
        weightedSum += (catScore * catWeight) / 100;
        hasAny = true;
      }
    }

    return {
      categoryTotals,
      total10: hasAny ? Math.round(weightedSum * 10) / 10 : null,
    };
  }, [data, student, draftCells, draftManualCats]);

  if (!student || !data) return null;

  const { letter, gpa4 } = toLetterAndGpa(liveSummary.total10);

  const handleSaveAll = async () => {
    setSaving(true);
    let allOk = true;
    let didManualSave = false;
    try {
      for (const grp of data.groups) {
        for (const col of grp.columns) {
          if (!col.is_active) continue;
          const oldVal = student.cells[col.id]?.official_score;
          const oldStr = oldVal == null ? "" : String(oldVal);
          const nextStr = draftCells[col.id] ?? "";
          if (nextStr !== oldStr) {
            const ok = await onSaveCell(student, col.id, nextStr);
            if (ok === false) {
              allOk = false;
              break;
            }
          }
        }
        if (!allOk) break;
      }
      if (allOk) {
        for (const key of CATEGORY_ORDER) {
          const oldVal = student.category_scores[key];
          const oldStr = oldVal == null ? "" : String(oldVal);
          const nextStr = (draftManualCats[key] ?? "").trim();
          const hasCols = data.groups.some((g) => g.category_scope === key && g.is_active && g.columns.some((c) => c.is_active));
          if (!hasCols && nextStr !== "" && nextStr !== oldStr) {
            const ok = await onSaveManualCategory(student, key, nextStr, { skipReload: true });
            if (ok === false) {
              allOk = false;
              break;
            }
            didManualSave = true;
          }
        }
      }
      if (didManualSave && onReload) {
        await onReload();
      }
      if (allOk) {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <SlideOverDrawer
      isOpen={Boolean(student)}
      title={`Chỉnh sửa điểm · ${student.full_name}`}
      subtitle={`MSSV: ${student.user_code || student.email}`}
      width="xl"
      onClose={() => { if (!saving) onClose(); }}
      footer={
        <>
          <MmButton variant="secondary" disabled={saving} onClick={onClose}>
            Đóng
          </MmButton>
          {!isLocked && (
            <MmButton variant="brand" loading={saving} onClick={() => void handleSaveAll()}>
              Lưu thay đổi
            </MmButton>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {/* Ma trận 4 nhóm điểm (2x2 trong SlideOverDrawer) */}
        <div className="grid gap-3 md:grid-cols-2">
          {CATEGORY_ORDER.map((key) => {
            const cat = data.categories.find((c) => c.category_key === key);
            const catWeight = cat?.weight_percent ?? 0;
            const groups = data.groups.filter(
              (g) => g.category_scope === key && g.is_active
            );
            const cols = groups.flatMap((g) =>
              g.columns.filter((c) => c.is_active)
            );
            const catTotal = liveSummary.categoryTotals[key];

            return (
              <div
                key={key}
                className="flex flex-col justify-between rounded-xl border border-[#CFE8EF] bg-[#F5FBFD] p-3"
              >
                <div>
                  {/* Hàng đầu: Nhóm điểm + % trọng số tổng */}
                  <div className="flex items-center justify-between border-b border-[#D9EDF2] pb-2">
                    <span className="font-semibold text-sm text-[#0F2236]">
                      {CATEGORY_LABELS[key]}
                    </span>
                    <span className="rounded-full bg-[#EAF6FA] px-2 py-0.5 font-mono text-xs font-bold text-[#0284C7]">
                      {catWeight}%
                    </span>
                  </div>

                  {/* Hàng giữa: Các điểm thành phần hoặc nhập trực tiếp */}
                  <div className="mt-3 space-y-2.5">
                    {cols.length === 0 ? (
                      <label className="block text-xs">
                        <span className="block font-medium text-[#4A5F75]">
                          Điểm nhóm (chấm ngoài hệ thống)
                        </span>
                        <input
                          type="number"
                          min="0"
                          max="10"
                          step="0.1"
                          disabled={isLocked}
                          value={draftManualCats[key] ?? ""}
                          onChange={(e) =>
                            setDraftManualCats((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          placeholder="0 - 10"
                          className="mt-1 min-h-9 w-full rounded-lg border border-mm-border bg-white px-2.5 text-sm font-mono tabular-nums text-[#0F2236]"
                        />
                      </label>
                    ) : (
                      cols.map((col) => {
                        return (
                          <label key={col.id} className="block text-xs">
                            <span className="flex items-center justify-between gap-1 text-[#0F2236]">
                              <span className="truncate font-medium">
                                {col.title}
                              </span>
                              <span className="shrink-0 font-mono text-[11px] text-[#4A5F75]">
                                {col.weight_within_group != null
                                  ? `${col.weight_within_group}%`
                                  : `${Math.round((100 / Math.max(1, cols.length)) * 10) / 10}%`}
                              </span>
                            </span>
                            <input
                              type="number"
                              min="0"
                              max={col.max_points}
                              step="0.1"
                              disabled={isLocked}
                              value={draftCells[col.id] ?? ""}
                              onChange={(e) =>
                                setDraftCells((prev) => ({
                                  ...prev,
                                  [col.id]: e.target.value,
                                }))
                              }
                              className="mt-1 min-h-9 w-full rounded-lg border border-mm-border bg-white px-2.5 text-sm font-mono tabular-nums text-[#0F2236]"
                            />
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Hàng cuối: Tổng điểm nhóm */}
                <div className="mt-3 flex items-center justify-between border-t border-[#D9EDF2] pt-2 text-xs">
                  <span className="font-medium text-[#4A5F75]">
                    Tổng nhóm:
                  </span>
                  <strong className="font-mono text-sm text-[#0F2236]">
                    {catTotal == null ? "—" : catTotal.toFixed(1)}
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        {/* Thanh kết quả Live dưới cùng */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#7FBBDD] bg-[#EAF6FA] px-4 py-3">
          <span className="text-sm font-semibold text-[#0F2236]">
            Điểm tổng kết dự kiến (Live):
          </span>
          <div className="flex items-center gap-4 font-mono">
            <span className="text-sm text-[#4A5F75]">
              Hệ 10:{" "}
              <strong className="text-lg text-[#0F2236]">
                {liveSummary.total10 == null
                  ? "—"
                  : liveSummary.total10.toFixed(1)}
              </strong>
            </span>
            <span className="text-sm text-[#4A5F75]">
              Hệ 4: <strong className="text-base text-[#0F2236]">{gpa4}</strong>
            </span>
            <span className="rounded-full bg-[#0F2236] px-3 py-0.5 text-xs font-bold text-white">
              {letter}
            </span>
          </div>
        </div>
      </div>
    </SlideOverDrawer>
  );
};
