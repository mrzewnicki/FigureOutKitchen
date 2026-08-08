import React, {useEffect} from 'react';
import {ActivityIndicator, View} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {LoginScreen} from '@/features/auth/screens/LoginScreen';
import {PinGateScreen} from '@/features/auth/screens/PinGateScreen';
import {useAuthStore} from '@/features/auth/store/useAuthStore';
import {usePinGateStore} from '@/features/auth/store/usePinGateStore';
import {useTheme} from '@/ui/theme';

import {MainTabs} from './MainTabs';
import type {RootStackParamList} from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

function SplashScreen() {
  const theme = useTheme();

  return (
    <View
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.background,
      }}>
      <ActivityIndicator color={theme.colors.primary} />
    </View>
  );
}

export function RootNavigator() {
  const theme = useTheme();

  const isReady = usePinGateStore(state => state.isReady);
  const isUnlocked = usePinGateStore(state => state.isUnlocked);
  const restorePinGate = usePinGateStore(state => state.restore);

  const authStatus = useAuthStore(state => state.status);
  const initializeAuth = useAuthStore(state => state.initialize);

  useEffect(() => {
    void restorePinGate();
    initializeAuth();
  }, [initializeAuth, restorePinGate]);

  const navigationTheme = {
    ...(theme.isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(theme.isDark ? DarkTheme : DefaultTheme).colors,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.textPrimary,
      border: theme.colors.outline,
      primary: theme.colors.primary,
    },
  };

  if (!isReady || authStatus === 'unknown') {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        {!isUnlocked ? (
          <Stack.Screen name="PinGate" component={PinGateScreen} />
        ) : authStatus !== 'signedIn' ? (
          <Stack.Screen name="Login" component={LoginScreen} />
        ) : (
          <Stack.Screen name="Main" component={MainTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
