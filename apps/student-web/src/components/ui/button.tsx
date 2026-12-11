import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/** Button kiểu shadcn/ui: variant + size, hỗ trợ asChild (Radix Slot). */
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl text-sm font-bold transition active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary:
          'bg-brand-500 text-night-950 shadow-[0_4px_0_#047857] hover:bg-brand-400',
        secondary:
          'bg-night-700 text-ink-100 shadow-[0_4px_0_#0b1020] hover:bg-night-600',
        outline:
          'border-2 border-night-600 bg-transparent text-ink-100 hover:border-brand-400 hover:text-brand-300',
        ghost: 'text-ink-300 hover:bg-night-800 hover:text-ink-100',
        star: 'bg-star-400 text-night-950 shadow-[0_4px_0_#b45309] hover:bg-star-300',
        danger: 'bg-heart-500 text-white shadow-[0_4px_0_#9f1239] hover:bg-heart-400',
      },
      size: {
        sm: 'h-9 px-3',
        md: 'h-11 px-5',
        lg: 'h-13 px-7 text-base',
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
