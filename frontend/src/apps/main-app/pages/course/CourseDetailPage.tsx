/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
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
  Target,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { RichTextEditor } from "../../../../components/editors/RichTextEditor";
import { assessmentService } from "../../../../services/assessmentService";
import { examinationService } from "../../../../services/examinationService";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { AssignmentSummaryItem } from "../../../../types/assessment";
import type { QuestionBankResponse, QuestionResponse, QuizSummaryResponse } from "../../../../types/examination";
import type { CourseDetail, CourseStatus, LOResponse } from "../../../../types/course";
import { BloomBadge } from "../../components/BloomBadge";
import { ConfirmModal } from "../../components/ConfirmModal";
import { FormField, mmInputClass } from "../../components/FormField";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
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

const STATUS_BADGE: Record<CourseStatus, { label: string; className: string }> = {
  UNPUBLISHED: {
    label: "Bản nháp",
    className: "bg-mm-btn-secondary text-mm-text-secondary",
  },
  PUBLISHED: {
    label: "Đang mở",
    className: "bg-mm-success-bg text-mm-success",
  },
  ENROLLMENT_CLOSED: {
    label: "Đóng ghi danh",
    className: "bg-mm-warning-bg text-mm-warning",
  },
  ARCHIVED: {
    label: "Đã lưu trữ (Chỉ đọc)",
    className: "bg-mm-divider text-mm-text-muted",
  },
};

