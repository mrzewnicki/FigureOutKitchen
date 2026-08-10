import React from 'react';
import {View} from 'react-native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useTranslation} from 'react-i18next';
import {
  CalendarDays,
  ChefHat,
  Menu,
  Refrigerator,
  ShoppingCart,
} from 'lucide-react-native';

import {useDataSubscriptions} from '@/features/shared/hooks/useDataSubscriptions';
import {SideRailActions} from '@/features/shared/components/SideRailActions';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {VoiceMicButton} from '@/features/voice/components/VoiceMicButton';
import {SideActionRail} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {CalendarStack} from './CalendarStack';
import {MoreStack} from './MoreStack';
import {PantryStack} from './PantryStack';
import {RecipesStack} from './RecipesStack';
import {ShoppingStack} from './ShoppingStack';
import {Routes} from './routes';
import type {MainTabsParamList} from './types';

const Tab = createBottomTabNavigator<MainTabsParamList>();

type IconProps = {color: string; size: number};

// Definiowane poza komponentem, żeby React nie przebudowywał ikon przy renderze.
const PantryIcon = ({color, size}: IconProps) => (
  <Refrigerator color={color} size={size} />
);
const RecipesIcon = ({color, size}: IconProps) => (
  <ChefHat color={color} size={size} />
);
const CalendarIcon = ({color, size}: IconProps) => (
  <CalendarDays color={color} size={size} />
);
const ShoppingIcon = ({color, size}: IconProps) => (
  <ShoppingCart color={color} size={size} />
);
const MoreIcon = ({color, size}: IconProps) => (
  <Menu color={color} size={size} />
);

export function MainTabs() {
  const {t} = useTranslation();
  const theme = useTheme();
  const controlsSide = useSettingsStore(
    state => state.settings.controlsSide,
  );

  // Nasłuchy Firestore zakładamy tutaj, bo zakładki renderują się dopiero po
  // zalogowaniu — wcześniej reguły bezpieczeństwa odrzuciłyby odczyt.
  useDataSubscriptions();

  return (
    <View style={{flex: 1}}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: theme.colors.primary,
          tabBarInactiveTintColor: theme.colors.textSecondary,
          tabBarStyle: {
            backgroundColor: theme.colors.surface,
            borderTopColor: theme.colors.outline,
          },
        }}>
        <Tab.Screen
          name={Routes.pantryTab}
          component={PantryStack}
          options={{
            title: t('navigation.tab.pantry'),
            tabBarIcon: PantryIcon,
          }}
        />
        <Tab.Screen
          name={Routes.recipesTab}
          component={RecipesStack}
          options={{
            title: t('navigation.tab.recipes'),
            tabBarIcon: RecipesIcon,
          }}
        />
        <Tab.Screen
          name={Routes.calendarTab}
          component={CalendarStack}
          options={{
            title: t('navigation.tab.calendar'),
            tabBarIcon: CalendarIcon,
          }}
        />
        <Tab.Screen
          name={Routes.shoppingTab}
          component={ShoppingStack}
          options={{
            title: t('navigation.tab.shopping'),
            tabBarIcon: ShoppingIcon,
          }}
        />
        <Tab.Screen
          name={Routes.moreTab}
          component={MoreStack}
          options={{
            title: t('navigation.tab.more'),
            tabBarIcon: MoreIcon,
          }}
        />
      </Tab.Navigator>
      <SideActionRail side={controlsSide}>
        <SideRailActions />
        <VoiceMicButton />
      </SideActionRail>
    </View>
  );
}
