import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { AppText as Text } from './AppText';
import { fonts } from './fonts';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, gradientEdge, gradients, radius, shadow, type GradientName } from './theme';
import { Icon, type IconName } from './Icon';
import { Mascot, type MascotMood } from './Mascot';
import { haptics } from './haptics';

let gradSeq = 0;

/** Nền gradient SVG phủ kín (không cần expo-linear-gradient). */
export function GradientFill({
  name = 'primary',
  colorsOverride,
  radius: r = radius.xl,
  vertical = true,
}: {
  name?: GradientName;
  colorsOverride?: [string, string];
  radius?: number;
  vertical?: boolean;
}) {
  const [gid] = useState(() => `g-${++gradSeq}`);
  const [a, b] = colorsOverride ?? gradients[name];
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2={vertical ? '0.35' : '1'} y2="1">
          <Stop offset="0" stopColor={a} />
          <Stop offset="1" stopColor={b} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" rx={r} fill={`url(#${gid})`} />
    </Svg>
  );
}

/** Trang trí nền: quầng sáng + sao nhỏ, cố định vị trí (không random khi render). */
const STARS: [number, number, number][] = [
  [8, 6, 2], [88, 4, 2.5], [70, 12, 1.6], [22, 16, 1.5], [95, 22, 1.8],
  [5, 30, 1.6], [82, 38, 1.4], [14, 48, 1.8], [93, 58, 1.5], [6, 70, 1.4],
  [86, 82, 2], [30, 90, 1.5], [60, 6, 1.4], [45, 3, 1.8],
];

export function NightBackdrop() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <GradientFill name="night" radius={0} />
      <View style={[styles.orb, { top: -90, right: -70, backgroundColor: 'rgba(124,58,237,0.30)' }]} />
      <View style={[styles.orb, { top: 240, left: -130, backgroundColor: 'rgba(37,99,235,0.24)' }]} />
      <View style={[styles.orb, { bottom: -120, right: -90, backgroundColor: 'rgba(13,148,136,0.20)' }]} />
      {STARS.map(([x, y, s], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: s * 2,
            height: s * 2,
            borderRadius: s,
            backgroundColor: 'rgba(226,232,255,0.55)',
          }}
        />
      ))}
    </View>
  );
}

