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
import { Loader2, AlertCircle, ShieldAlert, RefreshCw } from "lucide-react";
import { EduButton } from "../primitives/EduButton";
import { EduEmptyState } from "../primitives/EduEmptyState";

export type RequestStateType = "idle" | "loading" | "empty" | "error" | "forbidden" | "success";

export interface RequestStateProps {
  status: RequestStateType;
  loadingMessage?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  errorMessage?: string;
  onRetry?: () => void;
  children?: React.ReactNode;
  className?: string;
}

export const RequestState: React.FC<RequestStateProps> = ({
  status,
  loadingMessage = "Đang tải dữ liệu…",
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription = "Hiện tại không có thông tin nào để hiển thị.",
  emptyAction,
  errorMessage = "Không thể tải dữ liệu vào lúc này. Vui lòng thử lại sau.",
  onRetry,
  children,
  className = "",
}) => {
  if (status === "loading") {
    return (
      <div
        className={`w-full py-16 flex flex-col items-center justify-center gap-3 text-center ${className}`}
        aria-live="polite"
        aria-busy="true"
      >
        <Loader2 className="w-8 h-8 text-[#f58b05] animate-spin" aria-hidden="true" />
        <p className="text-sm font-medium text-[#4a5f75]">{loadingMessage}</p>
      </div>
    );
  }

  if (status === "empty") {
    return (
      <EduEmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    );
  }

  if (status === "forbidden") {
    return (
      <div
        className={`w-full py-12 px-6 flex flex-col items-center justify-center text-center rounded-xl bg-[#fffbeb] border border-[#f58b05]/30 ${className}`}
        role="alert"
      >
        <div className="w-12 h-12 rounded-full bg-[#f58b05]/15 flex items-center justify-center mb-3">
          <ShieldAlert className="w-6 h-6 text-[#f58b05]" aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-[#0f2236] mb-1">Quyền truy cập bị giới hạn</h3>
        <p className="text-sm text-[#4a5f75] max-w-md mb-4">
          Tài khoản của bạn không có thẩm quyền thao tác trên tài nguyên này.
        </p>
        {onRetry && (
          <EduButton variant="secondary" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Kiểm tra lại
          </EduButton>
        )}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div
        className={`w-full py-10 px-6 flex flex-col items-center justify-center text-center rounded-xl bg-[#fef2f2] border border-[#b91c1c]/20 ${className}`}
        role="alert"
        aria-live="assertive"
      >
        <div className="w-12 h-12 rounded-full bg-[#b91c1c]/10 flex items-center justify-center mb-3">
          <AlertCircle className="w-6 h-6 text-[#b91c1c]" aria-hidden="true" />
        </div>
        <h3 className="text-base font-bold text-[#b91c1c] mb-1">Đã xảy ra sự cố</h3>
        <p className="text-sm text-[#4a5f75] max-w-md mb-4">{errorMessage}</p>
        {onRetry && (
          <EduButton variant="secondary" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Thử lại
          </EduButton>
        )}
      </div>
    );
  }

  return <>{children}</>;
};
