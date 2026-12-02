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
import { CheckCircle2 } from "lucide-react";
import type { RegradeStatus } from "../../../../../types/examination";
import { mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";
import { MmCard } from "../../../components/MmCard";
import { formatDateTime, formatScore, REGRADE_SCOPE_LABELS, REGRADE_STATUS_META } from "../examHelpers";
import type { ExamManagementState } from "../hooks/useExamManagement";

export const RegradeInboxTab: React.FC<{ em: ExamManagementState }> = ({ em }) => {
  const {
    quizzes, selectedRegradeQuizId, setSelectedRegradeQuizId, regradeStatusFilter,
    setRegradeStatusFilter, regrades, loadingRegrades, setReviewingRegrade,
  } = em;
  return (                <MmCard variant="standard" radius="card" padding="none">
                  <div className="flex flex-col gap-3 border-b border-mm-divider px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-mm-mid text-lg font-medium text-mm-heading">
                        Danh sách đơn phúc khảo (cửa sổ 48 giờ)
                      </h2>
                      <p className="font-mm-ui text-xs text-mm-text-secondary">
                        Duyệt phúc khảo cá nhân hoặc Chấm lại toàn lớp khi đề gốc sai đáp án
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        aria-label="Chọn kỳ thi"
                        value={selectedRegradeQuizId}
                        onChange={(e) => setSelectedRegradeQuizId(e.target.value)}
                        className={`${mmInputClass(false)} w-64`}
                      >
                        {quizzes.length === 0 && (
                          <option value="">Chưa có kỳ thi</option>
                        )}
                        {quizzes.map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.title}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Lọc trạng thái phúc khảo"
                        value={regradeStatusFilter}
                        onChange={(e) =>
                          setRegradeStatusFilter(e.target.value as RegradeStatus | "")
                        }
                        className={`${mmInputClass(false)} w-44`}
                      >
                        <option value="">Tất cả trạng thái</option>
                        <option value="PENDING">Chờ duyệt</option>
                        <option value="APPROVED">Đã chấp thuận</option>
                        <option value="REJECTED">Đã từ chối</option>
                      </select>
                    </div>
                  </div>

                  {loadingRegrades ? (
                    <div className="p-8 text-center font-mm-ui text-sm text-mm-text-muted">
                      Đang tải danh sách đơn phúc khảo...
                    </div>
                  ) : regrades.length === 0 ? (
                    <div className="p-12 text-center">
                      <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-mm-text-muted" />
                      <p className="font-mm-ui text-sm text-mm-text-secondary">
                        Không có đơn phúc khảo nào cho kỳ thi đã chọn.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-mm-divider">
                      {regrades.map((req) => {
                        const statusMeta = REGRADE_STATUS_META[req.status];
                        return (
                          <div
                            key={req.id}
                            className="flex flex-col justify-between gap-4 px-6 py-4 sm:flex-row sm:items-start"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mm-ui text-xs font-medium ${statusMeta.className}`}
                                >
                                  {statusMeta.label}
                                </span>
                                <span className="rounded-mm-tag bg-mm-divider px-2 py-0.5 font-mm-ui text-xs text-mm-text-secondary">
                                  {REGRADE_SCOPE_LABELS[req.regrade_scope]}
                                </span>
                                <span className="font-mm-data text-xs text-mm-text-muted">
                                  Điểm cũ: {formatScore(req.old_score)}
                                  {req.new_score !== null &&
                                    req.new_score !== undefined &&
                                    ` -> Điểm mới: ${formatScore(req.new_score)}`}
                                </span>
                                <span className="font-mm-data text-xs text-mm-text-muted">
                                  Gửi lúc: {formatDateTime(req.created_at)}
                                </span>
                              </div>

                              <p className="font-mm-ui text-sm text-mm-heading">
                                {req.student_reason}
                              </p>

                              {req.reviewer_feedback && (
                                <p className="font-mm-ui text-xs text-mm-text-secondary">
                                  Phản hồi Giảng viên: {req.reviewer_feedback}
                                </p>
                              )}
                            </div>

                            {req.status === "PENDING" && (
                              <MmButton
                                variant="brand"
                                size="sm"
                                className="shrink-0"
                                onClick={() => setReviewingRegrade(req)}
                              >
                                Xử lý đơn
                              </MmButton>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </MmCard>
  );
};
