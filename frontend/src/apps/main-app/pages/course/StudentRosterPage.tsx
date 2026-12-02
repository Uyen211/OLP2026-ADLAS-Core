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
import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Users } from "lucide-react";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type {
  CourseDetail,
  GroupSetResponse,
  RosterItemResponse,
} from "../../../../types/course";
import { ConfirmModal } from "../../components/ConfirmModal";
import { showToast } from "../../components/Toast";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
import { AddStudentModal } from "./AddStudentModal";
import { GroupPartitionModal } from "./GroupPartitionModal";
import { RosterTableCard } from "./components/RosterTableCard";
import { JoinCodeAndOpsGrid } from "./components/JoinCodeAndOpsGrid";
import { CourseGroupsCard } from "./components/CourseGroupsCard";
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
      {/* Top Banner Solar Pop */}
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#F58B05] p-6 text-[#1A1000] shadow-lg">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-0.5 text-xs font-black text-[#0F2236] shadow-sm mb-2">
              <Users className="h-3.5 w-3.5 text-[#F58B05]" />
              <span>Ghi Danh &amp; Phân Nhóm Học Tập</span>
            </div>
            <h1 className="font-mm-display text-2xl md:text-3xl font-black text-[#1A1000]">
              Danh Sách Sinh Viên &amp; Mã Vào Lớp
            </h1>
            <p className="font-script text-lg md:text-xl font-bold text-[#1A1000] mt-0.5 -rotate-1">
              Sinh viên tự nhập mã 6 ký tự để ghi danh và đồng bộ kết quả học vụ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-2xl bg-white/90 border-2 border-[#1A1000] px-4 py-2 font-mm-data text-sm font-black text-[#0F2236] shadow">
              Sĩ số: {totalStudents} sinh viên
            </span>
          </div>
        </div>
      </div>
      {isInstructor && (
        <JoinCodeAndOpsGrid
          courseId={courseId}
          courseCode={course?.course_code}
          joinCode={joinCode ?? ""}
          copied={copied}
          isReadOnly={isReadOnly}
          enrollmentOpen={enrollmentOpen}
          togglingEnrollment={togglingEnrollment}
          totalStudents={totalStudents}
          onCopyCode={() => void handleCopyCode()}
          onOpenRegenerate={() => setConfirmRegenerate(true)}
          onToggleEnrollment={() => void handleToggleEnrollment()}
          onOpenPartition={() => setPartitionOpen(true)}
        />
      )}
      {isInstructor && (
        <RosterTableCard
          totalStudents={totalStudents}
          searchQuery={searchQuery}
          loadingRoster={loadingRoster}
          rosterItems={rosterItems}
          isReadOnly={isReadOnly}
          onSearchChange={setSearchQuery}
          onRemoveStudent={setRemovingStudent}
        />
      )}
      <CourseGroupsCard
        groupSets={groupSets}
        loadingGroups={loadingGroups}
        currentUserId={me?.id}
        isInstructor={isInstructor}
        joiningGroupId={joiningGroupId}
        onJoinGroup={(gid) => void handleStudentJoinGroup(gid)}
      />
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
