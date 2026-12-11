import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** Native: SecureStore (Keychain/Keystore). Web export: localStorage (SecureStore không có trên web). */
const isWeb = Platform.OS === 'web';

async function getItem(key: string): Promise<string | null> {
  try {
    if (isWeb) return globalThis.localStorage?.getItem(key) ?? null;
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}
async function setItem(key: string, value: string): Promise<void> {
  if (isWeb) globalThis.localStorage?.setItem(key, value);
  else await SecureStore.setItemAsync(key, value);
}
async function deleteItem(key: string): Promise<void> {
  try {
    if (isWeb) globalThis.localStorage?.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  } catch {
    // bỏ qua
  }
}

const ACCESS = 'englishcenter.accessToken';
const REFRESH = 'englishcenter.refreshToken';
const ID = 'englishcenter.idToken';
const EXPIRES_AT = 'englishcenter.expiresAt';

export interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  idToken?: string;
  expiresIn?: number;
}

export async function saveTokens(tokens: TokenSet): Promise<void> {
  await setItem(ACCESS, tokens.accessToken);
  if (tokens.refreshToken) await setItem(REFRESH, tokens.refreshToken);
  if (tokens.idToken) await setItem(ID, tokens.idToken);
  if (tokens.expiresIn) {
    await setItem(EXPIRES_AT, String(Date.now() + tokens.expiresIn * 1000));
  }
}
export const getAccessToken = () => getItem(ACCESS);
export const getRefreshToken = () => getItem(REFRESH);
export const getIdToken = () => getItem(ID);
export async function getExpiresAt(): Promise<number | null> {
  const v = await getItem(EXPIRES_AT);
  const n = v ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}
export async function clearTokens(): Promise<void> {
  await Promise.all([ACCESS, REFRESH, ID, EXPIRES_AT].map(deleteItem));
}
