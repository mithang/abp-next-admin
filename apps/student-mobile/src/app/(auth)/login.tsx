import { useEffect, useState } from 'react';
import * as AuthSession from 'expo-auth-session';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { Heading } from '@/components/ui/heading';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, LanguageToggle, Mascot } from '../../components/game-ui';
import { AppButton } from '../../components/ui/AppButton';
import { config } from '../../lib/config';
import { exchangeCode, redirectUri } from '../../features/auth/oidc';
import { useAuthStore } from '../../stores/auth-store';

/** Onboarding + đăng nhập OpenIddict PKCE (client english-center-student-mobile). */
export default function LoginScreen() {
  const { t } = useTranslation();
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const discovery = AuthSession.useAutoDiscovery(config.authority);
  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: config.clientId,
      scopes: config.scopes,
      redirectUri,
      responseType: AuthSession.ResponseType.Code,
      usePKCE: true,
    },
    discovery,
  );

  useEffect(() => {
    if (response?.type !== 'success' || !discovery || !request) return;
    void (async () => {
      setBusy(true);
      try {
        await exchangeCode(discovery, request, response.params.code);
        await setAuthenticated();
      } catch {
        setError(t('auth.loginFailed'));
      } finally {
        setBusy(false);
      }
    })();
  }, [response, discovery, request, setAuthenticated, t]);

  return (
    <GameScreen testID="login-screen">
      <View className="items-end">
        <LanguageToggle />
      </View>
      <Mascot emoji="🦊" size={80} />
      <Heading size="2xl" className="text-center">
        {t('app.name')}
      </Heading>
      <Text className="text-center text-base text-muted-foreground">{t('app.tagline')}</Text>
      <VStack space="sm">
        <GameCard><Text className="text-base">🗺️ {t('auth.onboarding1')}</Text></GameCard>
        <GameCard><Text className="text-base">🎮 {t('auth.onboarding2')}</Text></GameCard>
        <GameCard><Text className="text-base">🤖 {t('auth.onboarding3')}</Text></GameCard>
      </VStack>
      <Text className="text-center text-muted-foreground">{t('auth.loginHint')}</Text>
      {error ? <Text className="text-center text-destructive">{error}</Text> : null}
      {!discovery ? (
        <Text className="text-center text-muted-foreground">{t('common.loading')}</Text>
      ) : null}
      <AppButton
        title={busy ? t('auth.loggingIn') : `🚀 ${t('auth.login')}`}
        onPress={() => void promptAsync()}
        disabled={!request || busy}
        loading={busy}
        testID="login-button"
      />
    </GameScreen>
  );
}
