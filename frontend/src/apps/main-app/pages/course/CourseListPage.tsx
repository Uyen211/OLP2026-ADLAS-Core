// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Copy,
  Flame,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { RoughNotation } from "react-rough-notation";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { CourseStatus, CourseSummary } from "../../../../types/course";
import { AppShell, PageHeader } from "../../../../components/layouts";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  type BadgeVariant,
} from "../../../../components/ui";
import { showToast } from "../../components/Toast";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { CreateCourseModal } from "./CreateCourseModal";
import { JoinCourseModal } from "./JoinCourseModal";
import { DashboardTasksPanel } from "./DashboardTasksPanel";

type FilterValue = "all" | "teaching" | "learning" | "template";

const STATUS_LABELS: Record<CourseStatus, { label: string; variant: BadgeVariant }> = {
  UNPUBLISHED: { label: "Bản nháp", variant: "neutral" },
  PUBLISHED: { label: "Đang mở", variant: "success" },
  ENROLLMENT_CLOSED: { label: "Đóng ghi danh", variant: "warning" },
  ARCHIVED: { label: "Đã lưu trữ", variant: "neutral" },
};

const CARD_ACCENTS = [
  "bg-[var(--color-solar)]",
  "bg-[var(--color-cerulean)]",
  "bg-[var(--color-sunshine)]",
  "bg-[var(--color-teal-accent)]",
];

