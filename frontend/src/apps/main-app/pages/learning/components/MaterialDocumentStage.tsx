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

import type {
  LearningMaterial,
  MaterialCheckpoint,
  MaterialStructuredContent,
} from "../../../../../types/learning";
import { DocumentFilmstripTrack } from "../DocumentFilmstripTrack";
import { DocumentSectionsStage } from "../DocumentSectionsStage";
import { InteractiveVideoPlayer } from "../InteractiveVideoPlayer";
import { SlidePdfStage } from "../SlidePdfStage";
import { extractYoutubeId, isExternalHttpUrl } from "../hooks/useMaterialViewer";

interface Props {
  courseId: string;
  material: LearningMaterial;
  structuredContent: MaterialStructuredContent | null;
  previewUrl: string | null;
  previewMime: string;
  textPreview: string | null;
  checkpoints: MaterialCheckpoint[];
  currentPageIndex: number;
  lockedFromIndex: number | null;
  isCompleted: boolean;
  onChangePageIndex: (index: number) => void;
  onCheckpointPassed: (checkpointId: string) => void;
  onVideoReadyToComplete: () => void;
  onDownload: () => void;
}

export function MaterialDocumentStage({
  courseId,
  material,
  structuredContent,
  previewUrl,
  previewMime,
  textPreview,
  checkpoints,
  currentPageIndex,
  lockedFromIndex,
  isCompleted,
  onChangePageIndex,
  onCheckpointPassed,
  onVideoReadyToComplete,
  onDownload,
}: Props) {
  const fileUrl = material.file_url;
  if (!fileUrl) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
        Học liệu này chưa có tệp hoặc đường dẫn đính kèm.
      </div>
    );
  }

  if (isExternalHttpUrl(fileUrl)) {
    const ytId = extractYoutubeId(fileUrl);
    if (ytId) {
      return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
          <iframe
            title={material.title}
            src={`https://www.youtube.com/embed/${ytId}`}
            className="aspect-video w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      );
    }
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
        <p className="text-sm text-slate-700">Học liệu liên kết ngoài:</p>
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 inline-block rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          Mở liên kết học liệu
        </a>
      </div>
    );
  }

  if (material.material_type === "VIDEO" && previewUrl) {
    return (
      <InteractiveVideoPlayer
        courseId={courseId}
        src={previewUrl}
        storageKey={`video-pos-${material.id}`}
        checkpoints={checkpoints}
        isCompleted={isCompleted}
        onCheckpointPassed={onCheckpointPassed}
        onReadyToComplete={onVideoReadyToComplete}
      />
    );
  }

  if (
    structuredContent &&
    (structuredContent.content_kind === "PDF_PAGES" || structuredContent.content_kind === "SLIDE_DECK")
  ) {
    return (
      <div className="space-y-3">
        <SlidePdfStage
          courseId={courseId}
          materialId={material.id}
          contentKind={structuredContent.content_kind}
          items={structuredContent.items}
          currentIndex={currentPageIndex}
          lockedFromIndex={lockedFromIndex ?? undefined}
          onChangeIndex={onChangePageIndex}
        />
        <DocumentFilmstripTrack
          items={structuredContent.items}
          currentIndex={currentPageIndex}
          checkpoints={checkpoints}
          lockedFromIndex={lockedFromIndex ?? undefined}
          onSelectIndex={onChangePageIndex}
        />
      </div>
    );
  }

  if (structuredContent && structuredContent.content_kind === "DOC_SECTIONS") {
    return (
      <DocumentSectionsStage
        items={structuredContent.items}
        checkpoints={checkpoints}
        lockedFromIndex={lockedFromIndex ?? undefined}
        currentIndex={currentPageIndex}
        onSelectSection={onChangePageIndex}
      />
    );
  }

  if (textPreview !== null) {
    return (
      <pre className="max-h-[520px] overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs leading-relaxed text-slate-100">
        {textPreview}
      </pre>
    );
  }

  if (previewUrl && previewMime.includes("pdf")) {
    return (
      <iframe
        title={material.title}
        src={previewUrl}
        className="h-[540px] w-full rounded-xl border border-slate-200"
      />
    );
  }

  if (previewUrl && previewMime.startsWith("image/")) {
    return (
      <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
        <img src={previewUrl} alt={material.title} className="max-h-[520px] object-contain" />
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
      <p className="text-sm text-slate-700">
        Định dạng tệp này không hỗ trợ xem trực tiếp trên trình duyệt.
      </p>
      <button
        type="button"
        onClick={onDownload}
        className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
      >
        Tải tệp để xem
      </button>
    </div>
  );
}
