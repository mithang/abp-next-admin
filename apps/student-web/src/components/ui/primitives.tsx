import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Badge / Input / Textarea / Label / Progress / Skeleton — hệ đêm sao. */

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold',
  {
    variants: {
      variant: {
        default: 'border border-night-600 bg-night-800 text-ink-100',
        brand: 'border border-brand-400/40 bg-brand-500/15 text-brand-300',
        mint: 'border border-mint-400/40 bg-mint-500/15 text-mint-300',
        coral: 'border border-coral-400/40 bg-coral-500/15 text-coral-300',
        star: 'border border-star-400/40 bg-star-400/15 text-star-300',
        heart: 'border border-heart-400/40 bg-heart-500/15 text-heart-400',
        gem: 'border border-gem-400/40 bg-gem-500/15 text-gem-300',
        outline: 'border border-night-600 text-ink-300',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

const fieldClass =
  'w-full rounded-2xl border-2 border-night-600 bg-night-950/60 px-4 py-3 text-base font-medium text-ink-100 shadow-[inset_0_2px_8px_rgb(0_0_0/0.35)] placeholder:text-ink-400/70 transition focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-500/20 disabled:opacity-50';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, 'min-h-28 resize-y leading-relaxed', className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('mb-1.5 block text-sm font-extrabold text-ink-300', className)} {...props} />
  );
}

export function Progress({
  value,
  className,
  barClassName,
  label,
}: {
  value: number;
  className?: string;
  barClassName?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn(
        'h-3.5 w-full overflow-hidden rounded-full border border-night-600/60 bg-night-950/70 shadow-[inset_0_2px_5px_rgb(0_0_0/0.5)]',
        className,
      )}
    >
      <div
        className={cn(
          'relative h-full rounded-full bg-[linear-gradient(90deg,#0ea5e9,#2dd4bf,#a3e635)] transition-[width] duration-500 ease-out',
          barClassName,
        )}
        style={{ width: `${clamped}%` }}
      >
        <span className="absolute inset-x-1 top-0.5 h-1 rounded-full bg-white/45" aria-hidden />
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('ec-skeleton rounded-[var(--radius-card)]', className)} />;
}
