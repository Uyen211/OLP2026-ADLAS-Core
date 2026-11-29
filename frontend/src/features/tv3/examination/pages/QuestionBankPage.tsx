// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Sparkles, Layers, Search, Calendar } from "lucide-react";
import {
  EduBadge,
  EduButton,
  EduCard,
  EduEmptyState,
  PageHeader,
  SplitPaneWorkspace,
} from "../../../../design-system";
import { QuestionFolderTree } from "../components/QuestionFolderTree";
import { OneClickExtractorWizard } from "../components/OneClickExtractorWizard";
import { AppFooter } from "../../../../apps/main-app/layouts/AppFooter";
import { AppSidebar } from "../../../../apps/main-app/layouts/AppSidebar";
import { AppTopNav } from "../../../../apps/main-app/layouts/AppTopNav";
import { CourseSubNav } from "../../../../apps/main-app/layouts/CourseSubNav";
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
    <div className="min-h-screen bg-[#CFEAF7] text-[#0F2236] flex flex-col edu-dot-grid">
      <AppTopNav />
      <CourseSubNav courseId={courseId || ""} activeSegment="question-bank" />
      <div className="flex flex-1 min-h-0">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0 justify-between">
          <main className="w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
            <PageHeader
              breadcrumbs={[
                { label: "Môn học", href: "/courses" },
                { label: "Khảo thí & Đề thi", href: `/courses/${courseId}/exams` },
                { label: "Ngân hàng câu hỏi" },
              ]}
              title="Ngân Hàng Câu Hỏi & Trích Xuất AI 1-Click"
              description="Quản lý cấu trúc thư mục, phân loại độ khó, soạn câu hỏi trắc nghiệm nhiều đáp án/tự luận và bóc tách tự động bằng Gemini AI."
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/courses/${courseId}/exams`}>
                    <EduButton variant="sky" size="sm">
                      <Calendar className="w-4 h-4 mr-1.5" />
                      <span>Tạo đề &amp; Phòng thi</span>
                    </EduButton>
                  </Link>
                  <EduButton
                    variant="amber"
                    onClick={() => setShowExtractorWizard(true)}
                  >
                    <Sparkles className="w-4 h-4 mr-2" />
                    <span>Trích xuất AI 1-Click (Gemini)</span>
                  </EduButton>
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
                    <div className="card-sky-tint rounded-2xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-[#0f2236]">
                        <Layers className="w-4 h-4 text-[#F58B05]" />
                        <span>
                          {selectedFolderId
                            ? folders.find((f) => f.id === selectedFolderId)?.folder_name || "Thư mục"
                            : "Tất cả câu hỏi"}
                        </span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-mono font-bold text-[#0f2236] border border-[#7FBBDD]">
                          {filteredQuestions.length} câu
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#4A5F75] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="search"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Tìm câu hỏi..."
                            className="rounded-xl border border-[#7FBBDD] bg-white pl-8 pr-3 py-1.5 text-xs text-[#0F2236] focus:outline-none focus:border-[#F58B05]"
                          />
                        </div>
                        <select
                          value={filterDifficulty}
                          onChange={(e) => setFilterDifficulty(e.target.value)}
                          className="rounded-xl border border-[#7FBBDD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2236]"
                        >
                          <option value="">Tất cả độ khó</option>
                          <option value="easy">Dễ</option>
                          <option value="medium">Trung bình</option>
                          <option value="hard">Khó</option>
                        </select>
                        <select
                          value={filterType}
                          onChange={(e) => setFilterType(e.target.value)}
                          className="rounded-xl border border-[#7FBBDD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2236]"
                        >
                          <option value="">Tất cả loại câu</option>
                          <option value="MULTIPLE_CHOICE">Trắc nghiệm 1 đáp án</option>
                          <option value="MULTI_SELECT">Nhiều đáp án</option>
                          <option value="ESSAY">Tự luận</option>
                        </select>
                      </div>
                    </div>

                    {isLoading ? (
                      <div className="py-12 text-center text-sm text-[#4a5f75]">
                        Đang tải câu hỏi ngân hàng...
                      </div>
                    ) : filteredQuestions.length === 0 ? (
                      <EduEmptyState
                        title="Chưa có câu hỏi nào phù hợp"
                        description="Hãy bấm 'Trích xuất AI 1-Click (Gemini)' để bóc tách câu hỏi từ file PDF/DOCX/Văn bản, hoặc điều chỉnh bộ lọc."
                        actionLabel="Trích xuất ngay"
                        onAction={() => setShowExtractorWizard(true)}
                      />
                    ) : (
                      <div className="space-y-3">
                        {filteredQuestions.map((q, idx) => (
                          <EduCard
                            key={q.id}
                            variant="surface"
                            padding="md"
                            className="border-2 border-[rgba(127,187,221,0.45)] space-y-2.5 hover:border-[#F58B05] transition-colors"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="w-6 h-6 rounded-full bg-[#FFC22F] text-[#1A1400] text-xs font-black flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <EduBadge
                                  variant={
                                    q.difficulty === "easy"
                                      ? "correct"
                                      : q.difficulty === "hard"
                                      ? "incorrect"
                                      : "hint"
                                  }
                                  label={
                                    q.difficulty === "easy"
                                      ? "Dễ"
                                      : q.difficulty === "hard"
                                      ? "Khó"
                                      : "Trung bình"
                                  }
                                />
                                <span className="rounded-full bg-[#EAF6FA] border border-[#7FBBDD] px-2.5 py-0.5 text-[11px] font-bold text-[#0F2236]">
                                  {q.question_type === "ESSAY"
                                    ? "Tự luận"
                                    : q.question_type === "MULTI_SELECT"
                                    ? "Nhiều đáp án"
                                    : "1 đáp án"}
                                </span>
                                <span className="rounded-full bg-[#FFFBEB] border border-[#FFC22F] px-2.5 py-0.5 text-[11px] font-bold text-[#7A4100]">
                                  {q.bloom_level}
                                </span>
                                <span className="text-xs font-mono font-bold text-[#4a5f75]">
                                  {q.default_points} điểm
                                </span>
                              </div>
                            </div>

                            <p className="text-sm font-bold text-[#0f2236] pl-8">
                              {q.question_text}
                            </p>

                            {q.question_type === "ESSAY" ? (
                              <div className="pl-8">
                                <div className="rounded-xl bg-[#FFFBEB] border border-[#FFC22F]/50 p-3 text-xs text-[#7A4100]">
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
                                        ? "bg-[#ecfdf5] border-[#15803d]/40 font-bold text-[#15803d]"
                                        : "bg-[#F5FBFD] border-[rgba(15,34,54,0.08)] text-[#4a5f75]"
                                    }`}
                                  >
                                    <span className="font-black mr-1.5">{opt.key}.</span>
                                    {opt.text}
                                  </div>
                                ))}
                              </div>
                            )}
                          </EduCard>
                        ))}
                      </div>
                    )}
                  </div>
                }
              />
            )}
          </main>
          <AppFooter />
        </div>
      </div>
    </div>
  );
};
