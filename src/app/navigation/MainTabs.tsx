import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {useTranslation} from 'react-i18next';
import {
  CalendarDays,
  ChefHat,
  Menu,
  Refrigerator,
  ShoppingCart,
} from 'lucide-react-native';

import {CalendarWeekScreen} from '@/features/calendar/screens/CalendarWeekScreen';
import {RecipeListScreen} from '@/features/recipes/screens/RecipeListScreen';
import {useDataSubscriptions} from '@/features/shared/hooks/useDataSubscriptions';
import {ShoppingListsScreen} from '@/features/shopping/screens/ShoppingListsScreen';
import {useTheme} from '@/ui/theme';

import {MoreStack} from './MoreStack';
import {PantryStack} from './PantryStack';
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

  // Nasłuchy Firestore zakładamy tutaj, bo zakładki renderują się dopiero po
  // zalogowaniu — wcześniej reguły bezpieczeństwa odrzuciłyby odczyt.
  useDataSubscriptions();

  return (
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
        component={RecipeListScreen}
        options={{
          title: t('navigation.tab.recipes'),
          tabBarIcon: RecipesIcon,
        }}
      />
      <Tab.Screen
        name={Routes.calendarTab}
        component={CalendarWeekScreen}
        options={{
          title: t('navigation.tab.calendar'),
          tabBarIcon: CalendarIcon,
        }}
      />
      <Tab.Screen
        name={Routes.shoppingTab}
        component={ShoppingListsScreen}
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
  );
}