/** Hiệu ứng xuất hiện: mờ + trượt lên, so le theo delay. */
export function FadeIn({
  children,
  delay = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 420,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Khung màn hình chuẩn: nền tối sâu + safe area + header (back/title/action)
 * + cuộn + pull-to-refresh + tránh bàn phím.
 */
export function Screen({
  title,
  subtitle,
  children,
  testID,
  headerRight,
  showBack = false,
  scroll = true,
  refreshing,
  onRefresh,
  padded = true,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  testID?: string;
  headerRight?: ReactNode;
  showBack?: boolean;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  padded?: boolean;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const header =
    title || showBack || headerRight ? (
      <View style={styles.headerRow}>
        {showBack ? (
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
            hitSlop={8}
          >
            <Icon name="chevronLeft" size={24} />
          </Pressable>
        ) : null}
        <View style={{ flex: 1 }}>
          {title ? (
            <Text style={styles.screenTitle} accessibilityRole="header">
              {title}
            </Text>
          ) : null}
          {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
        </View>
        {headerRight}
      </View>
    ) : null;

  const body = (
    <View style={[styles.screenBody, padded && { paddingHorizontal: 18 }]}>
      {header}
      {children}
    </View>
  );

  return (
    <View style={styles.screenRoot} testID={testID}>
      <NightBackdrop />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 110, flexGrow: 1 }}
              refreshControl={
                onRefresh ? (
                  <RefreshControl
                    refreshing={Boolean(refreshing)}
                    onRefresh={onRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                  />
                ) : undefined
              }
            >
              {body}
            </ScrollView>
          ) : (
            body
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

/** Thẻ bo góc lớn, viền sáng nhẹ, bóng sâu; tùy chọn gradient/accent. */
export function Card({
  children,
  onPress,
  gradient,
  accent,
  style,
  testID,
  accessibilityLabel,
}: {
  children: ReactNode;
  onPress?: () => void;
  gradient?: GradientName;
  accent?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
}) {
  const inner = (
    <View
      style={[
        styles.card,
        accent ? { borderColor: accent, borderWidth: 1.5 } : null,
        style,
      ]}
    >
      {gradient ? <GradientFill name={gradient} radius={radius.xl} /> : null}
      <View style={{ gap: 10, width: '100%' }}>{children}</View>
    </View>
  );
  if (!onPress) return inner;
  return (
    <Pressable
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [pressed && styles.cardPressed]}
    >
      {inner}
    </Pressable>
  );
}

/** Nút chính gradient có cạnh dưới 3D như app học thật. */
export function GradientButton({
  title,
  onPress,
  gradient = 'primary',
  icon,
  disabled,
  loading,
  testID,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  gradient?: GradientName;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        haptics.tap();
        onPress();
      }}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.btn3d,
        {
          borderBottomColor: isDisabled ? '#1E293B' : gradientEdge[gradient],
          borderBottomWidth: pressed && !isDisabled ? 1 : 5,
          transform: [{ translateY: pressed && !isDisabled ? 3 : 0 }],
          opacity: isDisabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      <GradientFill name={gradient} radius={radius.lg} vertical={false} />
      <View style={styles.btnContent}>
        {loading ? <ActivityIndicator color="#FFFFFF" /> : null}
        {icon && !loading ? <Icon name={icon} size={20} color="#FFFFFF" /> : null}
        <Text style={styles.btnText}>{title}</Text>
      </View>
    </Pressable>
  );
}

export function GhostButton({
  title,
  onPress,
  icon,
  disabled,
  loading,
  testID,
  danger,
  style,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  testID?: string;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={() => {
        if (isDisabled) return;
        haptics.tap();
        onPress();
      }}
      disabled={isDisabled}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: Boolean(isDisabled), busy: Boolean(loading) }}
      style={({ pressed }) => [
        styles.ghostBtn,
        danger && { borderColor: 'rgba(255,90,118,0.55)' },
        pressed && styles.pressed,
        isDisabled && { opacity: 0.45 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.primary} /> : null}
      {icon && !loading ? (
        <Icon name={icon} size={19} color={danger ? colors.coral : colors.primary} />
      ) : null}
      <Text style={[styles.ghostBtnText, danger && { color: colors.coral }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  icon,
  color = colors.primary,
  filled,
}: {
  label: string;
  icon?: IconName;
  color?: string;
  filled?: boolean;
}) {
  return (
    <View
      style={[
        styles.chip,
        filled
          ? { backgroundColor: color, borderColor: color }
          : { backgroundColor: 'rgba(18,27,56,0.75)', borderColor: colors.border },
      ]}
    >
      {icon ? <Icon name={icon} size={14} color={filled ? '#FFFFFF' : color} filled /> : null}
      <Text style={[styles.chipText, filled && { color: '#FFFFFF' }]}>{label}</Text>
    </View>
  );
}

/** Huy hiệu icon trong vòng gradient. */
export function IconBadge({
  icon,
  gradient = 'primary',
  size = 48,
  iconSize,
}: {
  icon: IconName;
  gradient?: GradientName;
  size?: number;
  iconSize?: number;
}) {
  return (
    <View
      style={[
        styles.iconBadge,
        { width: size, height: size, borderRadius: size * 0.34 },
        shadow.glow(gradients[gradient][1]),
      ]}
    >
      <GradientFill name={gradient} radius={size * 0.34} />
      <View style={{ position: 'relative', zIndex: 1 }}>
        <Icon name={icon} size={iconSize ?? size * 0.52} color="#FFFFFF" />
      </View>
    </View>
  );
}

/** Thanh tiến độ có animation + vệt sáng. */
export function ProgressBar({
  percent,
  height = 12,
  gradient = 'green',
  trackColor = 'rgba(148,163,255,0.18)',
}: {
  percent: number;
  height?: number;
  gradient?: GradientName;
  trackColor?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(anim, {
      toValue: clamped,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    a.start();
    return () => a.stop();
  }, [anim, clamped]);
  return (
    <View
      style={{ height, borderRadius: height / 2, backgroundColor: trackColor, overflow: 'hidden' }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius: height / 2,
          width: anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
        }}
      >
        <GradientFill name={gradient} radius={height / 2} vertical={false} />
        <View
          style={{
            position: 'absolute',
            top: 2,
            left: 6,
            right: 6,
            height: Math.max(2, height * 0.32),
            borderRadius: height,
            backgroundColor: 'rgba(255,255,255,0.35)',
          }}
        />
      </Animated.View>
    </View>
  );
}

/** Vòng tiến độ (mục tiêu ngày / độ chính xác). */
export function ProgressRing({
  percent,
  size = 92,
  stroke = 10,
  color = colors.primary,
  trackColor = 'rgba(148,163,255,0.20)',
  children,
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  children?: ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={trackColor} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${c}`}
          strokeDashoffset={c - (clamped / 100) * c}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

/** Chỉ số gamification: tim/lửa/linh thạch/sao/XP. */
export function StatPill({
  icon,
  value,
  label,
  color,
  onPress,
}: {
  icon: IconName;
  value: string;
  label?: string;
  color: string;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.statPill}>
      <Icon name={icon} size={20} color={color} filled />
      <View>
        <Text style={styles.statValue}>{value}</Text>
        {label ? <Text style={styles.statLabel}>{label}</Text> : null}
      </View>
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label ?? ''} ${value}`}>
      {content}
    </Pressable>
  );
}

export function SectionHeader({
  title,
  icon,
  actionLabel,
  onAction,
}: {
  title: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionRow}>
      {icon ? <Icon name={icon} size={20} color={colors.amber} filled /> : null}
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {title}
      </Text>
      <View style={{ flex: 1 }} />
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}
        >
          <Text style={styles.sectionActionText}>{actionLabel}</Text>
          <Icon name="chevronRight" size={16} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Hàng menu có icon badge gradient + phụ đề + chevron. */
export function MenuRow({
  icon,
  gradient = 'primary',
  title,
  subtitle,
  badge,
  onPress,
  testID,
}: {
  icon: IconName;
  gradient?: GradientName;
  title: string;
  subtitle?: string;
  badge?: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Card onPress={onPress} testID={testID} accessibilityLabel={title} style={styles.menuCard}>
      <View style={styles.menuRow}>
        <IconBadge icon={icon} gradient={gradient} size={46} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.menuTitle}>{title}</Text>
          {subtitle ? <Text style={styles.menuSubtitle}>{subtitle}</Text> : null}
        </View>
        {badge ? <Chip label={badge} color={colors.coral} filled /> : null}
        <Icon name="chevronRight" size={20} color={colors.faint} />
      </View>
    </Card>
  );
}

/** Tab đoạn (segmented control) cho lọc/xếp hạng. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented} accessibilityRole="tablist">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              haptics.select();
              onChange(opt.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={opt.label}
            style={[styles.segment, active && styles.segmentActive]}
          >
            {active ? <GradientFill name="primary" radius={radius.md} vertical={false} /> : null}
            <View style={styles.segmentContent}>
              {opt.icon ? (
                <Icon name={opt.icon} size={16} color={active ? '#FFFFFF' : colors.muted} filled />
              ) : null}
              <Text style={[styles.segmentText, active && { color: '#FFFFFF' }]}>{opt.label}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function StarsRow({ stars, max = 3, size = 22 }: { stars: number; max?: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`${stars}/${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <Icon
          key={i}
          name="star"
          size={size}
          color={i < stars ? colors.star : 'rgba(148,163,255,0.30)'}
          filled
        />
      ))}
    </View>
  );
}

export function HeartsRow({
  hearts,
  max = 5,
  unlimited,
  size = 20,
}: {
  hearts: number;
  max?: number;
  unlimited?: boolean;
  size?: number;
}) {
  const { t } = useTranslation();
  if (unlimited) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <Icon name="heart" size={size} color={colors.heart} filled />
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>{t('common.unlimited')}</Text>
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: 3 }} accessibilityLabel={`${hearts}/${max}`}>
      {Array.from({ length: max }).map((_, i) => (
        <Icon
          key={i}
          name="heart"
          size={size}
          color={i < hearts ? colors.heart : 'rgba(148,163,255,0.28)'}
          filled
        />
      ))}
    </View>
  );
}

/** Skeleton shimmer khi tải. */
export function Skeleton({ height = 18, width = '100%', radius: r = 10 }: { height?: number; width?: number | `${number}%`; radius?: number }) {
  const [v] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 0.75, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      style={{ height, width, borderRadius: r, backgroundColor: colors.surface3, opacity: v }}
      accessibilityElementsHidden
    />
  );
}

export function SkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <View style={{ gap: 14 }} accessibilityLabel="loading">
      {Array.from({ length: count }).map((_, i) => (
        <Card key={i}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Skeleton height={48} width={48} radius={16} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton height={16} width="70%" />
              <Skeleton height={12} width="45%" />
            </View>
          </View>
          <Skeleton height={12} />
        </Card>
      ))}
    </View>
  );
}

