/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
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
  Lock,
  Plus,
  Save,
  Send,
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
import { PillTabs, type PillTabItem } from "../../components/PillTabs";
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

type DetailTab = "syllabus" | "los" | "assignments" | "roster";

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
  const [searchParams, setSearchParams] = useSearchParams();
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
  const tabParam = searchParams.get("tab") as DetailTab | null;
  const [activeTab, setActiveTabState] = useState<DetailTab>(
    tabParam && ["syllabus", "los", "assignments", "roster"].includes(tabParam)
      ? tabParam
      : "syllabus"
  );

  useEffect(() => {
    if (tabParam && ["syllabus", "los", "assignments", "roster"].includes(tabParam)) {
      setActiveTabState(tabParam);
    }
  }, [tabParam]);

  const setActiveTab = (next: DetailTab) => {
    setActiveTabState(next);
    if (next === "syllabus") {
      setSearchParams({});
    } else {
      setSearchParams({ tab: next });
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
      examinationService.listQuestionBanks(courseId).then(setBanks).catch(() => setBanks([]));
      examinationService.listQuestions(courseId).then(setQuestions).catch(() => setQuestions([]));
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

  const overviewTabs: PillTabItem<DetailTab>[] = [
    {
      value: "syllabus",
      label: "Đề cương",
      icon: <BookOpen className="h-4 w-4" />,
    },
    {
      value: "los",
      label: "Chuẩn đầu ra (CLO)",
      count: course?.learning_objectives.length ?? 0,
      icon: <Target className="h-4 w-4" />,
    },
  ];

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
            <Link
              to="/courses"
              className="mb-3 inline-flex items-center gap-1.5 font-mm-ui text-sm font-medium text-mm-text-secondary hover:text-mm-heading"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Môn học của tôi</span>
            </Link>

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

                <h1 className="font-mm-display text-[31px] font-semibold tracking-tight text-mm-heading">
                  {course.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {course.my_role === "STUDENT" && (
                  <Link to={`/courses/${course.id}/my-grades`}>
                    <MmButton variant="secondary"><ClipboardCheck className="h-4 w-4"/><span>Điểm của tôi</span></MmButton>
                  </Link>
                )}
                {isInstructor && (
                  <Link to={`/courses/${course.id}/gradebook`}>
                    <MmButton variant="secondary"><ClipboardCheck className="h-4 w-4" /><span>Mở sổ điểm</span></MmButton>
                  </Link>
                )}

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
                  <MmButton size="sm" variant="secondary" onClick={() => setActiveTab("los")}>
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

          {(activeTab === "syllabus" || activeTab === "los") && (
            <PillTabs items={overviewTabs} value={activeTab} onChange={setActiveTab} />
          )}

          {activeTab === "syllabus" && (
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

          {activeTab === "los" && (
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
            <MmCard variant="standard" className="space-y-4">
              <div className="flex flex-col justify-between gap-3 border-b border-mm-divider pb-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-mm-display text-lg font-semibold text-mm-heading">
                    Bài tập, Đồ án &amp; Kiểm tra
                  </h2>
                  <p className="font-mm-ui text-xs text-mm-text-muted">
                    Quản lý tập trung bài tập nộp sản phẩm và bài kiểm tra từ ngân hàng câu hỏi
                  </p>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-2">
                    <MmButton
                      variant="secondary"
                      size="sm"
                      onClick={() => setQuizModalOpen(true)}
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      <span>Tạo bài kiểm tra</span>
                    </MmButton>
                    <MmButton
                      variant="brand"
                      size="sm"
                      onClick={() => setAssignmentModalOpen(true)}
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tạo bài tập / Đồ án</span>
                    </MmButton>
                  </div>
                )}
              </div>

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
                    className={`rounded-full px-3.5 py-1.5 font-mm-ui text-xs font-semibold transition-colors ${
                      hubFilter === tab.id
                        ? "bg-mm-blue-primary text-white"
                        : "bg-mm-btn-secondary text-mm-text-secondary hover:bg-mm-divider"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {assignments.length === 0 && quizzes.length === 0 ? (
                <p className="py-8 text-center font-mm-ui text-sm text-mm-text-muted">
                  Chưa có bài tập hoặc bài kiểm tra nào trong môn học này.
                </p>
              ) : (
                <div className="grid gap-3">
                  {(hubFilter === "ALL" || hubFilter === "ASSIGNMENT") &&
                    assignments.map((item) => {
                      const isDraft = item.is_published === false;
                      return (
                        <div
                          key={`asg-${item.id}`}
                          className="flex flex-col justify-between gap-3 rounded-mm-card border border-mm-divider bg-white p-4 transition-colors hover:border-mm-blue-hover/60 lg:flex-row lg:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                                Bài tập / Đồ án
                              </span>
                              <Link
                                to={`/courses/${course.id}/assignments/${item.id}`}
                                className="font-mm-display text-base font-semibold text-mm-heading transition-colors hover:text-mm-blue-hover"
                              >
                                {item.title}
                              </Link>
                              {isDraft && (
                                <span className="rounded-full bg-mm-btn-secondary px-2.5 py-0.5 font-mm-ui text-xs font-medium text-mm-text-secondary">
                                  Bản nháp
                                </span>
                              )}
                              {item.is_viva_required && (
                                <span className="rounded-full bg-mm-blue-light/35 px-2.5 py-0.5 font-mm-ui text-xs font-medium text-mm-blue-deep">
                                  Vấn đáp Viva ({item.viva_question_count} câu)
                                </span>
                              )}
                            </div>
                            <p className="font-mm-data text-xs text-mm-text-secondary">
                              Hạn nộp: {new Date(item.due_date).toLocaleString("vi-VN")} · Đã nộp: {item.submission_count} phiên bản
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/courses/${course.id}/assignments/${item.id}/groups`}>
                              <MmButton variant="secondary" size="sm">
                                <Users className="h-3.5 w-3.5 text-[#F58B05]" />
                                <span>Nhóm &amp; Đề tài</span>
                              </MmButton>
                            </Link>
                            {canEdit && isDraft && (
                              <MmButton
                                variant="brand"
                                size="sm"
                                loading={publishingAssignmentId === item.id}
                                onClick={() => void handlePublishAssignment(item.id)}
                              >
                                <Send className="h-3.5 w-3.5" />
                                <span>Xuất bản</span>
                              </MmButton>
                            )}
                            {isInstructor && (
                              <Link to={`/courses/${course.id}/assignments/${item.id}/rubric`}>
                                <MmButton variant="secondary" size="sm">
                                  <ClipboardList className="h-3.5 w-3.5" />
                                  <span>Rubric</span>
                                </MmButton>
                              </Link>
                            )}
                            <Link to={`/courses/${course.id}/assignments/${item.id}`}>
                              <MmButton variant="secondary" size="sm">
                                <span>{isInstructor ? "Xem & Chấm bài" : "Mở bài tập"}</span>
                              </MmButton>
                            </Link>
                          </div>
                        </div>
                      );
                    })}

                  {(hubFilter === "ALL" || hubFilter === "QUIZ") &&
                    quizzes.map((quiz) => (
                      <div
                        key={`quiz-${quiz.id}`}
                        className="flex flex-col justify-between gap-3 rounded-mm-card border border-mm-divider bg-white p-4 transition-colors hover:border-mm-blue-hover/60 lg:flex-row lg:items-center"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
                              Kiểm tra / Thi
                            </span>
                            <span className="font-mm-display text-base font-semibold text-mm-heading">
                              {quiz.title}
                            </span>
                            <span className="rounded-full bg-mm-btn-secondary px-2.5 py-0.5 font-mm-ui text-xs font-medium text-mm-text-secondary">
                              {quiz.status === "PUBLISHED" ? "Đang mở" : quiz.status === "CLOSED" ? "Đã đóng" : "Bản nháp"}
                            </span>
                          </div>
                          <p className="font-mm-data text-xs text-mm-text-secondary">
                            Thời lượng: {quiz.time_limit_mins} phút · Chế độ: {quiz.security_mode === "PRACTICE" ? "Luyện tập" : quiz.security_mode === "REMOTE_PROCTORED" ? "Giám sát từ xa" : "Tiêu chuẩn"} · Tối đa {quiz.max_attempts} lượt
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {isInstructor ? (
                            <>
                              <MmButton
                                variant="secondary"
                                size="sm"
                                onClick={() => setSecurityQuiz(quiz)}
                              >
                                <Lock className="h-3.5 w-3.5" />
                                <span>Cấu hình</span>
                              </MmButton>
                              <MmButton
                                variant="secondary"
                                size="sm"
                                onClick={() => setReviewingQuiz(quiz)}
                              >
                                <ClipboardCheck className="h-3.5 w-3.5" />
                                <span>Giám sát &amp; Hủy bài</span>
                              </MmButton>
                              <Link to={`/courses/${course.id}/exams`}>
                                <MmButton variant="secondary" size="sm">
                                  <span>Quản lý đề</span>
                                </MmButton>
                              </Link>
                            </>
                          ) : (
                            <Link to={`/courses/${course.id}/exams/${quiz.id}/take`}>
                              <MmButton variant="brand" size="sm">
                                <span>Vào làm bài</span>
                              </MmButton>
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </MmCard>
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
