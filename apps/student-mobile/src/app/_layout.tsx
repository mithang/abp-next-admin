import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { queryClient } from '../lib/query-client';
import { useAuthStore } from '../stores/auth-store';
import { loadSavedLanguage } from '../i18n';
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
  useEffect(() => {
    void loadSavedLanguage();
    void bootstrap();
  }, [bootstrap]);
  return (
    <GluestackUIProvider mode="dark">
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <RouteGuard>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: '#0F172A' },
            }}
          />
        </RouteGuard>
      </QueryClientProvider>
    </GluestackUIProvider>
  );
}
