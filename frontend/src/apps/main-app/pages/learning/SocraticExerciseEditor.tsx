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

import { useCallback, useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { socraticService } from "../../../../services/learningService";
import type { LOResponse } from "../../../../types/course";
import type { SocraticExercise, SocraticSubmissionPage } from "../../../../types/learning";
import { MathCodeContent } from "../../components/MathCodeContent";
import { MmButton } from "../../components/MmButton";
import {
  emptyCriterion,
  type ExerciseDraft,
  SocraticExerciseForm,
} from "./components/SocraticExerciseForm";
import { SocraticSubmissionsView } from "./components/SocraticSubmissionsView";

interface SocraticExerciseEditorProps {
  courseId: string;
  materialId: string;
  sectionIndex: number;
  defaultLoId?: string | null;
  availableLos: LOResponse[];
}

function errorMessage(problem: unknown) {
  return problem instanceof Error
    ? problem.message
    : "Không thể thực hiện thao tác. Vui lòng thử lại.";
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

  const load = useCallback(
    async (signal?: AbortSignal) => {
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
    },
    [courseId, materialId]
  );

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
      criteria: exercise?.criteria?.map((c) => ({ ...c })) ?? [
        emptyCriterion("c1"),
        emptyCriterion("c2"),
      ],
    });
  }

  async function save() {
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await socraticService.saveExercise(
        courseId,
        materialId,
        {
          section_index: sectionIndex,
          lo_id: draft.loId,
          bloom_level: draft.bloomLevel,
          is_required: draft.isRequired,
          question_text: draft.questionText.trim(),
          criteria: draft.criteria.map((c) => ({
            id: c.id,
            label: c.label.trim(),
            description: c.description.trim(),
            hint: c.hint.trim(),
          })),
        },
        draft.id
      );
      setItems((prev) => [...prev.filter((ex) => ex.id !== saved.id), saved]);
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
      setItems((prev) =>
        prev.map((ex) =>
          ex.id === confirmArchive.id ? { ...ex, archived_at: new Date().toISOString() } : ex
        )
      );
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
      setSubmissions((prev) =>
        cursor && prev ? { ...page, items: [...prev.items, ...page.items] } : page
      );
    } catch (problem) {
      setError(errorMessage(problem));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mb-4 space-y-3 rounded-xl border border-indigo-200 bg-white p-4 text-sm">
      <h3 className="font-bold text-slate-900">Câu hỏi vận dụng · Vị trí {sectionIndex}</h3>
      {error && (
        <p role="alert" className="text-rose-700">
          {error}
        </p>
      )}
      {loading && (
        <p role="status" className="text-slate-600">
          Đang tải câu hỏi vận dụng…
        </p>
      )}
      {error && !loading && !draft && !reviewExercise && !confirmArchive && (
        <MmButton
          size="sm"
          variant="secondary"
          onClick={() => {
            setError(null);
            void load();
          }}
        >
          Tải lại
        </MmButton>
      )}
      {!loading && !draft && !reviewExercise && !active && availableLos.length > 0 && (
        <MmButton size="sm" onClick={() => begin()}>
          <Plus className="h-4 w-4" /> Thêm câu hỏi vận dụng
        </MmButton>
      )}
      {!loading && !draft && !reviewExercise && !active && availableLos.length === 0 && (
        <p className="text-slate-600">
          Tạo ít nhất một chuẩn đầu ra cho môn trước khi giao câu vận dụng.
        </p>
      )}
      {!draft &&
        !reviewExercise &&
        itemsHere.map((exercise) => (
          <article key={exercise.id} className="space-y-2 rounded-lg border border-slate-200 p-3">
            {exercise.archived_at && (
              <p className="text-xs font-semibold text-slate-600">Đã lưu trữ</p>
            )}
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
              <MmButton
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void review(exercise)}
              >
                Xem bài đã nộp
              </MmButton>
              {!exercise.archived_at && (
                <>
                  <MmButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => begin(exercise)}
                  >
                    Sửa câu hỏi
                  </MmButton>
                  <MmButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setConfirmArchive(exercise)}
                  >
                    Lưu trữ
                  </MmButton>
                </>
              )}
            </div>
            {confirmArchive?.id === exercise.id && (
              <div className="space-y-2 rounded bg-amber-50 p-2">
                <p>Sinh viên sẽ dừng nộp câu hỏi này. Bài đã nộp được giữ để xem lại.</p>
                <div className="flex gap-2">
                  <MmButton size="sm" disabled={busy} onClick={() => void archive()}>
                    Xác nhận lưu trữ
                  </MmButton>
                  <MmButton
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => setConfirmArchive(null)}
                  >
                    Hủy
                  </MmButton>
                </div>
              </div>
            )}
          </article>
        ))}
      {draft && (
        <SocraticExerciseForm
          draft={draft}
          availableLos={availableLos}
          busy={busy}
          onChange={setDraft}
          onSave={() => void save()}
          onCancel={() => setDraft(null)}
        />
      )}
      {reviewExercise && (
        <SocraticSubmissionsView
          exercise={reviewExercise}
          submissions={submissions}
          busy={busy}
          onBack={() => setReviewExercise(null)}
          onLoadMore={(cursor) => void review(reviewExercise, cursor)}
        />
      )}
    </section>
  );
}
