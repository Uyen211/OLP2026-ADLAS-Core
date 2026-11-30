import { httpRequest } from "./httpClient";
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
    rationale: string;
    evidence_basis: string[];
    action: string;
    final_score: number | null;
  }>;
}

export interface GradebookPublicationStatus {
  course_id: string; is_locked: boolean; locked_at: string | null; locked_by: string | null;
  unlock_expires_at: string | null; lock_version: number; structure_version: number;
  columns: Array<{column_id:string;title:string;is_muted:boolean;version:number;graded_count:number;total_students:number}>;
}
export interface StudentPublishedGradebook {
  course_id:string;course_name:string;is_locked:boolean;final_grade_visible:boolean;
  total_score_10:number|null;letter_grade:string|null;hidden_column_count:number;message:string|null;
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
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/criteria/${criterionId}/${action}`,{method:"POST",body:JSON.stringify(body)});
  },
  previewAcceptAllAIRubric(submissionId:string, body:{expected_proposal_version:number;expected_grade_version:number}) {
    return httpRequest<{proposal_id:string;proposal_version:number;criteria_count:number;rubric_total:number;scaled_gradebook_score:number;late_penalty:number;final_score:number;grade_version:number}>(
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/preview-accept-all`,{method:"POST",body:JSON.stringify(body)});
  },
  acceptAllAIRubric(submissionId:string, body:{expected_proposal_version:number;expected_grade_version:number}) {
    return httpRequest<{proposal:AIRubricProposal;official_score:number|null;grade_version:number}>(
      `/gradebook/submissions/${submissionId}/ai-rubric-proposal/accept-all`,{method:"POST",body:JSON.stringify(body)});
  },
  async get(courseId: string) { return normalizeGradebook(await httpRequest<GradebookPageData>(`/gradebook/courses/${courseId}`)); },
  getPublicationStatus(courseId:string) { return httpRequest<GradebookPublicationStatus>(`/gradebook/courses/${courseId}/publication-status`); },
  async getMyGrades(courseId:string) {
    const value = await httpRequest<StudentPublishedGradebook>(`/gradebook/courses/${courseId}/students/me`);
    return { ...value, total_score_10: asNumber((value as any).total_score_10), columns: value.columns.map((column) => ({ ...column, max_points: asNumber((column as any).max_points) ?? 0, official_score: asNumber((column as any).official_score) })) };
  },
  postColumn(courseId:string,columnId:string,expected_version:number,notify_students=true) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}/post`,{method:"POST",body:JSON.stringify({expected_version,notify_students})});
  },
  muteColumn(courseId:string,columnId:string,expected_version:number) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}/mute`,{method:"POST",body:JSON.stringify({expected_version,notify_students:false})});
  },
  lock(courseId:string,confirmation_text:string,expected_version:number) {
    return httpRequest<{total_students:number;pass_count:number;fail_count:number;average_score_10:number|null;locked_at:string;lock_version:number}>(
      `/gradebook/courses/${courseId}/lock`,{method:"POST",body:JSON.stringify({confirmation_text,expected_version})});
  },
  requestUnlock(courseId:string,reference_code:string,request_reason:string) {
    return httpRequest(`/gradebook/courses/${courseId}/unlock-requests`,{method:"POST",body:JSON.stringify({reference_code,request_reason})});
  },
  listPendingUnlockRequests() { return httpRequest<GradebookUnlockRequest[]>(`/gradebook/unlock-requests`); },
  decideUnlockRequest(requestId:string,decision:"APPROVE"|"REJECT",decision_reason:string) {
    return httpRequest<GradebookUnlockRequest>(`/gradebook/unlock-requests/${requestId}/decision`,{method:"POST",body:JSON.stringify({decision,decision_reason})});
  },
  updateStructure(courseId: string, body: {expected_version:number;categories:Array<{category_key:GradeCategoryKey;display_order:number;weight_percent:number;is_active:boolean;version:number}>;groups:Array<{id?:string;version?:number;group_name:string;category_scope:GradeCategoryKey;weight_percent:number;distribution_mode:"EQUAL"|"CUSTOM"|"MULTIPLIER";drop_lowest_count:number;is_hurdle:boolean;hurdle_min_score:number|null;is_active:boolean}>}) {
    return httpRequest(`/gradebook/courses/${courseId}/structure`, {method:"PUT",body:JSON.stringify(body)});
  },
  createColumn(courseId:string, groupId:string, body:{item_type:string;title:string;max_points:number;weight_within_group?:number;multiplier?:number}) {
    return httpRequest(`/gradebook/courses/${courseId}/groups/${groupId}/columns`,{method:"POST",body:JSON.stringify(body)});
  },
  updateColumn(courseId:string,columnId:string,body:{expected_version:number;weight_within_group?:number;multiplier?:number}) {
    return httpRequest(`/gradebook/courses/${courseId}/columns/${columnId}`,{method:"PATCH",body:JSON.stringify(body)});
  },
  updateScore(courseId: string, body: {column_id:string;user_id:string;official_score:number|null;expected_version:number;reason?:string}) {
    return httpRequest<{grade_id:string;version:number;total_score_10:number|null}>(`/gradebook/courses/${courseId}/cells`, { method: "PATCH", body: JSON.stringify(body) });
  },
  recalculate(courseId: string) { return httpRequest<{students_calculated:number;is_provisional_count:number;calculated_at:string}>(`/gradebook/courses/${courseId}/recalculate`, { method: "POST" }); },
  async breakdown(courseId: string, userId: string) { return normalizeBreakdown(await httpRequest<CalculationBreakdown>(`/gradebook/courses/${courseId}/students/${userId}/breakdown`)); },
};
