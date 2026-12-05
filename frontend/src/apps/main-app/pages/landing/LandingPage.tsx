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
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Volume2, VolumeX } from "lucide-react";
import { AdlasLogo } from "../../../../components/ui/AdlasLogo";
import { useAuthStore } from "../../../../stores/authStore";
import { type AuthPortalMode, LandingAuthPortal, resolveLandingPath } from "./LandingAuthPortal";
import { LandingStageHero } from "./LandingStageHero";
import { LandingStageRolesAndMore } from "./LandingStageRolesAndMore";
import { LandingStageWhyPipeline } from "./LandingStageWhyPipeline";
import "./landing.css";

const LandingSkyCanvas = React.lazy(() =>
  import("./LandingSkyCanvas").then((m) => ({ default: m.LandingSkyCanvas }))
);

const NAV_LINKS = [
  { idx: 1, label: "Vì sao A!HOC" },
  { idx: 2, label: "Quy trình" },
  { idx: 3, label: "Vai trò" },
  { idx: 4, label: "Mã nguồn mở" },
  { idx: 5, label: "FAQ" },
];

const TOTAL_STAGES = 7;

function resolveAuthRoute(pathname: string): { open: boolean; mode: AuthPortalMode } {
  if (pathname === "/login") return { open: true, mode: "login" };
  if (pathname === "/register") return { open: true, mode: "register" };
  if (pathname === "/forgot-password") return { open: true, mode: "forgot" };
  if (pathname === "/reset-password") return { open: true, mode: "reset" };
  return { open: false, mode: "login" };
}

