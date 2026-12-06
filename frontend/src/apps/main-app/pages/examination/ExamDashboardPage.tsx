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

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BarChart3, CheckCircle2, Download, ShieldCheck, Users } from "lucide-react";
import { FrostedPageHeader } from "../../../../components/layouts";
import { Button, EmptyState, GlassSurfaceCard, LoadingState } from "../../../../components/ui";
import { examinationService } from "../../../../services/examinationService";
import type { QuizAnalyticsResponse } from "../../../../types/examination";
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

  const handleExportCsv = () => {
    if (!data) return;
    const rows = [
      ["Thong ke de thi", data.quiz_title],
      ["Sinh vien da lam", `${data.attempted_students}/${data.total_students}`],
      ["Chua lam bai", String(data.not_attempted_students)],
      ["Diem trung binh", String(data.average_score ?? "")],
      ["Cao nhat", String(data.highest_score ?? "")],
      ["Thap nhat", String(data.lowest_score ?? "")],
      [],
      ["Sinh vien chua lam bai", "MSSV", "Email"],
      ...(data.not_attempted_list ?? []).map((s) => [s.full_name, s.user_code, s.email]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `thong-ke-de-thi-${quizId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <TeacherLayout>
      <div className="space-y-6">
        <FrostedPageHeader
          title={`Thống kê đề thi: ${data?.quiz_title ?? "Đang tải…"}`}
          meta={
            <Link
              to={`/courses/${courseId}/exams`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Quay lại Quản lý kỳ thi</span>
            </Link>
          }
          actions={
            <>
              {data && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleExportCsv}
                  leftIcon={<Download className="h-4 w-4 text-[#0284C7]" />}
                >
                  Xuất CSV
                </Button>
              )}
              <Link to={`/courses/${courseId}/exams/${quizId}/review`}>
                <Button variant="primary" size="sm" leftIcon={<ShieldCheck className="h-4 w-4" />}>
                  Giám sát &amp; Chấm điểm
                </Button>
              </Link>
            </>
          }
        />

        {loading ? (
          <LoadingState label="Đang tổng hợp dữ liệu thống kê…" rows={4} />
        ) : !data ? (
          <EmptyState
            title="Không thể tải dữ liệu thống kê"
            description="Chưa có dữ liệu thống kê cho đề thi này hoặc bạn không có quyền xem."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <GlassSurfaceCard variant="glass" padding="md">
                <div className="flex items-center gap-2 text-xs text-[#475569]"><CheckCircle2 className="h-4 w-4 text-[#2E7D5B]" /><span>Sinh viên đã làm</span></div>
                <p className="mt-2 font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">{data.attempted_students} / {data.total_students}</p>
              </GlassSurfaceCard>
              <GlassSurfaceCard variant="glass" padding="md">
                <div className="flex items-center gap-2 text-xs text-[#475569]"><Users className="h-4 w-4 text-[#B47B1E]" /><span>Chưa làm bài</span></div>
                <p className="mt-2 font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">{data.not_attempted_students}</p>
              </GlassSurfaceCard>
              <GlassSurfaceCard variant="glass" padding="md">
                <div className="flex items-center gap-2 text-xs text-[#475569]"><BarChart3 className="h-4 w-4 text-[#0284C7]" /><span>Điểm trung bình</span></div>
                <p className="mt-2 font-numeric text-2xl font-bold text-[#0284C7] tabular-nums">{data.average_score ?? "—"}</p>
              </GlassSurfaceCard>
              <GlassSurfaceCard variant="glass" padding="md">
                <div className="text-xs text-[#475569]">Cao nhất / Thấp nhất</div>
                <p className="mt-2 font-numeric text-2xl font-bold text-[#0F172A] tabular-nums">
                  {data.highest_score ?? "—"} <span className="text-sm font-normal text-[#64748B]">/ {data.lowest_score ?? "—"}</span>
                </p>
              </GlassSurfaceCard>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <MmCard variant="standard" padding="lg" className="lg:col-span-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#0F172A]">Phổ điểm sinh viên</h2>
                  <span className="text-[11px] text-[#64748B]">Sọc chéo: dưới 5.0</span>
                </div>
                <div className="space-y-3">
                  {data.score_distribution.map((b) => {
                    const widthPct = Math.round((b.count / maxBucket) * 100);
                    const isBelowPass =
                      b.label.startsWith("0") ||
                      b.label.startsWith("1") ||
                      b.label.startsWith("2") ||
                      b.label.startsWith("3") ||
                      b.label.startsWith("4") ||
                      b.label.includes("< 5");
                    return (
                      <div key={b.label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-numeric font-semibold text-[#0F172A]">{b.label}</span>
                          <span className="font-numeric text-[#475569] tabular-nums">{b.count} SV</span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-[#E2E8F0]/80">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${widthPct}%`,
                              background: isBelowPass
                                ? "repeating-linear-gradient(45deg, #C83246, #C83246 6px, #FB7185 6px, #FB7185 12px)"
                                : "linear-gradient(90deg, #0284C7, #38BDF8)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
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

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <MmCard variant="standard" padding="lg" className="lg:col-span-6 space-y-3">
                <h2 className="font-mm-display text-base font-bold text-mm-heading">Phân tích theo Chuẩn đầu ra &amp; Bloom</h2>
                {!data.lo_breakdown || data.lo_breakdown.length === 0 ? (
                  <p className="py-6 text-center text-xs text-mm-text-secondary">Đề thi chưa có dữ liệu gắn chuẩn đầu ra.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-mm-divider text-mm-text-muted">
                          <th className="py-2 pr-2">Chuẩn đầu ra</th>
                          <th className="py-2 px-2">Bloom</th>
                          <th className="py-2 px-2 text-right">Đúng / Tổng</th>
                          <th className="py-2 pl-2 text-right">Tỷ lệ đúng</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-mm-divider">
                        {data.lo_breakdown.map((lo) => (
                          <tr key={`${lo.lo_code}-${lo.bloom_level}`}>
                            <td className="py-2 pr-2 font-semibold text-mm-heading">{lo.lo_code}</td>
                            <td className="py-2 px-2 text-mm-text-secondary">{lo.bloom_level}</td>
                            <td className="py-2 px-2 text-right font-mm-data">{lo.correct}/{lo.total}</td>
                            <td className="py-2 pl-2 text-right font-mm-data font-bold text-emerald-700">{lo.accuracy_percent}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </MmCard>

              <MmCard variant="standard" padding="lg" className="lg:col-span-6 space-y-3">
                <h2 className="font-mm-display text-base font-bold text-mm-heading">
                  Sinh viên chưa làm bài ({data.not_attempted_list?.length ?? data.not_attempted_students})
                </h2>
                {!data.not_attempted_list || data.not_attempted_list.length === 0 ? (
                  <p className="py-6 text-center text-xs text-emerald-700">Tất cả sinh viên trong lớp đã tham gia làm bài.</p>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-mm-divider text-xs">
                    {data.not_attempted_list.map((st) => (
                      <div key={st.user_id} className="flex items-center justify-between gap-2 py-2">
                        <div>
                          <span className="font-semibold text-mm-heading">{st.full_name}</span>
                          {st.user_code && <span className="ml-2 font-mm-mono text-mm-text-muted">({st.user_code})</span>}
                        </div>
                        <span className="text-mm-text-secondary">{st.email}</span>
                      </div>
                    ))}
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
