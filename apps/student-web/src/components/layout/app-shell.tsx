'use client';

import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  Bell,
  BookOpenCheck,
  BookOpenText,
  CalendarDays,
  ClipboardList,
  Flame,
  Gamepad2,
  Gem,
  Gift,
  Heart,
  Home,
  Languages,
  LayoutDashboard,
  Map,
  Mic,
  NotebookPen,
  Star,
  Swords,
  Target,
  Trophy,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';
import { BrandMark } from './public-shell';
import { LanguageSwitcher } from './language-switcher';
import { endpoints } from '@/lib/api/endpoints';
import { bool, num, asRecord } from '@/lib/api/types';
import { formatNumber, cn } from '@/lib/utils';

interface NavItem {
  href: string;
  key: string;
  icon: LucideIcon;
  tone: string;
}

const NAV_GROUPS: { labelKey: string; items: NavItem[] }[] = [
  {
    labelKey: 'dashboard',
    items: [
      { href: '/dashboard', key: 'dashboard', icon: LayoutDashboard, tone: 'text-brand-300 bg-brand-500/15' },
      { href: '/path', key: 'path', icon: Map, tone: 'text-mint-300 bg-mint-500/15' },
      { href: '/games', key: 'games', icon: Gamepad2, tone: 'text-coral-300 bg-coral-500/15' },
      { href: '/league', key: 'league', icon: Swords, tone: 'text-star-300 bg-star-400/15' },
      { href: '/stories', key: 'stories', icon: BookOpenText, tone: 'text-gem-300 bg-gem-500/15' },
      { href: '/srs', key: 'srs', icon: Languages, tone: 'text-gem-300 bg-gem-500/15' },
      { href: '/wrong-answers', key: 'wrongAnswers', icon: NotebookPen, tone: 'text-heart-400 bg-heart-500/15' },
    ],
  },
  {
    labelKey: 'homework',
    items: [
      { href: '/homework', key: 'homework', icon: BookOpenCheck, tone: 'text-brand-300 bg-brand-500/15' },
      { href: '/exams', key: 'exams', icon: ClipboardList, tone: 'text-star-300 bg-star-400/15' },
      { href: '/ai', key: 'ai', icon: Mic, tone: 'text-gem-300 bg-gem-500/15' },
      { href: '/mastery', key: 'mastery', icon: Target, tone: 'text-mint-300 bg-mint-500/15' },
      { href: '/certificates', key: 'certificates', icon: Award, tone: 'text-star-300 bg-star-400/15' },
      { href: '/schedule', key: 'schedule', icon: CalendarDays, tone: 'text-brand-300 bg-brand-500/15' },
    ],
  },
  {
    labelKey: 'membership',
    items: [
      { href: '/tuition', key: 'tuition', icon: Wallet, tone: 'text-star-300 bg-star-400/15' },
      { href: '/membership', key: 'membership', icon: Trophy, tone: 'text-coral-300 bg-coral-500/15' },
      { href: '/referral', key: 'referral', icon: Gift, tone: 'text-coral-300 bg-coral-500/15' },
      { href: '/notifications', key: 'notifications', icon: Bell, tone: 'text-brand-300 bg-brand-500/15' },
      { href: '/parent', key: 'parent', icon: Users, tone: 'text-mint-300 bg-mint-500/15' },
      { href: '/profile', key: 'profile', icon: UserRound, tone: 'text-gem-300 bg-gem-500/15' },
    ],
  },
];

const ALL_NAV = NAV_GROUPS.flatMap((group) => group.items);

