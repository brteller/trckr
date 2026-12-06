import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { colors } from '@/theme/tokens';

type Icon = keyof typeof Ionicons.glyphMap;
const tab = (icon: Icon, active: Icon) => ({
  tabBarIcon: ({ focused, color }: { focused: boolean; color: import('react-native').ColorValue }) => <Ionicons name={focused ? active : icon} size={24} color={color as string} />,
});

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: { position: 'absolute', borderTopColor: colors.border, backgroundColor: Platform.OS === 'ios' ? 'transparent' : colors.bg, elevation: 0 },
        tabBarBackground: () =>
          Platform.OS === 'ios' ? <BlurView tint="dark" intensity={80} style={StyleSheet.absoluteFill} /> : <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} />,
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', ...tab('today-outline', 'today') }} />
      <Tabs.Screen name="protocols" options={{ title: 'Protocols', ...tab('flask-outline', 'flask') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progress', ...tab('trending-down-outline', 'trending-down') }} />
      <Tabs.Screen name="feed" options={{ title: 'Feed', ...tab('people-outline', 'people') }} />
      <Tabs.Screen name="profile" options={{ title: 'You', ...tab('person-circle-outline', 'person-circle') }} />
    </Tabs>
  );
}
