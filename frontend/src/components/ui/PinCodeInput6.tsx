// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useRef } from "react";

export interface PinCodeInput6Props {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  error?: boolean;
  alphanumeric?: boolean;
  ariaLabel?: string;
}

export const PinCodeInput6: React.FC<PinCodeInput6Props> = ({
  value,
  onChange,
  disabled = false,
  error = false,
  alphanumeric = false,
  ariaLabel = "Nhập mã 6 ký tự",
}) => {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const chars = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const sanitize = (raw: string) =>
    alphanumeric
      ? raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
      : raw.replace(/\D/g, "");

  const updateAt = (index: number, raw: string) => {
    const clean = sanitize(raw);
    if (!clean) {
      const next = [...chars];
      next[index] = "";
      onChange(next.join(""));
      return;
    }

    if (clean.length > 1) {
      const pasted = clean.slice(0, 6);
      onChange(pasted);
      const targetIdx = Math.min(pasted.length, 5);
      inputsRef.current[targetIdx]?.focus();
      return;
    }

    const next = [...chars];
    next[index] = clean[0];
    onChange(next.join(""));
    if (index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !chars[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  return (
    <div
      className={`inline-flex items-center gap-2.5 ${error ? "animate-shake" : ""}`}
      role="group"
      aria-label={ariaLabel}
    >
      {chars.map((char, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode={alphanumeric ? "text" : "numeric"}
          maxLength={6}
          disabled={disabled}
          value={char}
          aria-label={`Ký tự thứ ${idx + 1}`}
          onChange={(e) => updateAt(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => {
            e.preventDefault();
            const text = e.clipboardData.getData("text");
            updateAt(0, text);
          }}
          className={`w-[48px] sm:w-[52px] h-[54px] sm:h-[56px] rounded-[12px] border text-center font-mono text-[22px] font-bold uppercase tabular-nums bg-white/95 text-[#0F172A] shadow-xs transition-all focus:outline-none focus:ring-2 ${
            error
              ? "border-[#C83246] focus:border-[#C83246] focus:ring-[#C83246]/25"
              : "border-[rgba(15,23,42,0.16)] focus:border-[#0284C7] focus:ring-[#0284C7]/20"
          } disabled:opacity-50 disabled:cursor-not-allowed`}
        />
      ))}
    </div>
  );
};
