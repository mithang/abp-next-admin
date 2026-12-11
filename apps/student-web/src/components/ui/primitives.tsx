import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Badge / Input / Textarea / Label / Progress / Skeleton kiểu shadcn/ui. */

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
  {
    variants: {
      variant: {
        default: 'bg-night-700 text-ink-100',
        brand: 'bg-brand-500/20 text-brand-300',
        star: 'bg-star-400/20 text-star-300',
        heart: 'bg-heart-500/20 text-heart-400',
        gem: 'bg-gem-500/20 text-gem-300',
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
  'w-full rounded-2xl border-2 border-night-600 bg-night-800 px-4 py-3 text-base text-ink-100 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none disabled:opacity-50';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, 'min-h-28 resize-y', className)} {...props} />;
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('mb-1.5 block text-sm font-bold text-ink-300', className)} {...props} />
  );
}

export function Progress({
  value,
  className,
  barClassName,
  label,
}: {
  /** 0–100 */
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
      className={cn('h-3 w-full overflow-hidden rounded-full bg-night-700', className)}
    >
      <div
        className={cn('h-full rounded-full bg-brand-400 transition-all', barClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-pulse rounded-2xl bg-night-800', className)} />;
}