export const CourseDetailPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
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

  const setActiveTab = (next: DetailTab) => {
    setActiveTabState(next);
    if (next === "assignments") {
      navigate(`/courses/${courseId}/assignments`);
    } else if (next === "roster") {
      navigate(`/courses/${courseId}/roster`);
    } else {
      navigate(`/courses/${courseId}`);
    }
  };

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
  }, [courseId, setActiveCourse]);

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
    <CourseWorkspaceLayout course={course} activeSegment={activeTab === "assignments" ? "assignments" : activeTab === "roster" ? "roster" : "overview"}>
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-64 animate-pulse rounded-mm-btn bg-mm-divider" />
          <div className="h-72 animate-pulse rounded-mm-card bg-mm-divider/60" />
        </div>
      ) : !course ? (
        <MmCard variant="standard" className="py-12 text-center">
          <p className="font-mm-ui text-base text-mm-text-secondary">
            Không tìm thấy môn học yêu cầu hoặc bạn không có quyền truy cập.
          </p>
          <Link to="/courses" className="mt-4 inline-block">
            <MmButton variant="secondary">
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại danh sách môn học</span>
            </MmButton>
          </Link>
        </MmCard>
      ) : (
        <div className="space-y-6">
          <div>
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-mm-tag bg-mm-divider px-2.5 py-0.5 font-mm-data text-xs font-medium text-mm-text-secondary">
                    {course.course_code} · {course.section_code}
                  </span>
                  <span className="font-mm-data text-xs text-mm-text-muted">
                    {course.semester} · {course.credits} tín chỉ
                  </span>
                  <RoleBadge role={course.my_role} />
                  <span
                    className={`inline-flex items-center rounded-full px-3 py-0.5 font-mm-ui text-xs font-medium ${STATUS_BADGE[course.status].className}`}
                  >
                    {STATUS_BADGE[course.status].label}
                  </span>
                  {course.is_template && (
                    <span className="inline-flex items-center rounded-full bg-mm-dark px-3 py-0.5 font-mm-ui text-xs font-medium text-white">
                      Môn mẫu
                    </span>
                  )}
                </div>

              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && !course.is_template && (
                  <>
                    {course.status === "UNPUBLISHED" && (
                      <MmButton
                        variant="brand"
                        onClick={() => setPendingStatusTarget("PUBLISHED")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Xuất bản môn học</span>
                      </MmButton>
                    )}
                    {course.status === "PUBLISHED" && (
                      <MmButton
                        variant="secondary"
                        onClick={() => setPendingStatusTarget("ENROLLMENT_CLOSED")}
                      >
                        <Lock className="h-4 w-4" />
                        <span>Đóng ghi danh</span>
                      </MmButton>
                    )}
                    {course.status === "ENROLLMENT_CLOSED" && (
                      <MmButton
                        variant="secondary"
                        onClick={() => setPendingStatusTarget("PUBLISHED")}
                      >
                        <Unlock className="h-4 w-4" />
                        <span>Mở lại ghi danh</span>
                      </MmButton>
                    )}
                    {(course.status === "PUBLISHED" ||
                      course.status === "ENROLLMENT_CLOSED") && (
                      <MmButton
                        variant="ghost"
                        onClick={() => setPendingStatusTarget("ARCHIVED")}
                      >
                        <Archive className="h-4 w-4" />
                        <span>Lưu trữ môn</span>
                      </MmButton>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {canEdit && course.status === "UNPUBLISHED" && (
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
              <div>
                <p className="font-semibold">Môn học đang ở trạng thái Nháp</p>
                <p className="text-xs text-amber-800">
                  Sinh viên chưa thể tham gia bằng mã lớp. Hãy thêm ít nhất 1 Chuẩn đầu ra (CLO) ở mục bên dưới rồi bấm <strong>Xuất bản môn học</strong>.
                </p>
              </div>
              <MmButton
                variant="brand"
                size="sm"
                onClick={() => setPendingStatusTarget("PUBLISHED")}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Xuất bản ngay</span>
              </MmButton>
            </div>
          )}

          {canEdit && course.status === "UNPUBLISHED" && (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
              <div className="space-y-0.5">
                <p className="font-semibold">Môn học đang ở trạng thái Nháp</p>
                <p className="text-xs text-amber-800">
                  Sinh viên chưa thể nhập mã lớp để tham gia. Sau khi thêm ít nhất 1 Chuẩn đầu ra (CLO), hãy bấm <strong>Xuất bản môn học</strong> để mở lớp.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {course.learning_objectives.length === 0 && (
                  <MmButton size="sm" variant="secondary" onClick={() => setActiveTab("overview")}>
                    <span>+ Thêm CLO</span>
                  </MmButton>
                )}
                <MmButton size="sm" variant="brand" onClick={() => setPendingStatusTarget("PUBLISHED")}>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Xuất bản ngay</span>
                </MmButton>
              </div>
            </div>
          )}

          {activeTab === "overview" && (
            <MmCard variant="standard" radius="card" padding="lg">
              <div className="mb-6 flex flex-col justify-between gap-3 border-b border-mm-divider pb-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-mm-mid text-[24px] font-medium text-mm-heading">
                    Đề cương chi tiết môn học
                  </h2>
                  <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
                    Thông tin học phần, số tín chỉ và nội dung đề cương giảng dạy
                  </p>
                </div>

                {canEdit && (
                  <MmButton
                    variant="secondary"
                    onClick={() => setImportTplOpen(true)}
                  >
                    <Copy className="h-4 w-4" />
                    <span>Nạp từ Môn mẫu</span>
                  </MmButton>
                )}
              </div>

              <form onSubmit={handleSaveSyllabus} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                  <div className="sm:col-span-3">
                    <FormField label="Tên môn học" htmlFor="syllabus-name" required>
                      <input
                        id="syllabus-name"
                        type="text"
                        disabled={!canEdit}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={mmInputClass(false)}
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
                        className={`${mmInputClass(false)} bg-mm-divider/60 font-mm-mono text-mm-text-secondary`}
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
                        className={mmInputClass(false)}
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

                {canEdit && (
                  <div className="flex justify-end pt-2">
                    <MmButton
                      type="submit"
                      variant="brand"
                      loading={savingSyllabus}
                    >
                      <Save className="h-4 w-4" />
                      <span>Lưu đề cương</span>
                    </MmButton>
                  </div>
                )}
              </form>
            </MmCard>
          )}

          {activeTab === "overview" && (
            <MmCard variant="standard" radius="card" padding="none">
              <div className="flex flex-col justify-between gap-3 border-b border-mm-divider px-6 py-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-mm-mid text-[24px] font-medium text-mm-heading">
                    Danh mục Chuẩn đầu ra (LO)
                  </h2>
                  <p className="mt-1 font-mm-ui text-sm text-mm-text-secondary">
                    Quản lý các chuẩn đầu ra học phần theo thang nhận thức Bloom
                  </p>
                </div>

                {canEdit && (
                  <MmButton
                    variant="brand"
                    onClick={() => {
                      setEditingLo(null);
                      setLoModalOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm chuẩn đầu ra</span>
                  </MmButton>
                )}
              </div>

              {course.learning_objectives.length === 0 ? (
                <div className="p-12 text-center">
                  <Target className="mx-auto mb-3 h-9 w-9 text-mm-text-muted" />
                  <p className="font-mm-ui text-sm text-mm-text-secondary">
                    Môn học chưa có chuẩn đầu ra nào. Cần ít nhất 1 LO trước khi xuất bản.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-mm-divider bg-mm-divider/40 font-mm-ui text-xs font-medium text-mm-text-secondary">
                        <th className="px-6 py-3">STT</th>
                        <th className="px-6 py-3">Mã LO</th>
                        <th className="px-6 py-3">Tên chuẩn đầu ra</th>
                        <th className="px-6 py-3">Mức Bloom</th>
                        <th className="px-6 py-3">Trọng số (%)</th>
                        {canEdit && <th className="px-6 py-3 text-right">Thao tác</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-mm-divider font-mm-ui text-sm">
                      {course.learning_objectives.map((lo, idx) => (
                        <tr key={lo.id} className="hover:bg-mm-divider/20">
                          <td className="px-6 py-3.5 font-mm-data text-xs text-mm-text-muted">
                            {idx + 1}
                          </td>
                          <td className="px-6 py-3.5 font-mm-mono text-xs font-medium text-mm-heading">
                            {lo.code}
                          </td>
                          <td className="px-6 py-3.5 text-mm-heading">
                            <p>{lo.description}</p>
                            {lo.detail_description && (
                              <p className="mt-0.5 text-xs text-mm-text-helper">
                                {lo.detail_description}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-3.5">
                            <BloomBadge level={lo.bloom_level} />
                          </td>
                          <td className="px-6 py-3.5 font-mm-data text-xs text-mm-text-secondary">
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
                                  disabled={idx === 0 || reordering}
                                  onClick={() => handleMoveLo(idx, -1)}
                                  className="rounded-mm-tag p-1.5 text-mm-text-secondary hover:bg-mm-divider disabled:opacity-30"
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Di chuyển xuống"
                                  disabled={
                                    idx === course.learning_objectives.length - 1 ||
                                    reordering
                                  }
                                  onClick={() => handleMoveLo(idx, 1)}
                                  className="rounded-mm-tag p-1.5 text-mm-text-secondary hover:bg-mm-divider disabled:opacity-30"
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Chỉnh sửa"
                                  onClick={() => {
                                    setEditingLo(lo);
                                    setLoModalOpen(true);
                                  }}
                                  className="rounded-mm-tag p-1.5 text-mm-blue-hover hover:bg-mm-blue-light/30"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Xóa chuẩn đầu ra"
                                  onClick={() => setDeletingLo(lo)}
                                  className="rounded-mm-tag p-1.5 text-mm-danger hover:bg-mm-danger-bg"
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
            </MmCard>
          )}

          {activeTab === "assignments" && (
            <div className="space-y-6">
              {/* Dashboard KPI Header */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4A5F75] uppercase tracking-wider">Tổng số mục</span>
                    <span className="p-2 rounded-lg bg-[#EAF6FA] text-[#0F2236]"><FolderGit2 className="h-4 w-4" /></span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">{assignments.length + quizzes.length}</div>
                  <p className="mt-1 text-xs text-[#4A5F75]">{assignments.length} bài tập &middot; {quizzes.length} bài kiểm tra</p>
                </div>

                <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#B45309] uppercase tracking-wider">Đang mở (Active)</span>
                    <span className="p-2 rounded-lg bg-[#FFFBEB] text-[#B45309]"><Clock className="h-4 w-4" /></span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
                    {assignments.filter(a => a.is_published && new Date(a.due_date) > new Date()).length}
                  </div>
                  <p className="mt-1 text-xs text-[#B45309]">Chưa đến hạn nộp bài</p>
                </div>

                <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#0F2236] uppercase tracking-wider">Vấn đáp Viva AI</span>
                    <span className="p-2 rounded-lg bg-[#FFC22F]/20 text-[#7A4100]"><ShieldCheck className="h-4 w-4" /></span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
                    {assignments.filter(a => a.is_viva_required).length}
                  </div>
                  <p className="mt-1 text-xs text-[#4A5F75]">Bảo vệ liêm chính chống gian lận</p>
                </div>

                <div className="rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4A5F75] uppercase tracking-wider">Phiên bản bài nộp</span>
                    <span className="p-2 rounded-lg bg-[#EAF6FA] text-[#0F2236]"><FileCheck className="h-4 w-4" /></span>
                  </div>
                  <div className="mt-2 text-2xl font-bold font-mono text-[#0F2236]">
                    {assignments.reduce((sum, a) => sum + (a.submission_count || 0), 0)}
                  </div>
                  <p className="mt-1 text-xs text-[#4A5F75]">Đã nộp trên toàn khóa</p>
                </div>
              </div>

              {/* Main Content Card */}
              <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 sm:p-7 shadow-sm space-y-6">
                <div className="flex flex-col justify-between gap-4 border-b border-[rgba(15,34,54,0.08)] pb-5 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-xl font-bold font-display text-[#0F2236]">
                      Bảng Điều Khiển Bài Tập &amp; Đồ Án Lớn
                    </h2>
                    <p className="text-sm text-[#4A5F75] mt-1">
                      Phân chia bài tập cá nhân, đồ án môn học nhóm có mốc tiến độ và bài kiểm tra trắc nghiệm
                    </p>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setQuizModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] font-semibold text-sm border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] hover:bg-[#F5FBFD] hover:border-[#7FBBDD] transition-colors shadow-sm"
                      >
                        <ClipboardCheck className="h-4 w-4 text-[#4A5F75]" />
                        <span>Tạo bài kiểm tra</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssignmentModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] font-semibold text-sm text-white bg-[#0F2236] hover:bg-[#173452] shadow-sm transition-colors"
                      >
                        <Plus className="h-4 w-4 text-[#F58B05]" />
                        <span>Tạo bài tập / Đồ án</span>
                      </button>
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
                      onClick={() => setHubFilter(tab.id as any)}
                      className={`rounded-full px-4 py-2 font-semibold text-sm transition-colors border ${
                        hubFilter === tab.id
                          ? "bg-[#0F2236] text-white border-[#0F2236] shadow-sm"
                          : "bg-[#F1F5F9] text-[#4A5F75] border-transparent hover:bg-[#EAF6FA] hover:text-[#0F2236]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {assignments.length === 0 && quizzes.length === 0 ? (
                  <div className="py-14 text-center">
                    <FolderGit2 className="mx-auto h-12 w-12 text-[#7FBBDD] mb-3" />
                    <p className="text-base text-[#4A5F75] font-medium">Chưa có bài tập hoặc bài kiểm tra nào trong môn học này.</p>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {/* Filtered Assignments */}
                    {(hubFilter === "ALL" || hubFilter === "ASSIGNMENT") &&
                      assignments
                        .map((item) => {
                          const isDraft = item.is_published === false;
                          const isGroup = Boolean(item.submission_count !== undefined);
                          return (
                            <div
                              key={`asg-${item.id}`}
                              className="flex flex-col justify-between gap-4 rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 transition-all hover:border-[#7FBBDD] hover:shadow-sm lg:flex-row lg:items-center"
                            >
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                                    isGroup
                                      ? "bg-[#FFFBEB] text-[#B45309] border-[rgba(245,139,5,0.45)]"
                                      : "bg-[#EAF6FA] text-[#0F2236] border-[#7FBBDD]"
                                  }`}>
                                    {isGroup ? "Đồ án / Bài tập lớn" : "Bài tập cá nhân"}
                                  </span>
                                  <Link
                                    to={`/courses/${course.id}/assignments/${item.id}`}
                                    className="font-bold text-base sm:text-lg text-[#0F2236] transition-colors hover:text-[#0284C7]"
                                  >
                                    {item.title}
                                  </Link>
                                  {isDraft && (
                                    <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#4A5F75] border border-[rgba(15,34,54,0.12)]">
                                      Bản nháp
                                    </span>
                                  )}
                                  {item.is_viva_required && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC22F]/25 px-3 py-1 text-xs font-semibold text-[#7A4100] border border-[#F58B05]/50">
                                      <ShieldCheck className="h-3.5 w-3.5" />
                                      Viva Vấn đáp ({item.viva_question_count} câu)
                                    </span>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-4 text-sm text-[#4A5F75]">
                                  <span>Hạn nộp: <strong className="text-[#0F2236] font-mono font-medium">{new Date(item.due_date).toLocaleString("vi-VN")}</strong></span>
                                  <span>Đã nộp: <strong className="text-[#0F2236] font-mono font-medium">{item.submission_count}</strong> phiên bản</span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <Link to={`/courses/${course.id}/assignments/${item.id}/groups`}>
                                  <button
                                    type="button"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs border border-[#F58B05]/40 bg-[#FFFBEB] text-[#B45309] hover:bg-[#FDE68A]/40 transition-colors shadow-xs"
                                  >
                                    <Users className="h-4 w-4" />
                                    <span>Quản trị Nhóm &amp; Mốc Đồ án</span>
                                  </button>
                                </Link>
                                {canEdit && isDraft && (
                                  <button
                                    type="button"
                                    disabled={publishingAssignmentId === item.id}
                                    onClick={() => void handlePublishAssignment(item.id)}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs bg-[#0F2236] text-white hover:bg-[#173452] transition-colors shadow-xs"
                                  >
                                    <Send className="h-4 w-4 text-[#F58B05]" />
                                    <span>Xuất bản</span>
                                  </button>
                                )}
                                {isInstructor && (
                                  <Link to={`/courses/${course.id}/assignments/${item.id}/rubric`}>
                                    <button
                                      type="button"
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] hover:bg-[#F5FBFD] hover:border-[#7FBBDD] transition-colors shadow-xs"
                                    >
                                      <ClipboardList className="h-4 w-4 text-[#4A5F75]" />
                                      <span>Rubric</span>
                                    </button>
                                  </Link>
                                )}
                                <Link to={`/courses/${course.id}/assignments/${item.id}`}>
                                  <button
                                    type="button"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] text-[#0F2236] hover:bg-[#EAF6FA] hover:border-[#7FBBDD] transition-colors shadow-xs"
                                  >
                                    <span>{isInstructor ? "Xem & Chấm bài" : "Mở bài tập"}</span>
                                  </button>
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
                          className="flex flex-col justify-between gap-4 rounded-xl border border-[rgba(15,34,54,0.12)] bg-white p-5 transition-all hover:border-[#7FBBDD] hover:shadow-sm lg:flex-row lg:items-center"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border bg-[#F0F9FF] text-[#0369A1] border-[rgba(3,105,161,0.28)]">
                                Kiểm tra / Thi
                              </span>
                              <span className="font-bold text-base sm:text-lg text-[#0F2236]">
                                {quiz.title}
                              </span>
                            </div>
                            <p className="text-sm text-[#4A5F75]">
                              Thời lượng: <span className="font-mono font-medium text-[#0F2236]">{quiz.time_limit_mins}</span> phút &middot; Số câu hỏi: <span className="font-mono font-medium text-[#0F2236]">{quiz.question_count}</span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/courses/${course.id}/exams`}>
                              <button
                                type="button"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] font-semibold text-xs border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] text-[#0F2236] hover:bg-[#EAF6FA] hover:border-[#7FBBDD] transition-colors shadow-xs"
                              >
                                {isInstructor ? "Quản lý bài thi" : "Làm bài thi"}
                              </button>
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
          <QuizSecuritySettingsModal open={Boolean(securityQuiz)} quiz={securityQuiz} onClose={() => setSecurityQuiz(null)} onUpdated={() => { setSecurityQuiz(null); void loadCourse(); }} />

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
