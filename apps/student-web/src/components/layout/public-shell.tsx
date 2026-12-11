'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { GraduationCap } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from './language-switcher';
import { useAuthStore } from '@/lib/auth/session';

export function BrandMark() {
  const t = useTranslations('common');
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label={t('brand')}>
      <span className="grid size-10 place-items-center rounded-2xl bg-brand-500 text-night-950 shadow-[0_4px_0_#047857]">
        <GraduationCap className="size-6" aria-hidden />
      </span>
      <span className="leading-tight">
        <span className="block text-lg font-black tracking-tight">{t('brand')}</span>
        <span className="block text-xs font-semibold text-ink-400">{t('tagline')}</span>
      </span>
    </Link>
  );
}

/** Khung trang công khai (SEO): header + footer, không cần đăng nhập. */
export function PublicShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const tc = useTranslations('common');
  const session = useAuthStore((state) => state.session);

  const links = [
    { href: '/', label: t('home') },
    { href: '/courses', label: t('courses') },
    { href: '/placement', label: t('placement') },
    { href: '/trial', label: t('trial') },
  ] as const;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-500 focus:px-4 focus:py-2 focus:font-bold focus:text-night-950"
      >
        {tc('skipToContent')}
      </a>
      <header className="sticky top-0 z-40 border-b border-night-700/70 bg-night-950/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <BrandMark />
          <nav aria-label={t('menu')} className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-full px-3 py-2 text-sm font-bold text-ink-300 transition hover:bg-night-800 hover:text-ink-100"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            <Button asChild size="sm">
              <Link href={session ? '/dashboard' : '/login'}>
                {session ? t('dashboard') : tc('login')}
              </Link>
            </Button>
          </div>
        </div>
        <nav
          aria-label={t('menu')}
          className="flex gap-1 overflow-x-auto px-4 pb-3 md:hidden"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-full bg-night-800 px-3 py-1.5 text-sm font-bold text-ink-300"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {children}
      </main>
      <footer className="border-t border-night-700/70 py-8">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-sm text-ink-400">
          <span>
            © {new Date().getFullYear()} {tc('brand')} — {tc('tagline')}
          </span>
          <nav className="flex gap-4" aria-label={t('menu')}>
            <Link href="/courses" className="hover:text-ink-100">
              {t('courses')}
            </Link>
            <Link href="/placement" className="hover:text-ink-100">
              {t('placement')}
            </Link>
            <Link href="/trial" className="hover:text-ink-100">
              {t('trial')}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
