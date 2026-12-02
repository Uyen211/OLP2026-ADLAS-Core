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

import { useEffect } from "react";
import { create } from "zustand";
import { httpRequest } from "../services/httpClient";

interface Guard {
  actor: string | undefined;
  locked: boolean;
  context?: { material_id: string; section_index: number; course: string };
}

export const useExamGuard = create<Guard>(() => ({ actor: undefined, locked: true }));
let generation = 0;
let starting = false;
const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("adlas-exam");
const eventName = "adlas-exam-state";

export function notifyExamState(actor: string, pending = false) {
  starting = pending;
  generation++;
  useExamGuard.setState({ locked: true });
  channel?.postMessage({ actor, pending });
  window.dispatchEvent(new Event(eventName));
}

export function useSyncExamGuard(actor: string | undefined) {
  useEffect(() => {
    starting = false;
    useExamGuard.setState({ actor, locked: true, context: undefined });
    if (!actor) return;
    let active = true;
    let remoteUntil = 0;
    const refresh = async () => {
      const request = ++generation;
      if (starting || remoteUntil > Date.now()) return;
      try {
        const result = await httpRequest<{ is_ai_locked: boolean }>("/examinations/ai-lock-status");
        if (active && request === generation) useExamGuard.setState({ locked: result.is_ai_locked });
      } catch {
        if (active && request === generation) useExamGuard.setState({ locked: true });
      }
    };
    const verify = () => {
      useExamGuard.setState({ locked: true });
      void refresh();
    };
    const focus = () => { if (document.visibilityState === "visible") verify(); };
    const offline = () => {
      generation++;
      useExamGuard.setState({ locked: true });
    };
    const broadcast = (event: MessageEvent) => {
      if (event.data?.actor !== actor) return;
      remoteUntil = event.data.pending ? Date.now() + 8000 : 0;
      offline();
      void refresh();
    };
    channel?.addEventListener("message", broadcast);
    window.addEventListener("focus", focus);
    window.addEventListener("online", verify);
    window.addEventListener("offline", offline);
    window.addEventListener(eventName, verify);
    document.addEventListener("visibilitychange", focus);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);
    void refresh();
    return () => {
      active = false;
      generation++;
      window.clearInterval(timer);
      channel?.removeEventListener("message", broadcast);
      window.removeEventListener("focus", focus);
      window.removeEventListener("online", verify);
      window.removeEventListener("offline", offline);
      window.removeEventListener(eventName, verify);
      document.removeEventListener("visibilitychange", focus);
    };
  }, [actor]);
}

export function rememberExamCourse(actor: string, course: string) {
  try { sessionStorage.setItem("adlas-latest-exam", JSON.stringify({ actor, course, at: Date.now() })); }
  catch { /* Exam navigation still works without storage. */ }
}

export function latestExamCourse(actor: string | undefined): string | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem("adlas-latest-exam") ?? "null");
    if (value && value.actor === actor && Date.now() - value.at < 86400000) return value.course;
  } catch { /* The course list still works without storage. */ }
  return undefined;
}
