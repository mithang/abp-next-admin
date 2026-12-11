'use client';

import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Flame, Gem, Heart, LogOut, Star, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/query-state';
import { Mascot, petVariant } from '@/components/gamification/mascot';
import { SectionTitle, StatCard } from '@/components/gamification/widgets';
import { endpoints } from '@/lib/api/endpoints';
import { asRecord, bool, localStr, num, str } from '@/lib/api/types';
import { formatNumber } from '@/lib/utils';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { logout, useAuthStore } from '@/lib/auth/session';

export function ProfileFeature() {
  const t = useTranslations('profile');
  const tc = useTranslations('common');
  const locale = useLocale();
  const user = useAuthStore((state) => state.session?.user);
  const profile = useQuery({
    queryKey: ['gamification-profile'],
    queryFn: endpoints.gamificationProfile,
    retry: false,
  });
  const game = asRecord(profile.data);
  const pet = asRecord(game['activePet'] ?? game['pet']);
  const petName = str(pet, 'nickname') ?? localStr(pet, locale, 'name');

  const rows = [
    { label: t('name'), value: user?.name },
    { label: t('username'), value: user?.username },
    { label: t('email'), value: user?.email },
  ].filter((row) => row.value);

  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} icon={UserRound} tone="violet" />

      <Card className="relative overflow-hidden border-gem-400/30 bg-gradient-to-br from-gem-500/15 via-night-900 to-brand-500/10">
        <span aria-hidden className="pointer-events-none absolute -top-20 right-0 size-56 rounded-full bg-gem-500/25 blur-3xl" />
        <CardContent className="relative flex items-center gap-4 pt-5">
          <span className="grid size-[4.5rem] shrink-0 place-items-center rounded-full bg-gradient-to-br from-gem-400 to-purple-700 text-white shadow-[0_10px_28px_rgb(139_92_246/0.45)] ring-4 ring-night-900">
            <UserRound className="size-9" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xl font-black">
              {user?.name ?? user?.username ?? t('title')}
            </p>
            {user?.email ? <p className="truncate text-ink-400">{user.email}</p> : null}
            {user && user.roles.length > 0 ? (
              <p className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-ink-400">{t('roles')}:</span>
                {user.roles.map((role) => (
                  <Badge key={role} variant="gem">
                    {role}
                  </Badge>
                ))}
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <section aria-label={t('myStats')}>
        <SectionTitle icon={Star} tone="gold">{t('myStats')}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <StatCard icon={Flame} tone="coral" label={tc('streak')} value={formatNumber(num(game, 'currentStreak'), locale)} suffix={tc('days')} />
          <StatCard icon={Heart} tone="rose" label={tc('hearts')} value={bool(game, 'unlimitedHearts') ? '∞' : formatNumber(num(game, 'hearts'), locale)} />
          <StatCard icon={Star} tone="gold" label={tc('stars')} value={formatNumber(num(game, 'totalStars'), locale)} />
          <StatCard icon={Gem} tone="violet" label={tc('gems')} value={formatNumber(num(game, 'spiritStones'), locale)} />
        </div>
      </section>

      {petName ? (
        <Card className="overflow-hidden border-gem-400/30">
          <CardContent className="flex items-center gap-4 pt-5">
            <Mascot variant={petVariant(str(pet, 'code') ?? petName)} mood="happy" className="ec-bob size-24 shrink-0" title={petName} />
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-gem-300">{t('myPet')}</p>
              <p className="mt-1 text-2xl font-black">{petName}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {num(pet, 'petLevel', 'level') != null ? (
                  <Badge variant="gem">{tc('level')} {num(pet, 'petLevel', 'level')}</Badge>
                ) : null}
                {num(pet, 'intimacy') != null ? (
                  <Badge variant="heart">
                    <Heart className="size-3.5" fill="currentColor" aria-hidden />
                    {tc('intimacy')}: {num(pet, 'intimacy')}
                  </Badge>
                ) : null}
                {num(game, 'level') != null ? (
                  <Badge variant="star">
                    {tc('level')} {num(game, 'level')}
                    {localStr(game, locale, 'levelName') ? ` · ${localStr(game, locale, 'levelName')}` : ''}
                  </Badge>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {rows.length > 0 ? (
        <Card>
          <CardContent className="grid gap-3 pt-5">
            {rows.map((row) => (
              <div key={row.label} className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold text-ink-400">{row.label}</span>
                <span className="font-bold">{row.value}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{tc('language')}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-400">{t('languageDesc')}</p>
          <LanguageSwitcher />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5">
          <p className="text-sm text-ink-400">{t('logoutDesc')}</p>
          <Button variant="danger" onClick={() => void logout()}>
            <LogOut aria-hidden /> {tc('logout')}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
