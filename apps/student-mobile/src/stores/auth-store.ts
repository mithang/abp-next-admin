import { create } from 'zustand';
import { setTokenProvider, setUnauthorizedHandler } from '../lib/api-client';
import { queryClient } from '../lib/query-client';
import { getMyProfile } from '../features/auth/api';
import { getValidAccessToken, logout, refreshAccessToken } from '../features/auth/oidc';
import { getAccessToken } from '../features/auth/token-storage';

interface AuthStore {
  status: 'loading' | 'authenticated' | 'unauthenticated';
  userName: string | null;
  bootstrap: () => Promise<void>;
  setAuthenticated: () => Promise<void>;
  signOut: () => Promise<void>;
}

setTokenProvider(() => getValidAccessToken());

async function loadUserName(): Promise<string | null> {
  try {
    const p = await getMyProfile();
    return [p.name, p.surname].filter(Boolean).join(' ') || p.userName || null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthStore>((set) => ({
  status: 'loading',
  userName: null,
  bootstrap: async () => {
    const token = await getAccessToken();
    if (!token) {
      set({ status: 'unauthenticated', userName: null });
      return;
    }
    const valid = await getValidAccessToken();
    if (!valid) {
      set({ status: 'unauthenticated', userName: null });
      return;
    }
    set({ status: 'authenticated', userName: await loadUserName() });
  },
  setAuthenticated: async () => {
    set({ status: 'authenticated', userName: await loadUserName() });
  },
  signOut: async () => {
    await logout();
    queryClient.clear();
    set({ status: 'unauthenticated', userName: null });
  },
}));

// 401: thử refresh một lần; vẫn lỗi thì về login (route guard xử lý).
let handling401 = false;
setUnauthorizedHandler(() => {
  if (handling401) return;
  handling401 = true;
  void (async () => {
    const refreshed = await refreshAccessToken();
    handling401 = false;
    if (!refreshed) {
      useAuthStore.setState({ status: 'unauthenticated', userName: null });
    }
  })();
});
