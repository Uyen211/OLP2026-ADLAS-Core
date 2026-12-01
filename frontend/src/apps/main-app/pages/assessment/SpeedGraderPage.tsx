// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownToLine,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FileText,
  FolderOpen,
  Keyboard,
  LoaderCircle,
  LockKeyhole,
  PanelLeftClose,
  PanelRightClose,
  Save,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { clsx } from "clsx";
import { assessmentService } from "../../../../services/assessmentService";
import { gradebookService } from "../../../../services/gradebookService";
import { httpDownloadBlob } from "../../../../services/httpClient";
import type {
  RubricResponse,
  SubmissionArtifactFilePreview,
  SubmissionArtifactItem,
  SubmissionReviewDetailResponse,
  SubmissionReviewSummaryItem,
} from "../../../../types/assessment";
import { Badge, Button, Modal } from "../../../../components/ui";
import { AIRubricProposalPanel } from "./AIRubricProposalPanel";
import { MarkdownRenderer } from "../../components/MarkdownRenderer";
import { toast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";

type Filter = "ALL" | "NEEDS_GRADING" | "GRADED" | "REVIEW";
type Draft = {
  score: string;
  feedback: string;
  rubricScores: Record<string, string>;
  savedAt: number;
  expected_graded_at?: string | null;
};
type TreeNode = { name: string; path: string; isDir: boolean; children: TreeNode[] };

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
        node = {
          name: part,
          path: currentPath,
          isDir: partIndex < parts.length - 1 || item.type === "dir",
          children: [],
        };
        index.set(currentPath, node);
        if (parent) parent.children.push(node);
        else roots.push(node);
      }
      parent = node;
    });
  }
  const sort = (nodes: TreeNode[]) => {
    nodes.sort(
      (a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name)
    );
    nodes.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

const draftKey = (submissionId: string) => `adlas-speedgrader-draft-${submissionId}`;

export const SpeedGraderPage: React.FC = () => {
  const { courseId = "", assignmentId = "" } = useParams<{
    courseId: string;
    assignmentId: string;
  }>();
  const [searchParams] = useSearchParams();
  const requestedSubmissionId = searchParams.get("submissionId");
  const [submissions, setSubmissions] = useState<SubmissionReviewSummaryItem[]>([]);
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
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [pendingSubmissionId, setPendingSubmissionId] = useState<string | null>(null);
  const [staleDraft, setStaleDraft] = useState<Draft | null>(null);
  const [mobilePanel, setMobilePanel] = useState<1 | 2>(1);
  const [rightTab, setRightTab] = useState<"VIVA" | "GRADE">("GRADE");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [gradebookLocked, setGradebookLocked] = useState(false);
  const draftStateRef = useRef<Draft | null>(null);
  draftStateRef.current = detail
    ? {
        score,
        feedback,
        rubricScores,
        savedAt: Date.now(),
        expected_graded_at: detail.graded_at ?? null,
      }
    : null;

  const visibleSubmissions = useMemo(
    () =>
      submissions.filter((item) => {
        const query = search.trim().toLocaleLowerCase();
        const matchesQuery =
          !query ||
          `${item.student_name} ${item.student_email} ${item.project_title || ""}`
            .toLocaleLowerCase()
            .includes(query);
        const matchesFilter =
          filter === "ALL" ||
          (filter === "NEEDS_GRADING" && item.teacher_score == null) ||
          (filter === "GRADED" && item.teacher_score != null) ||
          (filter === "REVIEW" &&
            (item.violation_count > 0 || item.viva_status === "TIMEOUT"));
        return matchesQuery && matchesFilter;
      }),
    [filter, search, submissions]
  );

  const selectedIndex = visibleSubmissions.findIndex((item) => item.id === selectedId);
  const gradedCount = submissions.filter((item) => item.teacher_score != null).length;
  const trees = useMemo(
    () =>
      Object.fromEntries(
        artifacts.map((artifact) => [artifact.id, makeTree(artifact.paths)])
      ),
    [artifacts]
  );

  const updateRubricScore = (criterionId: string, value: string) => {
    const next = { ...rubricScores, [criterionId]: value };
    setRubricScores(next);
    if (rubric) {
      const values = rubric.criteria.map((criterion) =>
        Number(next[criterion.id] || 0)
      );
      setScore(
        values.some((item) => item > 0)
          ? String(Number(values.reduce((sum, item) => sum + item, 0).toFixed(2)))
          : ""
      );
    }
    setDirty(true);
  };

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
      setSelectedArtifact(artifactList[0]?.id ?? null);
      setFeedback(review.teacher_feedback ?? "");
      const initialScores = Object.fromEntries(
        Object.entries(review.rubric_scores || {}).map(([key, value]) => [
          key,
          String(value),
        ])
      );
      const initialScore =
        review.teacher_score == null
          ? ""
          : String(
              Number(review.teacher_score) + Number(review.late_penalty_applied || 0)
            );
      let nextDraft: Draft = {
        score: initialScore,
        feedback: review.teacher_feedback ?? "",
        rubricScores: initialScores,
        savedAt: 0,
      };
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
              toast.warning(
                "Bản nháp cục bộ cũ hơn điểm chính thức; chưa áp dụng để tránh ghi đè âm thầm."
              );
            }
          } else setDirty(false);
        } else setDirty(false);
      } catch {
        setDirty(false);
      }
      setScore(nextDraft.score);
      setFeedback(nextDraft.feedback);
      setRubricScores(nextDraft.rubricScores || {});
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(
          error?.code,
          error?.message || "Không thể tải hồ sơ SpeedGrader."
        )
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      assessmentService.listAssignmentSubmissions(assignmentId),
      assessmentService.getRubric(assignmentId),
      gradebookService.getPublicationStatus(courseId),
    ])
      .then(([list, rubricData, publication]) => {
        if (!active) return;
        setSubmissions(list);
        setRubric(rubricData.exists ? rubricData : null);
        setGradebookLocked(publication.is_locked);
        if (list.length) {
          void loadSubmission(
            list.find((item) => item.id === requestedSubmissionId)?.id ?? list[0].id
          );
        }
      })
      .catch((error: any) => {
        toast.error(
          resolveErrorMessage(
            error?.code,
            error?.message || "Không thể mở SpeedGrader."
          )
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assignmentId, courseId, loadSubmission, requestedSubmissionId]);

  useEffect(() => {
    if (!selectedId || !dirty) return;
    const persistDraft = () => {
      const current = draftStateRef.current;
      if (!current) return;
      const savedAt = Date.now();
      try {
        localStorage.setItem(
          draftKey(selectedId),
          JSON.stringify({ ...current, savedAt } satisfies Draft)
        );
        setDraftSavedAt(savedAt);
      } catch {
        toast.error(
          "Không thể lưu bản nháp trên thiết bị này. Hãy lưu điểm trước khi rời trang."
        );
      }
    };
    persistDraft();
    const timer = window.setInterval(persistDraft, 30_000);
    return () => window.clearInterval(timer);
  }, [dirty, selectedId]);

  const navigateTo = (submissionId: string) => {
    if (submissionId === selectedId) return;
    if (dirty) {
      setPendingSubmissionId(submissionId);
      return;
    }
    void loadSubmission(submissionId);
  };

  const changeBy = (step: number) => {
    const next = visibleSubmissions[selectedIndex + step];
    if (next) navigateTo(next.id);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName || "")
      )
        return;
      if (event.key.toLowerCase() === "j") {
        event.preventDefault();
        changeBy(1);
      }
      if (event.key.toLowerCase() === "k") {
        event.preventDefault();
        changeBy(-1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const openArtifactPath = async (artifact: SubmissionArtifactItem, path?: string) => {
    if (!detail) return;
    setFileLoading(true);
    try {
      const file = await assessmentService.getSubmissionArtifactFile(
        detail.submission_id,
        artifact.id,
        path
      );
      setPreview(file);
    } catch (error: any) {
      setPreview(null);
      toast.error(
        resolveErrorMessage(
          error?.code,
          error?.message || "Không thể xem trước file này. Dùng nút tải tệp gốc."
        )
      );
    } finally {
      setFileLoading(false);
    }
  };

  const downloadArtifact = async (artifact: SubmissionArtifactItem) => {
    if (!detail) return;
    try {
      await httpDownloadBlob(
        assessmentService.getSubmissionArtifactDownloadUrl(
          detail.submission_id,
          artifact.id
        ),
        artifact.original_name || "submission"
      );
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(
          error?.code,
          error?.message || "Không thể tải artifact bài nộp."
        )
      );
    }
  };

  const saveGrade = async (advance = false): Promise<boolean> => {
    if (gradebookLocked) {
      toast.error("Sổ điểm đã niêm phong; SpeedGrader đang ở chế độ chỉ đọc.");
      return false;
    }
    if (!detail || score.trim() === "" || !Number.isFinite(Number(score))) {
      toast.error("Nhập điểm hợp lệ trước khi lưu.");
      return false;
    }
    const rawRubricScores = Object.fromEntries(
      Object.entries(rubricScores)
        .filter(([, value]) => value.trim() !== "")
        .map(([key, value]) => [key, Number(value)])
    );
    try {
      setSaving(true);
      const result = await assessmentService.gradeSubmission(detail.submission_id, {
        score: Number(score),
        feedback: feedback.trim() || null,
        rubric_scores: rawRubricScores,
        expected_graded_at: detail.graded_at ?? null,
      });
      localStorage.removeItem(draftKey(detail.submission_id));
      setDirty(false);
      setDraftSavedAt(null);
      setDetail((current) =>
        current
          ? {
              ...current,
              teacher_score: result.score,
              teacher_feedback: result.feedback,
              rubric_scores: result.rubric_scores,
              graded_at: result.graded_at,
            }
          : current
      );
      setScore(String(result.score + Number(detail.late_penalty_applied || 0)));
      setFeedback(result.feedback || "");
      setRubricScores(
        Object.fromEntries(
          Object.entries(result.rubric_scores).map(([key, value]) => [
            key,
            String(value),
          ])
        )
      );
      setSubmissions((items) =>
        items.map((item) =>
          item.id === detail.submission_id
            ? {
                ...item,
                teacher_score: result.score,
                teacher_feedback: result.feedback,
                graded_at: result.graded_at,
              }
            : item
        )
      );
      toast.success(`Đã lưu điểm cho ${detail.student_name}.`);
      if (advance) {
        const next = visibleSubmissions[selectedIndex + 1];
        if (next) void loadSubmission(next.id);
      }
      return true;
    } catch (error: any) {
      toast.error(
        resolveErrorMessage(error?.code, error?.message || "Không thể lưu điểm.")
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const pendingTarget = submissions.find((item) => item.id === pendingSubmissionId);
  const doPendingNavigation = async (save: boolean) => {
    const targetId = pendingSubmissionId;
    setPendingSubmissionId(null);
    if (save && detail) {
      const wasSaved = await saveGrade(false);
      if (!wasSaved) return;
    } else if (selectedId) {
      localStorage.removeItem(draftKey(selectedId));
      setDirty(false);
    }
    if (targetId) void loadSubmission(targetId);
  };

  if (loading) {
    return (
      <div
        className="flex min-h-[60vh] items-center justify-center bg-sky-whisper text-sm text-ink-secondary"
        role="status"
        aria-live="polite"
      >
        <LoaderCircle className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
        Đang mở buồng chấm…
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-sky-whisper text-ink pb-8">
      {/* Sticky Cockpit Header */}
      <header className="sticky top-0 z-sticky border-b border-[var(--border-subtle)] bg-canvas/95 px-4 py-3 backdrop-blur-sm sm:px-6">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <Link
              to={`/courses/${courseId}/assignments/${assignmentId}`}
              className="text-xs font-semibold text-sky-link hover:text-ink hover:underline transition-colors"
            >
              ← Quay lại bài tập
            </Link>
            <h1 className="mt-0.5 truncate font-display text-lg font-bold text-ink">
              SpeedGrader
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Tìm sinh viên</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-muted"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm sinh viên"
                className="w-36 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas py-2 pl-8 pr-2 text-xs text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              />
            </label>

            <label className="sr-only" htmlFor="sg-filter">
              Lọc sinh viên
            </label>
            <select
              id="sg-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas px-3 py-2 text-xs text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              <option value="ALL">Tất cả</option>
              <option value="NEEDS_GRADING">Cần chấm</option>
              <option value="GRADED">Đã chấm</option>
              <option value="REVIEW">Có cảnh báo cần rà soát</option>
            </select>

            <div className="flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-1">
              <Button
                variant="secondary"
                size="sm"
                disabled={selectedIndex <= 0}
                onClick={() => changeBy(-1)}
                aria-label="Sinh viên trước"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <select
                aria-label="Chọn sinh viên"
                value={selectedId || ""}
                onChange={(e) => navigateTo(e.target.value)}
                className="max-w-48 bg-transparent px-2 text-xs font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] rounded-[var(--radius-sm)]"
              >
                {selectedId &&
                  !visibleSubmissions.some((item) => item.id === selectedId) &&
                  submissions
                    .filter((item) => item.id === selectedId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.student_name} · v{item.version}
                      </option>
                    ))}
                {visibleSubmissions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.student_name} · v{item.version}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="sm"
                disabled={
                  selectedIndex < 0 || selectedIndex >= visibleSubmissions.length - 1
                }
                onClick={() => changeBy(1)}
                aria-label="Sinh viên tiếp theo"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <Badge variant="neutral">
              <span className="font-mono tabular-nums">
                Đã chấm {gradedCount}/{submissions.length}
              </span>
            </Badge>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1800px] px-3 py-4 sm:px-6">
        {/* Active Student Context Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas px-4 py-2.5 text-xs shadow-xs">
          <div className="flex min-w-0 items-center gap-2 text-ink">
            <UserRound className="h-4 w-4 text-sky-link shrink-0" aria-hidden="true" />
            <span className="truncate font-semibold">
              {detail?.student_name || "Chọn sinh viên"}
            </span>
            {detail && (
              <span className="text-ink-secondary font-mono tabular-nums">
                {detail.assignment_title} · v{detail.version}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-ink-secondary">
            <span>
              <Keyboard className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              J/K chuyển sinh viên
            </span>
            {dirty && (
              <span className="font-semibold text-semantic-warning font-mono tabular-nums">
                Bản nháp cục bộ chưa lưu
                {draftSavedAt
                  ? ` · tự lưu ${new Date(draftSavedAt).toLocaleTimeString("vi-VN")}`
                  : ""}
              </span>
            )}
            <span className="font-mono tabular-nums">
              {detail?.is_late
                ? `Nộp trễ · phạt ${detail.late_penalty_applied}`
                : "Đúng hạn"}
            </span>
          </div>
        </div>

        {gradebookLocked && (
          <div
            role="status"
            className="mb-3 flex items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-4 py-3 text-xs font-semibold text-semantic-warning"
          >
            <LockKeyhole className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Sổ điểm đã niêm phong. Điểm và nhận xét chỉ đọc cho tới khi có yêu cầu mở
              khóa được phê duyệt.
            </span>
          </div>
        )}

        {detail?.group_beneficiary_snapshot?.length ? (
          <section
            aria-label="Thành viên nhận điểm nhóm"
            className="mb-3 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-sky-mist px-4 py-3"
          >
            <h2 className="font-display text-xs font-bold text-ink">
              Bài nộp nhóm · một điểm chung cho {detail.group_beneficiary_snapshot.length}{" "}
              thành viên
            </h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {detail.group_beneficiary_snapshot.map((member) => (
                <span
                  key={member.student_id}
                  className="rounded-pill border border-[var(--border-sky)] bg-canvas px-2.5 py-0.5 text-xs font-medium text-ink"
                >
                  {member.student_name}
                  {member.role ? ` · ${member.role}` : ""}
                </span>
              ))}
            </div>
            <p className="mt-2 text-xs text-ink-secondary">
              Điểm chính thức được đồng bộ cho toàn bộ danh sách thành viên đã chụp tại
              thời điểm nộp.
            </p>
          </section>
        ) : null}

        {staleDraft && detail && (
          <div
            role="alert"
            className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-4 py-3 text-xs text-ink"
          >
            <span>
              Bản nháp trên thiết bị này được tạo trước lần lưu điểm chính thức gần nhất (
              <span className="font-mono tabular-nums">
                {new Date(staleDraft.savedAt).toLocaleString("vi-VN")}
              </span>
              ).
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setScore(staleDraft.score);
                  setFeedback(staleDraft.feedback);
                  setRubricScores(staleDraft.rubricScores);
                  setDirty(true);
                  setDraftSavedAt(staleDraft.savedAt);
                  setStaleDraft(null);
                }}
              >
                Xem và dùng lại bản nháp
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  localStorage.removeItem(draftKey(detail.submission_id));
                  setStaleDraft(null);
                }}
              >
                Bỏ bản nháp cũ
              </Button>
            </div>
          </div>
        )}

        {/* Mobile Column Switcher */}
        <nav
          aria-label="Các cột chấm bài"
          className="mb-3 grid grid-cols-2 gap-1 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-1 xl:hidden"
        >
          {([1, 2] as const).map((column) => (
            <button
              key={column}
              type="button"
              aria-pressed={mobilePanel === column}
              onClick={() => setMobilePanel(column)}
              className={clsx(
                "rounded-[var(--radius-md)] px-2 py-2 text-xs font-semibold transition-colors",
                mobilePanel === column
                  ? "bg-navy text-navy-on"
                  : "text-ink-secondary hover:bg-sky-whisper"
              )}
            >
              {column === 1 ? "Bài nộp" : "Minh chứng & Chấm điểm"}
            </button>
          ))}
        </nav>

        {!detail ? (
          <div className="rounded-[var(--radius-xl)] border border-dashed border-[var(--border-default)] bg-canvas p-14 text-center text-sm text-ink-secondary">
            {submissions.length
              ? "Chọn một bài nộp để bắt đầu chấm."
              : "Chưa có bài nộp nào."}
          </div>
        ) : (
          <div
            className={clsx(
              "grid grid-cols-1 items-start gap-3 xl:grid-cols-2",
              leftCollapsed && !rightCollapsed && "xl:grid-cols-[52px_minmax(0,1fr)]",
              !leftCollapsed && rightCollapsed && "xl:grid-cols-[minmax(0,1fr)_52px]"
            )}
          >
            {/* Left Pane: Submission Artifacts & Preview */}
            <section
              className={clsx(
                "min-w-0 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-4 shadow-xs xl:sticky xl:top-24 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto scroll-contain",
                mobilePanel !== 1 && "hidden xl:block",
                leftCollapsed && "xl:p-2"
              )}
            >
              {leftCollapsed ? (
                <button
                  type="button"
                  onClick={() => setLeftCollapsed(false)}
                  aria-label="Mở rộng cột bài nộp"
                  title="Mở rộng cột bài nộp"
                  className="hidden w-full justify-center rounded-[var(--radius-md)] p-2 text-ink hover:bg-sky-mist transition-colors xl:flex"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-bold text-ink">
                        1 · Bài nộp
                      </h2>
                      <p className="text-xs text-ink-secondary">
                        Artifact snapshot và khai báo AI
                      </p>
                    </div>
                    <Badge variant="neutral">
                      <span className="font-mono tabular-nums">{artifacts.length} tệp</span>
                    </Badge>
                  </div>

                  <div className="mb-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-2.5">
                      <span className="text-ink-secondary">Tự thực hiện</span>
                      <strong className="mt-1 block font-mono tabular-nums text-sm text-ink">
                        {detail.self_contribution_pct}%
                      </strong>
                    </div>
                    <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-sky-whisper p-2.5">
                      <span className="text-ink-secondary">Commit</span>
                      <strong
                        className="mt-1 block truncate font-mono text-xs text-ink"
                        translate="no"
                      >
                        {detail.git_repo_url
                          ? (detail.digest_metadata?.commit_sha as string) || "snapshot"
                          : "Tệp tải lên"}
                      </strong>
                    </div>
                  </div>

                  <div className="mb-4 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-sky-mist p-3 text-xs">
                    <strong className="flex items-center gap-1.5 text-ink">
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-sky-link shrink-0"
                        aria-hidden="true"
                      />
                      Khai báo AI
                    </strong>
                    <p className="mt-1 text-ink font-medium">
                      {detail.ai_disclosure_data?.tools_used?.join(", ") ||
                        "Không khai báo công cụ"}
                    </p>
                    <p className="mt-1 line-clamp-3 text-ink-secondary leading-relaxed">
                      {detail.ai_disclosure_data?.usage_description ||
                        "Không có mô tả thêm."}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {artifacts.map((artifact) => (
                      <div
                        key={artifact.id}
                        className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedArtifact(artifact.id);
                            setPreview(null);
                            if (
                              artifact.artifact_type === "GIT_SNAPSHOT" ||
                              artifact.artifact_type === "LINK"
                            )
                              return;
                            if (artifact.paths.length)
                              void openArtifactPath(artifact, artifact.paths[0].path);
                            else if (artifact.can_preview)
                              void openArtifactPath(artifact);
                          }}
                          className={clsx(
                            "flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-semibold transition-colors",
                            selectedArtifact === artifact.id
                              ? "bg-sky-mist text-ink"
                              : "bg-canvas text-ink hover:bg-sky-whisper"
                          )}
                        >
                          <FileText
                            className="h-4 w-4 shrink-0 text-sky-link"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 flex-1 truncate">
                            {artifact.original_name || "Tệp bài nộp"}
                          </span>
                          <span className="font-mono tabular-nums text-xs text-ink-secondary">
                            {artifact.size_bytes
                              ? `${(artifact.size_bytes / 1024).toFixed(0)} KB`
                              : artifact.artifact_type}
                          </span>
                        </button>

                        {artifact.artifact_type !== "GIT_SNAPSHOT" &&
                          artifact.artifact_type !== "LINK" &&
                          artifact.paths.length > 0 && (
                            <div className="max-h-64 overflow-auto border-t border-[var(--border-subtle)] bg-canvas p-2">
                              {((trees[artifact.id] as TreeNode[]) || []).map((node) => (
                                <TreeItem
                                  key={node.path}
                                  node={node}
                                  depth={0}
                                  selectedPath={preview?.path || ""}
                                  onSelect={(path) =>
                                    void openArtifactPath(artifact, path)
                                  }
                                />
                              ))}
                            </div>
                          )}

                        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-sky-whisper px-3 py-2">
                          {artifact.artifact_type === "GIT_SNAPSHOT" ||
                          artifact.artifact_type === "LINK" ? (
                            <span className="text-xs text-ink-secondary">
                              Liên kết bài nộp
                            </span>
                          ) : (
                            <span
                              className="truncate font-mono text-xs text-ink-secondary"
                              translate="no"
                            >
                              {artifact.sha256_checksum
                                ? `SHA-256 ${artifact.sha256_checksum.slice(0, 12)}`
                                : "Tệp đã lưu theo phiên bản nộp"}
                            </span>
                          )}
                          {artifact.artifact_type === "GIT_SNAPSHOT" ||
                          artifact.artifact_type === "LINK"
                            ? artifact.source_url && (
                                <a
                                  href={artifact.source_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-link hover:text-ink hover:underline"
                                >
                                  Mở liên kết
                                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              )
                            : (
                                <button
                                  type="button"
                                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-sky-link hover:text-ink hover:underline"
                                  onClick={() => void downloadArtifact(artifact)}
                                >
                                  <ArrowDownToLine
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  Tải gốc
                                </button>
                              )}
                        </div>
                      </div>
                    ))}
                    {artifacts.length === 0 && (
                      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] p-4 text-xs text-ink-secondary">
                        Không có artifact lưu trữ được để xem.{" "}
                        {detail.file_url?.startsWith("http") && (
                          <a
                            href={detail.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-sky-link underline"
                          >
                            Mở liên kết bài nộp
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* File Preview Frame */}
                  <div className="mt-3 min-h-52 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-navy">
                    <div className="flex items-center justify-between border-b border-sky-cerulean/20 px-3 py-2 text-xs text-sky-ice">
                      <span className="flex min-w-0 items-center gap-1.5 truncate font-mono">
                        <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {preview?.path || "Chọn file văn bản để xem trước"}
                      </span>
                      {fileLoading && (
                        <LoaderCircle
                          className="h-3.5 w-3.5 animate-spin shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    {preview?.content_base64 ? (
                      <iframe
                        title={`Xem trước ${preview.path}`}
                        className="h-[520px] w-full bg-canvas"
                        src={`data:${preview.media_type};base64,${preview.content_base64}`}
                      />
                    ) : preview?.content ? (
                      <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap bg-canvas p-4 font-mono text-xs leading-relaxed text-ink">
                        <code>{preview.content}</code>
                      </pre>
                    ) : (
                      <p className="p-5 text-xs text-sky-ice/80">
                        Chọn PDF, DOCX, ảnh hoặc tệp văn bản để xem trước. Tệp không hỗ trợ
                        vẫn có thể tải về.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setLeftCollapsed(true)}
                    aria-label="Thu gọn cột bài nộp"
                    title="Thu gọn cột bài nộp"
                    className="mt-3 hidden items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-sky-mist hover:text-ink transition-colors xl:inline-flex"
                  >
                    <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                    Thu cột bài nộp
                  </button>
                </>
              )}
            </section>

            {/* Right Pane: Viva Evidence & Grading */}
            <section
              className={clsx(
                "min-w-0 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas p-4 shadow-xs xl:sticky xl:top-24 xl:max-h-[calc(100vh-7.5rem)] xl:overflow-y-auto scroll-contain",
                mobilePanel !== 2 && "hidden xl:block",
                rightCollapsed && "xl:p-2"
              )}
            >
              {rightCollapsed ? (
                <button
                  type="button"
                  onClick={() => setRightCollapsed(false)}
                  aria-label="Mở rộng cột Viva và chấm điểm"
                  title="Mở rộng cột Viva và chấm điểm"
                  className="hidden w-full justify-center rounded-[var(--radius-md)] p-2 text-ink hover:bg-sky-mist transition-colors xl:flex"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div
                      className="inline-flex rounded-[var(--radius-md)] bg-sky-mist p-1"
                      role="tablist"
                      aria-label="Nội dung giảng viên"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={rightTab === "VIVA"}
                        onClick={() => setRightTab("VIVA")}
                        className={clsx(
                          "rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors",
                          rightTab === "VIVA"
                            ? "bg-canvas text-ink shadow-xs"
                            : "text-ink-secondary hover:text-ink"
                        )}
                      >
                        Minh chứng &amp; Viva
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={rightTab === "GRADE"}
                        onClick={() => setRightTab("GRADE")}
                        className={clsx(
                          "rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors",
                          rightTab === "GRADE"
                            ? "bg-canvas text-ink shadow-xs"
                            : "text-ink-secondary hover:text-ink"
                        )}
                      >
                        Chấm điểm
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRightCollapsed(true)}
                      aria-label="Thu gọn cột Viva và chấm điểm"
                      title="Thu gọn cột Viva và chấm điểm"
                      className="hidden items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-sky-mist hover:text-ink transition-colors xl:inline-flex"
                    >
                      <PanelRightClose className="h-4 w-4" aria-hidden="true" />
                      Thu cột
                    </button>
                  </div>

                  {/* Tab 1: Evidence & Viva */}
                  <div
                    role="tabpanel"
                    hidden={rightTab !== "VIVA"}
                    className="space-y-3"
                  >
                    <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-canvas p-4">
                      <h2 className="font-display text-sm font-bold text-ink">
                        2 · Minh chứng &amp; Viva
                      </h2>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Transcript đã niêm phong nếu có
                      </p>

                      {detail.ai_digest_summary ? (
                        <div className="prose prose-sm mt-3 max-h-64 overflow-auto rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-sky-whisper p-3 text-xs">
                          <MarkdownRenderer content={detail.ai_digest_summary} />
                        </div>
                      ) : (
                        <div className="mt-3 rounded-[var(--radius-md)] border border-dashed border-[var(--border-default)] p-3 text-xs text-ink-secondary">
                          Chưa có tóm tắt AI cho phiên này.
                        </div>
                      )}

                      {detail.viva_status &&
                        detail.viva_status !== "COMPLETED" &&
                        detail.viva_status !== "TIMEOUT" && (
                          <div className="mt-3 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-semantic-warning-bg p-3 text-xs text-semantic-warning">
                            Sinh viên chưa hoàn thành phiên Viva. Có thể chấm bài nhưng
                            cần cân nhắc trạng thái thẩm định.
                          </div>
                        )}

                      {(detail.viva_status === "COMPLETED" ||
                        detail.viva_status === "TIMEOUT") && (
                        <div className="mt-3 space-y-2">
                          {detail.questions.map((question) => (
                            <article
                              key={question.id}
                              className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] p-3 bg-canvas"
                            >
                              <div className="font-mono text-xs font-semibold uppercase tracking-wide text-sky-link">
                                Câu {question.question_index} · {question.category}
                              </div>
                              <p className="mt-1 text-xs font-semibold leading-relaxed text-ink">
                                {question.question_text}
                              </p>
                              <p className="mt-2 whitespace-pre-wrap rounded-[var(--radius-sm)] bg-sky-whisper p-2.5 text-xs leading-relaxed text-ink">
                                {detail.answers[question.id]?.answer_text ||
                                  "Chưa có câu trả lời."}
                              </p>
                              <div className="mt-1.5 flex gap-3 font-mono tabular-nums text-xs text-ink-secondary">
                                <span>
                                  {detail.answers[question.id]?.time_spent_seconds ?? "—"}{" "}
                                  giây
                                </span>
                                {detail.answers[question.id]?.auto_saved_on_timeout && (
                                  <span>Tự lưu khi hết giờ</span>
                                )}
                              </div>
                            </article>
                          ))}
                        </div>
                      )}

                      {detail.group_viva_members?.length ? (
                        <div className="mt-4 space-y-2.5">
                          <h3 className="font-display text-xs font-bold text-ink">
                            Viva riêng theo từng thành viên
                          </h3>
                          {detail.group_viva_members.map((member) => (
                            <details
                              key={member.student_id}
                              className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas p-3"
                            >
                              <summary className="cursor-pointer text-xs font-semibold text-ink">
                                {member.student_name} · {member.status} ·{" "}
                                <span className="font-mono tabular-nums">
                                  {member.questions.length}/{member.question_count}
                                </span>{" "}
                                câu{member.evidence_checksum ? " · đã niêm phong" : ""}
                              </summary>
                              <div className="mt-3 space-y-2">
                                {(member.provider_model || member.prompt_version) && (
                                  <p className="font-mono text-xs text-ink-secondary">
                                    Model {member.provider_model || "không cung cấp"} ·
                                    prompt {member.prompt_version || "không cung cấp"}
                                  </p>
                                )}
                                {member.questions.map((question) => (
                                  <article
                                    key={question.id}
                                    className="rounded-[var(--radius-sm)] bg-sky-whisper p-2.5"
                                  >
                                    <p className="text-xs font-semibold text-ink">
                                      Câu {question.question_index}:{" "}
                                      {question.question_text}
                                    </p>
                                    <p className="mt-1 whitespace-pre-wrap text-xs text-ink-secondary leading-relaxed">
                                      {member.answers[question.id]?.answer_text ||
                                        "Chưa có câu trả lời."}
                                    </p>
                                  </article>
                                ))}
                              </div>
                            </details>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-canvas p-4">
                      <div className="flex items-center gap-2">
                        <AlertTriangle
                          className={
                            detail.violation_logs.length
                              ? "h-4 w-4 text-semantic-warning"
                              : "h-4 w-4 text-semantic-success"
                          }
                          aria-hidden="true"
                        />
                        <h3 className="font-display text-sm font-bold text-ink">
                          Rà soát liêm chính
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
                        {detail.violation_logs.length
                          ? `${detail.violation_logs.length} sự kiện được ghi nhận. Đây là tín hiệu rà soát, không tự kết luận vi phạm.`
                          : "Không ghi nhận sự kiện rời màn hình/dán."}
                      </p>
                      <div className="mt-3 space-y-1.5">
                        {detail.violation_logs.map((log, index) => (
                          <div
                            key={`${log.type}-${index}`}
                            className="flex justify-between rounded-[var(--radius-sm)] border border-[var(--status-warning-border)] bg-semantic-warning-bg px-2.5 py-2 text-xs text-semantic-warning"
                          >
                            <span className="font-semibold">{log.type}</span>
                            <span className="font-mono tabular-nums">
                              {log.timestamp
                                ? new Date(log.timestamp).toLocaleString("vi-VN")
                                : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Tab 2: Grading & Feedback */}
                  <div role="tabpanel" hidden={rightTab !== "GRADE"}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-sm font-bold text-ink">
                          3 · Chấm điểm &amp; phản hồi
                        </h2>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          Rubric v{rubric?.version ?? detail.version} ·{" "}
                          {detail.is_late
                            ? `đã trừ ${detail.late_penalty_applied} khi lưu`
                            : "không có phạt trễ"}
                        </p>
                      </div>
                      <Badge variant="info">
                        <span className="font-mono tabular-nums">
                          Tổng {score || "—"}
                        </span>
                      </Badge>
                    </div>

                    <div className="mt-3">
                      <AIRubricProposalPanel
                        submissionId={detail.submission_id}
                        vivaRequired={detail.is_viva_required}
                        vivaStatus={detail.viva_status}
                        onOfficialGradeUpdated={(officialScore, acceptedScores) => {
                          if (officialScore === null) return;
                          setScore(
                            String(
                              officialScore + Number(detail.late_penalty_applied || 0)
                            )
                          );
                          setRubricScores((current) => ({
                            ...current,
                            ...Object.fromEntries(
                              Object.entries(acceptedScores).map(([key, value]) => [
                                key,
                                String(value),
                              ])
                            ),
                          }));
                          setDirty(true);
                        }}
                      />
                    </div>

                    {rubric?.exists && rubric.criteria.length > 0 ? (
                      <div className="mt-4 space-y-3">
                        {rubric.criteria.map((criterion) => (
                          <div
                            key={criterion.id}
                            className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h3 className="text-xs font-semibold text-ink">
                                  {criterion.title}
                                </h3>
                                {criterion.description && (
                                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                                    {criterion.description}
                                  </p>
                                )}
                              </div>
                              <span className="whitespace-nowrap font-mono tabular-nums text-xs font-semibold text-ink-secondary">
                                / {criterion.max_points}
                              </span>
                            </div>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {criterion.rating_levels.map((level) => (
                                <button
                                  type="button"
                                  key={level.level}
                                  disabled={gradebookLocked}
                                  onClick={() =>
                                    updateRubricScore(criterion.id, String(level.points))
                                  }
                                  aria-pressed={
                                    rubricScores[criterion.id] === String(level.points)
                                  }
                                  className={clsx(
                                    "rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-left text-xs transition-colors",
                                    rubricScores[criterion.id] === String(level.points)
                                      ? "border-sky-link bg-sky-ice text-ink font-semibold"
                                      : "border-[var(--border-default)] bg-canvas text-ink-secondary hover:border-sky-cerulean hover:bg-sky-whisper"
                                  )}
                                >
                                  <span className="font-mono tabular-nums">
                                    {level.label || level.level} · {level.points}
                                  </span>
                                </button>
                              ))}
                            </div>
                            <label className="mt-2 block text-xs font-medium text-ink-secondary">
                              Điểm tiêu chí
                              <input
                                type="number"
                                min="0"
                                max={criterion.max_points}
                                disabled={gradebookLocked}
                                step="0.1"
                                value={rubricScores[criterion.id] || ""}
                                onChange={(e) =>
                                  updateRubricScore(criterion.id, e.target.value)
                                }
                                className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-canvas px-2.5 py-2 font-mono tabular-nums text-xs text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-4 rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-semantic-warning-bg p-3 text-xs text-semantic-warning">
                        Bài tập chưa có rubric; dùng điểm tổng và phản hồi thủ công.
                      </div>
                    )}

                    <label className="mt-4 block text-xs font-semibold text-ink">
                      Điểm tổng chính thức (trước phạt trễ)
                      <input
                        type="number"
                        min="0"
                        max={detail.max_points}
                        disabled={gradebookLocked}
                        step="0.1"
                        value={score}
                        onChange={(e) => {
                          setScore(e.target.value);
                          setDirty(true);
                        }}
                        className="mt-1 w-full rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas px-3 py-2.5 font-mono tabular-nums text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                      />
                    </label>

                    <label className="mt-3 block text-xs font-semibold text-ink">
                      Nhận xét giảng viên
                      <textarea
                        rows={5}
                        disabled={gradebookLocked}
                        value={feedback}
                        onChange={(e) => {
                          setFeedback(e.target.value);
                          setDirty(true);
                        }}
                        maxLength={4000}
                        className="mt-1 w-full resize-y rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas px-3 py-2.5 text-xs leading-relaxed text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                        placeholder="Nhận xét cụ thể về điểm mạnh và nội dung cần cải thiện…"
                      />
                    </label>

                    <div className="mt-4 flex flex-wrap justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!dirty || saving || gradebookLocked}
                        onClick={() => {
                          if (detail) {
                            localStorage.removeItem(draftKey(detail.submission_id));
                            void loadSubmission(detail.submission_id);
                          }
                        }}
                      >
                        Bỏ bản nháp
                      </Button>
                      <Button
                        variant="navy"
                        size="sm"
                        loading={saving}
                        disabled={gradebookLocked}
                        leftIcon={<Save className="h-3.5 w-3.5" />}
                        onClick={() => void saveGrade(false)}
                      >
                        Lưu điểm
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        loading={saving}
                        disabled={gradebookLocked}
                        leftIcon={<Save className="h-3.5 w-3.5" />}
                        onClick={() => void saveGrade(true)}
                      >
                        Lưu &amp; tiếp
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      <Modal
        isOpen={Boolean(pendingSubmissionId)}
        title="Có thay đổi chưa lưu"
        subtitle={
          pendingTarget
            ? `Bài hiện tại: ${detail?.student_name} · Sẽ chuyển sang: ${pendingTarget.student_name}`
            : ""
        }
        onClose={() => setPendingSubmissionId(null)}
        strict
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void doPendingNavigation(false)}
            >
              Bỏ qua thay đổi
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPendingSubmissionId(null)}
            >
              Ở lại
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void doPendingNavigation(true)}
            >
              Lưu và chuyển
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-secondary">
          Điểm hoặc nhận xét đã thay đổi. Lưu trước khi chuyển sinh viên để tránh mất dữ
          liệu.
        </p>
      </Modal>
    </main>
  );
};

const TreeItem: React.FC<{
  node: TreeNode;
  depth: number;
  selectedPath: string;
  onSelect: (path: string) => void;
}> = ({ node, depth, selectedPath, onSelect }) => (
  <>
    <button
      type="button"
      onClick={() => !node.isDir && onSelect(node.path)}
      disabled={node.isDir}
      className={clsx(
        "flex w-full items-center gap-1.5 rounded-[var(--radius-sm)] py-1 text-left font-mono text-xs transition-colors",
        node.isDir
          ? "cursor-default font-semibold text-ink-secondary"
          : "text-ink hover:bg-sky-mist hover:text-sky-link",
        selectedPath === node.path && "bg-sky-mist font-semibold text-sky-link"
      )}
      style={{ paddingLeft: `${8 + depth * 14}px` }}
    >
      {node.isDir ? (
        <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">{node.name}</span>
    </button>
    {node.children.map((child) => (
      <TreeItem
        key={child.path}
        node={child}
        depth={depth + 1}
        selectedPath={selectedPath}
        onSelect={onSelect}
      />
    ))}
  </>
);
