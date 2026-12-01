// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, Flag, Users } from "lucide-react";
import { DoodleIcon } from "@oreo-design/doodle-icons";
import { RoughNotation } from "react-rough-notation";
import { Badge, Button, Card, LoadingState } from "../../../../components/ui";
import { CourseWorkspaceLayout } from "../../../../apps/main-app/layouts/CourseWorkspaceLayout";
import { GroupFormationPanel } from "../components/GroupFormationPanel";
import { TopicSlotList } from "../components/TopicSlotList";
import { MilestoneManager } from "../components/MilestoneManager";
import { RegistrationConfig } from "../components/RegistrationConfig";
import { GroupSupervisionTable } from "../components/GroupSupervisionTable";
import { assessmentService } from "../../../../services/assessmentService";
import { courseService } from "../../../../services/courseService";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type {
  StudentGroupResponse,
  TopicResponse,
  MilestoneResponse,
  MilestoneCreateRequest,
  AssignmentGroupRosterStudent,
} from "../../../../types/assessment";
import type { CourseDetail } from "../../../../types/course";

export const ProjectGroupWorkspacePage: React.FC = () => {
  const { courseId, assignmentId } = useParams<{ courseId?: string; assignmentId: string }>();
  const navigate = useNavigate();
  const me = useAuthStore((s) => s.me);
  const setActiveCourse = useCourseContextStore((s) => s.setActiveCourse);

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const courseRoleFromMe = me?.course_roles?.find((r) => String(r.course_id) === String(courseId))?.role;
  const isInstructor =
    me?.system_role === "ADMIN" ||
    course?.my_role === "INSTRUCTOR" ||
    courseRoleFromMe === "INSTRUCTOR";

  const [activeTab, setActiveTab] = useState<"workspace" | "topics" | "student_view">(
    isInstructor ? "workspace" : "student_view"
  );
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [myGroup, setMyGroup] = useState<StudentGroupResponse | null>(null);
  const [allGroups, setAllGroups] = useState<StudentGroupResponse[]>([]);
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);
  const [roster, setRoster] = useState<AssignmentGroupRosterStudent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    try {
      const coursePromise = courseId
        ? courseService.getCourseDetail(courseId).catch(() => null)
        : Promise.resolve(null);

      const [courseDetail, tList, gList, currentGroup, mList, rList] = await Promise.all([
        coursePromise,
        assessmentService.listTopics(assignmentId).catch(() => []),
        assessmentService.listGroups(assignmentId).catch(() => []),
        assessmentService.getMyGroup(assignmentId).catch(() => null),
        assessmentService.listMilestones(assignmentId).catch(() => []),
        assessmentService.listAssignmentGroupRoster(assignmentId).catch(() => []),
      ]);

      if (courseDetail) {
        setCourse(courseDetail);
        setActiveCourse({
          courseId: courseDetail.id,
          role: courseDetail.my_role ?? null,
          courseName: courseDetail.name,
        });
      }
      setTopics(tList);
      setAllGroups(gList);
      setMyGroup(currentGroup);
      setMilestones(mList);
      setRoster(rList);
    } catch {
      // Non-blocking
    } finally {
      setIsLoading(false);
    }
  }, [assignmentId, courseId, setActiveCourse]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddMilestone = async (data: MilestoneCreateRequest) => {
    if (!assignmentId) return;
    const payload: MilestoneCreateRequest[] = [
      ...milestones.map((m) => ({
        id: m.id,
        title: m.title,
        note: m.note,
        due_date: m.due_date,
        until_date: m.until_date,
        weight_percent: m.weight_percent,
        sort_order: m.sort_order,
      })),
      data,
    ];
    await assessmentService.saveMilestones(assignmentId, payload);
    await loadData();
  };

  const handleDeleteMilestone = async (milestoneId: string) => {
    if (!assignmentId) return;
    await assessmentService.deleteMilestone(assignmentId, milestoneId);
    await loadData();
  };

  const sortedMilestones = [...milestones].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  );
  const nowTs = Date.now();

  return (
    <CourseWorkspaceLayout
      course={course}
      activeSegment="assignments"
      breadcrumbLabel="Nhóm & Đề tài đồ án"
    >
      <div className="space-y-6">
        {/* Collaborative Space Header */}
        <section
          aria-label="Không gian đồ án nhóm"
          className="rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-sky-ice)] px-6 py-6 sm:px-8"
        >
          <div className="mb-3">
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              onClick={() => {
                if (window.history.length > 1) {
                  navigate(-1);
                } else if (courseId && assignmentId) {
                  navigate(`/courses/${courseId}/assignments/${assignmentId}`);
                } else {
                  navigate("/courses");
                }
              }}
            >
              Quay lại
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="sky" icon={<Users className="h-3.5 w-3.5" />}>
                  Collaborative Pinboard Space
                </Badge>
                {myGroup && (
                  <Badge variant="sunshine">
                    Nhóm của bạn: {myGroup.group_name}
                  </Badge>
                )}
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
                {isInstructor
                  ? "Quản Trị Đồ Án Nhóm, Mốc Tiến Độ & Phân Bổ Đề Tài"
                  : "Không Gian Nhóm Đồ Án & Tiến Độ Thực Hiện"}
              </h1>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
                Theo dõi mốc nộp bài, phân nhóm sinh viên, gắn link repository GitHub và đánh giá chéo.
              </p>
            </div>

            {/* Segmented Sky View Switcher for Instructor */}
            {isInstructor && (
              <div
                role="tablist"
                aria-label="Chế độ xem không gian đồ án"
                className="flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-[var(--border-sky)] bg-[var(--color-sky-mist)] p-1 shrink-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "workspace"}
                  onClick={() => setActiveTab("workspace")}
                  className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === "workspace"
                      ? "bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Quản trị đồ án
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "topics"}
                  onClick={() => setActiveTab("topics")}
                  className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === "topics"
                      ? "bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Danh mục đề tài ({topics.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "student_view"}
                  onClick={() => setActiveTab("student_view")}
                  className={`rounded-[var(--radius-sm)] px-3 py-1.5 text-xs font-semibold transition-colors ${
                    activeTab === "student_view"
                      ? "bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  Góc nhìn sinh viên
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Horizontal Milestone Strip (VISUAL-COMPOSITION.md §1.5) */}
        {!isLoading && sortedMilestones.length > 0 && (
          <section
            aria-label="Thanh mốc tiến độ đồ án"
            className="rounded-[var(--radius-xl)] border border-[var(--border-sky)] bg-[var(--color-canvas)] p-5 shadow-[var(--shadow-xs)]"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-sky-mist)] text-[var(--ink-primary)]">
                  <DoodleIcon name="flag" size={18} strokeWidth={2} aria-hidden="true" />
                </div>
                <h2 className="font-display text-base font-bold text-[var(--ink-primary)]">
                  <RoughNotation
                    type="underline"
                    show
                    color="#F58B05"
                    strokeWidth={2}
                    padding={2}
                    iterations={1}
                  >
                    Lộ trình mốc nộp đồ án ({sortedMilestones.length} chặng)
                  </RoughNotation>
                </h2>
              </div>
              <Badge variant="sunshine">
                <span className="font-mono tabular-nums">
                  Tổng trọng số:{" "}
                  {sortedMilestones
                    .reduce((sum, m) => sum + (Number(m.weight_percent) || 0), 0)
                    .toFixed(0)}
                  %
                </span>
              </Badge>
            </div>

            <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {sortedMilestones.map((m, idx) => {
                const isPast = m.due_date ? Date.parse(m.due_date) < nowTs : false;
                const isCurrent =
                  !isPast &&
                  (idx === 0 ||
                    (sortedMilestones[idx - 1]?.due_date
                      ? Date.parse(sortedMilestones[idx - 1].due_date) < nowTs
                      : false));

                return (
                  <li key={m.id} className="relative flex flex-col">
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-mono text-xs font-bold tabular-nums ${
                          isPast
                            ? "border-[var(--color-solar)] bg-[var(--color-solar)] text-[var(--ink-on-solar)]"
                            : isCurrent
                              ? "border-[var(--color-solar)] bg-[var(--color-sunshine)] text-[var(--ink-primary)]"
                              : "border-[var(--color-cerulean)] bg-[var(--color-sky-whisper)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {isPast ? <CheckCircle2 className="h-3.5 w-3.5" /> : idx + 1}
                      </span>
                      <div
                        className={`h-0.5 flex-1 rounded-full ${
                          isPast || isCurrent
                            ? "bg-[var(--color-solar)]"
                            : "bg-[var(--color-cerulean)]/50"
                        }`}
                      />
                    </div>

                    <div
                      className={`flex-1 rounded-[var(--radius-lg)] border p-3.5 ${
                        isCurrent
                          ? "border-[var(--color-solar)] bg-[var(--status-warning-bg)]/40"
                          : "border-[var(--border-subtle)] bg-[var(--color-sky-whisper)]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--ink-primary)] line-clamp-2">
                          {m.title}
                        </p>
                        <span className="shrink-0 font-mono text-xs font-bold tabular-nums text-[var(--ink-solar-text)]">
                          {m.weight_percent}%
                        </span>
                      </div>
                      {m.due_date && (
                        <p className="mt-1.5 flex items-center gap-1 font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{new Date(m.due_date).toLocaleDateString("vi-VN")}</span>
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {isLoading ? (
          <Card className="p-8">
            <LoadingState label="Đang tải dữ liệu đồ án nhóm và mốc tiến độ…" rows={3} />
          </Card>
        ) : (
          <>
            {/* INSTRUCTOR WORKSPACE VIEW */}
            {isInstructor && activeTab === "workspace" && (
              <div className="space-y-6">
                <MilestoneManager
                  assignmentId={assignmentId || ""}
                  milestones={milestones}
                  canEdit={isInstructor}
                  onRefresh={() => void loadData()}
                  onAddMilestone={handleAddMilestone}
                  onDeleteMilestone={handleDeleteMilestone}
                />

                <RegistrationConfig
                  canEdit={isInstructor}
                  onSave={async () => {
                    await loadData();
                  }}
                />

                <GroupSupervisionTable
                  assignmentId={assignmentId || ""}
                  groups={allGroups}
                  topics={topics}
                  roster={roster}
                  canEdit={isInstructor}
                  onRefresh={() => void loadData()}
                />
              </div>
            )}

            {/* TOPICS VIEW */}
            {activeTab === "topics" && (
              <TopicSlotList
                assignmentId={assignmentId || ""}
                topics={topics}
                currentTopicId={myGroup?.topic_id}
                groupId={myGroup?.id}
                isLeader={myGroup?.leader_student_id === me?.id}
                isInstructor={isInstructor}
                onTopicSelected={() => void loadData()}
                onTopicCreated={() => void loadData()}
              />
            )}

            {/* STUDENT COLLABORATIVE PINBOARD VIEW (2-Column Index-Card Workspace) */}
            {activeTab === "student_view" && (
              <div className="edu-dot-grid rounded-[var(--radius-xl)] border border-[var(--border-sky)] p-4 sm:p-6">
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
                  {/* Left Pinboard Column: Team Formation & Index-Card Notes */}
                  <div className="xl:col-span-7 space-y-5">
                    <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-4 sm:p-5 shadow-[var(--shadow-xs)]">
                      <GroupFormationPanel
                        assignmentId={assignmentId || ""}
                        currentGroup={myGroup}
                        allGroups={allGroups}
                        userId={me?.id}
                        onGroupUpdated={() => void loadData()}
                      />
                    </div>
                  </div>

                  {/* Right Pinboard Column: Deliverables & Milestone Details */}
                  <div className="xl:col-span-5 space-y-5">
                    <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] p-4 sm:p-5 shadow-[var(--shadow-xs)]">
                      {milestones.length === 0 ? (
                        <div className="py-8 text-center space-y-2">
                          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-sky-mist)] text-[var(--ink-primary)]">
                            <Flag className="h-5 w-5" />
                          </div>
                          <p className="font-display text-sm font-semibold text-[var(--ink-primary)]">
                            Chưa thiết lập mốc nộp đồ án
                          </p>
                          <p className="text-xs text-[var(--ink-secondary)]">
                            Khi giảng viên công bố các giai đoạn đồ án, tiến độ nhóm sẽ xuất hiện tại đây.
                          </p>
                        </div>
                      ) : (
                        <MilestoneManager
                          assignmentId={assignmentId || ""}
                          milestones={milestones}
                          canEdit={false}
                          onRefresh={() => void loadData()}
                          onAddMilestone={async () => {}}
                          onDeleteMilestone={async () => {}}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </CourseWorkspaceLayout>
  );
};
