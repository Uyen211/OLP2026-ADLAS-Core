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

import React from "react";
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FolderKanban,
  Layers,
  LayoutDashboard,
  Megaphone,
  QrCode,
  Shield,
  UserCircle,
  Users,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  matchPrefixes?: string[];
}

export interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

export function buildAppShellNavGroups(
  courseId: string | undefined,
  isCourseInstructor: boolean,
  isAdmin: boolean
): NavGroup[] {
  if (!courseId) {
    const groups: NavGroup[] = [
      {
        id: "main",
        title: "Không gian cá nhân",
        items: [
          {
            label: "Khóa học của tôi",
            to: "/courses",
            icon: <LayoutDashboard className="w-4 h-4" />,
          },
          {
            label: "Hồ sơ & Định danh",
            to: "/profile",
            icon: <UserCircle className="w-4 h-4" />,
          },
        ],
      },
    ];
    if (isAdmin) {
      groups.push({
        id: "admin",
        title: "Quản trị hệ thống",
        items: [
          {
            label: "Cổng Quản trị Kỹ thuật",
            to: "/admin/identity",
            icon: <Shield className="w-4 h-4" />,
          },
        ],
      });
    }
    return groups;
  }

  const base = `/courses/${courseId}`;
  if (isCourseInstructor) {
    return [
      {
        id: "classroom",
        title: "Không gian lớp học",
        items: [
          {
            label: "Tổng quan & Đề cương",
            to: base,
            icon: <BookOpen className="w-4 h-4" />,
          },
          {
            label: "Bảng tin & Thông báo",
            to: `${base}?tab=announcements`,
            icon: <Megaphone className="w-4 h-4" />,
          },
          {
            label: "Thành viên & Nhóm",
            to: `${base}/roster`,
            icon: <Users className="w-4 h-4" />,
          },
          {
            label: "Điểm danh QR/PIN",
            to: `${base}/attendance`,
            icon: <QrCode className="w-4 h-4" />,
          },
        ],
      },
      {
        id: "teaching",
        title: "Giảng dạy & Đánh giá",
        items: [
          {
            label: "Học liệu & Bài giảng",
            to: `${base}/materials`,
            icon: <Layers className="w-4 h-4" />,
            matchPrefixes: [`${base}/materials`],
          },
          {
            label: "Bài tập",
            to: `${base}/assignments`,
            icon: <FolderKanban className="w-4 h-4" />,
            matchPrefixes: [`${base}/assignments`, "/assignments"],
          },
          {
            label: "Ngân hàng đề & Khảo thí",
            to: `${base}/exams`,
            icon: <ClipboardCheck className="w-4 h-4" />,
            matchPrefixes: [`${base}/exams`, `${base}/question-bank`],
          },
        ],
      },
      {
        id: "analytics",
        title: "Tổng hợp & Phân tích",
        items: [
          {
            label: "Sổ điểm & Báo cáo",
            to: `${base}/gradebook`,
            icon: <Award className="w-4 h-4" />,
          },
          {
            label: "Chẩn đoán Sư phạm",
            to: `${base}/heatmap`,
            icon: <Activity className="w-4 h-4" />,
          },
        ],
      },
    ];
  }

  return [
    {
      id: "classroom",
      title: "Lớp học & Chuyên cần",
      items: [
        {
          label: "Tổng quan & Đề cương",
          to: base,
          icon: <BookOpen className="w-4 h-4" />,
        },
        {
          label: "Bảng tin & Thông báo",
          to: `${base}?tab=announcements`,
          icon: <Megaphone className="w-4 h-4" />,
        },
        {
          label: "Điểm danh của tôi",
          to: `${base}/attendance`,
          icon: <QrCode className="w-4 h-4" />,
        },
      ],
    },
    {
      id: "learning",
      title: "Học tập & Đánh giá",
      items: [
        {
          label: "Học liệu & Bài giảng",
          to: `${base}/materials`,
          icon: <Layers className="w-4 h-4" />,
          matchPrefixes: [`${base}/materials`],
        },
        {
          label: "Bài tập",
          to: `${base}/assignments`,
          icon: <FolderKanban className="w-4 h-4" />,
          matchPrefixes: [`${base}/assignments`, "/assignments"],
        },
        {
          label: "Kiểm tra trực tuyến",
          to: `${base}/exams`,
          icon: <ClipboardCheck className="w-4 h-4" />,
          matchPrefixes: [`${base}/exams`],
        },
      ],
    },
    {
      id: "results",
      title: "Kết quả cá nhân",
      items: [
        {
          label: "Bảng điểm của tôi",
          to: `${base}/my-grades`,
          icon: <BarChart3 className="w-4 h-4" />,
          matchPrefixes: [`${base}/my-grades`, `${base}/grades`],
        },
      ],
    },
  ];
}

export function buildAppShellNavItems(
  courseId: string | undefined,
  isCourseInstructor: boolean,
  isAdmin: boolean
): NavItem[] {
  return buildAppShellNavGroups(courseId, isCourseInstructor, isAdmin).flatMap((g) => g.items);
}
