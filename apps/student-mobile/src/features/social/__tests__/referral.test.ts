import {
  buildApplyBody,
  formatReferralDate,
  localizedShareText,
  normalizeVnPhone,
  parseReferralApplyResult,
  parseReferralMe,
  parseReferralStatus,
  validateReferralForm,
} from '../referral';

const meDto = {
  code: 'AN2026',
  shareTextVi: 'Học cùng mình nhé! Mã: AN2026',
  shareTextEn: 'Learn with me! Code: AN2026',
  rewardPerConversion: 50,
  totalReferred: 3,
  pendingCount: 1,
  convertedCount: 2,
  rewardedCount: 1,
  totalRewardSpiritStones: 50,
  referrals: [
    {
      id: 'r1',
      referredNameMasked: 'Nguyễn V*** A*',
      status: 'Pending',
      rewardSpiritStones: 0,
      creationTime: '2026-12-10T09:00:00Z',
      convertedTime: null,
    },
    {
      id: 'r2',
      referredNameMasked: 'Trần T*** H*',
      status: 'Rewarded',
      rewardSpiritStones: 50,
      creationTime: '2026-12-12T09:00:00Z',
      convertedTime: '2026-12-12T10:00:00Z',
    },
    {
      id: 'r3',
      referredNameMasked: 'Lê M***',
      status: 'Rejected',
      rewardSpiritStones: 0,
      creationTime: '2026-12-11T09:00:00Z',
      convertedTime: null,
    },
  ],
};

describe('parseReferralMe (B14 contract)', () => {
  it('parses contract fields and sorts referrals newest first', () => {
    const me = parseReferralMe(meDto);
    expect(me.code).toBe('AN2026');
    expect(me.rewardPerConversion).toBe(50);
    expect(me.totalReferred).toBe(3);
    expect(me.pendingCount).toBe(1);
    expect(me.convertedCount).toBe(2);
    expect(me.rewardedCount).toBe(1);
    expect(me.totalRewardSpiritStones).toBe(50);
    expect(me.referrals.map((r) => r.id)).toEqual(['r2', 'r3', 'r1']);
    expect(me.referrals[0]).toMatchObject({ status: 'Rewarded', rewardSpiritStones: 50 });
    expect(me.referrals[2].convertedTime).toBe('');
  });

  it('derives KPIs from referrals when counts are missing', () => {
    const me = parseReferralMe({ code: 'X1', referrals: meDto.referrals });
    expect(me.totalReferred).toBe(3);
    expect(me.pendingCount).toBe(1);
    expect(me.rewardedCount).toBe(1);
    expect(me.convertedCount).toBe(1);
    expect(me.totalRewardSpiritStones).toBe(50);
  });

  it('handles empty/null payload', () => {
    const me = parseReferralMe(null);
    expect(me.code).toBe('');
    expect(me.referrals).toEqual([]);
    expect(me.totalReferred).toBe(0);
  });
});

describe('parseReferralStatus', () => {
  it('maps contract strings case-insensitively and ABP numeric enums', () => {
    expect(parseReferralStatus('Pending')).toBe('Pending');
    expect(parseReferralStatus('rewarded')).toBe('Rewarded');
    expect(parseReferralStatus('REJECTED')).toBe('Rejected');
    expect(parseReferralStatus(0)).toBe('Pending');
    expect(parseReferralStatus(1)).toBe('Rewarded');
    expect(parseReferralStatus(2)).toBe('Rejected');
    expect(parseReferralStatus('Converted')).toBe('Unknown');
    expect(parseReferralStatus(undefined)).toBe('Unknown');
  });
});

describe('localizedShareText', () => {
  it('picks share text by UI language with cross-language then template fallback', () => {
    const me = parseReferralMe(meDto);
    expect(localizedShareText(me, 'vi', 'fallback')).toContain('Học cùng mình');
    expect(localizedShareText(me, 'en', 'fallback')).toContain('Learn with me');
    const viOnly = parseReferralMe({ code: 'X', shareTextVi: 'Chỉ tiếng Việt' });
    expect(localizedShareText(viOnly, 'en', 'fallback')).toBe('Chỉ tiếng Việt');
    expect(localizedShareText(parseReferralMe({ code: 'X' }), 'vi', 'fallback X')).toBe('fallback X');
  });
});

describe('phone + form validation', () => {
  it('normalizes Vietnamese phone numbers', () => {
    expect(normalizeVnPhone('0901 234 567')).toBe('0901234567');
    expect(normalizeVnPhone('+84901234567')).toBe('0901234567');
    expect(normalizeVnPhone('84901234567')).toBe('0901234567');
    expect(normalizeVnPhone('090-123-4567')).toBe('0901234567');
    expect(normalizeVnPhone('0123456789')).toBe('');
    expect(normalizeVnPhone('09012345')).toBe('');
    expect(normalizeVnPhone('abc')).toBe('');
  });

  it('validates code/name/phone in order', () => {
    const ok = { code: 'AN2026', referredName: 'An', referredPhone: '0901234567', note: '' };
    expect(validateReferralForm(ok)).toBeNull();
    expect(validateReferralForm({ ...ok, code: '  ' })).toBe('code');
    expect(validateReferralForm({ ...ok, referredName: 'A' })).toBe('name');
    expect(validateReferralForm({ ...ok, referredPhone: '123' })).toBe('phone');
  });

  it('builds apply body: trims, normalizes phone, omits empty note', () => {
    expect(
      buildApplyBody({ code: ' AN2026 ', referredName: ' An ', referredPhone: '+84 901 234 567', note: '  ' }),
    ).toEqual({ code: 'AN2026', referredName: 'An', referredPhone: '0901234567' });
    expect(
      buildApplyBody({ code: 'AN2026', referredName: 'An', referredPhone: '0901234567', note: ' Học tối ' }),
    ).toEqual({ code: 'AN2026', referredName: 'An', referredPhone: '0901234567', note: 'Học tối' });
  });
});

describe('apply result + dates', () => {
  it('parses POST referral/apply result incl. alreadyExisted', () => {
    expect(
      parseReferralApplyResult({ id: 'r9', status: 'Pending', alreadyExisted: true, leadId: 'lead-1' }),
    ).toEqual({ id: 'r9', status: 'Pending', statusRaw: 'Pending', alreadyExisted: true, leadId: 'lead-1' });
    expect(parseReferralApplyResult(null).alreadyExisted).toBe(false);
  });

  it('formats dates per language, empty for invalid', () => {
    expect(formatReferralDate('2026-12-12T09:00:00Z', 'vi')).toContain('2026');
    expect(formatReferralDate('', 'vi')).toBe('');
    expect(formatReferralDate('not-a-date', 'en')).toBe('');
  });
});
