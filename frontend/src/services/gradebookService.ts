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

import { httpDownloadBlob, httpRequest } from "./httpClient";
import type { CalculationBreakdown, GradebookPageData } from "../types/gradebook";
import type { GradeCategoryKey } from "../types/gradebook";

const asNumber = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeGradebook = (value: GradebookPageData): GradebookPageData => {
  const raw = value as unknown as Record<string, any>;
  return {
    ...value,
    total_weight: asNumber(raw.total_weight) ?? 0,
    categories: value.categories.map((item) => ({ ...item, weight_percent: asNumber((item as any).weight_percent) ?? 0 })),
    groups: value.groups.map((group) => ({
      ...group,
      weight_percent: asNumber((group as any).weight_percent) ?? 0,
      hurdle_min_score: asNumber((group as any).hurdle_min_score),
      allocated_percent: asNumber((group as any).allocated_percent) ?? 0,
      remaining_percent: asNumber((group as any).remaining_percent) ?? 0,
      columns: group.columns.map((column) => ({
        ...column,
        max_points: asNumber((column as any).max_points) ?? 0,
        weight_within_group: asNumber((column as any).weight_within_group),
        multiplier: asNumber((column as any).multiplier),
      })),
    })),
    students: value.students.map((student) => ({
      ...student,
      process_score_10: asNumber((student as any).process_score_10),
      final_score_10: asNumber((student as any).final_score_10),
      total_score_10: asNumber((student as any).total_score_10),
      gpa_4: asNumber((student as any).gpa_4),
      category_scores: Object.fromEntries(Object.entries(student.category_scores).map(([key, score]) => [key, asNumber(score)])) as GradebookPageData["students"][number]["category_scores"],
      cells: Object.fromEntries(Object.entries(student.cells).map(([key, cell]) => [key, {
        ...cell,
        official_score: asNumber((cell as any).official_score),
        proposed_ai_score: asNumber((cell as any).proposed_ai_score),
      }])),
    })),
  };
};

const normalizeBreakdown = (value: CalculationBreakdown): CalculationBreakdown => {
  const raw = value as unknown as Record<string, any>;
  return {
    ...value,
    total_score_10: asNumber(raw.total_score_10),
    process_score_10: asNumber(raw.process_score_10),
    final_score_10: asNumber(raw.final_score_10),
    categories: value.categories.map((item) => ({
      ...item,
      weight_percent: asNumber((item as any).weight_percent) ?? 0,
      score_10: asNumber((item as any).score_10),
      contribution_to_total: asNumber((item as any).contribution_to_total) ?? 0,
    })),
    groups: value.groups.map((group) => ({
      ...group,
      score_10: asNumber((group as any).score_10),
      weight_percent: asNumber((group as any).weight_percent) ?? 0,
      category_weight_percent: asNumber((group as any).category_weight_percent) ?? 0,
      contribution_to_total: asNumber((group as any).contribution_to_total) ?? 0,
      columns: group.columns.map((column) => ({
        ...column,
        late_penalty_applied: asNumber((column as any).late_penalty_applied) ?? 0,
        raw_score: asNumber((column as any).raw_score),
        max_points: asNumber((column as any).max_points) ?? 0,
        normalized_score_10: asNumber((column as any).normalized_score_10) ?? 0,
        peer_factor: asNumber((column as any).peer_factor) ?? 0,
        effective_weight_percent: asNumber((column as any).effective_weight_percent) ?? 0,
        contribution_to_group: asNumber((column as any).contribution_to_group) ?? 0,
        contribution_to_total: asNumber((column as any).contribution_to_total) ?? 0,
      })),
    })),
  };
};

export interface AIRubricProposal {
  id: string;
  submission_id: string;
  evidence_status: "SUFFICIENT" | "INSUFFICIENT" | "CONFLICTING" | "HUMAN_REVIEW";
  status: string;
  overall_summary: string | null;
  version: number;
  base_grade_version: number;
  prompt_version: string;
  provider_model: string | null;
  input_digest_sha256: string;
  created_at: string;
  criteria: Array<{
    criterion_id: string;
    title: string;
    max_points: number;
    suggested_score: number | null;
    confidence: "LOW" | "MEDIUM" | "HIGH";
    viva_alignment?: string;
    lo_fulfillment?: string | null;
    structure_and_convention?: string | null;
    viva_understanding?: string | null;
    project_limitations?: string | null;
    improvement_suggestions?: string | null;
    citations?: Array<{ source_id: string; location: string; quote: string }>;
    rationale: string;
    evidence_basis: string[];
    action: string;
    final_score: number | null;
  }>;
  member_proposals?: Array<{
    student_id: string;
    student_name: string;
    suggested_score: number | string | null;
    commit_contribution?: string | null;
    viva_performance?: string | null;
    rationale: string;
  }>;
}

