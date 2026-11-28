/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  GraduationCap,
  KeyRound,
  QrCode,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import type { MfaSetupResponse } from "../../../../types/auth";
import { showToast } from "../../components/Toast";
import { AppFooter } from "../../layouts/AppFooter";
import { AppTopNav } from "../../layouts/AppTopNav";

export const ProfileSettingsPage: React.FC = () => {
  const { me, setMe } = useAuthStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as "profile" | "mfa") || "profile";
  const [activeTab, setActiveTab] = useState<"profile" | "mfa">(initialTab);

  // Profile Form State
  const [fullName, setFullName] = useState(me?.full_name ?? "");
  const [userCode, setUserCode] = useState(me?.user_code ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  // MFA Form State
  const [mfaData, setMfaData] = useState<MfaSetupResponse | null>(null);
  const [loadingMfaSetup, setLoadingMfaSetup] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [submittingMfa, setSubmittingMfa] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  useEffect(() => {
    if (me) {
      setFullName(me.full_name);
      setUserCode(me.user_code ?? "");
    }
  }, [me]);

  const handleTabChange = (tab: "profile" | "mfa") => {
    setActiveTab(tab);
    setSearchParams(tab === "profile" ? {} : { tab });
  };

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
      showToast("success", "Cập nhật hồ sơ định danh thành công!");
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

  const isStudent = me?.system_role === "STUDENT" || me?.system_role === "USER";

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] edu-dot-grid">
      <AppTopNav />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Top Hero Banner - Solar Pop Editorial with Caveat script & Stamp */}
        <div className="relative mb-8 overflow-hidden rounded-[28px] bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#F58B05] p-6 sm:p-8 text-[#1A1000] shadow-xl">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 text-xs font-black text-[#0F2236] shadow-sm mb-3">
                <Sparkles className="h-3.5 w-3.5 text-[#F58B05]" />
                <span>Trung Tâm Quản Trị Danh Tính & Bảo Mật</span>
              </div>
              <h1 className="font-mm-display text-2xl sm:text-4xl font-black tracking-tight text-[#1A1000]">
                Hồ Sơ Học Vụ &amp; An Toàn Tài Khoản
              </h1>
              <p className="mt-1 font-script text-xl sm:text-2xl font-bold text-[#1A1000] -rotate-1">
                Chuẩn hóa mã sinh viên chính thức để chấm điểm đồ án &amp; khảo thí bảo mật
              </p>
            </div>

            {/* Solar Stamp Emblem */}
            <div className="hidden md:flex items-center justify-center">
              <div className="sticker-stamp-solar border-2 border-[#1A1000] shadow-2xl">
                <span>OLP 2026<br />ADLAS<br />AUTHENTIC</span>
              </div>
            </div>
          </div>

          {/* Decorative Background Circles */}
          <div className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-white/20 blur-2xl pointer-events-none" />
          <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-[#FFC22F]/40 blur-xl pointer-events-none" />
        </div>

        {/* Master-Detail 2-Column Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* CỘT TRÁI (35%): Thẻ tổng quan danh tính, Avatar lớn & Navigation */}
          <div className="lg:col-span-4 space-y-6">
            <div className="notebook-sheet-solar relative overflow-hidden bg-white p-6 shadow-lg border-2 border-[rgba(127,187,221,0.6)]">
              {/* Header Card với Viền Vàng Nổi Bật */}
              <div className="text-center pb-5 border-b-2 border-[rgba(15,34,54,0.08)]">
                <div className="relative mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58B05] to-[#FFC22F] text-3xl font-black text-[#1A1000] shadow-xl border-4 border-white">
                  {me?.full_name ? me.full_name.charAt(0).toUpperCase() : "U"}
                  <div className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#0F2236] text-white border-2 border-white shadow">
                    <GraduationCap className="h-3.5 w-3.5 text-[#FFC22F]" />
                  </div>
                </div>

                <h3 className="font-mm-display text-lg font-black text-[#0F2236]">
                  {me?.full_name}
                </h3>
                <p className="font-mm-data text-xs text-[#4A5F75] mt-0.5">{me?.email}</p>

                {/* Badges */}
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-full bg-[#FFC22F] px-3 py-1 font-mm-data text-xs font-black text-[#1A1400] shadow-sm">
                    {me?.user_code ? `${isStudent ? "MSSV" : "MÃ"}: ${me.user_code}` : "Chưa có MSSV"}
                  </span>
                  <span className="rounded-full bg-[#C4E9F2] px-2.5 py-1 font-mm-ui text-xs font-bold text-[#0F2236] uppercase border border-[#7FBBDD]">
                    {me?.system_role}
                  </span>
                </div>
              </div>

              {/* Trạng Thái Bảo Mật Hiện Tại */}
              <div className="mt-4 rounded-xl bg-[#F5FBFD] p-3.5 border border-[#C4E9F2]">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#4A5F75]">Bảo Mật 2 Lớp (MFA):</span>
                  {me?.mfa_enabled ? (
                    <span className="inline-flex items-center gap-1 text-[#15803D]">
                      <ShieldCheck className="h-4 w-4" /> Đã Kích Hoạt
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[#F58B05]">
                      <ShieldAlert className="h-4 w-4" /> Chưa Thiết Lập
                    </span>
                  )}
                </div>
              </div>

              {/* Tab Selector Buttons Dọc */}
              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  onClick={() => handleTabChange("profile")}
                  className={`btn-tactile w-full flex items-center justify-between rounded-xl px-4 py-3 text-left font-mm-ui text-sm font-bold transition-all ${
                    activeTab === "profile"
                      ? "bg-[#F58B05] text-[#1A1000] shadow-md border-2 border-[#FFC22F]"
                      : "bg-[#F5FBFD] text-[#0F2236] border border-[#C4E9F2] hover:bg-[#EAF6FA]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <User className="h-4 w-4" />
                    <span>Hồ Sơ Học Vụ &amp; MSSV</span>
                  </div>
                  <span>→</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTabChange("mfa")}
                  className={`btn-tactile w-full flex items-center justify-between rounded-xl px-4 py-3 text-left font-mm-ui text-sm font-bold transition-all ${
                    activeTab === "mfa"
                      ? "bg-[#F58B05] text-[#1A1000] shadow-md border-2 border-[#FFC22F]"
                      : "bg-[#F5FBFD] text-[#0F2236] border border-[#C4E9F2] hover:bg-[#EAF6FA]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Shield className="h-4 w-4" />
                    <span>Xác Thực 2 Lớp (OTP/MFA)</span>
                  </div>
                  <span>→</span>
                </button>
              </div>

              {/* Lối tắt quay lại khóa học */}
              <div className="mt-6 pt-4 border-t border-[rgba(15,34,54,0.08)]">
                <Link
                  to="/courses"
                  className="btn-tactile flex items-center justify-center gap-2 rounded-xl bg-[#EAF6FA] py-2.5 font-mm-ui text-xs font-bold text-[#0F2236] hover:bg-[#C4E9F2] transition-colors border border-[#7FBBDD]"
                >
                  <ArrowLeft className="h-4 w-4 text-[#F58B05]" />
                  <span>Quay về Môn Học của tôi</span>
                </Link>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI (65%): Form Chi Tiết Theo Tab Đang Chọn */}
          <div className="lg:col-span-8">
            {/* TAB 1: Hồ Sơ Cá Nhân & Cập Nhật MSSV */}
            {activeTab === "profile" && (
              <div className="notebook-sheet-solar bg-white p-6 sm:p-8 shadow-xl border-2 border-[rgba(127,187,221,0.6)]">
                <div className="mb-6 pb-4 border-b-2 border-[rgba(15,34,54,0.08)] flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="hand-note text-[#F58B05]">Định danh sinh viên</span>
                    <h2 className="font-mm-display text-xl sm:text-2xl font-black text-[#0F2236]">
                      Thông Tin Định Danh &amp; Mã Số Sinh Viên
                    </h2>
                  </div>
                  <div className="rounded-full bg-[#FFFBEB] px-3.5 py-1 text-xs font-bold text-[#7A4100] border border-[#F58B05]/40">
                    Bắt buộc đối soát thi
                  </div>
                </div>

                <form onSubmit={handleSaveProfile} className="space-y-6">
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    <div>
                      <label htmlFor="userEmail" className="block font-mm-ui text-xs font-black uppercase tracking-wider text-[#4A5F75]">
                        Địa chỉ Email Trường cấp
                      </label>
                      <input
                        id="userEmail"
                        type="email"
                        disabled
                        value={me?.email ?? ""}
                        className="mt-1.5 block w-full rounded-xl border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] px-4 py-3 font-mm-ui text-sm font-semibold text-[#4A5F75] opacity-80 cursor-not-allowed"
                      />
                      <span className="mt-1 block text-[11px] text-[#4A5F75]">
                        Cố định theo tài khoản SSO trường đại học.
                      </span>
                    </div>

                    <div>
                      <label htmlFor="systemRole" className="block font-mm-ui text-xs font-black uppercase tracking-wider text-[#4A5F75]">
                        Quyền hạn hệ thống
                      </label>
                      <input
                        id="systemRole"
                        type="text"
                        disabled
                        value={me?.system_role ?? ""}
                        className="mt-1.5 block w-full rounded-xl border border-[rgba(15,34,54,0.15)] bg-[#F5FBFD] px-4 py-3 font-mm-ui text-sm font-black uppercase text-[#0F2236]"
                      />
                    </div>

                    <div className="sm:col-span-2 rounded-2xl bg-gradient-to-r from-[#FFFBEB] to-[#F5FBFD] p-5 border-2 border-[#F58B05]">
                      <div className="flex items-center gap-2 mb-2">
                        <Award className="h-5 w-5 text-[#F58B05]" />
                        <label htmlFor="userCode" className="font-mm-ui text-sm font-black uppercase tracking-wider text-[#0F2236]">
                          Mã số sinh viên (MSSV) / Mã Giảng viên <span className="text-[#F58B05]">*</span>
                        </label>
                      </div>
                      <input
                        id="userCode"
                        type="text"
                        required
                        value={userCode}
                        onChange={(e) => setUserCode(e.target.value)}
                        placeholder="VD: 20215001 hoặc SV2026001"
                        className="mt-1 block w-full rounded-xl border-2 border-[#7FBBDD] bg-white px-4 py-3 font-mm-data text-lg font-black text-[#0F2236] shadow-inner focus:border-[#F58B05] focus:outline-none focus:ring-2 focus:ring-[#F58B05]"
                      />
                      <p className="mt-2 text-xs font-semibold text-[#7A4100]">
                        Lưu ý: Mã số này được dùng để xuất bảng điểm 2-sheet, nộp bài đồ án nhóm và cấp quyền phòng thi nghiêm ngặt.
                      </p>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="fullName" className="block font-mm-ui text-xs font-black uppercase tracking-wider text-[#0F2236]">
                        Họ và tên đầy đủ <span className="text-[#F58B05]">*</span>
                      </label>
                      <input
                        id="fullName"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="mt-1.5 block w-full rounded-xl border-2 border-[rgba(127,187,221,0.55)] bg-white px-4 py-3 font-mm-ui text-base font-bold text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-2 focus:ring-[#F58B05]"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-5 border-t border-[rgba(15,34,54,0.1)]">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="btn-tactile btn-amber-solar inline-flex items-center gap-2 rounded-full px-7 py-3 font-mm-ui text-base font-black shadow-lg"
                    >
                      <Save className="h-5 w-5" />
                      <span>{savingProfile ? "Đang lưu thay đổi…" : "Lưu Thay Đổi Hồ Sơ"}</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 2: Xác Thực Hai Lớp (MFA / TOTP) */}
            {activeTab === "mfa" && (
              <div className="notebook-sheet-solar bg-white p-6 sm:p-8 shadow-xl border-2 border-[rgba(127,187,221,0.6)]">
                <div className="mb-6 pb-4 border-b-2 border-[rgba(15,34,54,0.08)] flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="hand-note text-[#F58B05]">An toàn tối đa</span>
                    <h2 className="font-mm-display text-xl sm:text-2xl font-black text-[#0F2236]">
                      Xác Thực Hai Yếu Tố (MFA / TOTP)
                    </h2>
                  </div>
                  {me?.mfa_enabled ? (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3.5 py-1 text-xs font-black text-[#15803D] border border-[#15803D]/30">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Tài khoản đã được bảo vệ</span>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] px-3.5 py-1 text-xs font-black text-[#F58B05] border border-[#F58B05]/40">
                      <ShieldAlert className="h-4 w-4" />
                      <span>Chưa kích hoạt</span>
                    </div>
                  )}
                </div>

                {/* Khi chưa kích hoạt MFA */}
                {!me?.mfa_enabled && (
                  <div className="rounded-2xl border-2 border-dashed border-[#7FBBDD] bg-[#F5FBFD] p-6 text-center">
                    {!mfaData ? (
                      <div className="max-w-md mx-auto py-6">
                        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[#FFFBEB] border-2 border-[#F58B05] text-[#F58B05] shadow-md">
                          <KeyRound className="h-10 w-10" />
                        </div>
                        <h3 className="font-mm-display text-lg font-black text-[#0F2236]">
                          Bảo Vệ Tài Khoản Khỏi Xâm Nhập Trái Phép
                        </h3>
                        <p className="mt-2 font-mm-ui text-sm text-[#4A5F75]">
                          Sử dụng ứng dụng Google Authenticator, Authy hoặc Microsoft Authenticator trên điện thoại để lấy mã 6 chữ số mỗi khi đăng nhập.
                        </p>
                        <button
                          type="button"
                          onClick={handleStartMfaSetup}
                          disabled={loadingMfaSetup}
                          className="btn-tactile btn-amber-solar mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 font-mm-ui text-sm font-black shadow-lg"
                        >
                          <QrCode className="h-5 w-5" />
                          <span>{loadingMfaSetup ? "Đang tạo mã khóa…" : "Bắt Đầu Thiết Lập MFA"}</span>
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleEnableMfa} className="space-y-6 text-left max-w-lg mx-auto">
                        <div className="rounded-2xl bg-white p-5 border-2 border-[#C4E9F2] shadow-md">
                          <p className="font-mm-ui text-xs font-black uppercase text-[#0F2236] mb-2">
                            Bước 1: Quét mã hoặc nhập khóa bí mật vào ứng dụng:
                          </p>
                          <div className="flex items-center justify-between rounded-xl bg-[#FFFBEB] p-3 border border-[#F58B05]">
                            <span className="font-mm-data text-sm font-black text-[#1A1000] tracking-wider select-all">
                              {mfaData.secret}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(mfaData.secret);
                                setCopiedKey(true);
                                setTimeout(() => setCopiedKey(false), 2000);
                              }}
                              className="btn-tactile rounded-lg bg-[#F58B05] px-2.5 py-1 text-xs font-bold text-[#1A1000]"
                            >
                              {copiedKey ? "Đã chép!" : "Sao chép"}
                            </button>
                          </div>
                          <p className="mt-2 font-mono text-[10px] text-[#4A5F75] break-all">
                            URI: {mfaData.otpauth_uri}
                          </p>
                        </div>

                        <div className="rounded-2xl bg-white p-5 border-2 border-[#C4E9F2] shadow-md">
                          <label htmlFor="otpCode" className="block font-mm-ui text-xs font-black uppercase text-[#0F2236] mb-2">
                            Bước 2: Nhập 6 chữ số hiển thị trên điện thoại:
                          </label>
                          <input
                            id="otpCode"
                            type="text"
                            maxLength={6}
                            required
                            value={otpCode}
                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                            placeholder="000000"
                            className="block w-full text-center tracking-[0.4em] rounded-xl border-2 border-[#7FBBDD] bg-[#F5FBFD] py-3 font-mm-data text-2xl font-black text-[#0F2236] focus:border-[#F58B05] focus:outline-none"
                          />
                        </div>

                        <div className="flex gap-3">
                          <button
                            type="submit"
                            disabled={submittingMfa || otpCode.length !== 6}
                            className="btn-tactile btn-amber-solar flex-1 rounded-full py-3 font-mm-ui text-sm font-black shadow-md"
                          >
                            {submittingMfa ? "Đang xác thực…" : "Kích Hoạt Bảo Vệ MFA"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setMfaData(null)}
                            className="btn-tactile rounded-full border-2 border-[#4A5F75]/30 px-5 py-3 font-mm-ui text-sm font-bold text-[#4A5F75]"
                          >
                            Hủy
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {/* Khi đã kích hoạt MFA */}
                {me?.mfa_enabled && (
                  <div className="rounded-2xl border-2 border-[#15803D] bg-[#ECFDF5] p-6">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white shadow-md">
                        <ShieldCheck className="h-8 w-8 text-[#FFC22F]" />
                      </div>
                      <div>
                        <h4 className="font-mm-display text-base font-black text-[#15803D]">
                          Xác thực hai lớp (MFA) đang bảo vệ tài khoản này
                        </h4>
                        <p className="font-mm-ui text-xs text-[#0F2236] mt-0.5 font-medium">
                          Mọi lượt đăng nhập đều được mã hóa và yêu cầu nhập mã OTP bảo mật từ thiết bị di động của bạn.
                        </p>
                      </div>
                    </div>

                    <form onSubmit={handleDisableMfa} className="mt-6 pt-5 border-t border-[#15803D]/20">
                      <p className="font-mm-ui text-xs font-bold text-[#0F2236] mb-2">
                        Nếu bạn muốn tắt tính năng này, hãy nhập mã OTP hiện tại để xác nhận:
                      </p>
                      <div className="flex items-center gap-3">
                        <input
                          type="text"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                          placeholder="000000"
                          className="w-40 text-center tracking-[0.2em] rounded-xl border-2 border-[rgba(15,34,54,0.15)] bg-white px-3 py-2 font-mm-data text-base font-black text-[#0F2236]"
                        />
                        <button
                          type="submit"
                          disabled={submittingMfa || otpCode.length !== 6}
                          className="btn-tactile rounded-full bg-[#FEF2F2] border-2 border-[#B91C1C] px-5 py-2 font-mm-ui text-xs font-black text-[#B91C1C] hover:bg-[#B91C1C] hover:text-white transition-colors"
                        >
                          {submittingMfa ? "Đang xử lý…" : "Tắt Bảo Vệ MFA"}
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
      <AppFooter />
    </div>
  );
};
