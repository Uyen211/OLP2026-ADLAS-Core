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

import React from "react";
import { clsx } from "clsx";
import { ArrowDown, ArrowUp, Sparkles, Trash2 } from "lucide-react";
import type { LOResponse } from "../../../../../types/course";
import { FormField, mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { EBAF_COMPETENCY_OPTIONS, MASTERY_META, roundTenth, type EditableCriterion } from "../hooks/rubricTypes";

interface RubricCriterionCardProps {
  criterion: EditableCriterion;
  index: number;
  totalCount: number;
  isFrozen: boolean;
  learningObjectives: LOResponse[];
  onAutoDistribute: (key: string) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (key: string) => void;
  onUpdate: (key: string, updater: (prev: EditableCriterion) => EditableCriterion) => void;
}

export const RubricCriterionCard: React.FC<RubricCriterionCardProps> = ({
  criterion,
  index,
  totalCount,
  isFrozen,
  learningObjectives,
  onAutoDistribute,
  onMove,
  onRemove,
  onUpdate,
}) => {
  return (
                <MmCard
                  key={criterion._key}
                  variant="standard"
                  padding="lg"
                  className="space-y-5"
                >
                  {/* Header của từng tiêu chí */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mm-divider pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-mm-btn-secondary font-mm-data text-xs font-semibold text-mm-heading">
                        {index + 1}
                      </span>
                      <h2 className="font-mm-display text-base font-semibold text-mm-heading">
                        Tiêu chí #{index + 1}
                      </h2>
                      <span className="rounded-full bg-mm-blue-light/30 px-2.5 py-0.5 font-mm-data text-xs font-medium text-mm-blue-deep">
                        Tối đa {criterion.max_points.toFixed(1)} điểm
                      </span>
                    </div>

                    {!isFrozen && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <MmButton
                          variant="ghost"
                          size="sm"
                          onClick={() => onAutoDistribute(criterion._key)}
                          title="Tự động phân bổ điểm 4 mức theo tỷ lệ 100% / 80% / 60% / 0%"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Phân bổ điểm 4 mức</span>
                        </MmButton>
                        <button
                          type="button"
                          title="Di chuyển lên"
                          disabled={index === 0}
                          onClick={() => onMove(index, -1)}
                          className="rounded-mm-btn border border-mm-border p-1.5 text-mm-text-secondary transition-colors hover:bg-mm-divider disabled:opacity-35"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Di chuyển xuống"
                          disabled={index === totalCount - 1}
                          onClick={() => onMove(index, 1)}
                          className="rounded-mm-btn border border-mm-border p-1.5 text-mm-text-secondary transition-colors hover:bg-mm-divider disabled:opacity-35"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          title="Xóa tiêu chí"
                          disabled={totalCount <= 1}
                          onClick={() => onRemove(criterion._key)}
                          className="rounded-mm-btn border border-mm-border p-1.5 text-mm-danger transition-colors hover:bg-mm-danger-bg disabled:opacity-35"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Thông tin tiêu chí: Tên, Điểm tối đa, LO, Mã năng lực */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="lg:col-span-5">
                      <FormField
                        label="Tên tiêu chí đánh giá"
                        htmlFor={`criterion-title-${criterion._key}`}
                        required
                      >
                        <input
                          id={`criterion-title-${criterion._key}`}
                          type="text"
                          maxLength={200}
                          value={criterion.title}
                          disabled={isFrozen}
                          readOnly={isFrozen}
                          onChange={(e) =>
                            onUpdate(criterion._key, (prev) => ({
                              ...prev,
                              title: e.target.value,
                            }))
                          }
                          placeholder="Ví dụ: Thiết kế kiến trúc hệ thống và cơ sở dữ liệu"
                          className={clsx(
                            mmInputClass(false),
                            isFrozen && "cursor-not-allowed bg-mm-divider/40"
                          )}
                        />
                      </FormField>
                    </div>

                    <div>
                      <FormField
                        label="Chuẩn đầu ra (LO) gắn kết"
                        htmlFor={`criterion-lo-${criterion._key}`}
                      >
                        <select
                          id={`criterion-lo-${criterion._key}`}
                          value={criterion.lo_id}
                          disabled={isFrozen}
                          onChange={(e) =>
                            onUpdate(criterion._key, (prev) => ({
                              ...prev,
                              lo_id: e.target.value,
                            }))
                          }
                          className={clsx(
                            mmInputClass(false),
                            isFrozen && "cursor-not-allowed bg-mm-divider/40"
                          )}
                        >
                          <option value="">-- Chưa gắn LO --</option>
                          {learningObjectives.map((lo) => (
                            <option key={lo.id} value={lo.id}>
                              {lo.code} — {lo.description}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>

                    <div className="lg:col-span-2">
                      <FormField
                        label="Mã năng lực EBAF"
                        htmlFor={`criterion-comp-${criterion._key}`}
                      >
                        <select
                          id={`criterion-comp-${criterion._key}`}
                          value={criterion.competency_code}
                          disabled={isFrozen}
                          onChange={(e) =>
                            onUpdate(criterion._key, (prev) => ({
                              ...prev,
                              competency_code: e.target.value,
                            }))
                          }
                          className={clsx(
                            mmInputClass(false),
                            isFrozen && "cursor-not-allowed bg-mm-divider/40"
                          )}
                        >
                          <option value="">-- Không chọn --</option>
                          {EBAF_COMPETENCY_OPTIONS.map((opt) => (
                            <option key={opt.code} value={opt.code}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </FormField>
                    </div>

                    <div className="lg:col-span-2">
                      <FormField
                        label="Điểm tối đa"
                        htmlFor={`criterion-max-${criterion._key}`}
                        required
                      >
                        <input
                          id={`criterion-max-${criterion._key}`}
                          type="number"
                          min={0.5}
                          max={10}
                          step="0.5"
                          value={criterion.max_points}
                          disabled={isFrozen}
                          readOnly={isFrozen}
                          onChange={(e) => {
                            const nextMax = Math.max(
                              0,
                              roundTenth(Number(e.target.value) || 0)
                            );
                            onUpdate(criterion._key, (prev) => ({
                              ...prev,
                              max_points: nextMax,
                            }));
                          }}
                          className={clsx(
                            mmInputClass(false),
                            "font-mm-data",
                            isFrozen && "cursor-not-allowed bg-mm-divider/40"
                          )}
                        />
                      </FormField>
                    </div>
                  </div>

                  {/* Ma trận 4 mức độ Mastery */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                    {MASTERY_META.map((meta) => {
                      const lv =
                        criterion.rating_levels.find(
                          (item) => item.level === meta.level
                        ) ?? {
                          level: meta.level,
                          label: meta.label,
                          description: "",
                          points: 0,
                        };
                      const levelInvalid =
                        lv.points < 0 || lv.points > criterion.max_points;

                      return (
                        <div
                          key={meta.level}
                          className="flex flex-col gap-2.5 rounded-mm-panel border border-mm-border bg-mm-bg p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={clsx(
                                "rounded-full border px-2.5 py-0.5 font-mm-ui text-xs font-medium",
                                meta.headerClass
                              )}
                            >
                              {meta.label}
                            </span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                aria-label={`Điểm mức ${meta.label} của tiêu chí ${index + 1}`}
                                min={0}
                                max={criterion.max_points}
                                step="0.5"
                                value={lv.points}
                                disabled={isFrozen}
                                readOnly={isFrozen}
                                onChange={(e) => {
                                  const nextPts = roundTenth(
                                    Number(e.target.value) || 0
                                  );
                                  onUpdate(criterion._key, (prev) => ({
                                    ...prev,
                                    rating_levels: prev.rating_levels.map((item) =>
                                      item.level === meta.level
                                        ? { ...item, points: nextPts }
                                        : item
                                    ),
                                  }));
                                }}
                                className={clsx(
                                  "w-16 rounded-mm-btn border px-2 py-1 text-right font-mm-data text-xs focus:outline-none focus:ring-2",
                                  levelInvalid
                                    ? "border-mm-danger text-mm-danger focus:ring-mm-danger/20"
                                    : "border-mm-border text-mm-heading focus:border-mm-blue-hover focus:ring-mm-blue-hover/20",
                                  isFrozen && "cursor-not-allowed bg-mm-divider/40"
                                )}
                              />
                              <span className="font-mm-ui text-xs text-mm-text-muted">
                                đ
                              </span>
                            </div>
                          </div>

                          <textarea
                            rows={3}
                            maxLength={1000}
                            value={lv.description}
                            disabled={isFrozen}
                            readOnly={isFrozen}
                            onChange={(e) => {
                              const nextDesc = e.target.value;
                              onUpdate(criterion._key, (prev) => ({
                                ...prev,
                                rating_levels: prev.rating_levels.map((item) =>
                                  item.level === meta.level
                                    ? { ...item, description: nextDesc }
                                    : item
                                ),
                              }));
                            }}
                            placeholder={meta.placeholder}
                            className={clsx(
                              mmInputClass(false),
                              "resize-none text-xs leading-relaxed",
                              isFrozen && "cursor-not-allowed bg-mm-divider/40"
                            )}
                          />
                        </div>
                      );
                    })}
                  </div>
                </MmCard>
  );
};
