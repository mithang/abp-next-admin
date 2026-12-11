'use client';

import { useTranslations } from 'next-intl';
import { LogOut, UserRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/primitives';
import { PageHeader } from '@/components/query-state';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { logout, useAuthStore } from '@/lib/auth/session';

export function ProfileFeature() {
  const t = useTranslations('profile');
  const tc = useTranslations('common');
  const user = useAuthStore((state) => state.session?.user);

  const rows = [
    { label: t('name'), value: user?.name },
    { label: t('username'), value: user?.username },
    { label: t('email'), value: user?.email },
  ].filter((row) => row.value);

  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <Card>
        <CardContent className="flex items-center gap-4 pt-5">
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-500/15 text-brand-300">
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
