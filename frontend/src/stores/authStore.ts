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

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { clearAllSwrCaches } from "../core/utils/swrCache";
import { registerAuthSessionBridge } from "../services/httpClient";
import type { MeResponse, TokenResponse } from "../types/auth";

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  me: MeResponse | null;
  pendingMfaToken: string | null;
  setSession: (payload: TokenResponse) => void;
  setMe: (me: MeResponse) => void;
  setPendingMfaToken: (token: string | null) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      me: null,
      pendingMfaToken: null,
      setSession: (payload) =>
        set((state) => {
          if (state.me?.id && state.me.id !== payload.user?.id) {
            clearAllSwrCaches();
          }
          return {
            accessToken: payload.access_token,
            refreshToken: payload.refresh_token,
            me: payload.user,
            pendingMfaToken: null,
          };
        }),
      setMe: (me) => set({ me }),
      setPendingMfaToken: (token) => set({ pendingMfaToken: token }),
      clearSession: () => {
        clearAllSwrCaches();
        set({
          accessToken: null,
          refreshToken: null,
          me: null,
          pendingMfaToken: null,
        });
      },
    }),
    {
      name: "adlas-auth-storage",
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        me: state.me,
      }),
    }
  )
);

registerAuthSessionBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokensRefreshed: (tokens) => useAuthStore.getState().setSession(tokens),
  onAuthFailure: () => useAuthStore.getState().clearSession(),
});
