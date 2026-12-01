// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import {
  Check,
  Copy,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
  Users,
} from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughDoodle } from "../../../../design-system/primitives/RoughDoodle";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type {
  CourseDetail,
  GroupSetResponse,
  RosterItemResponse,
} from "../../../../types/course";
import { Badge, Button, Card } from "../../../../components/ui";
import { ConfirmModal } from "../../components/ConfirmModal";
import { showToast } from "../../components/Toast";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { AddStudentModal } from "./AddStudentModal";
import { GroupPartitionModal } from "./GroupPartitionModal";
import { RosterExportButton } from "../../../../features/tv3/course/components/RosterExportButton";

export interface StudentRosterPageProps {
  courseIdProp?: string;
  courseProp?: CourseDetail | null;
  embedded?: boolean;
  onCourseUpdated?: (course: CourseDetail) => void;
}

export const StudentRosterPage: React.FC<StudentRosterPageProps> = ({
  courseIdProp,
  courseProp,
  embedded = false,
  onCourseUpdated,
}) => {
  const params = useParams<{ courseId: string }>();
  const courseId = courseIdProp ?? params.courseId ?? "";
  const me = useAuthStore((s) => s.me);

  const [course, setCourse] = useState<CourseDetail | null>(courseProp ?? null);
  const [joinCode, setJoinCode] = useState<string | null>(courseProp?.join_code ?? null);
  const [enrollmentOpen, setEnrollmentOpen] = useState<boolean>(
    courseProp?.is_enrollment_open ?? false
  );
  const [copied, setCopied] = useState(false);

  const [rosterItems, setRosterItems] = useState<RosterItemResponse[]>([]);
  const [totalStudents, setTotalStudents] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [loadingRoster, setLoadingRoster] = useState(false);

  const [groupSets, setGroupSets] = useState<GroupSetResponse[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);

  const [partitionOpen, setPartitionOpen] = useState(false);
  const [addStudentOpen, setAddStudentOpen] = useState(false);

  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [togglingEnrollment, setTogglingEnrollment] = useState(false);

  const [removingStudent, setRemovingStudent] = useState<RosterItemResponse | null>(null);
  const [removingLoading, setRemovingLoading] = useState(false);
  const [joiningGroupId, setJoiningGroupId] = useState<string | null>(null);

  const isInstructor =
    course?.my_role === "INSTRUCTOR" || me?.system_role === "ADMIN";
  const isReadOnly = course?.status === "ARCHIVED" || Boolean(course?.is_template);

  useEffect(() => {
    if (courseProp) {
      setCourse(courseProp);
      setJoinCode(courseProp.join_code ?? null);
      setEnrollmentOpen(courseProp.is_enrollment_open);
    }
  }, [courseProp]);

  const loadCourseIfNeeded = useCallback(async () => {
    if (courseProp || !courseId) return;
    try {
      const detail = await courseService.getCourseDetail(courseId);
      setCourse(detail);
      setJoinCode(detail.join_code ?? null);
      setEnrollmentOpen(detail.is_enrollment_open);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải thông tin lớp học."
      );
    }
  }, [courseId, courseProp]);

  const loadRoster = useCallback(async () => {
    if (!courseId || !isInstructor) return;
    setLoadingRoster(true);
    try {
      const page = await courseService.listRoster(courseId, {
        q: searchQuery.trim() || undefined,
        page: 1,
        pageSize: 200,
      });
      setRosterItems(page.items);
      setTotalStudents(page.total);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tải danh sách sinh viên."
      );
    } finally {
      setLoadingRoster(false);
    }
  }, [courseId, isInstructor, searchQuery]);

  const loadGroups = useCallback(async () => {
    if (!courseId) return;
    setLoadingGroups(true);
    try {
      const sets = await courseService.listGroups(courseId);
      setGroupSets(sets);
    } catch {
      // Ignore if student has no groups yet
    } finally {
      setLoadingGroups(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadCourseIfNeeded();
  }, [loadCourseIfNeeded]);

  useEffect(() => {
    void loadRoster();
  }, [loadRoster]);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleCopyCode = async () => {
    if (!joinCode) return;
    try {
      await navigator.clipboard.writeText(joinCode);
      setCopied(true);
      showToast("success", `Đã sao chép mã lớp ${joinCode}!`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("warning", "Trình duyệt không cho phép sao chép tự động.");
    }
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      const res = await courseService.regenerateJoinCode(courseId);
      setJoinCode(res.join_code ?? null);
      setEnrollmentOpen(res.is_enrollment_open);
      if (course) {
        const updatedCourse: CourseDetail = {
          ...course,
          join_code: res.join_code ?? null,
          is_enrollment_open: res.is_enrollment_open,
        };
        setCourse(updatedCourse);
        onCourseUpdated?.(updatedCourse);
      }
      showToast("success", `Đã cấp mã vào lớp mới: ${res.join_code ?? ""}`);
      setConfirmRegenerate(false);
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể cấp mã vào lớp mới."
      );
    } finally {
      setRegenerating(false);
    }
  };

  const handleToggleEnrollment = async () => {
    setTogglingEnrollment(true);
    try {
      const updated = await courseService.updateJoinCodeSettings(
        courseId,
        !enrollmentOpen
      );
      setCourse(updated);
      setEnrollmentOpen(updated.is_enrollment_open);
      onCourseUpdated?.(updated);
      showToast(
        "success",
        updated.is_enrollment_open
          ? "Đã bật cho phép sinh viên tự vào lớp bằng mã."
          : "Đã tắt tự vào lớp bằng mã."
      );
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError
          ? err.message
          : "Không thể thay đổi trạng thái ghi danh."
      );
    } finally {
      setTogglingEnrollment(false);
    }
  };

  const handleRemoveStudent = async () => {
    if (!removingStudent) return;
    setRemovingLoading(true);
    try {
      await courseService.removeStudent(courseId, removingStudent.user_id);
      showToast("success", `Đã xóa sinh viên ${removingStudent.full_name} khỏi lớp.`);
      setRemovingStudent(null);
      void loadRoster();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể xóa sinh viên khỏi lớp."
      );
    } finally {
      setRemovingLoading(false);
    }
  };

  const handleStudentJoinGroup = async (groupId: string) => {
    setJoiningGroupId(groupId);
    try {
      await courseService.studentJoinGroup(courseId, groupId);
      showToast("success", "Bạn đã tham gia nhóm thành công!");
      void loadGroups();
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể tham gia nhóm này."
      );
    } finally {
      setJoiningGroupId(null);
    }
  };

  const content = (
    <div className="space-y-6">
      {/* Learning Studio Header (Crisp Sky & Solar Academy) */}
      <section
        aria-label="Quản lý danh sách sinh viên và mã vào lớp"
        className="rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)] px-6 py-6 sm:px-8"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <Badge variant="sky" icon={<Users className="h-3.5 w-3.5" />}>
              Ghi danh &amp; Phân nhóm học tập
            </Badge>
            <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
              Danh sách Sinh viên &amp; Mã vào lớp
            </h1>
            <p className="text-sm text-[var(--ink-secondary)]">
              Sinh viên tự nhập mã 6 ký tự để ghi danh và đồng bộ kết quả học vụ.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <RoughDoodle variant="sparkle" size={32} className="hidden text-[var(--color-solar)] sm:block" />
            <span className="rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-canvas)] px-4 py-2 font-mono text-sm font-bold tabular-nums text-[var(--ink-primary)] shadow-[var(--shadow-xs)]">
              Sĩ số: {totalStudents} sinh viên
            </span>
          </div>
        </div>
      </section>

      {isInstructor && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Join Code Card */}
          <Card className="lg:col-span-7 space-y-5 border-[var(--border-sky)]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  <DoodleIcon name="stars" size={15} className="text-[var(--color-solar)]" />
                  <span>Mã vào lớp chính thức (Join Code)</span>
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span
                    translate="no"
                    className="font-mono text-3xl sm:text-4xl font-bold leading-none tracking-[0.22em] tabular-nums text-[var(--ink-primary)] bg-[var(--color-sky-ice)]/65 px-4 py-2.5 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-cerulean)]/50"
                  >
                    {joinCode || "------"}
                  </span>
                  {joinCode && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleCopyCode}
                      leftIcon={
                        copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />
                      }
                    >
                      {copied ? "Đã chép" : "Sao chép"}
                    </Button>
                  )}
                </div>
              </div>

              {!isReadOnly && (
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => setConfirmRegenerate(true)}
                >
                  Cấp mã mới
                </Button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
              <div>
                <span className="text-sm font-semibold text-[var(--ink-primary)]">
                  Cho phép sinh viên tự vào lớp bằng mã
                </span>
                <p className="text-xs text-[var(--ink-secondary)]">
                  {enrollmentOpen ? "Đang mở nhận sinh viên" : "Đang khóa ghi danh"}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enrollmentOpen}
                aria-label="Cho phép sinh viên tự vào lớp bằng mã"
                disabled={isReadOnly || togglingEnrollment}
                onClick={handleToggleEnrollment}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  enrollmentOpen ? "bg-[var(--color-solar)]" : "bg-[var(--border-strong)]"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] transition-transform ${
                    enrollmentOpen ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </Card>

          {/* Quick Operations Card */}
          <Card variant="tint" className="flex flex-col justify-between lg:col-span-5 border-[var(--border-sky)] bg-[var(--color-sky-ice)]/45">
            <div>
              <h2 className="inline-flex items-center gap-2 font-display text-base font-bold text-[var(--ink-primary)]">
                <DoodleIcon name="book-open" size={18} className="text-[var(--color-cerulean)]" />
                <span>Quản trị Sĩ số &amp; Dữ liệu lớp</span>
              </h2>
              <p className="mt-1 text-sm text-[var(--ink-secondary)]">
                Sinh viên tự đăng ký tài khoản và nhập mã Join Code để vào lớp.
              </p>
              <p className="mt-2 text-sm text-[var(--ink-secondary)]">
                Tổng số đã ghi danh:{" "}
                <span className="font-mono font-bold tabular-nums text-[var(--ink-primary)]">
                  {totalStudents} sinh viên
                </span>
              </p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <RosterExportButton courseId={courseId} courseCode={course?.course_code} />
              <Button
                variant="secondary"
                size="sm"
                disabled={isReadOnly || totalStudents === 0}
                leftIcon={<Shuffle className="h-4 w-4" />}
                onClick={() => setPartitionOpen(true)}
              >
                Phân nhóm ngẫu nhiên
              </Button>
            </div>
          </Card>
        </div>
      )}

      {isInstructor && (
        <section
          aria-label="Danh sách sinh viên"
          className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--color-canvas)] shadow-[var(--shadow-xs)] overflow-hidden"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] px-6 py-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
                Danh sách sinh viên
              </h2>
              <p className="font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                Tổng số: {totalStudents} sinh viên
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo họ tên hoặc MSSV…"
                className="min-h-[40px] w-full rounded-[var(--radius-pill)] border border-[var(--border-default)] bg-[var(--color-canvas)] py-2 pl-10 pr-4 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
              />
            </div>
          </div>

          {loadingRoster ? (
            <div className="p-8 text-center text-sm text-[var(--ink-secondary)]">
              Đang tải danh sách sinh viên…
            </div>
          ) : rosterItems.length === 0 ? (
            <div className="p-10 text-center">
              <Users className="mx-auto mb-3 h-8 w-8 text-[var(--ink-muted)]" />
              <p className="text-sm text-[var(--ink-secondary)]">
                Chưa có sinh viên nào trong danh sách lớp.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-default)] bg-[var(--color-sky-whisper)] text-xs font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                    <th className="px-6 py-3">STT</th>
                    <th className="px-6 py-3">MSSV</th>
                    <th className="px-6 py-3">Họ và tên</th>
                    <th className="px-6 py-3">Email</th>
                    <th className="px-6 py-3">Nhóm đồ án</th>
                    <th className="px-6 py-3">Trạng thái</th>
                    {!isReadOnly && <th className="px-6 py-3 text-right">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-sm">
                  {rosterItems.map((student, idx) => (
                    <tr
                      key={student.user_id}
                      className="transition-colors hover:bg-[var(--color-sky-whisper)]"
                    >
                      <td className="px-6 py-3.5 font-mono text-xs tabular-nums text-[var(--ink-secondary)]">
                        {idx + 1}
                      </td>
                      <td
                        translate="no"
                        className="px-6 py-3.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]"
                      >
                        {student.user_code || "—"}
                      </td>
                      <td className="px-6 py-3.5 font-medium text-[var(--ink-primary)]">
                        {student.full_name}
                      </td>
                      <td className="px-6 py-3.5 text-[var(--ink-secondary)]">
                        {student.email}
                      </td>
                      <td className="px-6 py-3.5">
                        {student.group_name ? (
                          <Badge variant="sky">{student.group_name}</Badge>
                        ) : (
                          <span className="text-xs text-[var(--ink-muted)]">Chưa xếp nhóm</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge
                          variant={
                            student.status === "ACTIVE"
                              ? "success"
                              : student.status === "COMPLETED"
                                ? "info"
                                : "neutral"
                          }
                        >
                          {student.status === "ACTIVE"
                            ? "Đang học"
                            : student.status === "COMPLETED"
                              ? "Hoàn thành"
                              : "Đã rời lớp"}
                        </Badge>
                      </td>
                      {!isReadOnly && (
                        <td className="px-6 py-3.5 text-right">
                          <button
                            type="button"
                            aria-label={`Xóa ${student.full_name}`}
                            onClick={() => setRemovingStudent(student)}
                            className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2.5 py-1.5 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Xóa</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--ink-primary)]">
              Danh sách nhóm học tập
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Các bộ nhóm đã được thiết lập trong lớp học phần này
            </p>
          </div>
        </div>

        {loadingGroups ? (
          <p className="py-6 text-center text-sm text-[var(--ink-secondary)]">
            Đang tải danh sách nhóm…
          </p>
        ) : groupSets.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--ink-secondary)]">
            Chưa có bộ nhóm nào được tạo trong lớp học này.
          </p>
        ) : (
          <div className="space-y-6">
            {groupSets.map((set) => (
              <div key={set.group_set_name} className="space-y-3">
                <h3 className="font-display text-base font-semibold text-[var(--ink-primary)]">
                  {set.group_set_name}
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {set.groups.map((grp) => {
                    const isMember = grp.members.some((m) => m.user_id === me?.id);
                    return (
                      <div
                        key={grp.id ?? grp.name}
                        className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-sky-whisper)] p-4"
                      >
                        <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                          <span className="text-sm font-semibold text-[var(--ink-primary)]">
                            {grp.name}
                          </span>
                          <Badge variant="neutral">
                            <span className="font-mono tabular-nums">
                              {grp.members.length} thành viên
                            </span>
                          </Badge>
                        </div>
                        {grp.members.length === 0 ? (
                          <p className="py-2 text-xs text-[var(--ink-muted)]">
                            Chưa có thành viên
                          </p>
                        ) : (
                          <ul className="space-y-1.5">
                            {grp.members.map((m) => (
                              <li
                                key={m.user_id}
                                className="flex items-center justify-between text-xs text-[var(--ink-secondary)]"
                              >
                                <span className="truncate font-medium text-[var(--ink-primary)]">
                                  {m.full_name}
                                </span>
                                <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                                  {m.user_code || ""}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {!isInstructor && !isMember && grp.id && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="mt-3 w-full"
                            loading={joiningGroupId === grp.id}
                            onClick={() => grp.id && handleStudentJoinGroup(grp.id)}
                          >
                            Tham gia nhóm
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <AddStudentModal
        open={addStudentOpen}
        courseId={courseId}
        onClose={() => setAddStudentOpen(false)}
        onAdded={() => {
          void loadRoster();
        }}
      />

      <GroupPartitionModal
        open={partitionOpen}
        courseId={courseId}
        onClose={() => setPartitionOpen(false)}
        onSaved={() => {
          void loadGroups();
          void loadRoster();
        }}
      />

      <ConfirmModal
        open={confirmRegenerate}
        title="Cấp mã vào lớp mới?"
        description="Mã vào lớp cũ sẽ lập tức hết hiệu lực. Sinh viên chưa ghi danh sẽ cần sử dụng mã mới để tham gia lớp."
        confirmLabel="Cấp mã mới"
        danger={false}
        loading={regenerating}
        onConfirm={handleRegenerateCode}
        onCancel={() => setConfirmRegenerate(false)}
      />

      <ConfirmModal
        open={Boolean(removingStudent)}
        title="Xóa sinh viên khỏi lớp học?"
        description={`Bạn có chắc muốn xóa sinh viên ${removingStudent?.full_name ?? ""} khỏi danh sách lớp? Lịch sử học tập sẽ được giữ lại và có thể thêm lại sau.`}
        confirmLabel="Xóa khỏi lớp"
        danger
        loading={removingLoading}
        onConfirm={handleRemoveStudent}
        onCancel={() => setRemovingStudent(null)}
      />
    </div>
  );

  if (embedded) return content;

  return <CourseWorkspaceLayout course={course} activeSegment="roster">{content}</CourseWorkspaceLayout>;
};
