/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpenCheck, LoaderCircle, LockKeyhole } from "lucide-react";
import { gradebookService, type StudentPublishedGradebook } from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import { MmCard } from "../../components/MmCard";

export const MyGradesPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [data, setData] = useState<StudentPublishedGradebook | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    gradebookService.getMyGrades(courseId)
      .then((result) => { if (active) setData(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof ApiError ? reason.message : "Chưa thể tải điểm đã công bố."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [courseId]);

  if (loading) return <main className="flex min-h-[60vh] items-center justify-center text-sm text-mm-text-secondary"><LoaderCircle className="mr-2 h-5 w-5 animate-spin"/>Đang tải điểm của bạn…</main>;

  return <main id="main-content" className="mx-auto min-h-screen w-full max-w-4xl space-y-5 bg-[#f5f7fa] px-4 py-8 sm:px-6">
    <Link to={`/courses/${courseId}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-mm-text-secondary hover:text-mm-heading"><ArrowLeft size={17}/>Trở về môn học</Link>
    <header><p className="text-xs font-semibold uppercase tracking-wide text-[#7A4100]">BẢNG ĐIỂM CÁ NHÂN</p><h1 className="mt-1 font-mm-display text-3xl font-semibold text-[#0F2236]">{data?.course_name ?? "Điểm của tôi"}</h1><p className="mt-2 text-sm text-mm-text-secondary">Bạn chỉ thấy điểm của chính mình khi giảng viên công bố từng cột.</p></header>
    {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</div>}
    {data && <>
      {data.message && <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950">{data.message}</div>}
      {data.is_locked && <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-950"><LockKeyhole size={17}/>Sổ điểm đã niêm phong chính thức.</div>}
      <MmCard padding="md" className="!rounded-xl"><div className="flex items-end justify-between gap-3"><div><h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">Điểm tổng kết</h2><p className="mt-1 text-xs text-mm-text-secondary">Chỉ hiển thị khi mọi cột điểm đã được công bố và kết quả đã hoàn tất.</p></div><div className="text-right"><strong className="block font-mm-display text-3xl tabular-nums text-[#0F2236]">{data.final_grade_visible&&data.total_score_10!==null?data.total_score_10.toFixed(1):"—"}</strong><span className="text-sm font-semibold text-mm-text-secondary">{data.final_grade_visible?data.letter_grade??"Đã tính":"Chưa công bố"}</span></div></div></MmCard>
      <MmCard padding="none" className="!overflow-hidden !rounded-xl"><div className="border-b border-mm-border p-4"><h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">Điểm thành phần đã công bố</h2></div>{data.columns.length===0?<div className="p-8 text-center"><BookOpenCheck className="mx-auto h-8 w-8 text-mm-text-muted"/><p className="mt-3 text-sm font-semibold text-[#0F2236]">Chưa có điểm nào được công bố</p><p className="mt-1 text-xs text-mm-text-secondary">Các điểm đang được chấm sẽ xuất hiện tại đây sau khi giảng viên công bố.</p></div>:<div className="divide-y divide-mm-border">{data.columns.map(column=><article key={column.column_id} className="grid gap-2 p-4 sm:grid-cols-[1fr_auto] sm:items-center"><div><p className="text-xs font-medium text-mm-text-secondary">{column.group_name}</p><h3 className="mt-0.5 font-semibold text-[#0F2236]">{column.title}</h3>{column.instructor_feedback&&<p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700">{column.instructor_feedback}</p>}</div><strong className="text-lg tabular-nums text-[#0F2236]">{column.official_score===null?"—":`${column.official_score.toFixed(1)} / ${column.max_points.toFixed(1)}`}</strong></article>)}</div>}</MmCard>
    </>}
  </main>;
};
