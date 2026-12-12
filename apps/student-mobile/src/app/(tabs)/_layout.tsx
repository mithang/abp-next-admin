import { Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../../components/design/AppText';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { colors, radius, shadow } from '../../components/design/theme';
import { Icon, type IconName } from '../../components/design/Icon';
import { GradientFill } from '../../components/design/ui';
import { haptics } from '../../components/design/haptics';

const TAB_ICONS: Record<string, IconName> = {
  index: 'home',
  path: 'map',
  games: 'gamepad',
  schedule: 'calendar',
  profile: 'user',
};

/** Thanh tab nổi dạng viên thuốc, trạng thái active gradient rõ ràng. */
function FloatingTabBar({ state, descriptors, navigation }: any) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.bar}>
        {state.routes.map((route: any, i: number) => {
          const focused = state.index === i;
          const label = descriptors[route.key]?.options?.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              testID={`tab-${route.name}`}
              onPress={() => {
                haptics.tap();
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              style={[styles.tab, focused && styles.tabActive]}
            >
              {focused ? <GradientFill name="primary" radius={radius.pill} vertical={false} /> : null}
              <Icon
                name={TAB_ICONS[route.name] ?? 'home'}
                size={22}
                color={focused ? '#FFFFFF' : colors.faint}
              />
              <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="path" options={{ title: t('tabs.path') }} />
      <Tabs.Screen name="games" options={{ title: t('tabs.games') }} />
      <Tabs.Screen name="schedule" options={{ title: t('tabs.schedule') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(13,20,46,0.96)',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 5,
    gap: 3,
    ...shadow.card,
  },
  tab: {
    flex: 1,
    minHeight: 54,
    borderRadius: radius.pill,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  tabActive: { ...shadow.glow(colors.primaryDark) },
  label: { color: colors.faint, fontSize: 10.5, fontWeight: '800' },
  labelActive: { color: '#FFFFFF' },
});
