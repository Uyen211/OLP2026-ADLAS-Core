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

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Sun, Sunset, Volume2, VolumeX } from "lucide-react";
import { AdlasLogo } from "../../../../components/ui/AdlasLogo";
import { useAuthStore } from "../../../../stores/authStore";
import { HERO_VALUE_PILLS, LANDING_CHAPTERS } from "./landingChapters";
import { LandingAuthPortal, resolveLandingPath } from "./LandingAuthPortal";
import { LandingSkyCanvas, type SkyMode } from "./LandingSkyCanvas";

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { accessToken, me } = useAuthStore();
  const locationState = (location.state as { registeredEmail?: string; message?: string } | null) ?? null;
  const shouldAutoOpenAuth =
    !accessToken &&
    (searchParams.get("login") === "1" ||
      Boolean(locationState?.registeredEmail) ||
      Boolean(locationState?.message));
  const [stage, setStage] = useState(0);
  const [skyMode, setSkyMode] = useState<SkyMode>("twilight");
  const [authOpen, setAuthOpen] = useState(shouldAutoOpenAuth);
  const [hoverGo, setHoverGo] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const wheelLockRef = useRef(0);
  const totalStages = 1 + LANDING_CHAPTERS.length;

  const toggleSound = () => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1100;
      filter.connect(master);
      master.connect(ctx.destination);
      [174.61, 220, 261.63, 329.63].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        g.gain.value = 0.018 / (1 + idx * 0.3);
        osc.connect(g);
        g.connect(filter);
        osc.start();
      });
      audioCtxRef.current = ctx;
      gainRef.current = master;
    }
    const ctx = audioCtxRef.current;
    const gain = gainRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    const next = !soundOn;
    if (gain) {
      gain.gain.setTargetAtTime(next ? 0.5 : 0, ctx.currentTime, 0.3);
    }
    setSoundOn(next);
  };

  useEffect(() => {
    return () => {
      void audioCtxRef.current?.close();
    };
  }, []);

  const stepStage = useCallback(
    (delta: number) => {
      if (authOpen) return;
      setStage((prev) => Math.max(0, Math.min(totalStages - 1, prev + delta)));
    },
    [authOpen, totalStages]
  );

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (authOpen || Math.abs(e.deltaY) < 22) return;
      const now = Date.now();
      if (now - wheelLockRef.current < 480) return;
      wheelLockRef.current = now;
      stepStage(e.deltaY > 0 ? 1 : -1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (authOpen) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") stepStage(1);
      if (e.key === "ArrowUp" || e.key === "PageUp") stepStage(-1);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, [authOpen, stepStage]);

  const handlePrimaryAuth = () => {
    if (accessToken && me) {
      navigate(resolveLandingPath(me.landing));
      return;
    }
    setAuthOpen(true);
  };

  const activeChapter = stage > 0 ? LANDING_CHAPTERS[stage - 1] : null;

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#1a4fa3] text-[#fffdf7] select-none">
      <LandingSkyCanvas skyMode={skyMode} warped={hoverGo || authOpen} storyStage={stage} />

      <header className="fixed inset-x-0 top-0 z-10 flex items-center justify-between px-5 pt-5 sm:px-10 sm:pt-6">
        <button
          type="button"
          onClick={() => {
            setAuthOpen(false);
            setStage(0);
          }}
          aria-label="Về đầu trang ADLAS"
          className="drop-shadow-[0_2px_12px_rgba(12,23,51,0.45)]"
        >
          <AdlasLogo size={36} darkText={false} />
        </button>

        <nav aria-label="Điều hướng giới thiệu" className="flex items-center gap-6 sm:gap-8">
          {LANDING_CHAPTERS.map((chap, idx) => (
            <button
              key={chap.id}
              type="button"
              onClick={() => {
                setAuthOpen(false);
                setStage(idx + 1);
              }}
              className={`hidden text-xs font-semibold uppercase tracking-[0.15em] transition md:inline-block ${
                stage === idx + 1 ? "text-[#fde68a]" : "text-[#fffdf7]/90 hover:text-[#fde68a]"
              }`}
            >
              {chap.navLabel}
            </button>
          ))}
          <Link
            to="/register"
            className="hidden text-xs font-semibold uppercase tracking-[0.14em] text-[#fffdf7]/90 hover:text-[#fde68a] sm:inline-block"
          >
            Đăng ký
          </Link>
          <button
            type="button"
            onClick={handlePrimaryAuth}
            className="inline-flex h-10 items-center rounded-full border-[1.5px] border-[#fffdf7]/65 bg-[#0c1733] px-5 text-sm font-semibold text-[#fffdf7] shadow-lg transition hover:bg-[#fffdf7] hover:text-[#0c1733]"
          >
            {accessToken && me ? "Vào không gian học" : "Đăng nhập"}
          </button>
        </nav>
      </header>

      <main className="relative z-10 flex min-h-screen items-center justify-center px-5 py-24">
        {!authOpen && stage === 0 && (
          <section className="mx-auto max-w-4xl text-center">
            <span className="mb-4 inline-block rounded-full border border-[#fffdf7]/35 bg-[#0c1733]/35 px-4 py-1 font-mono text-xs font-semibold tracking-wider text-[#fde68a] backdrop-blur-md">
              DX-OS Open-Core · Khung đánh giá EBAF · MIT License
            </span>
            <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight text-[#fffdf7] drop-shadow-[0_6px_28px_rgba(12,23,51,0.55)] sm:text-6xl lg:text-7xl">
              Học tập Tương tác &amp; Thẩm định Năng lực Đa chiều.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base font-medium leading-relaxed text-[#fffdf7]/95 drop-shadow sm:text-lg">
              Kết hợp quản trị học vụ, học liệu Socratic AI, vấn đáp Viva Sandbox, khảo thí Autosave 2 tầng và sổ điểm chuẩn Thông tư 08/2021/TT-BGDĐT.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {HERO_VALUE_PILLS.map((pill) => (
                <span
                  key={pill}
                  className="rounded-full border border-[#fffdf7]/30 bg-[#0c1733]/30 px-3.5 py-1 text-xs font-semibold text-[#fde68a] backdrop-blur-sm"
                >
                  {pill}
                </span>
              ))}
            </div>
            <div className="mt-8 flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={handlePrimaryAuth}
                onPointerEnter={() => setHoverGo(true)}
                onPointerLeave={() => setHoverGo(false)}
                aria-label="Mở biểu mẫu đăng nhập ADLAS"
                className="grid h-14 w-14 place-items-center rounded-full border-[1.5px] border-[#fffdf7] bg-[#0c1733]/40 text-[#fffdf7] shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-[#fffdf7] hover:text-[#0c1733]"
              >
                <ArrowRight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setStage(1)}
                className="rounded-full border border-[#fffdf7]/55 bg-[#0c1733]/30 px-5 py-2.5 text-sm font-semibold text-[#fffdf7] backdrop-blur-md transition hover:bg-[#fffdf7] hover:text-[#0c1733]"
              >
                Khám phá quy trình
              </button>
            </div>
          </section>
        )}

        {!authOpen && activeChapter && (
          <section className="mx-auto max-w-5xl text-center">
            <span className="mb-3 inline-block font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#fde68a]">
              {activeChapter.kicker}
            </span>
            <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-[#fffdf7] drop-shadow-[0_6px_24px_rgba(12,23,51,0.55)] sm:text-5xl">
              {activeChapter.title}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm font-medium leading-relaxed text-[#fffdf7]/95 sm:text-base">
              {activeChapter.desc}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-3 text-xs font-semibold text-[#fde68a]">
              {activeChapter.highlights.map((item, i) => (
                <React.Fragment key={item}>
                  {i > 0 && <span className="opacity-50">•</span>}
                  <span>{item}</span>
                </React.Fragment>
              ))}
            </div>
            <div className="mt-7 grid gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
              {activeChapter.cards.map((card) => (
                <div
                  key={card.title}
                  className="rounded-xl border border-[#fffdf7]/25 bg-[#0c1733]/45 p-4 backdrop-blur-md"
                >
                  <h3 className="text-sm font-bold text-[#fde68a]">{card.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#fffdf7]/90">{card.desc}</p>
                </div>
              ))}
            </div>
            <div className="mt-7 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={handlePrimaryAuth}
                className="inline-flex items-center gap-2 rounded-full border-[1.5px] border-[#fffdf7]/75 bg-[#0c1733]/45 px-5 py-2.5 text-xs font-semibold text-[#fffdf7] backdrop-blur-md transition hover:bg-[#fffdf7] hover:text-[#0c1733]"
              >
                <span>{accessToken && me ? "Vào không gian học" : "Mở biểu mẫu đăng nhập"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>
        )}
      </main>

      <LandingAuthPortal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        initialIdentifier={locationState?.registeredEmail ?? ""}
        initialMessage={locationState?.message}
        redirectTarget={searchParams.get("redirect")}
      />

      <div className="fixed bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#fffdf7]/30 bg-[#0c1733]/35 px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#fffdf7]/90 backdrop-blur-md">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: totalStages }, (_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Chặng ${idx + 1}`}
              onClick={() => {
                setAuthOpen(false);
                setStage(idx);
              }}
              className={`h-2 rounded-full transition-all ${
                stage === idx ? "w-5 bg-[#fde68a]" : "w-2 bg-[#fffdf7]/45 hover:bg-[#fffdf7]/80"
              }`}
            />
          ))}
        </div>
        <span className="h-3.5 w-px bg-[#fffdf7]/30" />
        <button
          type="button"
          onClick={() => setSkyMode((m) => (m === "twilight" ? "daylight" : "twilight"))}
          className="inline-flex items-center gap-1.5 normal-case hover:opacity-80"
        >
          {skyMode === "twilight" ? <Sunset className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
          <span>{skyMode === "twilight" ? "Hoàng hôn" : "Thiên thanh"}</span>
        </button>
        <span className="h-3.5 w-px bg-[#fffdf7]/30" />
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label="Âm thanh thư viện"
          className="grid h-5 w-5 place-items-center hover:opacity-80"
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
};
