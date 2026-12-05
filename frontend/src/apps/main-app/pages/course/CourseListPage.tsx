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

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BookOpen, Copy, KeyRound, Plus, Search, Target, Users } from "lucide-react";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { CourseStatus, CourseSummary } from "../../../../types/course";
import { AppShell, FrostedPageHeader } from "../../../../components/layouts";
import {
  AmbientGlassStrip,
  Button,
  EmptyState,
  ErrorState,
  GlassSegmentedTabs,
  LoadingState,
  type BadgeVariant,
} from "../../../../components/ui";
import { showToast } from "../../components/Toast";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { CourseCard } from "./components/CourseCard";
import { CourseMorphOverlay, type CourseMorphState } from "./components/CourseMorphOverlay";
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
  const searchInputRef = useRef<HTMLInputElement | null>(null);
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
  const [morphing, setMorphing] = useState<CourseMorphState | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  const canCreateCourse = useMemo(() => {
    if (!me) return false;
    if (me.system_role === "ADMIN" || me.system_role === "TEACHER") return true;
    return me.course_roles.some((r) => r.role === "INSTRUCTOR");
  }, [me]);

  // Global "/" shortcut to focus course search (HCI spec)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await courseService.listCourses();
      setCourses(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Không thể tải danh sách môn học.");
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

  const filterTabs = useMemo(() => {
    const teachingCount = courses.filter(
      (c) => c.my_role === "INSTRUCTOR" && !c.is_template
    ).length;
    const learningCount = courses.filter((c) => c.my_role === "STUDENT").length;
    const templateCount = courses.filter((c) => c.is_template).length;
    return [
      { id: "all" as FilterValue, label: "Tất cả", badge: courses.length },
      { id: "teaching" as FilterValue, label: "Đang giảng dạy", badge: teachingCount },
      { id: "learning" as FilterValue, label: "Đang học", badge: learningCount },
      { id: "template" as FilterValue, label: "Môn mẫu", badge: templateCount },
    ];
  }, [courses]);

  const quickStats = useMemo(() => {
    const activeCourses = courses.filter((c) => c.status === "PUBLISHED").length;
    const totalStudents = courses.reduce((sum, c) => sum + (c.student_count || 0), 0);
    const totalLos = courses.reduce((sum, c) => sum + (c.lo_count || 0), 0);
    return { activeCourses, totalStudents, totalLos };
  }, [courses]);

  const commitOpenCourse = useCallback(
    (course: CourseSummary) => {
      setActiveCourse({
        courseId: course.id,
        role: course.my_role ?? null,
        courseName: course.name,
      });
      setMorphing(null);
      navigate(`/courses/${course.id}`);
    },
    [navigate, setActiveCourse]
  );

  const handleOpenCourse = (course: CourseSummary, rect?: DOMRect) => {
    if (rect) {
      setMorphing({ course, rect });
    } else {
      commitOpenCourse(course);
    }
  };

  return (
    <AppShell hideSidebar breadcrumbs={[{ label: "Khóa học của tôi" }]}>
      <div className="space-y-6">
        <FrostedPageHeader
          title="Khóa học của tôi"
          description={
            canCreateCourse
              ? "Quản lý lớp học phần, đề cương chuẩn đầu ra, khảo thí và sổ điểm."
              : "Theo dõi tiến độ môn học, điểm danh, bài tập sắp hạn và bảng điểm cá nhân."
          }
          backgroundLayer={<AmbientGlassStrip className="w-full h-full" />}
          meta={
            !loading && courses.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 border border-[rgba(2,132,199,0.16)] text-xs font-semibold text-[#0F172A] tabular-nums">
                  <BookOpen className="w-3.5 h-3.5 text-[#0284C7]" aria-hidden="true" />
                  {courses.length} lớp ({quickStats.activeCourses} đang mở)
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 border border-[rgba(46,125,91,0.18)] text-xs font-semibold text-[#0F172A] tabular-nums">
                  <Target className="w-3.5 h-3.5 text-[#2E7D5B]" aria-hidden="true" />
                  {quickStats.totalLos} chuẩn đầu ra LO
                </span>
                {canCreateCourse && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 border border-[rgba(201,138,44,0.22)] text-xs font-semibold text-[#0F172A] tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#C98A2C]" aria-hidden="true" />
                    {quickStats.totalStudents} lượt sinh viên
                  </span>
                )}
              </div>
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
                  Nhân bản môn mẫu...
                </Button>
                <Button
                  variant="primary"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setCreateOpen(true)}
                >
                  Tạo môn học mới...
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                leftIcon={<KeyRound className="w-4 h-4" />}
                onClick={() => setJoinOpen(true)}
              >
                Tham gia lớp bằng mã...
              </Button>
            )
          }
        />

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <GlassSegmentedTabs
            items={filterTabs}
            activeId={filter}
            ariaLabel="Lọc môn học"
            onChange={(next) => {
              setFilter(next);
              setSearchParams(next === "all" ? {} : { filter: next });
            }}
          />

          <div className="relative w-full md:w-80">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên môn, mã học phần…"
              className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-[14px] glass-surface-2 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/25 focus:border-[#0284C7]"
            />
            <kbd className="pointer-events-none hidden sm:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-[6px] border border-[rgba(2,132,199,0.2)] bg-white/80 font-mono text-[11px] font-semibold text-[#64748B]">
              /
            </kbd>
          </div>
        </div>

        {/* Asymmetric 75/25 Grid: Courses + Sticky Tasks Feed */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] items-start">
          <section aria-label="Danh sách môn học" className="min-w-0">
            {loading ? (
              <LoadingState label="Đang tải danh sách môn học…" rows={4} />
            ) : error ? (
              <ErrorState message={error} onRetry={loadCourses} />
            ) : filteredCourses.length === 0 ? (
              <EmptyState
                variant={searchQuery || filter !== "all" ? "no-results" : "first-use"}
                icon={<BookOpen className="w-6 h-6 text-[#0284C7]" />}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-6">
                {filteredCourses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    statusMeta={STATUS_LABELS[course.status]}
                    onOpen={handleOpenCourse}
                  />
                ))}
              </div>
            )}
          </section>

          <DashboardTasksPanel />
        </div>
      </div>

      <CourseMorphOverlay morph={morphing} onComplete={commitOpenCourse} />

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
          showToast("success", "Khởi tạo lớp học thành công.");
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
          showToast("success", "Nhân bản môn học mẫu thành công.");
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
