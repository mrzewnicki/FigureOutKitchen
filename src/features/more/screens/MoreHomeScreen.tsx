import React, {useState} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {
  Calculator,
  ChevronRight,
  CookingPot,
  Package,
  Settings,
} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {useAuthStore} from '@/features/auth/store/useAuthStore';
import {usePinGateStore} from '@/features/auth/store/usePinGateStore';
import {AppBar, Button, ConfirmDialog, ListItem, Screen} from '@/ui/components';
import {useTheme} from '@/ui/theme';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function MoreHomeScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const signOut = useAuthStore(state => state.signOut);
  const lock = usePinGateStore(state => state.lock);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const iconColor = theme.colors.primary;
  const chevronColor = theme.colors.textSecondary;

  const onConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      await lock();
    } finally {
      setSigningOut(false);
      setConfirmSignOut(false);
    }
  };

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
          leading={<Package size={24} color={iconColor} />}
          trailing={<ChevronRight size={20} color={chevronColor} />}
          onPress={() => navigation.navigate(Routes.productList)}
        />

        <ListItem
          title={t('more.home.section.equipment')}
          subtitle={t('more.home.section.equipmentDescription')}
          leading={<CookingPot size={24} color={iconColor} />}
          trailing={<ChevronRight size={20} color={chevronColor} />}
          onPress={() => navigation.navigate(Routes.equipmentList)}
        />

        <ListItem
          title={t('more.home.section.calculators')}
          subtitle={t('more.home.section.calculatorsDescription')}
          leading={<Calculator size={24} color={iconColor} />}
          trailing={<ChevronRight size={20} color={chevronColor} />}
          onPress={() => navigation.navigate(Routes.calculators)}
        />

        <ListItem
          title={t('more.home.section.settings')}
          subtitle={t('more.home.section.settingsDescription')}
          leading={<Settings size={24} color={iconColor} />}
          trailing={<ChevronRight size={20} color={chevronColor} />}
          onPress={() => navigation.navigate(Routes.settings)}
        />

        <View style={{flex: 1}} />

        <View style={{padding: theme.spacing.lg, gap: theme.spacing.sm}}>
          <Button
            label={t('auth.login.action.signOut')}
            variant="secondary"
            onPress={() => setConfirmSignOut(true)}
          />
        </View>
      </View>

      <ConfirmDialog
        visible={confirmSignOut}
        title={t('auth.login.confirmSignOut.title')}
        message={t('auth.login.confirmSignOut.message')}
        confirmLabel={t('auth.login.action.signOut')}
        cancelLabel={t('common.action.cancel')}
        loading={signingOut}
        onCancel={() => {
          if (!signingOut) {
            setConfirmSignOut(false);
          }
        }}
        onConfirm={() => {
          void onConfirmSignOut();
        }}
      />
    </Screen>
  );
}
