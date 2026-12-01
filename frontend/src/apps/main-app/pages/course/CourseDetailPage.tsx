// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  FileCheck,
  FolderGit2,
  Lock,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { RichTextEditor } from "../../../../components/editors/RichTextEditor";
import {
  AISurface,
  Badge,
  Button,
  EmptyState,
  Skeleton,
  type BadgeVariant,
} from "../../../../components/ui";
import { assessmentService } from "../../../../services/assessmentService";
import { examinationService } from "../../../../services/examinationService";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { AssignmentSummaryItem } from "../../../../types/assessment";
import type {
  QuestionBankResponse,
  QuestionResponse,
  QuizSummaryResponse,
} from "../../../../types/examination";
import type { CourseDetail, CourseStatus, LOResponse } from "../../../../types/course";
import { BloomBadge } from "../../components/BloomBadge";
import { ConfirmModal } from "../../components/ConfirmModal";
import { FormField } from "../../components/FormField";
import { RoleBadge } from "../../components/RoleBadge";
import { showToast } from "../../components/Toast";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { AssignmentFormModal } from "../assessment/AssignmentFormModal";
import { CreateQuizMatrixModal } from "../examination/CreateQuizMatrixModal";
import { QuizAttemptReviewModal } from "../examination/QuizAttemptReviewModal";
import { QuizSecuritySettingsModal } from "../examination/QuizSecuritySettingsModal";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { LoFormModal } from "./LoFormModal";
import { StudentRosterPage } from "./StudentRosterPage";

type DetailTab = "overview" | "assignments" | "roster";
type ReadingMeasure = "60ch" | "70ch" | "80ch";

const MEASURE_CLASS: Record<ReadingMeasure, string> = {
  "60ch": "max-w-[60ch]",
  "70ch": "max-w-[70ch]",
  "80ch": "max-w-[80ch]",
};

const STATUS_BADGE: Record<CourseStatus, { label: string; variant: BadgeVariant }> = {
  UNPUBLISHED: { label: "Bản nháp", variant: "neutral" },
  PUBLISHED: { label: "Đang mở", variant: "success" },
  ENROLLMENT_CLOSED: { label: "Đóng ghi danh", variant: "warning" },
  ARCHIVED: { label: "Đã lưu trữ (Chỉ đọc)", variant: "neutral" },
};

const PAPER_INPUT_CLASS =
  "w-full min-h-[44px] rounded-[var(--radius-sm)] border border-[var(--color-border-control)] bg-[var(--color-paper-white)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/30 focus:border-[var(--color-focus)] disabled:bg-[var(--color-warm-sand)]/50 disabled:text-[var(--color-muted-ink)]";