/** Thanh streak/tim/sao/linh thạch luôn hiển thị (gamification/profile thật). */
function StatsBar() {
  const t = useTranslations('common');
  const locale = useLocale();
  const { data } = useQuery({
    queryKey: ['gamification-profile'],
    queryFn: endpoints.gamificationProfile,
    staleTime: 15_000,
  });
  const profile = asRecord(data);
  const unlimited = bool(profile, 'unlimitedHearts') ?? false;
  const stats = [
    {
      icon: Flame,
      label: t('streak'),
      value: num(profile, 'currentStreak', 'streakDays', 'streak'),
      className: 'text-coral-400',
      ring: 'border-coral-400/30 bg-coral-500/10',
    },
    {
      icon: Heart,
      label: t('hearts'),
      value: unlimited ? undefined : num(profile, 'hearts', 'heartCount'),
      display: unlimited ? '∞' : undefined,
      className: 'text-heart-400',
      ring: 'border-heart-400/30 bg-heart-500/10',
    },
    {
      icon: Star,
      label: t('stars'),
      value: num(profile, 'totalStars', 'stars'),
      className: 'text-star-400',
      ring: 'border-star-400/30 bg-star-400/10',
    },
    {
      icon: Gem,
      label: t('gems'),
      value: num(profile, 'spiritStones', 'gems', 'crystals'),
      className: 'text-gem-300',
      ring: 'border-gem-400/30 bg-gem-500/10',
    },
  ];
  return (
    <ul className="flex items-center gap-1.5 sm:gap-2" aria-label={t('score')}>
      {stats.map((stat) => (
        <li
          key={stat.label}
          title={stat.label}
          className={cn(
            'flex items-center gap-1 rounded-full border px-2 py-1.5 text-sm font-black tabular-nums backdrop-blur sm:gap-1.5 sm:px-2.5',
            stat.ring,
          )}
        >
          <stat.icon className={cn('size-4', stat.className)} fill="currentColor" aria-hidden />
          <span className="sr-only">{stat.label}: </span>
          {stat.display ?? (stat.value == null ? '—' : formatNumber(stat.value, locale))}
        </li>
      ))}
    </ul>
  );
}

/** Khung khu học viên: sidebar nhóm mục desktop, bottom-nav mobile. */
export function AppShell({ children }: { children: ReactNode }) {
  const t = useTranslations('nav');
  const tc = useTranslations('common');
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === '/dashboard' ? pathname === href : pathname.startsWith(href);

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col overflow-y-auto border-r border-night-700/60 bg-night-950/70 p-4 backdrop-blur-xl lg:flex">
        <BrandMark />
        <nav aria-label={t('menu')} className="mt-6 grid gap-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.labelKey}>
              <p className="mb-1.5 px-3 text-[0.65rem] font-black uppercase tracking-[0.2em] text-ink-400/80">
                {t(group.labelKey)}
              </p>
              <div className="grid gap-1">
                {group.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive(item.href) ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-extrabold transition-all',
                      isActive(item.href)
                        ? 'bg-gradient-to-r from-brand-500/25 to-mint-500/10 text-ink-100 shadow-[inset_0_0_0_1px_rgb(56_189_248/0.35)]'
                        : 'text-ink-300 hover:translate-x-0.5 hover:bg-night-800 hover:text-ink-100',
                    )}
                  >
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-xl', item.tone)}>
                      <item.icon className="size-4.5" aria-hidden />
                    </span>
                    {t(item.key)}
                    {isActive(item.href) ? (
                      <span className="ml-auto size-2 rounded-full bg-brand-400 shadow-[0_0_10px_rgb(56_189_248/0.9)]" aria-hidden />
                    ) : null}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-3 border-t border-night-700/60 pt-4">
          <LanguageSwitcher className="justify-self-start" />
          <Link
            href="/"
            className="flex items-center gap-2 px-1 text-sm font-bold text-ink-400 transition hover:text-ink-100"
          >
            <Home className="size-4" aria-hidden /> {t('home')} · {tc('tagline')}
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 border-b border-night-700/50 bg-night-950/80 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="lg:hidden">
              <BrandMark compact />
            </div>
            <div className="hidden lg:block" />
            <div className="flex items-center gap-2">
              <StatsBar />
              <span className="hidden sm:block lg:hidden">
                <LanguageSwitcher />
              </span>
            </div>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-32 sm:px-6 lg:pb-12">
          {children}
        </main>
      </div>

      <nav
        aria-label={t('menu')}
        className="fixed inset-x-3 bottom-3 z-40 rounded-[1.6rem] border border-night-600/70 bg-night-900/92 shadow-[0_18px_44px_rgb(0_0_0/0.55)] backdrop-blur-xl lg:hidden"
      >
        <ul className="flex overflow-x-auto px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ALL_NAV.map((item) => (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  'flex w-[4.4rem] flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[0.62rem] font-extrabold leading-tight transition',
                  isActive(item.href)
                    ? 'bg-gradient-to-b from-brand-500/30 to-mint-500/15 text-brand-300'
                    : 'text-ink-400',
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
