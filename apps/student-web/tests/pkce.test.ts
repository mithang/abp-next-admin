import { describe, expect, it } from 'vitest';
import {
  base64UrlEncode,
  createCodeChallenge,
  createCodeVerifier,
  decodeJwtPayload,
} from '@/lib/auth/pkce';

describe('PKCE', () => {
  it('tạo code_verifier đúng độ dài và tập ký tự RFC 7636', () => {
    const verifier = createCodeVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]+$/);
  });

  it('code_challenge khớp vector mẫu RFC 7636 Appendix B', async () => {
    const challenge = await createCodeChallenge(
      'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
    );
    expect(challenge).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });

  it('base64url không chứa +, / và padding', () => {
    expect(base64UrlEncode(new Uint8Array([251, 255, 254]))).toBe('-__-');
  });

  it('decode JWT payload có tiếng Việt', () => {
    const payload = base64UrlEncode(
      new TextEncoder().encode(JSON.stringify({ name: 'Học viên', role: 'Student' })),
    );
    expect(decodeJwtPayload(`header.${payload}.signature`)).toEqual({
      name: 'Học viên',
      role: 'Student',
    });
    expect(decodeJwtPayload('khong-phai-jwt')).toBeNull();
  });
});
