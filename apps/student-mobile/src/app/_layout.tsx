import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
// Import theo subpath từng weight: import từ index của package sẽ kéo
// mọi weight (23 file ttf) vào bundle dù chỉ dùng 6 file dưới đây.
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { BeVietnamPro_400Regular } from '@expo-google-fonts/be-vietnam-pro/400Regular';
import { BeVietnamPro_500Medium } from '@expo-google-fonts/be-vietnam-pro/500Medium';
import { BeVietnamPro_600SemiBold } from '@expo-google-fonts/be-vietnam-pro/600SemiBold';
import { BeVietnamPro_700Bold } from '@expo-google-fonts/be-vietnam-pro/700Bold';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { queryClient } from '../lib/query-client';
import { useAuthStore } from '../stores/auth-store';
import { loadSavedLanguage } from '../i18n';
import { fonts } from '../components/design/fonts';
import '@/global.css';

function RouteGuard({ children }: { children: React.ReactNode }) {
  const status = useAuthStore((s) => s.status);
  const segments = useSegments();
  const router = useRouter();
  useEffect(() => {
    if (status === 'loading') return;
    const inAuth = segments[0] === '(auth)';
    if (status === 'unauthenticated' && !inAuth) router.replace('/(auth)/login');
    else if (status === 'authenticated' && inAuth) router.replace('/(tabs)');
  }, [status, segments, router]);
  return <>{children}</>;
}

export default function RootLayout() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  // Typography §5.4: Baloo 2 (display) + Be Vietnam Pro (body), đóng gói
  // trong app. Key đăng ký lấy từ token fonts.ts để style và font đã nạp
  // không lệch tên nhau.
  const [fontsLoaded, fontError] = useFonts({
    [fonts.display]: Baloo2_800ExtraBold,
    [fonts.displayBold]: Baloo2_700Bold,
    [fonts.body]: BeVietnamPro_400Regular,
    [fonts.bodyMedium]: BeVietnamPro_500Medium,
    [fonts.bodySemiBold]: BeVietnamPro_600SemiBold,
    [fonts.bodyBold]: BeVietnamPro_700Bold,
  });
  // Không để app treo vì font: quá 3 giây chưa xong (hoặc lỗi) thì vẫn
  // render, chữ tạm rơi về font hệ thống và tự đổi khi font nạp xong.
  const [fontWaitExpired, setFontWaitExpired] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontWaitExpired(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    void loadSavedLanguage();
    void bootstrap();
  }, [bootstrap]);
  if (!fontsLoaded && !fontError && !fontWaitExpired) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#060A18',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        accessibilityLabel="loading"
      >
        <StatusBar style="light" />
        <ActivityIndicator color="#2FA8FF" size="large" />
      </View>
    );
  }
  return (
    <GluestackUIProvider mode="dark">
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <RouteGuard>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#060A18' },
            }}
          />
        </RouteGuard>
      </QueryClientProvider>
    </GluestackUIProvider>
  );
}
