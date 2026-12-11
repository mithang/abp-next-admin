'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Loader2 } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { handleCallback } from '@/lib/auth/session';

/** Nhận code từ OpenIddict, đổi token bằng PKCE verifier, rồi về returnTo. */
export function AuthCallback() {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const searchParams = useSearchParams();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    handleCallback(new URLSearchParams(searchParams.toString()))
      .then((returnTo) => router.replace(returnTo))
      .catch(() => setFailed(true));
  }, [searchParams, router]);

  return (
    <Card className="ec-pop relative mx-auto max-w-md overflow-hidden border-brand-400/40">
      <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" />
      <CardContent className="relative flex flex-col items-center gap-4 py-10 text-center">
        {failed ? (
          <>
            <Mascot mood="sad" variant="rose" className="size-28" />
            <p role="alert" className="font-bold">
              {t('callbackError')}
            </p>
            <Button asChild>
              <Link href="/login">{tc('retry')}</Link>
            </Button>
          </>
        ) : (
          <>
            <Mascot mood="happy" className="ec-bob size-28" />
            <p role="status" className="flex items-center gap-2 text-lg font-black">
              <Loader2 className="size-5 animate-spin text-brand-400" aria-hidden />
              {t('callbackTitle')}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
