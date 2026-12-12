'use client';

import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import {
  BadgeCheck,
  Check,
  Clock3,
  Copy,
  Gem,
  Gift,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { SectionTitle } from '@/components/gamification/widgets';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge, Input, Label, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/query-state';
import { copyText } from '@/features/periodic-reports';
import { endpoints } from '@/lib/api/endpoints';
import { asRecord, bool, list, num, str } from '@/lib/api/types';
import { cn, formatDate, formatNumber } from '@/lib/utils';

/**
 * Giới thiệu bạn bè (B14 contract, base api/english-center):
 * GET referral/me, POST referral/apply {code, referredName, referredPhone, note?}.
 * Form nộp bạn bè dùng mã của CHÍNH học viên (prefill từ /me, sửa được).
 */

// ---------- Kiểu + helper thuần (có test) ----------

export type ReferralStatus = 'Pending' | 'Rewarded' | 'Rejected' | 'Unknown';

export interface ReferralEntry {
  id: string;
  referredNameMasked: string;
  status: ReferralStatus;
  rewardSpiritStones: number;
  creationTime?: string;
  convertedTime?: string;
}

export interface ReferralMe {
  code: string;
  shareTextVi?: string;
  shareTextEn?: string;
  rewardPerConversion: number;
  totalReferred: number;
  pendingCount: number;
  convertedCount: number;
  rewardedCount: number;
  totalRewardSpiritStones: number;
  referrals: ReferralEntry[];
}

export function normalizeReferralStatus(value: unknown): ReferralStatus {
  if (typeof value !== 'string') return 'Unknown';
  const status = value.trim().toLowerCase();
  if (status === 'pending' || status === 'waiting') return 'Pending';
  if (status === 'rewarded' || status === 'paid') return 'Rewarded';
  if (status === 'rejected' || status === 'denied' || status === 'invalid') return 'Rejected';
  return 'Unknown';
}

export function parseReferralMe(data: unknown): ReferralMe {
  const record = asRecord(data);
  const referrals = list(record, 'referrals')
    .map((entry, index) => ({
      id: str(entry, 'id') ?? `referral-${index}`,
      referredNameMasked:
        str(entry, 'referredNameMasked', 'referredName', 'name') ?? '—',
      status: normalizeReferralStatus(entry['status']),
      rewardSpiritStones: num(entry, 'rewardSpiritStones', 'reward') ?? 0,
      creationTime: str(entry, 'creationTime', 'createdAt'),
      convertedTime: str(entry, 'convertedTime', 'convertedAt'),
    }))
    .sort((a, b) => (b.creationTime ?? '').localeCompare(a.creationTime ?? ''));
  const countBy = (status: ReferralStatus) =>
    referrals.filter((entry) => entry.status === status).length;
  return {
    code: str(record, 'code', 'referralCode') ?? '',
    shareTextVi: str(record, 'shareTextVi'),
    shareTextEn: str(record, 'shareTextEn'),
    rewardPerConversion: num(record, 'rewardPerConversion') ?? 0,
    totalReferred: num(record, 'totalReferred') ?? referrals.length,
    pendingCount: num(record, 'pendingCount') ?? countBy('Pending'),
    convertedCount: num(record, 'convertedCount') ?? countBy('Rewarded'),
    rewardedCount: num(record, 'rewardedCount') ?? countBy('Rewarded'),
    totalRewardSpiritStones:
      num(record, 'totalRewardSpiritStones') ??
      referrals
        .filter((entry) => entry.status === 'Rewarded')
        .reduce((sum, entry) => sum + entry.rewardSpiritStones, 0),
    referrals,
  };
}

/** Nội dung chia sẻ theo locale UI; thiếu bản locale này thì dùng bản còn lại. */
export function pickShareText(me: ReferralMe, locale: string): string | undefined {
  return locale === 'en'
    ? me.shareTextEn ?? me.shareTextVi
    : me.shareTextVi ?? me.shareTextEn;
}

export interface ReferralApplyResult {
  id?: string;
  status: ReferralStatus;
  alreadyExisted: boolean;
  leadId?: string;
}

export function parseReferralApply(data: unknown): ReferralApplyResult {
  const record = asRecord(data);
  return {
    id: str(record, 'id'),
    status: normalizeReferralStatus(record['status']),
    alreadyExisted: bool(record, 'alreadyExisted') ?? false,
    leadId: str(record, 'leadId'),
  };
}

/** Chuẩn hóa SĐT VN: bỏ khoảng trắng/dấu chấm/gạch, +84 → 0. */
export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s.\-()]/g, '');
  return compact.startsWith('+84') ? `0${compact.slice(3)}` : compact;
}

