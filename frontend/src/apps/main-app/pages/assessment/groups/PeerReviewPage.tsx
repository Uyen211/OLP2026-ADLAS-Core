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

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Scale, Users } from "lucide-react";
import { AppShell, FrostedPageHeader } from "../../../../../components/layouts";
import { EmptyState, GlassSegmentedTabs, LoadingState } from "../../../../../components/ui";
import { PeerReviewMatrix } from "./components/PeerReviewMatrix";
import { PeerReviewFactorTable } from "./components/PeerReviewFactorTable";
import { assessmentService } from "../../../../../services/assessmentService";
import { useAuthStore } from "../../../../../stores/authStore";
import type {
  StudentGroupResponse,
  PeerReviewSummaryResponse,
} from "../../../../../types/assessment";

export const PeerReviewPage: React.FC = () => {
  const { courseId, assignmentId } = useParams<{ courseId?: string; assignmentId: string }>();
  const me = useAuthStore((s) => s.me);
  const isInstructor =
    me?.system_role === "ADMIN" ||
    Boolean(
      courseId &&
        me?.course_roles?.some(
          (cr) => cr.course_id === courseId && cr.role === "INSTRUCTOR"
        )
    );

  const [activeTab, setActiveTab] = useState<"evaluate" | "summary">("evaluate");
  const [currentGroup, setCurrentGroup] = useState<StudentGroupResponse | null>(null);
  const [summary, setSummary] = useState<PeerReviewSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    try {
      const myGroup = await assessmentService.getMyGroup(assignmentId).catch(() => null);
      setCurrentGroup(myGroup);

      if (myGroup) {
        const factors = await assessmentService
          .getPeerReviewFactors(assignmentId, myGroup.id)
          .catch(() => null);
        setSummary(factors);
      }
    } catch {
      // Non-blocking
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [assignmentId]);

  const tabs = [
    { id: "evaluate" as const, label: "Đánh giá chéo thành viên", icon: <Users className="w-4 h-4" /> },
    { id: "summary" as const, label: "Bảng tổng hợp hệ số Fi", icon: <Scale className="w-4 h-4" /> },
  ];

  return (
    <AppShell
      breadcrumbs={[
        { label: "Khóa học", to: "/courses" },
        { label: "Bài tập & Đồ án", to: courseId ? `/courses/${courseId}?tab=assignments` : "/courses" },
        { label: "Đánh giá chéo (Peer Review)" },
      ]}
      isInstructorOverride={isInstructor}
    >
      <div className="space-y-6">
        <FrostedPageHeader
          title="Đánh giá chéo năng lực & đóng góp (Peer Review)"
          description="Đánh giá ẩn danh sự đóng góp của các thành viên trong nhóm nhằm xác định hệ số điều chỉnh điểm Fi công bằng và minh bạch."
        />

        <GlassSegmentedTabs
          items={tabs}
          activeId={activeTab}
          onChange={setActiveTab}
          ariaLabel="Phân mục đánh giá chéo"
        />

        {isLoading ? (
          <LoadingState label="Đang tải thông tin đánh giá chéo…" rows={4} />
        ) : !currentGroup ? (
          <EmptyState
            title="Chưa tham gia nhóm"
            description="Bạn chưa tham gia nhóm nào trong bài tập này để thực hiện đánh giá chéo."
            icon={<Users className="w-6 h-6 text-[#0284C7]" />}
          />
        ) : (
          <>
            {activeTab === "evaluate" && me && (
              <PeerReviewMatrix
                assignmentId={assignmentId || ""}
                group={currentGroup}
                currentUserId={me.id}
                onSubmitted={loadData}
              />
            )}

            {activeTab === "summary" && summary && (
              <PeerReviewFactorTable
                summary={summary}
                isInstructor={isInstructor}
              />
            )}
          </>
        )}
      </div>
    </AppShell>
  );
};
