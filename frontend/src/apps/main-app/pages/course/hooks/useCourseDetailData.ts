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

import { useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { createSwrCache } from "../../../../../core/utils/swrCache";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import { useAuthStore } from "../../../../../stores/authStore";
import { useCourseContextStore } from "../../../../../stores/courseContextStore";
import type { AssignmentSummaryItem } from "../../../../../types/assessment";
import type { CourseDetail, CourseStatus, LOResponse } from "../../../../../types/course";
import type { QuestionBankResponse, QuestionResponse, QuizSummaryResponse } from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";

export type DetailTab = "overview" | "announcements" | "materials" | "assignments" | "roster";

const courseDetailCache = createSwrCache<CourseDetail>();
const assignmentsCache = createSwrCache<AssignmentSummaryItem[]>();
const quizzesCache = createSwrCache<QuizSummaryResponse[]>();

export const STATUS_CONFIRM_COPY: Record<CourseStatus, { title: string; desc: string }> = {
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

export function useCourseDetailData(courseId: string) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const me = useAuthStore((s) => s.me);
  const setActiveCourse = useCourseContextStore((s) => s.setActiveCourse);

  const cacheKey = `${me?.id || "anon"}:${courseId}`;
  const cachedCourse = courseDetailCache.get(cacheKey) ?? null;
  const [course, setCourse] = useState<CourseDetail | null>(cachedCourse);
  const [assignments, setAssignments] = useState<AssignmentSummaryItem[]>(
    () => assignmentsCache.get(cacheKey) ?? []
  );
  const [quizzes, setQuizzes] = useState<QuizSummaryResponse[]>(
    () => quizzesCache.get(courseId) ?? []
  );
  const [banks, setBanks] = useState<QuestionBankResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [hubFilter, setHubFilter] = useState<"ALL" | "ASSIGNMENT" | "QUIZ">("ALL");
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [reviewingQuiz, setReviewingQuiz] = useState<QuizSummaryResponse | null>(null);
  const [securityQuiz, setSecurityQuiz] = useState<QuizSummaryResponse | null>(null);
  const [loading, setLoading] = useState(!cachedCourse);

  const resolveTabFromUrl = useCallback((): DetailTab => {
    if (location.pathname.endsWith("/materials")) return "materials";
    if (location.pathname.endsWith("/assignments")) return "assignments";
    if (location.pathname.endsWith("/roster")) return "roster";
    const tabParam = searchParams.get("tab");
    if (tabParam === "materials" || searchParams.has("tutorMaterial")) return "materials";
    if (tabParam === "announcements" || tabParam === "assignments" || tabParam === "roster") return tabParam;
    return "overview";
  }, [location.pathname, searchParams]);

  const [activeTab, setActiveTabState] = useState<DetailTab>(resolveTabFromUrl);
  useEffect(() => {
    setActiveTabState(resolveTabFromUrl());
  }, [resolveTabFromUrl]);

  const [name, setName] = useState(cachedCourse?.name ?? "");
  const [credits, setCredits] = useState(cachedCourse?.credits ?? 3);
  const [syllabusHtml, setSyllabusHtml] = useState(cachedCourse?.syllabus_text ?? "");
  const [savingSyllabus, setSavingSyllabus] = useState(false);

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
    if (!courseDetailCache.has(cacheKey)) setLoading(true);
    try {
      const assignmentsPromise = assessmentService
        .listCourseAssignments(courseId)
        .then((list) => {
          assignmentsCache.set(cacheKey, list);
          setAssignments(list);
        })
        .catch(() => setAssignments([]));
      const quizzesPromise = examinationService
        .listQuizzes(courseId)
        .then((list) => {
          quizzesCache.set(cacheKey, list);
          setQuizzes(list);
        })
        .catch(() => setQuizzes([]));

      const detail = await courseService.getCourseDetail(courseId);
      courseDetailCache.set(cacheKey, detail);
      setCourse(detail);
      setName(detail.name);
      setCredits(detail.credits);
      setSyllabusHtml(detail.syllabus_text ?? "");
      setActiveCourse({ courseId: detail.id, role: detail.my_role ?? null, courseName: detail.name });
      void Promise.allSettled([assignmentsPromise, quizzesPromise]);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải chi tiết môn học.");
    } finally {
      setLoading(false);
    }
  }, [courseId, cacheKey, setActiveCourse]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  useEffect(() => {
    if (!quizModalOpen || !courseId) return;
    const isTeacher =
      course?.my_role === "INSTRUCTOR" || course?.my_role === "TA" || me?.system_role === "ADMIN";
    if (!isTeacher) return;
    let active = true;
    void Promise.all([
      examinationService.listQuestionBanks(courseId).catch(() => []),
      examinationService.listQuestions(courseId).catch(() => []),
    ]).then(([bankList, questionList]) => {
      if (!active) return;
      setBanks(bankList);
      setQuestions(questionList);
    });
    return () => {
      active = false;
    };
  }, [quizModalOpen, courseId, course?.my_role, me?.system_role]);

  const isInstructor = course?.my_role === "INSTRUCTOR" || me?.system_role === "ADMIN";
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
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu đề cương môn học.");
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
      showToast("error", err instanceof ApiError ? err.message : "Không thể chuyển trạng thái môn học.");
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
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa chuẩn đầu ra.");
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
      await courseService.reorderLearningObjectives(course.id, list.map((lo) => lo.id));
      showToast("success", "Đã cập nhật thứ tự chuẩn đầu ra.");
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể thay đổi thứ tự chuẩn đầu ra.");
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
      if (course) setAssignments(await assessmentService.listCourseAssignments(course.id));
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xuất bản bài tập.");
    } finally {
      setPublishingAssignmentId(null);
    }
  };

  return {
    course, setCourse, assignments, quizzes, banks, questions, hubFilter, setHubFilter,
    quizModalOpen, setQuizModalOpen, reviewingQuiz, setReviewingQuiz,
    securityQuiz, setSecurityQuiz, loading, activeTab, setActiveTabState,
    name, setName, credits, setCredits, syllabusHtml, setSyllabusHtml,
    savingSyllabus, importTplOpen, setImportTplOpen, loModalOpen, setLoModalOpen,
    editingLo, setEditingLo, deletingLo, setDeletingLo, deletingLoLoading,
    reordering, pendingStatusTarget, setPendingStatusTarget, transitioningStatus,
    assignmentModalOpen, setAssignmentModalOpen, publishingAssignmentId,
    isInstructor, isArchived, canEdit, loadCourse,
    handleSaveSyllabus, handleStatusTransition, handleDeleteLo, handleMoveLo, handlePublishAssignment,
  };
}
