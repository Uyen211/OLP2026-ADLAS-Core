/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Copy,
  KeyRound,
  Plus,
  Search,
  Target,
  Users,
} from "lucide-react";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { CourseStatus, CourseSummary } from "../../../../types/course";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { PillFilter, type PillFilterOption } from "../../components/PillFilter";
import { showToast } from "../../components/Toast";
import { StudentLayout } from "../../layouts/StudentLayout";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { CloneTemplateModal } from "./CloneTemplateModal";
import { CreateCourseModal } from "./CreateCourseModal";
import { JoinCourseModal } from "./JoinCourseModal";
import { JoinByCodeBanner } from "../../../../features/tv3/course/components/JoinByCodeBanner";
import { DashboardTasksPanel } from "./DashboardTasksPanel";

type FilterValue = "all" | "teaching" | "learning" | "template";

const STATUS_LABELS: Record<CourseStatus, { label: string; className: string }> = {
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
    label: "Đã lưu trữ",
    className: "bg-mm-divider text-mm-text-muted",
  },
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
    try {
      const data = await courseService.listCourses();
      setCourses(data);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải danh sách môn học."
      );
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

  const filterOptions: PillFilterOption<FilterValue>[] = useMemo(() => {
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

  const Layout = canCreateCourse ? TeacherLayout : StudentLayout;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Top Solar Banner */}
        <div className="relative mb-6 overflow-hidden rounded-[28px] bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#F58B05] p-6 sm:p-8 text-[#1A1000] shadow-xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 text-xs font-black text-[#0F2236] shadow-sm mb-2">
                <Target className="h-3.5 w-3.5 text-[#F58B05]" />
                <span>Không Gian Giảng Dạy &amp; Học Tập Trực Tuyến</span>
              </div>
              <h1 className="font-mm-display text-2xl sm:text-4xl font-black tracking-tight text-[#1A1000]">
                Môn Học Của Tôi
              </h1>
              <p className="mt-1 font-script text-xl sm:text-2xl font-bold text-[#1A1000] -rotate-1">
                Quản lý đề cương, chuẩn đầu ra, ngân hàng đề thi &amp; phòng thi giám sát
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!canCreateCourse && (
                <button
                  type="button"
                  onClick={() => setJoinOpen(true)}
                  className="btn-tactile inline-flex items-center gap-2 rounded-full bg-[#0F2236] text-white px-5 py-2.5 font-mm-ui text-sm font-bold shadow-lg hover:bg-black"
                >
                  <KeyRound className="h-4 w-4 text-[#FFC22F]" />
                  <span>Nhập mã vào lớp</span>
                </button>
              )}

              {canCreateCourse && (
                <>
                  <button
                    type="button"
                    onClick={() => setCloneOpen(true)}
                    className="btn-tactile inline-flex items-center gap-2 rounded-full bg-white/90 text-[#0F2236] px-4 py-2.5 font-mm-ui text-sm font-bold shadow hover:bg-white"
                  >
                    <Copy className="h-4 w-4 text-[#F58B05]" />
                    <span>Nhân bản môn mẫu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="btn-tactile inline-flex items-center gap-2 rounded-full bg-[#1A1000] text-[#FFC22F] px-5 py-2.5 font-mm-ui text-sm font-black shadow-lg hover:bg-black"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tạo môn học mới</span>
                  </button>
                </>
              )}
            </div>
          </div>
          <div className="absolute -right-8 -bottom-8 h-40 w-40 rounded-full bg-white/20 blur-xl pointer-events-none" />
        </div>

        <div className="flex flex-col justify-between gap-4 border-b border-mm-divider pb-4 md:flex-row md:items-center">
          <PillFilter
            options={filterOptions}
            value={filter}
            onChange={(next) => {
              setFilter(next);
              setSearchParams(next === "all" ? {} : { filter: next });
            }}
          />

          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-mm-text-muted" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên môn hoặc mã môn..."
              className="w-full rounded-full border border-mm-border bg-mm-bg py-2 pl-10 pr-4 font-mm-ui text-sm text-mm-text placeholder:text-mm-text-muted focus:border-mm-blue-hover focus:outline-none focus:ring-2 focus:ring-mm-blue-hover/20"
            />
          </div>
        </div>

        {!canCreateCourse && (
          <JoinByCodeBanner onSuccess={() => loadCourses()} className="mb-6" />
        )}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
          <section aria-label="Danh sách môn học" className="min-w-0">
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 2xl:grid-cols-3">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-64 animate-pulse rounded-mm-card border border-mm-border bg-mm-divider/50"
              />
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <MmCard variant="standard" className="py-14 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-mm-blue-light/40 text-mm-blue-primary">
              <BookOpen className="h-7 w-7" />
            </div>
            <h2 className="font-mm-display text-xl font-medium text-mm-heading">
              Chưa có môn học phù hợp
            </h2>
            <p className="mx-auto mt-2 max-w-md font-mm-ui text-sm text-mm-text-secondary">
              Bạn có thể tham gia lớp học mới bằng mã 6 ký tự từ giảng viên
              {canCreateCourse ? " hoặc tạo môn học mới để bắt đầu giảng dạy." : "."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {!canCreateCourse && (
                <MmButton variant="secondary" onClick={() => setJoinOpen(true)}>
                  <KeyRound className="h-4 w-4" />
                  <span>Nhập mã vào lớp</span>
                </MmButton>
              )}
              {canCreateCourse && (
                <MmButton variant="brand" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  <span>Tạo môn học mới</span>
                </MmButton>
              )}
            </div>
          </MmCard>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredCourses.map((course, idx) => {
              const statusMeta = STATUS_LABELS[course.status];
              const isTemplate = course.is_template;
              const tintClass = isTemplate
                ? "card-solar-tint"
                : idx % 2 === 0
                ? "card-sky-tint"
                : "bg-gradient-to-br from-white via-[#F5FBFD] to-[#FFFBEB] border-2 border-[rgba(127,187,221,0.6)]";
              return (
                <div
                  key={course.id}
                  onClick={() => handleOpenCourse(course)}
                  className={`btn-tactile group relative flex flex-col justify-between overflow-hidden rounded-[22px] p-5 shadow-md hover:border-[#F58B05] hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer min-h-[225px] ${tintClass}`}
                >
                  <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#7FBBDD] via-[#FFC22F] to-[#F58B05] opacity-85" />
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3 mt-1">
                      <span className="rounded-full bg-[#C4E9F2] px-3 py-1 font-mm-data text-xs font-black text-[#0F2236] border border-[#7FBBDD]">
                        {course.course_code} · {course.section_code}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mm-ui text-[11px] font-bold ${statusMeta.className}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    <h2 className="line-clamp-2 font-mm-display text-lg font-bold leading-snug text-[#0F2236] group-hover:text-[#F58B05] transition-colors">
                      {course.name}
                    </h2>
                    <p className="mt-1 font-mm-data text-xs text-[#4A5F75]">
                      {course.semester} · {course.credits} tín chỉ
                    </p>
                  </div>

                  <div>
                    <div className="mt-4 flex items-center justify-between border-t border-[rgba(15,34,54,0.08)] pt-3 font-mm-data text-xs font-semibold text-[#4A5F75]">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 border border-[#C4E9F2]">
                        <Users className="h-3.5 w-3.5 text-[#F58B05]" />
                        {course.student_count} SV
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 border border-[#C4E9F2]">
                        <Target className="h-3.5 w-3.5 text-[#0F2236]" />
                        {course.lo_count} LO
                      </span>
                    </div>

                    <div className="mt-3 h-1.5 w-full rounded-full bg-white/90 border border-[rgba(127,187,221,0.45)] overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-[#7FBBDD] via-[#FFC22F] to-[#F58B05] rounded-full w-2/3" />
                    </div>
                  </div>
                </div>
              );
            })}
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
          navigate(`/courses/${created.id}`);
        }}
      />

      <CloneTemplateModal
        open={cloneOpen}
        mode="create-course"
        onClose={() => setCloneOpen(false)}
        onClonedCourse={(created) => {
          navigate(`/courses/${created.id}`);
        }}
      />

      <JoinCourseModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={() => {
          void loadCourses();
        }}
      />
    </Layout>
  );
};