export function EmptyState({
  title,
  message,
  mood = 'sleep',
  actionLabel,
  onAction,
}: {
  title?: string;
  message: string;
  mood?: MascotMood;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Mascot size={96} mood={mood} float />
        {title ? <Text style={styles.emptyTitle}>{title}</Text> : null}
        <Text style={styles.emptyText}>{message}</Text>
        {actionLabel && onAction ? (
          <GradientButton title={actionLabel} onPress={onAction} style={{ marginTop: 8, minWidth: 180 }} />
        ) : null}
      </View>
    </Card>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Card accent="rgba(255,90,118,0.5)" style={{ alignItems: 'center', paddingVertical: 24 }}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Mascot size={88} mood="sad" variant="pink" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name="wifiOff" size={18} color={colors.coral} />
          <Text style={styles.emptyTitle}>{t('common.failed')}</Text>
        </View>
        <Text style={styles.emptyText}>{message ?? t('common.offlineHint')}</Text>
        {onRetry ? (
          <GradientButton
            title={t('common.retry')}
            icon="refresh"
            onPress={onRetry}
            style={{ marginTop: 8, minWidth: 170 }}
          />
        ) : null}
      </View>
    </Card>
  );
}

/** Bọc query: skeleton / error+retry / empty(mascot) / nội dung. */
export function QueryState({
  isLoading,
  isError,
  error,
  isEmpty,
  emptyTitle,
  emptyMessage,
  emptyMood,
  onRetry,
  children,
}: {
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyMood?: MascotMood;
  onRetry?: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (isLoading) return <SkeletonCards />;
  if (isError) {
    const msg =
      error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : undefined;
    return <ErrorState message={msg} onRetry={onRetry} />;
  }
  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle}
        message={emptyMessage ?? t('common.empty')}
        mood={emptyMood}
      />
    );
  }
  return <>{children}</>;
}

