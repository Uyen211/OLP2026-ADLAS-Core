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
import { AlertTriangle } from "lucide-react";
import type { VivaViolationLog } from "../../../../../types/assessment";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";

export const VivaViolationBanner: React.FC<{
  visible: boolean;
  lastBlurTimestamp: string;
  onDismiss: () => void;
}> = ({ visible, lastBlurTimestamp, onDismiss }) => {
  if (!visible) return null;
  return (
    <div role="alert" aria-live="assertive" className="mb-6 flex items-start justify-between rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-amber-900 shadow-xs motion-reduce:animate-none">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-600" />
        <div>
          <p className="text-xs font-bold">Cảnh báo: Rời cửa sổ làm bài đã được ghi lại!</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-amber-800">
            Hệ thống vừa ghi nhận sự kiện chuyển tab/ứng dụng{lastBlurTimestamp ? ` lúc ${lastBlurTimestamp}` : ""}. Bạn có thể bấm nút &quot;Chi tiết vi phạm&quot; ở góc trên để xem toàn bộ lịch sử.
          </p>
        </div>
      </div>
      <button type="button" onClick={onDismiss} className="ml-4 flex-shrink-0 text-xs font-medium text-amber-900 hover:underline">
        Đã hiểu
      </button>
    </div>
  );
};

export const VivaViolationsModal: React.FC<{
  open: boolean;
  logs: VivaViolationLog[];
  onClose: () => void;
}> = ({ open, logs, onClose }) => (
  <MmModal open={open} onClose={onClose} title="Nhật ký giám sát an ninh phòng thi" maxWidthClass="max-w-lg">
    <div className="space-y-4 font-mm-ui text-xs text-mm-dark">
      <p className="leading-relaxed text-[#6b7280]">
        Hệ thống tự động lưu vết toàn bộ các sự kiện vi phạm an ninh phòng thi. Danh sách này được gửi kèm biên bản nộp bài để hội đồng khảo thí đối soát.
      </p>
      <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-[#e5e7eb] bg-[#fafbfc] p-3">
        {logs.length > 0 ? (
          logs.map((log, index) => (
            <div key={index} className="rounded-lg border border-[#e5e7eb] bg-white p-2.5 text-xs shadow-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-rose-700">
                  {log.type === "PASTE_ATTEMPT" ? "Thao tác dán nội dung (Paste Lock)" : log.type === "WINDOW_BLUR" ? "Rời cửa sổ làm bài (Window Blur)" : log.type}
                </span>
                <span className="font-mm-mono text-[10px] text-[#9ca3af]">
                  {new Date(log.timestamp).toLocaleTimeString("vi-VN")}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-[#6b7280]">
                {log.type === "PASTE_ATTEMPT"
                  ? "Cố gắng dán dữ liệu từ Clipboard vào khung trả lời."
                  : "Trình duyệt bị mất tiêu điểm (chuyển sang tab hoặc phần mềm khác)."}
              </p>
            </div>
          ))
        ) : (
          <p className="py-4 text-center text-xs text-[#9ca3af]">Chưa có vi phạm nào được ghi nhận.</p>
        )}
      </div>
      <div className="flex justify-end pt-2">
        <MmButton variant="secondary" size="sm" onClick={onClose}>Đóng</MmButton>
      </div>
    </div>
  </MmModal>
);
