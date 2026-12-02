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
import { Network, Plus, ShieldAlert, Sliders, Trash2 } from "lucide-react";
import type { IpWhitelistEntry, RateLimitConfig } from "../../../types/gateway";
import { Badge } from "../../../components/ui/Badge";

interface GatewayRateLimitPanelProps {
  rateLimits: RateLimitConfig | null;
  whitelists: IpWhitelistEntry[];
  onOpenRateLimitModal: () => void;
  onOpenAddWhitelistModal: () => void;
  onDeleteWhitelist: (entry: IpWhitelistEntry) => void;
}

export const GatewayRateLimitPanel: React.FC<GatewayRateLimitPanelProps> = ({
  rateLimits,
  whitelists,
  onOpenRateLimitModal,
  onOpenAddWhitelistModal,
  onDeleteWhitelist,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Sliders className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Chính sách Giới hạn Lưu lượng (Rate Limit)</h3>
            </div>
            <Badge variant={rateLimits?.exam_mode_enabled ? "primary" : "neutral"}>
              {rateLimits?.exam_mode_enabled ? "ĐANG BẬT CHẾ ĐỘ THI" : "CHẾ ĐỘ TIÊU CHUẨN"}
            </Badge>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
              <div>
                <p className="text-xs font-semibold text-slate-800">Giới hạn thành viên thông thường</p>
                <p className="text-[11px] text-slate-500">Lưu lượng chuẩn cho Sinh viên & Giảng viên</p>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900">
                {rateLimits?.standard_rpm || 120} req/phút
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-blue-50/60 border border-blue-100 rounded-xl">
              <div>
                <p className="text-xs font-semibold text-blue-900">Giới hạn ưu tiên phòng thi (BR-GATEWAY-01)</p>
                <p className="text-[11px] text-blue-700">Ưu tiên băng thông tự động lưu bài (&gt;= 300 req/phút)</p>
              </div>
              <span className="font-mono text-sm font-bold text-blue-900">
                {rateLimits?.exam_rpm || 300} req/phút
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
              <div>
                <p className="text-xs font-semibold text-slate-800">Thời gian chặn IP bất thường</p>
                <p className="text-[11px] text-slate-500">Thời gian tạm khóa khi phát hiện spam</p>
              </div>
              <span className="font-mono text-sm font-bold text-slate-900">
                {rateLimits?.ip_block_duration_minutes || 5} phút
              </span>
            </div>
          </div>
        </div>

        <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Đồng bộ gần nhất: {rateLimits ? new Date(rateLimits.updated_at).toLocaleTimeString("vi-VN") : "Vừa xong"}
          </span>
          <button
            type="button"
            onClick={onOpenRateLimitModal}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            Chỉnh sửa chính sách &rarr;
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Network className="w-5 h-5 text-blue-600" />
              <h3 className="font-bold text-slate-900 text-sm">Dải mạng phòng thi (CIDR Whitelist)</h3>
            </div>
            <button
              type="button"
              onClick={onOpenAddWhitelistModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Thêm dải mạng
            </button>
          </div>

          <div className="mt-4">
            {whitelists.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">
                Chưa có dải mạng phòng thi nào được cấu hình.
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {whitelists.map((item) => (
                  <div
                    key={item.cidr}
                    className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100 rounded-xl transition-colors"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900">{item.cidr}</p>
                      <p className="text-[11px] text-slate-500">{item.description || "Dải mạng phòng thi"}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="success">Đang bật</Badge>
                      <button
                        type="button"
                        onClick={() => onDeleteWhitelist(item)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Xóa dải mạng"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="pt-4 mt-4 border-t border-slate-100 text-xs text-slate-500 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 flex-shrink-0" />
          <span>Lưu lượng ngoài danh sách gửi tới /examination sẽ bị từ chối với HTTP 403 Forbidden.</span>
        </div>
      </div>
    </div>
  );
};