/** Pháo giấy ăn mừng kết quả (Animated, không cần thư viện). */
export function Confetti({ count = 36 }: { count?: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 9) * 90,
        size: 6 + (i % 4) * 2.5,
        color: [colors.primary, colors.amber, colors.green, colors.pink, colors.violet, colors.teal][i % 6],
        rotate: (i * 47) % 360,
        round: i % 3 === 0,
      })),
    [count],
  );
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 2600,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: -20,
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 0.45,
            borderRadius: p.round ? p.size / 2 : 2,
            backgroundColor: p.color,
            opacity: v.interpolate({ inputRange: [0, 0.75, 1], outputRange: [1, 1, 0] }),
            transform: [
              {
                translateY: v.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-10 - p.delay / 6, 520],
                }),
              },
              {
                rotate: v.interpolate({
                  inputRange: [0, 1],
                  outputRange: [`${p.rotate}deg`, `${p.rotate + 540}deg`],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

/** Avatar chữ cái đầu trong vòng gradient. */
export function Avatar({
  name,
  size = 48,
  gradient = 'violet',
}: {
  name: string;
  size?: number;
  gradient?: GradientName;
}) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
        shadow.glow(gradients[gradient][1]),
      ]}
      accessibilityLabel={name}
    >
      <GradientFill name={gradient} radius={size / 2} />
      <Text style={{ color: '#FFFFFF', fontWeight: '900', fontSize: size * 0.42 }}>{initial}</Text>
    </View>
  );
}

