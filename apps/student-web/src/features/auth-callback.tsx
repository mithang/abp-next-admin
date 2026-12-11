'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { AlertTriangle, Loader2 } from 'lucide-react';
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
    <Card className="mx-auto max-w-md">
      <CardContent className="flex flex-col items-center gap-4 py-10 text-center">
        {failed ? (
          <>
            <AlertTriangle className="size-10 text-heart-400" aria-hidden />
            <p role="alert" className="font-bold">
              {t('callbackError')}
            </p>
            <Button asChild>
              <Link href="/login">{tc('retry')}</Link>
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="size-10 animate-spin text-brand-400" aria-hidden />
            <p role="status" className="font-bold">
              {t('callbackTitle')}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
