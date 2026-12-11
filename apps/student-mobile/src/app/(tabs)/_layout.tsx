import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/ui/text';

function TabIcon({ emoji }: { emoji: string }) {
  return <Text className="text-xl">{emoji}</Text>;
}

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: '#1E293B', borderTopColor: '#334155' },
        tabBarActiveTintColor: '#A78BFA',
        tabBarInactiveTintColor: '#94A3B8',
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: () => <TabIcon emoji="🏠" /> }} />
      <Tabs.Screen name="path" options={{ title: t('tabs.path'), tabBarIcon: () => <TabIcon emoji="🗺️" /> }} />
      <Tabs.Screen name="games" options={{ title: t('tabs.games'), tabBarIcon: () => <TabIcon emoji="🎮" /> }} />
      <Tabs.Screen name="schedule" options={{ title: t('tabs.schedule'), tabBarIcon: () => <TabIcon emoji="📅" /> }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: () => <TabIcon emoji="👤" /> }} />
    </Tabs>
  );
}
