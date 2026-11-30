// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { AppFooter } from "../../../../apps/main-app/layouts/AppFooter";
import { AppSidebar } from "../../../../apps/main-app/layouts/AppSidebar";
import { AppTopNav } from "../../../../apps/main-app/layouts/AppTopNav";
import { CourseSubNav } from "../../../../apps/main-app/layouts/CourseSubNav";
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

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#0F2236] flex flex-col">
      <AppTopNav />
      {courseId && <CourseSubNav courseId={courseId} course={course} activeSegment="assignments" />}
      <div className="flex flex-1 min-h-0">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 justify-between bg-[#fffdf5]/30">
          <main className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
            {/* Header with clean breadcrumbs */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#539189]/15 pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <Link to="/courses" className="hover:text-[#a15809]">Môn học</Link>
                  <span>/</span>
                  <Link
                    to={courseId ? `/courses/${courseId}?tab=assignments` : "/courses"}
                    className="hover:text-[#a15809]"
                  >
                    {course ? course.name : "Bài tập & Đồ án"}
                  </Link>
                  <span>/</span>
                  <span className="text-slate-700 font-semibold">Quản trị Nhóm &amp; Mốc Đồ án</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#0f2236]">
                  {isInstructor
                    ? "Quản Trị Đồ Án Nhóm, Mốc Tiến Độ &amp; Phân Bổ Đề Tài"
                    : "Không Gian Nhóm Đồ Án &amp; Tiến Độ Thực Hiện"}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Theo dõi mốc nộp bài, phân nhóm sinh viên, gắn link repository GitHub và đánh giá chéo.
                </p>
              </div>

              {/* View Switcher for Instructor */}
              {isInstructor && (
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setActiveTab("workspace")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "workspace"
                        ? "bg-white text-[#a15809] shadow-sm font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Quản trị đồ án
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("topics")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "topics"
                        ? "bg-white text-[#a15809] shadow-sm font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Danh mục đề tài ({topics.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("student_view")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      activeTab === "student_view"
                        ? "bg-white text-[#a15809] shadow-sm font-bold"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Góc nhìn sinh viên
                  </button>
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="p-12 text-center rounded-2xl bg-white border border-[#539189]/20 text-slate-500 font-medium">
                Đang tải dữ liệu đồ án nhóm và mốc tiến độ...
              </div>
            ) : (
              <>
                {/* INSTRUCTOR WORKSPACE VIEW (Matching Images 3 & 4) */}
                {isInstructor && activeTab === "workspace" && (
                  <div className="space-y-6">
                    {/* Section 1: Milestone Manager */}
                    <MilestoneManager
                      assignmentId={assignmentId || ""}
                      milestones={milestones}
                      canEdit={isInstructor}
                      onRefresh={() => void loadData()}
                      onAddMilestone={handleAddMilestone}
                      onDeleteMilestone={handleDeleteMilestone}
                    />

                    {/* Section 2: Registration Config */}
                    <RegistrationConfig
                      canEdit={isInstructor}
                      onSave={async () => {
                        await loadData();
                      }}
                    />

                    {/* Section 3: Group Supervision Table */}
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

                {/* STUDENT GROUP VIEW */}
                {activeTab === "student_view" && (
                  <div className="space-y-6">
                    <MilestoneManager
                      assignmentId={assignmentId || ""}
                      milestones={milestones}
                      canEdit={false}
                      onRefresh={() => void loadData()}
                      onAddMilestone={async () => {}}
                      onDeleteMilestone={async () => {}}
                    />
                    <GroupFormationPanel
                      assignmentId={assignmentId || ""}
                      currentGroup={myGroup}
                      allGroups={allGroups}
                      userId={me?.id}
                      onGroupUpdated={() => void loadData()}
                    />
                  </div>
                )}
              </>
            )}
          </main>
          <AppFooter />
        </div>
      </div>
    </div>
  );
};
