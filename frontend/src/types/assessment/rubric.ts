// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import type { AIPolicyLevel, MasteryLevelCode } from "./submission";

export interface MasteryLevelItem {
  level: MasteryLevelCode;
  label?: string | null;
  description: string;
  points: number;
}

export interface RubricCriterionPayload {
  title: string;
  description?: string | null;
  lo_id?: string | null;
  competency_code?: string | null;
  max_points: number;
  rating_levels: MasteryLevelItem[];
}

export interface RubricSaveRequest {
  title: string;
  criteria: RubricCriterionPayload[];
}

export interface RubricCriterionResponse {
  id: string;
  title: string;
  description?: string | null;
  lo_id?: string | null;
  competency_code?: string | null;
  max_points: number;
  rating_levels: MasteryLevelItem[];
  order_index: number;
}

export interface RubricResponse {
  assignment_id: string;
  exists: boolean;
  rubric_id?: string | null;
  title?: string | null;
  total_points: number;
  is_frozen: boolean;
  version: number;
  submission_count: number;
  criteria: RubricCriterionResponse[];
}

// ----------------------------------------------------------------------
// Integrity Pledge (T2-P-M3-03)
// ----------------------------------------------------------------------
export interface PledgeTerm {
  code: string;
  text: string;
}

export interface PledgeSignRequest {
  accepted: boolean;
  self_contribution_pct: number;
  tools_used: string[];
  usage_description?: string | null;
}

export interface PledgeStatusResponse {
  assignment_id: string;
  pledge_version: string;
  ai_policy_level: AIPolicyLevel | string;
  terms: PledgeTerm[];
  signed: boolean;
  signed_at?: string | null;
  self_contribution_pct?: number | null;
}

export interface PledgeSignResponse extends PledgeStatusResponse {
  pledge_id: string;
}

