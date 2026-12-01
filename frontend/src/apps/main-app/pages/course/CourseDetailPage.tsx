// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Copy,
  Edit3,
  FolderGit2,
  ListTree,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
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
import { DoodleIcon } from "@oreo-design/doodle-icons";
import rough from "roughjs";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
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
  "w-full min-h-[44px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/25 focus:border-[var(--color-focus)] disabled:bg-[var(--color-sky-mist)]/60 disabled:text-[var(--ink-muted)]";

const RoughStudyConnector: React.FC<{ active: boolean; seed: number }> = ({
  active,
  seed,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }
    try {
      const rc = rough.svg(svg);
      const path = rc.path("M 12 2 C 8 14, 16 26, 12 38", {
        stroke: active ? "#F58B05" : "#7FBBDD",
        strokeWidth: active ? 2.4 : 1.8,
        roughness: 1.35,
        seed,
      });
      svg.appendChild(path);
    } catch {
      // Fallback safely in non-DOM test environments
    }
  }, [active, seed]);

  return (
    <svg
      ref={svgRef}
      width={24}
      height={40}
      viewBox="0 0 24 40"
      aria-hidden="true"
      className="mx-auto block shrink-0"
    />
  );
};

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

  // Reading environment preferences per EXPERIENCE.md §6.2 & VISUAL-COMPOSITION.md §1.5
  const [readingMeasure, setReadingMeasure] = useState<ReadingMeasure>("70ch");
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [activeLoIndex, setActiveLoIndex] = useState(0);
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
          {/* Color-Blocked Editorial Hero (VISUAL-COMPOSITION.md §1.5) */}
          <section
            aria-label="Thông tin tổng quan học phần"
            className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)] px-6 pt-6 pb-12 sm:px-8 sm:pt-7"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 top-5 hidden items-center gap-2 opacity-80 sm:flex"
            >
              <DoodleIcon name="stars" size={20} className="text-[var(--color-solar)]" />
              <RoughDoodle variant="compass" size={40} className="text-[var(--color-cerulean)]" />
            </div>
            <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--color-cerulean)] shadow-xs">
                    <DoodleIcon name="book-open" size={16} />
                  </span>
                  <span
                    translate="no"
                    className="rounded-[var(--radius-sm)] border border-[var(--border-sky)] bg-[var(--color-canvas)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--ink-primary)] tabular-nums"
                  >
                    {course.course_code} · {course.section_code}
                  </span>
                  <span className="font-mono text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                    {course.semester} · {course.credits} tín chỉ
                  </span>
                  <RoleBadge role={course.my_role} />
                  <Badge variant={STATUS_BADGE[course.status].variant}>
                    {STATUS_BADGE[course.status].label}
                  </Badge>
                  {course.is_template && <Badge variant="sunshine">Môn mẫu</Badge>}
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
                  {course.name}
                </h1>

                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--ink-secondary)]">
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Target className="h-3.5 w-3.5 text-[var(--ink-primary)]" />
                    {course.learning_objectives.length} Chuẩn đầu ra (LO)
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <FolderGit2 className="h-3.5 w-3.5 text-[var(--ink-primary)]" />
                    {assignments.length} Bài tập · {quizzes.length} Kiểm tra
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canEdit && !course.is_template ? (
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
                      <>
                        <Button
                          variant="primary"
                          leftIcon={<Plus className="h-4 w-4" />}
                          onClick={() => setAssignmentModalOpen(true)}
                        >
                          Tạo bài tập / Đồ án
                        </Button>
                        <Button
                          variant="secondary"
                          leftIcon={<Lock className="h-4 w-4" />}
                          onClick={() => setPendingStatusTarget("ENROLLMENT_CLOSED")}
                        >
                          Đóng ghi danh
                        </Button>
                      </>
                    )}
                    {course.status === "ENROLLMENT_CLOSED" && (
                      <Button
                        variant="primary"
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
                ) : (
                  <Link to={`/courses/${course.id}/assignments`}>
                    <Button
                      variant="primary"
                      leftIcon={<FolderGit2 className="h-4 w-4" />}
                    >
                      Mở bài tập &amp; kiểm tra
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </section>

          {canEdit && course.status === "UNPUBLISHED" && (
            <div className="-mt-6 relative z-10 mx-1 sm:mx-3 flex flex-col justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-5 py-4 text-sm text-[var(--status-warning)] shadow-[var(--shadow-sm)] sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <p className="font-semibold text-[var(--ink-primary)]">
                  Môn học đang ở trạng thái Nháp
                </p>
                <p className="text-xs text-[var(--status-warning)]">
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

          {/* Reading Environment: Syllabus, Interactive Study Map & Learning Objectives */}
          {activeTab === "overview" && (
            <div
              className={`${
                !(canEdit && course.status === "UNPUBLISHED") ? "-mt-6 relative z-10" : ""
              } rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-4 sm:p-6 shadow-[var(--shadow-sm)]`}
            >
              <div
                className={`grid gap-6 items-start ${
                  outlineOpen && aiPanelOpen
                    ? "xl:grid-cols-[14rem_minmax(0,1fr)_20rem]"
                    : outlineOpen
                      ? "lg:grid-cols-[14rem_minmax(0,1fr)]"
                      : aiPanelOpen
                        ? "xl:grid-cols-[minmax(0,1fr)_21rem]"
                        : "grid-cols-1"
                }`}
              >
                {/* Collapsible Left Section Outline */}
                {outlineOpen && (
                  <aside
                    aria-label="Mục lục học phần"
                    className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] p-4 lg:sticky lg:top-20"
                  >
                    <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                        <ListTree className="h-3.5 w-3.5 text-[var(--ink-primary)]" />
                        Mục lục
                      </span>
                      <button
                        type="button"
                        onClick={() => setOutlineOpen(false)}
                        aria-label="Thu gọn mục lục"
                        className="rounded-[var(--radius-sm)] p-1 text-[var(--ink-secondary)] hover:bg-[var(--color-sky-mist)] hover:text-[var(--ink-primary)]"
                      >
                        <PanelLeftClose className="h-4 w-4" />
                      </button>
                    </div>
                    <nav aria-label="Điều hướng nhanh trong trang" className="space-y-1 text-sm">
                      <a
                        href="#course-syllabus"
                        className="block rounded-[var(--radius-sm)] px-2.5 py-2 font-medium text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] transition-colors"
                      >
                        1. Đề cương chi tiết
                      </a>
                      <a
                        href="#course-study-map"
                        className="block rounded-[var(--radius-sm)] px-2.5 py-2 font-medium text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] transition-colors"
                      >
                        2. Bản đồ học tập (LO)
                      </a>
                      <a
                        href="#course-lo-table"
                        className="block rounded-[var(--radius-sm)] px-2.5 py-2 font-medium text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] transition-colors"
                      >
                        3. Danh mục Chuẩn đầu ra
                      </a>
                    </nav>
                  </aside>
                )}

                <div className="min-w-0 space-y-8">
                  {/* Dominant Reading Canvas (~70ch, adjustable 60ch / 70ch / 80ch) */}
                  <section
                    id="course-syllabus"
                    aria-label="Đề cương chi tiết môn học"
                    className={`scroll-mt-20 rounded-[var(--radius-lg)] border border-[var(--border-sky)] p-6 sm:p-8 ${
                      canEdit ? "bg-[var(--color-canvas)]" : "edu-dot-grid"
                    }`}
                  >
                    <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--color-canvas)]/95 pb-5 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-solar-text)]">
                          Không gian đọc hiểu
                        </p>
                        <h2 className="mt-1 font-display text-2xl font-semibold text-[var(--ink-primary)]">
                          Đề cương chi tiết môn học
                        </h2>
                        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                          Thông tin học phần, số tín chỉ và nội dung đề cương giảng dạy
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!outlineOpen && (
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-expanded={outlineOpen}
                            leftIcon={<PanelLeftOpen className="h-3.5 w-3.5" />}
                            onClick={() => setOutlineOpen(true)}
                          >
                            Mục lục
                          </Button>
                        )}

                        {/* Adjustable Reading Width (Hẹp / Vừa / Rộng) */}
                        <div
                          className="inline-flex items-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-sky-whisper)] p-0.5"
                          role="group"
                          aria-label="Độ rộng khung đọc"
                        >
                          {(
                            [
                              { value: "60ch", label: "Hẹp" },
                              { value: "70ch", label: "Vừa" },
                              { value: "80ch", label: "Rộng" },
                            ] as const
                          ).map(({ value, label }) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setReadingMeasure(value)}
                              aria-pressed={readingMeasure === value}
                              title={`Độ rộng dòng đọc ${value}`}
                              className={`rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-medium transition-colors ${
                                readingMeasure === value
                                  ? "bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                                  : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                              }`}
                            >
                              {label}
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
                                translate="no"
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
                        className={`mx-auto space-y-5 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-6 text-base leading-relaxed text-[var(--ink-primary)] shadow-[var(--shadow-xs)] ${MEASURE_CLASS[readingMeasure]}`}
                      >
                        <header className="space-y-1 border-b border-[var(--border-subtle)] pb-4">
                          <h3 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                            {course.name}
                          </h3>
                          <p
                            translate="no"
                            className="font-mono text-xs text-[var(--ink-secondary)] tabular-nums"
                          >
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

                  {/* Interactive Study Map / Milestone Rail (VISUAL-COMPOSITION.md §1.5) */}
                  {course.learning_objectives.length > 0 && (
                    <section
                      id="course-study-map"
                      aria-label="Bản đồ học tập và mốc chuẩn đầu ra"
                      className="scroll-mt-20 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-6 sm:p-7"
                    >
                      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--ink-primary)]">
                            <DoodleIcon
                              name="flag"
                              size={22}
                              strokeWidth={2}
                              aria-hidden="true"
                            />
                          </div>
                          <div>
                            <span className="hand-note text-base">Lộ trình chinh phục học phần</span>
                            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                              <span className="relative inline-block pb-2">
                                Bản đồ học tập &amp; Chuẩn đầu ra
                                <svg
                                  aria-hidden="true"
                                  viewBox="0 0 240 10"
                                  preserveAspectRatio="none"
                                  className="pointer-events-none absolute left-0 bottom-0 h-[7px] w-full text-[var(--color-solar)]"
                                >
                                  <path
                                    d="M2 6.5 Q 60 1.5, 120 5.5 T 238 4.5"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.8"
                                    strokeLinecap="round"
                                  />
                                </svg>
                              </span>
                            </h2>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-0.5">
                            <button
                              type="button"
                              disabled={activeLoIndex <= 0}
                              onClick={() => setActiveLoIndex((i) => Math.max(0, i - 1))}
                              className="rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] disabled:opacity-40 transition-colors"
                            >
                              Chặng trước
                            </button>
                            <button
                              type="button"
                              disabled={activeLoIndex >= course.learning_objectives.length - 1}
                              onClick={() =>
                                setActiveLoIndex((i) =>
                                  Math.min(course.learning_objectives.length - 1, i + 1)
                                )
                              }
                              className="rounded-[var(--radius-sm)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] disabled:opacity-40 transition-colors"
                            >
                              Chặng tiếp
                            </button>
                          </div>
                          <Badge variant="sunshine">
                            <span className="font-mono tabular-nums">
                              Chặng {Math.min(activeLoIndex + 1, course.learning_objectives.length)} /{" "}
                              {course.learning_objectives.length}
                            </span>
                          </Badge>
                        </div>
                      </div>

                      <ol className="space-y-1">
                        {course.learning_objectives.map((lo, idx) => {
                          const isSelected = idx === activeLoIndex;
                          const isReached = idx <= activeLoIndex;
                          const isLast = idx === course.learning_objectives.length - 1;

                          return (
                            <li key={lo.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-3 sm:gap-4">
                              {/* Left Milestone Node + RoughJS Connector */}
                              <div className="flex flex-col items-center">
                                <button
                                  type="button"
                                  onClick={() => setActiveLoIndex(idx)}
                                  aria-expanded={isSelected}
                                  aria-label={`Chọn chặng ${lo.code}`}
                                  className={`btn-tactile flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-bold tabular-nums transition-colors ${
                                    isSelected
                                      ? "border-[var(--color-navy)] bg-[var(--color-solar)] text-[var(--ink-on-solar)] shadow-[var(--shadow-xs)]"
                                      : isReached
                                        ? "border-[var(--color-solar)] bg-[var(--color-sunshine)] text-[var(--ink-primary)]"
                                        : "border-[var(--color-cerulean)] bg-[var(--color-canvas)] text-[var(--ink-secondary)] hover:border-[var(--ink-primary)]"
                                  }`}
                                >
                                  {idx + 1}
                                </button>
                                {!isLast && (
                                  <RoughStudyConnector
                                    active={idx < activeLoIndex}
                                    seed={101 + idx * 17}
                                  />
                                )}
                              </div>

                              {/* Right Milestone Card */}
                              <div className="pb-2">
                                <div
                                  className={`rounded-[var(--radius-lg)] border transition-colors ${
                                    isSelected
                                      ? "border-[var(--border-sky)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-sm)]"
                                      : "border-[var(--border-subtle)] bg-[var(--color-canvas)]/80 px-4 py-3 hover:border-[var(--color-cerulean)]"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => setActiveLoIndex(idx)}
                                    aria-expanded={isSelected}
                                    className="flex w-full flex-wrap items-center justify-between gap-2 text-left"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span
                                        translate="no"
                                        className="rounded-[var(--radius-sm)] bg-[var(--color-sky-mist)] px-2 py-0.5 font-mono text-xs font-bold text-[var(--ink-primary)]"
                                      >
                                        {lo.code}
                                      </span>
                                      <BloomBadge level={lo.bloom_level} />
                                      {lo.weight_percent !== null &&
                                        lo.weight_percent !== undefined && (
                                          <span className="font-mono text-xs font-medium text-[var(--ink-secondary)] tabular-nums">
                                            {lo.weight_percent}%
                                          </span>
                                        )}
                                    </div>
                                    <span className="text-xs font-semibold text-[var(--color-sky-link)]">
                                      {isSelected ? "Đang xem" : "Mở chi tiết"}
                                    </span>
                                  </button>

                                  <p
                                    className={`mt-2 text-sm leading-relaxed text-[var(--ink-primary)] ${
                                      isSelected ? "font-semibold" : "line-clamp-2"
                                    }`}
                                  >
                                    {lo.description}
                                  </p>

                                  {isSelected && lo.detail_description && (
                                    <div className="mt-4 rounded-[var(--radius-md)] border-l-[3px] border-[var(--color-cerulean)] bg-[var(--color-sky-whisper)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]">
                                      <p className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                                        <DoodleIcon
                                          name="bulb"
                                          size={16}
                                          strokeWidth={2}
                                          aria-hidden="true"
                                        />
                                        <span>Ghi chú giảng viên</span>
                                      </p>
                                      <p>{lo.detail_description}</p>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </section>
                  )}

                  {/* Clean Learning Objectives Data Table (Rule 5: Zero Doodles Inside Tables) */}
                  <section
                    id="course-lo-table"
                    aria-label="Danh mục Chuẩn đầu ra (LO)"
                    className="scroll-mt-20 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] overflow-hidden"
                  >
                    <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] px-6 py-5 sm:flex-row sm:items-center">
                      <div>
                        <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                          Danh mục Chuẩn đầu ra (LO)
                        </h2>
                        <p className="mt-1 text-sm text-[var(--ink-secondary)]">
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
                          icon={<Target className="h-6 w-6 text-[var(--ink-solar-text)]" />}
                          title="Chưa có chuẩn đầu ra"
                          description="Môn học chưa có chuẩn đầu ra nào. Cần ít nhất 1 LO trước khi xuất bản."
                        />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                              <th className="px-6 py-3">STT</th>
                              <th className="px-6 py-3">Mã LO</th>
                              <th className="px-6 py-3">Tên chuẩn đầu ra</th>
                              <th className="px-6 py-3">Mức Bloom</th>
                              <th className="px-6 py-3">Trọng số (%)</th>
                              {canEdit && <th className="px-6 py-3 text-right">Thao tác</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                            {course.learning_objectives.map((lo, idx) => (
                              <tr
                                key={lo.id}
                                className="transition-colors hover:bg-[var(--color-sky-whisper)]"
                              >
                                <td className="px-6 py-3.5 font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
                                  {idx + 1}
                                </td>
                                <td
                                  translate="no"
                                  className="px-6 py-3.5 font-mono text-xs font-semibold text-[var(--ink-primary)]"
                                >
                                  {lo.code}
                                </td>
                                <td className="px-6 py-3.5 text-[var(--ink-primary)]">
                                  <p className="leading-relaxed">{lo.description}</p>
                                  {lo.detail_description && (
                                    <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                                      {lo.detail_description}
                                    </p>
                                  )}
                                </td>
                                <td className="px-6 py-3.5">
                                  <BloomBadge level={lo.bloom_level} />
                                </td>
                                <td className="px-6 py-3.5 font-mono text-xs text-[var(--ink-secondary)] tabular-nums">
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
                                        className="rounded-[var(--radius-sm)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--color-sky-mist)] hover:text-[var(--ink-primary)] disabled:opacity-30"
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
                                        className="rounded-[var(--radius-sm)] p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--color-sky-mist)] hover:text-[var(--ink-primary)] disabled:opacity-30"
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
                                        className="rounded-[var(--radius-sm)] p-1.5 text-[var(--color-sky-link)] hover:bg-[var(--color-sky-mist)]"
                                      >
                                        <Edit3 className="h-4 w-4" />
                                      </button>
                                      <button
                                        type="button"
                                        title="Xóa chuẩn đầu ra"
                                        aria-label="Xóa chuẩn đầu ra"
                                        onClick={() => setDeletingLo(lo)}
                                        className="rounded-[var(--radius-sm)] p-1.5 text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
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

                {/* Collapsible Contextual AI / Socratic Panel (closed by default) */}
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
                              <span className="text-[var(--ink-primary)] line-clamp-2">
                                {lo.description}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                          Học phần chưa có danh sách LO để gợi ý chi tiết.
                        </p>
                      )}
                    </AISurface>
                  </aside>
                )}
              </div>
            </div>
          )}

          {/* Assignments & Quizzes Tab (Clean Data List — Zero Doodles) */}
          {activeTab === "assignments" && (
            <div
              className={`${
                !(canEdit && course.status === "UNPUBLISHED") ? "-mt-6 relative z-10" : ""
              } space-y-6 rounded-[var(--radius-xl)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-5 sm:p-6 shadow-[var(--shadow-sm)]`}
            >
              {/* Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)]/55 p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)] uppercase tracking-wider">
                      Tổng số mục
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-canvas)] text-[var(--color-cerulean)] border border-[var(--border-sky)]">
                      <DoodleIcon name="folder-open" size={18} />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--ink-primary)] tabular-nums">
                    {assignments.length + quizzes.length}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    {assignments.length} bài tập &middot; {quizzes.length} bài kiểm tra
                  </p>
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--color-sunshine)]/60 bg-[var(--status-warning-bg)]/65 p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-solar-text)] uppercase tracking-wider">
                      Đang mở (Active)
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-canvas)] text-[var(--color-solar)] border border-[var(--color-sunshine)]/60">
                      <DoodleIcon name="sun" size={18} />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--ink-primary)] tabular-nums">
                    {
                      assignments.filter(
                        (a) => a.is_published && new Date(a.due_date) > new Date()
                      ).length
                    }
                  </div>
                  <p className="mt-1 text-xs text-[var(--status-warning)]">
                    Chưa đến hạn nộp bài
                  </p>
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-mist)]/75 p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--color-ai)] uppercase tracking-wider">
                      Vấn đáp Viva AI
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-canvas)] text-[var(--color-ai)] border border-[var(--border-sky)]">
                      <DoodleIcon name="shield-check" size={18} />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--ink-primary)] tabular-nums">
                    {assignments.filter((a) => a.is_viva_required).length}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Bảo vệ liêm chính chống gian lận
                  </p>
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--status-success)]/25 bg-[var(--status-success-bg)]/55 p-5 transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--ink-secondary)] uppercase tracking-wider">
                      Phiên bản bài nộp
                    </span>
                    <span className="p-2 rounded-[var(--radius-sm)] bg-[var(--color-canvas)] text-[var(--status-success)] border border-[var(--status-success)]/25">
                      <DoodleIcon name="file-check" size={18} />
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[var(--ink-primary)] tabular-nums">
                    {assignments.reduce((sum, a) => sum + (a.submission_count || 0), 0)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    Đã nộp trên toàn khóa
                  </p>
                </div>
              </div>

              {/* Main Content Panel */}
              <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] p-6 sm:p-7 space-y-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)] pb-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-solar)]/35 bg-[var(--color-solar)]/10 text-[var(--color-solar)]">
                      <DoodleIcon name="list-checks" size={20} />
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[var(--color-ink)]">
                        Bảng Điều Khiển Bài Tập &amp; Đồ Án Lớn
                      </h2>
                      <p className="text-sm text-[var(--color-muted-ink)] mt-1">
                        Phân chia bài tập cá nhân, đồ án môn học nhóm có mốc tiến độ và bài kiểm tra trắc nghiệm
                      </p>
                    </div>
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
