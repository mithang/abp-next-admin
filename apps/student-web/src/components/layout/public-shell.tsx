'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { Mascot } from '@/components/gamification/mascot';
import { LanguageSwitcher } from './language-switcher';
import { useAuthStore } from '@/lib/auth/session';
import { cn } from '@/lib/utils';

export function BrandMark({
  compact = false,
  collapseTextOnMobile = false,
}: {
  compact?: boolean;
  /** Header công khai: ẩn chữ thương hiệu dưới 560px để logo + vi/en + nút đăng nhập không tràn ngang. */
  collapseTextOnMobile?: boolean;
}) {
  const t = useTranslations('common');
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={t('brand')}>
      <span className="relative grid size-11 shrink-0 place-items-center overflow-visible rounded-2xl bg-gradient-to-br from-brand-400 to-mint-500 shadow-[0_6px_20px_rgb(14_165_233/0.45)]">
        <Mascot className="size-10 translate-y-0.5" />
      </span>
      {!compact ? (
        <span className={cn('leading-tight', collapseTextOnMobile && 'hidden min-[560px]:block')}>
          <span className="block whitespace-nowrap font-display text-lg font-black tracking-tight">
            English <span className="ec-gradient-text">Center</span>
          </span>
          <span className="hidden whitespace-nowrap text-xs font-bold text-ink-400 sm:block">{t('tagline')}</span>
        </span>
      ) : (
        <span className="hidden font-display text-base font-black tracking-tight min-[420px]:block">
          English <span className="ec-gradient-text">Center</span>
        </span>
      )}
    </Link>
  );
}

/** Khung trang công khai (SEO): header kính mờ + footer, không cần đăng nhập. */
export function PublicShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const tc = useTranslations('common');
  const session = useAuthStore((state) => state.session);
  const pathname = usePathname();

  const links = [
    { href: '/', label: t('home') },
    { href: '/courses', label: t('courses') },
    { href: '/placement', label: t('placement') },
    { href: '/trial', label: t('trial') },
  ] as const;

  const isActive = (href: string) =>
    href === '/'
      ? pathname === '/' || pathname === '/vi' || pathname === '/en'
      : pathname.includes(href);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-500 focus:px-4 focus:py-2 focus:font-bold focus:text-white"
      >
        {tc('skipToContent')}
      </a>
      <header className="sticky top-0 z-40 border-b border-night-700/50 bg-night-950/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark collapseTextOnMobile />
          <nav aria-label={t('menu')} className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? 'page' : undefined}
                className={cn(
                  'rounded-full px-4 py-2 text-sm font-extrabold transition',
                  isActive(link.href)
                    ? 'bg-brand-500/20 text-brand-300 shadow-[inset_0_0_0_1px_rgb(56_189_248/0.4)]'
                    : 'text-ink-300 hover:bg-night-800 hover:text-ink-100',
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Button asChild size="sm" className="h-10 px-3 sm:px-4">
              <Link href={session ? '/dashboard' : '/login'}>
                {session ? t('dashboard') : tc('login')}
                <ArrowRight aria-hidden className="hidden min-[380px]:block" />
              </Link>
            </Button>
          </div>
        </div>
        <nav aria-label={t('menu')} className="flex gap-1.5 overflow-x-auto px-4 pb-3 md:hidden">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                'whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-extrabold',
                isActive(link.href)
                  ? 'bg-brand-500 text-white'
                  : 'bg-night-800 text-ink-300',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
      <footer className="border-t border-night-700/60 bg-night-950/60 py-10 backdrop-blur">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <BrandMark />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-400">{tc('tagline')}</p>
          </div>
          <nav className="grid content-start gap-2 text-sm font-bold text-ink-300" aria-label={t('menu')}>
            <Link href="/courses" className="hover:text-brand-300">{t('courses')}</Link>
            <Link href="/placement" className="hover:text-brand-300">{t('placement')}</Link>
            <Link href="/trial" className="hover:text-brand-300">{t('trial')}</Link>
          </nav>
          <div className="grid content-start gap-2 text-sm text-ink-400">
            <span>© {new Date().getFullYear()} {tc('brand')}</span>
            <LanguageSwitcher className="justify-self-start" />
          </div>
        </div>
      </footer>
    </div>
  );
}
