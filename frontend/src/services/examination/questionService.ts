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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { httpRequest } from "../httpClient";
import type {
  ExtractionBatchSaveRequest,
  ExtractionPreviewResponse,
  QuestionBankCreate,
  QuestionBankResponse,
  QuestionCreate,
  QuestionDeleteResponse,
  QuestionFolderCreate,
  QuestionFolderResponse,
  QuestionFolderStatsResponse,
  QuestionResponse,
  QuestionUpdate,
} from "../../types/examination";

export const examinationQuestionService = {
  listQuestionBanks(courseId: string): Promise<QuestionBankResponse[]> {
    return httpRequest<QuestionBankResponse[]>(
      `/examinations/courses/${courseId}/question-banks`
    );
  },

  createQuestionBank(
    courseId: string,
    payload: QuestionBankCreate
  ): Promise<QuestionBankResponse> {
    return httpRequest<QuestionBankResponse>(
      `/examinations/courses/${courseId}/question-banks`,
      { method: "POST", body: payload }
    );
  },

  deleteQuestionBank(bankId: string): Promise<void> {
    return httpRequest<void>(`/examinations/question-banks/${bankId}`, {
      method: "DELETE",
    });
  },

  listQuestions(
    courseId: string,
    params?: { bankId?: string; folderId?: string; bloomLevel?: string; loId?: string; search?: string }
  ): Promise<QuestionResponse[]> {
    const query = new URLSearchParams();
    if (params?.bankId) query.set("bank_id", params.bankId);
    if (params?.folderId) query.set("folder_id", params.folderId);
    if (params?.bloomLevel) query.set("bloom_level", params.bloomLevel);
    if (params?.loId) query.set("lo_id", params.loId);
    if (params?.search) query.set("search", params.search);
    const qs = query.toString();
    return httpRequest<QuestionResponse[]>(
      `/examinations/courses/${courseId}/questions${qs ? `?${qs}` : ""}`
    );
  },

  createQuestion(courseId: string, payload: QuestionCreate): Promise<QuestionResponse> {
    return httpRequest<QuestionResponse>(
      `/examinations/courses/${courseId}/questions`,
      { method: "POST", body: payload }
    );
  },

  updateQuestion(questionId: string, payload: QuestionUpdate): Promise<QuestionResponse> {
    return httpRequest<QuestionResponse>(`/examinations/questions/${questionId}`, {
      method: "PUT",
      body: payload,
    });
  },

  deleteQuestion(questionId: string): Promise<QuestionDeleteResponse> {
    return httpRequest<QuestionDeleteResponse>(
      `/examinations/questions/${questionId}`,
      { method: "DELETE" }
    );
  },

  listQuestionFolders(courseId: string): Promise<QuestionFolderResponse[]> {
    return httpRequest<QuestionFolderResponse[]>(
      `/examinations/courses/${courseId}/folders`
    );
  },

  createQuestionFolder(
    courseId: string,
    payload: QuestionFolderCreate
  ): Promise<QuestionFolderResponse> {
    return httpRequest<QuestionFolderResponse>(
      `/examinations/courses/${courseId}/folders`,
      { method: "POST", body: payload }
    );
  },

  deleteQuestionFolder(folderId: string): Promise<void> {
    return httpRequest<void>(`/examinations/folders/${folderId}`, {
      method: "DELETE",
    });
  },

  getQuestionFolderStats(courseId: string): Promise<QuestionFolderStatsResponse> {
    return httpRequest<QuestionFolderStatsResponse>(
      `/examinations/courses/${courseId}/questions/folder-stats`
    );
  },

  extractQuestionsFromText(
    courseId: string,
    text: string,
    filename = "document.txt"
  ): Promise<ExtractionPreviewResponse> {
    return httpRequest<ExtractionPreviewResponse>(
      `/examinations/courses/${courseId}/extract-text`,
      { method: "POST", body: { text, filename } }
    );
  },

  extractQuestionsFromUpload(
    courseId: string,
    file: File
  ): Promise<ExtractionPreviewResponse> {
    const formData = new FormData();
    formData.append("file", file);
    return httpRequest<ExtractionPreviewResponse>(
      `/examinations/courses/${courseId}/extract-upload`,
      { method: "POST", formData }
    );
  },

  batchSaveQuestions(
    courseId: string,
    payload: ExtractionBatchSaveRequest
  ): Promise<QuestionResponse[]> {
    return httpRequest<QuestionResponse[]>(
      `/examinations/courses/${courseId}/batch-save-questions`,
      { method: "POST", body: payload }
    );
  },
};
