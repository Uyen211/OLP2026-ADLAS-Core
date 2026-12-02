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

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Copy,
  KeyRound,
  Plus,
  Search,
} from "lucide-react";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { CourseStatus, CourseSummary } from "../../../../types/course";
import { AppShell, PageHeader } from "../../../../components/layouts";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  type BadgeVariant,
} from "../../../../components/ui";
import { showToast } from "../../components/Toast";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { CourseCard } from "./components/CourseCard";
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
      <div className="space-y-6">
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
                  variant="accent"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => setCreateOpen(true)}
                >
                  Tạo môn học mới
                </Button>
              </>
            ) : (
              <Button
                variant="accent"
                leftIcon={<KeyRound className="w-4 h-4" />}
                onClick={() => setJoinOpen(true)}
              >
                Tham gia lớp bằng mã
              </Button>
            )
          }
        />

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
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
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#0F2236] text-white border-[#0F2236]"
                      : "bg-white text-[#2B4257] border-[rgba(15,34,54,0.16)] hover:bg-[#EAF6FA]"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-[#EAF6FA] text-[#0F2236]"
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5F75]" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên môn, mã học phần…"
              className="w-full min-h-[40px] pl-10 pr-4 py-2 rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white text-sm text-[#0F2236] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#7FBBDD]/40 focus:border-[#2A6E94]"
            />
          </div>
        </div>

        {/* Main Grid: Courses + Tasks Feed */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] items-start">
          <section aria-label="Danh sách môn học" className="min-w-0">
            {loading ? (
              <LoadingState label="Đang tải danh sách môn học…" rows={4} />
            ) : error ? (
              <ErrorState
                message={error}
                onRetry={loadCourses}
              />
            ) : filteredCourses.length === 0 ? (
              <EmptyState
                variant={searchQuery || filter !== "all" ? "no-results" : "first-use"}
                icon={<BookOpen className="w-6 h-6 text-[#2A6E94]" />}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-5">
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
