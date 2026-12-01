// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Sparkles, Layers, Search, Calendar } from "lucide-react";
import { SplitPaneWorkspace } from "../../../../design-system";
import {
  AISurface,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
} from "../../../../components/ui";
import { QuestionFolderTree } from "../components/QuestionFolderTree";
import { OneClickExtractorWizard } from "../components/OneClickExtractorWizard";
import { CourseWorkspaceLayout } from "../../../../apps/main-app/layouts/CourseWorkspaceLayout";
import { examinationService } from "../../../../services/examinationService";
import type {
  QuestionBankResponse,
  QuestionFolderResponse,
  QuestionFolderStatsResponse,
  QuestionResponse,
} from "../../../../types/examination";

export const QuestionBankPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();

  const [banks, setBanks] = useState<QuestionBankResponse[]>([]);
  const [folders, setFolders] = useState<QuestionFolderResponse[]>([]);
  const [stats, setStats] = useState<QuestionFolderStatsResponse | undefined>();
  const [questions, setQuestions] = useState<QuestionResponse[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [filterDifficulty, setFilterDifficulty] = useState<string>("");
  const [filterType, setFilterType] = useState<string>("");

  const [showExtractorWizard, setShowExtractorWizard] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadAll = async () => {
    if (!courseId) return;
    setIsLoading(true);
    try {
      const [bList, fList, sData] = await Promise.all([
        examinationService.listQuestionBanks(courseId).catch(() => []),
        examinationService.listQuestionFolders(courseId).catch(() => []),
        examinationService.getQuestionFolderStats(courseId).catch(() => undefined),
      ]);
      setBanks(bList);
      setFolders(fList);
      setStats(sData);

      if (bList.length > 0) {
        const allLists = await Promise.all(
          bList.map((b) =>
            examinationService.listQuestions(courseId, { bank_id: b.id }).catch(() => [])
          )
        );
        setQuestions(allLists.flat());
      } else {
        setQuestions([]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [courseId]);

  const handleCreateFolder = async (name: string, parentId?: string | null) => {
    if (!courseId) return;
    await examinationService.createQuestionFolder(courseId, {
      folder_name: name,
      parent_folder_id: parentId,
    });
    await loadAll();
  };

  const handleDeleteFolder = async (folderId: string) => {
    await examinationService.deleteQuestionFolder(folderId);
    if (selectedFolderId === folderId) setSelectedFolderId(null);
    await loadAll();
  };

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (selectedFolderId && q.folder_id !== selectedFolderId) return false;
      if (filterDifficulty && q.difficulty !== filterDifficulty) return false;
      if (filterType && q.question_type !== filterType) return false;
      if (searchQuery.trim()) {
        const term = searchQuery.trim().toLowerCase();
        if (!q.question_text.toLowerCase().includes(term)) return false;
      }
      return true;
    });
  }, [questions, selectedFolderId, filterDifficulty, filterType, searchQuery]);

  return (
    <CourseWorkspaceLayout activeSegment="question-bank">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]">
              Ngân Hàng Câu Hỏi &amp; Trích Xuất AI
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[var(--ink-secondary)]">
              Quản lý thư mục, phân loại độ khó, soạn câu hỏi và bóc tách tự động bằng Gemini AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/courses/${courseId}/exams`}>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Calendar className="h-4 w-4" />}
              >
                Tạo đề &amp; Phòng thi
              </Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-4 w-4" />}
              onClick={() => setShowExtractorWizard(true)}
            >
              Trích xuất AI 1-Click (Gemini)
            </Button>
          </div>
        </div>

        {showExtractorWizard ? (
          <AISurface
            title="Trình trích xuất câu hỏi AI 1-Click (Gemini)"
            subtitle="Bóc tách tự động từ tài liệu PDF / DOCX / Văn bản"
            label="AI"
          >
            <OneClickExtractorWizard
              courseId={courseId || ""}
              banks={banks}
              folders={folders}
              onComplete={() => {
                setShowExtractorWizard(false);
                void loadAll();
              }}
              onCancel={() => setShowExtractorWizard(false)}
            />
          </AISurface>
        ) : (
          <SplitPaneWorkspace
            leftPane={
              <QuestionFolderTree
                folders={folders}
                selectedFolderId={selectedFolderId}
                stats={stats}
                onSelectFolder={setSelectedFolderId}
                onCreateFolder={handleCreateFolder}
                onDeleteFolder={handleDeleteFolder}
              />
            }
            rightPane={
              <div className="space-y-4">
                {/* Filter Bar */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-[var(--radius-lg)] border border-[var(--border-sky)] bg-[var(--color-sky-whisper)] p-3.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--ink-primary)]">
                    <Layers className="h-4 w-4 text-[var(--ink-solar-text)]" />
                    <span>
                      {selectedFolderId
                        ? folders.find((f) => f.id === selectedFolderId)?.folder_name || "Thư mục"
                        : "Tất cả câu hỏi"}
                    </span>
                    <Badge variant="neutral">
                      <span className="font-mono tabular-nums">
                        {filteredQuestions.length} câu
                      </span>
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm câu hỏi…"
                        className="min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-[var(--color-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-focus)]/20"
                      />
                    </div>
                    <select
                      aria-label="Lọc theo độ khó"
                      value={filterDifficulty}
                      onChange={(e) => setFilterDifficulty(e.target.value)}
                      className="min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      <option value="">Tất cả độ khó</option>
                      <option value="easy">Dễ</option>
                      <option value="medium">Trung bình</option>
                      <option value="hard">Khó</option>
                    </select>
                    <select
                      aria-label="Lọc theo loại câu hỏi"
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      <option value="">Tất cả loại câu</option>
                      <option value="MULTIPLE_CHOICE">Trắc nghiệm 1 đáp án</option>
                      <option value="MULTI_SELECT">Nhiều đáp án</option>
                      <option value="ESSAY">Tự luận</option>
                    </select>
                  </div>
                </div>

                {isLoading ? (
                  <LoadingState label="Đang tải câu hỏi ngân hàng…" rows={3} />
                ) : filteredQuestions.length === 0 ? (
                  <Card className="p-8">
                    <EmptyState
                      title="Chưa có câu hỏi nào phù hợp"
                      description="Hãy bấm “Trích xuất AI 1-Click (Gemini)” để bóc tách câu hỏi từ file PDF/DOCX/Văn bản, hoặc điều chỉnh bộ lọc."
                      action={
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<Sparkles className="h-4 w-4" />}
                          onClick={() => setShowExtractorWizard(true)}
                        >
                          Trích xuất ngay
                        </Button>
                      }
                    />
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {filteredQuestions.map((q, idx) => (
                      <Card
                        key={q.id}
                        className="space-y-2.5 transition-colors hover:border-[var(--color-cerulean)]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-sunshine)] font-mono text-xs font-bold tabular-nums text-[var(--ink-primary)]">
                              {idx + 1}
                            </span>
                            <Badge
                              variant={
                                q.difficulty === "easy"
                                  ? "success"
                                  : q.difficulty === "hard"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {q.difficulty === "easy"
                                ? "Dễ"
                                : q.difficulty === "hard"
                                  ? "Khó"
                                  : "Trung bình"}
                            </Badge>
                            <Badge variant="neutral">
                              {q.question_type === "ESSAY"
                                ? "Tự luận"
                                : q.question_type === "MULTI_SELECT"
                                  ? "Nhiều đáp án"
                                  : "1 đáp án"}
                            </Badge>
                            <Badge variant="warning">{q.bloom_level}</Badge>
                            <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink-secondary)]">
                              {q.default_points} điểm
                            </span>
                          </div>
                        </div>

                        <p className="pl-8 text-sm font-semibold text-[var(--ink-primary)]">
                          {q.question_text}
                        </p>

                        {q.question_type === "ESSAY" ? (
                          <div className="pl-8">
                            <div className="rounded-[var(--radius-md)] border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--status-warning)]">
                              <strong>Gợi ý đáp án / Thang chấm:</strong>{" "}
                              {q.explanation || "Chấm tự luận theo nội dung sinh viên trình bày."}
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 gap-2 pl-8 pt-1 text-xs sm:grid-cols-2">
                            {q.options.map((opt) => (
                              <div
                                key={opt.key}
                                className={`rounded-[var(--radius-md)] border p-2.5 ${
                                  opt.is_correct
                                    ? "border-[var(--status-success-border)] bg-[var(--status-success-bg)] font-semibold text-[var(--status-success)]"
                                    : "border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] text-[var(--ink-secondary)]"
                                }`}
                              >
                                <span className="mr-1.5 font-mono font-bold">{opt.key}.</span>
                                {opt.text}
                              </div>
                            ))}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            }
          />
        )}
      </div>
    </CourseWorkspaceLayout>
  );
};
