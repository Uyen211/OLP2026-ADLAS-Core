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

import { useCallback, useState } from "react";
import { ApiError } from "../../../../../services/httpClient";
import { learningService } from "../../../../../services/learningService";
import type {
  CheckpointCreatePayload,
  CheckpointSuggestion,
  DocumentSection,
  LearningMaterial,
} from "../../../../../types/learning";
import { showToast } from "../../../components/Toast";

export function useCheckpointAiDistribute(
  courseId: string,
  material: LearningMaterial | null,
  loadCheckpoints: () => Promise<void>,
  onDoneAll: () => void,
  onOpenPanel: () => void
) {
  const [sections, setSections] = useState<DocumentSection[]>([]);
  const [loadingSections, setLoadingSections] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [selectedSectionIds, setSelectedSectionIds] = useState<number[]>([]);
  const [bloomDist, setBloomDist] = useState({ REMEMBER: 2, UNDERSTAND: 2, APPLY: 1 });
  const [aiLoId, setAiLoId] = useState("");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<CheckpointSuggestion[]>([]);
  const [editingTempId, setEditingTempId] = useState<string | null>(null);
  const [savingBatch, setSavingBatch] = useState(false);

  const resetAiDistribute = useCallback(() => {
    setSections([]);
    setScanError(null);
    setAiSuggestions([]);
    setEditingTempId(null);
  }, []);

  const handleOpenAiDistribute = () => {
    if (!material) return;
    onOpenPanel();
    setAiLoId(material.lo_id || "");
    if (sections.length > 0 || scanError) return;
    setLoadingSections(true);
    setScanError(null);
    learningService
      .getMaterialSections(courseId, material.id)
      .then((res) => {
        setSections(res.sections);
        if (res.sections.length > 0) setSelectedSectionIds(res.sections.map((s) => s.section_id));
      })
      .catch((err) => {
        setScanError(
          err instanceof ApiError ? err.message : "Không thể bóc tách cấu trúc chương mục tài liệu."
        );
      })
      .finally(() => setLoadingSections(false));
  };

  const handleGenerateBatch = async () => {
    if (!material) return;
    if (selectedSectionIds.length === 0) {
      showToast("warning", "Vui lòng tích chọn ít nhất một phân đoạn.");
      return;
    }
    const totalCount = bloomDist.REMEMBER + bloomDist.UNDERSTAND + bloomDist.APPLY;
    if (totalCount < 1 || totalCount > 10) {
      showToast("warning", "Tổng số câu hỏi theo ma trận Bloom phải từ 1 đến 10.");
      return;
    }
    const selectedWords = sections
      .filter((s) => selectedSectionIds.includes(s.section_id))
      .reduce((acc, s) => acc + s.word_count, 0);
    if (selectedWords < 100) {
      showToast(
        "warning",
        "Mục được chọn quá ít nội dung thông tin (dưới 100 từ). Vui lòng chọn thêm phân đoạn."
      );
      return;
    }
    setGeneratingAi(true);
    setAiSuggestions([]);
    try {
      const res = await learningService.generateCheckpointSuggestions(courseId, material.id, {
        section_ids: selectedSectionIds,
        bloom_level: "UNDERSTAND",
        bloom_distribution: bloomDist,
        num_questions: totalCount,
        lo_id: aiLoId || null,
      });
      setAiSuggestions(res.suggestions);
      if (res.suggestions.length === 0) {
        showToast("warning", "AI chưa tạo được câu hỏi có bằng chứng trích dẫn khớp. Vui lòng thử lại.");
      }
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Lỗi khi sinh câu hỏi AI.");
    } finally {
      setGeneratingAi(false);
    }
  };

  const toCheckpointPayload = (s: CheckpointSuggestion): CheckpointCreatePayload => ({
    question_text: s.question_text,
    question_type: "MULTIPLE_CHOICE",
    section_index: s.citation_page,
    options: s.options,
    correct_option: s.correct_option,
    expected_concept: s.evidence_quote,
    bloom_level: s.bloom_level,
    source_citation: `${s.citation}: "${s.evidence_quote}"`,
    lo_id: s.lo_id || (aiLoId ? aiLoId : null),
    is_blocking: true,
    time_limit_seconds: 15,
    rewind_seconds: 0,
  });

  const handleApproveSuggestion = async (s: CheckpointSuggestion) => {
    if (!material) return;
    setSavingBatch(true);
    try {
      await learningService.batchCreateCheckpoints(courseId, material.id, [toCheckpointPayload(s)]);
      setAiSuggestions((prev) => prev.filter((item) => item.temp_id !== s.temp_id));
      await loadCheckpoints();
      showToast("success", "Đã thêm thành công câu hỏi vào bài học!");
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu câu hỏi.");
    } finally {
      setSavingBatch(false);
    }
  };

  const handleApproveAllSuggestions = async () => {
    if (!material || aiSuggestions.length === 0) return;
    setSavingBatch(true);
    try {
      const res = await learningService.batchCreateCheckpoints(
        courseId,
        material.id,
        aiSuggestions.map(toCheckpointPayload)
      );
      setAiSuggestions([]);
      await loadCheckpoints();
      onDoneAll();
      showToast("success", `Đã thêm thành công ${res.created_count} câu hỏi vào bài học!`);
    } catch (err) {
      showToast("error", err instanceof ApiError ? err.message : "Không thể lưu danh sách câu hỏi.");
    } finally {
      setSavingBatch(false);
    }
  };

  return {
    sections,
    loadingSections,
    scanError,
    selectedSectionIds,
    setSelectedSectionIds,
    bloomDist,
    setBloomDist,
    aiLoId,
    setAiLoId,
    generatingAi,
    aiSuggestions,
    setAiSuggestions,
    editingTempId,
    setEditingTempId,
    savingBatch,
    resetAiDistribute,
    handleOpenAiDistribute,
    handleGenerateBatch,
    handleApproveSuggestion,
    handleApproveAllSuggestions,
  };
}
