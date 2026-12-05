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

import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, FileText, Loader2, Lock, Presentation } from "lucide-react";
import { learningService } from "../../../../services/learningService";
import type { MaterialPageItem } from "../../../../types/learning";

export interface SlidePdfStageProps {
  courseId: string;
  materialId: string;
  contentKind: "PDF_PAGES" | "SLIDE_DECK";
  items: MaterialPageItem[];
  currentIndex: number;
  lockedFromIndex?: number; // Student gate: pages > lockedFromIndex are locked
  onChangeIndex: (newIndex: number) => void;
}

export const SlidePdfStage: React.FC<SlidePdfStageProps> = ({
  courseId,
  materialId,
  contentKind,
  items,
  currentIndex,
  lockedFromIndex,
  onChangeIndex,
}) => {
  const [pageImgUrl, setPageImgUrl] = useState<string | null>(null);
  const [imgLoading, setImgLoading] = useState(false);
  const pageCacheRef = useRef<Map<string, string>>(new Map());

  const currentItem = items.find((i) => i.index === currentIndex) || items[0];
  const total = items.length;
  const isCurrentLocked =
    lockedFromIndex !== undefined && currentIndex > lockedFromIndex;

  useEffect(() => {
    const cache = pageCacheRef.current;
    return () => {
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, [courseId, materialId]);

  useEffect(() => {
    if (contentKind !== "PDF_PAGES" || !currentItem || isCurrentLocked) {
      setPageImgUrl(null);
      return;
    }

    const cacheKey = `${courseId}:${materialId}:${currentItem.index}`;
    const cachedUrl = pageCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      setPageImgUrl(cachedUrl);
      setImgLoading(false);
    } else {
      let cancelled = false;
      setImgLoading(true);
      learningService
        .fetchPageImageBlob(courseId, materialId, currentItem.index)
        .then(({ blob }) => {
          if (cancelled) return;
          const objUrl = URL.createObjectURL(blob);
          pageCacheRef.current.set(cacheKey, objUrl);
          setPageImgUrl(objUrl);
        })
        .catch(() => {
          if (!cancelled) setPageImgUrl(null);
        })
        .finally(() => {
          if (!cancelled) setImgLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    const nextIdx = currentItem.index + 1;
    const nextLocked = lockedFromIndex !== undefined && nextIdx > lockedFromIndex;
    const nextKey = `${courseId}:${materialId}:${nextIdx}`;
    if (nextIdx <= total && !nextLocked && !pageCacheRef.current.has(nextKey)) {
      void learningService
        .fetchPageImageBlob(courseId, materialId, nextIdx)
        .then(({ blob }) => {
          if (!pageCacheRef.current.has(nextKey)) {
            pageCacheRef.current.set(nextKey, URL.createObjectURL(blob));
          }
        })
        .catch(() => {});
    }
  }, [courseId, materialId, contentKind, currentItem?.index, isCurrentLocked, lockedFromIndex, total]);

  if (!currentItem) {
    return (
      <div className="flex h-64 items-center justify-center rounded-[18px] border border-[rgba(2,132,199,0.16)] bg-white/80 text-sm text-[#64748B]">
        Không có trang hoặc slide nào để hiển thị.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Main Presentation / Page Viewport */}
      <div className="relative flex min-h-[420px] w-full flex-col justify-between overflow-hidden rounded-[18px] border border-[rgba(2,132,199,0.16)] bg-white/85 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.12)]">
        {/* Top Toolbar */}
        <div className="flex items-center justify-between border-b border-[rgba(2,132,199,0.12)] bg-[#F0F9FF]/80 px-4 py-2.5 text-xs text-[#0F172A]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {contentKind === "PDF_PAGES" ? (
              <FileText className="h-4 w-4 text-[#C83246]" />
            ) : (
              <Presentation className="h-4 w-4 text-[#B47B1E]" />
            )}
            <span>
              {contentKind === "PDF_PAGES" ? "Trang PDF" : "Slide"} {currentItem.index} / {total}
            </span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentItem.index <= 1}
              onClick={() => onChangeIndex(Math.max(1, currentItem.index - 1))}
              title="Trang trước"
              className="inline-flex items-center gap-1 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white px-2.5 py-1.5 font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              disabled={currentItem.index >= total}
              onClick={() => onChangeIndex(Math.min(total, currentItem.index + 1))}
              title="Trang tiếp theo"
              className="inline-flex items-center gap-1 rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white px-2.5 py-1.5 font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40"
            >
              <span>Sau</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Stage Content */}
        {isCurrentLocked ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#FFFBEB]/60 p-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B47B1E]">
              <Lock className="h-6 w-6" />
            </div>
            <h4 className="text-base font-bold text-[#0F172A]">
              Nội dung Trang/Slide {currentItem.index} đang tạm khóa
            </h4>
            <p className="max-w-md text-xs text-[#475569]">
              Hãy hoàn thành câu hỏi kiểm tra bắt buộc ở Trang/Slide {lockedFromIndex} bên phải
              để mở khóa các trang tiếp theo.
            </p>
            <button
              type="button"
              onClick={() => onChangeIndex(lockedFromIndex!)}
              className="mt-1 rounded-[10px] bg-[#0284C7] px-4 py-2 text-xs font-bold text-white hover:bg-[#0369A1]"
            >
              Quay lại Trang/Slide {lockedFromIndex}
            </button>
          </div>
        ) : contentKind === "PDF_PAGES" ? (
          <div className="flex flex-1 items-center justify-center bg-[#F1F5F9]/80 p-4">
            {imgLoading ? (
              <div className="flex items-center gap-2 py-20 text-xs font-medium text-[#475569]">
                <Loader2 className="h-5 w-5 animate-spin text-[#0284C7]" />
                <span>Đang kết xuất trang PDF...</span>
              </div>
            ) : pageImgUrl ? (
              <img
                src={pageImgUrl}
                alt={`Trang ${currentItem.index}`}
                className="max-h-[64vh] w-auto rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white object-contain shadow-[0_14px_34px_-10px_rgba(15,23,42,0.18)]"
              />
            ) : (
              <div className="w-full max-w-2xl rounded-[14px] border border-[rgba(15,23,42,0.08)] bg-white p-6 text-[#0F172A] shadow-sm">
                <h4 className="mb-2 text-sm font-bold">{currentItem.title}</h4>
                <div className="space-y-1.5 text-xs leading-relaxed text-[#334155]">
                  {currentItem.content_lines.map((ln, idx) => (
                    <p key={idx}>{ln}</p>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          /* 16:9 Academic Slide Canvas for PowerPoint */
          <div className="flex flex-1 items-center justify-center bg-[#F1F5F9]/75 p-5">
            <div className="flex aspect-video w-full max-w-3xl flex-col justify-between rounded-[16px] border border-[#BAE6FD] bg-gradient-to-br from-[#F0F9FF] via-white to-[#FEF3C7]/40 p-8 text-[#0F172A] shadow-[0_16px_40px_-14px_rgba(2,132,199,0.2)]">
              <div>
                <span className="inline-block rounded-full bg-[#E0F2FE] px-3 py-0.5 font-mono text-[11px] font-bold text-[#0369A1]">
                  SLIDE {currentItem.index}
                </span>
                <h3 className="mt-3 font-display text-xl font-bold leading-snug text-[#0F172A]">
                  {currentItem.title}
                </h3>
              </div>

              <ul className="my-auto space-y-2.5 py-3">
                {currentItem.content_lines.length > 0 ? (
                  currentItem.content_lines.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-[#334155]">
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#0284C7]" />
                      <span>{line}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-xs italic text-[#64748B]">(Slide tiêu đề / hình ảnh)</li>
                )}
              </ul>

              <div className="flex items-center justify-between border-t border-[rgba(2,132,199,0.14)] pt-2.5 text-[11px] text-[#64748B]">
                <span>ADLAS Interactive Slide Deck</span>
                <span className="font-mono font-semibold">
                  {currentItem.index} / {total}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
