// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useState } from "react";
import { Copy, Eye, EyeOff, RefreshCw, ShieldCheck } from "lucide-react";
import { mmInputClass } from "../../../components/FormField";
import { MmButton } from "../../../components/MmButton";

export const QuizPasscodeSection: React.FC<{
  hasPasscode: boolean;
  passcode: string;
  setPasscode: (v: string) => void;
  removePasscode: boolean;
  setRemovePasscode: (v: boolean) => void;
  regenerating: boolean;
  onCopy: () => void;
  onRegenerate: () => void;
}> = ({
  hasPasscode, passcode, setPasscode, removePasscode, setRemovePasscode,
  regenerating, onCopy, onRegenerate,
}) => {
  const [showPasscode, setShowPasscode] = useState(false);
  return (
  <div className="rounded-mm-panel border border-mm-border bg-mm-divider/30 p-4">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mm-ui text-sm font-medium text-mm-heading">
          Mật khẩu phòng thi (Passcode)
        </span>
        {hasPasscode && !removePasscode && (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="h-3 w-3" />
            Đã cài mật mã bảo vệ (đã mã hóa bảo mật)
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {passcode && (
          <>
            <MmButton variant="secondary" size="sm" onClick={() => setShowPasscode((v) => !v)}>
              {showPasscode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showPasscode ? "Ẩn mã" : "Xem mã"}</span>
            </MmButton>
            <MmButton variant="secondary" size="sm" onClick={onCopy}>
              <Copy className="h-3.5 w-3.5" />
              <span>Sao chép</span>
            </MmButton>
          </>
        )}
        <MmButton variant="danger" size="sm" loading={regenerating} onClick={onRegenerate}>
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Đổi Passcode khẩn cấp</span>
        </MmButton>
      </div>
    </div>
    <input
      type={showPasscode ? "text" : "password"}
      maxLength={6}
      value={passcode}
      disabled={removePasscode}
      onChange={(e) => setPasscode(e.target.value.toUpperCase())}
      placeholder={
        hasPasscode
          ? "Để trống để giữ mã cũ, hoặc nhập đúng 6 ký tự (A-Z, 0-9)..."
          : "Để trống nếu không đặt; nếu đặt phải đúng 6 ký tự (A-Z, 0-9)"
      }
      className={`${mmInputClass(false)} font-mm-mono uppercase`}
    />
    <p className="mt-1 font-mm-ui text-[11px] text-mm-text-helper">
      Quy chuẩn mật khẩu: đúng 6 chữ cái không dấu hoặc chữ số (A–Z, 0–9), không dấu cách/ký tự đặc biệt.
    </p>
    {hasPasscode && (
      <label className="mt-3 inline-flex items-center gap-2 font-mm-ui text-xs text-mm-text-secondary">
        <input
          type="checkbox"
          checked={removePasscode}
          onChange={(event) => {
            setRemovePasscode(event.target.checked);
            if (event.target.checked) setPasscode("");
          }}
          className="h-4 w-4 rounded border-mm-border text-mm-blue-primary focus:ring-mm-blue-primary/30"
        />
        Gỡ yêu cầu mật khẩu khỏi phòng thi
      </label>
    )}
    <p className="mt-1.5 font-mm-ui text-xs text-mm-text-helper">
      Khi bấm Đổi Passcode khẩn cấp, mã mới 6 ký tự sẽ hiển thị ngay bên trên và có hiệu lực tức thì.
    </p>
  </div>
  );
};
