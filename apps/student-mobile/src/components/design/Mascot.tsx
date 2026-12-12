import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import { colors } from './theme';

export type MascotMood = 'happy' | 'cheer' | 'think' | 'sad' | 'sleep' | 'love';
export type MascotVariant = 'coral' | 'teal' | 'violet' | 'amber' | 'pink' | 'blue';

// [sáng, đậm, tai trong, khăn sáng, khăn đậm] — khớp palette web
// (apps/student-web/src/components/gamification/mascot.tsx BODY):
// coral là cáo cam ấm + khăn sky mặc định Kiko theo spec §4.1;
// blue (web: aqua) thân xanh nên khăn cam cho tương phản, còn lại khăn sky.
const VARIANTS: Record<MascotVariant, [string, string, string, string, string]> = {
  coral: ['#FB923C', '#EA580C', '#FED7AA', '#38BDF8', '#0284C7'],
  teal: ['#5EEAD4', '#14B8A6', '#99F6E4', '#38BDF8', '#0284C7'],
  violet: ['#C4B5FD', '#8B5CF6', '#DDD6FE', '#38BDF8', '#0284C7'],
  amber: ['#FCD34D', '#F59E0B', '#FDE68A', '#38BDF8', '#0284C7'],
  pink: ['#F9A8D4', '#EC4899', '#FBCFE8', '#38BDF8', '#0284C7'],
  blue: ['#7DD3FC', '#2563EB', '#BAE6FD', '#FB923C', '#EA580C'],
};

let gradientSeq = 0;

/**
 * Mascot "Kiko" vẽ SVG gốc (không copy asset/brand): cáo nhỏ cam ấm,
 * khăn quàng xanh sky, tai to, mắt đen to, má hồng (spec
 * UIUX-STUDENT-REDESIGN.md §4.1), bụng kem, đuôi cong, sao nhỏ trên đầu.
 * Dùng ở home/lesson/feedback/empty/login.
 *
 * Path data dùng chung với web (apps/student-web/src/components/gamification/
 * mascot.tsx, viewBox 0 0 120 120) — không shared package, sửa hình Kiko thì
 * sửa cả hai file, giữ nguyên chuỗi `d` khớp nhau. Mobile có thêm accessory
 * crown/leaf/headphones và mood love mà API web không có.
 */
