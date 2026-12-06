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
import { CheckCircle2, GraduationCap, RotateCcw, Save, ShieldCheck } from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { AppShell, FrostedPageHeader } from "../../../../components/layouts";
import { Badge, Button, GlassSurfaceCard, Input } from "../../../../components/ui";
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

  const isDirty =
    fullName.trim() !== (me?.full_name ?? "").trim() ||
    userCode.trim().toUpperCase() !== (me?.user_code ?? "").trim().toUpperCase();

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const isTeacher =
    me?.system_role === "TEACHER" ||
    me?.system_role === "ADMIN" ||
    Boolean(me?.course_roles?.some((r) => r.role === "INSTRUCTOR"));

  const roleLabel =
    me?.system_role === "ADMIN" || me?.system_role === "SUPER_ADMIN"
      ? "Quản trị viên"
      : isTeacher
      ? "Giảng viên"
      : "Sinh viên";

  const handleReset = () => {
    setFullName(me?.full_name || "");
    setUserCode(me?.user_code || "");
    setNameError(undefined);
  };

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
      showToast("success", "Cập nhật hồ sơ định danh thành công.");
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
    <AppShell hideSidebar breadcrumbs={[{ label: "Hồ sơ & Định danh" }]}>
      <div className="space-y-6">
        <FrostedPageHeader
          title="Hồ sơ cá nhân & Định danh"
          description="Chuẩn hóa họ tên và mã định danh (MSSV / Mã giảng viên) để đồng bộ bài thi, biên bản Viva và sổ điểm."
          badge={<Badge variant="primary">{roleLabel}</Badge>}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Group Box 1: Read-only Account Metadata (Flat text, zero disabled inputs) */}
          <GlassSurfaceCard variant="glass" padding="lg" className="lg:col-span-5 space-y-5">
            <div className="flex items-center gap-4 pb-5 border-b border-[rgba(15,23,42,0.08)]">
              <div className="w-16 h-16 rounded-2xl bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                {me?.full_name ? (
                  me.full_name.charAt(0).toUpperCase()
                ) : (
                  <GraduationCap className="w-7 h-7" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-[#0F172A] truncate">
                  {me?.full_name || "Người dùng"}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">Thông tin tài khoản (Chỉ đọc)</p>
              </div>
            </div>

            <dl className="space-y-4 text-sm">
              <div className="flex flex-col gap-1">
                <dt className="text-xs font-medium text-[#64748B]">Email đăng nhập</dt>
                <dd className="font-mono text-sm font-semibold text-[#0F172A] break-all">
                  {me?.email || "—"}
                </dd>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="flex flex-col gap-1">
                  <dt className="text-xs font-medium text-[#64748B]">Vai trò hệ thống</dt>
                  <dd>
                    <Badge variant="primary" icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                      {roleLabel}
                    </Badge>
                  </dd>
                </div>

                <div className="flex flex-col gap-1">
                  <dt className="text-xs font-medium text-[#64748B]">Trạng thái</dt>
                  <dd>
                    <Badge variant="success" icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
                      Đang hoạt động
                    </Badge>
                  </dd>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-[rgba(15,23,42,0.07)]">
                <div className="flex flex-col gap-1">
                  <dt className="text-xs font-medium text-[#64748B]">
                    {isTeacher ? "Mã giảng viên" : "Mã số sinh viên"}
                  </dt>
                  <dd className="font-mono text-sm font-bold text-[#0F172A] tabular-nums">
                    {me?.user_code || "Chưa cập nhật"}
                  </dd>
                </div>

                <div className="flex flex-col gap-1">
                  <dt className="text-xs font-medium text-[#64748B]">Số lớp tham gia</dt>
                  <dd className="font-numeric text-sm font-bold text-[#0F172A] tabular-nums">
                    {me?.course_roles?.length ?? 0} lớp học phần
                  </dd>
                </div>
              </div>
            </dl>

            {(me?.course_roles?.length ?? 0) > 0 && (
              <div className="pt-3 border-t border-[rgba(15,23,42,0.07)] space-y-2">
                <p className="text-xs font-medium text-[#64748B]">Vai trò theo môn học</p>
                <div className="max-h-36 overflow-y-auto scroll-contain space-y-1.5 pr-1">
                  {me?.course_roles.map((cr) => (
                    <div
                      key={`${cr.course_id}-${cr.role}`}
                      className="flex items-center justify-between gap-2 rounded-[10px] border border-[rgba(15,23,42,0.07)] bg-white/75 px-3 py-1.5 text-xs"
                    >
                      <span className="truncate font-medium text-[#0F172A]">
                        {cr.course_name || cr.course_code || cr.course_id}
                      </span>
                      <Badge variant={cr.role === "INSTRUCTOR" ? "primary" : "neutral"}>
                        {cr.role === "INSTRUCTOR" ? "Giảng viên" : cr.role === "TA" ? "Trợ giảng" : "Sinh viên"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-[#64748B] leading-relaxed pt-2 border-t border-[rgba(15,23,42,0.07)]">
              Email định danh và quyền hệ thống được quản lý tập trung. Liên hệ Quản trị viên nếu cần điều chỉnh.
            </p>
          </GlassSurfaceCard>

          {/* Group Box 2: Editable Identity Details with Dirty-State Guard */}
          <GlassSurfaceCard variant="glass" padding="lg" className="lg:col-span-7">
            <form onSubmit={handleSave} className="space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-[rgba(15,23,42,0.08)]">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Cập nhật thông tin định danh
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Hiển thị trực tiếp trên danh sách lớp, bảng điểm danh, biên bản Viva và sổ điểm.
                  </p>
                </div>
                {isDirty && <Badge variant="warning">Chưa lưu thay đổi</Badge>}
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

              <div className="pt-3 border-t border-[rgba(15,23,42,0.07)] flex flex-wrap items-center justify-end gap-2.5">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={!isDirty || saving}
                  onClick={handleReset}
                  leftIcon={<RotateCcw className="w-4 h-4" />}
                >
                  Hủy thay đổi
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!isDirty}
                  loading={saving}
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  Lưu thay đổi
                </Button>
              </div>
            </form>
          </GlassSurfaceCard>
        </div>
      </div>
    </AppShell>
  );
};
