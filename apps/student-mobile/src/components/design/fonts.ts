import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

/**
 * Typography English Center (UIUX-STUDENT-REDESIGN §5.4):
 * - Display/tiêu đề/nút/số HUD: Baloo 2 (700/800).
 * - Body/UI: Be Vietnam Pro (400/500/600/700).
 * Font đóng gói trong app qua @expo-google-fonts/*, nạp ở root layout
 * bằng expo-font useFonts (xem src/app/_layout.tsx). Tên family ở đây là
 * đúng key đã đăng ký với useFonts — mỗi weight một file riêng, vì
 * React Native không tự map fontWeight sang file font khác nhau.
 * Không dùng font hệ thống làm font chính; hệ thống chỉ là fallback
 * khi font chưa tải xong hoặc tải lỗi.
 */
export const fonts = {
  /** Baloo 2 ExtraBold — display/tiêu đề/nút/số HUD (weight >= 800). */
  display: 'Baloo2_800ExtraBold',
  /** Baloo 2 Bold — display weight 700 (H2, chữ trong bong bóng...). */
  displayBold: 'Baloo2_700Bold',
  /** Be Vietnam Pro Regular — body mặc định. */
  body: 'BeVietnamPro_400Regular',
  /** Be Vietnam Pro Medium — body nhấn nhẹ. */
  bodyMedium: 'BeVietnamPro_500Medium',
  /** Be Vietnam Pro SemiBold — đáp án/chip/caption. */
  bodySemiBold: 'BeVietnamPro_600SemiBold',
  /** Be Vietnam Pro Bold — body nhấn mạnh. */
  bodyBold: 'BeVietnamPro_700Bold',
} as const;

export type FontVariant = 'auto' | 'display' | 'body';

const OWN_FAMILIES = new Set<string>(Object.values(fonts));

function weightNumber(weight: TextStyle['fontWeight']): number {
  if (weight == null || weight === 'normal') return 400;
  if (weight === 'bold') return 700;
  const parsed = Number.parseInt(String(weight), 10);
  return Number.isFinite(parsed) ? parsed : 400;
}

/**
 * Map weight -> fontFamily đóng gói.
 * - variant 'display': luôn Baloo 2 (700 hoặc 800).
 * - variant 'body': luôn Be Vietnam Pro theo weight (tối đa 700).
 * - variant 'auto' (mặc định của AppText): theo quy ước sẵn có của
 *   codebase — weight >= 800 là tiêu đề/nút/nhãn/HUD nên dùng Baloo 2
 *   800, còn lại là body/UI dùng Be Vietnam Pro theo weight.
 */
export function fontFamilyForWeight(
  weight: TextStyle['fontWeight'],
  variant: FontVariant = 'auto',
): string {
  const w = weightNumber(weight);
  if (variant === 'display' || (variant === 'auto' && w >= 800)) {
    return w >= 800 ? fonts.display : fonts.displayBold;
  }
  if (w >= 700) return fonts.bodyBold;
  if (w >= 600) return fonts.bodySemiBold;
  if (w >= 500) return fonts.bodyMedium;
  return fonts.body;
}

/**
 * Chuẩn hoá style chữ: gắn fontFamily đóng gói theo fontWeight rồi bỏ
 * fontWeight (đặt 'normal') để web/Android không bôi đậm tổng hợp thêm
 * lên file font đã đúng weight. Style đã khai fontFamily tường minh
 * được giữ nguyên (chỉ bỏ fontWeight nếu đó là font của app).
 */
export function resolveFontStyle(
  style: StyleProp<TextStyle>,
  variant: FontVariant = 'auto',
): TextStyle {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) {
    return OWN_FAMILIES.has(flat.fontFamily)
      ? { ...flat, fontWeight: 'normal' }
      : flat;
  }
  return {
    ...flat,
    fontFamily: fontFamilyForWeight(flat.fontWeight, variant),
    fontWeight: 'normal',
  };
}
