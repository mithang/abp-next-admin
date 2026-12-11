'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { LogIn } from 'lucide-react';
import { Mascot } from '@/components/gamification/mascot';
import { usePathname } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { LoadingState } from '@/components/query-state';
import { startLogin, useAuthStore } from '@/lib/auth/session';

/**
 * Bảo vệ khu học viên phía client (token ở sessionStorage).
 * Chưa đăng nhập → màn hình mời đăng nhập rõ ràng, không trắng trang,
 * giữ returnTo để quay lại đúng trang sau callback.
 */
export function AuthGuard({ children }: { children: ReactNode }) {
  const t = useTranslations('auth');
  const tc = useTranslations('common');
  const pathname = usePathname();
  const hydrated = useAuthStore((state) => state.hydrated);
  const session = useAuthStore((state) => state.session);

  if (!hydrated) return <LoadingState rows={2} />;

  if (!session) {
    return (
      <Card className="ec-pop relative mx-auto mt-10 max-w-md overflow-hidden border-brand-400/40">
        <span aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-brand-500/25 blur-3xl" />
        <CardContent className="relative flex flex-col items-center gap-3 py-10 text-center">
          <Mascot mood="think" className="ec-float size-28" />
          <h1 className="text-2xl font-black tracking-tight">{t('guardTitle')}</h1>
          <p className="leading-relaxed text-ink-300">{t('guardDesc')}</p>
          <Button size="xl" onClick={() => void startLogin(pathname)}>
            <LogIn aria-hidden /> {tc('login')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}