const MODE_TO_PATH: Record<AuthPortalMode, string> = {
  login: "/login",
  register: "/register",
  forgot: "/forgot-password",
  reset: "/reset-password",
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { accessToken, me } = useAuthStore();

  const routeState = resolveAuthRoute(location.pathname);
  const authOpen = routeState.open;
  const authMode = routeState.mode;

  const [uiOn, setUiOn] = useState(false);
  const [stage, setStage] = useState(0);
  const [soundOn, setSoundOn] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const lockUntilRef = useRef(0);
  const touchYRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  const isAuthenticated = Boolean(accessToken && me);

  useEffect(() => {
    const timer = window.setTimeout(() => setUiOn(true), 100);
    return () => window.clearTimeout(timer);
  }, []);

  const openAuthMode = useCallback(
    (mode: AuthPortalMode) => {
      if (accessToken && me) {
        navigate(resolveLandingPath(me.landing));
        return;
      }
      navigate(MODE_TO_PATH[mode] + location.search);
    },
    [accessToken, location.search, me, navigate]
  );

  const closeAuth = useCallback(() => {
    navigate("/");
  }, [navigate]);

  const getActiveStageEl = useCallback(() => {
    return rootRef.current?.querySelectorAll<HTMLElement>(".stage")[stage] ?? null;
  }, [stage]);

  const canScrollStage = useCallback(
    (dir: number) => {
      const el = getActiveStageEl();
      if (!el) return false;
      return dir > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
    },
    [getActiveStageEl]
  );

  const showStage = useCallback((nextIdx: number, fromEnd = false) => {
    const clamped = Math.max(0, Math.min(TOTAL_STAGES - 1, nextIdx));
    setStage(clamped);
    window.requestAnimationFrame(() => {
      const el = rootRef.current?.querySelectorAll<HTMLElement>(".stage")[clamped];
      if (el) el.scrollTop = fromEnd ? el.scrollHeight : 0;
    });
  }, []);

  const stepStage = useCallback(
    (dir: number) => {
      const now = performance.now();
      if (now < lockUntilRef.current) {
        lockUntilRef.current = Math.max(lockUntilRef.current, now + 180);
        return;
      }
      lockUntilRef.current = now + 750;
      if (dir > 0 && stage === TOTAL_STAGES - 1) {
        openAuthMode("login");
        return;
      }
      showStage(stage + dir, dir < 0);
    },
    [openAuthMode, showStage, stage]
  );

  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (authOpen || e.ctrlKey || Math.abs(e.deltaY) < 4) return;
      const dir = Math.sign(e.deltaY);
      if (canScrollStage(dir)) {
        const el = getActiveStageEl();
        if (el && !el.contains(e.target as Node)) el.scrollTop += e.deltaY;
        lockUntilRef.current = performance.now() + 350;
        return;
      }
      stepStage(dir);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchYRef.current = e.touches[0].clientY;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (touchYRef.current === null || authOpen) return;
      const dy = touchYRef.current - e.changedTouches[0].clientY;
      touchYRef.current = null;
      if (Math.abs(dy) < 55) return;
      const dir = Math.sign(dy);
      if (!canScrollStage(dir)) stepStage(dir);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && authOpen) return closeAuth();
      if (authOpen || (e.target as HTMLElement)?.closest("input, button, a, summary")) return;
      const dir = ["ArrowDown", "PageDown"].includes(e.key)
        ? 1
        : ["ArrowUp", "PageUp"].includes(e.key)
          ? -1
          : 0;
      if (!dir) return;
      e.preventDefault();
      if (canScrollStage(dir)) {
        const el = getActiveStageEl();
        if (el) el.scrollTop += dir * 120;
      } else {
        stepStage(dir);
      }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [authOpen, canScrollStage, closeAuth, getActiveStageEl, stepStage]);

  const toggleSound = () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 1400;
      filter.connect(master);
      master.connect(ctx.destination);
      [174.61, 220, 261.63, 329.63, 392].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.value = freq;
        g.gain.value = 0.02 / (1 + idx * 0.25);
        osc.connect(g);
        g.connect(filter);
        osc.start();
      });
      audioCtxRef.current = ctx;
      gainRef.current = master;
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    const next = !soundOn;
    gainRef.current?.gain.setTargetAtTime(next ? 0.55 : 0, ctx.currentTime, 0.35);
    setSoundOn(next);
  };

  useEffect(() => {
    return () => {
      void audioCtxRef.current?.close();
    };
  }, []);

  const skyBackdrop = (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
      style={{
        background: "linear-gradient(180deg, #0847b8 0%, #1372dc 32%, #42a5ee 64%, #a6ddfa 100%)",
      }}
    />
  );

  if (authOpen) {
    return (
      <div className="relative min-h-screen flex items-center justify-center p-4 overflow-hidden bg-gradient-to-b from-[#B8E3FF] via-[#DCF1FF] to-[#F5FAFF]">
        {/* Concentric subtle rings behind the card */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-[460px] w-[460px] rounded-full border border-white/35" />
          <div className="absolute h-[640px] w-[640px] rounded-full border border-white/35" />
          <div className="absolute h-[840px] w-[840px] rounded-full border border-white/25" />
        </div>

        {/* Soft bottom clouds */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden">
          <div className="absolute -bottom-16 -left-16 h-48 w-96 rounded-full bg-white/75 blur-2xl" />
          <div className="absolute -bottom-20 left-1/4 h-52 w-[28rem] rounded-full bg-white/85 blur-2xl" />
          <div className="absolute -bottom-16 right-1/4 h-48 w-96 rounded-full bg-white/80 blur-2xl" />
          <div className="absolute -bottom-20 -right-12 h-52 w-[26rem] rounded-full bg-white/75 blur-2xl" />
        </div>

        <LandingAuthPortal
          open={authOpen}
          mode={authMode}
          onModeChange={(m) => {
            const qs = searchParams.toString();
            navigate(qs ? `${MODE_TO_PATH[m]}?${qs}` : MODE_TO_PATH[m]);
          }}
          onClose={closeAuth}
          redirectTarget={searchParams.get("redirect")}
          resetToken={searchParams.get("token") ?? ""}
        />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="adlas-landing2">
      <React.Suspense fallback={skyBackdrop}>
        <LandingSkyCanvas warped={false} storyStage={stage} />
      </React.Suspense>

      <div className={`ui ${uiOn ? "on" : ""} ${authOpen ? "auth-open" : ""}`}>
        <header>
          <button
            type="button"
            onClick={() => {
              if (authOpen) closeAuth();
              showStage(0);
            }}
            aria-label="ADLAS"
          >
            <AdlasLogo size={36} darkText={false} />
          </button>

          <nav aria-label="Điều hướng chính">
            {NAV_LINKS.map((item) => (
              <button
                key={item.idx}
                type="button"
                className={!authOpen && stage === item.idx ? "active" : undefined}
                onClick={() => {
                  if (authOpen) closeAuth();
                  showStage(item.idx);
                }}
              >
                {item.label}
              </button>
            ))}
            <button type="button" className="pill" onClick={() => openAuthMode("login")}>
              {isAuthenticated ? "Vào không gian học" : "Đăng nhập"}
            </button>
          </nav>
        </header>

        <LandingStageHero
          active={stage === 0}
          isAuthenticated={isAuthenticated}
          onOpenAuth={(m) => openAuthMode(m)}
          onJumpStage={(idx) => showStage(idx)}
        />
        <LandingStageWhyPipeline activeStage={stage} />
        <LandingStageRolesAndMore
          activeStage={stage}
          isAuthenticated={isAuthenticated}
          onOpenAuth={(m) => openAuthMode(m)}
        />

        <LandingAuthPortal
          open={authOpen}
          mode={authMode}
          onModeChange={(m) => {
            const qs = searchParams.toString();
            navigate(qs ? `${MODE_TO_PATH[m]}?${qs}` : MODE_TO_PATH[m]);
          }}
          onClose={closeAuth}
          redirectTarget={searchParams.get("redirect")}
          resetToken={searchParams.get("token") ?? ""}
        />

        <div className="corner">
          <button type="button" onClick={() => stepStage(1)}>
            Cuộn để khám phá ↓
          </button>
          <i />
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundOn}
            aria-label="Âm thanh thư viện"
            className="grid h-5 w-5 place-items-center"
          >
            {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
