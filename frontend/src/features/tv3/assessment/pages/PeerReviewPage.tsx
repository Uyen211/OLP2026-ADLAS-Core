// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughNotation } from "react-rough-notation";
import { AppShell } from "../../../../components/layouts";
import { Badge, Card, EmptyState, LoadingState } from "../../../../components/ui";
import { PeerReviewMatrix } from "../components/PeerReviewMatrix";
import { PeerReviewFactorTable } from "../components/PeerReviewFactorTable";
import { assessmentService } from "../../../../services/assessmentService";
import { useAuthStore } from "../../../../stores/authStore";
import type {
  StudentGroupResponse,
  PeerReviewSummaryResponse,
} from "../../../../types/assessment";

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

  const [activeTab, setActiveTab] = useState<string>("evaluate");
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
    loadData();
  }, [assignmentId]);

  const tabs = [
    { id: "evaluate", label: "Đánh giá chéo thành viên" },
    { id: "summary", label: "Bảng tổng hợp hệ số Fi" },
  ];

  return (
    <AppShell
      breadcrumbs={[
        { label: "Khóa học", to: "/courses" },
        {
          label: "Bài tập & Đồ án",
          to: courseId ? `/courses/${courseId}?tab=assignments` : "/courses",
        },
        { label: "Đánh giá chéo (Peer Review)" },
      ]}
      isInstructorOverride={isInstructor}
    >
      <div className="space-y-6">
        {/* Editorial Peer Feedback Callout Header */}
        <section
          aria-label="Đánh giá chéo năng lực và đóng góp"
          className="rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)] px-6 py-6 sm:px-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-2 max-w-[68ch]">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="sky">Blind Peer Review</Badge>
                {currentGroup && (
                  <Badge variant="sunshine">Nhóm: {currentGroup.group_name}</Badge>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
                Đánh giá chéo Năng lực &amp; Đóng góp
              </h1>
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">
                Phản hồi{" "}
                <RoughNotation
                  type="highlight"
                  show
                  color="rgba(255, 194, 47, 0.45)"
                  padding={2}
                  iterations={1}
                >
                  <strong className="font-semibold text-[var(--ink-primary)]">
                    ẩn danh, công bằng &amp; minh bạch
                  </strong>
                </RoughNotation>{" "}
                sự đóng góp của từng thành viên nhằm xác định hệ số điều chỉnh điểm{" "}
                <span translate="no" className="font-mono font-semibold text-[var(--ink-primary)]">
                  Fi
                </span>
                .
              </p>
            </div>
            <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[var(--border-sky)] bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]">
              <DoodleIcon name="clipboard-check" size={28} strokeWidth={2} aria-hidden="true" />
            </div>
          </div>
        </section>

        {/* Underline Tabs */}
        <div
          role="tablist"
          aria-label="Chuyển đổi mục đánh giá chéo"
          className="flex flex-wrap items-center gap-6 border-b border-[var(--border-subtle)]"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`border-b-2 pb-3 text-sm font-semibold transition-colors ${
                  selected
                    ? "border-[var(--color-solar)] text-[var(--ink-primary)]"
                    : "border-transparent text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <Card className="p-8">
            <LoadingState label="Đang tải thông tin đánh giá chéo…" rows={3} />
          </Card>
        ) : !currentGroup ? (
          <Card className="p-10">
            <EmptyState
              icon={
                <DoodleIcon
                  name="stars"
                  size={28}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              }
              title="Chưa tham gia nhóm đồ án"
              description="Bạn chưa tham gia nhóm nào trong bài tập này để thực hiện đánh giá chéo."
            />
          </Card>
        ) : (
          <>
            {activeTab === "evaluate" && me && (
              <div className="edu-dot-grid rounded-[var(--radius-xl)] border border-[var(--border-sky)] p-4 sm:p-6">
                <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-4 sm:p-6 shadow-[var(--shadow-xs)]">
                  <PeerReviewMatrix
                    assignmentId={assignmentId || ""}
                    group={currentGroup}
                    currentUserId={me.id}
                    onSubmitted={loadData}
                  />
                </div>
              </div>
            )}

            {activeTab === "summary" && summary && (
              <Card className="overflow-hidden">
                <PeerReviewFactorTable
                  summary={summary}
                  isInstructor={isInstructor}
                />
              </Card>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
};
