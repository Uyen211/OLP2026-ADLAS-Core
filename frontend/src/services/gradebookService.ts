import { httpRequest } from "./httpClient";
import type { CalculationBreakdown, GradebookPageData } from "../types/gradebook";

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
  updateStructure(courseId: string, body: {expected_version:number;groups:Array<{id?:string;version?:number;group_name:string;category_scope:"PROCESS"|"FINAL";weight_percent:number;distribution_mode:"EQUAL"|"CUSTOM"|"MULTIPLIER";drop_lowest_count:number;is_hurdle:boolean;hurdle_min_score:number|null;is_active:boolean}>}) {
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
