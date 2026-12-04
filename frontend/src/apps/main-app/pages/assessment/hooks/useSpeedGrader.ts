// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { assessmentService } from "../../../../../services/assessmentService";
import { gradebookService } from "../../../../../services/gradebookService";
import { httpDownloadBlob } from "../../../../../services/httpClient";
import type {
  MilestoneResponse, RubricResponse, SubmissionArtifactFilePreview, SubmissionArtifactItem,
  SubmissionReviewDetailResponse, SubmissionReviewSummaryItem,
} from "../../../../../types/assessment";
import { toast } from "../../../components/Toast";
import { resolveErrorMessage } from "../../../constants/errorMessages";

export type Filter = "ALL" | "NEEDS_GRADING" | "GRADED" | "REVIEW";
export type Draft = { score: string; feedback: string; rubricScores: Record<string, string>; savedAt: number; expected_graded_at?: string | null };
export type TreeNode = { name: string; path: string; isDir: boolean; children: TreeNode[] };

function makeTree(paths: SubmissionArtifactItem["paths"]): TreeNode[] {
  const roots: TreeNode[] = [];
  const index = new Map<string, TreeNode>();
  for (const item of paths) {
    const parts = item.path.split("/").filter(Boolean);
    let parent: TreeNode | undefined;
    let currentPath = "";
    parts.forEach((part, partIndex) => {
      currentPath = currentPath ? `${currentPath}/${part}` : part;
      let node = index.get(currentPath);
      if (!node) {
        node = { name: part, path: currentPath, isDir: partIndex < parts.length - 1 || item.type === "dir", children: [] };
        index.set(currentPath, node);
        if (parent) parent.children.push(node); else roots.push(node);
      }
      parent = node;
    });
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
    nodes.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

export const draftKey = (submissionId: string) => `adlas-speedgrader-draft-${submissionId}`;

export function useSpeedGrader(
  courseId: string,
  assignmentId: string,
  requestedSubmissionId: string | null,
  requestedMilestoneId: string | null = null
) {
  const [submissions, setSubmissions] = useState<SubmissionReviewSummaryItem[]>([]);
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);
  const [milestoneFilter, setMilestoneFilter] = useState<string>(requestedMilestoneId || "ALL");
  const [detail, setDetail] = useState<SubmissionReviewDetailResponse | null>(null);
  const [rubric, setRubric] = useState<RubricResponse | null>(null);
  const [artifacts, setArtifacts] = useState<SubmissionArtifactItem[]>([]);
  const [selectedArtifact, setSelectedArtifact] = useState<string | null>(null);
  const [preview, setPreview] = useState<SubmissionArtifactFilePreview | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("ALL");
  const [search, setSearch] = useState("");
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [rubricScores, setRubricScores] = useState<Record<string, string>>({});
  const [memberScores, setMemberScores] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [pendingSubmissionId, setPendingSubmissionId] = useState<string | null>(null);
  const [staleDraft, setStaleDraft] = useState<Draft | null>(null);
  const [gradebookLocked, setGradebookLocked] = useState(false);

  const draftStateRef = useRef<Draft | null>(null);
  draftStateRef.current = detail ? {
    score, feedback, rubricScores, savedAt: Date.now(), expected_graded_at: detail.graded_at ?? null,
  } : null;

  const milestoneScopedSubmissions = useMemo(() => {
    const scoped =
      milestoneFilter === "ALL"
        ? submissions
        : submissions.filter((item) => item.milestone_id === milestoneFilter);
    const seen = new Set<string>();
    return scoped.filter((item) => {
      if (requestedSubmissionId && item.id === requestedSubmissionId) {
        return true;
      }
      const key = `${item.group_id || item.user_id}:${item.milestone_id || "single"}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [milestoneFilter, requestedSubmissionId, submissions]);

  const visibleSubmissions = useMemo(() => milestoneScopedSubmissions.filter((item) => {
    const query = search.trim().toLocaleLowerCase();
    const matchesQuery = !query || `${item.student_name} ${item.student_email} ${item.project_title || ""}`.toLocaleLowerCase().includes(query);
    const matchesFilter = filter === "ALL" ||
      (filter === "NEEDS_GRADING" && item.teacher_score == null) ||
      (filter === "GRADED" && item.teacher_score != null) ||
      (filter === "REVIEW" && (item.violation_count > 0 || item.viva_status === "TIMEOUT"));
    return matchesQuery && matchesFilter;
  }), [filter, milestoneScopedSubmissions, search]);

  const selectedIndex = visibleSubmissions.findIndex((item) => item.id === selectedId);
  const gradedCount = milestoneScopedSubmissions.filter((item) => item.teacher_score != null).length;
  const trees = useMemo(() => Object.fromEntries(artifacts.map((a) => [a.id, makeTree(a.paths)])), [artifacts]);

  const openArtifactPath = useCallback(async (submissionId: string, artifact: SubmissionArtifactItem, path?: string) => {
    setFileLoading(true);
    try {
      const file = await assessmentService.getSubmissionArtifactFile(submissionId, artifact.id, path);
      if (file.previewable === false) {
        setPreview(null);
        toast.info(file.message || "File vượt giới hạn preview 512 KB; hãy tải artifact gốc.");
      } else {
        setPreview(file);
      }
    } catch (error: any) {
      setPreview(null);
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể xem trước file này. Dùng nút tải tệp gốc."));
    } finally {
      setFileLoading(false);
    }
  }, []);

  const loadSubmission = useCallback(async (submissionId: string) => {
    setSelectedId(submissionId);
    setDetail(null);
    setPreview(null);
    setSelectedArtifact(null);
    setArtifacts([]);
    try {
      const [review, artifactList] = await Promise.all([
        assessmentService.getSubmissionReview(submissionId),
        assessmentService.listSubmissionArtifacts(submissionId),
      ]);
      setDetail(review);
      setArtifacts(artifactList);
      const firstPreviewable = artifactList.find((item) => item.can_preview && item.artifact_type !== "GIT_SNAPSHOT" && item.artifact_type !== "LINK");
      const initialArt = firstPreviewable ?? artifactList[0] ?? null;
      setSelectedArtifact(initialArt?.id ?? null);
      if (firstPreviewable) {
        if (firstPreviewable.paths.length > 0) void openArtifactPath(review.submission_id, firstPreviewable, firstPreviewable.paths[0].path);
        else void openArtifactPath(review.submission_id, firstPreviewable);
      }
      setFeedback(review.teacher_feedback ?? "");
      const initialScores = Object.fromEntries(Object.entries(review.rubric_scores || {}).map(([k, v]) => [k, String(v)]));
      const initialScore = review.teacher_score == null ? "" : String(Number(review.teacher_score) + Number(review.late_penalty_applied || 0));
      let nextDraft: Draft = { score: initialScore, feedback: review.teacher_feedback ?? "", rubricScores: initialScores, savedAt: 0 };
      setStaleDraft(null);
      try {
        const raw = localStorage.getItem(draftKey(submissionId));
        if (raw) {
          const saved = JSON.parse(raw) as Draft;
          if (saved && typeof saved.savedAt === "number" && saved.savedAt > 0) {
            if ((saved.expected_graded_at ?? null) === (review.graded_at ?? null)) {
              nextDraft = saved;
              setDirty(true);
              setDraftSavedAt(saved.savedAt);
              toast.info("Đã khôi phục bản nháp chấm điểm trên thiết bị này.");
            } else {
              setStaleDraft(saved);
              setDirty(false);
              toast.warning("Bản nháp cục bộ cũ hơn điểm chính thức; chưa áp dụng để tránh ghi đè âm thầm.");
            }
          } else setDirty(false);
        } else setDirty(false);
      } catch { setDirty(false); }
      setScore(nextDraft.score);
      setFeedback(nextDraft.feedback);
      setRubricScores(nextDraft.rubricScores || {});
      const penalty = Number(review.late_penalty_applied || 0);
      setMemberScores(
        Object.fromEntries(
          Object.entries(review.member_scores || {}).map(([k, v]) => [k, String(Number(v) + penalty)])
        )
      );
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể tải hồ sơ SpeedGrader."));
    }
  }, [openArtifactPath]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      assessmentService.listAssignmentSubmissions(assignmentId),
      assessmentService.getRubric(assignmentId),
      gradebookService.getPublicationStatus(courseId),
      assessmentService.listMilestones
        ? assessmentService.listMilestones(assignmentId).catch(() => [] as MilestoneResponse[])
        : Promise.resolve([] as MilestoneResponse[]),
    ]).then(([list, rubricData, publication, msList]) => {
      if (!active) return;
      setSubmissions(list);
      setMilestones(msList);
      setRubric(rubricData.exists ? rubricData : null);
      setGradebookLocked(publication.is_locked);
      const defaultMilestoneId =
        requestedMilestoneId && msList.some((m) => m.id === requestedMilestoneId)
          ? requestedMilestoneId
          : msList.length > 0
            ? msList[0].id
            : "ALL";
      setMilestoneFilter(defaultMilestoneId);
      const initialScope =
        defaultMilestoneId !== "ALL"
          ? list.filter((item) => item.milestone_id === defaultMilestoneId)
          : list;
      const targetSub =
        list.find((item) => item.id === requestedSubmissionId) ??
        initialScope[0] ??
        list[0];
      if (targetSub) void loadSubmission(targetSub.id);
    }).catch((error: any) => {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể mở SpeedGrader."));
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [assignmentId, courseId, loadSubmission, requestedSubmissionId]);

  useEffect(() => {
    if (!selectedId || !dirty) return;
    const persistDraft = () => {
      const current = draftStateRef.current;
      if (!current) return;
      const savedAt = Date.now();
      try {
        localStorage.setItem(draftKey(selectedId), JSON.stringify({ ...current, savedAt } satisfies Draft));
        setDraftSavedAt(savedAt);
      } catch {
        toast.error("Không thể lưu bản nháp trên thiết bị này. Hãy lưu điểm trước khi rời trang.");
      }
    };
    persistDraft();
    const timer = window.setInterval(persistDraft, 30_000);
    return () => window.clearInterval(timer);
  }, [dirty, selectedId]);

  const navigateTo = (submissionId: string) => {
    if (submissionId === selectedId) return;
    if (dirty) { setPendingSubmissionId(submissionId); return; }
    void loadSubmission(submissionId);
  };

  const changeBy = (step: number) => {
    const next = visibleSubmissions[selectedIndex + step];
    if (next) navigateTo(next.id);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.altKey || event.ctrlKey || event.metaKey || target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName || "")) return;
      if (event.key.toLowerCase() === "j") { event.preventDefault(); changeBy(1); }
      if (event.key.toLowerCase() === "k") { event.preventDefault(); changeBy(-1); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const updateRubricScore = (criterionId: string, value: string) => {
    const next = { ...rubricScores, [criterionId]: value };
    setRubricScores(next);
    if (rubric) {
      const values = rubric.criteria.map((c) => Number(next[c.id] || 0));
      setScore(values.some((item) => item > 0) ? String(Number(values.reduce((sum, item) => sum + item, 0).toFixed(2))) : "");
    }
    setDirty(true);
  };

  const applyAiOfficialGrade = (officialScore: number | null, acceptedScores: Record<string, number>) => {
    if (officialScore === null || !detail) return;
    const adjusted = officialScore + Number(detail.late_penalty_applied || 0);
    setScore(String(adjusted));
    setRubricScores((current) => ({
      ...current,
      ...Object.fromEntries(Object.entries(acceptedScores).map(([k, v]) => [k, String(v)])),
    }));
    setSubmissions((items) => items.map((item) => item.id === detail.submission_id ? { ...item, teacher_score: officialScore } : item));
    localStorage.removeItem(draftKey(detail.submission_id));
    setDirty(false);
    setDraftSavedAt(null);
  };

  const downloadArtifact = async (artifact: SubmissionArtifactItem) => {
    if (!detail) return;
    try {
      await httpDownloadBlob(
        assessmentService.getSubmissionArtifactDownloadUrl(detail.submission_id, artifact.id),
        artifact.original_name || "submission",
      );
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể tải artifact bài nộp."));
    }
  };

  const saveGrade = async (advance = false): Promise<boolean> => {
    if (gradebookLocked) { toast.error("Sổ điểm đã niêm phong; SpeedGrader đang ở chế độ chỉ đọc."); return false; }
    if (!detail) return false;
    const rawMemberScores = Object.fromEntries(
      Object.entries(memberScores)
        .filter(([, v]) => v.trim() !== "" && Number.isFinite(Number(v)))
        .map(([k, v]) => [k, Number(v)])
    );
    const memberValues = Object.values(rawMemberScores);
    const hasMemberScores = memberValues.length > 0;
    const isGroupSubmission = Boolean(detail.group_id && detail.group_beneficiary_snapshot && detail.group_beneficiary_snapshot.length > 0);
    if (isGroupSubmission && !hasMemberScores && score.trim() === "") {
      toast.error("Vui lòng nhập điểm riêng cho từng thành viên nhóm trước khi lưu."); return false;
    }
    const effectiveScore =
      isGroupSubmission && hasMemberScores
        ? Number((memberValues.reduce((a, b) => a + b, 0) / memberValues.length).toFixed(2))
        : score.trim() !== "" && Number.isFinite(Number(score))
          ? Number(score)
          : hasMemberScores
            ? Number((memberValues.reduce((a, b) => a + b, 0) / memberValues.length).toFixed(2))
            : NaN;
    if (!Number.isFinite(effectiveScore)) {
      toast.error("Nhập điểm chung hoặc điểm riêng từng thành viên trước khi lưu."); return false;
    }
    const rawRubricScores = Object.fromEntries(Object.entries(rubricScores).filter(([, v]) => v.trim() !== "").map(([k, v]) => [k, Number(v)]));
    try {
      setSaving(true);
      const result = await assessmentService.gradeSubmission(detail.submission_id, {
        score: effectiveScore, feedback: feedback.trim() || null, rubric_scores: rawRubricScores,
        member_scores: hasMemberScores ? rawMemberScores : undefined,
        expected_graded_at: detail.graded_at ?? null,
      });
      localStorage.removeItem(draftKey(detail.submission_id));
      setDirty(false);
      setDraftSavedAt(null);
      setDetail((c) => c ? { ...c, teacher_score: result.score, teacher_feedback: result.feedback, rubric_scores: result.rubric_scores, graded_at: result.graded_at } : c);
      setScore(String(result.score + Number(detail.late_penalty_applied || 0)));
      setFeedback(result.feedback || "");
      setRubricScores(Object.fromEntries(Object.entries(result.rubric_scores).map(([k, v]) => [k, String(v)])));
      setSubmissions((items) => items.map((item) => item.id === detail.submission_id ? { ...item, teacher_score: result.score, teacher_feedback: result.feedback, graded_at: result.graded_at } : item));
      const targetLabel = detail.group_name ? `nhóm ${detail.group_name}` : detail.student_name;
      toast.success(`Đã lưu điểm cho ${targetLabel}.`);
      if (advance) {
        const next = visibleSubmissions[selectedIndex + 1];
        if (next) void loadSubmission(next.id);
      }
      return true;
    } catch (error: any) {
      toast.error(resolveErrorMessage(error?.code, error?.message || "Không thể lưu điểm."));
      return false;
    } finally { setSaving(false); }
  };

  const doPendingNavigation = async (save: boolean) => {
    const targetId = pendingSubmissionId;
    setPendingSubmissionId(null);
    if (save && detail) {
      if (!(await saveGrade(false))) return;
    } else if (selectedId) {
      localStorage.removeItem(draftKey(selectedId));
      setDirty(false);
    }
    if (targetId) void loadSubmission(targetId);
  };

  return {
    submissions, milestoneScopedSubmissions, milestones, milestoneFilter, setMilestoneFilter,
    visibleSubmissions, selectedIndex, gradedCount, detail, rubric,
    artifacts, selectedArtifact, setSelectedArtifact, preview, setPreview, fileLoading,
    selectedId, filter, setFilter, search, setSearch, score, setScore, feedback, setFeedback,
    rubricScores, setRubricScores, memberScores, setMemberScores, dirty, setDirty, saving, loading, draftSavedAt, setDraftSavedAt,
    pendingSubmissionId, setPendingSubmissionId, staleDraft, setStaleDraft, gradebookLocked, trees,
    openArtifactPath, loadSubmission, navigateTo, changeBy, updateRubricScore,
    applyAiOfficialGrade, downloadArtifact, saveGrade, doPendingNavigation,
  };
}
