import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { PublicShell } from '@/components/layout/public-shell';
import { Mascot } from '@/components/gamification/mascot';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <PublicShell>
      <div className="ec-pop mx-auto max-w-md py-14 text-center">
        <Mascot mood="sad" className="ec-float mx-auto size-36" />
        <p className="ec-gradient-text mt-2 text-7xl font-black tracking-tight">404</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">{t('notFoundTitle')}</h1>
        <p className="mt-2 leading-relaxed text-ink-400">{t('notFoundDesc')}</p>
        <Button asChild size="xl" className="mt-7">
          <Link href="/">{t('goHome')}</Link>
        </Button>
      </div>
    </PublicShell>
  );
}
