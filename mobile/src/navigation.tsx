/**
 * Bottom-tab navigation replacing the WP7 Panorama control.
 * Three tabs mirror the three Panorama items: Player, Settings, About.
 */

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';

import { AboutScreen } from './screens/AboutScreen';
import { PlayerScreen } from './screens/PlayerScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { colors } from './ui/theme';

export type RootTabParamList = {
  Player: undefined;
  Settings: undefined;
  About: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

export function RootNavigator() {
  return (
    <Tab.Navigator
      // The ad banner sits below the navigator in App.tsx, wrapped in
      // its own bottom SafeAreaView, so the tab bar must not also pad
      // for the system nav bar / home indicator inset — that reserved
      // the inset twice and left a dead gap under the tab labels,
      // pushing the player column up into the tab bar on Android.
      // NOTE: safeAreaInsets is a Navigator prop, not a screen option;
      // inside screenOptions it is silently ignored.
      safeAreaInsets={Platform.OS === 'android' ? { bottom: 0 } : undefined}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.surface },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: ({ color, size }) => {
          const name =
            route.name === 'Player'
              ? 'musical-notes'
              : route.name === 'Settings'
                ? 'settings'
                : 'information-circle';
          return <Ionicons name={name} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Player" component={PlayerScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
      <Tab.Screen name="About" component={AboutScreen} />
    </Tab.Navigator>
  );
}
