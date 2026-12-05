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

import {
  createEmptySyllabus,
  type ParsedLearningObjective,
  type SyllabusAssessmentItem,
  type SyllabusInstructor,
  type SyllabusScheduleRow,
  type UniversitySyllabus,
} from "./syllabusTypes";

export {
  parseSyllabusFromHtml,
  serializeSyllabusToHtml,
  validateSyllabus,
} from "./syllabusSerializer";

const TCVN_MAP: Array<[RegExp, string]> = [
  [/ƣ/g, "ư"],
  [/Ƣ/g, "Ư"],
  [/ð/g, "đ"],
  [/Ð/g, "Đ"],
  [/\u00A0/g, " "],
  [/[ \t]+/g, " "],
];

export function normalizeSyllabusText(raw: string): string {
  let text = raw.replace(/\r\n?/g, "\n");
  for (const [pattern, replacement] of TCVN_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractSection(lines: string[], headings: RegExp[], stopAt: RegExp): string {
  const startIdx = lines.findIndex((l) => headings.some((h) => h.test(l)));
  if (startIdx === -1) return "";
  const firstLine = lines[startIdx].replace(/^[^:]+:\s*/, "").trim();
  const collected: string[] = firstLine ? [firstLine] : [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (stopAt.test(lines[i])) break;
    if (lines[i]) collected.push(lines[i]);
  }
  return collected.join("\n").trim();
}

function splitCols(line: string): string[] {
  if (line.includes("|")) return line.split("|").map((s) => s.trim());
  if (line.includes("\t")) return line.split("\t").map((s) => s.trim());
  return [];
}

const SECTION_STOP = /^(?:\d{1,2}\.|[AB]\.|Chuẩn đầu ra|LO\d+[:.]|Công thức)/i;

export function parseSyllabusText(raw: string): UniversitySyllabus {
  const normalized = normalizeSyllabusText(raw);
  const lines = normalized.split("\n");
  const out = createEmptySyllabus();
  out.assessments = [];
  out.formulaText = "";

  const nameRaw = extractSection(lines, [/^(?:1\.\s*)?Tên (?:học phần|môn học)\s*:/i], SECTION_STOP);
  if (nameRaw) {
    const enMatch = nameRaw.match(/\(([^)]+)\)\s*$/);
    if (enMatch) {
      out.courseNameEn = enMatch[1].trim();
      out.courseNameVi = nameRaw.slice(0, enMatch.index).trim();
    } else {
      out.courseNameVi = nameRaw;
    }
  }

  const codeRaw = extractSection(lines, [/^(?:2\.\s*)?Mã (?:số )?(?:học phần|môn học)\s*:/i], SECTION_STOP);
  if (codeRaw) out.courseCode = codeRaw.split(/\s+/)[0].toUpperCase();

  const catRaw = extractSection(lines, [/^(?:3\.\s*)?Phân loại\s*:/i], SECTION_STOP);
  if (/tự chọn/i.test(catRaw)) out.category = "Tự chọn";

  const creditLine = lines.find((l) => /^(?:4\.\s*)?Số tín chỉ\s*:/i.test(l)) ?? "";
  const creditNums = creditLine.match(/\d+/g)?.map(Number) ?? [];
  if (creditNums.length >= 1) out.totalCredits = creditNums[0];
  if (creditNums.length >= 2) out.theoryCredits = creditNums[1];
  if (creditNums.length >= 3) out.practiceCredits = creditNums[2];

  const hourLine = lines.find((l) => /^(?:5\.\s*)?Phân bổ thời gian\s*:/i.test(l)) ?? "";
  const hourNums = hourLine.match(/\d+/g)?.map(Number) ?? [];
  if (hourNums.length >= 1) out.totalHours = hourNums[0];
  if (hourNums.length >= 2) out.theoryHours = hourNums[1];
  if (hourNums.length >= 3) out.practiceHours = hourNums[2];

  out.prerequisiteCourses = extractSection(lines, [/Môn học tiên quyết\s*:/i], /^(?:Môn học trước|\d+\.)/i);
  out.priorCourses = extractSection(lines, [/Môn học trước\s*:/i], SECTION_STOP);
  out.description = extractSection(lines, [/^(?:7\.\s*)?Mô tả(?: môn học| học phần)?\s*:/i], SECTION_STOP);
  out.purpose = extractSection(lines, [/^(?:8\.\s*)?Mục đích\s*:/i], SECTION_STOP);
  out.studentRequirements = extractSection(lines, [/^(?:9\.\s*)?Yêu cầu đối với sinh viên\s*:/i], SECTION_STOP);

  const exBlock = extractSection(lines, [/^(?:10\.\s*)?Định hướng bài tập\s*:/i], SECTION_STOP);
  const smallMatch = exBlock.match(/Bài tập nhỏ\s*:\s*(.+)/i);
  const majorMatch = exBlock.match(/Bài tập lớn\s*:\s*(.+)/i);
  if (smallMatch) out.smallExerciseGuidance = smallMatch[1].trim();
  if (majorMatch) out.majorExerciseGuidance = majorMatch[1].trim();

  out.counselingGuidance = extractSection(lines, [/^(?:11\.\s*)?Tư vấn(?: và hướng dẫn sinh viên)?\s*:/i], SECTION_STOP);
  out.teachingMethods = extractSection(lines, [/^(?:12\.\s*)?Phương pháp giảng dạy/i], SECTION_STOP);

  const instBlock = extractSection(lines, [/^(?:13\.\s*)?Giảng viên tham gia\s*:/i], SECTION_STOP);
  out.instructors = instBlock
    .split("\n")
    .map(splitCols)
    .filter((cols) => cols.length >= 2 && !/^STT$/i.test(cols[0]))
    .map((cols): SyllabusInstructor => {
      const offset = /^\d+$/.test(cols[0]) ? 1 : 0;
      return {
        nameAndDegree: cols[offset] ?? "",
        department: cols[offset + 1] ?? "",
        specialty: cols[offset + 2] ?? "",
      };
    });

  const mainMat = extractSection(lines, [/^A\.\s*Tài liệu học tập/i], /^B\.\s*Tài liệu tham khảo|^\d+\./i);
  out.mainMaterials = mainMat.split("\n").map((s) => s.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);

  const refMat = extractSection(lines, [/^B\.\s*Tài liệu tham khảo/i], /^\d+\./i);
  out.referenceMaterials = refMat.split("\n").map((s) => s.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);

  const schedBlock = extractSection(lines, [/^A\.\s*Bảng phân bổ theo chương/i], /^B\.\s*Nội dung chi tiết|^\d+\./i);
  out.scheduleRows = schedBlock
    .split("\n")
    .map(splitCols)
    .filter((cols) => cols.length >= 4 && !/^STT$/i.test(cols[0]) && !/^Tổng/i.test(cols[0]))
    .map((cols): SyllabusScheduleRow => {
      const offset = /^\d+$/.test(cols[0]) ? 1 : 0;
      return {
        chapter: cols[offset] ?? "",
        content: cols[offset + 1] ?? "",
        theoryHours: Number(cols[offset + 2]) || 0,
        practiceHours: Number(cols[offset + 3]) || 0,
      };
    });

  out.detailedContent = extractSection(lines, [/^B\.\s*Nội dung chi tiết\s*:/i], /^(?:16\.|Tổ chức đánh giá)/i);

  const assessBlock = extractSection(lines, [/^(?:16\.\s*)?Tổ chức đánh giá/i], /^(?:Công thức|Chuẩn đầu ra|LO\d+)/i);
  out.assessments = assessBlock
    .split("\n")
    .map((l) => l.replace(/^[-•*]\s*/, "").trim())
    .map(splitCols)
    .filter((cols) => cols.length >= 2)
    .map((cols): SyllabusAssessmentItem => ({
      component: cols[0],
      weight: Number(cols[1]) || 0,
      method: cols[2] ?? "",
    }));

  const formulaLine = lines.find((l) => /^Công thức\s*:/i.test(l));
  if (formulaLine) out.formulaText = formulaLine.replace(/^Công thức\s*:\s*/i, "").trim();

  out.parsedLos = lines
    .map((l) => l.match(/^(LO\d+|CĐR\d+)\s*[:.-]\s*(.+)$/i))
    .filter((m): m is RegExpMatchArray => Boolean(m))
    .map((m): ParsedLearningObjective => ({ code: m[1].toUpperCase(), description: m[2].trim() }));

  return out;
}
