/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { socraticService } from "../../../../services/learningService";
import type { LOResponse } from "../../../../types/course";
import type {
  SocraticBloomLevel,
  SocraticCriterion,
  SocraticExercise,
  SocraticSubmissionPage,
} from "../../../../types/learning";
import { MathCodeContent } from "../../components/MathCodeContent";
import { MmButton } from "../../components/MmButton";

interface SocraticExerciseEditorProps {
  courseId: string;
  materialId: string;
  sectionIndex: number;
  defaultLoId?: string | null;
  availableLos: LOResponse[];
}

interface ExerciseDraft {
  id?: string;
  questionText: string;
  loId: string;
  bloomLevel: SocraticBloomLevel;
  isRequired: boolean;
  criteria: SocraticCriterion[];
}

const bloomOptions: { value: SocraticBloomLevel; label: string }[] = [
  { value: "UNDERSTAND", label: "Hiểu bản chất (Understand)" },
  { value: "APPLY", label: "Vận dụng (Apply)" },
  { value: "ANALYZE", label: "Phân tích (Analyze)" },
  { value: "EVALUATE", label: "Đánh giá (Evaluate)" },
  { value: "CREATE", label: "Sáng tạo (Create)" },
];

function emptyCriterion(id: string): SocraticCriterion {
  return { id, label: "", description: "", hint: "" };
}

const fieldClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900";
const assessmentLabel = {
  demonstrated: "Đã thể hiện",
  partial: "Thể hiện một phần",
  not_demonstrated: "Chưa thể hiện",
};

function errorMessage(problem: unknown) {
  return problem instanceof Error ? problem.message : "Không thể thực hiện thao tác. Vui lòng thử lại.";
}

