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

import React, { useEffect, useState } from "react";
import { Settings, Save, CheckCircle2 } from "lucide-react";
import { showToast } from "../../../../components/Toast";

interface RegistrationConfigProps {
  canEdit: boolean;
  minMembers?: number;
  maxMembers?: number;
  isOpenRegistration?: boolean;
  deadline?: string;
  notes?: string;
  onSave: (config: {
    isOpen: boolean;
    minMembers: number;
    maxMembers: number;
    deadline?: string;
    notes?: string;
  }) => Promise<void>;
}

export const RegistrationConfig: React.FC<RegistrationConfigProps> = ({
  canEdit,
  minMembers = 3,
  maxMembers = 5,
  isOpenRegistration = true,
  deadline = "",
  notes = "",
  onSave,
}) => {
  const [isOpen, setIsOpen] = useState(isOpenRegistration);
  const [minVal, setMinVal] = useState(minMembers);
  const [maxVal, setMaxVal] = useState(maxMembers);
  const [deadlineVal, setDeadlineVal] = useState(deadline);
  const [notesVal] = useState(notes);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setIsOpen(isOpenRegistration);
    setMinVal(minMembers);
    setMaxVal(maxMembers);
    setDeadlineVal(deadline);
  }, [isOpenRegistration, minMembers, maxMembers, deadline]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);
    try {
      await onSave({
        isOpen,
        minMembers: minVal,
        maxMembers: maxVal,
        deadline: deadlineVal || undefined,
        notes: notesVal || undefined,
      });
      setSavedSuccess(true);
      setIsEditing(false);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      showToast("error", "Không thể lưu cấu hình: " + (err?.message || "vui lòng thử lại sau."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-[rgba(15,34,54,0.08)] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#EAF6FA] text-[#0F2236]">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F2236]">
              Cấu Hình Đăng Ký Nhóm &amp; Đề Tài
            </h3>
            <p className="text-xs text-[#4A5F75] mt-0.5">
              Quy định số lượng thành viên tối thiểu/tối đa và thời hạn lập nhóm
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-[#0F2236]">
          <label className="flex items-center gap-2 cursor-pointer font-semibold">
            <input
              type="checkbox"
              disabled={!canEdit || !isEditing}
              checked={isOpen}
              onChange={(e) => setIsOpen(e.target.checked)}
              className="h-4 w-4 rounded border-[rgba(15,34,54,0.2)] text-[#0F2236] focus:ring-0"
            />
            <span>Mở đăng ký cho sinh viên</span>
          </label>

          <div className="flex items-center gap-2">
            <span className="font-medium text-[#4A5F75]">Tối thiểu:</span>
            <input
              type="number"
              min={1}
              max={10}
              disabled={!canEdit || !isEditing}
              value={minVal}
              onChange={(e) => setMinVal(Number(e.target.value))}
              className="w-14 rounded-[8px] border border-[rgba(15,34,54,0.2)] bg-white px-2 py-1 text-xs text-center font-mono font-bold disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-[#4A5F75]">Tối đa:</span>
            <input
              type="number"
              min={1}
              max={20}
              disabled={!canEdit || !isEditing}
              value={maxVal}
              onChange={(e) => setMaxVal(Number(e.target.value))}
              className="w-14 rounded-[8px] border border-[rgba(15,34,54,0.2)] bg-white px-2 py-1 text-xs text-center font-mono font-bold disabled:bg-slate-100"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-[#4A5F75]">Hạn đăng ký:</span>
            <input
              type="datetime-local"
              disabled={!canEdit || !isEditing}
              value={deadlineVal}
              onChange={(e) => setDeadlineVal(e.target.value)}
              className="rounded-[8px] border border-[rgba(15,34,54,0.2)] bg-white px-2.5 py-1 text-xs font-mono disabled:bg-slate-100"
            />
          </div>
        </div>

        {canEdit && (
          <div className="flex justify-end gap-2 pt-2">
            {!isEditing ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white text-[#0F2236] text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                <span>Chỉnh sửa</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMinVal(minMembers);
                    setMaxVal(maxMembers);
                    setIsOpen(isOpenRegistration);
                    setDeadlineVal(deadline);
                    setIsEditing(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[rgba(15,34,54,0.2)] bg-white text-[#4A5F75] text-xs font-semibold hover:bg-slate-50 transition-colors"
                >
                  <span>Hủy</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#0F2236] text-white text-xs font-semibold hover:bg-[#173452] transition-colors shadow-sm disabled:opacity-50"
                >
                  {savedSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                      <span>Đã lưu</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 text-[#F58B05]" />
                      <span>{saving ? "Đang lưu..." : "Lưu cấu hình"}</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </form>
    </div>
  );
};
