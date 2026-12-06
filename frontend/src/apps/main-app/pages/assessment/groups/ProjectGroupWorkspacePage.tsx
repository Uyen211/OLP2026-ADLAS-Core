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

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { FolderGit2, Layers, Users } from "lucide-react";
import { FrostedPageHeader } from "../../../../../components/layouts";
import { GlassSegmentedTabs, LoadingState } from "../../../../../components/ui";
import { CourseWorkspaceLayout } from "../../../layouts/CourseWorkspaceLayout";
import { GroupFormationPanel } from "./components/GroupFormationPanel";
import { TopicSlotList } from "./components/TopicSlotList";
import { MilestoneManager } from "./components/MilestoneManager";
import { RegistrationConfig } from "./components/RegistrationConfig";
import { InstructorGroupMatrix } from "./components/InstructorGroupMatrix";
import { StudentMilestoneGradeSummary } from "../components/StudentMilestoneGradeSummary";
import { assessmentService } from "../../../../../services/assessmentService";
import { courseService } from "../../../../../services/courseService";
import { useAuthStore } from "../../../../../stores/authStore";
import { useCourseContextStore } from "../../../../../stores/courseContextStore";
import type {
  AssignmentDetail,
  StudentGroupResponse,
  TopicResponse,
  MilestoneResponse,
  MilestoneCreateRequest,
} from "../../../../../types/assessment";
import type { CourseDetail } from "../../../../../types/course";

