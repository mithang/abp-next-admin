import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { config } from '../../lib/config';
import {
  clearTokens,
  getAccessToken,
  getExpiresAt,
  getRefreshToken,
  saveTokens,
  type TokenSet,
} from './token-storage';

WebBrowser.maybeCompleteAuthSession();

/** Redirect đăng ký trong OpenIddict: englishcenter://auth (CONTRACT). */
export const redirectUri = AuthSession.makeRedirectUri({
  scheme: config.redirectScheme,
  path: config.redirectPath,
});

let discoveryCache: AuthSession.DiscoveryDocument | null = null;
export async function discover(): Promise<AuthSession.DiscoveryDocument> {
  if (!discoveryCache) {
    discoveryCache = await AuthSession.fetchDiscoveryAsync(config.authority);
  }
  return discoveryCache;
}

export async function exchangeCode(
  discovery: AuthSession.DiscoveryDocument,
  request: AuthSession.AuthRequest,
  code: string,
): Promise<TokenSet> {
  const result = await AuthSession.exchangeCodeAsync(
    {
      clientId: config.clientId,
      code,
      redirectUri,
      extraParams: { code_verifier: request.codeVerifier ?? '' },
    },
    discovery,
  );
  const tokens: TokenSet = {
    accessToken: result.accessToken,
    refreshToken: result.refreshToken ?? undefined,
    idToken: result.idToken ?? undefined,
    expiresIn: result.expiresIn,
  };
  await saveTokens(tokens);
  return tokens;
}

let refreshInFlight: Promise<string | null> | null = null;

/** Refresh token thật (offline_access), single-flight tránh gọi trùng. */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) return null;
        const discovery = await discover();
        const result = await AuthSession.refreshAsync(
          { clientId: config.clientId, refreshToken, scopes: config.scopes },
          discovery,
        );
        await saveTokens({
          accessToken: result.accessToken,
          refreshToken: result.refreshToken ?? refreshToken,
          idToken: result.idToken ?? undefined,
          expiresIn: result.expiresIn,
        });
        return result.accessToken;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/** Token còn hạn (trừ 30s skew) hoặc refresh; null nếu không còn phiên. */
export async function getValidAccessToken(): Promise<string | null> {
  const [token, expiresAt] = await Promise.all([getAccessToken(), getExpiresAt()]);
  if (!token) return null;
  if (expiresAt && expiresAt - Date.now() < 30_000) {
    return (await refreshAccessToken()) ?? token;
  }
  return token;
}

/** Logout thật: revoke refresh token ở server (nếu có endpoint) + xóa local. */
export async function logout(): Promise<void> {
  try {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      const discovery = await discover().catch(() => null);
      if (discovery?.revocationEndpoint) {
        await AuthSession.revokeAsync(
          { clientId: config.clientId, token: refreshToken },
          discovery,
        ).catch(() => undefined);
      }
    }
  } finally {
    await clearTokens();
  }
}
