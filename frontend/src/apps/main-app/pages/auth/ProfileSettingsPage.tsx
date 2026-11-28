/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  QrCode,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type { MfaSetupResponse } from "../../../../types/auth";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { showToast } from "../../components/Toast";
import { AppTopNav } from "../../layouts/AppTopNav";

export const ProfileSettingsPage: React.FC = () => {
  const { me, setMe } = useAuthStore();
  const [activeTab, setActiveTab] = useState<"profile" | "mfa">("profile");

  // Profile Form State
  const [fullName, setFullName] = useState(me?.full_name ?? "");
  const [userCode, setUserCode] = useState(me?.user_code ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  // MFA Form State
  const [mfaData, setMfaData] = useState<MfaSetupResponse | null>(null);
  const [loadingMfaSetup, setLoadingMfaSetup] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [submittingMfa, setSubmittingMfa] = useState(false);

  useEffect(() => {
    if (me) {
      setFullName(me.full_name);
      setUserCode(me.user_code ?? "");
    }
  }, [me]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showToast("error", "Họ và tên không được để trống.");
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await authService.updateProfile({
        full_name: fullName.trim(),
        user_code: userCode.trim() || undefined,
      });
      setMe(updated);
      showToast("success", "Cập nhật hồ sơ cá nhân thành công!");
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : (err instanceof Error ? err.message : "Không thể cập nhật hồ sơ cá nhân.")
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setLoadingMfaSetup(true);
    try {
      const res = await authService.setupMfa();
      setMfaData(res);
      setOtpCode("");
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : (err instanceof Error ? err.message : "Không thể khởi tạo mã xác thực 2 lớp.")
      );
    } finally {
      setLoadingMfaSetup(false);
    }
  };

  const handleEnableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      showToast("error", "Vui lòng nhập đủ 6 chữ số mã OTP.");
      return;
    }
    setSubmittingMfa(true);
    try {
      await authService.enableMfa(otpCode);
      const updatedMe = await authService.getMe();
      setMe(updatedMe);
      setMfaData(null);
      setOtpCode("");
      showToast("success", "Đã kích hoạt xác thực 2 bước (MFA) an toàn!");
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : (err instanceof Error ? err.message : "Mã OTP không hợp lệ hoặc đã hết hạn.")
      );
    } finally {
      setSubmittingMfa(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6) {
      showToast("error", "Vui lòng nhập đủ 6 chữ số mã OTP xác nhận.");
      return;
    }
    setSubmittingMfa(true);
    try {
      await authService.disableMfa(otpCode);
      const updatedMe = await authService.getMe();
      setMe(updatedMe);
      setOtpCode("");
      showToast("success", "Đã tắt xác thực 2 bước (MFA) trên tài khoản.");
    } catch (err: unknown) {
      showToast(
        "error",
        err instanceof ApiError ? err.message : (err instanceof Error ? err.message : "Mã OTP xác nhận không chính xác.")
      );
    } finally {
      setSubmittingMfa(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236]">
      <AppTopNav />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              to="/courses"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[rgba(15,34,54,0.12)] bg-white text-[#0F2236] transition-colors hover:bg-[#EAF6FA]"
              title="Quay lại khóa học"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="font-mm-display text-2xl font-bold tracking-tight text-[#0F2236]">
                Cài Đặt Tài Khoản & Bảo Mật
              </h1>
              <p className="font-mm-ui text-sm text-[#4A5F75]">
                Quản lý định danh học vụ, mã số sinh viên và xác thực bảo vệ tài khoản.
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mb-6 flex border-b border-[rgba(127,187,221,0.55)]">
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className={`inline-flex items-center gap-2 border-b-2 px-5 py-3 font-mm-ui text-sm font-semibold transition-colors ${
              activeTab === "profile"
                ? "border-[#F58B05] text-[#0F2236]"
                : "border-transparent text-[#4A5F75] hover:text-[#0F2236]"
            }`}
          >
            <User className="h-4 w-4 text-[#7FBBDD]" />
            Thông Tin Cá Nhân & MSSV
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("mfa")}
            className={`inline-flex items-center gap-2 border-b-2 px-5 py-3 font-mm-ui text-sm font-semibold transition-colors ${
              activeTab === "mfa"
                ? "border-[#F58B05] text-[#0F2236]"
                : "border-transparent text-[#4A5F75] hover:text-[#0F2236]"
            }`}
          >
            <Shield className="h-4 w-4 text-[#7FBBDD]" />
            Bảo Mật 2 Lớp (MFA / TOTP)
            {me?.mfa_enabled && (
              <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-bold text-[#15803D]">
                Đang bật
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: Profile */}
        {activeTab === "profile" && (
          <MmCard variant="standard" radius="card-lg" padding="lg" className="border border-[rgba(127,187,221,0.55)] bg-white shadow-sm">
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div>
                <h2 className="font-mm-display text-lg font-bold text-[#0F2236]">
                  Hồ Sơ Định Danh Học Vụ
                </h2>
                <p className="font-mm-ui text-xs text-[#4A5F75]">
                  Thông tin này sẽ được dùng khi làm bài kiểm tra, chấm đồ án và xuất bảng điểm.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="userEmail" className="block font-mm-ui text-xs font-semibold uppercase tracking-wider text-[#4A5F75]">
                    Địa chỉ Email
                  </label>
                  <input
                    id="userEmail"
                    type="email"
                    disabled
                    value={me?.email ?? ""}
                    className="mt-1 block w-full rounded-lg border border-[rgba(15,34,54,0.12)] bg-[#F5FBFD] px-3.5 py-2.5 font-mm-ui text-sm text-[#4A5F75] opacity-75"
                  />
                  <span className="mt-1 block text-[11px] text-[#4A5F75]">
                    Email được cố định theo tài khoản trường cấp.
                  </span>
                </div>

                <div>
                  <label htmlFor="systemRole" className="block font-mm-ui text-xs font-semibold uppercase tracking-wider text-[#4A5F75]">
                    Vai trò hệ thống
                  </label>
                  <input
                    id="systemRole"
                    type="text"
                    disabled
                    value={me?.system_role ?? ""}
                    className="mt-1 block w-full rounded-lg border border-[rgba(15,34,54,0.12)] bg-[#F5FBFD] px-3.5 py-2.5 font-mm-ui text-sm font-semibold uppercase text-[#0F2236]"
                  />
                </div>

                <div>
                  <label htmlFor="userCode" className="block font-mm-ui text-xs font-semibold uppercase tracking-wider text-[#0F2236]">
                    Mã số sinh viên (MSSV) / Mã Giảng viên <span className="text-[#F58B05]">*</span>
                  </label>
                  <input
                    id="userCode"
                    type="text"
                    value={userCode}
                    onChange={(e) => setUserCode(e.target.value)}
                    placeholder="VD: 20215001 hoặc GV-012"
                    className="mt-1 block w-full rounded-lg border border-[rgba(127,187,221,0.55)] bg-white px-3.5 py-2.5 font-mm-data text-sm font-medium text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-1 focus:ring-[#F58B05]"
                  />
                  <span className="mt-1 block text-[11px] text-[#4A5F75]">
                    Rất quan trọng: Giảng viên sẽ đối soát điểm thi qua mã số này.
                  </span>
                </div>

                <div>
                  <label htmlFor="fullName" className="block font-mm-ui text-xs font-semibold uppercase tracking-wider text-[#0F2236]">
                    Họ và tên đầy đủ <span className="text-[#F58B05]">*</span>
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-[rgba(127,187,221,0.55)] bg-white px-3.5 py-2.5 font-mm-ui text-sm font-medium text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-1 focus:ring-[#F58B05]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-4 border-t border-[rgba(15,34,54,0.12)]">
                <MmButton variant="brand" type="submit" disabled={savingProfile}>
                  <Save className="h-4 w-4" />
                  <span>{savingProfile ? "Đang lưu…" : "Lưu thay đổi hồ sơ"}</span>
                </MmButton>
              </div>
            </form>
          </MmCard>
        )}

        {/* Tab 2: MFA */}
        {activeTab === "mfa" && (
          <MmCard variant="standard" radius="card-lg" padding="lg" className="border border-[rgba(127,187,221,0.55)] bg-white shadow-sm">
            <div className="space-y-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-mm-display text-lg font-bold text-[#0F2236]">
                    Xác Thực Hai Yếu Tố (MFA / TOTP)
                  </h2>
                  <p className="font-mm-ui text-xs text-[#4A5F75]">
                    Tăng cường bảo mật với mã xác thực 6 số trên ứng dụng Authenticator (Google Authenticator, Authy, Microsoft Authenticator).
                  </p>
                </div>
                {me?.mfa_enabled ? (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 font-mm-ui text-xs font-bold text-[#15803D]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Đã bảo vệ</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3 py-1 font-mm-ui text-xs font-bold text-[#F58B05]">
                    <ShieldAlert className="h-4 w-4" />
                    <span>Chưa kích hoạt</span>
                  </div>
                )}
              </div>

              {/* Khi chưa bật MFA */}
              {!me?.mfa_enabled && (
                <div className="space-y-5 rounded-xl border border-[rgba(127,187,221,0.35)] bg-[#F5FBFD] p-5">
                  {!mfaData ? (
                    <div className="text-center py-4">
                      <QrCode className="mx-auto h-12 w-12 text-[#7FBBDD]" />
                      <p className="mt-3 font-mm-ui text-sm text-[#0F2236]">
                        Bạn chưa kích hoạt xác thực 2 bước trên tài khoản này.
                      </p>
                      <MmButton
                        variant="brand"
                        className="mt-4"
                        onClick={handleStartMfaSetup}
                        disabled={loadingMfaSetup}
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>{loadingMfaSetup ? "Đang tạo mã…" : "Bắt đầu thiết lập MFA"}</span>
                      </MmButton>
                    </div>
                  ) : (
                    <form onSubmit={handleEnableMfa} className="space-y-4">
                      <div className="rounded-lg bg-white p-4 border border-[rgba(127,187,221,0.55)] text-center">
                        <p className="font-mm-ui text-xs text-[#4A5F75] mb-2 font-medium">
                          1. Quét URI này vào ứng dụng Authenticator hoặc nhập khóa thủ công:
                        </p>
                        <div className="inline-block rounded-md bg-[#F5FBFD] p-3 font-mm-data text-xs font-bold text-[#0F2236] select-all border border-dashed border-[#7FBBDD]">
                          {mfaData.secret}
                        </div>
                        <p className="mt-2 text-[11px] text-[#4A5F75]">
                          Hoặc thêm theo URI: <span className="font-mono text-[10px] break-all">{mfaData.otpauth_uri}</span>
                        </p>
                      </div>

                      <div>
                        <label htmlFor="otpCode" className="block font-mm-ui text-xs font-semibold uppercase tracking-wider text-[#0F2236]">
                          2. Nhập mã xác nhận 6 số từ ứng dụng:
                        </label>
                        <input
                          id="otpCode"
                          type="text"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                          placeholder="000000"
                          className="mt-1 block w-48 text-center tracking-[0.3em] rounded-lg border border-[rgba(127,187,221,0.55)] bg-white px-3.5 py-2.5 font-mm-data text-xl font-bold text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-1 focus:ring-[#F58B05]"
                        />
                      </div>

                      <div className="flex gap-3">
                        <MmButton variant="brand" type="submit" disabled={submittingMfa || otpCode.length !== 6}>
                          <CheckCircle2 className="h-4 w-4" />
                          <span>{submittingMfa ? "Đang xác thực…" : "Kích hoạt bảo vệ MFA"}</span>
                        </MmButton>
                        <button
                          type="button"
                          onClick={() => setMfaData(null)}
                          className="rounded-lg border border-[rgba(15,34,54,0.12)] px-4 py-2 font-mm-ui text-sm font-medium text-[#4A5F75] hover:bg-white"
                        >
                          Hủy
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Khi đã bật MFA */}
              {me?.mfa_enabled && (
                <div className="space-y-4 rounded-xl border border-[#C4E9F2] bg-[#ECFDF5] p-5">
                  <div className="flex items-center gap-3">
                    <ShieldCheck className="h-6 w-6 text-[#15803D]" />
                    <div>
                      <p className="font-mm-ui text-sm font-bold text-[#15803D]">
                        Tài khoản của bạn đã được kích hoạt xác thực hai yếu tố.
                      </p>
                      <p className="font-mm-ui text-xs text-[#4A5F75]">
                        Mỗi lần đăng nhập, bạn cần nhập mã 6 số từ ứng dụng xác thực trên điện thoại.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleDisableMfa} className="pt-3 border-t border-[#C4E9F2]/60">
                    <p className="font-mm-ui text-xs font-semibold text-[#0F2236] mb-2">
                      Nếu cần tắt MFA, vui lòng nhập mã OTP hiện tại để xác nhận:
                    </p>
                    <div className="flex items-center gap-3">
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="000000"
                        className="w-36 text-center tracking-[0.2em] rounded-lg border border-[rgba(15,34,54,0.12)] bg-white px-3 py-2 font-mm-data text-base font-bold text-[#0F2236]"
                      />
                      <button
                        type="submit"
                        disabled={submittingMfa || otpCode.length !== 6}
                        className="rounded-lg bg-[#FEF2F2] border border-[#B91C1C]/30 px-3.5 py-2 font-mm-ui text-xs font-bold text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white transition-colors"
                      >
                        {submittingMfa ? "Đang xử lý…" : "Tắt tính năng MFA"}
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </MmCard>
        )}
      </main>
    </div>
  );
};
