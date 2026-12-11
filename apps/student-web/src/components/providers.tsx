'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { setApiLocale } from '@/lib/api/client';
import { refreshSession, useAuthStore } from '@/lib/auth/session';

/** TanStack Query + hydrate auth + tự refresh token trước khi hết hạn. */
export function Providers({ locale, children }: { locale: string; children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  const hydrate = useAuthStore((state) => state.hydrate);
  const session = useAuthStore((state) => state.session);

  useEffect(() => {
    setApiLocale(locale);
  }, [locale]);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!session?.refreshToken) return;
    const refreshInMs = Math.max(5_000, session.expiresAt - Date.now() - 60_000);
    const timer = setTimeout(() => {
      void refreshSession();
    }, refreshInMs);
    return () => clearTimeout(timer);
  }, [session]);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
