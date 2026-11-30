// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useState } from "react";
import { Settings, Save, CheckCircle2 } from "lucide-react";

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
  const [notesVal, setNotesVal] = useState(notes);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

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
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      alert("Lỗi lưu cấu hình: " + (err?.message || "Lỗi server"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-[#539189]/20 bg-white p-5 shadow-sm space-y-3"
    >
      <div className="flex items-center justify-between border-b border-[#539189]/15 pb-2.5">
        <div className="flex items-center gap-2">
          <Settings className="h-4 w-4 text-[#a15809]" />
          <h3 className="text-sm font-bold text-[#0f2236]">Cấu hình đăng ký nhóm &amp; đề tài</h3>
        </div>
        {savedSuccess && (
          <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" /> Đã lưu cấu hình
          </span>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Khi mở đăng ký, sinh viên tự lập nhóm, vào nhóm bằng mã và nhóm trưởng chọn đề tài. Bạn vẫn xếp nhóm, gán đề tài được cả khi đã đóng.
      </p>

      <div className="flex flex-wrap items-center gap-4 pt-1">
        <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
          <input
            type="checkbox"
            checked={isOpen}
            onChange={(e) => setIsOpen(e.target.checked)}
            disabled={!canEdit}
            className="h-4 w-4 rounded border-slate-300 text-[#a15809] focus:ring-[#a15809]"
          />
          <span>Mở đăng ký cho sinh viên</span>
        </label>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-600 font-medium">Tối thiểu:</label>
          <input
            type="number"
            min={1}
            max={maxVal}
            value={minVal}
            onChange={(e) => setMinVal(Number(e.target.value))}
            disabled={!canEdit}
            className="w-16 text-xs rounded-lg border border-slate-300 p-1.5 text-center focus:border-[#539189] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-600 font-medium">Tối đa:</label>
          <input
            type="number"
            min={minVal}
            max={20}
            value={maxVal}
            onChange={(e) => setMaxVal(Number(e.target.value))}
            disabled={!canEdit}
            className="w-16 text-xs rounded-lg border border-slate-300 p-1.5 text-center focus:border-[#539189] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs text-slate-600 font-medium">Hạn đăng ký:</label>
          <input
            type="datetime-local"
            value={deadlineVal}
            onChange={(e) => setDeadlineVal(e.target.value)}
            disabled={!canEdit}
            className="text-xs rounded-lg border border-slate-300 p-1.5 focus:border-[#539189] focus:outline-none"
          />
        </div>

        <div className="flex-1 min-w-[200px]">
          <input
            type="text"
            value={notesVal}
            onChange={(e) => setNotesVal(e.target.value)}
            disabled={!canEdit}
            placeholder="Ghi chú cho sinh viên..."
            className="w-full text-xs rounded-lg border border-slate-300 p-1.5 focus:border-[#539189] focus:outline-none"
          />
        </div>

        {canEdit && (
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#0f2236] text-white hover:bg-slate-800 transition-all flex items-center gap-1.5"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Đang lưu..." : "Lưu cấu hình"}</span>
          </button>
        )}
      </div>
    </form>
  );
};