export const CourseDetailPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const me = useAuthStore((s) => s.me);
  const setActiveCourse = useCourseContextStore((s) => s.setActiveCourse);

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [assignments, setAssignments] = useState<AssignmentSummaryItem[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummaryResponse[]>([]);
  const [banks, setBanks] = useState<QuestionBankResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [hubFilter, setHubFilter] = useState<"ALL" | "ASSIGNMENT" | "QUIZ">("ALL");
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [reviewingQuiz, setReviewingQuiz] = useState<QuizSummaryResponse | null>(null);
  const [securityQuiz, setSecurityQuiz] = useState<QuizSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Reading environment preferences per EXPERIENCE.md §6.2
  const [readingMeasure, setReadingMeasure] = useState<ReadingMeasure>("70ch");
  const [aiPanelOpen, setAiPanelOpen] = useState(false);

  // Derive initial tab from pathname (e.g. /courses/:courseId/assignments) or ?tab= query
  const resolveTabFromUrl = (): DetailTab => {
    if (location.pathname.endsWith("/assignments")) return "assignments";
    if (location.pathname.endsWith("/roster")) return "roster";
    const tabParam = searchParams.get("tab");
    if (tabParam === "assignments" || tabParam === "roster") return tabParam;
    return "overview";
  };

  const [activeTab, setActiveTabState] = useState<DetailTab>(resolveTabFromUrl);

  useEffect(() => {
    setActiveTabState(resolveTabFromUrl());
  }, [location.pathname, searchParams]);

  // Syllabus state
  const [name, setName] = useState("");
  const [credits, setCredits] = useState(3);
  const [syllabusHtml, setSyllabusHtml] = useState("");
  const [savingSyllabus, setSavingSyllabus] = useState(false);

  // Modals state
  const [importTplOpen, setImportTplOpen] = useState(false);
  const [loModalOpen, setLoModalOpen] = useState(false);
  const [editingLo, setEditingLo] = useState<LOResponse | null>(null);
  const [deletingLo, setDeletingLo] = useState<LOResponse | null>(null);
  const [deletingLoLoading, setDeletingLoLoading] = useState(false);
  const [reordering, setReordering] = useState(false);

  const [pendingStatusTarget, setPendingStatusTarget] = useState<CourseStatus | null>(null);
  const [transitioningStatus, setTransitioningStatus] = useState(false);
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [publishingAssignmentId, setPublishingAssignmentId] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const detail = await courseService.getCourseDetail(courseId);
      setCourse(detail);
      setName(detail.name);
      setCredits(detail.credits);
      setSyllabusHtml(detail.syllabus_text ?? "");
      setActiveCourse({
        courseId: detail.id,
        role: detail.my_role ?? null,
        courseName: detail.name,
      });
      assessmentService
        .listCourseAssignments(courseId)
        .then((items) => setAssignments(items))
        .catch(() => setAssignments([]));
      examinationService.listQuizzes(courseId).then(setQuizzes).catch(() => setQuizzes([]));

      // Question Banks & Questions are only accessible to instructors and TA/admin
      const isTeacher =
        detail.my_role === "INSTRUCTOR" ||
        detail.my_role === "TA" ||
        me?.system_role === "ADMIN";

      if (isTeacher) {
        examinationService.listQuestionBanks(courseId).then(setBanks).catch(() => setBanks([]));
        examinationService.listQuestions(courseId).then(setQuestions).catch(() => setQuestions([]));
      } else {
        setBanks([]);
        setQuestions([]);
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải chi tiết môn học."
      );
    } finally {
      setLoading(false);
    }
  }, [courseId, setActiveCourse, me?.system_role]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const isInstructor =
    course?.my_role === "INSTRUCTOR" || me?.system_role === "ADMIN";
  const isArchived = course?.status === "ARCHIVED";
  const canEdit = isInstructor && !isArchived;

  const handleSaveSyllabus = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!course || !canEdit) return;
    if (name.trim().length < 3) {
      showToast("error", "Tên môn học phải có ít nhất 3 ký tự.");
      return;
    }

    setSavingSyllabus(true);
    try {
      const updated = await courseService.updateSyllabus(course.id, {
        name: name.trim(),
        credits,
        syllabus_text: syllabusHtml,
      });
      setCourse(updated);
      showToast("success", "Đã lưu đề cương môn học thành công!");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể lưu đề cương môn học."
      );
    } finally {
      setSavingSyllabus(false);
    }
  };

  const handleStatusTransition = async () => {
    if (!course || !pendingStatusTarget) return;
    setTransitioningStatus(true);
    try {
      const updated = await courseService.transitionStatus(course.id, pendingStatusTarget);
      setCourse(updated);
      showToast("success", "Đã cập nhật trạng thái môn học.");
      setPendingStatusTarget(null);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể chuyển trạng thái môn học."
      );
    } finally {
      setTransitioningStatus(false);
    }
  };

  const handleDeleteLo = async () => {
    if (!course || !deletingLo) return;
    setDeletingLoLoading(true);
    try {
      await courseService.deleteLearningObjective(course.id, deletingLo.id);
      showToast("success", `Đã xóa chuẩn đầu ra ${deletingLo.code}.`);
      setDeletingLo(null);
      await loadCourse();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xóa chuẩn đầu ra."
      );
    } finally {
      setDeletingLoLoading(false);
    }
  };

  const handleMoveLo = async (index: number, direction: -1 | 1) => {
    if (!course || reordering) return;
    const list = [...course.learning_objectives];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;

    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);

    setCourse({ ...course, learning_objectives: list });
    setReordering(true);
    try {
      await courseService.reorderLearningObjectives(
        course.id,
        list.map((lo) => lo.id)
      );
      showToast("success", "Đã cập nhật thứ tự chuẩn đầu ra.");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể thay đổi thứ tự chuẩn đầu ra."
      );
      await loadCourse();
    } finally {
      setReordering(false);
    }
  };

  const handlePublishAssignment = async (assignmentId: string) => {
    if (!canEdit || publishingAssignmentId) return;
    setPublishingAssignmentId(assignmentId);
    try {
      await assessmentService.publishAssignment(assignmentId);
      showToast("success", "Đã xuất bản bài tập cho sinh viên.");
      if (course) {
        const refreshed = await assessmentService.listCourseAssignments(course.id);
        setAssignments(refreshed);
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xuất bản bài tập."
      );
    } finally {
      setPublishingAssignmentId(null);
    }
  };

  const statusConfirmCopy: Record<CourseStatus, { title: string; desc: string }> = {
    PUBLISHED: {
      title: "Xuất bản môn học?",
      desc: "Môn học sẽ được mở và sinh viên có thể tham gia bằng mã lớp (yêu cầu có ít nhất 1 Chuẩn đầu ra).",
    },
    ENROLLMENT_CLOSED: {
      title: "Đóng ghi danh tự động?",
      desc: "Sinh viên sẽ không thể tự vào lớp bằng mã Join Code cho tới khi bạn mở lại.",
    },
    ARCHIVED: {
      title: "Lưu trữ môn học vĩnh viễn?",
      desc: "Sau khi lưu trữ, toàn bộ đề cương, chuẩn đầu ra và danh sách lớp sẽ chuyển sang chế độ chỉ đọc.",
    },
    UNPUBLISHED: {
      title: "Chuyển về bản nháp?",
      desc: "Môn học sẽ chuyển sang trạng thái bản nháp.",
    },
  };

  return (
    <CourseWorkspaceLayout
      course={course}
      activeSegment={
        activeTab === "assignments"
          ? "assignments"
          : activeTab === "roster"
          ? "roster"
          : "overview"
      }
    >
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-64 rounded-[var(--radius-md)]" />
          <Skeleton className="h-72 w-full rounded-[var(--radius-md)]" />
        </div>
      ) : !course ? (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] py-12 px-6 text-center">
          <EmptyState
            icon={<BookOpen className="h-6 w-6 text-[var(--color-cobalt)]" />}
            title="Không tìm thấy môn học"
            description="Không tìm thấy môn học yêu cầu hoặc bạn không có quyền truy cập."
          />
          <Link to="/courses" className="mt-4 inline-block">
            <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Quay lại danh sách môn học
            </Button>
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Course Metadata & Lifecycle Controls */}
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-paper-white)] px-2.5 py-0.5 font-mono text-xs font-medium text-[var(--color-ink)] tabular-nums">
                {course.course_code} · {course.section_code}
              </span>
              <span className="font-mono text-xs text-[var(--color-muted-ink)] tabular-nums">
                {course.semester} · {course.credits} tín chỉ
              </span>
              <RoleBadge role={course.my_role} />
              <Badge variant={STATUS_BADGE[course.status].variant}>
                {STATUS_BADGE[course.status].label}
              </Badge>
              {course.is_template && <Badge variant="citrus-lime">Môn mẫu</Badge>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEdit && !course.is_template && (
                <>
                  {course.status === "UNPUBLISHED" && (
                    <Button
                      variant="primary"
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                      onClick={() => setPendingStatusTarget("PUBLISHED")}
                    >
                      Xuất bản môn học
                    </Button>
                  )}
                  {course.status === "PUBLISHED" && (
                    <Button
                      variant="secondary"
                      leftIcon={<Lock className="h-4 w-4" />}
                      onClick={() => setPendingStatusTarget("ENROLLMENT_CLOSED")}
                    >
                      Đóng ghi danh
                    </Button>
                  )}
                  {course.status === "ENROLLMENT_CLOSED" && (
                    <Button
                      variant="secondary"
                      leftIcon={<Unlock className="h-4 w-4" />}
                      onClick={() => setPendingStatusTarget("PUBLISHED")}
                    >
                      Mở lại ghi danh
                    </Button>
                  )}
                  {(course.status === "PUBLISHED" ||
                    course.status === "ENROLLMENT_CLOSED") && (
                    <Button
                      variant="tertiary"
                      leftIcon={<Archive className="h-4 w-4" />}
                      onClick={() => setPendingStatusTarget("ARCHIVED")}
                    >
                      Lưu trữ môn
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>

          {canEdit && course.status === "UNPUBLISHED" && (
            <div className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-warning-border)] bg-[var(--color-warning-bg)] px-4 py-3 text-sm text-[var(--color-warning)] sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--color-ink)]">
                  Môn học đang ở trạng thái Nháp
                </p>
                <p className="text-xs text-[var(--color-warning)]">
                  Sinh viên chưa thể nhập mã lớp để tham gia. Sau khi thêm ít nhất 1 Chuẩn đầu ra (CLO), hãy bấm <strong>Xuất bản môn học</strong> để mở lớp.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {course.learning_objectives.length === 0 && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingLo(null);
                      setLoModalOpen(true);
                    }}
                  >
                    + Thêm CLO
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="primary"
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => setPendingStatusTarget("PUBLISHED")}
                >
                  Xuất bản ngay
                </Button>
              </div>
            </div>
          )}

          {/* Reading Environment: Syllabus & Learning Objectives (EXPERIENCE.md §6.2) */}
          {activeTab === "overview" && (
            <div
              className={`grid gap-6 items-start ${
                aiPanelOpen ? "xl:grid-cols-[minmax(0,1fr)_21rem]" : "grid-cols-1"
              }`}
            >
              <div className="min-w-0 space-y-8">
                {/* Dominant Reading Canvas */}
                <section
                  aria-label="Đề cương chi tiết môn học"
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-6 sm:p-8"
                >
                  <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-coral-text)]">
                        Không gian đọc hiểu
                      </p>
                      <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--color-ink)]">
                        Đề cương chi tiết môn học
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-muted-ink)]">
                        Thông tin học phần, số tín chỉ và nội dung đề cương giảng dạy
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Adjustable Reading Width per EXPERIENCE.md §6.2 (60 / 70 / 80ch) */}
                      <div
                        className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--color-border-control)] bg-[var(--color-paper)] p-0.5"
                        role="group"
                        aria-label="Độ rộng khung đọc"
                      >
                        {(["60ch", "70ch", "80ch"] as const).map((measure) => (
                          <button
                            key={measure}
                            type="button"
                            onClick={() => setReadingMeasure(measure)}
                            aria-pressed={readingMeasure === measure}
                            className={`rounded-[var(--radius-sm)] px-2.5 py-1 font-mono text-xs font-medium transition-colors ${
                              readingMeasure === measure
                                ? "bg-[var(--color-paper-white)] text-[var(--color-ink)] shadow-xs"
                                : "text-[var(--color-muted-ink)] hover:text-[var(--color-ink)]"
                            }`}
                          >
                            {measure}
                          </button>
                        ))}
                      </div>

                      {/* Collapsible Contextual AI Panel Toggle (closed by default) */}
                      <Button
                        variant={aiPanelOpen ? "primary" : "secondary"}
                        size="sm"
                        aria-expanded={aiPanelOpen}
                        leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                        onClick={() => setAiPanelOpen((prev) => !prev)}
                      >
                        {aiPanelOpen ? "Ẩn trợ lý AI" : "Trợ lý AI"}
                      </Button>

                      {canEdit && (
                        <Button
                          variant="secondary"
                          size="sm"
                          leftIcon={<Copy className="h-3.5 w-3.5" />}
                          onClick={() => setImportTplOpen(true)}
                        >
                          Nạp từ Môn mẫu
                        </Button>
                      )}
                    </div>
                  </div>

                  {canEdit ? (
                    <form
                      onSubmit={handleSaveSyllabus}
                      className={`mx-auto space-y-5 ${MEASURE_CLASS[readingMeasure]}`}
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                        <div className="sm:col-span-3">
                          <FormField label="Tên môn học" htmlFor="syllabus-name" required>
                            <input
                              id="syllabus-name"
                              type="text"
                              disabled={!canEdit}
                              value={name}
                              onChange={(e) => setName(e.target.value)}
                              className={PAPER_INPUT_CLASS}
                            />
                          </FormField>
                        </div>

                        <div className="sm:col-span-2">
                          <FormField label="Mã học phần" htmlFor="syllabus-course-code" required>
                            <input
                              id="syllabus-course-code"
                              type="text"
                              disabled
                              value={course.course_code}
                              className={`${PAPER_INPUT_CLASS} font-mono`}
                            />
                          </FormField>
                        </div>

                        <div className="sm:col-span-1">
                          <FormField label="Số tín chỉ" htmlFor="syllabus-credits" required>
                            <input
                              id="syllabus-credits"
                              type="number"
                              min={1}
                              max={6}
                              disabled={!canEdit}
                              value={credits}
                              onChange={(e) => setCredits(Number(e.target.value))}
                              className={`${PAPER_INPUT_CLASS} font-mono tabular-nums`}
                            />
                          </FormField>
                        </div>
                      </div>

                      <FormField label="Nội dung đề cương và mục tiêu môn học">
                        <RichTextEditor
                          value={syllabusHtml}
                          onChange={setSyllabusHtml}
                          readOnly={!canEdit}
                        />
                      </FormField>

                      <div className="flex justify-end pt-2">
                        <Button
                          type="submit"
                          variant="primary"
                          loading={savingSyllabus}
                          leftIcon={<Save className="h-4 w-4" />}
                        >
                          Lưu đề cương
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <article
                      className={`mx-auto space-y-5 text-base leading-relaxed text-[var(--color-ink)] ${MEASURE_CLASS[readingMeasure]}`}
                    >
                      <header className="space-y-1 border-b border-[var(--color-border)] pb-4">
                        <h3 className="font-display text-2xl font-semibold text-[var(--color-ink)]">
                          {course.name}
                        </h3>
                        <p className="font-mono text-xs text-[var(--color-muted-ink)] tabular-nums">
                          Mã học phần: {course.course_code} · {course.credits} tín chỉ · {course.semester}
                        </p>
                      </header>
                      <RichTextEditor
                        value={syllabusHtml}
                        onChange={setSyllabusHtml}
                        readOnly
                      />
                    </article>
                  )}
                </section>

                {/* Learning Objectives Section */}
                <section
                  aria-label="Danh mục Chuẩn đầu ra (LO)"
                  className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] overflow-hidden"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-[var(--color-border)] px-6 py-5 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">
                        Danh mục Chuẩn đầu ra (LO)
                      </h2>
                      <p className="mt-1 text-sm text-[var(--color-muted-ink)]">
                        Quản lý các chuẩn đầu ra học phần theo thang nhận thức Bloom
                      </p>
                    </div>

                    {canEdit && (
                      <Button
                        variant="primary"
                        leftIcon={<Plus className="h-4 w-4" />}
                        onClick={() => {
                          setEditingLo(null);
                          setLoModalOpen(true);
                        }}
                      >
                        Thêm chuẩn đầu ra
                      </Button>
                    )}
                  </div>

                  {course.learning_objectives.length === 0 ? (
                    <div className="p-10">
                      <EmptyState
                        icon={<Target className="h-6 w-6 text-[var(--color-coral-text)]" />}
                        title="Chưa có chuẩn đầu ra"
                        description="Môn học chưa có chuẩn đầu ra nào. Cần ít nhất 1 LO trước khi xuất bản."
                      />
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="border-b border-[var(--color-border)] bg-[var(--color-warm-sand)]/50 text-xs font-semibold text-[var(--color-muted-ink)]">
                            <th className="px-6 py-3">STT</th>
                            <th className="px-6 py-3">Mã LO</th>
                            <th className="px-6 py-3">Tên chuẩn đầu ra</th>
                            <th className="px-6 py-3">Mức Bloom</th>
                            <th className="px-6 py-3">Trọng số (%)</th>
                            {canEdit && <th className="px-6 py-3 text-right">Thao tác</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--color-border)] text-sm">
                          {course.learning_objectives.map((lo, idx) => (
                            <tr
                              key={lo.id}
                              className="transition-colors hover:bg-[var(--color-paper)]/60"
                            >
                              <td className="px-6 py-3.5 font-mono text-xs text-[var(--color-muted-ink)] tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="px-6 py-3.5 font-mono text-xs font-semibold text-[var(--color-ink)]">
                                {lo.code}
                              </td>
                              <td className="px-6 py-3.5 text-[var(--color-ink)]">
                                <p className="leading-relaxed">{lo.description}</p>
                                {lo.detail_description && (
                                  <p className="mt-0.5 text-xs text-[var(--color-muted-ink)]">
                                    {lo.detail_description}
                                  </p>
                                )}
                              </td>
                              <td className="px-6 py-3.5">
                                <BloomBadge level={lo.bloom_level} />
                              </td>
                              <td className="px-6 py-3.5 font-mono text-xs text-[var(--color-muted-ink)] tabular-nums">
                                {lo.weight_percent !== null && lo.weight_percent !== undefined
                                  ? `${lo.weight_percent}%`
                                  : "—"}
                              </td>
                              {canEdit && (
                                <td className="px-6 py-3.5 text-right">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      title="Di chuyển lên"
                                      aria-label="Di chuyển lên"
                                      disabled={idx === 0 || reordering}
                                      onClick={() => handleMoveLo(idx, -1)}
                                      className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-muted-ink)] hover:bg-[var(--color-warm-sand)] hover:text-[var(--color-ink)] disabled:opacity-30"
                                    >
                                      <ArrowUp className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Di chuyển xuống"
                                      aria-label="Di chuyển xuống"
                                      disabled={
                                        idx === course.learning_objectives.length - 1 ||
                                        reordering
                                      }
                                      onClick={() => handleMoveLo(idx, 1)}
                                      className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-muted-ink)] hover:bg-[var(--color-warm-sand)] hover:text-[var(--color-ink)] disabled:opacity-30"
                                    >
                                      <ArrowDown className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Chỉnh sửa"
                                      aria-label="Chỉnh sửa"
                                      onClick={() => {
                                        setEditingLo(lo);
                                        setLoModalOpen(true);
                                      }}
                                      className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-cobalt)] hover:bg-[var(--color-info-bg)]"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Xóa chuẩn đầu ra"
                                      aria-label="Xóa chuẩn đầu ra"
                                      onClick={() => setDeletingLo(lo)}
                                      className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Collapsible Contextual AI / Socratic Panel (closed by default per EXPERIENCE.md §6.2) */}
              {aiPanelOpen && (
                <aside aria-label="Trợ lý đọc hiểu AI" className="xl:sticky xl:top-20">
                  <AISurface
                    title="Gợi ý đọc hiểu & chuẩn đầu ra"
                    subtitle="Hỗ trợ ngữ cảnh"
                    label="AI"
                    evidence={
                      <span>
                        Tổng hợp từ đề cương và {course.learning_objectives.length} chuẩn đầu ra (LO) của học phần {course.course_code}.
                      </span>
                    }
                  >
                    <p>
                      Tập trung đối chiếu mục tiêu đề cương với từng chuẩn đầu ra để xác định mức độ nhận thức cần đạt trước khi làm bài tập.
                    </p>
                    {course.learning_objectives.length > 0 ? (
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {course.learning_objectives.slice(0, 4).map((lo) => (
                          <li key={lo.id} className="flex items-start gap-2">
                            <span className="font-mono font-semibold text-[var(--color-ai)] shrink-0">
                              {lo.code}
                            </span>
                            <span className="text-[var(--color-ink)] line-clamp-2">
                              {lo.description}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--color-muted-ink)]">
                        Học phần chưa có danh sách LO để gợi ý chi tiết.
                      </p>
                    )}
                  </AISurface>
                </aside>
              )}
            </div>
          )}

          {/* Assignments & Quizzes Tab */}
          {activeTab === "assignments" && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-muted-ink)] uppercase tracking-wider">
                      Tổng số mục
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)] text-[var(--color-ink)]">
                      <FolderGit2 className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--color-ink)] tabular-nums">
                    {assignments.length + quizzes.length}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted-ink)]">
                    {assignments.length} bài tập &middot; {quizzes.length} bài kiểm tra
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-coral-text)] uppercase tracking-wider">
                      Đang mở (Active)
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]">
                      <Clock className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--color-ink)] tabular-nums">
                    {
                      assignments.filter(
                        (a) => a.is_published && new Date(a.due_date) > new Date()
                      ).length
                    }
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-warning)]">
                    Chưa đến hạn nộp bài
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-ai)] uppercase tracking-wider">
                      Vấn đáp Viva AI
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-soft-lavender)] text-[var(--color-ai)]">
                      <ShieldCheck className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--color-ink)] tabular-nums">
                    {assignments.filter((a) => a.is_viva_required).length}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted-ink)]">
                    Bảo vệ liêm chính chống gian lận
                  </p>
                </div>

                <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-muted-ink)] uppercase tracking-wider">
                      Phiên bản bài nộp
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-info-bg)] text-[var(--color-cobalt)]">
                      <FileCheck className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--color-ink)] tabular-nums">
                    {assignments.reduce((sum, a) => sum + (a.submission_count || 0), 0)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--color-muted-ink)]">
                    Đã nộp trên toàn khóa
                  </p>
                </div>
              </div>

              {/* Main Content Panel */}
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-6 sm:p-7 space-y-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">
                      Bảng Điều Khiển Bài Tập &amp; Đồ Án Lớn
                    </h2>
                    <p className="text-sm text-[var(--color-muted-ink)] mt-1">
                      Phân chia bài tập cá nhân, đồ án môn học nhóm có mốc tiến độ và bài kiểm tra trắc nghiệm
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        variant="secondary"
                        leftIcon={<ClipboardCheck className="h-4 w-4" />}
                        onClick={() => setQuizModalOpen(true)}
                      >
                        Tạo bài kiểm tra
                      </Button>
                      <Button
                        variant="primary"
                        leftIcon={<Plus className="h-4 w-4" />}
                        onClick={() => setAssignmentModalOpen(true)}
                      >
                        Tạo bài tập / Đồ án
                      </Button>
                    </div>
                  )}
                </div>

                {/* Sub Tab Navigation */}
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: "ALL", label: `Tất cả (${assignments.length + quizzes.length})` },
                      { id: "ASSIGNMENT", label: `Bài tập / Đồ án (${assignments.length})` },
                      { id: "QUIZ", label: `Kiểm tra / Thi (${quizzes.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setHubFilter(tab.id)}
                      className={`rounded-[var(--radius-full)] px-4 py-2 font-semibold text-sm transition-colors border ${
                        hubFilter === tab.id
                          ? "bg-[var(--color-ink)] text-[var(--color-paper-white)] border-[var(--color-ink)]"
                          : "bg-[var(--color-paper)] text-[var(--color-muted-ink)] border-[var(--color-border)] hover:bg-[var(--color-warm-sand)] hover:text-[var(--color-ink)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {assignments.length === 0 && quizzes.length === 0 ? (
                  <div className="py-10">
                    <EmptyState
                      icon={<FolderGit2 className="h-8 w-8 text-[var(--color-cobalt)]" />}
                      title="Chưa có bài tập hoặc bài kiểm tra"
                      description="Chưa có bài tập hoặc bài kiểm tra nào trong môn học này."
                    />
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {/* Filtered Assignments */}
                    {(hubFilter === "ALL" || hubFilter === "ASSIGNMENT") &&
                      assignments.map((item) => {
                        const isDraft = item.is_published === false;
                        const isGroup = Boolean(item.submission_count !== undefined);
                        return (
                          <div
                            key={`asg-${item.id}`}
                            className="flex flex-col justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper)]/50 p-5 transition-colors hover:border-[var(--color-cobalt)] hover:bg-[var(--color-paper-white)] lg:flex-row lg:items-center"
                          >
                            <div className="space-y-2">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <Badge variant={isGroup ? "warning" : "info"}>
                                  {isGroup ? "Đồ án / Bài tập lớn" : "Bài tập cá nhân"}
                                </Badge>
                                <Link
                                  to={`/courses/${course.id}/assignments/${item.id}`}
                                  className="font-semibold text-base sm:text-lg text-[var(--color-ink)] transition-colors hover:text-[var(--color-cobalt)]"
                                >
                                  {item.title}
                                </Link>
                                {isDraft && <Badge variant="neutral">Bản nháp</Badge>}
                                {item.is_viva_required && (
                                  <Badge
                                    variant="ai"
                                    icon={<ShieldCheck className="h-3.5 w-3.5" />}
                                  >
                                    Viva Vấn đáp ({item.viva_question_count} câu)
                                  </Badge>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-4 text-sm text-[var(--color-muted-ink)]">
                                <span>
                                  Hạn nộp:{" "}
                                  <strong className="text-[var(--color-ink)] font-mono font-medium tabular-nums">
                                    {new Date(item.due_date).toLocaleString("vi-VN")}
                                  </strong>
                                </span>
                                <span>
                                  Đã nộp:{" "}
                                  <strong className="text-[var(--color-ink)] font-mono font-medium tabular-nums">
                                    {item.submission_count}
                                  </strong>{" "}
                                  phiên bản
                                </span>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Link to={`/courses/${course.id}/assignments/${item.id}/groups`}>
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<Users className="h-3.5 w-3.5" />}
                                >
                                  Quản trị Nhóm &amp; Mốc Đồ án
                                </Button>
                              </Link>
                              {canEdit && isDraft && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  loading={publishingAssignmentId === item.id}
                                  leftIcon={<Send className="h-3.5 w-3.5" />}
                                  onClick={() => void handlePublishAssignment(item.id)}
                                >
                                  Xuất bản
                                </Button>
                              )}
                              {isInstructor && (
                                <Link to={`/courses/${course.id}/assignments/${item.id}/rubric`}>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    leftIcon={<ClipboardList className="h-3.5 w-3.5" />}
                                  >
                                    Rubric
                                  </Button>
                                </Link>
                              )}
                              <Link to={`/courses/${course.id}/assignments/${item.id}`}>
                                <Button variant="secondary" size="sm">
                                  {isInstructor ? "Xem & Chấm bài" : "Mở bài tập"}
                                </Button>
                              </Link>
                            </div>
                          </div>
                        );
                      })}

                    {/* Quizzes */}
                    {(hubFilter === "ALL" || hubFilter === "QUIZ") &&
                      quizzes.map((quiz) => (
                        <div
                          key={`quiz-${quiz.id}`}
                          className="flex flex-col justify-between gap-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper)]/50 p-5 transition-colors hover:border-[var(--color-cobalt)] hover:bg-[var(--color-paper-white)] lg:flex-row lg:items-center"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <Badge variant="info">Kiểm tra / Thi</Badge>
                              <span className="font-semibold text-base sm:text-lg text-[var(--color-ink)]">
                                {quiz.title}
                              </span>
                            </div>
                            <p className="text-sm text-[var(--color-muted-ink)]">
                              Thời lượng:{" "}
                              <span className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                                {quiz.time_limit_mins}
                              </span>{" "}
                              phút &middot; Số câu hỏi:{" "}
                              <span className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                                {quiz.question_count}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/courses/${course.id}/exams`}>
                              <Button variant="secondary" size="sm">
                                {isInstructor ? "Quản lý bài thi" : "Làm bài thi"}
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "roster" && (
            <StudentRosterPage
              courseIdProp={course.id}
              courseProp={course}
              embedded
              onCourseUpdated={(updated) => setCourse(updated)}
            />
          )}
        </div>
      )}

      {course && (
        <>
          <CloneTemplateModal
            open={importTplOpen}
            mode="import-into-course"
            targetCourseId={course.id}
            onClose={() => setImportTplOpen(false)}
            onImportedSyllabus={() => void loadCourse()}
          />

          <LoFormModal
            open={loModalOpen}
            courseId={course.id}
            editingLo={editingLo}
            onClose={() => {
              setLoModalOpen(false);
              setEditingLo(null);
            }}
            onSaved={() => void loadCourse()}
          />

          <ConfirmModal
            open={Boolean(deletingLo)}
            title={`Xóa chuẩn đầu ra ${deletingLo?.code ?? ""}?`}
            description="Chuẩn đầu ra sẽ bị xóa khỏi môn học nếu chưa được tham chiếu bởi học liệu hoặc bài kiểm tra."
            confirmLabel="Xóa chuẩn đầu ra"
            danger
            loading={deletingLoLoading}
            onConfirm={handleDeleteLo}
            onCancel={() => setDeletingLo(null)}
          />

          <AssignmentFormModal
            open={assignmentModalOpen}
            courseId={course.id}
            onClose={() => setAssignmentModalOpen(false)}
            onSaved={() => void loadCourse()}
          />
          <CreateQuizMatrixModal
            open={quizModalOpen}
            courseId={course.id}
            banks={banks}
            questions={questions}
            learningObjectives={course.learning_objectives}
            onClose={() => setQuizModalOpen(false)}
            onCreated={() => {
              setQuizModalOpen(false);
              void loadCourse();
            }}
          />
          <QuizSecuritySettingsModal
            open={Boolean(securityQuiz)}
            quiz={securityQuiz}
            onClose={() => setSecurityQuiz(null)}
            onUpdated={() => {
              setSecurityQuiz(null);
              void loadCourse();
            }}
          />

          <QuizAttemptReviewModal
            open={Boolean(reviewingQuiz)}
            quiz={reviewingQuiz}
            onClose={() => setReviewingQuiz(null)}
          />
          <ConfirmModal
            open={Boolean(pendingStatusTarget)}
            title={
              pendingStatusTarget ? statusConfirmCopy[pendingStatusTarget].title : ""
            }
            description={
              pendingStatusTarget ? statusConfirmCopy[pendingStatusTarget].desc : ""
            }
            confirmLabel="Xác nhận"
            danger={pendingStatusTarget === "ARCHIVED"}
            loading={transitioningStatus}
            onConfirm={handleStatusTransition}
            onCancel={() => setPendingStatusTarget(null)}
          />
        </>
      )}
    </CourseWorkspaceLayout>
  );
};
