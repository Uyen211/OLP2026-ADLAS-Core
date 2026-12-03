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

import { httpRequest } from "./httpClient";

export interface AnnouncementComment {
  id: string;
  announcement_id: string;
  author_id: string;
  author_name: string;
  author_role: string;
  content: string;
  created_at: string;
}

export interface CourseAnnouncement {
  id: string;
  course_id: string;
  author_id: string;
  author_name: string;
  title: string;
  content: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  comments: AnnouncementComment[];
}

export const courseAnnouncementService = {
  list(courseId: string): Promise<CourseAnnouncement[]> {
    return httpRequest<CourseAnnouncement[]>(`/courses/${courseId}/announcements`);
  },
  create(
    courseId: string,
    payload: { title: string; content: string; attachment_url?: string | null; attachment_name?: string | null; is_pinned?: boolean }
  ): Promise<CourseAnnouncement> {
    return httpRequest<CourseAnnouncement>(`/courses/${courseId}/announcements`, {
      method: "POST",
      body: payload,
    });
  },
  update(
    courseId: string,
    announcementId: string,
    payload: { title?: string; content?: string; attachment_url?: string | null; attachment_name?: string | null; is_pinned?: boolean }
  ): Promise<CourseAnnouncement> {
    return httpRequest<CourseAnnouncement>(`/courses/${courseId}/announcements/${announcementId}`, {
      method: "PATCH",
      body: payload,
    });
  },
  remove(courseId: string, announcementId: string): Promise<{ deleted: boolean }> {
    return httpRequest<{ deleted: boolean }>(`/courses/${courseId}/announcements/${announcementId}`, {
      method: "DELETE",
    });
  },
  addComment(courseId: string, announcementId: string, content: string): Promise<AnnouncementComment> {
    return httpRequest<AnnouncementComment>(`/courses/${courseId}/announcements/${announcementId}/comments`, {
      method: "POST",
      body: { content },
    });
  },
  deleteComment(courseId: string, announcementId: string, commentId: string): Promise<{ deleted: boolean }> {
    return httpRequest<{ deleted: boolean }>(
      `/courses/${courseId}/announcements/${announcementId}/comments/${commentId}`,
      { method: "DELETE" }
    );
  },
};
