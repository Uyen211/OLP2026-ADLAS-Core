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

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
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
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[rgba(15,34,54,0.1)] pb-4">
              <div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0f2236]">
                  {assignment && !assignment.is_group_assignment
                    ? "Quản Lý Mốc Tiến Độ Bài Tập"
                    : isInstructor
                      ? "Quản Trị Bài Tập Nhóm, Mốc Tiến Độ &amp; Đề Tài"
                      : "Không Gian Nhóm &amp; Tiến Độ Thực Hiện"}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {assignment && !assignment.is_group_assignment
                    ? "Theo dõi các giai đoạn nộp bài (Milestone) của bài tập cá nhân."
                    : "Theo dõi mốc nộp bài, phân nhóm sinh viên, gắn link repository GitHub và đánh giá chéo."}
                </p>
              </div>

              {/* View Switcher for Instructor */}
              {isInstructor && assignment?.is_group_assignment && (
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#F1F5F9] border border-[rgba(15,34,54,0.12)]">
                  <button
                    type="button"
                    onClick={() => { setTabManuallySelected(true); setActiveTab("workspace"); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "workspace"
                        ? "bg-[#0F2236] text-white shadow-sm font-bold"
                        : "text-[#4A5F75] hover:text-[#0F2236]"
                    }`}
                  >
                    Quản trị nhóm
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTabManuallySelected(true); setActiveTab("topics"); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "topics"
                        ? "bg-[#0F2236] text-white shadow-sm font-bold"
                        : "text-[#4A5F75] hover:text-[#0F2236]"
                    }`}
                  >
                    Danh mục đề tài ({topics.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => { setTabManuallySelected(true); setActiveTab("student_view"); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "student_view"
                        ? "bg-[#0F2236] text-white shadow-sm font-bold"
                        : "text-[#4A5F75] hover:text-[#0F2236]"
                    }`}
                  >
                    Góc nhìn sinh viên
                  </button>
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="p-12 text-center rounded-2xl bg-white border border-[rgba(15,34,54,0.12)] text-[#4A5F75] font-medium">
                Đang tải dữ liệu bài tập và mốc tiến độ...
              </div>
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
