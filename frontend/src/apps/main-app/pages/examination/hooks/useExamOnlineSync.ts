/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { useEffect } from "react";
import type { AttemptStartResponse } from "../../../../../types/examination";
import { showToast } from "../../../components/Toast";
import type { SyncStatus } from "./useExamSession";

export function useExamOnlineSync(params: {
  attempt: AttemptStartResponse | null;
  autoSubmittedRef: React.MutableRefObject<boolean>;
  debounceTimerRef: React.MutableRefObject<number | null>;
  setRemainingSeconds: React.Dispatch<React.SetStateAction<number>>;
  setIsOffline: (v: boolean) => void;
  setSyncStatus: (v: SyncStatus) => void;
  handleFinalSubmit: (isAutoTimeout?: boolean) => Promise<void>;
  flushAutosave: (submissionId: string) => Promise<void>;
}) {
  const {
    attempt, autoSubmittedRef, debounceTimerRef, setRemainingSeconds,
    setIsOffline, setSyncStatus, handleFinalSubmit, flushAutosave,
  } = params;

  useEffect(() => {
    if (!attempt) return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            void handleFinalSubmit(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [attempt, autoSubmittedRef, handleFinalSubmit, setRemainingSeconds]);

  useEffect(() => {
    if (!attempt) return;
    const handleOffline = () => { setIsOffline(true); setSyncStatus("offline"); };
    const handleOnline = () => {
      setIsOffline(false);
      showToast("info", "Đã khôi phục kết nối mạng. Đang đồng bộ bản nháp lên máy chủ...");
      void flushAutosave(attempt.submission_id);
    };
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [attempt, flushAutosave, setIsOffline, setSyncStatus]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) window.clearTimeout(debounceTimerRef.current);
    };
  }, [debounceTimerRef]);
}
