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

import type { SyllabusValidationIssue, UniversitySyllabus } from "./syllabusTypes";

const MARKER_PREFIX = "<!--ADLAS_SYLLABUS_V1:";
const MARKER_SUFFIX = "-->";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function serializeSyllabusToHtml(syllabus: UniversitySyllabus): string {
  const payload = encodeURIComponent(JSON.stringify(syllabus));
  const title = esc(syllabus.courseNameVi || "Đề cương chi tiết học phần");
  const sub = syllabus.courseNameEn ? ` (${esc(syllabus.courseNameEn)})` : "";
  const scheduleHtml = syllabus.scheduleRows
    .map(
      (r, idx) =>
        `<tr><td>${idx + 1}</td><td>${esc(r.chapter)}</td><td>${esc(r.content)}</td><td>${r.theoryHours}</td><td>${r.practiceHours}</td></tr>`
    )
    .join("");
  const assessHtml = syllabus.assessments
    .map((a) => `<li><strong>${esc(a.component)}</strong> (${a.weight}): ${esc(a.method)}</li>`)
    .join("");

  return [
    `${MARKER_PREFIX}${payload}${MARKER_SUFFIX}`,
    `<section class="adlas-syllabus-html">`,
    `<h3>${title}${sub} — ${esc(syllabus.courseCode)}</h3>`,
    `<p><strong>Phân loại:</strong> ${esc(syllabus.category)} · <strong>Số tín chỉ:</strong> ${syllabus.totalCredits} (${syllabus.theoryCredits} LT, ${syllabus.practiceCredits} TH/BT) · <strong>Phân bổ:</strong> ${syllabus.totalHours} tiết (${syllabus.theoryHours} LT, ${syllabus.practiceHours} BT)</p>`,
    syllabus.prerequisiteCourses ? `<p><strong>Môn học tiên quyết:</strong> ${esc(syllabus.prerequisiteCourses)}</p>` : "",
    syllabus.priorCourses ? `<p><strong>Môn học trước:</strong> ${esc(syllabus.priorCourses)}</p>` : "",
    syllabus.description ? `<p><strong>Mô tả:</strong> ${esc(syllabus.description)}</p>` : "",
    syllabus.purpose ? `<p><strong>Mục đích:</strong> ${esc(syllabus.purpose)}</p>` : "",
    scheduleHtml ? `<table><tbody>${scheduleHtml}</tbody></table>` : "",
    assessHtml ? `<ul>${assessHtml}</ul>` : "",
    syllabus.formulaText ? `<p><strong>Công thức:</strong> ${esc(syllabus.formulaText)}</p>` : "",
    `</section>`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function parseSyllabusFromHtml(html: string): UniversitySyllabus | null {
  if (!html) return null;
  const start = html.indexOf(MARKER_PREFIX);
  if (start === -1) return null;
  const end = html.indexOf(MARKER_SUFFIX, start + MARKER_PREFIX.length);
  if (end === -1) return null;
  try {
    const encoded = html.slice(start + MARKER_PREFIX.length, end).trim();
    const parsed = JSON.parse(decodeURIComponent(encoded)) as UniversitySyllabus;
    return typeof parsed === "object" && parsed !== null ? parsed : null;
  } catch {
    return null;
  }
}

export function validateSyllabus(syllabus: UniversitySyllabus): SyllabusValidationIssue[] {
  const issues: SyllabusValidationIssue[] = [];

  if (syllabus.scheduleRows.length > 0) {
    const sumTheory = syllabus.scheduleRows.reduce((s, r) => s + Number(r.theoryHours || 0), 0);
    const sumPractice = syllabus.scheduleRows.reduce((s, r) => s + Number(r.practiceHours || 0), 0);
    const sumTotal = sumTheory + sumPractice;
    if (syllabus.totalHours > 0 && sumTotal !== syllabus.totalHours) {
      issues.push({
        level: "warning",
        message: `Tổng tiết bảng phân bổ (${sumTotal} tiết: ${sumTheory} LT + ${sumPractice} BT) chưa khớp mục Phân bổ thời gian (${syllabus.totalHours} tiết).`,
      });
    }
  }

  if (syllabus.assessments.length > 0) {
    const weightSum = syllabus.assessments.reduce((s, a) => s + Number(a.weight || 0), 0);
    if (Math.abs(weightSum - 1) > 0.01) {
      issues.push({
        level: "warning",
        message: `Tổng trọng số đánh giá hiện là ${Number(weightSum.toFixed(2))} (chuẩn phải bằng 1.0).`,
      });
    }

    if (syllabus.formulaText.trim()) {
      const nums = Array.from(syllabus.formulaText.matchAll(/\b0?\.\d+\b/g))
        .map((m) => Number(m[0]))
        .filter((n) => n > 0 && n < 1);
      if (nums.length > 0) {
        const tableWeights = syllabus.assessments.map((a) => Number(a.weight)).sort((a, b) => a - b);
        const formulaWeights = [...nums].sort((a, b) => a - b);
        const mismatch =
          tableWeights.length !== formulaWeights.length ||
          tableWeights.some((w, i) => Math.abs(w - formulaWeights[i]) > 0.01);
        if (mismatch) {
          issues.push({
            level: "warning",
            message: `Phát hiện lệch trọng số giữa bảng đánh giá (${syllabus.assessments.map((a) => a.weight).join(" / ")}) và công thức bên dưới (${nums.join(" / ")}).`,
          });
        }
      }
    }
  }

  return issues;
}
