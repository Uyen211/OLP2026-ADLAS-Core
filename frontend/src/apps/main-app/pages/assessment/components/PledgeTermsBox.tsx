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

import React from "react";
import { Lock } from "lucide-react";
import type { PledgeTerm } from "../../../../../types/assessment";

export const DEFAULT_PLEDGE_TERMS: PledgeTerm[] = [
  {
    code: "ORIGINAL_WORK",
    text: "Tôi cam đoan bài nộp là sản phẩm do chính tôi thực hiện, không sao chép hay thuê người khác làm.",
  },
  {
    code: "AI_DISCLOSURE",
    text: "Tôi khai báo trung thực mọi công cụ trí tuệ nhân tạo đã sử dụng theo đúng chính sách của bài tập.",
  },
  {
    code: "VIVA_AND_CONSEQUENCES",
    text: "Tôi đồng ý tham gia vấn đáp xác thực và chấp nhận xử lý theo quy chế nếu vi phạm liêm chính học thuật.",
  },
];

export const PledgeTermsBox: React.FC<{ terms: PledgeTerm[] }> = ({ terms }) => (
  <section className="space-y-3 rounded-mm-card border border-mm-border bg-mm-bg p-5">
    <div className="flex items-center gap-2 border-b border-mm-divider pb-2.5">
      <Lock className="h-4 w-4 text-mm-blue-hover" />
      <h3 className="font-mm-display text-sm font-semibold text-mm-heading">
        Nội dung 3 điều khoản cam kết liêm chính học thuật
      </h3>
    </div>
    <ol className="space-y-2.5">
      {terms.map((term, index) => (
        <li key={term.code} className="flex items-start gap-3 rounded-mm-panel bg-mm-divider/35 px-3.5 py-2.5">
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mm-bg font-mm-data text-xs font-semibold text-mm-blue-deep">
            {index + 1}
          </span>
          <p className="font-mm-ui text-xs leading-relaxed text-mm-heading">{term.text}</p>
        </li>
      ))}
    </ol>
  </section>
);
