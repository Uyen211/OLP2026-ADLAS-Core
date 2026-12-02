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
import { ArrowDownToLine, ChevronRight, FileCode2, FileText, FolderOpen } from "lucide-react";
import { clsx } from "clsx";
import type { SubmissionArtifactFilePreview, SubmissionArtifactItem, SubmissionReviewDetailResponse } from "../../../../../types/assessment";
import type { TreeNode } from "../hooks/useSpeedGrader";

const TreeItem: React.FC<{
  node: TreeNode;
  depth: number;
  selectedPath: string;
  onSelect: (path: string) => void;
}> = ({ node, depth, selectedPath, onSelect }) => (
  <>
    <button
      type="button"
      onClick={() => !node.isDir && onSelect(node.path)}
      disabled={node.isDir}
      className={clsx(
        "flex w-full items-center gap-1.5 rounded-md py-1 text-left text-[11px]",
        node.isDir ? "cursor-default font-semibold text-slate-500" : "text-slate-700 hover:bg-blue-50 hover:text-blue-800",
        selectedPath === node.path && "bg-blue-50 text-blue-800",
      )}
      style={{ paddingLeft: `${8 + depth * 14}px` }}
    >
      {node.isDir ? <FolderOpen className="h-3 w-3 shrink-0" /> : <FileCode2 className="h-3 w-3 shrink-0" />}
      <span className="truncate">{node.name}</span>
    </button>
    {node.children.map((child) => (
      <TreeItem key={child.path} node={child} depth={depth + 1} selectedPath={selectedPath} onSelect={onSelect} />
    ))}
  </>
);

export const SubmissionArtifactList: React.FC<{
  detail: SubmissionReviewDetailResponse;
  artifacts: SubmissionArtifactItem[];
  selectedArtifact: string | null;
  preview: SubmissionArtifactFilePreview | null;
  trees: Record<string, TreeNode[]>;
  onSelectArtifact: (artifact: SubmissionArtifactItem) => void;
  onSelectPath: (artifact: SubmissionArtifactItem, path: string) => void;
  onDownload: (artifact: SubmissionArtifactItem) => void;
}> = ({ detail, artifacts, selectedArtifact, preview, trees, onSelectArtifact, onSelectPath, onDownload }) => (
  <div className="space-y-2">
    {artifacts.map((artifact) => (
      <div key={artifact.id} className="overflow-hidden rounded-xl border border-slate-200">
        <button
          type="button"
          onClick={() => onSelectArtifact(artifact)}
          className={clsx(
            "flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-semibold",
            selectedArtifact === artifact.id ? "bg-blue-50 text-blue-900" : "bg-white text-slate-800 hover:bg-slate-50",
          )}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{artifact.original_name || "Tệp bài nộp"}</span>
          <span className="text-[10px] text-slate-500">
            {artifact.size_bytes ? `${(artifact.size_bytes / 1024).toFixed(0)} KB` : artifact.artifact_type}
          </span>
        </button>
        {artifact.artifact_type !== "GIT_SNAPSHOT" && artifact.artifact_type !== "LINK" && artifact.paths.length > 0 && (
          <div className="max-h-64 overflow-auto border-t border-slate-100 p-2">
            {(trees[artifact.id] || []).map((node) => (
              <TreeItem
                key={node.path}
                node={node}
                depth={0}
                selectedPath={preview?.path || ""}
                onSelect={(path) => onSelectPath(artifact, path)}
              />
            ))}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
          {artifact.artifact_type === "GIT_SNAPSHOT" || artifact.artifact_type === "LINK" ? (
            <span className="text-[10px] text-slate-500">Liên kết bài nộp</span>
          ) : (
            <span className="truncate text-[10px] text-slate-500">
              {artifact.sha256_checksum ? `SHA-256 ${artifact.sha256_checksum.slice(0, 12)}` : "Tệp đã lưu theo phiên bản nộp"}
            </span>
          )}
          {artifact.artifact_type === "GIT_SNAPSHOT" || artifact.artifact_type === "LINK" ? (
            artifact.source_url && (
              <a href={artifact.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline">
                Mở liên kết<ChevronRight className="h-3.5 w-3.5" />
              </a>
            )
          ) : (
            <button type="button" className="inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline" onClick={() => onDownload(artifact)}>
              <ArrowDownToLine className="h-3.5 w-3.5" />Tải gốc
            </button>
          )}
        </div>
      </div>
    ))}
    {artifacts.length === 0 && (
      <div className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500">
        Không có artifact lưu trữ được để xem.{" "}
        {detail.file_url?.startsWith("http") && (
          <a href={detail.file_url} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline">
            Mở liên kết bài nộp
          </a>
        )}
      </div>
    )}
  </div>
);
