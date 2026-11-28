// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PageHeader, EduTabs } from "../../../../design-system";
import { AppFooter } from "../../../../apps/main-app/layouts/AppFooter";
import { AppSidebar } from "../../../../apps/main-app/layouts/AppSidebar";
import { AppTopNav } from "../../../../apps/main-app/layouts/AppTopNav";
import { CourseSubNav } from "../../../../apps/main-app/layouts/CourseSubNav";
import { GroupFormationPanel } from "../components/GroupFormationPanel";
import { TopicSlotList } from "../components/TopicSlotList";
import { InstructorGroupMatrix } from "../components/InstructorGroupMatrix";
import { assessmentService } from "../../../../services/assessmentService";
import { courseService } from "../../../../services/courseService";
import { useAuthStore } from "../../../../stores/authStore";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { StudentGroupResponse, TopicResponse } from "../../../../types/assessment";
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

  const [activeTab, setActiveTab] = useState<string>(isInstructor ? "matrix" : "my-group");
  const [topics, setTopics] = useState<TopicResponse[]>([]);
  const [myGroup, setMyGroup] = useState<StudentGroupResponse | null>(null);
  const [allGroups, setAllGroups] = useState<StudentGroupResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (isInstructor && activeTab === "my-group") {
      setActiveTab("matrix");
    }
  }, [isInstructor, activeTab]);

  const loadData = useCallback(async () => {
    if (!assignmentId) return;
    setIsLoading(true);
    try {
      const coursePromise = courseId
        ? courseService.getCourseDetail(courseId).catch(() => null)
        : Promise.resolve(null);

      const [courseDetail, tList, gList, currentGroup] = await Promise.all([
        coursePromise,
        assessmentService.listTopics(assignmentId).catch(() => []),
        assessmentService.listGroups(assignmentId).catch(() => []),
        assessmentService.getMyGroup(assignmentId).catch(() => null),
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
    } catch {
      // Non-blocking
    } finally {
      setIsLoading(false);
    }
  }, [assignmentId, courseId, setActiveCourse]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tabs = isInstructor
    ? [
        { id: "matrix", label: "Quản lý Toàn bộ Nhóm", badge: allGroups.length },
        { id: "topics", label: "Danh mục Đề tài Đồ án", badge: topics.length },
      ]
    : [
        { id: "my-group", label: myGroup ? "Nhóm của tôi" : "Tham gia / Tạo nhóm" },
        { id: "topics", label: "Đề tài đồ án", badge: topics.length },
      ];

  return (
    <div className="min-h-screen bg-[#CFEAF7] text-[#0F2236] flex flex-col edu-dot-grid">
      <AppTopNav />
      {courseId && <CourseSubNav courseId={courseId} course={course} activeSegment="assignments" />}
      <div className="flex flex-1 min-h-0">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 justify-between">
          <main className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
            <PageHeader
              breadcrumbs={[
                { label: "Môn học", href: "/courses" },
                {
                  label: course ? `${course.course_code} - Bài tập & Đồ án` : "Bài tập & Đồ án",
                  href: courseId ? `/courses/${courseId}?tab=assignments` : "/courses",
                },
                { label: "Không gian Nhóm & Đề tài" },
              ]}
              title={
                isInstructor
                  ? "Quản Trị Nhóm Đồ Án & Phân Bổ Đề Tài"
                  : "Không Gian Làm Việc Nhóm & Đề Tài"
              }
              description={
                isInstructor
                  ? "Theo dõi danh sách nhóm sinh viên, trưởng nhóm, ghép nhóm tự động cho sinh viên lẻ và quản lý danh mục đề tài."
                  : "Tạo nhóm mới, xin gia nhập các nhóm hiện có trong lớp, đăng ký đề tài đồ án và phối hợp thực hiện."
              }
            />

            <div className="mb-6">
              <EduTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
            </div>

            {isLoading ? (
              <div className="p-12 text-center rounded-2xl card-sky-tint text-[#4A5F75] font-medium">
                Đang tải dữ liệu nhóm và đề tài...
              </div>
            ) : (
              <>
                {activeTab === "my-group" && !isInstructor && (
                  <GroupFormationPanel
                    assignmentId={assignmentId || ""}
                    currentGroup={myGroup}
                    allGroups={allGroups}
                    userId={me?.id}
                    onGroupUpdated={() => void loadData()}
                  />
                )}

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

                {activeTab === "matrix" && isInstructor && (
                  <InstructorGroupMatrix
                    assignmentId={assignmentId || ""}
                    groups={allGroups}
                    onRefresh={() => void loadData()}
                  />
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
