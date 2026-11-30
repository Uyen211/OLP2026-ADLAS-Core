// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useState } from "react";
import { Plus, Trash2, Calendar, Award, ChevronDown, ChevronRight } from "lucide-react";
import type { MilestoneResponse, MilestoneCreateRequest } from "../../../../types/assessment";

interface MilestoneManagerProps {
  assignmentId?: string;
  milestones: MilestoneResponse[];
  canEdit: boolean;
  onRefresh: () => void;
  onAddMilestone: (data: MilestoneCreateRequest) => Promise<void>;
  onDeleteMilestone: (milestoneId: string) => Promise<void>;
}

export const MilestoneManager: React.FC<MilestoneManagerProps> = ({
  milestones,
  canEdit,
  onRefresh,
  onAddMilestone,
  onDeleteMilestone,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [weight, setWeight] = useState(25);
  const [dueDate, setDueDate] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) return;
    setLoading(true);
    try {
      await onAddMilestone({
        title: title.trim(),
        weight_percent: weight,
        due_date: new Date(dueDate).toISOString(),
        note: description.trim() || undefined,
        sort_order: milestones.length + 1,
      });
      setTitle("");
      setWeight(25);
      setDueDate("");
      setDescription("");
      setIsAdding(false);
      onRefresh();
    } catch (err: any) {
      alert("Không thể tạo mốc tiến độ: " + (err?.message || "Lỗi server"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[rgba(15,34,54,0.12)] bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(15,34,54,0.08)] pb-4">
        <div>
          <h3 className="text-base font-bold text-[#0F2236] flex items-center gap-2">
            <span>Tiến độ &amp; Các mốc đồ án (Milestones)</span>
            <span className="rounded-full bg-[#EAF6FA] px-2.5 py-0.5 text-xs font-bold text-[#0F2236] border border-[#7FBBDD]">
              {milestones.length} mốc
            </span>
          </h3>
          <p className="text-xs text-[#4A5F75] mt-0.5">
            Mỗi mốc có trọng số điểm, hạn chót và trạng thái duyệt cho toàn bộ nhóm sinh viên.
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setIsAdding(!isAdding)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] text-xs font-semibold bg-[#0F2236] text-white hover:bg-[#173452] shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4 text-[#F58B05]" />
            <span>Thêm mốc tiến độ</span>
          </button>
        )}
      </div>

      {isAdding && (
        <form onSubmit={handleCreate} className="p-4 rounded-xl border border-[#dda547]/30 bg-[#fffdf5] space-y-3">
          <div className="font-bold text-xs text-[#a15809] uppercase tracking-wider">Thêm mốc đánh giá mới</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tên mốc tiến độ *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Mốc 1: Phân tích kiến trúc & Wireframe UI"
                className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Trọng số (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Hạn nộp mốc *</label>
              <input
                type="datetime-local"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Chỉ dẫn cho sinh viên</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Yêu cầu nộp kèm link Figma, video demo..."
                className="w-full text-xs rounded-xl border border-slate-300 p-2.5 focus:border-[#539189] focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-300 text-slate-600 hover:bg-slate-100"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-[#a15809] text-white hover:bg-[#a15809]/90"
            >
              {loading ? "Đang lưu..." : "Lưu mốc"}
            </button>
          </div>
        </form>
      )}

      {milestones.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          Chưa có mốc tiến độ nào cho đồ án này. Hãy bấm &quot;Thêm mốc tiến độ&quot; để thiết lập.
        </div>
      ) : (
        <div className="space-y-2.5">
          {milestones.map((ms) => {
            const isExpanded = expandedId === ms.id;
            return (
              <div
                key={ms.id}
                className="rounded-xl border border-slate-200 bg-white p-3.5 transition-all hover:border-[#539189]/40"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : ms.id)}
                      className="mt-0.5 text-slate-400 hover:text-slate-600"
                    >
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-[#0f2236]">
                        {ms.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-slate-400" />
                          Hạn chót: <strong>{new Date(ms.due_date).toLocaleString("vi-VN")}</strong>
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-[#a15809]">
                          <Award className="h-3 w-3" />
                          Trọng số {ms.weight_percent}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Đạt: 0
                    </span>
                    <span className="rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                      Chờ duyệt: 0
                    </span>
                    <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                      Cần sửa: 0
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      Chưa nộp: 0
                    </span>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Xóa mốc tiến độ "${ms.title}"?`)) {
                            void onDeleteMilestone(ms.id);
                          }
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 ml-1"
                        title="Xóa mốc"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isExpanded && ms.note && (
                  <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 bg-slate-50/60 p-2.5 rounded-lg">
                    <strong className="text-slate-700">Chỉ dẫn cho sinh viên:</strong> {ms.note}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
