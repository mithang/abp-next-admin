'use client';

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BookOpenCheck,
  CalendarDays,
  Gamepad2,
  Gem,
  Heart,
  Home,
  Languages,
  LayoutDashboard,
  Map,
  Mic,
  NotebookPen,
  Star,
  Target,
  Trophy,
  UserRound,
  Users,
  Wallet,
  ClipboardList,
  Flame,
} from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { BrandMark } from './public-shell';
import { LanguageSwitcher } from './language-switcher';
import { endpoints } from '@/lib/api/endpoints';
import { num, asRecord } from '@/lib/api/types';
import { formatNumber, cn } from '@/lib/utils';

const NAV = [
  { href: '/dashboard', key: 'dashboard', icon: LayoutDashboard },
  { href: '/path', key: 'path', icon: Map },
  { href: '/games', key: 'games', icon: Gamepad2 },
  { href: '/srs', key: 'srs', icon: Languages },
  { href: '/wrong-answers', key: 'wrongAnswers', icon: NotebookPen },
  { href: '/homework', key: 'homework', icon: BookOpenCheck },
  { href: '/exams', key: 'exams', icon: ClipboardList },
  { href: '/ai', key: 'ai', icon: Mic },
  { href: '/mastery', key: 'mastery', icon: Target },
  { href: '/schedule', key: 'schedule', icon: CalendarDays },
  { href: '/tuition', key: 'tuition', icon: Wallet },
  { href: '/membership', key: 'membership', icon: Trophy },
  { href: '/notifications', key: 'notifications', icon: Bell },
  { href: '/parent', key: 'parent', icon: Users },
  { href: '/profile', key: 'profile', icon: UserRound },
] as const;

/** Thanh tim/sao/linh thạch/streak luôn hiển thị trong khu học viên. */
function StatsBar() {
  const t = useTranslations('common');
  const locale = useLocale();
  const { data } = useQuery({
    queryKey: ['gamification-profile'],
    queryFn: endpoints.gamificationProfile,
    staleTime: 15_000,
  });
  const profile = asRecord(data);
  const stats = [
    {
      icon: Flame,
      label: t('streak'),
      value: num(profile, 'streakDays', 'currentStreak', 'streak'),
      className: 'text-star-400',
    },
    {
      icon: Heart,
      label: t('hearts'),
      value: num(profile, 'hearts', 'heartCount', 'tim'),
      className: 'text-heart-400',
    },
    {
      icon: Star,
      label: t('stars'),
      value: num(profile, 'stars', 'totalStars', 'sao'),
      className: 'text-star-300',
    },
    {
      icon: Gem,
      label: t('gems'),
      value: num(profile, 'gems', 'gemCount', 'linhThach', 'crystals'),
      className: 'text-gem-300',
    },
  ];
  return (
    <ul className="flex items-center gap-2" aria-label={t('score')}>
      {stats.map((stat) => (
        <li
          key={stat.label}
          title={stat.label}
          className="flex items-center gap-1.5 rounded-full border border-night-700 bg-night-800 px-2.5 py-1 text-sm font-extrabold"
        >
          <stat.icon className={cn('size-4', stat.className)} aria-hidden />
          <span className="sr-only">{stat.label}: </span>
          {stat.value == null ? '—' : formatNumber(stat.value, locale)}
        </li>
      ))}
    </ul>
  );
}

/** Khung khu học viên: sidebar desktop, thanh điều hướng dưới cho mobile. */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-2 overflow-y-auto border-r border-night-700/70 bg-night-950/60 p-4 lg:flex">
        <BrandMark />
        <nav aria-label={t('menu')} className="mt-4 grid gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? 'page' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold transition',
                isActive(item.href)
                  ? 'bg-brand-500/15 text-brand-300'
                  : 'text-ink-300 hover:bg-night-800 hover:text-ink-100',
              )}
            >
              <item.icon className="size-5 shrink-0" aria-hidden />
              {t(item.key)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto grid gap-3 pt-4">
          <LanguageSwitcher className="justify-self-start" />
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-bold text-ink-400 hover:text-ink-100"
          >
            <Home className="size-4" aria-hidden /> {t('home')}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-night-700/70 bg-night-950/85 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <div className="lg:hidden">
              <BrandMark />
            </div>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-2">
              <StatsBar />
              <span className="lg:hidden">
                <LanguageSwitcher />
              </span>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 lg:pb-10">
          {children}
        </main>
      </div>

      <nav
        aria-label={t('menu')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-night-700 bg-night-950/95 backdrop-blur lg:hidden"
      >
        <ul className="flex overflow-x-auto px-2 py-2">
          {NAV.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'flex w-[4.5rem] flex-col items-center gap-1 rounded-2xl px-1 py-1.5 text-[0.65rem] font-bold leading-tight',
                  isActive(item.href) ? 'bg-brand-500/15 text-brand-300' : 'text-ink-400',
                )}
              >
                <item.icon className="size-5" aria-hidden />
                <span className="line-clamp-2 text-center">{t(item.key)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
