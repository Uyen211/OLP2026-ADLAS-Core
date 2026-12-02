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

import React, { useEffect, useState } from "react";
import { CheckCircle2, GraduationCap, Save } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { AppShell, PageHeader } from "../../../../components/layouts";
import { Badge, Button, Card, Input } from "../../../../components/ui";
import { showToast } from "../../components/Toast";

export const ProfileSettingsPage: React.FC = () => {
  const { me, setMe } = useAuthStore();
  const [fullName, setFullName] = useState(me?.full_name ?? "");
  const [userCode, setUserCode] = useState(me?.user_code ?? "");
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | undefined>();

  useEffect(() => {
    if (me) {
      setFullName(me.full_name || "");
      setUserCode(me.user_code || "");
    }
  }, [me]);

  const isTeacher =
    me?.system_role === "TEACHER" ||
    me?.system_role === "ADMIN" ||
    Boolean(me?.course_roles?.some((r) => r.role === "INSTRUCTOR"));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setNameError("Họ và tên không được để trống.");
      return;
    }
    setNameError(undefined);
    setSaving(true);
    try {
      const updated = await authService.updateProfile({
        full_name: fullName.trim(),
        user_code: userCode.trim() ? userCode.trim().toUpperCase() : undefined,
      });
      setMe(updated);
      showToast("success", "Cập nhật hồ sơ định danh thành công!");
    } catch (err) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : "Không thể cập nhật hồ sơ cá nhân."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumbs={[{ label: "Hồ sơ & Định danh" }]}>
      <div className="space-y-6">
        <PageHeader
          title="Hồ sơ cá nhân & Định danh"
          description="Chuẩn hóa họ tên và mã định danh (MSSV / Mã giảng viên) để đồng bộ bài thi và bảng điểm."
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Identity Summary Card */}
          <Card variant="tint" className="lg:col-span-4 space-y-5">
            <div className="flex flex-col items-center text-center pb-5 border-b border-[rgba(127,187,221,0.45)]">
              <div className="w-20 h-20 rounded-full bg-[#0F2236] text-white font-display text-2xl font-bold flex items-center justify-center border-4 border-white shadow-sm mb-3">
                {me?.full_name ? me.full_name.charAt(0).toUpperCase() : <GraduationCap className="w-8 h-8" />}
              </div>
              <h2 className="font-display text-lg font-bold text-[#0F2236]">
                {me?.full_name || "Người dùng"}
              </h2>
              <p className="text-xs text-[#4A5F75] font-mono mt-0.5">{me?.email}</p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <Badge variant="amber" className="font-mono tabular-nums">
                  {me?.user_code
                    ? `${isTeacher ? "Mã GV" : "MSSV"}: ${me.user_code}`
                    : "Chưa có mã định danh"}
                </Badge>
                <Badge variant="primary">
                  {me?.system_role === "ADMIN" || me?.system_role === "SUPER_ADMIN"
                    ? "Quản trị viên"
                    : isTeacher
                    ? "Giảng viên"
                    : "Sinh viên"}
                </Badge>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#4A5F75]">Trạng thái tài khoản</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#15803D]">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Đang hoạt động
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#4A5F75]">Số lớp đang tham gia</span>
                <span className="font-mono font-bold text-[#0F2236] tabular-nums">
                  {me?.course_roles?.length ?? 0} lớp
                </span>
              </div>
            </div>
          </Card>

          {/* Edit Form */}
          <Card className="lg:col-span-8">
            <form onSubmit={handleSave} className="space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#0F2236]">
                  Thông tin định danh
                </h2>
                <p className="text-xs text-[#4A5F75]">
                  Thông tin này hiển thị trên danh sách lớp, biên bản vấn đáp Viva và sổ điểm.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Họ và tên đầy đủ"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (nameError) setNameError(undefined);
                  }}
                  error={nameError}
                />
                <Input
                  label={isTeacher ? "Mã giảng viên" : "Mã số sinh viên (MSSV)"}
                  value={userCode}
                  onChange={(e) => setUserCode(e.target.value.toUpperCase())}
                  placeholder={isTeacher ? "Ví dụ: GV001" : "Ví dụ: SV2026001"}
                  className="font-mono uppercase"
                />
              </div>

              <Input
                label="Email đăng nhập"
                value={me?.email ?? ""}
                disabled
                hint="Email định danh không thể tự thay đổi. Liên hệ Quản trị viên nếu cần điều chỉnh."
              />

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  loading={saving}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  Lưu thay đổi hồ sơ
                </Button>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </AppShell>
  );
};
