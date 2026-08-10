import React, {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  ScrollView,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';

import {useTheme} from '../theme';

export interface ChipRowProps {
  children: React.ReactNode;
  /**
   * Wymusza indeks do wycentrowania. Bez tego centrujemy aktywny chip
   * (`selected`) — po tapnięciu ten, który właśnie wybrano.
   */
  centerIndex?: number;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

function selectedIndices(
  items: readonly React.ReactElement[],
): readonly number[] {
  const result: number[] = [];
  for (let index = 0; index < items.length; index += 1) {
    const props = items[index]?.props as {selected?: boolean} | undefined;
    if (props?.selected) {
      result.push(index);
    }
  }
  return result;
}

/** Poziomy rząd chipów — nigdy nie owijamy, tylko scroll. */
export function ChipRow({
  children,
  centerIndex,
  style,
  contentContainerStyle,
  testID,
}: ChipRowProps) {
  const theme = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const itemLayouts = useRef(new Map<number, {x: number; width: number}>());
  const [viewportWidth, setViewportWidth] = useState(0);
  const [edgePad, setEdgePad] = useState(theme.spacing.lg);
  const [pressedIndex, setPressedIndex] = useState<number | undefined>();

  const items = useMemo(
    () => Children.toArray(children).filter(isValidElement),
    [children],
  );

  const activeSelected = selectedIndices(items);

  const resolvedCenterIndex = useMemo(() => {
    if (centerIndex !== undefined) {
      return centerIndex;
    }
    if (
      pressedIndex !== undefined &&
      activeSelected.includes(pressedIndex)
    ) {
      return pressedIndex;
    }
    if (activeSelected.length === 0) {
      return undefined;
    }
    return activeSelected[activeSelected.length - 1];
  }, [activeSelected, centerIndex, pressedIndex]);

  const shouldCenter = resolvedCenterIndex !== undefined;

  const scrollToCenter = useCallback(
    (animated: boolean) => {
      if (resolvedCenterIndex === undefined || viewportWidth <= 0) {
        return;
      }
      const layout = itemLayouts.current.get(resolvedCenterIndex);
      if (!layout) {
        return;
      }
      const x = Math.max(0, layout.x + layout.width / 2 - viewportWidth / 2);
      scrollRef.current?.scrollTo({x, animated});
    },
    [resolvedCenterIndex, viewportWidth],
  );

  useEffect(() => {
    scrollToCenter(true);
  }, [scrollToCenter]);

  const updateEdgePad = useCallback(() => {
    if (!shouldCenter || viewportWidth <= 0 || items.length === 0) {
      return;
    }
    const first = itemLayouts.current.get(0);
    const last = itemLayouts.current.get(items.length - 1);
    if (!first || !last) {
      return;
    }
    const next = Math.max(
      theme.spacing.lg,
      (viewportWidth - Math.min(first.width, last.width)) / 2,
    );
    setEdgePad(current => (Math.abs(current - next) > 1 ? next : current));
  }, [items.length, shouldCenter, theme.spacing.lg, viewportWidth]);

  const onItemLayout = (index: number, event: LayoutChangeEvent) => {
    const {x, width} = event.nativeEvent.layout;
    itemLayouts.current.set(index, {x, width});
    updateEdgePad();
    if (index === resolvedCenterIndex) {
      scrollToCenter(false);
    }
  };

  return (
    <ScrollView
      ref={scrollRef}
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      onLayout={event => {
        setViewportWidth(event.nativeEvent.layout.width);
      }}
      contentContainerStyle={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingVertical: theme.spacing.md,
          paddingHorizontal: shouldCenter ? edgePad : undefined,
        },
        contentContainerStyle,
      ]}>
      {items.map((child, index) => {
        const originalOnPress = (
          child.props as {
            onPress?: (event: GestureResponderEvent) => void;
          }
        ).onPress;

        const enhanced = originalOnPress
          ? cloneElement(child, {
              onPress: (event: GestureResponderEvent) => {
                setPressedIndex(index);
                originalOnPress(event);
              },
            } as Partial<typeof child.props>)
          : child;

        return (
          <View
            key={child.key ?? index}
            onLayout={event => onItemLayout(index, event)}>
            {enhanced}
          </View>
        );
      })}
    </ScrollView>
  );
}
