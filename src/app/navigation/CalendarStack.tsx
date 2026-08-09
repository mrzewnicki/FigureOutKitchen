import React from 'react';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {CalendarDayScreen} from '@/features/calendar/screens/CalendarDayScreen';
import {CalendarMealEditScreen} from '@/features/calendar/screens/CalendarMealEditScreen';
import {CalendarWeekScreen} from '@/features/calendar/screens/CalendarWeekScreen';
import {ShoppingFromPlanScreen} from '@/features/shopping/screens/ShoppingFromPlanScreen';

import {Routes} from './routes';
import type {AppStackParamList} from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function CalendarStack() {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name={Routes.calendarWeek} component={CalendarWeekScreen} />
      <Stack.Screen name={Routes.calendarDay} component={CalendarDayScreen} />
      <Stack.Screen
        name={Routes.calendarMealEdit}
        component={CalendarMealEditScreen}
      />
      <Stack.Screen
        name={Routes.shoppingFromPlan}
        component={ShoppingFromPlanScreen}
      />
    </Stack.Navigator>
  );
}
