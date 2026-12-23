import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useResponsive } from '@/src/hooks/useResponsive';
import { Theme } from '@/src/theme/theme';

export default function TabLayout() {
  const { isDesktop } = useResponsive();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Theme.colors.navy,
        tabBarInactiveTintColor: Theme.colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
        tabBarStyle: isDesktop
          ? { display: 'none' }
          : {
              backgroundColor: Theme.colors.white,
              borderTopColor: Theme.colors.hairline,
              borderTopWidth: 1,
              height: Platform.OS === 'ios' ? 86 : 72,
              paddingTop: 8,
              paddingBottom: Platform.OS === 'ios' ? 24 : 12,
            },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={21}
              color={typeof color === 'string' ? color : Theme.colors.navy}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="espacio"
        options={{
          title: 'Espacio',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'images' : 'images-outline'}
              size={21}
              color={typeof color === 'string' ? color : Theme.colors.navy}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="produccion"
        options={{
          title: 'Producción',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'videocam' : 'videocam-outline'}
              size={21}
              color={typeof color === 'string' ? color : Theme.colors.navy}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="planes"
        options={{
          title: 'Tarifas',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'list' : 'list-outline'}
              size={21}
              color={typeof color === 'string' ? color : Theme.colors.navy}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="reservar"
        options={{
          title: 'Reservar',
          href: null,
        }}
      />
      <Tabs.Screen
        name="contacto"
        options={{
          title: 'Info',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'location' : 'location-outline'}
              size={21}
              color={typeof color === 'string' ? color : Theme.colors.navy}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabLabel: {
    fontFamily: Theme.fonts.mono,
    fontSize: 10,
    letterSpacing: 0.3,
  },
});