export interface GradebookPublicationStatus {
  course_id: string; is_locked: boolean; locked_at: string | null; locked_by: string | null;
  unlock_expires_at: string | null; lock_version: number; structure_version: number;
  columns: Array<{column_id:string;title:string;is_muted:boolean;version:number;graded_count:number;total_students:number}>;
}
export interface StudentPublishedGradebook {
  course_id:string;course_name:string;is_locked:boolean;final_grade_visible:boolean;is_provisional?:boolean;
  total_score_10:number|null;letter_grade:string|null;hidden_column_count:number;message:string|null;
  category_summaries?:Array<{category_key:string;label:string;weight_percent:number;score_10:number|null}>;
  columns:Array<{column_id:string;title:string;group_name:string;max_points:number;official_score:number|null;instructor_feedback:string|null;graded_at:string|null}>;
}
export interface GradebookUnlockRequest {
  id:string;course_id:string;requester_id:string;approver_id:string|null;reference_code:string;
  request_reason:string;status:string;created_at:string;expires_at:string|null;decision_reason:string|null;
}

export const gradebookService = {
  getAIRubricProposal(submissionId: string) {
    return httpRequest<AIRubricProposal | null>(`/gradebook/submissions/${submissionId}/ai-rubric-proposal`);
  },
  generateAIRubricProposal(submissionId: string) {
    return httpRequest<AIRubricProposal>(`/gradebook/submissions/${submissionId}/ai-rubric-proposal`, {method:"POST"});
  },
  decideAIRubricCriterion(submissionId:string, criterionId:string, action:"accept"|"reject", body:{expected_proposal_version:number;expected_grade_version:number;score?:number}) {
    return httpRequest<{proposal:AIRubricProposal;official_score:number|null;grade_version:number}>(
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/criteria/${criterionId}/${action}`,{method:"POST",body});
  },
  previewAcceptAllAIRubric(submissionId:string, body:{expected_proposal_version:number;expected_grade_version:number}) {
    return httpRequest<{proposal_id:string;proposal_version:number;criteria_count:number;rubric_total:number;scaled_gradebook_score:number;late_penalty:number;final_score:number;grade_version:number}>(
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/preview-accept-all`,{method:"POST",body});
  },
  acceptAllAIRubric(submissionId:string, body:{expected_proposal_version:number;expected_grade_version:number}) {
    return httpRequest<{proposal:AIRubricProposal;official_score:number|null;grade_version:number}>(
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/accept-all`,{method:"POST",body});
  },
  async get(courseId: string) { return normalizeGradebook(await httpRequest<GradebookPageData>(`/gradebook/courses/${courseId}`)); },
  getPublicationStatus(courseId:string) { return httpRequest<GradebookPublicationStatus>(`/gradebook/courses/${courseId}/publication-status`); },
  async getMyGrades(courseId:string) {
    const value = await httpRequest<StudentPublishedGradebook>(`/gradebook/courses/${courseId}/students/me`);
    return { ...value, total_score_10: asNumber((value as any).total_score_10), columns: value.columns.map((column) => ({ ...column, max_points: asNumber((column as any).max_points) ?? 0, official_score: asNumber((column as any).official_score) })) };
  },
  postColumn(courseId:string,columnId:string,expected_version:number,notify_students=true) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}/post`,{method:"POST",body:{expected_version,notify_students}});
  },
  muteColumn(courseId:string,columnId:string,expected_version:number) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}/mute`,{method:"POST",body:{expected_version,notify_students:false}});
  },
  async lock(courseId:string,confirmation_text:string,expected_version:number) {
    const res = await httpRequest<{total_students:number;pass_count:number;fail_count:number;average_score_10:number|null;locked_at:string;lock_version:number}>(
      `/gradebook/courses/${courseId}/lock`,{method:"POST",body:{confirmation_text,expected_version}});
    return { ...res, average_score_10: asNumber((res as any).average_score_10) };
  },
  requestUnlock(courseId:string,reference_code:string,request_reason:string) {
    return httpRequest(`/gradebook/courses/${courseId}/unlock-requests`,{method:"POST",body:{reference_code,request_reason}});
  },
  listPendingUnlockRequests() { return httpRequest<GradebookUnlockRequest[]>(`/gradebook/unlock-requests`); },
  decideUnlockRequest(requestId:string,decision:"APPROVE"|"REJECT",decision_reason:string) {
    return httpRequest<GradebookUnlockRequest>(`/gradebook/unlock-requests/${requestId}/decision`,{method:"POST",body:{decision,decision_reason}});
  },
  updateStructure(courseId: string, body: {expected_version:number;categories:Array<{category_key:GradeCategoryKey;display_order:number;weight_percent:number;is_active:boolean;version:number}>;groups:Array<{id?:string;version?:number;group_name:string;category_scope:GradeCategoryKey;weight_percent:number;distribution_mode:"EQUAL"|"CUSTOM"|"MULTIPLIER";drop_lowest_count:number;is_hurdle:boolean;hurdle_min_score:number|null;is_active:boolean}>}) {
    return httpRequest(`/gradebook/courses/${courseId}/structure`, {method:"PUT",body});
  },
  createColumn(courseId:string, groupId:string, body:{item_type:string;title:string;max_points:number;weight_within_group?:number;multiplier?:number}) {
    return httpRequest(`/gradebook/courses/${courseId}/groups/${groupId}/columns`,{method:"POST",body});
  },
  updateColumn(courseId:string,columnId:string,body:{expected_version:number;weight_within_group?:number;multiplier?:number}) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}`,{method:"PATCH",body});
  },
  async updateScore(courseId: string, body: {column_id:string;user_id:string;official_score:number|null;expected_version:number;reason?:string}) {
    const res = await httpRequest<{
      grade_id: string;
      version: number;
      total_score_10: number | null;
      category_scores?: Record<GradeCategoryKey, number | null> | null;
      letter_grade?: string | null;
      gpa_4?: number | null;
    }>(`/gradebook/courses/${courseId}/cells`, { method: "PATCH", body });
    return {
      ...res,
      total_score_10: asNumber((res as any).total_score_10),
      gpa_4: asNumber((res as any).gpa_4),
      category_scores: res.category_scores
        ? (Object.fromEntries(
            Object.entries(res.category_scores).map(([k, v]) => [k, asNumber(v)])
          ) as Record<GradeCategoryKey, number | null>)
        : res.category_scores,
    };
  },
  recalculate(courseId: string) { return httpRequest<{students_calculated:number;is_provisional_count:number;calculated_at:string}>(`/gradebook/courses/${courseId}/recalculate`, { method: "POST" }); },
  async breakdown(courseId: string, userId: string) { return normalizeBreakdown(await httpRequest<CalculationBreakdown>(`/gradebook/courses/${courseId}/students/${userId}/breakdown`)); },
  downloadImportTemplate(courseId: string, filename?: string) {
    return httpDownloadBlob(
      `/gradebook/courses/${courseId}/import-template`,
      filename || `mau-nhap-diem-${courseId}.xlsx`
    );
  },
  previewImport(courseId: string, file: File) {
    const form = new FormData();
    form.append("file", file);
    return httpRequest<{
      total_rows: number;
      valid_count: number;
      error_count: number;
      items: Array<{
        row: number;
        user_id: string;
        user_code: string;
        full_name: string;
        column_id: string | null;
        category_key: string | null;
        column_title: string;
        score: number;
      }>;
      errors: Array<{ row: number; message: string }>;
    }>(`/gradebook/courses/${courseId}/import-preview`, {
      method: "POST",
      formData: form,
    });
  },
  confirmImport(
    courseId: string,
    items: Array<Record<string, unknown>>,
    sourceType: string
  ) {
    return httpRequest<{ updated_count: number; source_type: string }>(
      `/gradebook/courses/${courseId}/import-confirm`,
      { method: "POST", body: { items, source_type: sourceType } }
    );
  },
  upsertManualCategoryScore(
    courseId: string,
    body: {
      category_key: GradeCategoryKey;
      user_id: string;
      score: number;
      source_type?: string;
    }
  ) {
    return httpRequest<{ grade_id: string; column_id: string; score: number }>(
      `/gradebook/courses/${courseId}/manual-category-score`,
      { method: "POST", body }
    );
  },
  async listAuditLogs(
    courseId: string,
    params: {
      page?: number;
      page_size?: number;
      search?: string;
      category_key?: string;
      action_type?: string;
    }
  ) {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.page_size) qs.set("page_size", String(params.page_size));
    if (params.search) qs.set("search", params.search);
    if (params.category_key) qs.set("category_key", params.category_key);
    if (params.action_type) qs.set("action_type", params.action_type);
    const res = await httpRequest<{
      items: Array<{
        id: string;
        action_type: string;
        student_id: string | null;
        student_name: string | null;
        student_code: string | null;
        actor_name: string;
        column_title: string | null;
        category_key: string | null;
        old_score: number | null;
        new_score: number | null;
        proposed_ai_score: number | null;
        reason: string | null;
        created_at: string | null;
      }>;
      total: number;
      page: number;
      page_size: number;
      total_pages: number;
    }>(`/gradebook/courses/${courseId}/audit-logs?${qs.toString()}`);
    return {
      ...res,
      items: res.items.map((item) => ({
        ...item,
        old_score: asNumber((item as any).old_score),
        new_score: asNumber((item as any).new_score),
        proposed_ai_score: asNumber((item as any).proposed_ai_score),
      })),
    };
  },
};