export const ProjectGroupWorkspacePage: React.FC = () => {
  const { courseId, assignmentId } = useParams<{ courseId?: string; assignmentId: string }>();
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
  const [tabManuallySelected, setTabManuallySelected] = useState(false);

  useEffect(() => {
    if (!tabManuallySelected && isInstructor) {
      setActiveTab("workspace");
    }
  }, [isInstructor, tabManuallySelected]);
  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [myGroup, setMyGroup] = useState<StudentGroupResponse | null>(null);
  const [allGroups, setAllGroups] = useState<StudentGroupResponse[]>([]);
  const [milestones, setMilestones] = useState<MilestoneResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    try {
      const coursePromise = courseId
        ? courseService.getCourseDetail(courseId).catch(() => null)
        : Promise.resolve(null);

      const [courseDetail, assignmentDetail, tList, gList, currentGroup, mList] = await Promise.all([
        coursePromise,
        assessmentService.getAssignmentDetail(assignmentId).catch(() => null),
        assessmentService.listTopics(assignmentId).catch(() => []),
        assessmentService.listGroups(assignmentId).catch(() => []),
        assessmentService.getMyGroup(assignmentId).catch(() => null),
        assessmentService.listMilestones(assignmentId).catch(() => []),
      ]);
      setAssignment(assignmentDetail);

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

  return (
    <CourseWorkspaceLayout
      course={course}
      activeSegment="assignments"
      breadcrumbLabel="Nhóm & Đề tài đồ án"
    >
      <div className="space-y-6">
        <FrostedPageHeader
          title={
            assignment && !assignment.is_group_assignment
              ? "Quản lý Mốc tiến độ bài tập"
              : isInstructor
              ? "Quản trị Bài tập nhóm, Mốc & Đề tài"
              : "Không gian Nhóm & Tiến độ thực hiện"
          }
          description={
            assignment && !assignment.is_group_assignment
              ? "Theo dõi các giai đoạn nộp bài (Milestone) của bài tập cá nhân."
              : "Theo dõi mốc nộp bài, phân nhóm sinh viên, gắn link repository GitHub và đánh giá chéo."
          }
          actions={
            isInstructor && assignment?.is_group_assignment ? (
              <GlassSegmentedTabs
                activeId={activeTab}
                onChange={(next) => {
                  setTabManuallySelected(true);
                  setActiveTab(next);
                }}
                ariaLabel="Chế độ xem nhóm"
                items={[
                  { id: "workspace", label: "Quản trị nhóm", icon: <Users className="w-3.5 h-3.5" /> },
                  {
                    id: "topics",
                    label: "Đề tài",
                    badge: topics.length,
                    icon: <FolderGit2 className="w-3.5 h-3.5" />,
                  },
                  {
                    id: "student_view",
                    label: "Góc nhìn Sinh viên",
                    icon: <Layers className="w-3.5 h-3.5" />,
                  },
                ]}
              />
            ) : undefined
          }
        />

        {isLoading ? (
          <LoadingState label="Đang tải dữ liệu bài tập và mốc tiến độ…" rows={4} />
        ) : (
              <>
                {/* INSTRUCTOR WORKSPACE VIEW */}
                {isInstructor && activeTab === "workspace" && (
                  <div className="space-y-6">
                    {/* Section 1: Milestone Manager */}
                    <MilestoneManager
                      courseId={courseId || ""}
                      assignmentId={assignmentId || ""}
                      milestones={milestones}
                      submissions={assignment?.submissions ?? []}
                      submissionScheduleMode={assignment?.submission_schedule_mode}
                      maxPoints={assignment?.max_points ?? 10}
                      canEdit={isInstructor}
                      onRefresh={() => void loadData()}
                      onAddMilestone={handleAddMilestone}
                      onDeleteMilestone={handleDeleteMilestone}
                    />

                    {assignment?.is_group_assignment && (
                      <>
                        {/* Section 2: Registration Config */}
                        <RegistrationConfig
                          canEdit={isInstructor}
                          minMembers={assignment?.group_min_size ?? 3}
                          maxMembers={assignment?.group_max_size ?? 5}
                          isOpenRegistration={assignment?.group_formation_mode !== "INSTRUCTOR_ASSIGN"}
                          deadline={assignment?.group_formation_deadline ? assignment.group_formation_deadline.slice(0, 16) : ""}
                          onSave={async (cfg) => {
                            if (!assignmentId) return;
                            await assessmentService.updateAssignment(assignmentId, {
                              group_min_size: cfg.minMembers,
                              group_max_size: cfg.maxMembers,
                              group_formation_mode: cfg.isOpen ? "SELF_FORM" : "INSTRUCTOR_ASSIGN",
                              group_formation_deadline: cfg.deadline ? new Date(cfg.deadline).toISOString() : undefined,
                            });
                            await loadData();
                          }}
                        />

                        {/* Section 3: Instructor Group Matrix */}
                        <InstructorGroupMatrix
                          assignmentId={assignmentId || ""}
                          groups={allGroups}
                          onRefresh={() => void loadData()}
                        />
                      </>
                    )}
                  </div>
                )}

                {/* TOPICS VIEW */}
                {activeTab === "topics" && assignment?.is_group_assignment && (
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

                {/* STUDENT GROUP VIEW */}
                {activeTab === "student_view" && (
                  <div className="space-y-6">
                    {milestones.length > 0 && (
                      <StudentMilestoneGradeSummary
                        milestones={milestones}
                        submissions={assignment?.submissions ?? []}
                        maxPoints={assignment?.max_points ?? 10}
                      />
                    )}
                    <MilestoneManager
                      courseId={courseId || ""}
                      assignmentId={assignmentId || ""}
                      milestones={milestones}
                      submissions={assignment?.submissions ?? []}
                      submissionScheduleMode={assignment?.submission_schedule_mode}
                      maxPoints={assignment?.max_points ?? 10}
                      canEdit={false}
                      onRefresh={() => void loadData()}
                      onAddMilestone={async () => {}}
                      onDeleteMilestone={async () => {}}
                    />
                    {assignment?.is_group_assignment && (
                      <GroupFormationPanel
                        assignmentId={assignmentId || ""}
                        currentGroup={myGroup}
                        allGroups={allGroups}
                        userId={me?.id}
                        groupFormationMode={assignment?.group_formation_mode}
                        onGroupUpdated={() => void loadData()}
                      />
                    )}
                  </div>
                )}
              </>
            )}
      </div>
    </CourseWorkspaceLayout>
  );
};