/** Thang chữ §5.4: tiêu đề Baloo 2, body Be Vietnam Pro (xem fonts.ts). */
export const textStyles = {
  h1: { color: colors.text, fontSize: 26, fontWeight: '900', fontFamily: fonts.display, letterSpacing: -0.3 } as TextStyle,
  h2: { color: colors.text, fontSize: 20, fontWeight: '800', fontFamily: fonts.display } as TextStyle,
  h3: { color: colors.text, fontSize: 16.5, fontWeight: '800', fontFamily: fonts.display } as TextStyle,
  body: { color: colors.text, fontSize: 15, lineHeight: 21, fontFamily: fonts.body } as TextStyle,
  muted: { color: colors.muted, fontSize: 13.5, lineHeight: 19, fontFamily: fonts.body } as TextStyle,
  small: { color: colors.muted, fontSize: 12.5, fontFamily: fonts.body } as TextStyle,
  caption: { color: colors.faint, fontSize: 11.5, fontWeight: '700', fontFamily: fonts.bodyBold, letterSpacing: 0.6 } as TextStyle,
};

const styles = StyleSheet.create({
  screenRoot: { flex: 1, backgroundColor: colors.bg },
  screenBody: { flex: 1, gap: 16, paddingTop: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
  },
  screenTitle: { color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.3 },
  screenSubtitle: { color: colors.muted, fontSize: 13.5, marginTop: 2 },
  orb: { position: 'absolute', width: 260, height: 260, borderRadius: 130 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    padding: 16,
    overflow: 'hidden',
    ...shadow.card,
  },
  cardPressed: { transform: [{ scale: 0.985 }], opacity: 0.94 },
  pressed: { opacity: 0.75 },
  btn3d: {
    minHeight: 54,
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'center',
    ...shadow.card,
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  btnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', letterSpacing: 0.2 },
  ghostBtn: {
    minHeight: 52,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: 'rgba(18,27,56,0.72)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  ghostBtnText: { color: colors.text, fontSize: 15.5, fontWeight: '800' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
  iconBadge: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  statPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(18,27,56,0.82)',
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
    minHeight: 44,
  },
  statValue: { color: colors.text, fontSize: 15, fontWeight: '900', lineHeight: 17 },
  statLabel: { color: colors.muted, fontSize: 10.5, fontWeight: '700', lineHeight: 13 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '900', letterSpacing: -0.2 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6 },
  sectionActionText: { color: colors.primary, fontSize: 13.5, fontWeight: '800' },
  menuCard: { padding: 13 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  menuTitle: { color: colors.text, fontSize: 15.5, fontWeight: '800' },
  menuSubtitle: { color: colors.muted, fontSize: 12.5 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderSoft,
    borderRadius: radius.lg,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: { ...shadow.card },
  segmentContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 10,
  },
  segmentText: { color: colors.muted, fontSize: 13.5, fontWeight: '800', textAlign: 'center' },
  emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '900', textAlign: 'center' },
  emptyText: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 300 },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
