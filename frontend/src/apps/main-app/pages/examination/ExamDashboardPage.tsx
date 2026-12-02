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

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BarChart3, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import { examinationService } from "../../../../services/examinationService";
import type { QuizAnalyticsResponse } from "../../../../types/examination";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { TeacherLayout } from "../../layouts/TeacherLayout";

export const ExamDashboardPage: React.FC = () => {
  const { courseId = "", quizId = "" } = useParams<{ courseId: string; quizId: string }>();
  const [data, setData] = useState<QuizAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!quizId) return;
    setLoading(true);
    void examinationService
      .getQuizAnalytics(quizId)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [quizId]);

  const maxBucket = Math.max(1, ...(data?.score_distribution.map((b) => b.count) ?? [1]));

  return (
    <TeacherLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link to={`/courses/${courseId}/exams`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-mm-blue-deep hover:underline">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại Quản lý kỳ thi</span>
            </Link>
            <h1 className="mt-1 font-mm-display text-2xl font-bold text-mm-heading">
              Thống kê đề thi: {data?.quiz_title ?? "Đang tải..."}
            </h1>
          </div>
          <Link to={`/courses/${courseId}/exams/${quizId}/review`}>
            <MmButton variant="brand" size="sm">
              <ShieldCheck className="h-4 w-4" />
              <span>Giám sát &amp; Chấm điểm</span>
            </MmButton>
          </Link>
        </div>

        {loading ? (
          <MmCard variant="standard" className="py-12 text-center text-sm text-mm-text-secondary">
            Đang tổng hợp dữ liệu thống kê...
          </MmCard>
        ) : !data ? (
          <MmCard variant="standard" className="py-12 text-center text-sm text-mm-text-secondary">
            Không thể tải dữ liệu thống kê cho đề thi này.
          </MmCard>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MmCard variant="standard" padding="md">
                <div className="flex items-center gap-2 text-xs text-mm-text-secondary"><CheckCircle2 className="h-4 w-4 text-emerald-600" /><span>Sinh viên đã làm</span></div>
                <p className="mt-2 font-mm-data text-2xl font-bold text-mm-heading">{data.attempted_students} / {data.total_students}</p>
              </MmCard>
              <MmCard variant="standard" padding="md">
                <div className="flex items-center gap-2 text-xs text-mm-text-secondary"><Users className="h-4 w-4 text-amber-600" /><span>Chưa làm bài</span></div>
                <p className="mt-2 font-mm-data text-2xl font-bold text-mm-heading">{data.not_attempted_students}</p>
              </MmCard>
              <MmCard variant="standard" padding="md">
                <div className="flex items-center gap-2 text-xs text-mm-text-secondary"><BarChart3 className="h-4 w-4 text-blue-600" /><span>Điểm trung bình</span></div>
                <p className="mt-2 font-mm-data text-2xl font-bold text-mm-blue-deep">{data.average_score ?? "—"}</p>
              </MmCard>
              <MmCard variant="standard" padding="md">
                <div className="text-xs text-mm-text-secondary">Cao nhất / Thấp nhất</div>
                <p className="mt-2 font-mm-data text-2xl font-bold text-mm-heading">
                  {data.highest_score ?? "—"} <span className="text-sm font-normal text-mm-text-muted">/ {data.lowest_score ?? "—"}</span>
                </p>
              </MmCard>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <MmCard variant="standard" padding="lg" className="lg:col-span-5 space-y-4">
                <h2 className="font-mm-display text-base font-bold text-mm-heading">Phổ điểm sinh viên</h2>
                <div className="space-y-3">
                  {data.score_distribution.map((b) => (
                    <div key={b.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-mm-data font-semibold text-mm-heading">{b.label}</span>
                        <span className="font-mm-data text-mm-text-secondary">{b.count} SV</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-mm-blue-hover" style={{ width: `${Math.round((b.count / maxBucket) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </MmCard>

              <MmCard variant="standard" padding="lg" className="lg:col-span-7 space-y-4">
                <h2 className="font-mm-display text-base font-bold text-mm-heading">Top câu hỏi sai nhiều nhất</h2>
                {data.top_missed_questions.length === 0 ? (
                  <p className="py-8 text-center text-xs text-mm-text-secondary">Chưa có dữ liệu câu trả lời sai.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-mm-divider text-mm-text-muted">
                          <th className="py-2 pr-3">Câu hỏi</th>
                          <th className="py-2 px-2 text-right">Sai / Tổng</th>
                          <th className="py-2 pl-2 text-right">Tỷ lệ sai</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-mm-divider">
                        {data.top_missed_questions.map((q, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-3 font-medium text-mm-heading">{q.question_text}</td>
                            <td className="py-2.5 px-2 text-right font-mm-data">{q.wrong_count}/{q.total_attempts}</td>
                            <td className="py-2.5 pl-2 text-right font-mm-data font-bold text-rose-700">{q.wrong_rate_percent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </MmCard>
            </div>
          </>
        )}
      </div>
    </TeacherLayout>
  );
};
