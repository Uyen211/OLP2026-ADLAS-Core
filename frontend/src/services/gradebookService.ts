import { httpRequest } from "./httpClient";
import type { CalculationBreakdown, GradebookPageData } from "../types/gradebook";

export const gradebookService = {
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
