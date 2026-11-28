/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  GraduationCap,
  Save,
  Sparkles,
  User,
} from "lucide-react";
import { authService } from "../../../../services/authService";
import { ApiError } from "../../../../services/httpClient";
import { useAuthStore } from "../../../../stores/authStore";
import { showToast } from "../../components/Toast";
import { StudentLayout } from "../../layouts/StudentLayout";
import { TeacherLayout } from "../../layouts/TeacherLayout";

export const ProfileSettingsPage: React.FC = () => {
  const { me, setMe } = useAuthStore();
  const [fullName, setFullName] = useState(me?.full_name ?? "");
  const [userCode, setUserCode] = useState(me?.user_code ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (me) {
      setFullName(me.full_name || "");
      setUserCode(me.user_code || "");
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

  const isTeacher =
    me?.system_role === "TEACHER" ||
    me?.system_role === "ADMIN" ||
    Boolean(me?.course_roles?.some((r) => r.role === "INSTRUCTOR"));

  const Layout = isTeacher ? TeacherLayout : StudentLayout;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Top Hero Banner - Solar Pop Editorial */}
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-r from-[#F58B05] via-[#FFC22F] to-[#F58B05] p-6 sm:p-8 text-[#1A1000] shadow-xl">
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3.5 py-1 text-xs font-black text-[#0F2236] shadow-sm mb-3">
                <Sparkles className="h-3.5 w-3.5 text-[#F58B05]" />
                <span>Trung Tâm Hồ Sơ &amp; Định Danh Học Vụ</span>
              </div>
              <h1 className="font-mm-display text-2xl sm:text-4xl font-black tracking-tight text-[#1A1000]">
                Hồ Sơ Cá Nhân &amp; Mã Định Danh
              </h1>
              <p className="mt-1 font-script text-xl sm:text-2xl font-bold text-[#1A1000]">
                Chuẩn hóa họ tên và mã số sinh viên để đồng bộ bài kiểm tra và bảng điểm
              </p>
            </div>

            <div className="hidden md:flex items-center justify-center">
              <div className="sticker-stamp-solar border-2 border-[#1A1000] shadow-2xl">
                <span>ADLAS<br />EDU<br />PROFILE</span>
              </div>
            </div>
          </div>
          <div className="absolute -right-10 -bottom-10 h-48 w-48 rounded-full bg-white/20 blur-2xl pointer-events-none" />
        </div>

        {/* Master-Detail 2-Column Grid */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
          {/* Left Column (35%): Identity Card */}
          <div className="lg:col-span-4 space-y-5">
            <div className="card-sky-tint rounded-[22px] p-6 shadow-md">
              <div className="text-center pb-5 border-b border-[rgba(127,187,221,0.45)]">
                <div className="relative mx-auto mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58B05] to-[#FFC22F] text-3xl font-black text-[#1A1000] shadow-xl border-4 border-white">
                  {me?.full_name ? me.full_name.charAt(0).toUpperCase() : "U"}
                  <div className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-[#0F2236] text-white border-2 border-white shadow">
                    <GraduationCap className="h-4 w-4 text-[#FFC22F]" />
                  </div>
                </div>

                <h3 className="font-mm-display text-lg font-black text-[#0F2236]">
                  {me?.full_name}
                </h3>
                <p className="font-mm-data text-xs text-[#4A5F75] mt-0.5">{me?.email}</p>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <span className="rounded-full bg-[#FFC22F] px-3 py-1 font-mm-data text-xs font-black text-[#1A1400] shadow-sm">
                    {me?.user_code
                      ? `${isTeacher ? "Mã GV" : "MSSV"}: ${me.user_code}`
                      : "Chưa có mã số"}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 font-mm-ui text-xs font-bold text-[#0F2236] border border-[#7FBBDD]">
                    {me?.system_role === "TEACHER"
                      ? "Giảng viên"
                      : me?.system_role === "ADMIN"
                      ? "Quản trị viên"
                      : "Sinh viên"}
                  </span>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-white/80 p-3.5 border border-[#C4E9F2] space-y-2">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#4A5F75]">Trạng thái tài khoản:</span>
                  <span className="inline-flex items-center gap-1 text-[#15803D]">
                    <CheckCircle2 className="h-4 w-4" /> Đang hoạt động
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#4A5F75]">Số lớp đang tham gia:</span>
                  <span className="font-mm-data text-[#0F2236]">
                    {me?.course_roles?.length ?? 0} lớp
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[rgba(127,187,221,0.45)]">
                <Link
                  to="/courses"
                  className="btn-tactile w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2236] px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-black"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#FFC22F]" />
                  <span>Quay lại Không gian môn học</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column (65%): Profile Form */}
          <div className="lg:col-span-8">
            <div className="card-solar-tint rounded-[22px] p-6 sm:p-8 shadow-md">
              <div className="flex items-start justify-between border-b-2 border-[rgba(245,139,5,0.2)] pb-5 mb-6">
                <div>
                  <h2 className="font-mm-display text-xl font-black text-[#0F2236] flex items-center gap-2">
                    <User className="h-5 w-5 text-[#F58B05]" />
                    <span>Thông Tin Định Danh Học Vụ</span>
                  </h2>
                  <p className="mt-1 font-mm-ui text-sm text-[#4A5F75]">
                    Thông tin này được dùng để đối soát danh sách lớp, chấm đồ án nhóm và xuất bảng điểm.
                  </p>
                </div>
                <div className="hidden sm:flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFC22F] text-[#1A1400] shadow-sm">
                  <Award className="h-6 w-6" />
                </div>
              </div>

              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  <div>
                    <label className="block font-mm-ui text-xs font-bold uppercase tracking-wider text-[#4A5F75] mb-1.5">
                      Địa chỉ Email trường
                    </label>
                    <input
                      type="email"
                      value={me?.email ?? ""}
                      disabled
                      className="w-full rounded-xl border border-[#C4E9F2] bg-[#EAF6FA] px-4 py-2.5 font-mm-data text-sm text-[#4A5F75] cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block font-mm-ui text-xs font-bold uppercase tracking-wider text-[#4A5F75] mb-1.5">
                      Vai trò hệ thống
                    </label>
                    <input
                      type="text"
                      value={
                        me?.system_role === "TEACHER"
                          ? "Giảng viên (TEACHER)"
                          : me?.system_role === "ADMIN"
                          ? "Quản trị viên (ADMIN)"
                          : "Sinh viên (USER)"
                      }
                      disabled
                      className="w-full rounded-xl border border-[#C4E9F2] bg-[#EAF6FA] px-4 py-2.5 font-mm-data text-sm font-bold text-[#0F2236] cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="profile-user-code"
                      className="block font-mm-ui text-xs font-bold uppercase tracking-wider text-[#0F2236] mb-1.5"
                    >
                      {isTeacher ? "Mã Giảng Viên" : "Mã Số Sinh Viên (MSSV)"}{" "}
                      <span className="text-[#F58B05]">*</span>
                    </label>
                    <input
                      id="profile-user-code"
                      type="text"
                      value={userCode}
                      onChange={(e) => setUserCode(e.target.value.toUpperCase())}
                      placeholder={isTeacher ? "VD: GV202601" : "VD: SV2026001"}
                      className="w-full rounded-xl border-2 border-[#7FBBDD] bg-white px-4 py-2.5 font-mm-data text-sm font-bold text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-2 focus:ring-[#F58B05]/25 transition-all"
                    />
                    <p className="mt-1.5 font-mm-ui text-xs text-[#7A4100] font-medium">
                      Quan trọng: Giảng viên đối soát điểm thi và phân nhóm qua mã định danh này.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-full-name"
                      className="block font-mm-ui text-xs font-bold uppercase tracking-wider text-[#0F2236] mb-1.5"
                    >
                      Họ và tên đầy đủ <span className="text-[#F58B05]">*</span>
                    </label>
                    <input
                      id="profile-full-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="VD: Nguyễn Văn An"
                      className="w-full rounded-xl border-2 border-[#7FBBDD] bg-white px-4 py-2.5 font-mm-ui text-sm font-semibold text-[#0F2236] focus:border-[#F58B05] focus:outline-none focus:ring-2 focus:ring-[#F58B05]/25 transition-all"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-4 border-t border-[rgba(245,139,5,0.2)]">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="btn-tactile btn-amber-solar inline-flex items-center gap-2 rounded-full px-6 py-3 font-mm-ui text-sm font-black shadow-lg disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    <span>{savingProfile ? "Đang lưu…" : "Lưu thay đổi hồ sơ"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};
