import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {Animated, Pressable, View} from 'react-native';

import {useTheme} from '../theme';
import {useSideActionRailInsets} from './SideActionRail';
import {Text} from './Text';

export type ToastTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface ToastAction {
  label: string;
  onPress: () => void;
}

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
  action?: ToastAction;
  durationMs?: number;
}

export interface ToastApi {
  show: (options: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const DEFAULT_DURATION_MS = 4000;

interface ToastState extends ToastOptions {
  key: number;
}

/**
 * Krótkie potwierdzenia i cofnięcia operacji. Akcja „Cofnij" musi zdążyć —
 * dlatego domyślny czas jest dłuższy niż typowe 2 s (docs/07-ui-ux.md).
 */
export function ToastProvider({children}: {children: React.ReactNode}) {
  const theme = useTheme();
  const {buttonGutter, overlayBottom} = useSideActionRailInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextKey = useRef(0);

  const clearTimer = useCallback(() => {
    if (timeout.current !== null) {
      clearTimeout(timeout.current);
      timeout.current = null;
    }
  }, []);

  const hide = useCallback(() => {
    clearTimer();
    Animated.timing(opacity, {
      toValue: 0,
      duration: theme.duration.fast,
      useNativeDriver: true,
    }).start(() => setToast(null));
  }, [clearTimer, opacity, theme.duration.fast]);

  const show = useCallback(
    (options: ToastOptions) => {
      clearTimer();
      nextKey.current += 1;
      setToast({...options, key: nextKey.current});
    },
    [clearTimer],
  );

  useEffect(() => {
    if (toast === null) {
      return;
    }

    opacity.setValue(0);
    Animated.timing(opacity, {
      toValue: 1,
      duration: theme.duration.base,
      useNativeDriver: true,
    }).start();

    timeout.current = setTimeout(() => {
      timeout.current = null;
      hide();
    }, toast.durationMs ?? DEFAULT_DURATION_MS);

    return clearTimer;
  }, [toast, opacity, theme.duration.base, hide, clearTimer]);

  useEffect(() => clearTimer, [clearTimer]);

  const api = useMemo<ToastApi>(() => ({show, hide}), [show, hide]);

  const toneColor =
    toast === null || toast.tone === undefined || toast.tone === 'neutral'
      ? theme.colors.textPrimary
      : theme.colors[toast.tone];

  return (
    <ToastContext.Provider value={api}>
      {children}

      {toast !== null ? (
        <Animated.View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: buttonGutter,
            right: buttonGutter,
            bottom: overlayBottom,
            opacity,
          }}>
          <View
            accessibilityLiveRegion="polite"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: theme.spacing.md,
              paddingVertical: theme.spacing.md,
              paddingHorizontal: theme.spacing.lg,
              borderRadius: theme.radius.md,
              borderLeftWidth: 4,
              borderLeftColor: toneColor,
              backgroundColor: theme.colors.surface,
              elevation: 4,
            }}>
            <View style={{flex: 1}}>
              <Text variant="body">{toast.message}</Text>
            </View>

            {toast.action !== undefined ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const {onPress} = toast.action!;
                  hide();
                  onPress();
                }}
                hitSlop={theme.spacing.sm}>
                <Text variant="bodyStrong" color="primary">
                  {toast.action.label}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);

  if (api === null) {
    throw new Error('useToast requires ToastProvider');
  }

  return api;
}
