// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gradebookService } from "./gradebookService";

function mockJsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("gradebookService raw FastAPI Decimal deserialization", () => {
  const fetchSpy = vi.fn<[RequestInfo | URL, RequestInit?], Promise<Response>>();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSpy);
    fetchSpy.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalizes string Decimals returned by FastAPI in get(), updateScore(), lock(), and listAuditLogs()", async () => {
    const rawMatrix = {
      course_id: "course-1",
      course_name: "Kỹ nghệ phần mềm",
      structure_version: 2,
      total_weight: "100.00",
      is_ready: true,
      calculated_at: "2026-12-01T10:00:00Z",
      categories: [
        { category_key: "attendance", display_order: 1, weight_percent: "10.00", is_active: true, version: 1 },
        { category_key: "assignments", display_order: 2, weight_percent: "30.00", is_active: true, version: 1 },
        { category_key: "midterm", display_order: 3, weight_percent: "20.00", is_active: true, version: 1 },
        { category_key: "final", display_order: 4, weight_percent: "40.00", is_active: true, version: 1 },
      ],
      groups: [
        {
          id: "grp-1",
          group_name: "Bài tập lớn",
          category_scope: "assignments",
          weight_percent: "100.00",
          distribution_mode: "EQUAL",
          drop_lowest_count: 0,
          is_hurdle: false,
          hurdle_min_score: null,
          is_active: true,
          version: 1,
          allocated_percent: "100.00",
          remaining_percent: "0.00",
          columns: [
            {
              id: "col-1",
              group_id: "grp-1",
              item_type: "ASSIGNMENT",
              item_id: "assign-1",
              title: "Lab 1",
              max_points: "10.00",
              weight_within_group: "100.00",
              multiplier: null,
              is_muted: false,
              is_active: true,
              version: 1,
            },
          ],
        },
      ],
      students: [
        {
          user_id: "stu-1",
          user_code: "SV001",
          full_name: "Nguyễn Văn A",
          email: "sv001@adlas.edu.vn",
          cells: {
            "col-1": {
              grade_id: "grade-1",
              official_score: "8.50",
              proposed_ai_score: "8.75",
              is_overridden: false,
              version: 1,
            },
          },
          process_score_10: "8.50",
          final_score_10: "7.25",
          category_scores: {
            attendance: "10.00",
            assignments: "8.50",
            midterm: "7.00",
            final: "7.25",
          },
          total_score_10: "7.95",
          gpa_4: "3.50",
          letter_grade: "B",
          hurdle_status: "PASSED",
          is_provisional: false,
          missing_columns_count: 0,
        },
      ],
    };

    const rawPatch = {
      grade_id: "grade-1",
      version: 2,
      total_score_10: "8.40",
      gpa_4: "3.50",
      letter_grade: "B+",
      category_scores: {
        attendance: "10.00",
        assignments: "9.00",
        midterm: "7.00",
        final: "8.00",
      },
    };

    const rawLock = {
      total_students: 1,
      pass_count: 1,
      fail_count: 0,
      average_score_10: "8.40",
      locked_at: "2026-12-01T11:00:00Z",
      lock_version: 1,
    };

    const rawAudit = {
      items: [
        {
          id: "aud-1",
          action_type: "MANUAL_UPDATE",
          student_id: "stu-1",
          student_name: "Nguyễn Văn A",
          student_code: "SV001",
          actor_name: "Giảng viên 1",
          column_title: "Lab 1",
          category_key: "assignments",
          old_score: "8.50",
          new_score: "9.00",
          proposed_ai_score: "8.75",
          reason: "Chấm lại",
          created_at: "2026-12-01T10:30:00Z",
        },
      ],
      total: 1,
      page: 1,
      page_size: 20,
      total_pages: 1,
    };

    fetchSpy
      .mockResolvedValueOnce(mockJsonResponse(rawMatrix))
      .mockResolvedValueOnce(mockJsonResponse(rawPatch))
      .mockResolvedValueOnce(mockJsonResponse(rawLock))
      .mockResolvedValueOnce(mockJsonResponse(rawAudit));

    const matrix = await gradebookService.get("course-1");
    expect(typeof matrix.total_weight).toBe("number");
    expect(matrix.students[0].total_score_10?.toFixed(1)).toBe("8.0");
    expect(matrix.students[0].category_scores.assignments?.toFixed(1)).toBe("8.5");
    expect(matrix.students[0].cells["col-1"].official_score).toBe(8.5);
    expect(matrix.groups[0].columns[0].weight_within_group?.toFixed(0)).toBe("100");

    const updated = await gradebookService.updateScore("course-1", {
      column_id: "col-1",
      user_id: "stu-1",
      official_score: 9.0,
      expected_version: 1,
    });
    expect(updated.total_score_10?.toFixed(1)).toBe("8.4");
    expect(updated.category_scores?.assignments?.toFixed(1)).toBe("9.0");

    const locked = await gradebookService.lock("course-1", "KHOA SO DIEM", 2);
    expect(locked.average_score_10?.toFixed(2)).toBe("8.40");

    const audit = await gradebookService.listAuditLogs("course-1", { page: 1 });
    expect(audit.items[0].old_score?.toFixed(2)).toBe("8.50");
    expect(audit.items[0].new_score?.toFixed(2)).toBe("9.00");
    expect(audit.items[0].proposed_ai_score?.toFixed(2)).toBe("8.75");
  });
});
