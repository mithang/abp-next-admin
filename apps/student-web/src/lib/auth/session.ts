import { create } from 'zustand';
import { env } from '@/lib/env';
import { safeInternalPath } from '@/lib/utils';
import {
  createCodeChallenge,
  createCodeVerifier,
  decodeJwtPayload,
  randomString,
} from './pkce';

/**
 * Auth OpenIddict public client + PKCE (CONTRACT: english-center-student-web).
 *
 * Token storage: sessionStorage (theo tab, đóng tab là mất) thay vì localStorage
 * để giảm thời gian tồn tại nếu có XSS; access token hết hạn sẽ refresh bằng
 * refresh_token (scope offline_access). Không lưu secret nào ở client.
 */

const SESSION_KEY = 'ec-student-session';
const PENDING_KEY = 'ec-student-auth-pending';

export interface AuthUser {
  sub?: string;
  name?: string;
  email?: string;
  username?: string;
  roles: string[];
}

interface Session {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  /** epoch ms */
  expiresAt: number;
  user: AuthUser;
}

interface AuthState {
  session: Session | null;
  hydrated: boolean;
  hydrate: () => void;
  setSession: (session: Session | null) => void;
}

function readStoredSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Session;
    if (!parsed.accessToken || !parsed.expiresAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  hydrated: false,
  hydrate: () => set({ session: readStoredSession(), hydrated: true }),
  setSession: (session) => {
    try {
      if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // sessionStorage có thể bị chặn (private mode) — vẫn giữ trong memory.
    }
    set({ session });
  },
}));

export function getAccessToken(): string | null {
  return useAuthStore.getState().session?.accessToken ?? null;
}

interface Discovery {
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint?: string;
  end_session_endpoint?: string;
}

let discoveryCache: Discovery | null = null;

async function discover(): Promise<Discovery> {
  if (discoveryCache) return discoveryCache;
  const fallback: Discovery = {
    authorization_endpoint: `${env.authAuthority}/connect/authorize`,
    token_endpoint: `${env.authAuthority}/connect/token`,
    userinfo_endpoint: `${env.authAuthority}/connect/userinfo`,
    end_session_endpoint: `${env.authAuthority}/connect/logout`,
  };
  try {
    const res = await fetch(`${env.authAuthority}/.well-known/openid-configuration`);
    if (!res.ok) return fallback;
    const data = (await res.json()) as Partial<Discovery>;
    discoveryCache = {
      authorization_endpoint: data.authorization_endpoint ?? fallback.authorization_endpoint,
      token_endpoint: data.token_endpoint ?? fallback.token_endpoint,
      userinfo_endpoint: data.userinfo_endpoint ?? fallback.userinfo_endpoint,
      end_session_endpoint: data.end_session_endpoint ?? fallback.end_session_endpoint,
    };
    return discoveryCache;
  } catch {
    return fallback;
  }
}

/** Redirect URI đăng ký trong CONTRACT: origin + /auth/callback (vi mặc định, không prefix). */
function redirectUri(): string {
  return `${window.location.origin}/auth/callback`;
}

export async function startLogin(returnTo?: string): Promise<void> {
  const verifier = createCodeVerifier();
  const state = randomString(32);
  const nonce = randomString(32);
  const challenge = await createCodeChallenge(verifier);
  sessionStorage.setItem(
    PENDING_KEY,
    JSON.stringify({ verifier, state, nonce, returnTo: safeInternalPath(returnTo) }),
  );
  const discovery = await discover();
  const params = new URLSearchParams({
    client_id: env.authClientId,
    response_type: 'code',
    scope: env.authScope,
    redirect_uri: redirectUri(),
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });
  window.location.assign(`${discovery.authorization_endpoint}?${params.toString()}`);
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
}

