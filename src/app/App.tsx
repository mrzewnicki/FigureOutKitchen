import React from 'react';
import {StatusBar, useColorScheme} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {SafeAreaProvider} from 'react-native-safe-area-context';

import '@/i18n';
import {ToastProvider} from '@/ui/components';
import {ThemeProvider} from '@/ui/theme';

import {RootNavigator} from './navigation/RootNavigator';

export default function App() {
  const isDark = useColorScheme() === 'dark';

  return (
    <GestureHandlerRootView style={{flex: 1}}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ToastProvider>
            <StatusBar
              barStyle={isDark ? 'light-content' : 'dark-content'}
              translucent={false}
            />
            <RootNavigator />
          </ToastProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
