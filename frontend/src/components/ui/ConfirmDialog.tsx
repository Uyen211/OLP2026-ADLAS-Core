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

import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Input } from "./FormField";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "primary" | "danger" | "accent";
  confirmKeyword?: string;
  loading?: boolean;
  strict?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy bỏ",
  variant = "primary",
  confirmKeyword,
  loading = false,
  strict = false,
}) => {
  const [typedKeyword, setTypedKeyword] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setTypedKeyword("");
    }
  }, [isOpen]);

  const keywordMatched = !confirmKeyword || typedKeyword.trim() === confirmKeyword;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="md"
      strict={strict}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === "danger" ? "danger" : variant === "accent" ? "accent" : "primary"}
            onClick={onConfirm}
            loading={loading}
            disabled={!keywordMatched}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          {variant === "danger" && (
            <div className="w-10 h-10 rounded-[10px] bg-[#FEF2F2] border border-[rgba(185,28,28,0.28)] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
            </div>
          )}
          <div className="text-sm text-[#2B4257] leading-relaxed flex-1">{description}</div>
        </div>

        {confirmKeyword && (
          <div className="rounded-[12px] border border-[rgba(185,28,28,0.28)] bg-[#FEF2F2] p-4 space-y-2.5">
            <p className="text-xs font-semibold text-[#991B1B]">
              Để xác nhận thao tác không thể hoàn tác này, vui lòng nhập chính xác chuỗi{" "}
              <code className="px-1.5 py-0.5 rounded bg-white border border-[#B91C1C]/30 font-mono text-[#B91C1C]">
                {confirmKeyword}
              </code>{" "}
              vào ô bên dưới:
            </p>
            <Input
              value={typedKeyword}
              onChange={(e) => setTypedKeyword(e.target.value)}
              placeholder={`Nhập ${confirmKeyword}`}
              className="font-mono"
              autoComplete="off"
            />
          </div>
        )}
      </div>
    </Modal>
  );
};
