'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { LogIn, ShieldCheck } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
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
    <Card className="ec-pop relative mx-auto max-w-md overflow-hidden border-brand-400/40">
      <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" />
      <CardContent className="relative flex flex-col items-center gap-4 py-10 text-center">
        <Mascot mood="cheer" className="ec-float size-32" />
        <div>
          <h1 className="text-3xl font-black tracking-tight">{t('loginTitle')}</h1>
          <p className="mt-1.5 leading-relaxed text-ink-400">{t('loginSubtitle')}</p>
        </div>
        <Button size="xl" className="w-full" onClick={() => void startLogin(returnTo)}>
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
