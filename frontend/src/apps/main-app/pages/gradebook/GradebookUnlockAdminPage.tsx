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

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, LockOpen, RefreshCw, X } from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import {
  gradebookService,
  type GradebookUnlockRequest,
} from "../../../../services/gradebookService";
import { PageHeader } from "../../../../components/layouts";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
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
      <PageHeader
        title="Yêu cầu mở khóa sổ điểm khẩn cấp"
        description="Phê duyệt có lý do và lưu vết kiểm toán; người gửi không thể tự duyệt. Chấp thuận mở quyền ghi tối đa 24 giờ."
        badge={<Badge variant="amber">T2-P-M5-05</Badge>}
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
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
          icon={<LockOpen className="w-6 h-6 text-[#2A6E94]" />}
          title="Không có yêu cầu đang chờ"
          description="Hiện chưa có giảng viên nào gửi yêu cầu mở khóa sổ điểm khẩn cấp."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <Card key={item.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A5F75]">
                    <span>
                      Môn học:{" "}
                      <code className="px-1.5 py-0.5 rounded bg-[#EAF6FA] font-mono text-[#0F2236]">
                        {item.course_id}
                      </code>
                    </span>
                    <span>•</span>
                    <span>
                      Người yêu cầu:{" "}
                      <code className="px-1.5 py-0.5 rounded bg-[#EAF6FA] font-mono text-[#0F2236]">
                        {item.requester_id}
                      </code>
                    </span>
                    <span>•</span>
                    <span className="tabular-nums">
                      {new Date(item.created_at).toLocaleString("vi-VN")}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-[#0F2236]">
                    Mã công văn / Quyết định: {item.reference_code}
                  </p>
                  <p className="text-sm text-[#2B4257] whitespace-pre-wrap leading-relaxed">
                    {item.request_reason}
                  </p>
                </div>

                <Link
                  to={`/courses/${item.course_id}/gradebook`}
                  className="text-xs font-semibold text-[#2A6E94] hover:text-[#0F2236] underline shrink-0"
                >
                  Mở Sổ điểm môn học
                </Link>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[rgba(15,34,54,0.08)]">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<X className="w-4 h-4" />}
                  onClick={() => {
                    setReason("");
                    setSelected({ item, decision: "REJECT" });
                  }}
                >
                  Từ chối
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
                  Phê duyệt (24 giờ)
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={
          selected?.decision === "APPROVE"
            ? "Phê duyệt mở khóa sổ điểm"
            : "Từ chối yêu cầu mở khóa"
        }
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
      </Modal>
    </div>
  );
};
