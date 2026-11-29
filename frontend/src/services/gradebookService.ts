import { httpRequest } from "./httpClient";
import type { CalculationBreakdown, GradebookPageData } from "../types/gradebook";
import type { GradeCategoryKey } from "../types/gradebook";

export interface AIRubricProposal {
  id: string;
  submission_id: string;
  evidence_status: "SUFFICIENT" | "INSUFFICIENT" | "CONFLICTING" | "HUMAN_REVIEW";
  status: string;
  overall_summary: string | null;
  version: number;
  base_grade_version: number;
  created_at: string;
  criteria: Array<{
    criterion_id: string;
    title: string;
    max_points: number;
    suggested_score: number | null;
    confidence: "LOW" | "MEDIUM" | "HIGH";
    rationale: string;
    citations: Array<{ source_id: string; source_label?: string | null; quote: string }>;
    citation_valid: boolean;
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
  get(courseId: string) { return httpRequest<GradebookPageData>(`/gradebook/courses/${courseId}`); },
  getPublicationStatus(courseId:string) { return httpRequest<GradebookPublicationStatus>(`/gradebook/courses/${courseId}/publication-status`); },
  getMyGrades(courseId:string) { return httpRequest<StudentPublishedGradebook>(`/gradebook/courses/${courseId}/students/me`); },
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
  breakdown(courseId: string, userId: string) { return httpRequest<CalculationBreakdown>(`/gradebook/courses/${courseId}/students/${userId}/breakdown`); },
};
