import { useTranslation } from 'react-i18next';
import { GameScreen } from '../components/game-ui';
import { AppEmptyState } from '../components/ui/AppStates';
import { AppNavButton } from '../components/ui/AppNavButton';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <GameScreen title={t('app.name')}>
      <AppEmptyState message={t('errors.notFound')} />
      <AppNavButton title={t('tabs.home')} href="/(tabs)" />
    </GameScreen>
  );
}
