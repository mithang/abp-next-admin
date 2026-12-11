'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Globe } from 'lucide-react';
import { usePathname, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

/** Chuyển vi/en giữ nguyên trang hiện tại (locale routing của next-intl). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div
      role="group"
      aria-label={t('language')}
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-night-600/80 bg-night-900/80 p-1 backdrop-blur',
        className,
      )}
    >
      <Globe className="ml-1.5 size-4 text-ink-400" aria-hidden />
      {(['vi', 'en'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={locale === option}
          onClick={() => router.replace(pathname, { locale: option })}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-extrabold uppercase transition',
            locale === option
              ? 'bg-gradient-to-b from-brand-400 to-brand-600 text-white shadow'
              : 'text-ink-300 hover:text-ink-100',
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
