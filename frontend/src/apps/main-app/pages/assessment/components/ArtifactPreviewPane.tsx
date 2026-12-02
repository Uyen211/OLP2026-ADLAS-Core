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

import React from "react";
import { ArrowDownToLine, FileCode2, LoaderCircle } from "lucide-react";
import type { SubmissionArtifactFilePreview, SubmissionArtifactItem } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";

export const ArtifactPreviewPane: React.FC<{
  preview: SubmissionArtifactFilePreview | null;
  activeArtifact?: SubmissionArtifactItem;
  fileLoading: boolean;
  onDownload: (artifact: SubmissionArtifactItem) => void;
}> = ({ preview, activeArtifact, fileLoading, onDownload }) => {
  const hasText = preview?.content !== null && preview?.content !== undefined;
  const cannotPreview = activeArtifact && !activeArtifact.can_preview && activeArtifact.artifact_type !== "GIT_SNAPSHOT" && activeArtifact.artifact_type !== "LINK";

  return (
    <div className="mt-3 min-h-52 overflow-hidden rounded-xl border border-slate-200 bg-[#0f172a]">
      <div className="flex items-center justify-between border-b border-slate-700 px-3 py-2 text-[10px] text-slate-300">
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          <FileCode2 className="h-3.5 w-3.5" />
          {preview?.path || "Chọn file văn bản để xem trước"}
        </span>
        {fileLoading && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
      </div>
      {preview?.content_base64 ? (
        <iframe
          title={`Xem trước ${preview.path}`}
          className="h-[520px] w-full bg-white"
          src={`data:${preview.media_type};base64,${preview.content_base64}`}
        />
      ) : hasText ? (
        <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap bg-white p-4 text-xs leading-relaxed text-slate-800">
          <code>{preview.content || "(Tệp rỗng)"}</code>
        </pre>
      ) : cannotPreview && activeArtifact ? (
        <div className="flex flex-col items-start gap-3 bg-slate-900 p-5 text-xs text-slate-300">
          <p>Định dạng hoặc kích thước tệp ({activeArtifact.original_name || "artifact"}) không hỗ trợ xem trước trực tiếp.</p>
          <MmButton variant="secondary" size="sm" onClick={() => onDownload(activeArtifact)}>
            <ArrowDownToLine className="h-3.5 w-3.5" />Tải tệp gốc về máy
          </MmButton>
        </div>
      ) : (
        <p className="p-5 text-xs text-slate-400">Chọn PDF, DOCX, ảnh hoặc tệp văn bản để xem trước. Tệp không hỗ trợ vẫn có thể tải về.</p>
      )}
    </div>
  );
};
