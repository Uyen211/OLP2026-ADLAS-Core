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
import { AlertTriangle, Clock, Eye, Lock, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";

export const VivaLoadingState: React.FC<{ preparingSession: boolean }> = ({ preparingSession }) => (
  <main className="edu-dot-grid flex min-h-[70vh] items-center justify-center bg-gradient-to-br from-[#e5f5ff] via-[#f5fbfd] to-[#fff3d7] px-4 py-12" role="status" aria-live="polite">
    <section className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#b8dcee] bg-white/95 p-7 text-center shadow-xl sm:p-10">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d9f1ff] to-[#fff0c5] text-[#d87900] shadow-inner">
        <Sparkles className="h-8 w-8" aria-hidden="true" />
      </div>
      <p className="mt-5 text-xs font-bold uppercase tracking-[0.18em] text-[#9b5b00]">Phòng vấn đáp Viva</p>
      <h1 className="mt-2 font-mm-display text-2xl font-bold text-[#0F2236]">Chuẩn bị cho phần thể hiện của bạn</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[#4A5F75]">
        {preparingSession
          ? "Đang phân tích bản tóm tắt đã lưu và chuẩn bị câu hỏi theo đề tài của bạn. Câu hỏi sẽ xuất hiện khi sẵn sàng."
          : "Đang mở biên bản đã lưu và kiểm tra trạng thái phiên trước khi bắt đầu."}
      </p>
      <div className="mx-auto mt-7 h-2 max-w-sm overflow-hidden rounded-full bg-[#e5f0f5]" aria-label="Đang xử lý; không có phần trăm tiến độ">
        <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#7FBBDD] via-[#FFC22F] to-[#F58B05] motion-safe:animate-[viva-progress_1.8s_ease-in-out_infinite] motion-reduce:animate-none" />
      </div>
      <p className="mt-3 text-xs text-[#64748b]">Vui lòng giữ trang này mở. Nếu chuẩn bị quá lâu, hệ thống sẽ cho phép bạn thử lại.</p>
    </section>
  </main>
);

export const VivaErrorState: React.FC<{
  message: string;
  isHumanReview?: boolean;
  onBack: () => void;
  onRetry: () => void;
}> = ({ message, isHumanReview, onBack, onRetry }) => (
  <main className="grid min-h-[70vh] place-items-center bg-[#f7fafc] px-4 py-12">
    <section role="alert" className="w-full max-w-lg rounded-2xl border border-amber-300 bg-white p-7 text-center shadow-lg">
      <AlertTriangle className="mx-auto h-9 w-9 text-amber-600" />
      <h1 className="mt-3 font-mm-display text-xl font-bold text-[#0F2236]">
        {isHumanReview ? "Chuyển sang chấm điểm thủ công" : "Chưa thể mở phiên Viva"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
      <div className="mt-5 flex justify-center gap-3">
        <MmButton variant="ghost" onClick={onBack}>Quay về bài nộp</MmButton>
        {!isHumanReview && <MmButton variant="brand" onClick={onRetry}>Thử lại</MmButton>}
      </div>
    </section>
  </main>
);

export const VivaBriefingModal: React.FC<{
  open: boolean;
  onBack: () => void;
  onAccept: () => void;
}> = ({ open, onBack, onAccept }) => (
  <MmModal open={open} onClose={onBack} title="Quy chế phòng thi Vấn đáp Viva Sandbox" maxWidthClass="max-w-2xl">
    <div className="space-y-4 text-xs font-mm-ui text-mm-dark">
      <div className="flex items-start gap-3 rounded-xl border border-[#dbeafe] bg-[#f8fbff] p-4 text-[#1e40af]">
        <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-mm-blue-primary" />
        <div>
          <p className="text-sm font-bold text-mm-dark">Khảo thí Độc bản & Giám sát Tự động (OLP 2026)</p>
          <p className="mt-1 text-xs leading-relaxed text-[#4b5563]">
            Hệ thống AI đóng vai trò Hội đồng phản biện, đặt câu hỏi trực tiếp dựa trên chính đề tài, mã nguồn và tài liệu bài làm cụ thể mà bạn đã nộp.
          </p>
        </div>
      </div>
      <div className="space-y-2.5">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-mm-dark">Quy tắc bắt buộc trong phòng thi:</h4>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-[#e5e7eb] bg-white p-3">
            <div className="flex items-center gap-2 font-semibold text-mm-dark"><Lock className="h-4 w-4 text-mm-blue-primary" /><span>Khóa Clipboard (BR-VIVA-01)</span></div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b7280]">Mọi thao tác dán nội dung (Ctrl+V) bị vô hiệu hóa. Câu trả lời phải do thí sinh tự gõ trực tiếp.</p>
          </div>
          <div className="rounded-xl border border-[#e5e7eb] bg-white p-3">
            <div className="flex items-center gap-2 font-semibold text-mm-dark"><Eye className="h-4 w-4 text-mm-blue-primary" /><span>Giám sát chuyển cửa sổ</span></div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b7280]">Mọi hành vi chuyển tab hoặc rời phòng thi đều được ghi nhận chi tiết thời điểm vào nhật ký giám sát.</p>
          </div>
          <div className="rounded-xl border border-[#e5e7eb] bg-white p-3">
            <div className="flex items-center gap-2 font-semibold text-mm-dark"><MessageSquare className="h-4 w-4 text-mm-blue-primary" /><span>Độ dài tối thiểu (&ge; 50 từ)</span></div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b7280]">Mỗi câu trả lời cần đạt tối thiểu 50 từ để chứng minh chiều sâu tư duy và năng lực thực chất.</p>
          </div>
          <div className="rounded-xl border border-[#e5e7eb] bg-white p-3">
            <div className="flex items-center gap-2 font-semibold text-mm-dark"><Clock className="h-4 w-4 text-mm-blue-primary" /><span>Quy trình 1 chiều cố định</span></div>
            <p className="mt-1 text-[11px] leading-relaxed text-[#6b7280]">Sau khi nộp câu trả lời, hệ thống chuyển sang câu tiếp theo và không thể quay lại sửa câu trước.</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-[#f3f4f6] pt-4">
        <MmButton variant="ghost" onClick={onBack}>Quay lại</MmButton>
        <MmButton variant="brand" onClick={onAccept} className="rounded-full shadow-sm">
          <ShieldCheck className="mr-1.5 h-4 w-4" />
          Tôi đã hiểu & Bắt đầu làm bài
        </MmButton>
      </div>
    </div>
  </MmModal>
);
