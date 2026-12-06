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

import { httpRequest } from "../httpClient";
import type {
  AssignmentDetail,
  AssignmentSummaryItem,
  Submission,
  SubmissionArtifactFilePreview,
  SubmissionArtifactItem,
  SubmissionCreateRequest,
  SubmissionGradeRequest,
  SubmissionGradeResponse,
  SubmissionReviewDetailResponse,
  SubmissionReviewSummaryItem,
  VivaAnswerSubmitRequest,
  VivaAnswerSubmitResponse,
  VivaSecurityViolationRequest,
  VivaStartResponse,
  VivaTimeoutRequest,
} from "../../types/assessment";

export const assessmentSubmissionService = {
  listCourseAssignments(courseId: string): Promise<AssignmentSummaryItem[]> {
    return httpRequest<AssignmentSummaryItem[]>(`/assessments/courses/${courseId}/assignments`);
  },

  /**
   * Lấy thông tin chi tiết bài tập, lịch hạn chót và lịch sử bài nộp của sinh viên
   */
  getAssignmentDetail(assignmentId: string): Promise<AssignmentDetail> {
    return httpRequest<AssignmentDetail>(`/assessments/assignments/${assignmentId}`);
  },

  /**
   * Nộp bài tập kèm bản cam kết trung thực và bảng giải trình sử dụng AI (AI Disclosure)
   */
  createSubmission(
    assignmentId: string,
    payload: SubmissionCreateRequest
  ): Promise<Submission> {
    return httpRequest<Submission>(`/assessments/assignments/${assignmentId}/submissions`, {
      method: "POST",
      body: payload,
    });
  },

  /**
   * Kiểm tra trạng thái phiên vấn đáp Viva (không trả 409 khi đang chuẩn bị)
   */
  getVivaState(submissionId: string): Promise<{ status: string }> {
    return httpRequest<{ status: string }>(`/assessments/submissions/${submissionId}/viva`);
  },

  /**
   * Bắt đầu hoặc tiếp tục phiên vấn đáp Viva trong phòng thi cô lập
   */
  startVivaSession(submissionId: string): Promise<VivaStartResponse> {
    return httpRequest<VivaStartResponse>(`/assessments/submissions/${submissionId}/viva/start`, {
      method: "POST",
    });
  },

  abandonVivaSession(submissionId: string): Promise<{ reset: boolean; status: string | null }> {
    return httpRequest<{ reset: boolean; status: string | null }>(
      `/assessments/submissions/${submissionId}/viva/abandon`,
      { method: "POST" },
    );
  },

  /**
   * Gửi câu trả lời cho câu hỏi Viva hiện tại
   */
  submitVivaAnswer(
    submissionId: string,
    payload: VivaAnswerSubmitRequest
  ): Promise<VivaAnswerSubmitResponse> {
    return httpRequest<VivaAnswerSubmitResponse>(
      `/assessments/submissions/${submissionId}/viva/answers`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  /**
   * Ghi nhận vi phạm an ninh phòng thi (Paste attempt, Window blur ra ngoài)
   */
  recordSecurityViolation(
    submissionId: string,
    payload: VivaSecurityViolationRequest
  ): Promise<{ recorded: boolean; violation_type: string }> {
    return httpRequest<{ recorded: boolean; violation_type: string }>(
      `/assessments/submissions/${submissionId}/viva/violations`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  /**
   * Lấy presigned URL để tải tệp trực tiếp lên MinIO/S3
   */
  timeoutVivaSession(
    submissionId: string,
    payload: VivaTimeoutRequest = {}
  ): Promise<VivaAnswerSubmitResponse> {
    return httpRequest<VivaAnswerSubmitResponse>(
      `/assessments/submissions/${submissionId}/viva/timeout`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  /**
   * Tải tệp bài nộp trực tiếp lên máy chủ để trích xuất nội dung văn bản / mã nguồn
   */
  uploadFile(file: File): Promise<{
    file_url: string;
    file_name: string;
    storage_key: string;
    byte_size: number;
    sha256_checksum: string;
  }> {
    const formData = new FormData();
    formData.append("file", file);
    return httpRequest<{
      file_url: string;
      file_name: string;
      storage_key: string;
      byte_size: number;
      sha256_checksum: string;
    }>("/assessments/upload", {
      method: "POST",
      formData,
    });
  },

  /**
   * [Giảng viên] Lấy toàn bộ danh sách bài nộp của sinh viên cho một bài tập
   */
  listAssignmentSubmissions(assignmentId: string): Promise<SubmissionReviewSummaryItem[]> {
    return httpRequest<SubmissionReviewSummaryItem[]>(
      `/assessments/assignments/${assignmentId}/submissions`
    );
  },

  /**
   * [Giảng viên] Tải chi tiết tóm tắt AI, câu hỏi Viva, câu trả lời và nhật ký vi phạm
   */
  getSubmissionReview(submissionId: string): Promise<SubmissionReviewDetailResponse> {
    return httpRequest<SubmissionReviewDetailResponse>(
      `/assessments/submissions/${submissionId}/review`
    );
  },

  listSubmissionArtifacts(submissionId: string): Promise<SubmissionArtifactItem[]> {
    return httpRequest<SubmissionArtifactItem[]>(`/assessments/submissions/${submissionId}/artifacts`);
  },

  getSubmissionArtifactFile(submissionId: string, artifactId: string, path?: string): Promise<SubmissionArtifactFilePreview> {
    const query = path ? `?path=${encodeURIComponent(path)}` : "";
    return httpRequest<SubmissionArtifactFilePreview>(`/assessments/submissions/${submissionId}/artifacts/${artifactId}/file${query}`);
  },

  getSubmissionArtifactDownloadUrl(submissionId: string, artifactId: string): string {
    return `/assessments/submissions/${submissionId}/artifacts/${artifactId}/download`;
  },

  gradeSubmission(
    submissionId: string,
    payload: SubmissionGradeRequest
  ): Promise<SubmissionGradeResponse> {
    return httpRequest<SubmissionGradeResponse>(
      `/assessments/submissions/${submissionId}/grade`,
      {
        method: "POST",
        body: payload,
      }
    );
  },

  /**
   * [Giảng viên] Tạo mới bài tập / đồ án (Bản nháp hoặc Xuất bản ngay)
   */
};
