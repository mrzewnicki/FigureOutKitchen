import React from 'react';
import {Linking, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import type {AppStackParamList} from '@/app/navigation/types';
import {AppBar, Button, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const OFF_URL = 'https://world.openfoodfacts.org';
const USDA_URL = 'https://fdc.nal.usda.gov';

/**
 * Atrybucja źródeł danych żywieniowych — docs/05, settings.dataSources.*.
 */
export function DataSourcesScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();

  return (
    <Screen scrollable>
      <AppBar
        title={t('settings.dataSources.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <Text variant="body" color="textSecondary">
          {t('settings.dataSources.intro')}
        </Text>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('settings.dataSources.off.title')}</Text>
          <Text variant="body">{t('settings.dataSources.off.body')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('settings.dataSources.off.license')}
          </Text>
          <Button
            label={t('settings.dataSources.off.link')}
            variant="secondary"
            onPress={() => {
              void Linking.openURL(OFF_URL);
            }}
          />
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('settings.dataSources.usda.title')}</Text>
          <Text variant="body">{t('settings.dataSources.usda.body')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('settings.dataSources.usda.license')}
          </Text>
          <Button
            label={t('settings.dataSources.usda.link')}
            variant="secondary"
            onPress={() => {
              void Linking.openURL(USDA_URL);
            }}
          />
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('settings.dataSources.pzh.title')}</Text>
          <Text variant="body">{t('settings.dataSources.pzh.body')}</Text>
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('settings.dataSources.efsa.title')}</Text>
          <Text variant="body">{t('settings.dataSources.efsa.body')}</Text>
        </View>
      </View>
    </Screen>
  );
}
