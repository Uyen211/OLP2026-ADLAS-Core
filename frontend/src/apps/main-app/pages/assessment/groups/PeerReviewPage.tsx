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

  const [activeTab, setActiveTab] = useState<"evaluate" | "summary">(
    isInstructor ? "summary" : "evaluate"
  );
  const [currentGroup, setCurrentGroup] = useState<StudentGroupResponse | null>(null);
  const [allGroups, setAllGroups] = useState<StudentGroupResponse[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [summary, setSummary] = useState<PeerReviewSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    try {
      const myGroup = await assessmentService.getMyGroup(assignmentId).catch(() => null);
      setCurrentGroup(myGroup);

      if (myGroup) {
        setSelectedGroupId(myGroup.id);
        const factors = await assessmentService
          .getPeerReviewFactors(assignmentId, myGroup.id)
          .catch(() => null);
        setSummary(factors);
      } else if (isInstructor) {
        const groups = await assessmentService.listGroups(assignmentId).catch(() => []);
        setAllGroups(groups);
        const firstId = groups[0]?.id || "";
        setSelectedGroupId(firstId);
        if (firstId) {
          const factors = await assessmentService
            .getPeerReviewFactors(assignmentId, firstId)
            .catch(() => null);
          setSummary(factors);
        } else {
          setSummary(null);
        }
      }
    } catch {
      // Non-blocking
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [assignmentId, isInstructor]);

  const handleSelectInstructorGroup = async (groupId: string) => {
    setSelectedGroupId(groupId);
    if (!assignmentId || !groupId) return;
    const factors = await assessmentService
      .getPeerReviewFactors(assignmentId, groupId)
      .catch(() => null);
    setSummary(factors);
  };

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
        ) : !currentGroup && !(isInstructor && allGroups.length > 0) ? (
          <EmptyState
            title={isInstructor ? "Chưa có nhóm nào" : "Chưa tham gia nhóm"}
            description={
              isInstructor
                ? "Bài tập này chưa có nhóm sinh viên nào để xem tổng hợp đánh giá chéo."
                : "Bạn chưa tham gia nhóm nào trong bài tập này để thực hiện đánh giá chéo."
            }
            icon={<Users className="w-6 h-6 text-[#0284C7]" />}
          />
        ) : (
          <>
            {isInstructor && allGroups.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-[rgba(2,132,199,0.16)] bg-white/80 px-4 py-3 text-sm">
                <span className="font-semibold text-[#0F172A]">Chọn nhóm xem hệ số Fi:</span>
                <select
                  aria-label="Chọn nhóm xem đánh giá chéo"
                  value={selectedGroupId}
                  onChange={(e) => void handleSelectInstructorGroup(e.target.value)}
                  className="rounded-[10px] border border-[rgba(15,23,42,0.14)] bg-white px-3 py-1.5 text-sm text-[#0F172A]"
                >
                  {allGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.group_name} ({g.members?.length ?? 0} thành viên)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {activeTab === "evaluate" && me && currentGroup && (
              <PeerReviewMatrix
                assignmentId={assignmentId || ""}
                group={currentGroup}
                currentUserId={me.id}
                onSubmitted={loadData}
              />
            )}

            {activeTab === "evaluate" && isInstructor && !currentGroup && (
              <EmptyState
                title="Chế độ xem Giảng viên"
                description="Giảng viên xem kết quả tổng hợp hệ số Fi tại tab Bảng tổng hợp hệ số Fi."
                icon={<Scale className="w-6 h-6 text-[#0284C7]" />}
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
