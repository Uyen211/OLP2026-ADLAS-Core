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

import { useCallback, useEffect, useMemo, useState } from "react";
import { courseService } from "../../../../../services/courseService";
import { examinationService } from "../../../../../services/examinationService";
import { ApiError } from "../../../../../services/httpClient";
import { useAuthStore } from "../../../../../stores/authStore";
import type { BloomLevel, CourseDetail } from "../../../../../types/course";
import type {
  QuestionBankResponse,
  QuestionResponse,
  QuizSummaryResponse,
  RegradeStatus,
  RegradeSummaryResponse,
} from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";

export type ManagementTab = "bank" | "quizzes" | "regrades";

export function useExamManagement(courseId: string) {
  const me = useAuthStore((s) => s.me);
  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ManagementTab>("quizzes");

  const [banks, setBanks] = useState<QuestionBankResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [newBankName, setNewBankName] = useState("");
  const [creatingBank, setCreatingBank] = useState(false);
  const [filterBankId, setFilterBankId] = useState("");
  const [filterLoId, setFilterLoId] = useState("");
  const [filterBloom, setFilterBloom] = useState<BloomLevel | "">("");
  const [searchQuery, setSearchQuery] = useState("");

  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionResponse | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<QuestionResponse | null>(null);
  const [deletingQuestionLoading, setDeletingQuestionLoading] = useState(false);
  const [deletingBank, setDeletingBank] = useState<QuestionBankResponse | null>(null);
  const [deletingBankLoading, setDeletingBankLoading] = useState(false);

  const [quizzes, setQuizzes] = useState<QuizSummaryResponse[]>([]);
  const [createQuizOpen, setCreateQuizOpen] = useState(false);
  const [settingsQuiz, setSettingsQuiz] = useState<QuizSummaryResponse | null>(null);
  const [reviewingAttemptsQuiz, setReviewingAttemptsQuiz] = useState<QuizSummaryResponse | null>(null);
  const [publishingQuizId, setPublishingQuizId] = useState<string | null>(null);
  const [publishingGradesId, setPublishingGradesId] = useState<string | null>(null);

  const [selectedRegradeQuizId, setSelectedRegradeQuizId] = useState("");
  const [regradeStatusFilter, setRegradeStatusFilter] = useState<RegradeStatus | "">("");
  const [regrades, setRegrades] = useState<RegradeSummaryResponse[]>([]);
  const [loadingRegrades, setLoadingRegrades] = useState(false);
  const [reviewingRegrade, setReviewingRegrade] = useState<RegradeSummaryResponse | null>(null);

  const isInstructor =
    course?.my_role === "INSTRUCTOR" || course?.my_role === "TA" || me?.system_role === "ADMIN";

  const loadInstructorData = useCallback(async () => {
    if (!courseId) return;
    const [bankList, questionList, quizList] = await Promise.all([
      examinationService.listQuestionBanks(courseId),
      examinationService.listQuestions(courseId),
      examinationService.listQuizzes(courseId),
    ]);
    setBanks(bankList);
    setQuestions(questionList);
    setQuizzes(quizList);
    if (quizList.length > 0) setSelectedRegradeQuizId((prev) => prev || quizList[0].id);
  }, [courseId]);

  const loadAll = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const detail = await courseService.getCourseDetail(courseId);
      setCourse(detail);
      const instructorRole =
        detail.my_role === "INSTRUCTOR" || detail.my_role === "TA" || me?.system_role === "ADMIN";
      if (instructorRole) await loadInstructorData();
      else setQuizzes(await examinationService.listQuizzes(courseId));
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải dữ liệu Ngân hàng đề và Khảo thí.");
    } finally {
      setLoading(false);
    }
  }, [courseId, me?.system_role, loadInstructorData]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const loadRegrades = useCallback(async () => {
    if (!isInstructor || !selectedRegradeQuizId) {
      setRegrades([]);
      return;
    }
    setLoadingRegrades(true);
    try {
      setRegrades(await examinationService.listQuizRegrades(selectedRegradeQuizId, regradeStatusFilter || undefined));
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tải danh sách đơn phúc khảo.");
    } finally {
      setLoadingRegrades(false);
    }
  }, [isInstructor, selectedRegradeQuizId, regradeStatusFilter]);

  useEffect(() => {
    if (activeTab === "regrades") void loadRegrades();
  }, [activeTab, loadRegrades]);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    return questions.filter((item) => {
      if (filterBankId && item.bank_id !== filterBankId) return false;
      if (filterLoId && item.lo_id !== filterLoId) return false;
      if (filterBloom && item.bloom_level !== filterBloom) return false;
      if (qLower && !item.question_text.toLowerCase().includes(qLower)) return false;
      return true;
    });
  }, [questions, filterBankId, filterLoId, filterBloom, searchQuery]);

  const bankNameMap = useMemo(() => new Map(banks.map((b) => [b.id, b.category_name])), [banks]);
  const loCodeMap = useMemo(() => new Map((course?.learning_objectives || []).map((lo) => [lo.id, lo.code])), [course?.learning_objectives]);

  const handleCreateBank = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newBankName.trim();
    if (cleaned.length < 2) {
      showToast("error", "Tên danh mục ngân hàng phải có ít nhất 2 ký tự.");
      return;
    }
    setCreatingBank(true);
    try {
      await examinationService.createQuestionBank(courseId, { category_name: cleaned });
      setNewBankName("");
      showToast("success", `Đã tạo danh mục "${cleaned}".`);
      await loadInstructorData();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể tạo danh mục ngân hàng.");
    } finally {
      setCreatingBank(false);
    }
  };

  const handleDeleteBank = async () => {
    if (!deletingBank) return;
    setDeletingBankLoading(true);
    try {
      await examinationService.deleteQuestionBank(deletingBank.id);
      showToast("success", `Đã xóa danh mục "${deletingBank.category_name}".`);
      if (filterBankId === deletingBank.id) setFilterBankId("");
      setDeletingBank(null);
      await loadInstructorData();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa danh mục ngân hàng.");
    } finally {
      setDeletingBankLoading(false);
    }
  };

  const handleDeleteQuestion = async () => {
    if (!deletingQuestion) return;
    setDeletingQuestionLoading(true);
    try {
      const res = await examinationService.deleteQuestion(deletingQuestion.id);
      showToast("success", res.message);
      setDeletingQuestion(null);
      await loadInstructorData();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xóa câu hỏi.");
    } finally {
      setDeletingQuestionLoading(false);
    }
  };

  const handlePublishQuiz = async (quiz: QuizSummaryResponse) => {
    setPublishingQuizId(quiz.id);
    try {
      await examinationService.publishQuiz(quiz.id);
      showToast("success", `Đã xuất bản kỳ thi "${quiz.title}".`);
      await loadInstructorData();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể xuất bản kỳ thi.");
    } finally {
      setPublishingQuizId(null);
    }
  };

  const handlePublishGrades = async (quiz: QuizSummaryResponse) => {
    setPublishingGradesId(quiz.id);
    try {
      await examinationService.publishGrades(quiz.id);
      showToast("success", `Đã công bố điểm cho "${quiz.title}". Cửa sổ phúc khảo 48 giờ bắt đầu tính từ lúc này.`);
      await loadInstructorData();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể công bố điểm.");
    } finally {
      setPublishingGradesId(null);
    }
  };

  return {
    course, loading, activeTab, setActiveTab, banks, questions, newBankName, setNewBankName,
    creatingBank, filterBankId, setFilterBankId, filterLoId, setFilterLoId, filterBloom, setFilterBloom,
    searchQuery, setSearchQuery, questionModalOpen, setQuestionModalOpen, editingQuestion, setEditingQuestion,
    deletingQuestion, setDeletingQuestion, deletingQuestionLoading, deletingBank, setDeletingBank,
    deletingBankLoading, quizzes, createQuizOpen, setCreateQuizOpen, settingsQuiz, setSettingsQuiz,
    reviewingAttemptsQuiz, setReviewingAttemptsQuiz, publishingQuizId, publishingGradesId,
    selectedRegradeQuizId, setSelectedRegradeQuizId, regradeStatusFilter, setRegradeStatusFilter,
    regrades, loadingRegrades, reviewingRegrade, setReviewingRegrade, isInstructor,
    filteredQuestions, bankNameMap, loCodeMap, loadInstructorData, loadRegrades,
    handleCreateBank, handleDeleteBank, handleDeleteQuestion, handlePublishQuiz, handlePublishGrades,
  };
}
export type ExamManagementState = ReturnType<typeof useExamManagement>;
