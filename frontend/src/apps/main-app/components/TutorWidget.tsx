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

import { Mic, Minus, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ApiError, httpRawRequest, httpRequest } from "../../../services/httpClient";
import { useAuthStore } from "../../../stores/authStore";
import { latestExamCourse, useExamGuard, useSyncExamGuard } from "../../../stores/examGuard";

import { showToast } from "./Toast";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";

const drafts = new Map<string, string>();

interface Source {
  id: string;
  position: number;
  title: string;
}
interface Turn {
  request_id: string;
  question: string;
  status: string;
  answer: { text: string; source?: Source; sources?: Source[] } | null;
}
interface Snapshot {
  conversation_id: string | null;
  turns: Turn[];
  suggestions: string[];
}
interface SpeechInput {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

function failure(problem: unknown): string {
  if (problem instanceof ApiError && problem.code === "E-13") {
    useExamGuard.setState({ locked: true });
    const detail = problem.rawDetail as { audit_recorded?: boolean } | undefined;
    const message = detail?.audit_recorded
      ? "Thao tác mở công cụ hỗ trợ trong giờ thi đã được ghi vào nhật ký."
      : "Gia sư AI đang tạm khóa trong thời gian làm bài thi.";
    showToast(detail?.audit_recorded ? "error" : "warning", message);
    return message;
  }
  return problem instanceof Error ? problem.message : "Không thể kết nối gia sư.";
}

function Chat({ course, title, actor }: { course: string; title: string; actor: string }) {
  const draftKey = `${actor}:${course}`;
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [draft, setDraft] = useState(() => drafts.get(draftKey) ?? "");
  useEffect(() => { drafts.set(draftKey, draft); }, [draftKey, draft]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const speech = useRef<SpeechInput | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const messages = useRef<HTMLDivElement>(null);
  const context = useExamGuard((state) => state.context);
  const path = `/courses/${course}/learning/tutor`;
  const host = window as Window & {
    SpeechRecognition?: new () => SpeechInput;
    webkitSpeechRecognition?: new () => SpeechInput;
  };
  const recognize = host.SpeechRecognition ?? host.webkitSpeechRecognition;

  useEffect(() => () => {
    pending.current?.abort();
    if (speech.current) {
      speech.current.onresult = null;
      speech.current.onerror = null;
      speech.current.onend = null;
      speech.current.abort();
    }
  }, []);
  useEffect(() => {
    if (open && snapshot) input.current?.focus();
  }, [open, Boolean(snapshot)]);
  useEffect(() => {
    messages.current?.scrollTo(0, messages.current.scrollHeight);
  }, [snapshot?.turns.length, busy]);

  function close() {
    speech.current?.abort();
    setOpen(false);
    window.requestAnimationFrame(() => launcher.current?.focus());
  }

  async function launch() {
    setOpen(true);
    setError("");
    const request = new AbortController();
    pending.current = request;
    try {
      setSnapshot(await httpRequest<Snapshot>(`${path}/open`, {
        method: "POST", signal: request.signal, body: {
          request_id: crypto.randomUUID(), ...(context?.course === course ? context : {}),
        },
      }));
    } catch (problem) {
      if (!request.signal.aborted) setError(failure(problem));
    }
  }

  async function submit() {
    const question = draft.trim();
    if (busy || !question || !snapshot?.conversation_id) return;
    setBusy(true);
    setError("");
    const request = new AbortController();
    pending.current = request;
    try {
      const requestId = crypto.randomUUID();
      const res = await httpRawRequest(`${path}/turns/stream`, {
        method: "POST", signal: request.signal, headers: { Accept: "text/event-stream" },
        body: { question, request_id: requestId, conversation_id: snapshot.conversation_id,
          ...(context?.course === course ? context : {}) },
      });
      if (!res.body) throw new Error("Không nhận được phản hồi của gia sư.");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary = buffer.indexOf("\n\n");
          while (boundary >= 0) {
            const event = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            if (request.signal.aborted || useExamGuard.getState().locked) return;
            if (event.startsWith("event: accepted")) {
              setDraft((old) => old.trim() === question ? "" : old);
              setSnapshot((old) => old && ({ ...old, turns: [
                ...old.turns, { request_id: requestId, question, status: "pending", answer: null },
              ] }));
            }
            if (event.startsWith("event: error")) {
              const detail = JSON.parse(event.split("\ndata: ")[1]);
              if (detail.code === "E-13") useExamGuard.setState({ locked: true });
              throw new Error(detail.message);
            }
            if (event.startsWith("event: result")) {
              const turn: Turn = JSON.parse(event.split("\ndata: ")[1]);
              setSnapshot((old) => old && ({ ...old, turns: old.turns.map((item) =>
                item.request_id === turn.request_id ? turn : item) }));
            }
            boundary = buffer.indexOf("\n\n");
          }
        }
      } finally {
        await reader.cancel();
      }
      setSnapshot(await httpRequest<Snapshot>(`${path}/conversation`, { signal: request.signal }));
    } catch (problem) {
      if (!request.signal.aborted) setError(failure(problem));
    } finally {
      setBusy(false);
    }
  }

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  async function clear() {
    setConfirmClearOpen(false);
    try {
      await httpRequest(`${path}/conversation`, { method: "DELETE" });
      setDraft("");
      await launch();
    } catch (problem) { setError(failure(problem)); }
  }

