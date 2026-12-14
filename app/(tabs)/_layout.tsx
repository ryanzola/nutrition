/**
 * app/(tabs)/_layout.tsx
 *
 * Tab navigation: Tracker (daily log), Weight, and Settings.
 * Uses the system tab bar so iOS decides where it goes — at the bottom on a
 * regular iPhone, and wherever the system places it on wider or foldable
 * screens.
 */

import React from 'react';
import { NativeTabs } from 'expo-router/native-tabs';

import { theme } from '@/constants/theme';

export default function TabsLayout() {
  return (
    <NativeTabs tintColor={theme.colors.accent}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf="fork.knife" />
        <NativeTabs.Trigger.Label>Tracker</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="weight">
        <NativeTabs.Trigger.Icon sf="scalemass" />
        <NativeTabs.Trigger.Label>Weight</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf="gearshape" />
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