export interface ReferralFormValues {
  code: string;
  referredName: string;
  referredPhone: string;
  note: string;
}

export type ReferralFormErrors = Partial<
  Record<'code' | 'referredName' | 'referredPhone', 'errorCode' | 'errorName' | 'errorPhone'>
>;

/** Validate form giới thiệu; trả khóa i18n của lỗi từng trường. */
export function validateReferralForm(values: ReferralFormValues): ReferralFormErrors {
  const errors: ReferralFormErrors = {};
  if (values.code.trim() === '') errors.code = 'errorCode';
  if (values.referredName.trim().length < 2) errors.referredName = 'errorName';
  if (!/^0\d{9}$/.test(normalizePhone(values.referredPhone))) {
    errors.referredPhone = 'errorPhone';
  }
  return errors;
}

// ---------- Toast ----------

type ToastKind = 'success' | 'info' | 'error';
interface ToastState {
  kind: ToastKind;
  message: string;
  /** Đổi mỗi lần hiện để timer tự ẩn reset kể cả khi message trùng. */
  nonce: number;
}

function Toast({ toast }: { toast: ToastState | null }) {
  if (!toast) return null;
  const Icon = toast.kind === 'error' ? XCircle : toast.kind === 'info' ? Clock3 : Check;
  return (
    <div
      role={toast.kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'ec-pop fixed bottom-28 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-2xl border px-4 py-3.5 font-extrabold shadow-[0_18px_44px_rgb(0_0_0/0.55)] backdrop-blur-xl lg:bottom-8',
        toast.kind === 'success' &&
          'border-mint-400/60 bg-mint-500/20 text-mint-300',
        toast.kind === 'info' && 'border-star-400/60 bg-star-400/20 text-star-300',
        toast.kind === 'error' && 'border-heart-400/60 bg-heart-500/20 text-heart-400',
      )}
    >
      <span
        className={cn(
          'grid size-8 shrink-0 place-items-center rounded-full text-white',
          toast.kind === 'success' && 'bg-mint-500',
          toast.kind === 'info' && 'bg-star-400',
          toast.kind === 'error' && 'bg-heart-500',
        )}
      >
        <Icon className="size-4.5" aria-hidden />
      </span>
      <span className="leading-snug">{toast.message}</span>
    </div>
  );
}

// ---------- Hero: mã + chia sẻ Zalo ----------

