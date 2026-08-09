import React from 'react';
import {StyleSheet} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import {PlannedMeal} from '@/domain/types';

import {MealAvailability, MealCard} from './MealCard';

export interface DraggableMealCardProps {
  meal: PlannedMeal;
  slotName: string;
  summary: string;
  availability?: MealAvailability;
  enabled: boolean;
  onPress: () => void;
  onDragStart: (mealId: string) => void;
  onDragMove: (absoluteY: number) => void;
  onDragEnd: (mealId: string, absoluteY: number) => void;
}

/**
 * Przeciąganie po długim przytrzymaniu — nie koliduje ze scrollem tygodnia.
 */
export function DraggableMealCard({
  meal,
  slotName,
  summary,
  availability,
  enabled,
  onPress,
  onDragStart,
  onDragMove,
  onDragEnd,
}: DraggableMealCardProps) {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(1);
  const zIndex = useSharedValue(0);

  const pan = Gesture.Pan()
    .enabled(enabled)
    .activateAfterLongPress(280)
    .onStart(() => {
      scale.value = withSpring(1.03);
      zIndex.value = 20;
      runOnJS(onDragStart)(meal.id);
    })
    .onUpdate(event => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
      runOnJS(onDragMove)(event.absoluteY);
    })
    .onEnd(event => {
      runOnJS(onDragEnd)(meal.id, event.absoluteY);
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      zIndex.value = 0;
    })
    .onFinalize(() => {
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      scale.value = withSpring(1);
      zIndex.value = 0;
    });

  const style = useAnimatedStyle(() => ({
    transform: [
      {translateX: translateX.value},
      {translateY: translateY.value},
      {scale: scale.value},
    ],
    zIndex: zIndex.value,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.wrap, style]}>
        <MealCard
          meal={meal}
          slotName={slotName}
          summary={summary}
          availability={availability}
          onPress={onPress}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'relative',
  },
});
