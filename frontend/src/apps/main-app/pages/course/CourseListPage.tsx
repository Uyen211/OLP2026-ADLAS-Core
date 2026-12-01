// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  Copy,
  Flame,
  GraduationCap,
  KeyRound,
  Pin,
  Plus,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { DoodleIcon, DoodleStyles } from "@oreo-design/doodle-icons";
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

const PINNED_STORAGE_KEY = "adlas-pinned-courses";

const STATUS_LABELS: Record<CourseStatus, { label: string; variant: BadgeVariant }> = {
  UNPUBLISHED: { label: "Bản nháp", variant: "neutral" },
  PUBLISHED: { label: "Đang mở", variant: "success" },
  ENROLLMENT_CLOSED: { label: "Đóng ghi danh", variant: "warning" },
  ARCHIVED: { label: "Đã lưu trữ", variant: "neutral" },
};

const CARD_THEMES = [
  {
    headerBg: "bg-sky-ice/70",
    ribbon: "bg-solar",
    iconBg: "bg-canvas border-[var(--border-sky)] text-ink",
    doodle: "book-open",
  },
  {
    headerBg: "bg-sunshine/25",
    ribbon: "bg-sunshine",
    iconBg: "bg-canvas border-solar-gold text-ink-solar",
    doodle: "bulb",
  },
  {
    headerBg: "bg-sky-mist",
    ribbon: "bg-teal-accent",
    iconBg: "bg-canvas border-[var(--border-sky)] text-teal-accent",
    doodle: "code",
  },
  {
    headerBg: "bg-solar/15",
    ribbon: "bg-sky-cerulean",
    iconBg: "bg-canvas border-[var(--status-warning-border)] text-ink-solar",
    doodle: "notebook",
  },
] as const;

