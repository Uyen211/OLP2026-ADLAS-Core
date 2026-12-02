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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type { LearningMaterial, MaterialCheckpoint } from "../../../../../types/learning";
import { showToast } from "../../../components/Toast";

export function useCheckpointForm(
  courseId: string,
  material: LearningMaterial | null,
  isVideo: boolean,
  loadCheckpoints: () => Promise<void>,
  onSaved: (id: string) => void
) {
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [stopTimeSeconds, setStopTimeSeconds] = useState(0);
  const [sectionIndex, setSectionIndex] = useState(1);
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctOption, setCorrectOption] = useState("A");
  const [bloomLevel, setBloomLevel] = useState<"REMEMBER" | "UNDERSTAND" | "APPLY">("UNDERSTAND");
  const [sourceCitation, setSourceCitation] = useState("");
  const [loId, setLoId] = useState("");
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(10);
  const [rewindSeconds, setRewindSeconds] = useState(15);
  const [isBlocking, setIsBlocking] = useState(true);
  const [suggestingPage, setSuggestingPage] = useState(false);

  const resetForm = useCallback(
    (initialStopSeconds = 0) => {
      setEditingId(null);
      setQuestionText("");
      setStopTimeSeconds(initialStopSeconds);
      setSectionIndex(1);
      setOptA("");
      setOptB("");
      setOptC("");
      setOptD("");
      setCorrectOption("A");
      setBloomLevel("UNDERSTAND");
      setSourceCitation("");
      setLoId(material?.lo_id || "");
      setTimeLimitSeconds(10);
      setRewindSeconds(15);
      setIsBlocking(true);
    },
    [material?.lo_id]
  );

  const populateFromCheckpoint = useCallback(
    (chk: MaterialCheckpoint) => {
      setEditingId(chk.id);
      setQuestionText(chk.question_text);
      setStopTimeSeconds(chk.stop_time_seconds ?? 0);
      setSectionIndex(chk.section_index ?? 1);
      setOptA(chk.options?.A || "");
      setOptB(chk.options?.B || "");
      setOptC(chk.options?.C || "");
      setOptD(chk.options?.D || "");
      setCorrectOption(chk.correct_option || "A");
      setBloomLevel(chk.bloom_level || "UNDERSTAND");
      setSourceCitation(chk.source_citation || "");
      setLoId(chk.lo_id || material?.lo_id || "");
      setTimeLimitSeconds(chk.time_limit_seconds ?? 10);
      setRewindSeconds(chk.rewind_seconds ?? 15);
      setIsBlocking(chk.is_blocking);
    },
    [material?.lo_id]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!material) return;
    if (questionText.trim().length < 5) {
      showToast("error", "Nội dung câu hỏi tối thiểu 5 ký tự.");
      return;
    }
    if (!optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) {
      showToast("error", "Vui lòng nhập đầy đủ 4 phương án A, B, C, D.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        question_text: questionText.trim(),
        stop_time_seconds: isVideo ? stopTimeSeconds : null,
        section_index: isVideo ? null : sectionIndex,
        options: { A: optA.trim(), B: optB.trim(), C: optC.trim(), D: optD.trim() },
        correct_option: correctOption,
        bloom_level: bloomLevel,
        source_citation: sourceCitation.trim() || null,
        lo_id: loId || null,
        time_limit_seconds: timeLimitSeconds,
        rewind_seconds: isVideo ? rewindSeconds : 0,
        is_blocking: isBlocking,
      };
      const saved = editingId
        ? await learningService.updateCheckpoint(courseId, editingId, payload)
        : await learningService.createCheckpoint(courseId, material.id, payload);
      showToast(
        "success",
        editingId ? "Đã cập nhật điểm dừng kiểm tra." : "Đã thêm điểm dừng kiểm tra mới."
      );
      resetForm(0);
      onSaved(saved.id);
      await loadCheckpoints();
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu điểm dừng.");
    } finally {
      setSaving(false);
    }
  };

  const handleSuggestCurrentPage = async () => {
    if (!material) return;
    setSuggestingPage(true);
    try {
      const s = await learningService.suggestPageCheckpoint(courseId, material.id, sectionIndex, {
        bloom_level: bloomLevel,
        lo_id: loId || null,
      });
      setQuestionText(s.question_text);
      setOptA(s.options?.A || "");
      setOptB(s.options?.B || "");
      setOptC(s.options?.C || "");
      setOptD(s.options?.D || "");
      setCorrectOption(s.correct_option || "A");
      setSourceCitation(`${s.citation}: "${s.evidence_quote}"`);
      showToast("success", `Đã gợi ý câu hỏi từ Trang/Slide ${sectionIndex}!`);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể gợi ý câu hỏi cho trang này.");
    } finally {
      setSuggestingPage(false);
    }
  };

  return {
    saving,
    editingId,
    questionText,
    setQuestionText,
    stopTimeSeconds,
    setStopTimeSeconds,
    sectionIndex,
    setSectionIndex,
    optA,
    setOptA,
    optB,
    setOptB,
    optC,
    setOptC,
    optD,
    setOptD,
    correctOption,
    setCorrectOption,
    bloomLevel,
    setBloomLevel,
    sourceCitation,
    setSourceCitation,
    loId,
    setLoId,
    timeLimitSeconds,
    setTimeLimitSeconds,
    rewindSeconds,
    setRewindSeconds,
    isBlocking,
    setIsBlocking,
    suggestingPage,
    resetForm,
    populateFromCheckpoint,
    handleSubmit,
    handleSuggestCurrentPage,
  };
}
