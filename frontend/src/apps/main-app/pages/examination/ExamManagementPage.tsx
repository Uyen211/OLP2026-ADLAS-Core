// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookMarked,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  FileCheck2,
  FolderPlus,
  KeyRound,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import { courseService } from "../../../../services/courseService";
import { examinationService } from "../../../../services/examinationService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type { BloomLevel, CourseDetail } from "../../../../types/course";
import type {
  QuestionBankResponse,
  QuestionResponse,
  QuizSummaryResponse,
  RegradeStatus,
  RegradeSummaryResponse,
} from "../../../../types/examination";
import { Badge, Button, Card, Skeleton } from "../../../../components/ui";
import { BloomBadge } from "../../components/BloomBadge";
import { ConfirmModal } from "../../components/ConfirmModal";
import { MathCodeContent } from "../../components/MathCodeContent";
import { QuizAttemptReviewModal } from "./QuizAttemptReviewModal";
import { PillTabs, type PillTabItem } from "../../components/PillTabs";
import { showToast } from "../../components/Toast";
import { StudentLayout } from "../../layouts/StudentLayout";
import { TeacherLayout } from "../../layouts/TeacherLayout";

const EXAM_INPUT_CLASS =
  "w-full min-h-[40px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20";
import { CreateQuizMatrixModal } from "./CreateQuizMatrixModal";
import {
  BLOOM_OPTIONS,
  formatDateTime,
  formatScore,
  getLastSubmissionStorageKey,
  GRADE_RELEASE_LABELS,
  QUESTION_TYPE_LABELS,
  QUIZ_STATUS_META,
  REGRADE_SCOPE_LABELS,
  REGRADE_STATUS_META,
  SECURITY_MODE_LABELS,
  toNumeric,
} from "./examHelpers";
import { QuestionFormModal } from "./QuestionFormModal";
import { QuizSecuritySettingsModal } from "./QuizSecuritySettingsModal";
import { RegradeReviewModal } from "./RegradeReviewModal";

type ManagementTab = "bank" | "quizzes" | "regrades";

