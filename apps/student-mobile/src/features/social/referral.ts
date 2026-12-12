import { asArray, asRecord, pickBool, pickNum, pickStr, type AnyRecord } from '../../lib/normalize';

/**
 * B14 — Giới thiệu bạn bè (referral).
 * Contract backend (camelCase, api/english-center):
 *   GET  referral/me    → ReferralMe
 *   POST referral/apply → { id, status, alreadyExisted, leadId }
 * Parse phòng thủ như league.ts: chịu biến thể tên field / status số,
 * KPI thiếu thì suy từ danh sách referrals thay vì hiện 0 sai lệch.
 */

export type ReferralStatus = 'Pending' | 'Rewarded' | 'Rejected' | 'Unknown';

export interface ReferralEntry {
  id: string;
  referredNameMasked: string;
  status: ReferralStatus;
  /** Giá trị status thô từ backend (để hiển thị khi Unknown). */
  statusRaw: string;
  rewardSpiritStones: number;
  creationTime: string;
  convertedTime: string;
}

export interface ReferralMe {
  code: string;
  shareTextVi: string;
  shareTextEn: string;
  rewardPerConversion: number;
  totalReferred: number;
  pendingCount: number;
  convertedCount: number;
  rewardedCount: number;
  totalRewardSpiritStones: number;
  referrals: ReferralEntry[];
}

export interface ReferralApplyResult {
  id: string;
  status: ReferralStatus;
  statusRaw: string;
  alreadyExisted: boolean;
  leadId: string;
}

/** Status contract: Pending | Rewarded | Rejected (chịu cả enum số 0/1/2 của ABP). */
export function parseReferralStatus(raw: unknown): ReferralStatus {
  if (typeof raw === 'number') {
    return raw === 0 ? 'Pending' : raw === 1 ? 'Rewarded' : raw === 2 ? 'Rejected' : 'Unknown';
  }
  switch (String(raw ?? '').trim().toLowerCase()) {
    case 'pending':
    case '0':
      return 'Pending';
    case 'rewarded':
    case '1':
      return 'Rewarded';
    case 'rejected':
    case '2':
      return 'Rejected';
    default:
      return 'Unknown';
  }
}

function numOr(rec: AnyRecord, keys: string[], fallback: number): number {
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() && !Number.isNaN(Number(v))) return Number(v);
  }
  return fallback;
}

export function parseReferralEntry(raw: AnyRecord): ReferralEntry {
  const statusRaw = pickStr(raw, ['status', 'state']);
  return {
    id: pickStr(raw, ['id', 'referralId']),
    referredNameMasked: pickStr(raw, ['referredNameMasked', 'referredName', 'friendName', 'name']),
    status: parseReferralStatus(raw.status ?? raw.state),
    statusRaw,
    rewardSpiritStones: pickNum(raw, ['rewardSpiritStones', 'reward', 'spiritStones']),
    creationTime: pickStr(raw, ['creationTime', 'createdAt', 'createdTime']),
    convertedTime: pickStr(raw, ['convertedTime', 'convertedAt', 'rewardedTime']),
  };
}

export function parseReferralMe(data: unknown): ReferralMe {
  const rec = asRecord(data);
  const referrals = asArray(rec, 'referrals')
    .map(parseReferralEntry)
    .sort((a, b) => {
      const ta = Date.parse(a.creationTime);
      const tb = Date.parse(b.creationTime);
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return tb - ta;
    });
  const countBy = (s: ReferralStatus) => referrals.filter((r) => r.status === s).length;
  return {
    code: pickStr(rec, ['code', 'referralCode', 'myCode']),
    shareTextVi: pickStr(rec, ['shareTextVi', 'shareText']),
    shareTextEn: pickStr(rec, ['shareTextEn']),
    rewardPerConversion: pickNum(rec, ['rewardPerConversion', 'rewardPerReferral']),
    totalReferred: numOr(rec, ['totalReferred', 'totalCount'], referrals.length),
    pendingCount: numOr(rec, ['pendingCount'], countBy('Pending')),
    convertedCount: numOr(
      rec,
      ['convertedCount'],
      referrals.filter((r) => r.convertedTime || r.status === 'Rewarded').length,
    ),
    rewardedCount: numOr(rec, ['rewardedCount'], countBy('Rewarded')),
    totalRewardSpiritStones: numOr(
      rec,
      ['totalRewardSpiritStones', 'totalReward'],
      referrals.reduce((sum, r) => sum + r.rewardSpiritStones, 0),
    ),
    referrals,
  };
}

export function parseReferralApplyResult(data: unknown): ReferralApplyResult {
  const rec = asRecord(data);
  return {
    id: pickStr(rec, ['id', 'referralId']),
    status: parseReferralStatus(rec.status ?? rec.state),
    statusRaw: pickStr(rec, ['status', 'state']),
    alreadyExisted: pickBool(rec, ['alreadyExisted', 'alreadyExists', 'isExisting']),
    leadId: pickStr(rec, ['leadId']),
  };
}

/**
 * Nội dung chia sẻ theo ngôn ngữ UI: ưu tiên shareText backend,
 * thiếu thì dùng fallback đã nội suy sẵn (mã + thưởng) từ i18n.
 */
export function localizedShareText(me: ReferralMe, language: string, fallback: string): string {
  const primary = language.startsWith('en') ? me.shareTextEn : me.shareTextVi;
  const secondary = language.startsWith('en') ? me.shareTextVi : me.shareTextEn;
  return primary.trim() || secondary.trim() || fallback;
}

/** Chuẩn hoá SĐT Việt Nam về dạng 0xxxxxxxxx; '' nếu không hợp lệ. */
export function normalizeVnPhone(input: string): string {
  const digits = input.replace(/[\s.\-()]/g, '');
  const local = digits.startsWith('+84')
    ? `0${digits.slice(3)}`
    : digits.startsWith('84') && digits.length === 11
      ? `0${digits.slice(2)}`
      : digits;
  return /^0[35789]\d{8}$/.test(local) ? local : '';
}

export type ReferralFormError = 'code' | 'name' | 'phone' | null;

export interface ReferralFormValues {
  code: string;
  referredName: string;
  referredPhone: string;
  note: string;
}

/** Validate form giới thiệu bạn; trả field lỗi đầu tiên (null = hợp lệ). */
export function validateReferralForm(values: ReferralFormValues): ReferralFormError {
  if (!values.code.trim()) return 'code';
  if (values.referredName.trim().length < 2) return 'name';
  if (!normalizeVnPhone(values.referredPhone)) return 'phone';
  return null;
}

/** Body POST referral/apply: trim, chuẩn hoá SĐT, bỏ note rỗng. */
export function buildApplyBody(values: ReferralFormValues): {
  code: string;
  referredName: string;
  referredPhone: string;
  note?: string;
} {
  const note = values.note.trim();
  return {
    code: values.code.trim(),
    referredName: values.referredName.trim(),
    referredPhone: normalizeVnPhone(values.referredPhone) || values.referredPhone.trim(),
    ...(note ? { note } : {}),
  };
}

/** Ngày hiển thị danh sách (không kèm giờ), theo ngôn ngữ UI. */
export function formatReferralDate(value: string, language: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(language.startsWith('en') ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
