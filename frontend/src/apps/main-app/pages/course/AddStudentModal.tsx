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
import { AlertCircle, UserPlus } from "lucide-react";
import { courseService } from "../../../../services/courseService";
import { ApiError } from "../../../../services/httpClient";
import type { RosterItemResponse } from "../../../../types/course";
import { Button, Input, Modal } from "../../../../components/ui";
import { showToast } from "../../components/Toast";

export interface AddStudentModalProps {
  open: boolean;
  courseId: string;
  onClose: () => void;
  onAdded: (student: RosterItemResponse) => void;
}

export const AddStudentModal: React.FC<AddStudentModalProps> = ({
  open,
  courseId,
  onClose,
  onAdded,
}) => {
  const [userCode, setUserCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setUserCode("");
    setFullName("");
    setEmail("");
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!userCode.trim() || !fullName.trim() || !email.trim()) {
      setError("Vui lòng nhập đầy đủ MSSV, Họ và tên và Email.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const added = await courseService.addSingleStudent(courseId, {
        user_code: userCode.trim(),
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
      });
      showToast("success", `Đã thêm sinh viên ${added.full_name} vào lớp học.`);
      reset();
      onAdded(added);
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể thêm sinh viên vào lớp. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={open}
      title="Thêm sinh viên vào lớp"
      subtitle="Hệ thống sẽ tự động tạo tài khoản nếu sinh viên chưa có trong ADLAS."
      onClose={handleClose}
      maxWidth="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={loading}>
            Hủy bỏ
          </Button>
          <Button
            type="submit"
            form="add-student-form"
            variant="primary"
            loading={loading}
            leftIcon={<UserPlus className="h-4 w-4" />}
          >
            Thêm sinh viên
          </Button>
        </>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-[12px] border border-[#FECDD3] bg-[#FFF1F2]/90 px-3.5 py-2.5 text-[#9F1239]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#C83246]" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <form id="add-student-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          id="student-code"
          label="Mã số sinh viên (MSSV)"
          required
          value={userCode}
          onChange={(e) => setUserCode(e.target.value)}
          placeholder="Ví dụ: 20260001"
          className="font-mono"
        />

        <Input
          id="student-name"
          label="Họ và tên"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ví dụ: Nguyễn Văn An"
        />

        <Input
          id="student-email"
          type="email"
          label="Email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Ví dụ: an.nv@adlas.edu.vn"
        />
      </form>
    </Modal>
  );
};
