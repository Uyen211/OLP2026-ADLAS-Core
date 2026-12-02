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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useState } from "react";
import { AlertCircle, Network, ShieldPlus } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { GatewayService } from "../../../services/gatewayService";
import { AddIpWhitelistPayload } from "../../../types/gateway";

interface AddIpWhitelistModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AddIpWhitelistModal: React.FC<AddIpWhitelistModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [cidr, setCidr] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanCidr = cidr.trim();
    const cleanDesc = description.trim();

    if (!cleanCidr || !cleanDesc) {
      setErrorMessage("Vui lòng nhập đầy đủ dải mạng CIDR và mô tả phòng máy.");
      return;
    }

    // Basic client validation (full validation on backend via ipaddress)
    if (!cleanCidr.includes("/")) {
      setErrorMessage("Dải mạng phải kèm tiền tố CIDR, ví dụ: 192.168.10.0/24 (E-SYS-02).");
      return;
    }

    const payload: AddIpWhitelistPayload = {
      cidr: cleanCidr,
      description: cleanDesc,
    };

    setIsSubmitting(true);
    try {
      await GatewayService.addIpWhitelist(payload);
      setCidr("");
      setDescription("");
      onSuccess();
      onClose();
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Không thể thêm dải IP vào danh sách cho phép.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setCidr("");
    setDescription("");
    setErrorMessage(null);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Cấp quyền dải IP phòng thi (CIDR Whitelist)" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMessage && (
          <div className="flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Dải mạng CIDR <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type="text"
              required
              value={cidr}
              onChange={(e) => setCidr(e.target.value)}
              placeholder="Ví dụ: 192.168.10.0/24 hoặc 10.0.50.0/22"
              className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all font-mono"
            />
            <Network className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Thí sinh trong dải mạng này sẽ được ưu tiên thông suốt khi làm bài thi (BR-SYS-04).
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Mô tả phòng máy / Vị trí <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ví dụ: Phòng thực hành Tin học B3-201"
            className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-pill transition-colors"
          >
            Hủy bỏ
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-pill shadow-brand transition-all"
          >
            <ShieldPlus className="w-4 h-4" />
            {isSubmitting ? "Đang đăng ký..." : "Đăng ký CIDR"}
          </button>
        </div>
      </form>
    </Modal>
  );
};
