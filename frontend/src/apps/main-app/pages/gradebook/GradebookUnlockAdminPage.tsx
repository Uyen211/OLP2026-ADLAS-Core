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

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, LockOpen, RefreshCw, X } from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import {
  gradebookService,
  type GradebookUnlockRequest,
} from "../../../../services/gradebookService";
import { FrostedPageHeader } from "../../../../components/layouts";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  GlassSurfaceCard,
  LoadingState,
  Modal,
  Textarea,
} from "../../../../components/ui";

export const GradebookUnlockAdminPage: React.FC = () => {
  const [items, setItems] = useState<GradebookUnlockRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<{
    item: GradebookUnlockRequest;
    decision: "APPROVE" | "REJECT";
  } | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await gradebookService.listPendingUnlockRequests());
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Không thể tải danh sách yêu cầu mở khóa."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async () => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      await gradebookService.decideUnlockRequest(
        selected.item.id,
        selected.decision,
        reason.trim()
      );
      setSelected(null);
      setReason("");
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Không xử lý được yêu cầu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Yêu cầu mở khóa sổ điểm khẩn cấp"
        description="Phê duyệt có lý do và lưu vết kiểm toán; người gửi không thể tự duyệt. Chấp thuận mở quyền ghi tối đa 24 giờ."
        badge={<Badge variant="amber">T2-P-M5-05</Badge>}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
          >
            Tải lại
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingState label="Đang tải danh sách yêu cầu mở khóa…" rows={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<LockOpen className="w-6 h-6 text-[#0284C7]" />}
          title="Không có yêu cầu đang chờ"
          description="Hiện chưa có giảng viên nào gửi yêu cầu mở khóa sổ điểm khẩn cấp."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <GlassSurfaceCard key={item.id} variant="glass" padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
                    <span>
                      Môn học:{" "}
                      <code className="px-1.5 py-0.5 rounded-[6px] bg-[#E0F2FE]/80 font-mono text-[#0369A1]">
                        {item.course_id}
                      </code>
                    </span>
                    <span>•</span>
                    <span>
                      Người yêu cầu:{" "}
                      <code className="px-1.5 py-0.5 rounded-[6px] bg-[#F1F5F9] font-mono text-[#0F172A]">
                        {item.requester_id}
                      </code>
                    </span>
                    <span>•</span>
                    <span className="tabular-nums font-mono">
                      {new Date(item.created_at).toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    Mã công văn / Quyết định: {item.reference_code}
                  </p>
                  <p className="text-sm text-[#334155] whitespace-pre-wrap leading-relaxed">
                    {item.request_reason}
                  </p>
                </div>

                <Link
                  to={`/courses/${item.course_id}/gradebook`}
                  className="text-xs font-semibold text-[#0284C7] hover:text-[#0369A1] underline shrink-0"
                >
                  Mở Sổ điểm môn học
                </Link>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[rgba(15,23,42,0.08)]">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<X className="w-4 h-4 text-[#C83246]" />}
                  onClick={() => {
                    setReason("");
                    setSelected({ item, decision: "REJECT" });
                  }}
                >
                  Từ chối...
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Check className="w-4 h-4" />}
                  onClick={() => {
                    setReason("");
                    setSelected({ item, decision: "APPROVE" });
                  }}
                >
                  Phê duyệt (24 giờ)...
                </Button>
              </div>
            </GlassSurfaceCard>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Xử lý yêu cầu mở khóa sổ điểm"
        subtitle={`Công văn: ${selected?.item.reference_code ?? ""}`}
        strict
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)} disabled={saving}>
              Hủy bỏ
            </Button>
            <Button
              variant={selected?.decision === "APPROVE" ? "primary" : "danger"}
              loading={saving}
              disabled={reason.trim().length < 30 || saving}
              onClick={() => void decide()}
            >
              {selected?.decision === "APPROVE"
                ? "Phê duyệt mở khóa 24 giờ"
                : "Xác nhận từ chối"}
            </Button>
          </>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#475569]">Quyết định xử lý</span>
              <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Quyết định mở khóa">
                {(
                  [
                    { value: "APPROVE", label: "Phê duyệt (24 giờ)" },
                    { value: "REJECT", label: "Từ chối yêu cầu" },
                  ] as const
                ).map((opt) => {
                  const checked = selected.decision === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center gap-2 p-3 rounded-[12px] border text-xs font-semibold cursor-pointer transition-all ${
                        checked
                          ? opt.value === "APPROVE"
                            ? "border-[#0284C7] bg-[#E0F2FE]/70 text-[#0369A1]"
                            : "border-[#C83246] bg-[#FFF1F2] text-[#9F1239]"
                          : "border-[rgba(15,23,42,0.12)] bg-white text-[#475569]"
                      }`}
                    >
                      <input
                        type="radio"
                        name="unlock-decision"
                        checked={checked}
                        onChange={() =>
                          setSelected({ ...selected, decision: opt.value })
                        }
                        className="h-3.5 w-3.5"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <Textarea
              label="Lý do / nội dung quyết định (tối thiểu 30 ký tự)"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              minLength={30}
              maxLength={4000}
              rows={5}
              placeholder="Nhập rõ căn cứ phê duyệt hoặc lý do từ chối…"
              hint={`Đã nhập ${reason.trim().length} / 30 ký tự tối thiểu`}
            />
          </div>
        )}
      </Modal>
    </div>
  );
};