export const CourseListPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const me = useAuthStore((s) => s.me);
  const setActiveCourse = useCourseContextStore((s) => s.setActiveCourse);

  const initialFilter = (searchParams.get("filter") as FilterValue) || "all";
  const [filter, setFilter] = useState<FilterValue>(
    ["all", "teaching", "learning", "template"].includes(initialFilter)
      ? initialFilter
      : "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const canCreateCourse = useMemo(() => {
    if (!me) return false;
    if (me.system_role === "ADMIN" || me.system_role === "TEACHER") return true;
    return me.course_roles.some((r) => r.role === "INSTRUCTOR");
  }, [me]);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await courseService.listCourses();
      setCourses(data);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Không thể tải danh sách môn học.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses.filter((course) => {
      if (filter === "teaching" && (course.my_role !== "INSTRUCTOR" || course.is_template)) {
        return false;
      }
      if (filter === "learning" && course.my_role !== "STUDENT") {
        return false;
      }
      if (filter === "template" && !course.is_template) {
        return false;
      }
      if (q) {
        const hay = `${course.course_code} ${course.section_code} ${course.name} ${course.semester}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [courses, filter, searchQuery]);

  const filterOptions: { value: FilterValue; label: string; count: number }[] = useMemo(() => {
    const teachingCount = courses.filter(
      (c) => c.my_role === "INSTRUCTOR" && !c.is_template
    ).length;
    const learningCount = courses.filter((c) => c.my_role === "STUDENT").length;
    const templateCount = courses.filter((c) => c.is_template).length;
    return [
      { value: "all", label: "Tất cả", count: courses.length },
      { value: "teaching", label: "Đang giảng dạy", count: teachingCount },
      { value: "learning", label: "Đang học", count: learningCount },
      { value: "template", label: "Môn mẫu", count: templateCount },
    ];
  }, [courses]);

  const leadCourse = useMemo(() => {
    const active = courses.filter((c) => !c.is_template && c.status === "PUBLISHED");
    if (active.length > 0) return active[0];
    return courses.find((c) => !c.is_template) ?? courses[0] ?? null;
  }, [courses]);

  const teachingPulse = useMemo(() => {
    const activeClasses = courses.filter(
      (c) => c.my_role === "INSTRUCTOR" && !c.is_template && c.status === "PUBLISHED"
    );
    const draftClasses = courses.filter(
      (c) => c.my_role === "INSTRUCTOR" && !c.is_template && c.status === "UNPUBLISHED"
    );
    const totalStudents = activeClasses.reduce((sum, c) => sum + c.student_count, 0);
    const totalLos = activeClasses.reduce((sum, c) => sum + c.lo_count, 0);
    return {
      activeCount: activeClasses.length,
      draftCount: draftClasses.length,
      totalStudents,
      totalLos,
    };
  }, [courses]);

  const studentPulse = useMemo(() => {
    const activeLearning = courses.filter((c) => !c.is_template && c.status === "PUBLISHED");
    const totalCredits = activeLearning.reduce((sum, c) => sum + (c.credits || 0), 0);
    const totalLos = activeLearning.reduce((sum, c) => sum + (c.lo_count || 0), 0);
    return {
      courseCount: activeLearning.length,
      totalCredits,
      totalLos,
    };
  }, [courses]);

  const handleOpenCourse = (course: CourseSummary) => {
    setActiveCourse({
      courseId: course.id,
      role: course.my_role ?? null,
      courseName: course.name,
    });
    navigate(`/courses/${course.id}`);
  };

  const isFirstRun = !loading && !error && courses.length === 0;

  return (
    <AppShell breadcrumbs={[{ label: "Khóa học của tôi" }]}>
      <div className="space-y-6 lg:space-y-8">
        <PageHeader
          title="Khóa học của tôi"
          description={
            canCreateCourse
              ? "Khởi tạo học phần, thiết kế chuẩn đầu ra và dẫn dắt hành trình học tập."
              : "Khám phá bài học, theo dõi cột mốc chuẩn đầu ra và hoàn thành nhiệm vụ mỗi ngày."
          }
          badge={
            !loading && !isFirstRun ? (
              <Badge variant="sunshine" icon={<Flame className="w-3.5 h-3.5" />}>
                {canCreateCourse
                  ? `${teachingPulse.activeCount} lớp đang mở`
                  : `${studentPulse.courseCount} môn đang học`}
              </Badge>
            ) : undefined
          }
          actions={
            canCreateCourse ? (
              <>
                <Button
                  variant="secondary"
                  leftIcon={<Copy className="w-4 h-4" />}
                  onClick={() => setCloneOpen(true)}
                >
                  Nhân bản môn mẫu
                </Button>
                <Button
                  variant="primary"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setCreateOpen(true)}
                >
                  Tạo môn học mới
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                leftIcon={<KeyRound className="w-4 h-4" />}
                onClick={() => setJoinOpen(true)}
              >
                Tham gia lớp bằng mã
              </Button>
            )
          }
        />

        {/* Solar Academy Dashboard: Asymmetric 2-Column Split (~68% Main + ~32% Tasks Rail) */}
        <div className="grid gap-6 lg:gap-8 xl:grid-cols-[minmax(0,1fr)_21.5rem] items-start">
          <div className="min-w-0 space-y-6 lg:space-y-8">
            {/* First-Run Solar Pop Discovery Hero Band (0 courses enrolled) */}
            {isFirstRun && (
              <section
                aria-label="Khởi đầu cùng ADLAS"
                className="relative rounded-[var(--radius-xl)] bg-[var(--color-sky-ice)]/65 border border-[var(--border-sky)] p-5 sm:p-6 overflow-hidden"
              >
                {/* Playful geometric corner accent */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[var(--color-sunshine)]/35"
                />
                <div className="relative rounded-[var(--radius-lg)] bg-[var(--color-canvas)] border border-[var(--border-default)] p-6 sm:p-7 shadow-[var(--shadow-sm)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-3 max-w-[60ch]">
                    <span className="hand-note -rotate-1">
                      {canCreateCourse
                        ? "Sẵn sàng mở lớp học kỳ mới!"
                        : "Bắt đầu hành trình khám phá!"}
                    </span>
                    <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-[-0.02em] leading-[1.2] text-[var(--ink-primary)]">
                      {canCreateCourse
                        ? "Khởi tạo học phần đầu tiên trên ADLAS"
                        : "Tham gia lớp học phần bằng mã 6 ký tự"}
                    </h2>
                    <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                      {canCreateCourse
                        ? "Tạo lớp học mới hoặc nhân bản từ môn học mẫu có sẵn đề cương chuẩn đầu ra (LO) và bộ tiêu chí chấm điểm."
                        : "Nhập mã tham gia do giảng viên cung cấp để mở khóa đề cương, bài tập tương tác và bảng điểm cá nhân."}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {canCreateCourse ? (
                        <>
                          <Button
                            variant="primary"
                            leftIcon={<Plus className="w-4 h-4" />}
                            onClick={() => setCreateOpen(true)}
                          >
                            Tạo môn học mới
                          </Button>
                          <Button
                            variant="secondary"
                            leftIcon={<Copy className="w-4 h-4" />}
                            onClick={() => setCloneOpen(true)}
                          >
                            Nhân bản môn mẫu
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="primary"
                          leftIcon={<KeyRound className="w-4 h-4" />}
                          onClick={() => setJoinOpen(true)}
                        >
                          Tham gia lớp bằng mã
                        </Button>
                      )}
                    </div>
                  </div>
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex shrink-0 w-20 h-20 rounded-[var(--radius-full)] bg-[var(--color-sky-whisper)] border-2 border-[var(--color-canvas)] items-center justify-center shadow-[var(--shadow-xs)] -rotate-6"
                  >
                    <RoughDoodle variant="sun" size={56} />
                  </div>
                </div>
              </section>
            )}

            {/* Color-Blocked Solar Pop Featured Journey Card */}
            {!loading && !error && leadCourse && (
              <section
                aria-label={canCreateCourse ? "Nhịp lớp học" : "Tiếp tục học tập"}
                className="relative rounded-[var(--radius-xl)] bg-[var(--color-sky-ice)]/55 border border-[var(--border-sky)] p-3 sm:p-4 overflow-hidden"
              >
                {/* Hand-drawn roughjs Crisp Sky & Solar Academy doodle */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:flex absolute right-6 top-5 w-12 h-12 rounded-full bg-[var(--color-canvas)] border border-[var(--border-sky)] items-center justify-center shadow-[var(--shadow-xs)] rotate-6 z-10"
                >
                  <RoughDoodle variant="compass" size={34} />
                </div>

                <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] shadow-[var(--shadow-sm)] overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                    <div className="p-5 sm:p-6 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="sunshine"
                          icon={<Sparkles className="w-3.5 h-3.5" />}
                        >
                          {canCreateCourse ? "Nhịp lớp học" : "Tiếp tục học tập"}
                        </Badge>
                        <Badge variant={STATUS_LABELS[leadCourse.status].variant}>
                          {STATUS_LABELS[leadCourse.status].label}
                        </Badge>
                        <span className="hand-note text-lg -rotate-1 ml-1 hidden sm:inline-block">
                          <RoughNotation
                            type="underline"
                            show
                            color="#F58B05"
                            strokeWidth={2}
                            padding={2}
                          >
                            {canCreateCourse ? "Lớp học trọng tâm!" : "Giữ vững phong độ!"}
                          </RoughNotation>
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <p
                          translate="no"
                          className="font-mono text-xs font-medium text-[var(--ink-secondary)] tabular-nums"
                        >
                          {leadCourse.course_code} · {leadCourse.section_code} · {leadCourse.semester}
                        </p>
                        <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[var(--ink-primary)] leading-snug">
                          {leadCourse.name}
                        </h2>
                      </div>

                      {/* Tangible Learning Journey / LO Milestone Strip */}
                      <div className="rounded-[var(--radius-md)] bg-[var(--color-sky-whisper)] border border-[var(--border-subtle)] p-3 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                            <Target className="w-3.5 h-3.5 text-[var(--ink-solar-text)]" aria-hidden="true" />
                            Lộ trình chuẩn đầu ra (LO)
                          </span>
                          <span className="font-mono font-semibold text-[var(--ink-primary)] tabular-nums">
                            {leadCourse.lo_count} cột mốc
                          </span>
                        </div>
                        <div
                          className="grid gap-1.5"
                          style={{
                            gridTemplateColumns: `repeat(${Math.min(Math.max(leadCourse.lo_count, 3), 6)}, minmax(0, 1fr))`,
                          }}
                          aria-hidden="true"
                        >
                          {Array.from({
                            length: Math.min(Math.max(leadCourse.lo_count, 3), 6),
                          }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`h-2 rounded-[var(--radius-pill)] ${
                                idx === 0
                                  ? "bg-[var(--color-solar)]"
                                  : idx === 1
                                  ? "bg-[var(--color-sunshine)]"
                                  : "bg-[var(--color-sky-ice)]"
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <Button
                          variant="primary"
                          rightIcon={<ArrowRight className="w-4 h-4" />}
                          onClick={() => handleOpenCourse(leadCourse)}
                        >
                          {canCreateCourse ? "Mở không gian giảng dạy" : "Tiếp tục học"}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => navigate(`/courses/${leadCourse.id}/assignments`)}
                        >
                          {canCreateCourse ? "Xem bài tập & chấm điểm" : "Xem bài tập sắp hạn"}
                        </Button>
                      </div>
                    </div>

                    {/* Secondary Context Strip (Sky Mist L2) */}
                    <div className="border-t lg:border-t-0 lg:border-l border-[var(--border-sky)] bg-[var(--color-sky-mist)]/65 p-5 sm:p-6 flex flex-col justify-between gap-4">
                      {canCreateCourse ? (
                        <>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                            Tổng quan giảng dạy hiện tại
                          </p>
                          <dl className="grid grid-cols-2 gap-3">
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Lớp đang mở</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                                {teachingPulse.activeCount}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Sinh viên</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                                {teachingPulse.totalStudents}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-subtle)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Chuẩn đầu ra</dt>
                              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                                {teachingPulse.totalLos} LO
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-subtle)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Lớp bản nháp</dt>
                              <dd className="mt-1 font-mono text-lg font-semibold text-[var(--ink-primary)] tabular-nums">
                                {teachingPulse.draftCount}
                              </dd>
                            </div>
                          </dl>
                        </>
                      ) : (
                        <>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                            Hành trình học kỳ này
                          </p>
                          <dl className="grid grid-cols-2 gap-3">
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Tín chỉ môn này</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                                {leadCourse.credits}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-[var(--ink-secondary)]">Tổng LO đang học</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-[var(--ink-primary)] tabular-nums">
                                {studentPulse.totalLos} LO
                              </dd>
                            </div>
                          </dl>
                          <p className="text-xs leading-5 text-[var(--ink-secondary)]">
                            Mở không gian môn học để khám phá đề cương, bài tập tương tác và phản hồi từ giảng viên.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Filter Tabs & Search Bar */}
            {!isFirstRun && (
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
                <div
                  className="flex flex-wrap items-center gap-2"
                  role="tablist"
                  aria-label="Lọc môn học"
                >
                  {filterOptions.map((opt) => {
                    const active = filter === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setFilter(opt.value);
                          setSearchParams(opt.value === "all" ? {} : { filter: opt.value });
                        }}
                        className={`btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-[var(--radius-pill)] text-xs font-semibold border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          active
                            ? "bg-[var(--color-navy)] text-[var(--ink-on-navy)] border-[var(--color-navy)] shadow-[var(--shadow-xs)]"
                            : "bg-[var(--color-canvas)] text-[var(--ink-primary)] border-[var(--border-default)] hover:bg-[var(--color-sky-mist)] hover:border-[var(--border-sky)]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-[var(--radius-pill)] font-mono text-[11px] tabular-nums ${
                            active
                              ? "bg-white/20 text-[var(--ink-on-navy)]"
                              : "bg-[var(--color-sky-mist)] text-[var(--ink-primary)]"
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="relative w-full md:w-72">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên môn, mã học phần…"
                    aria-label="Tìm kiếm môn học"
                    className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] text-base sm:text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] transition-colors duration-[var(--duration-hover)] hover:border-[var(--border-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
                  />
                </div>
              </div>
            )}

            {/* Interactive Course Directory Grid */}
            <section aria-label="Danh sách môn học" className="min-w-0">
              {loading ? (
                <LoadingState label="Đang tải danh sách môn học…" rows={4} />
              ) : error ? (
                <ErrorState message={error} onRetry={loadCourses} />
              ) : filteredCourses.length === 0 ? (
                !isFirstRun && (
                  <EmptyState
                    variant="no-results"
                    icon={<BookOpen className="w-6 h-6 text-[var(--color-sky-link)]" />}
                    title="Không tìm thấy môn học phù hợp"
                    description="Thử xóa bộ lọc hoặc tìm kiếm với từ khóa khác."
                    actionLabel="Xóa bộ lọc"
                    onAction={() => {
                      setSearchQuery("");
                      setFilter("all");
                      setSearchParams({});
                    }}
                  />
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCourses.map((course, idx) => {
                    const statusMeta = STATUS_LABELS[course.status];
                    const accentBar = course.is_template
                      ? "bg-[var(--color-sunshine)]"
                      : CARD_ACCENTS[idx % CARD_ACCENTS.length];
                    return (
                      <article
                        key={course.id}
                        onClick={() => handleOpenCourse(course)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleOpenCourse(course);
                          }
                        }}
                        tabIndex={0}
                        role="button"
                        className={`group relative flex flex-col justify-between min-h-[196px] rounded-[var(--radius-lg)] border overflow-hidden text-left shadow-[var(--shadow-xs)] transition-[transform,border-color,box-shadow] duration-[var(--duration-button)] ease-[var(--ease-out)] cursor-pointer hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          course.is_template
                            ? "bg-[var(--color-sky-mist)]/60 border-[var(--border-sky)] hover:border-[var(--color-cerulean)]"
                            : "bg-[var(--color-canvas)] border-[var(--border-subtle)] hover:border-[var(--color-cerulean)]"
                        }`}
                      >
                        {/* Colorful top ribbon */}
                        <div className={`h-1.5 w-full ${accentBar}`} aria-hidden="true" />

                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <span
                                translate="no"
                                className="inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-sky-whisper)] border border-[var(--border-sky)] font-mono text-xs font-medium text-[var(--ink-primary)] tabular-nums"
                              >
                                {course.course_code} · {course.section_code}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {course.is_template && (
                                  <Badge variant="sunshine">Môn mẫu</Badge>
                                )}
                                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                              </div>
                            </div>

                            <div>
                              <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--ink-primary)] group-hover:text-[var(--color-sky-link)] line-clamp-2 transition-colors duration-[var(--duration-hover)]">
                                {course.name}
                              </h3>
                              <p className="text-xs text-[var(--ink-secondary)] mt-1 font-mono tabular-nums">
                                {course.semester} · {course.credits} tín chỉ
                              </p>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-medium text-[var(--ink-secondary)]">
                            <div className="flex items-center gap-3.5">
                              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                                <Users
                                  className="w-3.5 h-3.5 text-[var(--color-sky-link)]"
                                  aria-hidden="true"
                                />
                                {course.student_count} SV
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                                <Target
                                  className="w-3.5 h-3.5 text-[var(--ink-solar-text)]"
                                  aria-hidden="true"
                                />
                                {course.lo_count} LO
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 font-semibold text-[var(--ink-primary)] group-hover:text-[var(--color-sky-link)] transition-colors">
                              <span>Vào lớp</span>
                              <ArrowRight
                                className="w-3.5 h-3.5 transition-transform duration-[var(--duration-hover)] group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <DashboardTasksPanel />
        </div>
      </div>

      <CreateCourseModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          setCreateOpen(false);
          setActiveCourse({
            courseId: created.id,
            role: created.my_role ?? "INSTRUCTOR",
            courseName: created.name,
          });
          showToast("success", "Khởi tạo lớp học thành công!");
          navigate(`/courses/${created.id}`);
        }}
      />

      <CloneTemplateModal
        open={cloneOpen}
        mode="create-course"
        onClose={() => setCloneOpen(false)}
        onClonedCourse={(created) => {
          setCloneOpen(false);
          setActiveCourse({
            courseId: created.id,
            role: created.my_role ?? "INSTRUCTOR",
            courseName: created.name,
          });
          showToast("success", "Nhân bản môn học mẫu thành công!");
          navigate(`/courses/${created.id}`);
        }}
      />

      <JoinCourseModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={(course) => {
          setJoinOpen(false);
          setActiveCourse({
            courseId: course.id,
            role: course.my_role ?? "STUDENT",
            courseName: course.name,
          });
          void loadCourses();
          navigate(`/courses/${course.id}`);
        }}
      />
    </AppShell>
  );
};