export function SocraticExerciseEditor({
  courseId,
  materialId,
  sectionIndex,
  defaultLoId,
  availableLos,
}: SocraticExerciseEditorProps) {
  const [items, setItems] = useState<SocraticExercise[]>([]);
  const [draft, setDraft] = useState<ExerciseDraft | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<SocraticExercise | null>(null);
  const [reviewExercise, setReviewExercise] = useState<SocraticExercise | null>(null);
  const [submissions, setSubmissions] = useState<SocraticSubmissionPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const itemsHere = items.filter((exercise) => exercise.section_index === sectionIndex);
  const active = itemsHere.find((exercise) => !exercise.archived_at);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const result = await socraticService.listExercises(courseId, materialId, signal);
      if (!signal?.aborted) {
        setItems(result);
        return true;
      }
    } catch (problem) {
      if (!signal?.aborted) setError(errorMessage(problem));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
    return false;
  }, [courseId, materialId]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function begin(exercise?: SocraticExercise) {
    setError(null);
    setReviewExercise(null);
    setConfirmArchive(null);
    setDraft({
      id: exercise?.id,
      questionText: exercise?.question_text ?? "",
      loId: exercise?.lo_id ?? defaultLoId ?? "",
      bloomLevel: exercise?.bloom_level ?? "APPLY",
      isRequired: exercise?.is_required ?? false,
      criteria: exercise?.criteria?.map((criterion) => ({ ...criterion })) ??
        [emptyCriterion("c1"), emptyCriterion("c2")],
    });
  }

  function setCriterion(index: number, field: "label" | "description" | "hint", value: string) {
    setDraft((previous) => previous && ({
      ...previous,
      criteria: previous.criteria.map((criterion, i) => i === index ? { ...criterion, [field]: value } : criterion),
    }));
  }

  async function save() {
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await socraticService.saveExercise(courseId, materialId, {
        section_index: sectionIndex,
        lo_id: draft.loId,
        bloom_level: draft.bloomLevel,
        is_required: draft.isRequired,
        question_text: draft.questionText.trim(),
        criteria: draft.criteria.map((criterion) => ({
          id: criterion.id,
          label: criterion.label.trim(),
          description: criterion.description.trim(),
          hint: criterion.hint.trim(),
        })),
      }, draft.id);
      setItems((previous) => [...previous.filter((exercise) => exercise.id !== saved.id), saved]);
      setDraft(null);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (!confirmArchive || busy) return;
    setBusy(true);
    setError(null);
    try {
      await socraticService.archiveExercise(courseId, materialId, confirmArchive.id);
      setItems((previous) => previous.map((exercise) => exercise.id === confirmArchive.id
        ? { ...exercise, archived_at: new Date().toISOString() }
        : exercise
      ));
      setConfirmArchive(null);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  async function review(exercise: SocraticExercise, cursor?: string) {
    if (busy) return;
    setDraft(null);
    setConfirmArchive(null);
    setReviewExercise(exercise);
    if (!cursor) setSubmissions(null);
    setBusy(true);
    setError(null);
    try {
      const page = await socraticService.listSubmissions(courseId, materialId, exercise.id, cursor);
      setSubmissions((previous) => cursor && previous ? { ...page, items: [...previous.items, ...page.items] } : page);
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-white p-4 text-sm">
      <h3 className="font-bold text-slate-900">Câu hỏi vận dụng · Vị trí {sectionIndex}</h3>
      {error && <p role="alert" className="text-rose-700">{error}</p>}
      {loading && <p role="status" className="text-slate-600">Đang tải câu hỏi vận dụng…</p>}
      {error && !loading && !draft && !reviewExercise && !confirmArchive && (
        <MmButton size="sm" variant="secondary" onClick={() => { setError(null); void load(); }}>Tải lại</MmButton>
      )}
      {!loading && !draft && !reviewExercise && !active && availableLos.length > 0 && (
        <MmButton size="sm" onClick={() => begin()}>
          <Plus className="h-4 w-4" /> Thêm câu hỏi vận dụng
        </MmButton>
      )}
      {!loading && !draft && !reviewExercise && !active && availableLos.length === 0 && (
        <p className="text-slate-600">Tạo ít nhất một chuẩn đầu ra cho môn trước khi giao câu vận dụng.</p>
      )}
      {!draft && !reviewExercise && itemsHere.map((exercise) => (
        <article key={exercise.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
          {exercise.archived_at && <p className="text-xs font-semibold text-slate-600">Đã lưu trữ</p>}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-800">
              Bloom: {exercise.bloom_level}
            </span>
            {exercise.is_required && (
              <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                Bắt buộc hoàn thành
              </span>
            )}
          </div>
          <MathCodeContent content={exercise.question_text} />
          <div className="flex flex-wrap gap-2">
            <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => void review(exercise)}>
              Xem bài đã nộp
            </MmButton>
            {!exercise.archived_at && (
              <>
                <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => begin(exercise)}>Sửa câu hỏi</MmButton>
                <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => setConfirmArchive(exercise)}>Lưu trữ</MmButton>
              </>
            )}
          </div>
          {confirmArchive?.id === exercise.id && (
            <div className="space-y-2 rounded bg-amber-50 p-2">
              <p>Sinh viên sẽ dừng nộp câu hỏi này. Bài đã nộp được giữ để xem lại.</p>
              <div className="flex gap-2">
                <MmButton size="sm" disabled={busy} onClick={() => void archive()}>Xác nhận lưu trữ</MmButton>
                <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => setConfirmArchive(null)}>Hủy</MmButton>
              </div>
            </div>
          )}
        </article>
      ))}
      {draft && (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <label className="block font-medium">
            Tình huống và câu hỏi
            <textarea required maxLength={2000} rows={4} value={draft.questionText} className={fieldClass}
              onChange={(event) => setDraft({ ...draft, questionText: event.target.value })} />
          </label>
          <label className="block font-medium">
            Chuẩn đầu ra
            <select required value={draft.loId} className={fieldClass}
              onChange={(event) => setDraft({ ...draft, loId: event.target.value })}>
              <option value="">Chọn chuẩn đầu ra</option>
              {availableLos.map((lo) => <option key={lo.id} value={lo.id}>{lo.code} · {lo.description}</option>)}
            </select>
          </label>
          <label className="block font-medium">
            Mức độ nhận thức Bloom
            <select value={draft.bloomLevel} className={fieldClass}
              onChange={(event) => setDraft({ ...draft, bloomLevel: event.target.value as SocraticBloomLevel })}>
              {bloomOptions.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 font-medium text-slate-800">
            <input
              type="checkbox"
              checked={draft.isRequired}
              onChange={(event) => setDraft({ ...draft, isRequired: event.target.checked })}
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Bắt buộc sinh viên hoàn thành đối thoại Socratic trước khi sang nội dung tiếp theo</span>
          </label>
          <p className="text-xs text-slate-500">
            Lưu ý: Hiện tại mỗi mục/bài hỗ trợ 1 câu hỏi Socratic active (tối đa 3 lượt đối thoại).
          </p>
          <p className="text-slate-600">Nhập 2–3 tiêu chí và duyệt lời gợi mở cho từng tiêu chí trước khi lưu.</p>
          {draft.criteria.map((criterion, index) => (
            <fieldset key={criterion.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 font-semibold">Tiêu chí {index + 1}</legend>
              <label className="block font-medium">
                Tên tiêu chí
                <input required maxLength={100} value={criterion.label} className={fieldClass} onChange={(event) => setCriterion(index, "label", event.target.value)} />
              </label>
              <label className="block font-medium">
                Dấu hiệu trong câu trả lời
                <textarea required maxLength={500} rows={2} value={criterion.description} className={fieldClass}
                  onChange={(event) => setCriterion(index, "description", event.target.value)} />
              </label>
              <label className="block font-medium">
                Lời gợi mở
                <textarea required maxLength={500} rows={2} value={criterion.hint} className={fieldClass}
                  onChange={(event) => setCriterion(index, "hint", event.target.value)} />
              </label>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            {draft.criteria.length === 2 ? (
              <MmButton type="button" size="sm" variant="secondary" onClick={() => setDraft({ ...draft, criteria: [...draft.criteria, emptyCriterion("c3")] })}>
                Thêm tiêu chí thứ ba
              </MmButton>
            ) : (
              <MmButton type="button" size="sm" variant="secondary" onClick={() => setDraft({ ...draft, criteria: draft.criteria.slice(0, 2) })}>
                Bỏ tiêu chí thứ ba
              </MmButton>
            )}
            <MmButton type="submit" size="sm" disabled={busy || !draft.questionText.trim() || !draft.loId || draft.criteria.some(
              (criterion) => !criterion.label.trim() || !criterion.description.trim() || !criterion.hint.trim()
            )}>
              Lưu câu hỏi
            </MmButton>
            <MmButton type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setDraft(null)}>Hủy</MmButton>
          </div>
        </form>
      )}
      {reviewExercise && (
        <div className="space-y-3">
          <MmButton size="sm" variant="secondary" disabled={busy} onClick={() => setReviewExercise(null)}>Quay lại câu hỏi</MmButton>
          {busy && <p role="status" className="text-slate-600">Đang tải bài nộp…</p>}
          {submissions && (
            <>
              <p className="font-medium text-slate-900">
                {submissions.active_submissions}/{submissions.active_students} sinh viên đang ghi danh đã nộp.
                {submissions.total_submissions !== submissions.active_submissions && <> Tổng cộng {submissions.total_submissions} bài trong hồ sơ.</>}
              </p>
              {submissions.items.length === 0 && <p className="text-slate-600">Chưa có bài nộp.</p>}
              {submissions.items.map((submission) => (
                <article key={submission.session_id} className="space-y-2 rounded-lg border border-slate-200 p-3">
                  <h4 className="font-bold text-slate-900">
                    {submission.full_name || (submission.user_id ? "Sinh viên đã rời lớp" : "Tài khoản đã xóa")}
                  </h4>
                  {submission.turns.map((turn) => (
                    <div key={turn.id} className="space-y-1 border-t border-slate-200 pt-2">
                      <p className="font-medium text-slate-800">{turn.turn_index === 1 ? "Bài nộp đầu tiên" : "Bài bổ sung"}</p>
                      <time dateTime={turn.submitted_at} className="text-xs text-slate-600">
                        {new Date(turn.submitted_at).toLocaleString("vi-VN")}
                      </time>
                      <p className="whitespace-pre-wrap break-words">{turn.student_message}</p>
                      {turn.response_text && <p className="whitespace-pre-wrap break-words text-indigo-800">{turn.response_text}</p>}
                      {!turn.criterion_observations?.length && <p className="text-xs text-slate-600">Chưa có đánh giá theo tiêu chí.</p>}
                      {turn.criterion_observations?.map((observation) => (
                        <div key={observation.criterion_id} className="break-words text-xs text-slate-700">
                          <p>{reviewExercise.criteria?.find((criterion) => criterion.id === observation.criterion_id)?.label ?? observation.criterion_id} · {assessmentLabel[observation.status]}</p>
                          {observation.quote && <blockquote className="whitespace-pre-wrap border-l-2 border-slate-300 pl-2">{observation.quote}</blockquote>}
                        </div>
                      ))}
                    </div>
                  ))}
                </article>
              ))}
              {submissions.next_cursor && (
                <MmButton size="sm" variant="secondary" disabled={busy}
                  onClick={() => void review(reviewExercise, submissions.next_cursor ?? undefined)}>
                  Xem thêm bài nộp
                </MmButton>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
