import { Tabs } from 'expo-router';
import { House, MessageCircle, Settings, Users } from 'lucide-react-native';
import { fontWeight } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export default function TabsLayout() {
  const { c } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.textFaint,
        tabBarStyle: { backgroundColor: c.bgAlt, borderTopColor: c.divider, borderTopWidth: 1, elevation: 0, shadowOpacity: 0 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: fontWeight.medium },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: '홈', tabBarIcon: ({ color, size }) => <House color={color} size={size - 2} /> }} />
      <Tabs.Screen name="characters" options={{ title: '캐릭터', tabBarIcon: ({ color, size }) => <Users color={color} size={size - 2} /> }} />
      <Tabs.Screen name="chats" options={{ title: '대화', tabBarIcon: ({ color, size }) => <MessageCircle color={color} size={size - 2} /> }} />
      <Tabs.Screen name="settings" options={{ title: '설정', tabBarIcon: ({ color, size }) => <Settings color={color} size={size - 2} /> }} />
    </Tabs>
  );
}
