import { View } from 'react-native';
import { AppText as Text } from '../components/design/AppText';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Card,
  Chip,
  FadeIn,
  IconBadge,
  QueryState,
  Screen,
  textStyles,
} from '../components/design/ui';
import { colors } from '../components/design/theme';
import { getNotifications } from '../features/home/api';
import { asArray, asRecord, formatDate, idOf, pickBool, pickStr } from '../lib/normalize';

/** Thông báo: chưa đọc nổi bật, thời gian rõ ràng. */
export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const query = useQuery({ queryKey: ['ec', 'notifications'], queryFn: getNotifications });
  const items = asArray(query.data, 'items', 'notifications');
  const unread = items.filter((item) => !pickBool(item, ['isRead', 'read', 'readState'])).length;

  return (
    <Screen
      title={t('profile.notifications')}
      subtitle={unread ? `${unread} · ${t('common.today')}` : undefined}
      showBack
      testID="notifications-screen"
      refreshing={query.isRefetching}
      onRefresh={() => void query.refetch()}
    >
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError}
        error={query.error}
        isEmpty={!items.length}
        emptyMessage={t('profile.notificationsEmpty')}
        emptyMood="sleep"
        onRetry={() => void query.refetch()}
      >
        <View style={{ gap: 11 }}>
          {items.map((item, i) => {
            const data = { ...asRecord(item.data), ...item };
            const read = pickBool(item, ['isRead', 'read', 'readState']);
            return (
              <FadeIn key={idOf(item) || i} delay={i * 35}>
                <Card accent={read ? undefined : 'rgba(56,189,248,0.55)'} style={{ padding: 14 }}>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                    <IconBadge icon="bell" gradient={read ? 'night' : 'primary'} size={46} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                        <Text style={[textStyles.h3, { flex: 1 }]} numberOfLines={2}>
                          {pickStr(data, ['title', 'notificationName', 'name', 'subject'], t('profile.notifications'))}
                        </Text>
                        {!read ? <View style={styles.unreadDot} /> : null}
                      </View>
                      {pickStr(data, ['message', 'body', 'content', 'description']) ? (
                        <Text style={textStyles.muted}>
                          {pickStr(data, ['message', 'body', 'content', 'description'])}
                        </Text>
                      ) : null}
                      <Chip
                        label={formatDate(pickStr(item, ['creationTime', 'createdAt', 'date']), i18n.language)}
                        icon="clock"
                        color={colors.faint}
                      />
                    </View>
                  </View>
                </Card>
              </FadeIn>
            );
          })}
        </View>
      </QueryState>
    </Screen>
  );
}

const styles = {
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
};