export const ExamManagementPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.me);

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ManagementTab>("quizzes");

  // Bank & Questions state
  const [banks, setBanks] = useState<QuestionBankResponse[]>([]);
  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [newBankName, setNewBankName] = useState("");
  const [creatingBank, setCreatingBank] = useState(false);
  const [filterBankId, setFilterBankId] = useState("");
  const [filterLoId, setFilterLoId] = useState("");
  const [filterBloom, setFilterBloom] = useState<BloomLevel | "">("");
  const [searchQuery, setSearchQuery] = useState("");

  // Question modals
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionResponse | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<QuestionResponse | null>(null);
  const [deletingQuestionLoading, setDeletingQuestionLoading] = useState(false);
  const [deletingBank, setDeletingBank] = useState<QuestionBankResponse | null>(null);
  const [deletingBankLoading, setDeletingBankLoading] = useState(false);

  // Quizzes state
  const [quizzes, setQuizzes] = useState<QuizSummaryResponse[]>([]);
  const [createQuizOpen, setCreateQuizOpen] = useState(false);
  const [settingsQuiz, setSettingsQuiz] = useState<QuizSummaryResponse | null>(null);
  const [reviewingAttemptsQuiz, setReviewingAttemptsQuiz] = useState<QuizSummaryResponse | null>(null);
  const [publishingQuizId, setPublishingQuizId] = useState<string | null>(null);
  const [publishingGradesId, setPublishingGradesId] = useState<string | null>(null);

  // Regrades state
  const [selectedRegradeQuizId, setSelectedRegradeQuizId] = useState("");
  const [regradeStatusFilter, setRegradeStatusFilter] = useState<RegradeStatus | "">("");
  const [regrades, setRegrades] = useState<RegradeSummaryResponse[]>([]);
  const [loadingRegrades, setLoadingRegrades] = useState(false);
  const [reviewingRegrade, setReviewingRegrade] =
    useState<RegradeSummaryResponse | null>(null);

  const isInstructor =
    course?.my_role === "INSTRUCTOR" ||
    course?.my_role === "TA" ||
    me?.system_role === "ADMIN";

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
    if (quizList.length > 0) {
      setSelectedRegradeQuizId((prev) => prev || quizList[0].id);
    }
  }, [courseId]);

  const loadAll = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const detail = await courseService.getCourseDetail(courseId);
      setCourse(detail);
      const instructorRole =
        detail.my_role === "INSTRUCTOR" ||
        detail.my_role === "TA" ||
        me?.system_role === "ADMIN";

      if (instructorRole) {
        await loadInstructorData();
      } else {
        const quizList = await examinationService.listQuizzes(courseId);
        setQuizzes(quizList);
      }
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError
          ? err.message
          : "Không thể tải dữ liệu Ngân hàng đề và Khảo thí."
      );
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
      const list = await examinationService.listQuizRegrades(
        selectedRegradeQuizId,
        regradeStatusFilter || undefined
      );
      setRegrades(list);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError
          ? err.message
          : "Không thể tải danh sách đơn phúc khảo."
      );
    } finally {
      setLoadingRegrades(false);
    }
  }, [isInstructor, selectedRegradeQuizId, regradeStatusFilter]);

  useEffect(() => {
    if (activeTab === "regrades") {
      void loadRegrades();
    }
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

  const bankNameMap = useMemo(() => {
    const map = new Map<string, string>();
    banks.forEach((b) => map.set(b.id, b.category_name));
    return map;
  }, [banks]);

  const loCodeMap = useMemo(() => {
    const map = new Map<string, string>();
    course?.learning_objectives.forEach((lo) => map.set(lo.id, lo.code));
    return map;
  }, [course?.learning_objectives]);

  const handleCreateBank = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = newBankName.trim();
    if (cleaned.length < 2) {
      showToast("error", "Tên danh mục ngân hàng phải có ít nhất 2 ký tự.");
      return;
    }
    setCreatingBank(true);
    try {
      await examinationService.createQuestionBank(courseId, {
        category_name: cleaned,
      });
      setNewBankName("");
      showToast("success", `Đã tạo danh mục "${cleaned}".`);
      await loadInstructorData();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tạo danh mục ngân hàng."
      );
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
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xóa danh mục ngân hàng."
      );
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
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xóa câu hỏi."
      );
    } finally {
      setDeletingQuestionLoading(false);
    }
  };

  const handlePublishQuiz = async (quiz: QuizSummaryResponse) => {
    setPublishingQuizId(quiz.id);
    try {
      await examinationService.publishQuiz(quiz.id);
      showToast(
        "success",
        `Đã xuất bản kỳ thi "${quiz.title}" và đóng băng đề Snapshot.`
      );
      await loadInstructorData();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xuất bản kỳ thi."
      );
    } finally {
      setPublishingQuizId(null);
    }
  };

  const handlePublishGrades = async (quiz: QuizSummaryResponse) => {
    setPublishingGradesId(quiz.id);
    try {
      await examinationService.publishGrades(quiz.id);
      showToast(
        "success",
        `Đã công bố điểm cho "${quiz.title}". Cửa sổ phúc khảo 48 giờ bắt đầu tính từ lúc này.`
      );
      await loadInstructorData();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể công bố điểm."
      );
    } finally {
      setPublishingGradesId(null);
    }
  };

  const Layout = isInstructor ? TeacherLayout : StudentLayout;

  const tabs: PillTabItem<ManagementTab>[] = [
    {
      value: "bank",
      label: "Ngân hàng câu hỏi",
      count: questions.length,
      icon: <BookMarked className="h-4 w-4" />,
    },
    {
      value: "quizzes",
      label: "Kỳ thi & Phòng thi",
      count: quizzes.length,
      icon: <ClipboardCheck className="h-4 w-4" />,
    },
    {
      value: "regrades",
      label: "Đơn phúc khảo",
      count: regrades.filter((r) => r.status === "PENDING").length || undefined,
      icon: <FileCheck2 className="h-4 w-4" />,
    },
  ];

  return (
    <Layout>
      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-72 rounded-[var(--radius-md)]" />
          <Skeleton className="h-64 w-full rounded-[var(--radius-lg)]" />
        </div>
      ) : !course ? (
        <Card className="py-12 text-center">
          <p className="text-base text-[var(--ink-secondary)]">
            Không tìm thấy môn học hoặc bạn không có quyền truy cập.
          </p>
          <Link to="/courses" className="mt-4 inline-block">
            <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              Quay lại danh sách môn học
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)] px-6 py-5 sm:px-8">
            {!isInstructor && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-6 top-4 hidden opacity-80 sm:block"
              >
                <RoughDoodle variant="compass" size={38} className="text-[var(--color-cerulean)]" />
              </div>
            )}
            <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p
                  translate="no"
                  className="font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]"
                >
                  {course.course_code} · {course.section_code} · {course.semester}
                </p>
                <div className="mt-1.5 flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--color-cerulean)]">
                    <DoodleIcon name="shield-check" size={18} />
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
                    Ngân hàng đề &amp; Khảo thí
                  </h1>
                </div>
              </div>

              {isInstructor && (
                <div className="flex flex-wrap items-center gap-2.5">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<Plus className="h-4 w-4" />}
                    onClick={() => {
                      setEditingQuestion(null);
                      setQuestionModalOpen(true);
                    }}
                    disabled={banks.length === 0}
                  >
                    Soạn câu hỏi
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<ClipboardCheck className="h-4 w-4" />}
                    onClick={() => setCreateQuizOpen(true)}
                    disabled={banks.length === 0}
                  >
                    Tạo đề theo ma trận
                  </Button>
                </div>
              )}
            </div>
          </div>

          {isInstructor ? (
            <>
              <PillTabs items={tabs} value={activeTab} onChange={setActiveTab} />

              {activeTab === "bank" && (
                <div className="space-y-5">
                  <Card className="space-y-4">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                      <div>
                        <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                          Chương / Danh mục ngân hàng câu hỏi
                        </h2>
                        <p className="text-xs text-[var(--ink-secondary)]">
                          Tổ chức câu hỏi theo chương để bốc đề ngẫu nhiên theo ma trận Snapshot
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link to={`/courses/${courseId}/question-bank`}>
                          <Button
                            variant="secondary"
                            size="sm"
                            leftIcon={<Sparkles className="h-4 w-4" />}
                          >
                            Thư mục đa cấp &amp; Trích xuất AI
                          </Button>
                        </Link>
                        <form
                          onSubmit={handleCreateBank}
                          className="flex w-full max-w-md items-center gap-2"
                        >
                          <input
                            type="text"
                            value={newBankName}
                            onChange={(e) => setNewBankName(e.target.value)}
                            placeholder="Tên chương mới (vd: Chương 1 - Độ phức tạp)"
                            className={EXAM_INPUT_CLASS}
                          />
                          <Button
                            type="submit"
                            variant="primary"
                            size="sm"
                            loading={creatingBank}
                            leftIcon={<FolderPlus className="h-4 w-4" />}
                            className="shrink-0"
                          >
                            Tạo chương
                          </Button>
                        </form>
                      </div>
                    </div>

                    {banks.length === 0 ? (
                      <p className="text-sm text-[var(--ink-secondary)]">
                        Chưa có danh mục nào. Hãy tạo ít nhất 1 chương trước khi soạn câu hỏi.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setFilterBankId("")}
                          className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                            filterBankId === ""
                              ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-[var(--ink-on-navy)]"
                              : "border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-secondary)] hover:bg-[var(--color-sky-mist)]"
                          }`}
                        >
                          <span>Tất cả chương</span>
                          <span className="font-mono tabular-nums opacity-80">
                            ({questions.length})
                          </span>
                        </button>
                        {banks.map((bank) => (
                          <div
                            key={bank.id}
                            className={`inline-flex items-center gap-1 rounded-[var(--radius-pill)] border pl-3.5 pr-1.5 py-1 text-xs font-semibold transition-colors ${
                              filterBankId === bank.id
                                ? "border-[var(--color-cerulean)] bg-[var(--color-sky-mist)] text-[var(--ink-primary)]"
                                : "border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-primary)] hover:bg-[var(--color-sky-whisper)]"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setFilterBankId(bank.id)}
                              className="inline-flex items-center gap-1.5"
                            >
                              <span>{bank.category_name}</span>
                              <span className="font-mono text-[11px] tabular-nums opacity-75">
                                ({bank.question_count})
                              </span>
                            </button>
                            <button
                              type="button"
                              title="Xóa danh mục"
                              aria-label={`Xóa danh mục ${bank.category_name}`}
                              onClick={() => setDeletingBank(bank)}
                              className="ml-1 rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--status-danger-bg)] hover:text-[var(--status-danger)]"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>

                  <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] overflow-hidden">
                    <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] px-6 py-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="relative">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm nội dung câu hỏi…"
                            className={`${EXAM_INPUT_CLASS} pl-9`}
                          />
                        </div>

                        <select
                          aria-label="Lọc theo Chuẩn đầu ra"
                          value={filterLoId}
                          onChange={(e) => setFilterLoId(e.target.value)}
                          className={EXAM_INPUT_CLASS}
                        >
                          <option value="">Tất cả Chuẩn đầu ra (LO)</option>
                          {course.learning_objectives.map((lo) => (
                            <option key={lo.id} value={lo.id}>
                              {lo.code} - {lo.description}
                            </option>
                          ))}
                        </select>

                        <select
                          aria-label="Lọc theo mức Bloom"
                          value={filterBloom}
                          onChange={(e) =>
                            setFilterBloom(e.target.value as BloomLevel | "")
                          }
                          className={EXAM_INPUT_CLASS}
                        >
                          <option value="">Tất cả mức nhận thức Bloom</option>
                          {BLOOM_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <Button
                        variant="primary"
                        size="sm"
                        disabled={banks.length === 0}
                        leftIcon={<Plus className="h-4 w-4" />}
                        onClick={() => {
                          setEditingQuestion(null);
                          setQuestionModalOpen(true);
                        }}
                      >
                        Thêm câu hỏi
                      </Button>
                    </div>

                    {filteredQuestions.length === 0 ? (
                      <div className="p-12 text-center">
                        <BookMarked className="mx-auto mb-3 h-9 w-9 text-[var(--ink-muted)]" />
                        <p className="text-sm text-[var(--ink-secondary)]">
                          Chưa có câu hỏi nào khớp với bộ lọc hiện tại.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)]">
                        {filteredQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="flex flex-col justify-between gap-4 px-6 py-4 transition-colors hover:bg-[var(--color-sky-whisper)] sm:flex-row sm:items-start"
                          >
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                                  #{idx + 1}
                                </span>
                                <Badge variant="neutral">
                                  {bankNameMap.get(q.bank_id) ?? "Danh mục"}
                                </Badge>
                                {q.lo_id && loCodeMap.get(q.lo_id) && (
                                  <Badge variant="sky">
                                    <span translate="no" className="font-mono">
                                      {loCodeMap.get(q.lo_id)}
                                    </span>
                                  </Badge>
                                )}
                                <BloomBadge level={q.bloom_level} />
                                <Badge variant="neutral">
                                  {QUESTION_TYPE_LABELS[q.question_type]}
                                </Badge>
                                <span className="font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                                  {toNumeric(q.default_points)} điểm
                                </span>
                              </div>

                              <MathCodeContent
                                content={q.question_text}
                                className="text-sm text-[var(--ink-primary)]"
                              />

                              <div className="grid grid-cols-1 gap-1.5 pt-1 sm:grid-cols-2">
                                {q.options.map((opt) => (
                                  <div
                                    key={opt.key}
                                    className={`flex items-start gap-2 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs ${
                                      opt.is_correct
                                        ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success)] font-medium"
                                        : "border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] text-[var(--ink-secondary)]"
                                    }`}
                                  >
                                    <span className="font-mono font-semibold">
                                      {opt.key}.
                                    </span>
                                    <MathCodeContent
                                      content={opt.text}
                                      inline
                                      className="text-xs text-inherit"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                title="Chỉnh sửa câu hỏi"
                                aria-label="Chỉnh sửa câu hỏi"
                                onClick={() => {
                                  setEditingQuestion(q);
                                  setQuestionModalOpen(true);
                                }}
                                className="rounded-[var(--radius-sm)] p-2 text-[var(--color-sky-link)] hover:bg-[var(--color-sky-mist)]"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="Xóa câu hỏi"
                                aria-label="Xóa câu hỏi"
                                onClick={() => setDeletingQuestion(q)}
                                className="rounded-[var(--radius-sm)] p-2 text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)]"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              )}

              {activeTab === "quizzes" && (
                <div className="space-y-4">
                  {quizzes.length === 0 ? (
                    <Card className="py-12 text-center">
                      <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-[var(--ink-muted)]" />
                      <p className="text-base font-semibold text-[var(--ink-primary)]">
                        Chưa có kỳ thi nào trong môn học này
                      </p>
                      <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                        Tạo đề thi theo ma trận bốc đề Snapshot để bắt đầu tổ chức kiểm tra.
                      </p>
                      <div className="mt-4">
                        <Button
                          variant="primary"
                          disabled={banks.length === 0}
                          leftIcon={<Plus className="h-4 w-4" />}
                          onClick={() => setCreateQuizOpen(true)}
                        >
                          Tạo đề thi đầu tiên
                        </Button>
                      </div>
                    </Card>
                  ) : (
                    quizzes.map((quiz) => {
                      const statusMeta = QUIZ_STATUS_META[quiz.status];
                      return (
                        <Card key={quiz.id} className="transition-colors hover:border-[var(--color-cerulean)]">
                          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                            <div className="space-y-2.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded-[var(--radius-pill)] px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                                >
                                  {statusMeta.label}
                                </span>
                                <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" />}>
                                  <span className="font-mono tabular-nums">
                                    {quiz.time_limit_mins} phút · {quiz.question_count} câu
                                  </span>
                                </Badge>
                                <Badge variant="sky" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
                                  {SECURITY_MODE_LABELS[quiz.security_mode]}
                                </Badge>
                                {quiz.has_passcode && (
                                  <Badge variant="warning" icon={<KeyRound className="h-3.5 w-3.5" />}>
                                    <span translate="no" className="font-mono">
                                      Passcode: {quiz.passcode ?? "Đã đặt"}
                                    </span>
                                  </Badge>
                                )}
                              </div>

                              <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                                {quiz.title}
                              </h2>

                              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-[var(--ink-secondary)]">
                                <span className="font-mono tabular-nums">
                                  Mở đề: {formatDateTime(quiz.available_from)}
                                </span>
                                <span className="font-mono tabular-nums">
                                  Đóng đề: {formatDateTime(quiz.available_until)}
                                </span>
                                <span>
                                  Công bố điểm:{" "}
                                  {GRADE_RELEASE_LABELS[quiz.grade_release_policy]}
                                </span>
                                {quiz.late_entry_minutes > 0 && (
                                  <span>
                                    Cho vào muộn:{" "}
                                    <span className="font-mono tabular-nums">
                                      {quiz.late_entry_minutes}
                                    </span>{" "}
                                    phút (
                                    {quiz.late_entry_policy === "FULL_DURATION"
                                      ? "đủ thời lượng"
                                      : "co tới hạn vào muộn"}
                                    )
                                  </span>
                                )}
                                {quiz.grades_published_at && (
                                  <span className="font-medium text-[var(--status-success)]">
                                    Đã công bố điểm lúc:{" "}
                                    {formatDateTime(quiz.grades_published_at)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                leftIcon={<Settings className="h-4 w-4" />}
                                onClick={() => setSettingsQuiz(quiz)}
                              >
                                Cấu hình phòng thi
                              </Button>

                              {quiz.status !== "DRAFT" && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<ShieldCheck className="h-4 w-4" />}
                                  onClick={() => setReviewingAttemptsQuiz(quiz)}
                                >
                                  Giám sát &amp; Phán quyết
                                </Button>
                              )}

                              {quiz.status === "DRAFT" && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  loading={publishingQuizId === quiz.id}
                                  leftIcon={<Send className="h-4 w-4" />}
                                  onClick={() => handlePublishQuiz(quiz)}
                                >
                                  Xuất bản đề
                                </Button>
                              )}

                              {quiz.status !== "DRAFT" && !quiz.grades_published_at && (
                                <Button
                                  variant="navy"
                                  size="sm"
                                  loading={publishingGradesId === quiz.id}
                                  leftIcon={<Award className="h-4 w-4" />}
                                  onClick={() => handlePublishGrades(quiz)}
                                >
                                  Công bố điểm
                                </Button>
                              )}
                            </div>
                          </div>
                        </Card>
                      );
                    })
                  )}
                </div>
              )}

              {activeTab === "regrades" && (
                <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                        Danh sách đơn phúc khảo (cửa sổ 48 giờ)
                      </h2>
                      <p className="text-xs text-[var(--ink-secondary)]">
                        Duyệt phúc khảo cá nhân hoặc Chấm lại toàn lớp khi đề gốc sai đáp án
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        aria-label="Chọn kỳ thi"
                        value={selectedRegradeQuizId}
                        onChange={(e) => setSelectedRegradeQuizId(e.target.value)}
                        className={`${EXAM_INPUT_CLASS} w-64`}
                      >
                        {quizzes.length === 0 && (
                          <option value="">Chưa có kỳ thi</option>
                        )}
                        {quizzes.map((q) => (
                          <option key={q.id} value={q.id}>
                            {q.title}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label="Lọc trạng thái phúc khảo"
                        value={regradeStatusFilter}
                        onChange={(e) =>
                          setRegradeStatusFilter(e.target.value as RegradeStatus | "")
                        }
                        className={`${EXAM_INPUT_CLASS} w-44`}
                      >
                        <option value="">Tất cả trạng thái</option>
                        <option value="PENDING">Chờ duyệt</option>
                        <option value="APPROVED">Đã chấp thuận</option>
                        <option value="REJECTED">Đã từ chối</option>
                      </select>
                    </div>
                  </div>

                  {loadingRegrades ? (
                    <div className="p-8 text-center text-sm text-[var(--ink-secondary)]">
                      Đang tải danh sách đơn phúc khảo…
                    </div>
                  ) : regrades.length === 0 ? (
                    <div className="p-12 text-center">
                      <CheckCircle2 className="mx-auto mb-3 h-9 w-9 text-[var(--ink-muted)]" />
                      <p className="text-sm text-[var(--ink-secondary)]">
                        Không có đơn phúc khảo nào cho kỳ thi đã chọn.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {regrades.map((req) => {
                        const statusMeta = REGRADE_STATUS_META[req.status];
                        return (
                          <div
                            key={req.id}
                            className="flex flex-col justify-between gap-4 px-6 py-4 transition-colors hover:bg-[var(--color-sky-whisper)] sm:flex-row sm:items-start"
                          >
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex items-center rounded-[var(--radius-pill)] px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                                >
                                  {statusMeta.label}
                                </span>
                                <Badge variant="neutral">
                                  {REGRADE_SCOPE_LABELS[req.regrade_scope]}
                                </Badge>
                                <span className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                                  Điểm cũ: {formatScore(req.old_score)}
                                  {req.new_score !== null &&
                                    req.new_score !== undefined &&
                                    ` → Điểm mới: ${formatScore(req.new_score)}`}
                                </span>
                                <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                                  Gửi lúc: {formatDateTime(req.created_at)}
                                </span>
                              </div>

                              <p className="text-sm text-[var(--ink-primary)]">
                                {req.student_reason}
                              </p>

                              {req.reviewer_feedback && (
                                <p className="text-xs text-[var(--ink-secondary)]">
                                  Phản hồi Giảng viên: {req.reviewer_feedback}
                                </p>
                              )}
                            </div>

                            {req.status === "PENDING" && (
                              <Button
                                variant="primary"
                                size="sm"
                                className="shrink-0"
                                onClick={() => setReviewingRegrade(req)}
                              >
                                Xử lý đơn
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </>
          ) : (
            /* STUDENT VIEW (Assessment Entry) */
            <div className="space-y-4">
              {quizzes.length === 0 ? (
                <Card className="border-[var(--border-sky)] bg-[var(--color-sky-whisper)] py-12 text-center">
                  <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--color-cerulean)]">
                    <DoodleIcon name="list-checks" size={26} />
                  </div>
                  <p className="text-base font-medium text-[var(--ink-primary)]">
                    Hiện chưa có kỳ thi nào được xuất bản trong môn học này.
                  </p>
                </Card>
              ) : (
                quizzes.map((quiz) => {
                  const statusMeta = QUIZ_STATUS_META[quiz.status];
                  const savedSubId = localStorage.getItem(
                    getLastSubmissionStorageKey(quiz.id)
                  );
                  return (
                    <Card
                      key={quiz.id}
                      className="border-[var(--border-sky)]/80 transition-all hover:-translate-y-0.5 hover:border-[var(--color-cerulean)] hover:shadow-[var(--shadow-sm)]"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-[var(--radius-pill)] px-3 py-0.5 text-xs font-semibold ${statusMeta.className}`}
                            >
                              {statusMeta.label}
                            </span>
                            <Badge variant="neutral" icon={<Clock className="h-3.5 w-3.5" />}>
                              <span className="font-mono tabular-nums">
                                {quiz.time_limit_mins} phút · {quiz.question_count} câu
                              </span>
                            </Badge>
                            {quiz.has_passcode && (
                              <Badge variant="warning" icon={<KeyRound className="h-3.5 w-3.5" />}>
                                Yêu cầu Passcode
                              </Badge>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-sky-ice)] text-[var(--color-cerulean)]">
                              <DoodleIcon name="list-checks" size={16} />
                            </span>
                            <h2 className="font-display text-xl font-semibold text-[var(--ink-primary)]">
                              {quiz.title}
                            </h2>
                          </div>

                          <p className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                            Khung giờ mở đề: {formatDateTime(quiz.available_from)} —{" "}
                            {formatDateTime(quiz.available_until)}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5">
                          {savedSubId && (
                            <Button
                              variant="secondary"
                              size="sm"
                              leftIcon={<Award className="h-4 w-4" />}
                              onClick={() =>
                                navigate(
                                  `/courses/${course.id}/exams/${quiz.id}/result?submissionId=${savedSubId}`
                                )
                              }
                            >
                              Xem kết quả
                            </Button>
                          )}
                          <Button
                            variant="primary"
                            size="sm"
                            leftIcon={<Play className="h-4 w-4" />}
                            onClick={() =>
                              navigate(`/courses/${course.id}/exams/${quiz.id}/take`)
                            }
                          >
                            Vào phòng thi
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {course && isInstructor && (
        <>
          <QuestionFormModal
            open={questionModalOpen}
            courseId={course.id}
            banks={banks}
            learningObjectives={course.learning_objectives}
            editingQuestion={editingQuestion}
            defaultBankId={filterBankId || undefined}
            onClose={() => {
              setQuestionModalOpen(false);
              setEditingQuestion(null);
            }}
            onSaved={() => void loadInstructorData()}
          />

          <CreateQuizMatrixModal
            open={createQuizOpen}
            courseId={course.id}
            banks={banks}
            questions={questions}
            learningObjectives={course.learning_objectives}
            onClose={() => setCreateQuizOpen(false)}
            onCreated={() => void loadInstructorData()}
          />

          <QuizSecuritySettingsModal
            open={Boolean(settingsQuiz)}
            quiz={settingsQuiz}
            onClose={() => setSettingsQuiz(null)}
            onUpdated={() => void loadInstructorData()}
          />

          <QuizAttemptReviewModal
            open={Boolean(reviewingAttemptsQuiz)}
            quiz={reviewingAttemptsQuiz}
            onClose={() => setReviewingAttemptsQuiz(null)}
          />

          <RegradeReviewModal
            open={Boolean(reviewingRegrade)}
            regrade={reviewingRegrade}
            onClose={() => setReviewingRegrade(null)}
            onReviewed={() => void loadRegrades()}
          />

          <ConfirmModal
            open={Boolean(deletingQuestion)}
            title="Xóa câu hỏi khỏi ngân hàng?"
            description="Nếu câu hỏi đã từng được chụp Snapshot vào đề thi, hệ thống sẽ thực hiện xóa mềm để bảo toàn lịch sử đề thi (BR-EXAM-01)."
            confirmLabel="Xác nhận xóa"
            danger
            loading={deletingQuestionLoading}
            onConfirm={handleDeleteQuestion}
            onCancel={() => setDeletingQuestion(null)}
          />

          <ConfirmModal
            open={Boolean(deletingBank)}
            title={`Xóa danh mục "${deletingBank?.category_name ?? ""}"?`}
            description="Chỉ có thể xóa danh mục khi không còn câu hỏi hoạt động bên trong."
            confirmLabel="Xóa danh mục"
            danger
            loading={deletingBankLoading}
            onConfirm={handleDeleteBank}
            onCancel={() => setDeletingBank(null)}
          />
        </>
      )}
    </Layout>
  );
};
