import React, {createContext, useContext, useMemo} from 'react';
import {StyleSheet, View, type StyleProp, type ViewStyle} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import type {ControlsSide} from '@/domain/types';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {minTouchSize, spacing, useTheme} from '@/ui/theme';

/**
 * Wysokość treści paska zakładek (bez systemowego insets).
 * Overlay siedzi nad całym `Tab.Navigator`, więc musi odjąć ten pasek.
 */
export const BOTTOM_TAB_BAR_CONTENT_HEIGHT = 56;

/** Odstęp szyny od krawędzi ekranu (musi zgadzać się z pozycją szyny). */
export const SIDE_RAIL_EDGE_INSET = spacing.lg;

/** Szerokość strefy FAB (VoiceMicButton = minTouchSize). */
export const SIDE_RAIL_WIDTH = minTouchSize;

/** Luz między szyną a wycentrowanymi przyciskami. */
export const SIDE_RAIL_CONTENT_GAP = spacing.sm;

/**
 * Gutter od krawędzi ekranu dla przycisków: [leftBar][actions][rightBar].
 * Treść (listy, tekst) może zachodzić na szyny — tylko przyciski zostają w środku.
 */
export const SIDE_RAIL_BUTTON_GUTTER =
  SIDE_RAIL_EDGE_INSET + SIDE_RAIL_WIDTH + SIDE_RAIL_CONTENT_GAP;

export type SideActionRailInsets = {
  controlsSide: ControlsSide;
  /**
   * Padding poziomy względem bieżącego kontenera treści
   * (po odjęciu paddingu `Screen`, jeśli jest).
   */
  buttonGutter: number;
  /** `bottom` dla absolutnych overlayów (Toast, stopka skanera). */
  overlayBottom: number;
  paddingLeft: number;
  paddingRight: number;
};

const ClearSideRailsContext = createContext(true);

/** Poziomy padding `Screen` — żeby gutter przycisków nie dublował `spacing.lg`. */
const ScreenEdgeInsetContext = createContext(0);

/**
 * Gdy `false`, `Button` nie dokłada własnego gutteru — rodzic (`CenteredActions`)
 * już wycentrował grupę.
 */
export function useClearSideRails(): boolean {
  return useContext(ClearSideRailsContext);
}

export function useScreenEdgeInset(): number {
  return useContext(ScreenEdgeInsetContext);
}

export function ScreenEdgeInsetProvider({
  inset,
  children,
}: {
  inset: number;
  children: React.ReactNode;
}) {
  return (
    <ScreenEdgeInsetContext.Provider value={inset}>
      {children}
    </ScreenEdgeInsetContext.Provider>
  );
}

export function useSideActionRailInsets(): SideActionRailInsets {
  const controlsSide = useSettingsStore(state => state.settings.controlsSide);
  const insets = useSafeAreaInsets();
  const screenEdgeInset = useScreenEdgeInset();

  return useMemo(() => {
    const buttonGutter = Math.max(
      0,
      SIDE_RAIL_BUTTON_GUTTER - screenEdgeInset,
    );
    const overlayBottom =
      BOTTOM_TAB_BAR_CONTENT_HEIGHT +
      insets.bottom +
      SIDE_RAIL_CONTENT_GAP +
      SIDE_RAIL_WIDTH +
      SIDE_RAIL_CONTENT_GAP;

    return {
      controlsSide,
      buttonGutter,
      overlayBottom,
      paddingLeft: buttonGutter,
      paddingRight: buttonGutter,
    };
  }, [controlsSide, insets.bottom, screenEdgeInset]);
}

export type SideActionRailProps = {
  side: ControlsSide;
  children: React.ReactNode;
  /** Dodatkowy offset ponad tab bar + safe area (np. odstęp od paska). */
  gap?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * Pionowa szyna akcji (FAB-y) przy lewej lub prawej krawędzi,
 * zawsze nad paskiem nawigacji dolnej i systemowym safe area.
 */
export function SideActionRail({
  side,
  children,
  gap = spacing.sm,
  style,
}: SideActionRailProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const bottom =
    BOTTOM_TAB_BAR_CONTENT_HEIGHT + insets.bottom + gap;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.rail,
        {
          [side]: SIDE_RAIL_EDGE_INSET,
          bottom,
          alignItems: side === 'left' ? 'flex-start' : 'flex-end',
          gap: theme.spacing.xs,
          minWidth: SIDE_RAIL_WIDTH,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export type CenteredActionsProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * Wyśrodkowuje przyciski w kolumnie między left/right bar.
 * Opakowuj rzędy CTA (np. Wstecz/Dalej); pojedyncze `Button` fullWidth
 * centruje się samo przez gutter.
 */
export function CenteredActions({children, style}: CenteredActionsProps) {
  const {buttonGutter} = useSideActionRailInsets();

  return (
    <ClearSideRailsContext.Provider value={false}>
      <View style={[{paddingHorizontal: buttonGutter}, style]}>{children}</View>
    </ClearSideRailsContext.Provider>
  );
}

const styles = StyleSheet.create({
  rail: {
    position: 'absolute',
    zIndex: 20,
    overflow: 'visible',
  },
});
