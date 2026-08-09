import React, {ComponentType} from 'react';
import type {DateTimePickerEvent} from '@react-native-community/datetimepicker';

export type {DateTimePickerEvent};

type DateTimePickerProps = {
  value: Date;
  mode?: 'date' | 'time' | 'datetime' | 'countdown';
  display?: 'default' | 'spinner' | 'calendar' | 'clock';
  onChange?: (event: DateTimePickerEvent, date?: Date) => void;
  minimumDate?: Date;
  maximumDate?: Date;
};

type DateTimePickerModule = {
  default: ComponentType<DateTimePickerProps>;
};

/**
 * Lazy require — top-level import crashuje TurboModule przed rebuildem
 * natywnym po dołożeniu `@react-native-community/datetimepicker`.
 */
export function NativeDatePicker(props: DateTimePickerProps) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = require('@react-native-community/datetimepicker') as DateTimePickerModule;
  const Picker = mod.default;
  return <Picker {...props} />;
}
