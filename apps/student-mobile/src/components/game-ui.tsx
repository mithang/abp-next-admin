import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { AppScreen } from './ui/AppScreen';
import { AppEmptyState, AppErrorState, AppLoading } from './ui/AppStates';
import { setAppLanguage, type AppLanguage } from '../i18n';
import { queryClient } from '../lib/query-client';

/** Khung màn hình tối gamification, cuộn được, nút lớn dễ chạm. */
export function GameScreen({
  title,
  subtitle,
  children,
  testID,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  testID?: string;
}) {
  return (
    <View className="flex-1 bg-background">
      <AppScreen title={title} subtitle={subtitle} scrollable testID={testID}>
        {children}
      </AppScreen>
    </View>
  );
}

export function GameCard({
  children,
  onPress,
  accent,
  testID,
}: {
  children: ReactNode;
  onPress?: () => void;
  accent?: string;
  testID?: string;
}) {
  const inner = (
    <View
      className="rounded-3xl border border-border bg-card p-4"
      style={accent ? { borderColor: accent, borderWidth: 2 } : undefined}
    >
      <VStack space="sm">{children}</VStack>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      className="active:opacity-80"
    >
      {inner}
    </Pressable>
  );
}

export function StatPill({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View className="min-w-[72px] flex-1 items-center rounded-2xl border border-border bg-card px-2 py-3">
      <Text className="text-xl">{icon}</Text>
      <Text className="text-base font-bold">{value}</Text>
      <Text className="text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return <View className="flex-row gap-2">{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <Heading size="md">{children}</Heading>;
}

export function MenuRow({
  icon,
  title,
  subtitle,
  href,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  href: string;
}) {
  const router = useRouter();
  return (
    <GameCard onPress={() => router.push(href as never)}>
      <View className="flex-row items-center gap-3">
        <Text className="text-2xl">{icon}</Text>
        <View className="flex-1">
          <Text className="text-base font-bold">{title}</Text>
          {subtitle ? <Text className="text-sm text-muted-foreground">{subtitle}</Text> : null}
        </View>
        <Text className="text-lg text-muted-foreground">›</Text>
      </View>
    </GameCard>
  );
}

/** Mascot/thú cưng dạng emoji lớn trong vòng tròn tím (không cần asset). */
export function Mascot({ emoji = '🦊', size = 72 }: { emoji?: string; size?: number }) {
  return (
    <View
      className="items-center justify-center self-center rounded-full border-2 border-primary bg-accent"
      style={{ width: size + 24, height: size + 24 }}
    >
      <Text style={{ fontSize: size }}>{emoji}</Text>
    </View>
  );
}

export function LanguageToggle() {
  const { t, i18n } = useTranslation();
  const current: AppLanguage = i18n.language.startsWith('en') ? 'en' : 'vi';
  const choose = (lang: AppLanguage) => {
    void setAppLanguage(lang).then(() => queryClient.invalidateQueries());
  };
  return (
    <View className="flex-row items-center gap-2" accessibilityLabel={t('common.language')}>
      {(['vi', 'en'] as AppLanguage[]).map((lang) => (
        <Pressable
          key={lang}
          onPress={() => choose(lang)}
          accessibilityRole="button"
          accessibilityState={{ selected: current === lang }}
          testID={`language-${lang}`}
          className={
            current === lang
              ? 'rounded-full bg-primary px-4 py-2'
              : 'rounded-full border border-border bg-card px-4 py-2'
          }
        >
          <Text className={current === lang ? 'font-bold text-primary-foreground' : 'font-bold'}>
            {lang === 'vi' ? '🇻🇳 VI' : '🇬🇧 EN'}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** loading/empty/error/offline thống nhất cho query. */
export function QueryState({
  isLoading,
  isError,
  error,
  isEmpty,
  emptyMessage,
  onRetry,
  children,
}: {
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  isEmpty?: boolean;
  emptyMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (isLoading) return <AppLoading />;
  if (isError) {
    const msg =
      error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : t('common.offline');
    return <AppErrorState message={msg} onRetry={onRetry} />;
  }
  if (isEmpty) return <AppEmptyState message={emptyMessage ?? t('common.empty')} />;
  return <>{children}</>;
}

export function ProgressBar({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View className="h-3 overflow-hidden rounded-full bg-secondary">
      <View className="h-full rounded-full bg-primary" style={{ width: `${clamped}%` }} />
    </View>
  );
}