function readPinnedIds(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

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
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readPinnedIds());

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

  const togglePin = (courseId: string, courseName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedIds((prev) => {
      const isPinned = prev.includes(courseId);
      const next = isPinned
        ? prev.filter((id) => id !== courseId)
        : [courseId, ...prev];
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      showToast(
        "info",
        isPinned ? `Đã bỏ ghim “${courseName}”.` : `Đã ghim “${courseName}” lên đầu.`
      );
      return next;
    });
  };

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = courses.filter((course) => {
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
    return [...list].sort((a, b) => {
      const aPin = pinnedIds.includes(a.id) ? 1 : 0;
      const bPin = pinnedIds.includes(b.id) ? 1 : 0;
      return bPin - aPin;
    });
  }, [courses, filter, searchQuery, pinnedIds]);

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
    const pinnedLead = courses.find((c) => pinnedIds.includes(c.id) && !c.is_template);
    if (pinnedLead) return pinnedLead;
    const active = courses.filter((c) => !c.is_template && c.status === "PUBLISHED");
    if (active.length > 0) return active[0];
    return courses.find((c) => !c.is_template) ?? courses[0] ?? null;
  }, [courses, pinnedIds]);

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

  const handleOpenCourse = (course: CourseSummary, subPath = "") => {
    setActiveCourse({
      courseId: course.id,
      role: course.my_role ?? null,
      courseName: course.name,
    });
    navigate(`/courses/${course.id}${subPath}`);
  };

  const isFirstRun = !loading && !error && courses.length === 0;

  return (
    <AppShell breadcrumbs={[{ label: "Khóa học của tôi" }]}>
      <DoodleStyles />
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
                className="relative rounded-[var(--radius-xl)] bg-sky-ice/75 border border-[var(--border-sky)] p-5 sm:p-6 overflow-hidden"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-sunshine/40"
                />
                <div className="relative rounded-[var(--radius-lg)] bg-canvas border border-[var(--border-default)] p-6 sm:p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-3 max-w-[60ch]">
                    <span className="hand-note -rotate-1">
                      <RoughNotation
                        type="highlight"
                        show
                        color="rgba(255, 194, 47, 0.35)"
                        padding={3}
                      >
                        {canCreateCourse
                          ? "Sẵn sàng mở lớp học kỳ mới!"
                          : "Bắt đầu hành trình khám phá!"}
                      </RoughNotation>
                    </span>
                    <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight leading-tight text-ink">
                      {canCreateCourse
                        ? "Khởi tạo học phần đầu tiên trên ADLAS"
                        : "Tham gia lớp học phần bằng mã 6 ký tự"}
                    </h2>
                    <p className="text-sm text-ink-secondary leading-relaxed">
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
                    className="hidden sm:flex shrink-0 flex-col items-center gap-2"
                  >
                    <div className="w-24 h-24 rounded-full bg-sky-whisper border-2 border-sky-cerulean flex items-center justify-center shadow-xs -rotate-6">
                      <RoughDoodle variant="sun" size={64} />
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Color-Blocked Bento Featured Journey Card */}
            {!loading && !error && leadCourse && (
              <section
                aria-label={canCreateCourse ? "Nhịp lớp học" : "Tiếp tục học tập"}
                className="relative rounded-[var(--radius-xl)] bg-sky-ice/65 border border-[var(--border-sky)] p-3 sm:p-4 overflow-hidden"
              >
                {/* Decorative Solar & Sky corner accents */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-10 -bottom-10 w-32 h-32 rounded-full bg-sunshine/30"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none hidden sm:flex absolute right-6 top-5 w-12 h-12 rounded-full bg-canvas border border-[var(--border-sky)] items-center justify-center shadow-xs rotate-6 z-10"
                >
                  <RoughDoodle variant="compass" size={34} />
                </div>

                <div className="relative rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas shadow-sm overflow-hidden">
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

                      <div className="flex items-start gap-3.5">
                        <div
                          aria-hidden="true"
                          className="hidden sm:flex shrink-0 w-12 h-12 rounded-[var(--radius-md)] bg-sky-mist border border-[var(--border-sky)] items-center justify-center text-ink"
                        >
                          <DoodleIcon name="shooting-star" size={28} draw />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p
                            translate="no"
                            className="font-mono text-xs font-medium text-ink-secondary tabular-nums"
                          >
                            {leadCourse.course_code} · {leadCourse.section_code} ·{" "}
                            {leadCourse.semester}
                          </p>
                          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-ink leading-snug">
                            {leadCourse.name}
                          </h2>
                        </div>
                      </div>

                      {/* Tangible Learning Journey / LO Milestone Strip */}
                      <div className="rounded-[var(--radius-md)] bg-sky-whisper border border-[var(--border-subtle)] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink inline-flex items-center gap-1.5">
                            <Target
                              className="w-3.5 h-3.5 text-ink-solar"
                              aria-hidden="true"
                            />
                            Lộ trình chuẩn đầu ra (LO)
                          </span>
                          <span className="font-mono font-semibold text-ink tabular-nums">
                            {leadCourse.lo_count} cột mốc
                          </span>
                        </div>
                        <div
                          className="grid gap-1.5"
                          style={{
                            gridTemplateColumns: `repeat(${Math.min(
                              Math.max(leadCourse.lo_count, 3),
                              6
                            )}, minmax(0, 1fr))`,
                          }}
                          aria-hidden="true"
                        >
                          {Array.from({
                            length: Math.min(Math.max(leadCourse.lo_count, 3), 6),
                          }).map((_, idx) => (
                            <span
                              key={idx}
                              className={`h-2.5 rounded-pill transition-colors ${
                                idx === 0
                                  ? "bg-solar"
                                  : idx === 1
                                  ? "bg-sunshine"
                                  : idx === 2
                                  ? "bg-teal-accent"
                                  : "bg-sky-ice"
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
                          {canCreateCourse
                            ? "Mở không gian giảng dạy"
                            : "Tiếp tục học"}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() =>
                            handleOpenCourse(leadCourse, "/assignments")
                          }
                        >
                          {canCreateCourse
                            ? "Xem bài tập & chấm điểm"
                            : "Xem bài tập sắp hạn"}
                        </Button>
                      </div>
                    </div>

                    {/* Secondary Context Strip (Sky Mist L2 + Sketchbook Doodle) */}
                    <div className="border-t lg:border-t-0 lg:border-l border-[var(--border-sky)] bg-sky-mist/75 p-5 sm:p-6 flex flex-col justify-between gap-4">
                      {canCreateCourse ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                              Tổng quan giảng dạy
                            </p>
                            <DoodleIcon
                              name="sunflower"
                              size={22}
                              className="text-ink-solar"
                              aria-hidden="true"
                            />
                          </div>
                          <dl className="grid grid-cols-2 gap-3">
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-ink-secondary">Lớp đang mở</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                                {teachingPulse.activeCount}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-ink-secondary">Sinh viên</dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                                {teachingPulse.totalStudents}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-subtle)] p-3">
                              <dt className="text-xs text-ink-secondary">Chuẩn đầu ra</dt>
                              <dd className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                                {teachingPulse.totalLos} LO
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-subtle)] p-3">
                              <dt className="text-xs text-ink-secondary">Lớp bản nháp</dt>
                              <dd className="mt-1 font-mono text-lg font-semibold text-ink tabular-nums">
                                {teachingPulse.draftCount}
                              </dd>
                            </div>
                          </dl>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                              Hành trình học kỳ này
                            </p>
                            <DoodleIcon
                              name="star-medal"
                              size={22}
                              className="text-ink-solar"
                              aria-hidden="true"
                            />
                          </div>
                          <dl className="grid grid-cols-2 gap-3">
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-ink-secondary">
                                Tín chỉ môn này
                              </dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                                {leadCourse.credits}
                              </dd>
                            </div>
                            <div className="rounded-[var(--radius-md)] bg-canvas border border-[var(--border-sky)] p-3">
                              <dt className="text-xs text-ink-secondary">
                                Tổng LO đang học
                              </dt>
                              <dd className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">
                                {studentPulse.totalLos} LO
                              </dd>
                            </div>
                          </dl>
                          <p className="text-xs leading-relaxed text-ink-secondary">
                            Mở không gian môn học để khám phá đề cương, bài tập tương tác
                            và phản hồi từ giảng viên.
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
                          setSearchParams(
                            opt.value === "all" ? {} : { filter: opt.value }
                          );
                        }}
                        className={`btn-tactile inline-flex items-center gap-2 px-3.5 py-2 rounded-pill text-xs font-semibold border focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          active
                            ? "bg-navy text-navy-on border-navy shadow-xs"
                            : "bg-canvas text-ink border-[var(--border-default)] hover:bg-sky-mist hover:border-[var(--border-sky)]"
                        }`}
                      >
                        <span>{opt.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-pill font-mono text-xs tabular-nums ${
                            active
                              ? "bg-canvas/20 text-navy-on"
                              : "bg-sky-mist text-ink"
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
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên môn, mã học phần…"
                    aria-label="Tìm kiếm môn học"
                    className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-canvas shadow-xs text-base sm:text-sm text-ink placeholder:text-ink-muted transition-colors duration-[var(--duration-hover)] hover:border-[var(--border-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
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
                    icon={<BookOpen className="w-6 h-6 text-sky-link" />}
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredCourses.map((course, idx) => {
                    const statusMeta = STATUS_LABELS[course.status];
                    const theme = course.is_template
                      ? CARD_THEMES[1]
                      : CARD_THEMES[idx % CARD_THEMES.length];
                    const isPinned = pinnedIds.includes(course.id);
                    const isInstructor = course.my_role === "INSTRUCTOR";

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
                        className={`group relative flex flex-col justify-between rounded-[var(--radius-xl)] border overflow-hidden text-left shadow-xs transition-[transform,border-color,box-shadow] duration-[var(--duration-button)] ease-[var(--ease-out)] cursor-pointer hover:-translate-y-0.5 hover:shadow-md active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          isPinned
                            ? "bg-canvas border-solar-gold"
                            : course.is_template
                            ? "bg-sky-whisper border-[var(--border-sky)] hover:border-sky-cerulean"
                            : "bg-canvas border-[var(--border-default)] hover:border-sky-cerulean"
                        }`}
                      >
                        {/* Color-Blocked Interactive Card Header */}
                        <div
                          className={`relative px-5 pt-4 pb-3.5 border-b border-[var(--border-subtle)] ${theme.headerBg}`}
                        >
                          <div className={`absolute top-0 left-0 right-0 h-1.5 ${theme.ribbon}`} aria-hidden="true" />
                          <div className="flex items-start justify-between gap-2 pt-1">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`w-9 h-9 rounded-[var(--radius-md)] border flex items-center justify-center shrink-0 shadow-xs transition-transform duration-[var(--duration-hover)] group-hover:-rotate-6 ${theme.iconBg}`}
                              >
                                <DoodleIcon name={theme.doodle} size={20} />
                              </span>
                              <span
                                translate="no"
                                className="inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-sm)] bg-canvas/90 border border-[var(--border-sky)] font-mono text-xs font-semibold text-ink tabular-nums truncate"
                              >
                                {course.course_code} · {course.section_code}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => togglePin(course.id, course.name, e)}
                                aria-label={isPinned ? "Bỏ ghim môn học" : "Ghim môn học"}
                                title={isPinned ? "Bỏ ghim môn học" : "Ghim lên đầu"}
                                className={`p-1.5 rounded-full border transition-colors ${
                                  isPinned
                                    ? "bg-sunshine border-solar-gold text-ink"
                                    : "bg-canvas/85 border-[var(--border-subtle)] text-ink-secondary hover:text-ink hover:bg-canvas"
                                }`}
                              >
                                <Pin
                                  className={`w-3.5 h-3.5 ${isPinned ? "fill-current" : ""}`}
                                  aria-hidden="true"
                                />
                              </button>
                              {course.is_template && (
                                <Badge variant="sunshine">Môn mẫu</Badge>
                              )}
                              <Badge variant={statusMeta.variant}>
                                {statusMeta.label}
                              </Badge>
                            </div>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div>
                            <h3 className="font-display text-base sm:text-lg font-bold text-ink group-hover:text-sky-link line-clamp-2 transition-colors duration-[var(--duration-hover)]">
                              {course.name}
                            </h3>
                            <p className="text-xs text-ink-secondary mt-1 font-mono tabular-nums">
                              {course.semester} · {course.credits} tín chỉ
                            </p>

                            {/* Interactive Quick-Jump Action Chips */}
                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenCourse(course, "/assignments");
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-sm)] bg-sky-whisper border border-[var(--border-subtle)] text-xs font-semibold text-ink-secondary hover:bg-sky-mist hover:text-ink hover:border-[var(--border-sky)] transition-colors"
                              >
                                <ClipboardList className="w-3 h-3" aria-hidden="true" />
                                Bài tập
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenCourse(
                                    course,
                                    isInstructor ? "/gradebook" : "/my-grades"
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--radius-sm)] bg-sky-whisper border border-[var(--border-subtle)] text-xs font-semibold text-ink-secondary hover:bg-sky-mist hover:text-ink hover:border-[var(--border-sky)] transition-colors"
                              >
                                <GraduationCap className="w-3 h-3" aria-hidden="true" />
                                {isInstructor ? "Sổ điểm" : "Điểm của tôi"}
                              </button>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs font-medium text-ink-secondary">
                            <div className="flex items-center gap-3.5">
                              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                                <Users
                                  className="w-3.5 h-3.5 text-sky-link"
                                  aria-hidden="true"
                                />
                                {course.student_count} SV
                              </span>
                              <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                                <Target
                                  className="w-3.5 h-3.5 text-ink-solar"
                                  aria-hidden="true"
                                />
                                {course.lo_count} LO
                              </span>
                            </div>
                            <span className="inline-flex items-center gap-1 font-semibold text-ink group-hover:text-sky-link transition-colors">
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
