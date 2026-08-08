import React from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {useAuthStore} from '@/features/auth/store/useAuthStore';
import {usePinGateStore} from '@/features/auth/store/usePinGateStore';
import {AppBar, Badge, Button, ListItem, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function MoreHomeScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const signOut = useAuthStore(state => state.signOut);
  const lock = usePinGateStore(state => state.lock);

  /**
   * Pozycje jeszcze niezaimplementowane są oznaczone i pozbawione akcji.
   * Lepiej pokazać, że funkcja dopiero powstaje, niż dać przycisk, który
   * po naciśnięciu nic nie robi.
   */
  const plannedSections = [
    {key: 'equipment', label: t('more.home.section.equipment')},
    {key: 'calculators', label: t('more.home.section.calculators')},
    {key: 'settings', label: t('more.home.section.settings')},
  ];

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        }}>
        <AppBar title={t('more.home.title')} />
      </View>

      <View style={{flex: 1}}>
        <ListItem
          title={t('more.home.section.products')}
          subtitle={t('more.home.section.productsDescription')}
          onPress={() => navigation.navigate(Routes.productList)}
        />

        {plannedSections.map(section => (
          <ListItem
            key={section.key}
            title={section.label}
            trailing={<Badge label={t('common.comingSoon')} tone="info" />}
          />
        ))}

        <View style={{flex: 1}} />

        <View style={{padding: theme.spacing.lg, gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('more.home.plannedHint')}
          </Text>
          <Button
            label={t('auth.login.action.signOut')}
            variant="secondary"
            onPress={() => {
              void signOut();
              void lock();
            }}
          />
        </View>
      </View>
    </Screen>
  );
}