function ReferralHero({
  me,
  onToast,
}: {
  me: ReferralMe;
  onToast: (kind: ToastKind, message: string) => void;
}) {
  const t = useTranslations('referral');
  const locale = useLocale();
  const shareText = pickShareText(me, locale) ?? t('shareFallback', { code: me.code });

  const copyOnce = async (text: string, successMessage: string) => {
    const ok = await copyText(text);
    onToast(ok ? 'success' : 'error', ok ? successMessage : t('copyFailed'));
  };

  return (
    <Card className="relative overflow-hidden border-coral-400/50 bg-gradient-to-br from-coral-500/25 via-night-900 to-gem-500/15">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-20 right-10 size-64 rounded-full bg-coral-400/20 blur-3xl"
      />
      <CardContent className="relative grid gap-6 pt-6 lg:grid-cols-[auto_1fr] lg:items-center">
        <div className="relative mx-auto lg:mx-0">
          <Mascot variant="violet" mood="cheer" className="ec-bob size-32" />
          <span className="absolute -right-3 -top-3 grid size-11 place-items-center rounded-full bg-gradient-to-b from-orange-300 to-orange-600 text-white shadow-[0_5px_0_#9a3412]">
            <Gift className="size-5" aria-hidden />
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-coral-300">
            {t('heroEyebrow')}
          </p>
          <h2 className="mt-1 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            {me.rewardPerConversion > 0
              ? t('rewardHeadline', {
                  count: formatNumber(me.rewardPerConversion, locale),
                })
              : t('rewardHeadlineGeneric')}
          </h2>
          <p className="mt-1.5 max-w-2xl leading-relaxed text-ink-300">{t('heroHint')}</p>

          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            <div>
              <p className="mb-1.5 text-sm font-extrabold text-ink-300">{t('yourCode')}</p>
              <div className="flex flex-wrap items-stretch gap-2.5">
                <button
                  type="button"
                  onClick={() => void copyOnce(me.code, t('codeCopied'))}
                  aria-label={t('copyCodeAria', { code: me.code })}
                  title={t('copyCode')}
                  className="min-w-0 flex-1 rounded-2xl border-2 border-dashed border-coral-400/70 bg-night-950/60 px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.22em] text-coral-300 transition hover:border-coral-300 hover:bg-coral-500/10 focus:outline-none focus:ring-4 focus:ring-coral-500/25 sm:text-3xl"
                >
                  {me.code || '—'}
                </button>
                <Button
                  variant="coral"
                  size="lg"
                  className="h-auto"
                  disabled={!me.code}
                  onClick={() => void copyOnce(me.code, t('codeCopied'))}
                >
                  <Copy aria-hidden /> {t('copyCode')}
                </Button>
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-sm font-extrabold text-ink-300">{t('shareTitle')}</p>
              <p className="whitespace-pre-line rounded-2xl border border-night-600 bg-night-950/50 px-4 py-3 text-sm leading-relaxed text-ink-100">
                {shareText}
              </p>
              <Button
                variant="mint"
                size="lg"
                className="mt-2.5 w-full sm:w-auto"
                onClick={() => void copyOnce(shareText, t('shareCopied'))}
              >
                <MessageCircle aria-hidden /> {t('copyShare')}
              </Button>
              <p className="mt-1.5 text-xs font-semibold text-ink-400">{t('shareHint')}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- KPI ----------

function ReferralKpis({ me }: { me: ReferralMe }) {
  const t = useTranslations('referral');
  const locale = useLocale();
  const kpis: { icon: LucideIcon; label: string; value: number; className: string }[] = [
    { icon: Users, label: t('kpiTotal'), value: me.totalReferred, className: 'text-brand-300' },
    { icon: Clock3, label: t('kpiPending'), value: me.pendingCount, className: 'text-star-300' },
    {
      icon: BadgeCheck,
      label: t('kpiConverted'),
      value: me.convertedCount,
      className: 'text-mint-300',
    },
    { icon: Gift, label: t('kpiRewarded'), value: me.rewardedCount, className: 'text-coral-300' },
    {
      icon: Gem,
      label: t('kpiStones'),
      value: me.totalRewardSpiritStones,
      className: 'text-gem-300',
    },
  ];
  return (
    <ul className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5" aria-label={t('kpiLabel')}>
      {kpis.map((kpi) => (
        <li
          key={kpi.label}
          className="rounded-[var(--radius-card)] border border-night-600 bg-night-900/80 px-3 py-4 text-center"
        >
          <kpi.icon className={cn('mx-auto size-6', kpi.className)} aria-hidden />
          <p className={cn('mt-1.5 text-3xl font-black tabular-nums', kpi.className)}>
            {formatNumber(kpi.value, locale)}
          </p>
          <p className="mt-0.5 text-[0.68rem] font-extrabold uppercase tracking-wider text-ink-400">
            {kpi.label}
          </p>
        </li>
      ))}
    </ul>
  );
}

// ---------- Cách hoạt động + chống gian lận ----------

function HowItWorks({ me }: { me: ReferralMe }) {
  const t = useTranslations('referral');
  const locale = useLocale();
  const steps = [
    { title: t('step1Title'), text: t('step1Text') },
    { title: t('step2Title'), text: t('step2Text') },
    {
      title: t('step3Title'),
      text:
        me.rewardPerConversion > 0
          ? t('step3Text', { count: formatNumber(me.rewardPerConversion, locale) })
          : t('step3TextGeneric'),
    },
  ];
  return (
    <section aria-labelledby="referral-how-heading">
      <SectionTitle icon={Sparkles} tone="violet" id="referral-how-heading">
        {t('howTitle')}
      </SectionTitle>
      <ol className="grid gap-2.5 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title}>
            <Card className="h-full">
              <CardContent className="pt-4">
                <span className="grid size-9 place-items-center rounded-full bg-gradient-to-b from-violet-400 to-violet-700 font-black text-white shadow-[0_4px_0_#4c1d95]">
                  {index + 1}
                </span>
                <p className="mt-2.5 font-black">{step.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-300">{step.text}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex items-start gap-2.5 rounded-2xl border border-brand-400/40 bg-brand-500/10 px-4 py-3 text-sm leading-relaxed text-brand-300">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-300" aria-hidden />
        <span>
          <strong className="font-black">{t('antiFraudTitle')}</strong> {t('antiFraudText')}
        </span>
      </p>
    </section>
  );
}

// ---------- Form giới thiệu bạn ----------

function ReferralForm({
  me,
  onToast,
}: {
  me: ReferralMe;
  onToast: (kind: ToastKind, message: string) => void;
}) {
  const t = useTranslations('referral');
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ReferralFormValues>({
    code: '',
    referredName: '',
    referredPhone: '',
    note: '',
  });
  const [errors, setErrors] = useState<ReferralFormErrors>({});
  const codeEditedRef = useRef(false);

  // Prefill mã của chính học viên từ /me; không ghi đè khi học viên đã tự sửa.
  useEffect(() => {
    if (me.code && !codeEditedRef.current) {
      setValues((current) => (current.code === me.code ? current : { ...current, code: me.code }));
    }
  }, [me.code]);

  const apply = useMutation({
    mutationFn: (body: { code: string; referredName: string; referredPhone: string; note?: string }) =>
      endpoints.referralApply(body),
    onSuccess: (data) => {
      const result = parseReferralApply(data);
      onToast(
        result.alreadyExisted ? 'info' : 'success',
        result.alreadyExisted ? t('alreadyExisted') : t('submitSuccess'),
      );
      setValues((current) => ({ ...current, referredName: '', referredPhone: '', note: '' }));
      setErrors({});
      void queryClient.invalidateQueries({ queryKey: ['referral-me'] });
    },
    onError: (error) => {
      onToast(
        'error',
        error instanceof Error && error.message ? error.message : t('submitError'),
      );
    },
  });

  const setField = (field: keyof ReferralFormValues, value: string) => {
    if (field === 'code') codeEditedRef.current = true;
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validateReferralForm(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    apply.mutate({
      code: values.code.trim(),
      referredName: values.referredName.trim(),
      referredPhone: normalizePhone(values.referredPhone),
      ...(values.note.trim() ? { note: values.note.trim() } : {}),
    });
  };

  const fieldError = (field: 'code' | 'referredName' | 'referredPhone') =>
    errors[field] ? (
      <p id={`referral-${field}-error`} role="alert" className="mt-1.5 text-sm font-bold text-heart-400">
        {t(errors[field]!)}
      </p>
    ) : null;

  return (
    <section aria-labelledby="referral-form-heading" id="referral-form" className="scroll-mt-24">
      <SectionTitle icon={UserPlus} tone="coral" id="referral-form-heading">
        {t('formTitle')}
      </SectionTitle>
      <Card>
        <CardContent className="pt-5">
          <p className="mb-4 flex items-start gap-3 leading-relaxed text-ink-300">
            <Mascot variant="mint" mood="happy" className="size-14 shrink-0" />
            <span className="pt-1">{t('formHint')}</span>
          </p>
          <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="referral-code">{t('codeLabel')}</Label>
              <Input
                id="referral-code"
                value={values.code}
                onChange={(event) => setField('code', event.target.value)}
                placeholder={t('codePlaceholder')}
                autoComplete="off"
                aria-invalid={errors.code ? true : undefined}
                aria-describedby={errors.code ? 'referral-code-error' : 'referral-code-help'}
                className="font-mono font-black uppercase tracking-[0.18em]"
              />
              {errors.code ? (
                fieldError('code')
              ) : (
                <p id="referral-code-help" className="mt-1.5 text-xs font-semibold text-ink-400">
                  {t('codeHelp')}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="referral-name">{t('nameLabel')}</Label>
              <Input
                id="referral-name"
                value={values.referredName}
                onChange={(event) => setField('referredName', event.target.value)}
                placeholder={t('namePlaceholder')}
                autoComplete="off"
                aria-invalid={errors.referredName ? true : undefined}
                aria-describedby={errors.referredName ? 'referral-referredName-error' : undefined}
              />
              {fieldError('referredName')}
            </div>
            <div>
              <Label htmlFor="referral-phone">{t('phoneLabel')}</Label>
              <Input
                id="referral-phone"
                type="tel"
                inputMode="tel"
                value={values.referredPhone}
                onChange={(event) => setField('referredPhone', event.target.value)}
                placeholder={t('phonePlaceholder')}
                autoComplete="off"
                aria-invalid={errors.referredPhone ? true : undefined}
                aria-describedby={
                  errors.referredPhone ? 'referral-referredPhone-error' : 'referral-phone-help'
                }
              />
              {errors.referredPhone ? (
                fieldError('referredPhone')
              ) : (
                <p id="referral-phone-help" className="mt-1.5 text-xs font-semibold text-ink-400">
                  {t('phoneHelp')}
                </p>
              )}
            </div>
            <div>
              <Label htmlFor="referral-note">
                {t('noteLabel')}{' '}
                <span className="font-semibold text-ink-400">({t('optional')})</span>
              </Label>
              <Textarea
                id="referral-note"
                value={values.note}
                onChange={(event) => setField('note', event.target.value)}
                placeholder={t('notePlaceholder')}
                className="min-h-12"
                rows={2}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" variant="coral" size="lg" disabled={apply.isPending} className="w-full sm:w-auto">
                <Send aria-hidden /> {apply.isPending ? t('submitting') : t('submit')}
              </Button>
              {apply.isError ? (
                <p role="alert" className="mt-2.5 text-sm font-bold text-heart-400">
                  {apply.error instanceof Error && apply.error.message
                    ? apply.error.message
                    : t('submitError')}
                </p>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

// ---------- Danh sách bạn đã giới thiệu ----------

const STATUS_META: Record<
  ReferralStatus,
  { labelKey: string; variant: 'star' | 'mint' | 'heart' | 'default'; icon: LucideIcon; mascot: 'gold' | 'mint' | 'rose' | 'aqua'; mood: 'think' | 'cheer' | 'sad' | 'happy' }
> = {
  Pending: { labelKey: 'statusPending', variant: 'star', icon: Clock3, mascot: 'gold', mood: 'think' },
  Rewarded: { labelKey: 'statusRewarded', variant: 'mint', icon: Gift, mascot: 'mint', mood: 'cheer' },
  Rejected: { labelKey: 'statusRejected', variant: 'heart', icon: XCircle, mascot: 'rose', mood: 'sad' },
  Unknown: { labelKey: 'statusUnknown', variant: 'default', icon: Clock3, mascot: 'aqua', mood: 'happy' },
};

function ReferralList({ me }: { me: ReferralMe }) {
  const t = useTranslations('referral');
  const locale = useLocale();
  return (
    <section aria-labelledby="referral-list-heading">
      <SectionTitle icon={Users} tone="mint" id="referral-list-heading">
        {t('listTitle')}
      </SectionTitle>
      {me.referrals.length === 0 ? (
        <EmptyState
          message={t('listEmpty')}
          action={
            <Button asChild variant="coral" size="lg">
              <a href="#referral-form">
                <UserPlus aria-hidden /> {t('listEmptyAction')}
              </a>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {me.referrals.map((entry) => {
            const meta = STATUS_META[entry.status];
            return (
              <li key={entry.id}>
                <Card
                  className={cn(
                    'h-full',
                    entry.status === 'Rewarded' &&
                      'border-mint-400/50 bg-gradient-to-r from-mint-500/10 to-night-900',
                    entry.status === 'Rejected' && 'opacity-80',
                  )}
                >
                  <CardContent className="flex items-center gap-3 pt-4">
                    <Mascot variant={meta.mascot} mood={meta.mood} className="size-12 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-black">{entry.referredNameMasked}</p>
                      <p className="mt-1 flex flex-wrap gap-1.5">
                        <Badge variant={meta.variant}>
                          <meta.icon className="size-3.5" aria-hidden /> {t(meta.labelKey)}
                        </Badge>
                        {entry.rewardSpiritStones > 0 ? (
                          <Badge variant="gem">
                            <Gem className="size-3.5" aria-hidden />
                            {entry.status === 'Rewarded'
                              ? t('rewardEarned', {
                                  count: formatNumber(entry.rewardSpiritStones, locale),
                                })
                              : t('rewardExpected', {
                                  count: formatNumber(entry.rewardSpiritStones, locale),
                                })}
                          </Badge>
                        ) : null}
                      </p>
                      <p className="mt-1.5 text-xs font-semibold text-ink-400">
                        {entry.creationTime
                          ? t('referredOn', { date: formatDate(entry.creationTime, locale) })
                          : null}
                        {entry.convertedTime
                          ? ` · ${t('convertedOn', { date: formatDate(entry.convertedTime, locale) })}`
                          : null}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Giới thiệu bạn bè (B14): mã + chia sẻ Zalo, KPI, form nộp bạn, danh sách + trạng thái. */
export function ReferralFeature() {
  const t = useTranslations('referral');
  const [toast, setToast] = useState<ToastState | null>(null);
  const query = useQuery({
    queryKey: ['referral-me'],
    queryFn: endpoints.referralMe,
    retry: false,
  });
  const me = parseReferralMe(query.data);

  const showToast = (kind: ToastKind, message: string) =>
    setToast({ kind, message, nonce: Date.now() });

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <div className="grid gap-10">
      <PageHeader title={t('title')} subtitle={t('subtitle')} icon={Gift} tone="coral" />
      {query.isPending ? (
        <LoadingState rows={3} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid gap-4">
            <ReferralHero me={me} onToast={showToast} />
            <ReferralKpis me={me} />
          </div>
          <HowItWorks me={me} />
          <ReferralForm me={me} onToast={showToast} />
          <ReferralList me={me} />
        </>
      )}
      <Toast toast={toast} />
    </div>
  );
}
