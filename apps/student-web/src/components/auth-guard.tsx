'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { LogIn, ShieldAlert } from 'lucide-react';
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
      <Card className="mx-auto mt-10 max-w-md">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <ShieldAlert className="size-10 text-star-400" aria-hidden />
          <h1 className="text-xl font-extrabold">{t('guardTitle')}</h1>
          <p className="text-sm text-ink-300">{t('guardDesc')}</p>
          <Button size="lg" onClick={() => void startLogin(pathname)}>
            <LogIn aria-hidden /> {tc('login')}
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
}
