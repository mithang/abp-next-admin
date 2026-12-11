import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { PublicShell } from '@/components/layout/public-shell';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <PublicShell>
      <div className="mx-auto max-w-md py-16 text-center">
        <p className="text-6xl font-black text-brand-400">404</p>
        <h1 className="mt-3 text-2xl font-extrabold">{t('notFoundTitle')}</h1>
        <p className="mt-2 text-ink-400">{t('notFoundDesc')}</p>
        <Button asChild className="mt-6">
          <Link href="/">{t('goHome')}</Link>
        </Button>
      </div>
    </PublicShell>
  );
}
