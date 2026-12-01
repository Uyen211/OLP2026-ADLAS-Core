// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Copy,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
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

  const handleOpenCourse = (course: CourseSummary) => {
    setActiveCourse({
      courseId: course.id,
      role: course.my_role ?? null,
      courseName: course.name,
    });
    navigate(`/courses/${course.id}`);
  };

  return (
    <AppShell breadcrumbs={[{ label: "Khóa học của tôi" }]}>
      <div className="space-y-8">
        <PageHeader
          title="Khóa học của tôi"
          description={
            canCreateCourse
              ? "Quản lý lớp học phần, đề cương chuẩn đầu ra, khảo thí và sổ điểm."
              : "Theo dõi tiến độ môn học, điểm danh, bài tập sắp hạn và bảng điểm cá nhân."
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

        {/* Editorial Asymmetric Grid: Main Learning/Teaching Region + Sticky Tasks Rail */}
        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_22rem] items-start">
          <div className="min-w-0 space-y-8">
            {/* Dominant Feature Region per EXPERIENCE.md §6.1 */}
            {!loading && !error && leadCourse && (
              <section
                aria-label={canCreateCourse ? "Nhịp lớp học" : "Tiếp tục học tập"}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] overflow-hidden"
              >
                <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                  <div className="p-6 sm:p-7 space-y-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--color-coral-text)]">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        {canCreateCourse ? "Nhịp lớp học" : "Tiếp tục học tập"}
                      </span>
                      <Badge variant={STATUS_LABELS[leadCourse.status].variant}>
                        {STATUS_LABELS[leadCourse.status].label}
                      </Badge>
                    </div>

                    <div className="space-y-1.5">
                      <p className="font-mono text-xs font-medium text-[var(--color-muted-ink)] tabular-nums">
                        {leadCourse.course_code} · {leadCourse.section_code} · {leadCourse.semester}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-[var(--color-ink)] leading-snug">
                        {leadCourse.name}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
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

                  {/* Secondary Context Strip (Warm Sand) */}
                  <div className="border-t lg:border-t-0 lg:border-l border-[var(--color-border)] bg-[var(--color-warm-sand)]/50 p-6 flex flex-col justify-between gap-4">
                    {canCreateCourse ? (
                      <>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-ink)]">
                          Tổng quan giảng dạy hiện tại
                        </p>
                        <dl className="grid grid-cols-2 gap-4">
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Lớp đang mở</dt>
                            <dd className="mt-1 font-mono text-2xl font-semibold text-[var(--color-ink)] tabular-nums">
                              {teachingPulse.activeCount}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Sinh viên theo học</dt>
                            <dd className="mt-1 font-mono text-2xl font-semibold text-[var(--color-ink)] tabular-nums">
                              {teachingPulse.totalStudents}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Chuẩn đầu ra (LO)</dt>
                            <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-ink)] tabular-nums">
                              {teachingPulse.totalLos}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Lớp bản nháp</dt>
                            <dd className="mt-1 font-mono text-lg font-semibold text-[var(--color-ink)] tabular-nums">
                              {teachingPulse.draftCount}
                            </dd>
                          </div>
                        </dl>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-ink)]">
                          Thông tin học phần trọng tâm
                        </p>
                        <dl className="grid grid-cols-2 gap-4">
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Tín chỉ</dt>
                            <dd className="mt-1 font-mono text-2xl font-semibold text-[var(--color-ink)] tabular-nums">
                              {leadCourse.credits}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs text-[var(--color-muted-ink)]">Chuẩn đầu ra</dt>
                            <dd className="mt-1 font-mono text-2xl font-semibold text-[var(--color-ink)] tabular-nums">
                              {leadCourse.lo_count} LO
                            </dd>
                          </div>
                        </dl>
                        <p className="text-xs leading-5 text-[var(--color-muted-ink)]">
                          Theo dõi đề cương, lịch nộp bài và phản hồi giảng viên ngay trong không gian môn học.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Lọc môn học">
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
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[var(--radius-full)] text-xs font-semibold border transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                        active
                          ? "bg-[var(--color-ink)] text-[var(--color-paper-white)] border-[var(--color-ink)]"
                          : "bg-[var(--color-paper-white)] text-[var(--color-ink)] border-[var(--color-border-control)] hover:bg-[var(--color-warm-sand)]"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-[var(--radius-full)] font-mono text-[11px] tabular-nums ${
                          active
                            ? "bg-[var(--color-paper-white)]/20 text-[var(--color-paper-white)]"
                            : "bg-[var(--color-warm-sand)] text-[var(--color-ink)]"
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
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted-ink)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên môn, mã học phần…"
                  className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-[var(--radius-sm)] border border-[var(--color-border-control)] bg-[var(--color-paper-white)] text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/30 focus:border-[var(--color-focus)]"
                />
              </div>
            </div>

            {/* Course Collection */}
            <section aria-label="Danh sách môn học" className="min-w-0">
              {loading ? (
                <LoadingState label="Đang tải danh sách môn học…" rows={4} />
              ) : error ? (
                <ErrorState message={error} onRetry={loadCourses} />
              ) : filteredCourses.length === 0 ? (
                <EmptyState
                  variant={searchQuery || filter !== "all" ? "no-results" : "first-use"}
                  icon={<BookOpen className="w-6 h-6 text-[var(--color-cobalt)]" />}
                  title={
                    searchQuery || filter !== "all"
                      ? "Không tìm thấy môn học phù hợp"
                      : "Chưa có môn học nào"
                  }
                  description={
                    searchQuery || filter !== "all"
                      ? "Thử xóa bộ lọc hoặc tìm kiếm với từ khóa khác."
                      : canCreateCourse
                      ? "Hãy tạo môn học mới hoặc nhân bản từ môn học mẫu để bắt đầu."
                      : "Sử dụng mã tham gia 6 ký tự do giảng viên cung cấp ở nút phía trên để vào lớp."
                  }
                  actionLabel={searchQuery || filter !== "all" ? "Xóa bộ lọc" : undefined}
                  onAction={
                    searchQuery || filter !== "all"
                      ? () => {
                          setSearchQuery("");
                          setFilter("all");
                          setSearchParams({});
                        }
                      : undefined
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCourses.map((course) => {
                    const statusMeta = STATUS_LABELS[course.status];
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
                        className={`group flex flex-col justify-between min-h-[188px] rounded-[var(--radius-md)] border p-5 text-left transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                          course.is_template
                            ? "bg-[var(--color-warm-sand)]/60 border-[var(--color-border-control)] hover:border-[var(--color-cobalt)]"
                            : "bg-[var(--color-paper-white)] border-[var(--color-border)] hover:border-[var(--color-cobalt)]"
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-paper)] border border-[var(--color-border)] font-mono text-xs font-medium text-[var(--color-ink)] tabular-nums">
                              {course.course_code} · {course.section_code}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {course.is_template && (
                                <Badge variant="citrus-lime">Môn mẫu</Badge>
                              )}
                              <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                            </div>
                          </div>

                          <div>
                            <h3 className="font-display text-lg font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-cobalt)] line-clamp-2 transition-colors">
                              {course.name}
                            </h3>
                            <p className="text-xs text-[var(--color-muted-ink)] mt-1 font-mono tabular-nums">
                              {course.semester} · {course.credits} tín chỉ
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs font-medium text-[var(--color-muted-ink)]">
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                            <Users className="w-3.5 h-3.5 text-[var(--color-cobalt)]" aria-hidden="true" />
                            {course.student_count} SV
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                            <Target className="w-3.5 h-3.5 text-[var(--color-coral-text)]" aria-hidden="true" />
                            {course.lo_count} LO
                          </span>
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