  function dictate() {
    if (listening) { speech.current?.abort(); return; }
    if (!recognize) return;
    const driver = new recognize();
    speech.current = driver;
    driver.lang = "vi-VN";
    driver.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript;
      if (transcript && !useExamGuard.getState().locked) setDraft((old) => `${old} ${transcript}`.trim().slice(0, 2000));
    };
    driver.onerror = () => { setListening(false); setError("Không nhận được giọng nói. Bạn có thể tiếp tục gõ."); };
    driver.onend = () => setListening(false);
    try { driver.start(); setListening(true); }
    catch { setError("Không thể bật micro."); }
  }

  if (!open) return (
    <button ref={launcher} type="button" onClick={() => void launch()}
      aria-label="Gia sư Socratic 24/7"
      title="Mở Gia sư Socratic 24/7"
      className="fixed bottom-5 right-5 z-[80] flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#0284C7] to-[#0369A1] text-white shadow-[0_10px_28px_-6px_rgba(2,132,199,0.55)] transition-transform hover:scale-105">
      <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 4l4 2h8l4-2v9a8 8 0 0 1-16 0z"/><circle cx="8.5" cy="11" r="2"/><circle cx="15.5" cy="11" r="2"/><path d="m10.5 15 1.5 2 1.5-2"/></svg>
    </button>
  );

  return (
    <section aria-label={`Gia sư Tự học Môn ${title}`} onKeyDown={(event) => { if (event.key === "Escape") close(); }}
      className="fixed bottom-3 right-3 z-[80] flex max-h-[min(38rem,90dvh)] w-[min(25rem,calc(100vw-1.5rem))] flex-col rounded-[22px] glass-surface-3 text-[#0F172A]">
      <header className="flex items-start justify-between gap-2 border-b p-4">
        <div><h2 className="font-semibold">Gia sư Tự học Môn {title}</h2>
          <p className="mt-1 text-xs text-slate-600">Kiến thức bám sát Giáo trình & Bài giảng của môn</p></div>
        <button type="button" aria-label="Xóa hội thoại" title="Xóa hội thoại" disabled={busy} onClick={() => setConfirmClearOpen(true)}><Trash2 size={18} /></button>
        <button type="button" aria-label="Thu nhỏ" title="Thu nhỏ cửa sổ gia sư" onClick={close}><Minus size={18} /></button>
      </header>
      <div ref={messages} role="log" aria-live="polite" className="min-h-20 flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {!snapshot?.turns.length && <p>Bạn đang vướng ở phần nào của bài học?</p>}
        {!snapshot?.turns.length && snapshot?.suggestions.map((suggestion) => (
          <button key={suggestion} type="button" onClick={() => setDraft(suggestion)} className="block rounded-lg border p-2 text-left">{suggestion}</button>
        ))}
        {snapshot?.turns.map((turn) => (
          <div key={turn.request_id} className="space-y-2">
            <p className="ml-6 rounded-xl bg-sky-50 p-3">{turn.question}</p>
            {turn.status === "interrupted" && <p className="text-slate-500">Lượt hỏi đã gián đoạn.</p>}
            {turn.answer && <div className="mr-6 rounded-xl bg-slate-50 p-3">
              <p className="whitespace-pre-line">{turn.answer.text}</p>
              {(turn.answer.sources ?? (turn.answer.source ? [turn.answer.source] : [])).map((source) => (
                <Link key={`${source.id}:${source.position}`} onClick={close} className="mt-2 block text-blue-700 underline"
                  to={source.id === "syllabus" ? `/courses/${course}` :
                    `/courses/${course}/materials?tutorMaterial=${encodeURIComponent(source.id)}&position=${source.position}`}>
                  {source.title}{source.id !== "syllabus" && ` · Vị trí ${source.position}`}
                </Link>
              ))}
            </div>}
          </div>
        ))}
        {busy && <p role="status">Đang tìm học liệu liên quan…</p>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </div>
      <form className="flex items-end gap-2 border-t p-3" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <textarea ref={input} aria-label="Câu hỏi" placeholder="Nhập câu hỏi" maxLength={2000} rows={2}
          value={draft} onChange={(event) => setDraft(event.target.value)} className="min-w-0 flex-1 rounded-lg border p-2 text-sm" />
        <button type="button" title={recognize ? "Nhập giọng nói" : "Trình duyệt chưa hỗ trợ micro"}
          aria-label="Nhập giọng nói" aria-pressed={listening} disabled={!recognize} onClick={dictate}><Mic size={20} /></button>
        <button type="submit" title="Gửi câu hỏi" aria-label="Gửi câu hỏi"
          disabled={busy || !draft.trim() || !snapshot?.conversation_id} className="rounded-lg bg-slate-900 p-2 text-white disabled:opacity-40"><Send size={18} /></button>
      </form>
      <ConfirmDialog
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={() => void clear()}
        title="Xóa hội thoại tự học"
        description="Xóa toàn bộ lịch sử hội thoại tự học với Gia sư Socratic của môn này?"
        confirmLabel="Xóa hội thoại"
        variant="danger"
      />
    </section>
  );
}

export function TutorWidget() {
  const { pathname } = useLocation();
  const me = useAuthStore((state) => state.me);
  const token = useAuthStore((state) => state.accessToken);
  const actor = token ? me?.id : undefined;
  useSyncExamGuard(actor);
  useEffect(() => {
    for (const key of drafts.keys()) if (!actor || !key.startsWith(`${actor}:`)) drafts.delete(key);
  }, [actor]);
  const locked = useExamGuard((state) => state.locked || state.actor !== actor);
  const routeCourse = /^\/courses\/([^/]+)(?:\/|$)/.exec(pathname)?.[1];
  const course = routeCourse ?? (pathname === "/courses" ? latestExamCourse(actor) : undefined);
  const role = me?.course_roles.find((item) => item.course_id === course && item.role === "STUDENT");
  if (!actor || !course || !role || locked || pathname.endsWith("/take") || pathname.endsWith("/take-strict") || pathname.startsWith("/viva/")) return null;
  return <Chat key={`${actor}:${course}`} actor={actor} course={course} title={role.course_name ?? role.course_code ?? "của bạn"} />;
}