function userFromClaims(claims: Record<string, unknown> | null): AuthUser {
  const roleClaim = claims?.['role'] ?? claims?.['roles'];
  const roles = Array.isArray(roleClaim)
    ? roleClaim.map(String)
    : typeof roleClaim === 'string'
      ? [roleClaim]
      : [];
  const str = (key: string) =>
    typeof claims?.[key] === 'string' ? (claims[key] as string) : undefined;
  return {
    sub: str('sub'),
    name: str('name') ?? str('given_name'),
    email: str('email'),
    username: str('preferred_username') ?? str('unique_name'),
    roles,
  };
}

async function fetchUserInfo(
  discovery: Discovery,
  accessToken: string,
  idToken?: string,
): Promise<AuthUser> {
  const fromIdToken = userFromClaims(idToken ? decodeJwtPayload(idToken) : null);
  if (!discovery.userinfo_endpoint) return fromIdToken;
  try {
    const res = await fetch(discovery.userinfo_endpoint, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return fromIdToken;
    const claims = (await res.json()) as Record<string, unknown>;
    const fromUserInfo = userFromClaims(claims);
    return {
      ...fromIdToken,
      ...Object.fromEntries(
        Object.entries(fromUserInfo).filter(([, v]) => v !== undefined && v !== ''),
      ),
      roles: fromUserInfo.roles.length > 0 ? fromUserInfo.roles : fromIdToken.roles,
    };
  } catch {
    return fromIdToken;
  }
}

async function applyTokenResponse(
  discovery: Discovery,
  tokens: TokenResponse,
  previous?: Session | null,
): Promise<Session> {
  const user = await fetchUserInfo(discovery, tokens.access_token, tokens.id_token);
  const session: Session = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? previous?.refreshToken,
    idToken: tokens.id_token ?? previous?.idToken,
    expiresAt: Date.now() + (tokens.expires_in ?? 3600) * 1000,
    user: user.name || user.email || user.sub ? user : (previous?.user ?? user),
  };
  useAuthStore.getState().setSession(session);
  return session;
}

/** Xử lý /auth/callback?code&state — trả đường dẫn quay lại sau đăng nhập. */
export async function handleCallback(search: URLSearchParams): Promise<string> {
  const error = search.get('error');
  if (error) throw new Error(search.get('error_description') ?? error);
  const code = search.get('code');
  const state = search.get('state');
  const rawPending = sessionStorage.getItem(PENDING_KEY);
  sessionStorage.removeItem(PENDING_KEY);
  if (!code || !rawPending) throw new Error('Missing authorization code');
  const pending = JSON.parse(rawPending) as {
    verifier: string;
    state: string;
    returnTo?: string;
  };
  if (!state || state !== pending.state) throw new Error('State mismatch');

  const discovery = await discover();
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: env.authClientId,
    code,
    redirect_uri: redirectUri(),
    code_verifier: pending.verifier,
  });
  const res = await fetch(discovery.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) throw new Error(`Token exchange failed (${res.status})`);
  const tokens = (await res.json()) as TokenResponse;
  await applyTokenResponse(discovery, tokens);
  return safeInternalPath(pending.returnTo);
}

let refreshPromise: Promise<boolean> | null = null;

/** Refresh access token (gộp các lần gọi song song thành một). */
export function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const session = useAuthStore.getState().session;
    if (!session?.refreshToken) return false;
    try {
      const discovery = await discover();
      const body = new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: env.authClientId,
        refresh_token: session.refreshToken,
      });
      const res = await fetch(discovery.token_endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      if (!res.ok) {
        useAuthStore.getState().setSession(null);
        return false;
      }
      const tokens = (await res.json()) as TokenResponse;
      await applyTokenResponse(discovery, tokens, session);
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function logout(): Promise<void> {
  const session = useAuthStore.getState().session;
  useAuthStore.getState().setSession(null);
  try {
    const discovery = await discover();
    if (discovery.end_session_endpoint) {
      const params = new URLSearchParams({
        post_logout_redirect_uri: `${window.location.origin}/`,
      });
      if (session?.idToken) params.set('id_token_hint', session.idToken);
      window.location.assign(`${discovery.end_session_endpoint}?${params.toString()}`);
      return;
    }
  } catch {
    // Bỏ qua — vẫn về trang chủ.
  }
  window.location.assign('/');
}
