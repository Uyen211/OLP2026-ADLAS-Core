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

import React, { useEffect, useRef, useState } from "react";
import { Camera, QrCode, Upload, X } from "lucide-react";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScanned: (rawValue: string) => Promise<void>;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  onClose,
  onScanned,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualQr, setManualQr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let cancelled = false;

    const startCamera = async () => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Trình duyệt không hỗ trợ mở camera; bạn có thể tải ảnh mã QR hoặc dán nội dung QR.");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
        if (!Detector) {
          setCameraError("Trình duyệt chưa hỗ trợ tự động đọc QR từ camera; hãy dùng nút Tải ảnh QR bên dưới.");
          return;
        }
        const detector = new Detector({ formats: ["qr_code"] });
        const scanFrame = async () => {
          if (cancelled || !videoRef.current || videoRef.current.readyState < 2) {
            if (!cancelled) timer = window.setTimeout(() => void scanFrame(), 350);
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              setBusy(true);
              await onScanned(codes[0].rawValue);
              onClose();
              return;
            }
          } catch {
            // Continue scanning
          }
          if (!cancelled) timer = window.setTimeout(() => void scanFrame(), 350);
        };
        timer = window.setTimeout(() => void scanFrame(), 400);
      } catch {
        setCameraError("Không thể truy cập camera. Vui lòng cấp quyền hoặc tải ảnh mã QR bên dưới.");
      }
    };

    void startCamera();
    return () => {
      cancelled = true;
      if (timer != null) window.clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onScanned]);

  if (!open) return null;

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
    if (!Detector) {
      setCameraError("Trình duyệt chưa hỗ trợ giải mã ảnh QR tự động. Vui lòng dán chuỗi QR hoặc nhập mã PIN.");
      return;
    }
    try {
      setBusy(true);
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ["qr_code"] });
      const codes = await detector.detect(bitmap);
      if (codes.length > 0 && codes[0].rawValue) {
        await onScanned(codes[0].rawValue);
        onClose();
      } else {
        setCameraError("Không tìm thấy mã QR hợp lệ trong ảnh.");
      }
    } catch {
      setCameraError("Không thể đọc mã QR từ ảnh đã chọn.");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQr.trim()) return;
    setBusy(true);
    try {
      await onScanned(manualQr.trim());
      setManualQr("");
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2236]">
            <QrCode className="h-4 w-4 text-[#0284C7]" />
            <span>Quét mã QR điểm danh</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-slate-950 aspect-video flex items-center justify-center">
          <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-dashed border-sky-400/80" />
        </div>

        {cameraError && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {cameraError}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0F2236] hover:bg-slate-100">
            <Upload className="h-3.5 w-3.5 text-[#0284C7]" />
            <span>Tải ảnh mã QR</span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e)} disabled={busy} />
          </label>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Camera className="h-3.5 w-3.5" /> Đưa mã QR vào khung hình
          </span>
        </div>

        <form onSubmit={(e) => void handleManualSubmit(e)} className="flex gap-2 border-t border-slate-100 pt-3">
          <input
            type="text"
            value={manualQr}
            onChange={(e) => setManualQr(e.target.value)}
            placeholder="Hoặc dán chuỗi JSON/Token từ QR..."
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-[#0284C7] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !manualQr.trim()}
            className="rounded-lg bg-[#0F2236] px-3 py-2 text-xs font-semibold text-white hover:bg-[#173452] disabled:opacity-50"
          >
            Xác nhận
          </button>
        </form>
      </div>
    </div>
  );
};
