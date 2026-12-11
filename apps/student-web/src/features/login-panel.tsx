'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { startLogin, useAuthStore } from '@/lib/auth/session';
import { safeInternalPath } from '@/lib/utils';

export function LoginPanel() {
  const t = useTranslations('auth');
  const searchParams = useSearchParams();
  const router = useRouter();
  const session = useAuthStore((state) => state.session);
  const hydrated = useAuthStore((state) => state.hydrated);
  const returnTo = safeInternalPath(searchParams.get('returnTo'));

  useEffect(() => {
    if (hydrated && session) router.replace(returnTo);
  }, [hydrated, session, returnTo, router]);

  return (
    <Card className="mx-auto max-w-md">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        <span className="grid size-16 place-items-center rounded-3xl bg-brand-500 text-night-950 shadow-[0_4px_0_#047857]">
          <GraduationCap className="size-9" aria-hidden />
        </span>
        <div>
          <h1 className="text-2xl font-black tracking-tight">{t('loginTitle')}</h1>
          <p className="mt-1 text-sm text-ink-400">{t('loginSubtitle')}</p>
        </div>
        <Button size="lg" className="w-full" onClick={() => void startLogin(returnTo)}>
          <LogIn aria-hidden /> {t('loginButton')}
        </Button>
        <p className="flex items-center gap-1.5 text-xs text-ink-400">
          <ShieldCheck className="size-4 text-brand-400" aria-hidden />
          {t('loginNote')}
        </p>
      </CardContent>
    </Card>
  );
}
