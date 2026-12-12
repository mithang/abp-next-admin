import type { ReactNode } from 'react';
import { Star, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Ô icon gradient dùng khắp app (game, nhiệm vụ, lối tắt...). */
export function IconTile({
  icon: Icon,
  tone = 'sky',
  className,
  iconClassName = 'size-6',
}: {
  icon: LucideIcon;
  tone?: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
  className?: string;
  iconClassName?: string;
}) {
  const tones = {
    sky: 'from-sky-400 to-blue-600 shadow-[0_6px_18px_rgb(14_165_233/0.45)]',
    mint: 'from-emerald-300 to-teal-600 shadow-[0_6px_18px_rgb(16_185_129/0.45)]',
    coral: 'from-orange-300 to-orange-600 shadow-[0_6px_18px_rgb(249_115_22/0.45)]',
    violet: 'from-violet-300 to-purple-600 shadow-[0_6px_18px_rgb(139_92_246/0.45)]',
    gold: 'from-amber-300 to-amber-600 shadow-[0_6px_18px_rgb(245_158_11/0.45)]',
    rose: 'from-rose-300 to-rose-600 shadow-[0_6px_18px_rgb(244_63_94/0.45)]',
  } as const;
  return (
    <span
      className={cn(
        'grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white',
        tones[tone],
        className,
      )}
    >
      <Icon className={iconClassName} aria-hidden />
    </span>
  );
}

/** Hàng sao 0–3 (hoặc n) có nhãn trợ năng. */
export function StarsRow({
  value,
  max = 3,
  label,
  className,
  starClassName = 'size-4',
}: {
  value: number;
  max?: number;
  label: string;
  className?: string;
  starClassName?: string;
}) {
  return (
    <span className={cn('inline-flex gap-0.5', className)} role="img" aria-label={label}>
      {Array.from({ length: max }).map((_, index) => (
        <Star
          key={index}
          aria-hidden
          className={cn(
            starClassName,
            index < value ? 'text-star-400 drop-shadow-[0_0_6px_rgb(251_191_36/0.7)]' : 'text-night-600',
          )}
          fill={index < value ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}

/** Vòng XP/cấp độ SVG với phần trăm ở giữa. */
export function XpRing({
  percent,
  size = 112,
  stroke = 10,
  children,
  label,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  label: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id="xp-ring-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="60%" stopColor="#2dd4bf" />
            <stop offset="100%" stopColor="#a3e635" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgb(42 56 120 / 0.7)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#xp-ring-grad)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

/** Tiêu đề mục có icon + hành động phụ. */
export function SectionTitle({
  icon: Icon,
  tone = 'sky',
  children,
  action,
  id,
}: {
  icon?: LucideIcon;
  tone?: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
  children: ReactNode;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
      <h2 id={id} className="flex items-center gap-2.5 text-xl font-black tracking-tight sm:text-2xl">
        {Icon ? <IconTile icon={Icon} tone={tone} className="size-9 rounded-xl" iconClassName="size-5" /> : null}
        {children}
      </h2>
      {action}
    </div>
  );
}

/** Thẻ chỉ số gamification (tim/streak/sao/linh thạch/XP). */
export function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
  tone = 'sky',
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  suffix?: string;
  tone?: 'sky' | 'mint' | 'coral' | 'violet' | 'gold' | 'rose';
  hint?: string;
}) {
  const glow = {
    sky: 'hover:border-brand-400/60',
    mint: 'hover:border-mint-400/60',
    coral: 'hover:border-coral-400/60',
    violet: 'hover:border-gem-400/60',
    gold: 'hover:border-star-400/60',
    rose: 'hover:border-heart-400/60',
  } as const;
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-[var(--radius-card)] border border-night-700/80 bg-gradient-to-b from-night-850 to-night-900 p-4 shadow-[var(--shadow-pop)] transition hover:-translate-y-0.5',
        glow[tone],
      )}
    >
      <IconTile icon={Icon} tone={tone} className="size-11" iconClassName="size-6" />
      <div className="min-w-0">
        <p className="truncate font-display text-2xl font-black leading-none tracking-tight">
          {value}
          {suffix ? <span className="ml-1 text-sm font-bold text-ink-400">{suffix}</span> : null}
        </p>
        <p className="mt-1 truncate text-[0.7rem] font-extrabold uppercase tracking-wider text-ink-400">
          {label}
        </p>
        {hint ? <p className="mt-0.5 truncate text-xs font-semibold text-ink-400">{hint}</p> : null}
      </div>
    </div>
  );
}
