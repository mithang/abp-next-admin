import { forwardRef, type ComponentRef } from 'react';
import { Text as RNText, type TextProps } from 'react-native';
import { resolveFontStyle, type FontVariant } from './fonts';

export type AppTextProps = TextProps & {
  /**
   * 'auto' (mặc định): weight >= 800 -> Baloo 2, còn lại Be Vietnam Pro.
   * 'display': ép Baloo 2. 'body': ép Be Vietnam Pro.
   */
  variant?: FontVariant;
};

/**
 * Text dùng chung của app học viên: drop-in thay cho Text của
 * react-native, tự gắn font đóng gói (Baloo 2 / Be Vietnam Pro) theo
 * fontWeight trong style — xem fonts.ts. Mọi màn hình import Text từ
 * đây (alias `Text`) thay vì từ 'react-native' để không màn nào rơi
 * về font hệ thống.
 */
export const AppText = forwardRef<ComponentRef<typeof RNText>, AppTextProps>(function AppText(
  { variant = 'auto', style, ...props },
  ref,
) {
  return <RNText ref={ref} style={resolveFontStyle(style, variant)} {...props} />;
});
