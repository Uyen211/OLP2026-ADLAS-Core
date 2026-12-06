// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Sparkles, Layers, Search, Calendar } from "lucide-react";
import { QuestionFolderTree } from "./components/QuestionFolderTree";
import { OneClickExtractorWizard } from "./components/OneClickExtractorWizard";
import { QuestionPaginationBar, QUESTIONS_PER_PAGE } from "./components/QuestionPaginationBar";
import { Badge, Button, EmptyState, GlassSurfaceCard, LoadingState } from "../../../../components/ui";
import { FrostedPageHeader } from "../../../../components/layouts";
import { CourseWorkspaceLayout } from "../../layouts/CourseWorkspaceLayout";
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
  const [page, setPage] = useState<number>(1);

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
            examinationService.listQuestions(courseId, { bankId: b.id }).catch(() => [])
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
      if (filterDifficulty && (q.difficulty || "").toUpperCase() !== filterDifficulty) return false;
      if (filterType && q.question_type !== filterType) return false;
      if (searchQuery.trim()) {
        const term = searchQuery.trim().toLowerCase();
        if (!q.question_text.toLowerCase().includes(term)) return false;
      }
      return true;
    });
  }, [questions, selectedFolderId, filterDifficulty, filterType, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [selectedFolderId, filterDifficulty, filterType, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / QUESTIONS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageStart = (safePage - 1) * QUESTIONS_PER_PAGE;
  const pagedQuestions = filteredQuestions.slice(pageStart, pageStart + QUESTIONS_PER_PAGE);
  const leftQuestions = pagedQuestions.slice(0, 5);
  const rightQuestions = pagedQuestions.slice(5, 10);

  const renderQuestionCard = (q: QuestionResponse, idx: number) => (
    <GlassSurfaceCard
      key={q.id}
      variant="glass"
      padding="md"
      className="space-y-2.5 hover:border-[#7DD3FC] transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-6 h-6 rounded-full bg-sky-100 border border-sky-200 text-[#0284C7] text-xs font-bold flex items-center justify-center tabular-nums">
            {idx + 1}
          </span>
          <Badge
            variant={
              (q.difficulty || "").toUpperCase() === "EASY"
                ? "success"
                : (q.difficulty || "").toUpperCase() === "HARD"
                ? "danger"
                : "warning"
            }
          >
            {(q.difficulty || "").toUpperCase() === "EASY"
              ? "Dễ"
              : (q.difficulty || "").toUpperCase() === "HARD"
              ? "Khó"
              : "Trung bình"}
          </Badge>
          <Badge variant="info">
            {q.question_type === "ESSAY"
              ? "Tự luận"
              : q.question_type === "MULTI_SELECT"
              ? "Nhiều đáp án"
              : "1 đáp án"}
          </Badge>
          <Badge variant="neutral">{q.bloom_level}</Badge>
          <span className="text-xs font-mono font-semibold text-[#64748B] tabular-nums">
            {q.default_points} điểm
          </span>
        </div>
      </div>

      <p className="text-sm font-semibold text-[#0F172A] pl-8">
        {q.question_text}
      </p>

      {q.question_type === "ESSAY" ? (
        <div className="pl-8">
          <div className="rounded-xl bg-amber-50/90 border border-amber-200 p-3 text-xs text-amber-900">
            <strong>Gợi ý đáp án / Thang chấm:</strong>{" "}
            {q.explanation || "Chấm tự luận theo nội dung sinh viên trình bày."}
          </div>
        </div>
      ) : (
        <div className="pl-8 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
          {q.options.map((opt) => (
            <div
              key={opt.key}
              className={`p-2.5 rounded-xl border ${
                opt.is_correct
                  ? "bg-emerald-50 border-emerald-300 font-semibold text-emerald-800"
                  : "bg-white/75 border-slate-200 text-[#475569]"
              }`}
            >
              <span className="font-bold mr-1.5">{opt.key}.</span>
              {opt.text}
            </div>
          ))}
        </div>
      )}
    </GlassSurfaceCard>
  );

  return (
    <CourseWorkspaceLayout activeSegment="question-bank">
      <div className="space-y-6">
        <FrostedPageHeader
          title="Ngân hàng câu hỏi & Tạo câu hỏi bằng AI"
          description="Quản lý thư mục câu hỏi theo chương, lọc độ khó và bóc tách tự động câu hỏi từ tài liệu Word/PDF."
          actions={
            <div className="flex flex-wrap items-center gap-2.5">
              <Link to={`/courses/${courseId}/exams`}>
                <Button variant="outline" size="sm" leftIcon={<Calendar className="w-4 h-4 text-[#0284C7]" />}>
                  Tạo đề &amp; Phòng thi
                </Button>
              </Link>
              <span data-tour="qbank-ai-btn">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowExtractorWizard(true)}
                leftIcon={<Sparkles className="w-4 h-4" />}
              >
                Tạo câu hỏi bằng AI…
              </Button>
              </span>
            </div>
          }
        />

            {showExtractorWizard ? (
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
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-5 items-start">
                <aside className="lg:sticky lg:top-20" data-tour="qbank-folders">
                  <QuestionFolderTree
                    folders={folders}
                    selectedFolderId={selectedFolderId}
                    stats={stats}
                    onSelectFolder={setSelectedFolderId}
                    onCreateFolder={handleCreateFolder}
                    onDeleteFolder={handleDeleteFolder}
                  />
                </aside>
                <div className="min-w-0 space-y-4">
                    {/* Filter Bar */}
                    <div data-tour="qbank-filters">
                    <GlassSurfaceCard variant="glass" padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                        <Layers className="w-4 h-4 text-[#0284C7]" />
                        <span>
                          {selectedFolderId
                            ? folders.find((f) => f.id === selectedFolderId)?.folder_name || "Thư mục"
                            : "Tất cả câu hỏi"}
                        </span>
                        <Badge variant="info" className="tabular-nums">
                          {filteredQuestions.length} câu
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm câu hỏi…"
                            className="h-9 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white/90 pl-8 pr-3 text-xs text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                          />
                        </div>
                        <select
                          value={filterDifficulty}
                          onChange={(e) => setFilterDifficulty(e.target.value)}
                          className="h-9 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white/90 px-2.5 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="">Tất cả độ khó</option>
                          <option value="EASY">Dễ</option>
                          <option value="MEDIUM">Trung bình</option>
                          <option value="HARD">Khó</option>
                        </select>
                        <select
                          value={filterType}
                          onChange={(e) => setFilterType(e.target.value)}
                          className="h-9 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white/90 px-2.5 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="">Tất cả loại câu</option>
                          <option value="MULTIPLE_CHOICE">Trắc nghiệm 1 đáp án</option>
                          <option value="MULTI_SELECT">Nhiều đáp án</option>
                          <option value="ESSAY">Tự luận</option>
                        </select>
                      </div>
                    </GlassSurfaceCard>
                    </div>

                    {isLoading ? (
                      <LoadingState label="Đang tải câu hỏi ngân hàng…" rows={3} />
                    ) : filteredQuestions.length === 0 ? (
                      <EmptyState
                        title="Chưa có câu hỏi nào phù hợp"
                        description="Hãy tải lên đề thi mẫu (PDF, Word) hoặc dán văn bản để AI tự động nhận diện, phân loại và lưu vào ngân hàng câu hỏi."
                        actionLabel="Tạo câu hỏi bằng AI"
                        onAction={() => setShowExtractorWizard(true)}
                      />
                    ) : (
                      <div className="space-y-4">
                        <QuestionPaginationBar
                          page={safePage}
                          totalItems={filteredQuestions.length}
                          onPageChange={setPage}
                        />
                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                          <div className="space-y-3">
                            {leftQuestions.map((q, i) => renderQuestionCard(q, pageStart + i))}
                          </div>
                          {rightQuestions.length > 0 && (
                            <div className="space-y-3">
                              {rightQuestions.map((q, i) => renderQuestionCard(q, pageStart + 5 + i))}
                            </div>
                          )}
                        </div>
                        <QuestionPaginationBar
                          page={safePage}
                          totalItems={filteredQuestions.length}
                          onPageChange={setPage}
                        />
                      </div>
                    )}
                  </div>
                </div>
            )}
      </div>
    </CourseWorkspaceLayout>
  );
};
