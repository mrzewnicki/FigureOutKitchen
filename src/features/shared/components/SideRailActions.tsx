import React from 'react';
import {Pressable, View} from 'react-native';

import {useSideActionRailStore} from '@/features/shared/store/useSideActionRailStore';
import {minTouchSize, useTheme} from '@/ui/theme';

/**
 * Akcje zarejestrowane przez aktywny ekran listy — nad mikrofonem w SideActionRail.
 */
export function SideRailActions() {
  const theme = useTheme();
  const actions = useSideActionRailStore(state => state.actions);

  if (actions.length === 0) {
    return null;
  }

  return (
    <View style={{gap: theme.spacing.xs, alignItems: 'center'}}>
      {actions.map(action => {
        const Icon = action.icon;
        return (
          <Pressable
            key={action.id}
            accessibilityRole="button"
            accessibilityLabel={action.accessibilityLabel}
            onPress={action.onPress}
            style={({pressed}) => ({
              width: minTouchSize,
              height: minTouchSize,
              borderRadius: minTouchSize / 2,
              backgroundColor: theme.colors.surface,
              borderWidth: 1,
              borderColor: theme.colors.outline,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.75 : 1,
            })}>
            <Icon size={22} color={theme.colors.primary} />
          </Pressable>
        );
      })}
    </View>
  );
}
