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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React from "react";
import { Link } from "react-router-dom";
import { BookMarked, Edit3, FolderPlus, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import type { BloomLevel } from "../../../../../types/course";
import { BloomBadge } from "../../../components/BloomBadge";
import { mmInputClass } from "../../../components/FormField";
import { MathCodeContent } from "../../../components/MathCodeContent";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { BLOOM_OPTIONS, QUESTION_TYPE_LABELS, toNumeric } from "../examHelpers";
import type { ExamManagementState } from "../hooks/useExamManagement";

export const QuestionBankTab: React.FC<{ courseId: string; em: ExamManagementState }> = ({ courseId, em }) => {
  const {
    course, banks, questions, newBankName, setNewBankName, creatingBank, filterBankId, setFilterBankId,
    filterLoId, setFilterLoId, filterBloom, setFilterBloom, searchQuery, setSearchQuery,
    setQuestionModalOpen, setEditingQuestion, setDeletingQuestion, setDeletingBank,
    filteredQuestions, bankNameMap, loCodeMap, handleCreateBank,
  } = em;
  return (                <div className="space-y-5">
                  <MmCard variant="standard" radius="card" padding="md">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div>
                        <h2 className="font-mm-mid text-lg font-medium text-mm-heading">
                          Chương / Danh mục ngân hàng câu hỏi
                        </h2>
                        <p className="font-mm-ui text-xs text-mm-text-secondary">
                          Tổ chức câu hỏi theo chương để bốc đề ngẫu nhiên theo ma trận Snapshot
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/courses/${courseId}/question-bank`}>
                          <MmButton variant="primary" size="sm">
                            <Sparkles className="h-4 w-4" />
                            <span>Thư mục đa cấp & Trích xuất AI</span>
                          </MmButton>
                        </Link>
                        <form
                          onSubmit={handleCreateBank}
                          className="flex w-full max-w-md items-center gap-2"
                        >
                        <input
                          type="text"
                          value={newBankName}
                          onChange={(e) => setNewBankName(e.target.value)}
                          placeholder="Tên chương mới (vd: Chương 1 - Độ phức tạp)"
                          className={mmInputClass(false)}
                        />
                        <MmButton
                          type="submit"
                          variant="brand"
                          size="sm"
                          loading={creatingBank}
                          className="shrink-0"
                        >
                          <FolderPlus className="h-4 w-4" />
                          <span>Tạo chương</span>
                        </MmButton>
                      </form>
                    </div>
                  </div>

                    {banks.length === 0 ? (
                      <p className="mt-4 font-mm-ui text-sm text-mm-text-muted">
                        Chưa có danh mục nào. Hãy tạo ít nhất 1 chương trước khi soạn câu hỏi.
                      </p>
                    ) : (
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setFilterBankId("")}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-mm-ui text-xs font-medium transition-colors ${
                            filterBankId === ""
                              ? "border-mm-dark bg-mm-dark text-white"
                              : "border-mm-border bg-mm-bg text-mm-text-secondary hover:bg-mm-divider/50"
                          }`}
                        >
                          <span>Tất cả chương</span>
                          <span className="font-mm-data opacity-80">
                            ({questions.length})
                          </span>
                        </button>
                        {banks.map((bank) => (
                          <div
                            key={bank.id}
                            className={`inline-flex items-center gap-1 rounded-full border pl-3.5 pr-1.5 py-1 font-mm-ui text-xs font-medium transition-colors ${
                              filterBankId === bank.id
                                ? "border-mm-blue-hover bg-mm-blue-light/25 text-mm-blue-hover"
                                : "border-mm-border bg-mm-bg text-mm-heading hover:bg-mm-divider/40"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setFilterBankId(bank.id)}
                              className="inline-flex items-center gap-1.5"
                            >
                              <span>{bank.category_name}</span>
                              <span className="font-mm-data text-[11px] opacity-75">
                                ({bank.question_count})
                              </span>
                            </button>
                            <button
                              type="button"
                              title="Xóa danh mục"
                              onClick={() => setDeletingBank(bank)}
                              className="ml-1 rounded-full p-1 text-mm-text-muted hover:bg-mm-danger-bg hover:text-mm-danger"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </MmCard>

                  <MmCard variant="standard" radius="card" padding="none">
                    <div className="flex flex-col gap-3 border-b border-mm-divider px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm nội dung câu hỏi..."
                            className={`${mmInputClass(false)} pl-9`}
                          />
                        </div>

                        <select
                          aria-label="Lọc theo Chuẩn đầu ra"
                          value={filterLoId}
                          onChange={(e) => setFilterLoId(e.target.value)}
                          className="hidden"
                        >
                          <option value="">Tất cả Chuẩn đầu ra (LO)</option>
                          {(course?.learning_objectives || []).map((lo) => (
                            <option key={lo.id} value={lo.id}>
                              {lo.code} - {lo.description}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Lọc theo mức Bloom"
                          value={filterBloom}
                          onChange={(e) =>
                            setFilterBloom(e.target.value as BloomLevel | "")
                          }
                          className="hidden"
                        >
                          <option value="">Tất cả mức nhận thức Bloom</option>
                          {BLOOM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <MmButton
                        variant="brand"
                        size="sm"
                        disabled={banks.length === 0}
                        onClick={() => {
                          setEditingQuestion(null);
                          setQuestionModalOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        <span>Thêm câu hỏi</span>
                      </MmButton>
                    </div>

                    {filteredQuestions.length === 0 ? (
                      <div className="p-12 text-center">
                        <BookMarked className="mx-auto mb-3 h-9 w-9 text-mm-text-muted" />
                        <p className="font-mm-ui text-sm text-mm-text-secondary">
                          Chưa có câu hỏi nào khớp với bộ lọc hiện tại.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-mm-divider">
                        {filteredQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="flex flex-col justify-between gap-4 px-6 py-4 hover:bg-mm-divider/15 sm:flex-row sm:items-start"
                          >
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mm-mono text-xs text-mm-text-muted">
                                  #{idx + 1}
                                </span>
                                <span className="rounded-mm-tag bg-mm-divider px-2 py-0.5 font-mm-ui text-xs text-mm-text-secondary">
                                  {bankNameMap.get(q.bank_id) ?? "Danh mục"}
                                </span>
                                {q.lo_id && loCodeMap.get(q.lo_id) && (
                                  <span className="rounded-mm-tag bg-mm-blue-light/30 px-2 py-0.5 font-mm-mono text-xs font-medium text-mm-blue-hover">
                                    {loCodeMap.get(q.lo_id)}
                                  </span>
                                )}
                                <BloomBadge level={q.bloom_level} />
                                <span className="rounded-mm-tag border border-mm-border px-2 py-0.5 font-mm-ui text-xs text-mm-text-secondary">
                                  {QUESTION_TYPE_LABELS[q.question_type]}
                                </span>
                                <span className="font-mm-data text-xs text-mm-text-muted">
                                  {toNumeric(q.default_points)} điểm
                                </span>
                              </div>

                              <MathCodeContent
                                content={q.question_text}
                                className="text-sm text-mm-heading"
                              />

                              <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
                                {q.options.map((opt) => (
                                  <div
                                    key={opt.key}
                                    className={`flex items-start gap-2 rounded-mm-tag border px-2.5 py-1.5 text-xs ${
                                      opt.is_correct
                                        ? "border-mm-success/40 bg-mm-success-bg/60 text-mm-success"
                                        : "border-mm-divider bg-mm-bg text-mm-text-secondary"
                                    }`}
                                  >
                                    <span className="font-mm-mono font-medium">
                                      {opt.key}.
                                    </span>
                                    <MathCodeContent
                                      content={opt.text}
                                      inline
                                      className="text-xs text-inherit"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                title="Chỉnh sửa câu hỏi"
                                onClick={() => {
                                  setEditingQuestion(q);
                                  setQuestionModalOpen(true);
                                }}
                                className="rounded-mm-tag p-2 text-mm-blue-hover hover:bg-mm-blue-light/30"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Xóa câu hỏi"
                                onClick={() => setDeletingQuestion(q)}
                                className="rounded-mm-tag p-2 text-mm-danger hover:bg-mm-danger-bg"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </MmCard>
                </div>
  );
};
