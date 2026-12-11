import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EmptyState, Screen } from '../components/design/ui';

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen title={t('app.name')}>
      <EmptyState
        message={t('errors.notFound')}
        mood="think"
        actionLabel={t('tabs.home')}
        onAction={() => router.replace('/(tabs)' as never)}
      />
    </Screen>
  );
}