export function Mascot({
  size = 96,
  mood = 'happy',
  variant = 'coral',
  accessory,
  float = false,
}: {
  size?: number;
  mood?: MascotMood;
  variant?: MascotVariant;
  accessory?: 'crown' | 'leaf' | 'headphones' | 'star';
  float?: boolean;
}) {
  const [light, dark, inner, scarf, scarfDeep] = VARIANTS[variant];
  const [gid] = useState(() => `mascot-${++gradientSeq}`);
  const [bob] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!float) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -6, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bob, float]);

  const eyes = (() => {
    switch (mood) {
      case 'cheer':
      case 'love':
        return (
          <>
            <Path d="M38 58q6-7 12 0" stroke="#0B2233" strokeWidth={4} fill="none" strokeLinecap="round" />
            <Path d="M70 58q6-7 12 0" stroke="#0B2233" strokeWidth={4} fill="none" strokeLinecap="round" />
          </>
        );
      case 'sad':
        return (
          <>
            <Circle cx={44} cy={60} r={4.5} fill="#0B2233" />
            <Circle cx={76} cy={60} r={4.5} fill="#0B2233" />
            <Path d="M36 50l14 4M84 50l-14 4" stroke="#0B2233" strokeWidth={3.5} strokeLinecap="round" />
          </>
        );
      case 'sleep':
        return (
          <>
            <Path d="M37 59q7 5 14 0" stroke="#0B2233" strokeWidth={4} fill="none" strokeLinecap="round" />
            <Path d="M69 59q7 5 14 0" stroke="#0B2233" strokeWidth={4} fill="none" strokeLinecap="round" />
            <Path d="M88 30h9l-9 9h9" stroke={colors.muted} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );
      case 'think':
        return (
          <>
            <Circle cx={46} cy={58} r={5} fill="#0B2233" />
            <Circle cx={78} cy={58} r={5} fill="#0B2233" />
            <Circle cx={47.8} cy={56.2} r={1.7} fill="#FFFFFF" />
            <Circle cx={79.8} cy={56.2} r={1.7} fill="#FFFFFF" />
            <Path d="M36 49q8-4 15-1M69 48q8-3 15 1" stroke="#0B2233" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          </>
        );
      default:
        return (
          <>
            <Circle cx={44} cy={58} r={5.5} fill="#0B2233" />
            <Circle cx={76} cy={58} r={5.5} fill="#0B2233" />
            <Circle cx={46} cy={56} r={1.9} fill="#FFFFFF" />
            <Circle cx={78} cy={56} r={1.9} fill="#FFFFFF" />
          </>
        );
    }
  })();

  const mouth = (() => {
    switch (mood) {
      case 'cheer':
        return <Path d="M50 72q10 10 20 0q-2 10-10 10t-10-10Z" fill="#0B2233" />;
      case 'sad':
        return <Path d="M51 79q9-6 18 0" stroke="#0B2233" strokeWidth={3.5} fill="none" strokeLinecap="round" />;
      case 'sleep':
        return <Circle cx={60} cy={75} r={3.4} fill="#0B2233" />;
      case 'think':
        return <Path d="M53 76h14" stroke="#0B2233" strokeWidth={3.5} strokeLinecap="round" />;
      default:
        return <Path d="M50 71q10 9 20 0" stroke="#0B2233" strokeWidth={4} fill="none" strokeLinecap="round" />;
    }
  })();

  const art = (
    <Svg width={size} height={size} viewBox="0 0 120 120" accessibilityLabel="mascot">
      <Defs>
        <LinearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      {/* đuôi cong */}
      <Path d="M92 92q22-4 18-26-14 12-24 10 8 8 6 16Z" fill={dark} opacity={0.85} />
      <Path d="M104 74q6-3 6-8-6 4-10 4 3 2 4 4Z" fill="#FFF7E6" />
      {/* tai */}
      <Path d="M30 38 24 10l26 14Z" fill={`url(#${gid})`} />
      <Path d="M90 38l6-28-26 14Z" fill={`url(#${gid})`} />
      <Path d="M32 31 29 17l14 8Z" fill={inner} />
      <Path d="M88 31l3-14-14 8Z" fill={inner} />
      {/* thân tròn */}
      <Ellipse cx={60} cy={66} rx={38} ry={40} fill={`url(#${gid})`} />
      {/* bụng/mõm kem */}
      <Ellipse cx={60} cy={84} rx={22} ry={19} fill="#FFF7E6" />
      <Ellipse cx={60} cy={70} rx={17} ry={12} fill="#FFF7E6" opacity={0.9} />
      {/* má hồng */}
      <Ellipse cx={33} cy={70} rx={7} ry={4.5} fill="#FDA4AF" opacity={0.85} />
      <Ellipse cx={87} cy={70} rx={7} ry={4.5} fill="#FDA4AF" opacity={0.85} />
      {eyes}
      {/* mũi */}
      <Path d="M56.5 66h7l-3.5 4Z" fill="#0B2233" />
      {mouth}
      {/* khăn quàng sky theo spec §4.1 (cùng 2 path với web) */}
      <Path d="M28 92q32 12 64 0l0 8q-32 12-64 0Z" fill={scarf} />
      <Path d="M78 98l10 0-2 16-10-2Z" fill={scarfDeep} />
      {/* tay */}
      <Ellipse cx={24} cy={82} rx={7} ry={10} fill={dark} transform="rotate(18 24 82)" />
      <Ellipse cx={96} cy={82} rx={7} ry={10} fill={dark} transform="rotate(-18 96 82)" />
      {/* chân */}
      <Ellipse cx={44} cy={107} rx={10} ry={5.5} fill={dark} />
      <Ellipse cx={76} cy={107} rx={10} ry={5.5} fill={dark} />
      {/* phụ kiện */}
      {accessory === 'star' || !accessory ? (
        <Path
          d="M60 14l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7L60 14Z"
          fill={colors.star}
          stroke="#B45309"
          strokeWidth={1}
          strokeLinejoin="round"
        />
      ) : null}
      {accessory === 'crown' ? (
        <Path d="M44 26 40 10l12 7 8-11 8 11 12-7-4 16Z" fill={colors.star} stroke="#B45309" strokeWidth={1.5} strokeLinejoin="round" />
      ) : null}
      {accessory === 'leaf' ? (
        <Path d="M60 24q2-14 16-16-1 14-14 17Z" fill="#4ADE80" stroke="#166534" strokeWidth={1.5} strokeLinejoin="round" />
      ) : null}
      {accessory === 'headphones' ? (
        <>
          <Path d="M26 58a36 36 0 0 1 68 0" stroke="#1E293B" strokeWidth={7} fill="none" strokeLinecap="round" />
          <Ellipse cx={24} cy={62} rx={7} ry={11} fill="#1E293B" />
          <Ellipse cx={96} cy={62} rx={7} ry={11} fill="#1E293B" />
          <Ellipse cx={24} cy={62} rx={3.5} ry={6.5} fill={colors.primary} />
          <Ellipse cx={96} cy={62} rx={3.5} ry={6.5} fill={colors.primary} />
        </>
      ) : null}
      {mood === 'love' ? (
        <Path d="M98 34c-2-5-11-5-11 1 0 5 6 8 11 12 5-4 11-7 11-12 0-6-9-6-11-1Z" fill={colors.heart} />
      ) : null}
    </Svg>
  );

  if (!float) return <View style={{ width: size, height: size }}>{art}</View>;
  return (
    <Animated.View style={{ width: size, height: size, transform: [{ translateY: bob }] }}>
      {art}
    </Animated.View>
  );
}
