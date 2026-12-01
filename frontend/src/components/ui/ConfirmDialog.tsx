// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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

  const keywordMatched =
    !confirmKeyword || typedKeyword.trim() === confirmKeyword;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="md"
      strict={strict}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={
              variant === "danger"
                ? "danger"
                : variant === "accent"
                ? "accent"
                : "primary"
            }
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
            <div className="w-10 h-10 rounded-[var(--radius-md)] bg-semantic-danger-bg border border-[var(--status-danger-border)] flex items-center justify-center shrink-0">
              <AlertTriangle
                className="w-5 h-5 text-semantic-danger"
                aria-hidden="true"
              />
            </div>
          )}
          <div className="text-sm text-ink-secondary leading-relaxed flex-1">
            {description}
          </div>
        </div>

        {confirmKeyword && (
          <div className="rounded-[var(--radius-lg)] border border-[var(--status-danger-border)] bg-semantic-danger-bg p-4 space-y-2.5">
            <p className="text-xs font-semibold text-semantic-danger">
              Để xác nhận thao tác không thể hoàn tác này, vui lòng nhập chính xác chuỗi{" "}
              <code
                className="px-1.5 py-0.5 rounded-[var(--radius-sm)] bg-canvas border border-[var(--status-danger-border)] font-mono text-semantic-danger"
                translate="no"
              >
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
