import { Suspense } from 'react';
import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { AuthCallback } from '@/features/auth-callback';
import { LoadingState } from '@/components/query-state';
import { noIndexMetadata } from '@/lib/seo';

export const metadata: Metadata = noIndexMetadata;

export default async function AuthCallbackPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="py-10">
      <Suspense fallback={<LoadingState rows={1} />}>
        <AuthCallback />
      </Suspense>
    </div>
  );
}
