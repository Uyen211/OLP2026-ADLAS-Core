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
import type { GradebookPageData } from "../../../../../types/gradebook";
import { MmButton } from "../../../components/MmButton";
import { MmModal } from "../../../components/MmModal";
import { scoreText } from "../hooks/useGradebook";

interface LockGradebookModalProps {
  lockOpen: boolean;
  onCloseLock: () => void;
  lockPhrase: string;
  onChangeLockPhrase: (v: string) => void;
  onConfirmLock: () => void;
  unlockOpen: boolean;
  onCloseUnlock: () => void;
  unlockReference: string;
  onChangeUnlockReference: (v: string) => void;
  unlockReason: string;
  onChangeUnlockReason: (v: string) => void;
  onSubmitUnlock: () => void;
  data: GradebookPageData | null;
  busy: boolean;
}

export const LockGradebookModal: React.FC<LockGradebookModalProps> = ({
  lockOpen,
  onCloseLock,
  lockPhrase,
  onChangeLockPhrase,
  onConfirmLock,
  unlockOpen,
  onCloseUnlock,
  unlockReference,
  onChangeUnlockReference,
  unlockReason,
  onChangeUnlockReason,
  onSubmitUnlock,
  data,
  busy,
}) => {
  const lockScoreRows = data?.students.filter((row) => row.total_score_10 !== null) ?? [];
  const lockAverage = lockScoreRows.length
    ? lockScoreRows.reduce((sum, row) => sum + (row.total_score_10 ?? 0), 0) / lockScoreRows.length
    : null;

  return (
    <>
      <MmModal
        open={lockOpen}
        title="Khóa niêm phong sổ điểm"
        subtitle="Đây là thao tác khóa cấp môn học"
        onClose={onCloseLock}
        closeOnBackdrop={false}
        footer={
          <>
            <MmButton variant="secondary" onClick={onCloseLock}>Hủy</MmButton>
            <MmButton variant="danger" disabled={lockPhrase !== "KHOA DIEM" || busy} loading={busy} onClick={onConfirmLock}>
              Tôi xác nhận khóa sổ
            </MmButton>
          </>
        }
      >
        <div className="space-y-3 text-sm">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-slate-50 p-3">
              Tổng sinh viên
              <strong className="mt-1 block text-lg">{data?.students.length ?? 0}</strong>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              Trung bình
              <strong className="mt-1 block text-lg">{scoreText(lockAverage)} / 10</strong>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              Đạt
              <strong className="mt-1 block text-lg">
                {data?.students.filter((r) => r.letter_grade && r.letter_grade !== "F" && r.hurdle_status !== "FAILED").length ?? 0}
              </strong>
            </div>
            <div className="rounded-lg bg-rose-50 p-3">
              Chưa đạt
              <strong className="mt-1 block text-lg">
                {data?.students.filter((r) => !r.letter_grade || r.letter_grade === "F" || r.hurdle_status === "FAILED").length ?? 0}
              </strong>
            </div>
          </div>
          <p className="rounded-lg border border-rose-300 bg-rose-50 p-3 leading-6 text-rose-950">
            Sau khi khóa, các API và database guard từ chối mọi thay đổi điểm/cấu trúc. Mở lại chỉ qua yêu cầu có quyết định,
            được quản trị viên duyệt; mỗi lần mở tối đa 24 giờ.
          </p>
          <label className="block font-semibold">
            Gõ chính xác <code className="rounded bg-slate-100 px-1">KHOA DIEM</code>
            <input
              value={lockPhrase}
              onChange={(event) => onChangeLockPhrase(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-lg border border-mm-border px-3 font-normal"
              autoComplete="off"
            />
          </label>
        </div>
      </MmModal>

      <MmModal
        open={unlockOpen}
        title="Yêu cầu mở khóa khẩn cấp"
        subtitle="Sổ vẫn ở chế độ chỉ đọc cho tới khi quản trị viên phê duyệt"
        onClose={onCloseUnlock}
        closeOnBackdrop={false}
        footer={
          <>
            <MmButton variant="secondary" onClick={onCloseUnlock}>Hủy</MmButton>
            <MmButton
              variant="primary"
              loading={busy}
              disabled={unlockReference.trim().length < 3 || unlockReason.trim().length < 30 || busy}
              onClick={onSubmitUnlock}
            >
              Gửi yêu cầu
            </MmButton>
          </>
        }
      >
        <label className="block text-sm font-semibold text-[#0F2236]">
          Mã quyết định / số công văn
          <input
            value={unlockReference}
            onChange={(event) => onChangeUnlockReference(event.target.value)}
            maxLength={120}
            className="mt-1 min-h-11 w-full rounded-lg border border-mm-border px-3 font-normal"
          />
        </label>
        <label className="mt-4 block text-sm font-semibold text-[#0F2236]">
          Lý do điều chỉnh (tối thiểu 30 ký tự)
          <textarea
            value={unlockReason}
            onChange={(event) => onChangeUnlockReason(event.target.value)}
            minLength={30}
            maxLength={4000}
            rows={5}
            className="mt-1 w-full rounded-lg border border-mm-border p-3 font-normal"
          />
        </label>
      </MmModal>
    </>
  );
};
