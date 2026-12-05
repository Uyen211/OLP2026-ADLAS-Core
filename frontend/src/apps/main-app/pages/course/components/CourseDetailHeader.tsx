// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FolderOpen,
  Lock,
  Megaphone,
  Unlock,
  Users,
} from "lucide-react";
import type { CourseDetail, CourseStatus } from "../../../../../types/course";
import { FrostedPageHeader } from "../../../../../components/layouts";
import {
  Badge,
  Button,
  GlassSegmentedTabs,
  type BadgeVariant,
} from "../../../../../components/ui";
import type { DetailTab } from "../hooks/useCourseDetailData";

const STATUS_BADGE: Record<CourseStatus, { label: string; variant: BadgeVariant }> = {
  UNPUBLISHED: { label: "Bản nháp", variant: "neutral" },
  PUBLISHED: { label: "Đang mở", variant: "success" },
  ENROLLMENT_CLOSED: { label: "Đóng ghi danh", variant: "warning" },
  ARCHIVED: { label: "Đã lưu trữ (Chỉ đọc)", variant: "neutral" },
};

const ROLE_LABELS: Record<string, string> = {
  INSTRUCTOR: "Giảng viên",
  TA: "Trợ giảng",
  STUDENT: "Sinh viên",
};

export interface CourseDetailHeaderProps {
  course: CourseDetail;
  activeTab: DetailTab;
  canEdit: boolean;
  onRequestStatusChange: (target: CourseStatus) => void;
}

export const CourseDetailHeader: React.FC<CourseDetailHeaderProps> = ({
  course,
  activeTab,
  canEdit,
  onRequestStatusChange,
}) => {
  const navigate = useNavigate();
  const statusInfo = STATUS_BADGE[course.status];

  const tabItems = [
    { id: "overview" as DetailTab, label: "Tổng quan", icon: <BookOpen className="w-4 h-4" /> },
    { id: "materials" as DetailTab, label: "Học liệu", icon: <FolderOpen className="w-4 h-4" /> },
    {
      id: "assignments" as DetailTab,
      label: "Bài tập & Thi",
      icon: <ClipboardList className="w-4 h-4" />,
    },
    {
      id: "announcements" as DetailTab,
      label: "Thông báo",
      icon: <Megaphone className="w-4 h-4" />,
    },
    { id: "roster" as DetailTab, label: "Thành viên", icon: <Users className="w-4 h-4" /> },
  ];

  const handleTabChange = (next: DetailTab) => {
    if (next === "overview") navigate(`/courses/${course.id}`);
    else if (next === "materials") navigate(`/courses/${course.id}/materials`);
    else if (next === "assignments") navigate(`/courses/${course.id}/assignments`);
    else if (next === "roster") navigate(`/courses/${course.id}/roster`);
    else if (next === "announcements") navigate(`/courses/${course.id}?tab=announcements`);
  };

  return (
    <div className="space-y-4">
      <FrostedPageHeader
        title={course.name}
        meta={
          <>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-[7px] bg-[#F1F5F9] border border-[rgba(15,23,42,0.08)] font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
              {course.course_code} · {course.section_code}
            </span>
            <span className="text-xs font-mono text-[#64748B] tabular-nums">
              {course.semester} · {course.credits} tín chỉ
            </span>
            {course.my_role && (
              <Badge variant="primary">{ROLE_LABELS[course.my_role] || course.my_role}</Badge>
            )}
            <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
            {course.is_template && <Badge variant="amber">Môn mẫu</Badge>}
          </>
        }
        actions={
          canEdit && !course.is_template ? (
            <>
              {course.status === "UNPUBLISHED" && (
                <Button
                  variant="primary"
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={() => onRequestStatusChange("PUBLISHED")}
                >
                  Xuất bản môn học...
                </Button>
              )}
              {course.status === "PUBLISHED" && (
                <Button
                  variant="secondary"
                  leftIcon={<Lock className="w-4 h-4" />}
                  onClick={() => onRequestStatusChange("ENROLLMENT_CLOSED")}
                >
                  Đóng ghi danh...
                </Button>
              )}
              {course.status === "ENROLLMENT_CLOSED" && (
                <Button
                  variant="secondary"
                  leftIcon={<Unlock className="w-4 h-4" />}
                  onClick={() => onRequestStatusChange("PUBLISHED")}
                >
                  Mở lại ghi danh...
                </Button>
              )}
            </>
          ) : undefined
        }
      />

      {canEdit && course.status === "UNPUBLISHED" && (
        <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB]/92 backdrop-blur-md px-4 py-3.5 text-sm text-[#78500F] sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold text-[#926114]">Môn học đang ở trạng thái Bản nháp</p>
            <p className="text-xs text-[#78500F]/90 mt-0.5">
              Sinh viên chưa thể tham gia bằng mã lớp. Hãy xuất bản để mở lớp học phần.
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<CheckCircle2 className="w-4 h-4" />}
            onClick={() => onRequestStatusChange("PUBLISHED")}
          >
            Xuất bản ngay...
          </Button>
        </div>
      )}

      <GlassSegmentedTabs
        items={tabItems}
        activeId={activeTab}
        onChange={handleTabChange}
        ariaLabel="Phân mục trong khóa học"
      />
    </div>
  );
};
