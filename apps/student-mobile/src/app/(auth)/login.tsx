import { useEffect, useState } from 'react';
import * as AuthSession from 'expo-auth-session';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { useTranslation } from 'react-i18next';
import {
  Card,
  FadeIn,
  GradientButton,
  IconBadge,
  Screen,
  textStyles,
} from '../../components/design/ui';
import { colors } from '../../components/design/theme';
import { Mascot } from '../../components/design/Mascot';
import { LanguageToggle } from '../../components/design/LanguageToggle';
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

  const features = [
    { icon: 'map', gradient: 'teal', text: t('auth.feature1') },
    { icon: 'heart', gradient: 'coral', text: t('auth.feature2') },
    { icon: 'gamepad', gradient: 'violet', text: t('auth.feature3') },
  ] as const;

  return (
    <Screen testID="login-screen">
      <View style={{ alignItems: 'flex-end' }}>
        <LanguageToggle />
      </View>

      <FadeIn>
        <View style={{ alignItems: 'center', gap: 8, paddingTop: 8 }}>
          <View style={styles.mascotHalo}>
            <Mascot size={150} mood="cheer" float accessory="star" />
          </View>
          <Text style={[textStyles.h1, { fontSize: 32, textAlign: 'center' }]}>{t('app.name')}</Text>
          <Text style={[textStyles.h2, { textAlign: 'center', color: colors.primary }]}>
            {t('auth.onboardingTitle')}
          </Text>
          <Text style={[textStyles.muted, { textAlign: 'center', maxWidth: 320 }]}>{t('app.tagline')}</Text>
        </View>
      </FadeIn>

      <View style={{ gap: 11 }}>
        {features.map((f, i) => (
          <FadeIn key={f.icon} delay={90 + i * 80}>
            <Card style={{ padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
                <IconBadge icon={f.icon} gradient={f.gradient} size={48} />
                <Text style={[textStyles.body, { flex: 1, fontWeight: '700' }]}>{f.text}</Text>
              </View>
            </Card>
          </FadeIn>
        ))}
      </View>

      <FadeIn delay={360}>
        <View style={{ gap: 12 }}>
          <Text style={[textStyles.muted, { textAlign: 'center' }]}>{t('auth.loginHint')}</Text>
          {error ? (
            <Card accent="rgba(255,90,118,0.55)">
              <Text style={{ color: colors.coral, fontWeight: '800', textAlign: 'center' }}>{error}</Text>
            </Card>
          ) : null}
          {!discovery ? (
            <Text style={[textStyles.muted, { textAlign: 'center' }]}>{t('common.loading')}</Text>
          ) : null}
          <GradientButton
            title={busy ? t('auth.loggingIn') : t('auth.loginCta')}
            icon="rocket"
            gradient="primary"
            onPress={() => void promptAsync()}
            disabled={!request || busy}
            loading={busy}
            testID="login-button"
          />
        </View>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  mascotHalo: {
    width: 196,
    height: 196,
    borderRadius: 98,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(45,212,191,0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(45,212,191,0.35)',
  },
});
