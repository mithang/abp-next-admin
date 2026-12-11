import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { GameCard, GameScreen, QueryState } from '../components/game-ui';
import { getNotifications } from '../features/home/api';
import { asArray, asRecord, formatDate, idOf, pickBool, pickStr } from '../lib/normalize';

export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const query = useQuery({ queryKey: ['ec', 'notifications'], queryFn: getNotifications });
  const items = asArray(query.data, 'items', 'notifications');
  return (
    <GameScreen title={`🔔 ${t('profile.notifications')}`} testID="notifications-screen">
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('profile.notificationsEmpty')}
        onRetry={() => void query.refetch()}
      >
        <VStack space="sm">
          {items.map((item, i) => {
            const data = { ...asRecord(item.data), ...item };
            const read = pickBool(item, ['isRead', 'read', 'readState']);
            return (
              <GameCard key={idOf(item) || i} accent={read ? undefined : '#38BDF8'}>
                <Text className="text-base font-bold">
                  {read ? '📭' : '📬'} {pickStr(data, ['title', 'notificationName', 'name', 'subject'], t('profile.notifications'))}
                </Text>
                {pickStr(data, ['message', 'body', 'content', 'description']) ? (
                  <Text className="text-muted-foreground">{pickStr(data, ['message', 'body', 'content', 'description'])}</Text>
                ) : null}
                <Text className="text-xs text-muted-foreground">
                  {formatDate(pickStr(item, ['creationTime', 'createdAt', 'date']), i18n.language)}
                </Text>
              </GameCard>
            );
          })}
        </VStack>
      </QueryState>
    </GameScreen>
  );
}
