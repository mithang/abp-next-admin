import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Button 3D kiểu game học: gradient, bóng đáy, nhấn lún xuống. */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-display text-sm font-extrabold tracking-wide transition-all duration-150 hover:-translate-y-0.5 active:translate-y-1 active:shadow-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-[linear-gradient(180deg,#38bdf8,#0284c7)] text-white shadow-[0_5px_0_#075985,0_12px_28px_rgb(14_165_233/0.35)] hover:brightness-110',
        mint: 'bg-[linear-gradient(180deg,#34d399,#059669)] text-white shadow-[0_5px_0_#065f46,0_12px_28px_rgb(16_185_129/0.35)] hover:brightness-110',
        coral:
          'bg-[linear-gradient(180deg,#fb923c,#ea580c)] text-white shadow-[0_5px_0_#9a3412,0_12px_28px_rgb(249_115_22/0.4)] hover:brightness-110',
        secondary:
          'border border-night-600 bg-gradient-to-b from-night-700 to-night-800 text-ink-100 shadow-[0_5px_0_#04060f] hover:border-brand-400/60',
        outline:
          'border-2 border-night-600 bg-night-900/50 text-ink-100 hover:border-brand-400 hover:text-brand-300',
        ghost: 'text-ink-300 shadow-none hover:bg-night-800 hover:text-ink-100',
        star: 'bg-[linear-gradient(180deg,#fcd34d,#d97706)] text-night-950 shadow-[0_5px_0_#92400e,0_12px_28px_rgb(245_158_11/0.35)] hover:brightness-110',
        danger:
          'bg-[linear-gradient(180deg,#fb7185,#e11d48)] text-white shadow-[0_5px_0_#881337] hover:brightness-110',
      },
      size: {
        sm: 'h-9 px-3.5',
        md: 'h-11 px-5',
        lg: 'h-14 px-7 text-base [&_svg]:size-5',
        xl: 'h-16 px-9 text-lg [&_svg]:size-6',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({ className, variant, size, asChild, type, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      type={asChild ? undefined : (type ?? 'button')}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { buttonVariants };
