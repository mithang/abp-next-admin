import { Platform, Vibration } from 'react-native';

/** Rung nhẹ khi chạm/đúng/sai; web dùng navigator.vibrate nếu có, không crash. */
function vibrate(pattern: number | number[]) {
  try {
    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as { vibrate?: (p: number | number[]) => boolean } | undefined;
      nav?.vibrate?.(Array.isArray(pattern) ? pattern : [pattern]);
      return;
    }
    Vibration.vibrate(pattern);
  } catch {
    // thiết bị không hỗ trợ rung: bỏ qua
  }
}

export const haptics = {
  tap: () => vibrate(8),
  select: () => vibrate(12),
  success: () => vibrate([0, 25, 40, 45]),
  error: () => vibrate([0, 60, 50, 60]),
  reward: () => vibrate([0, 30, 50, 30, 50, 70]),
};
