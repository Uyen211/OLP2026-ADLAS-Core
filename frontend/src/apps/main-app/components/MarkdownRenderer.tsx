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

import React from "react";

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = "" }) => {
  if (!content) return null;

  const renderInline = (text: string): React.ReactNode[] => {
    const tokens = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
    const rendered: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let key = 0;
    while ((match = tokens.exec(text)) !== null) {
      if (match.index > lastIndex) rendered.push(text.slice(lastIndex, match.index));
      const token = match[0];
      if (token.startsWith("`")) {
        rendered.push(<code key={key++} className="rounded border border-gray-200 bg-gray-100 px-1.5 py-0.5 font-mm-mono text-xs text-mm-dark">{token.slice(1, -1)}</code>);
      } else if (token.startsWith("**")) {
        rendered.push(<strong key={key++} className="font-semibold text-mm-dark">{token.slice(2, -2)}</strong>);
      } else {
        rendered.push(<em key={key++}>{token.slice(1, -1)}</em>);
      }
      lastIndex = match.index + token.length;
    }
    if (lastIndex < text.length) rendered.push(text.slice(lastIndex));
    return rendered;
  };

  const lines = content.split("\n");
  const renderedElements: React.ReactNode[] = [];
  let currentList: { type: "ul" | "ol"; items: string[] } | null = null;
  let elementKey = 0;

  const flushList = () => {
    if (!currentList) return;
    const ListTag = currentList.type;
    renderedElements.push(
      <ListTag
        key={`list-${elementKey++}`}
        className={ListTag === "ul" ? "list-disc pl-5 space-y-1 my-3 text-sm text-[#374151]" : "list-decimal pl-5 space-y-1 my-3 text-sm text-[#374151]"}
      >
          {currentList.items.map((item, idx) => (
          <li key={idx}>{renderInline(item)}</li>
        ))}
      </ListTag>
    );
    currentList = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      flushList();
      continue;
    }

    // Check headings
    if (line.startsWith("### ")) {
      flushList();
      renderedElements.push(
        <h3 key={`h3-${elementKey++}`} className="font-mm-display text-base font-semibold text-mm-dark mt-5 mb-2">
          {line.replace("### ", "")}
        </h3>
      );
      continue;
    }

    if (line.startsWith("## ")) {
      flushList();
      renderedElements.push(
        <h2 key={`h2-${elementKey++}`} className="font-mm-display text-lg font-bold text-mm-dark mt-6 mb-2.5 pb-1 border-b border-gray-100">
          {line.replace("## ", "")}
        </h2>
      );
      continue;
    }

    if (line.startsWith("# ")) {
      flushList();
      renderedElements.push(
        <h1 key={`h1-${elementKey++}`} className="font-mm-display text-xl font-bold text-mm-dark mt-6 mb-3">
          {line.replace("# ", "")}
        </h1>
      );
      continue;
    }

    // Check unordered list
    if (line.startsWith("- ") || line.startsWith("* ")) {
      const itemText = line.substring(2).trim();
      if (!currentList || currentList.type !== "ul") {
        flushList();
        currentList = { type: "ul", items: [itemText] };
      } else {
        currentList.items.push(itemText);
      }
      continue;
    }

    // Check ordered list
    const numMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (numMatch) {
      const itemText = numMatch[2].trim();
      if (!currentList || currentList.type !== "ol") {
        flushList();
        currentList = { type: "ol", items: [itemText] };
      } else {
        currentList.items.push(itemText);
      }
      continue;
    }

    // Regular paragraph
    flushList();
    renderedElements.push(
        <p
        key={`p-${elementKey++}`}
        className="my-2.5 text-sm leading-relaxed text-[#374151]"
      >
        {renderInline(line)}
      </p>
    );
  }

  flushList();

  return <div className={`font-mm-ui ${className}`}>{renderedElements}</div>;
};
