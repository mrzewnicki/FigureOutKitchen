import React, {useEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import type {AppStackParamList} from '@/app/navigation/types';
import {isValidIsoDate} from '@/domain/date/isoDate';
import {balanceRulesWarnings, MACRO_KEYS} from '@/domain/nutrition/balance';
import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {
  ACTIVITY_LEVELS,
  ActivityLevel,
  BalanceRules,
  Sex,
  ShoppingGrouping,
  UserSettingsDraft,
} from '@/domain/types';
import {
  ACTIVITY_LABEL_KEY,
  SEX_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  Screen,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {useSettingsStore} from '../store/useSettingsStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const MACRO_LABEL_KEY = {
  protein: 'settings.macro.protein',
  carbs: 'settings.macro.carbs',
  fat: 'settings.macro.fat',
} as const;

const WARNING_LABEL_KEY = {
  range_inverted: 'settings.warning.range_inverted',
  min_sum_over_100: 'settings.warning.min_sum_over_100',
  max_sum_under_100: 'settings.warning.max_sum_under_100',
} as const;

type MacroInputs = Record<
  (typeof MACRO_KEYS)[number],
  {min: string; max: string}
>;

export function SettingsScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();

  const settings = useSettingsStore(state => state.settings);
  const hasError = useSettingsStore(state => state.hasError);
  const save = useSettingsStore(state => state.save);

  const [sex, setSex] = useState<Sex | undefined>(settings.sex);
  const [birthDate, setBirthDate] = useState(settings.birthDate ?? '');
  const [weight, setWeight] = useState(numberToInput(settings.weightKg));
  const [height, setHeight] = useState(numberToInput(settings.heightCm));
  const [activity, setActivity] = useState<ActivityLevel | undefined>(
    settings.activityLevel,
  );
  const [dailyKcal, setDailyKcal] = useState(
    numberToInput(settings.balanceRules.dailyKcalTarget),
  );
  const [grouping, setGrouping] = useState<ShoppingGrouping>(
    settings.shoppingGrouping,
  );
  const [macros, setMacros] = useState<MacroInputs>(() => ({
    protein: rangeToInput(settings.balanceRules.protein),
    carbs: rangeToInput(settings.balanceRules.carbs),
    fat: rangeToInput(settings.balanceRules.fat),
  }));
  const [error, setError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  /**
   * Ekran startuje z wartościami domyślnymi, bo store ma je od pierwszego
   * renderu. Gdy dojdzie zapisany dokument, przepisujemy pola raz — dalsze
   * migawki (np. z innego urządzenia) nie mogą kasować trwającej edycji.
   */
  const adoptedUid = useRef('');
  useEffect(() => {
    if (settings.uid.length === 0 || adoptedUid.current === settings.uid) {
      return;
    }
    adoptedUid.current = settings.uid;

    setSex(settings.sex);
    setBirthDate(settings.birthDate ?? '');
    setWeight(numberToInput(settings.weightKg));
    setHeight(numberToInput(settings.heightCm));
    setActivity(settings.activityLevel);
    setDailyKcal(numberToInput(settings.balanceRules.dailyKcalTarget));
    setGrouping(settings.shoppingGrouping);
    setMacros({
      protein: rangeToInput(settings.balanceRules.protein),
      carbs: rangeToInput(settings.balanceRules.carbs),
      fat: rangeToInput(settings.balanceRules.fat),
    });
  }, [settings]);

  const rules = useMemo<BalanceRules | undefined>(() => {
    const parsed = MACRO_KEYS.map(macro => ({
      macro,
      minPct: parseDecimal(macros[macro].min),
      maxPct: parseDecimal(macros[macro].max),
    }));

    if (
      parsed.some(
        entry =>
          entry.minPct === undefined ||
          entry.maxPct === undefined ||
          entry.minPct < 0 ||
          entry.maxPct < 0,
      )
    ) {
      return undefined;
    }

    return {
      protein: rangeOf(parsed, 'protein'),
      carbs: rangeOf(parsed, 'carbs'),
      fat: rangeOf(parsed, 'fat'),
      dailyKcalTarget: parseDecimal(dailyKcal),
    };
  }, [dailyKcal, macros]);

  const warnings = rules ? balanceRulesWarnings(rules) : [];

  const submit = async () => {
    if (!rules) {
      setError(t('settings.error.number'));
      return;
    }

    if (birthDate.trim().length > 0 && !isValidIsoDate(birthDate.trim())) {
      setError(t('settings.error.birthDate'));
      return;
    }

    const weightKg = optionalPositive(weight);
    const heightCm = optionalPositive(height);
    if (weightKg === 'invalid' || heightCm === 'invalid') {
      setError(t('settings.error.number'));
      return;
    }

    const draft: UserSettingsDraft = {
      sex,
      birthDate: birthDate.trim().length > 0 ? birthDate.trim() : undefined,
      weightKg,
      heightCm,
      activityLevel: activity,
      balanceRules: rules,
      mealSlots: settings.mealSlots,
      shoppingGrouping: grouping,
      voiceAssistantEnabled: settings.voiceAssistantEnabled,
      ttsEnabled: settings.ttsEnabled,
    };

    setError(undefined);
    setIsSaving(true);
    const done = await save(draft);
    setIsSaving(false);

    if (!done) {
      setError(t('settings.home.saveError'));
      return;
    }

    toast.show({message: t('settings.home.saved'), tone: 'success'});
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('settings.home.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        {hasError ? (
          <Text variant="caption" color="danger">
            {t('settings.home.error')}
          </Text>
        ) : null}

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('settings.home.profileTitle')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('settings.home.profileHint')}
          </Text>

          <View style={{gap: theme.spacing.sm}}>
            <Text variant="caption" color="textSecondary">
              {t('settings.sex.label')}
            </Text>
            <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
              {(['female', 'male'] as const).map(candidate => (
                <Chip
                  key={candidate}
                  label={t(SEX_LABEL_KEY[candidate])}
                  selected={sex === candidate}
                  onPress={() =>
                    setSex(sex === candidate ? undefined : candidate)
                  }
                />
              ))}
            </View>
          </View>

          <TextField
            label={t('settings.field.birthDate')}
            value={birthDate}
            onChangeText={setBirthDate}
            autoCorrect={false}
          />

          <TextField
            label={t('settings.field.weight')}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
          />

          <TextField
            label={t('settings.field.height')}
            value={height}
            onChangeText={setHeight}
            keyboardType="decimal-pad"
          />

          <View style={{gap: theme.spacing.sm}}>
            <Text variant="caption" color="textSecondary">
              {t('settings.activity.label')}
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: theme.spacing.sm,
              }}>
              {ACTIVITY_LEVELS.map(candidate => (
                <Chip
                  key={candidate}
                  label={t(ACTIVITY_LABEL_KEY[candidate])}
                  selected={activity === candidate}
                  onPress={() =>
                    setActivity(activity === candidate ? undefined : candidate)
                  }
                />
              ))}
            </View>
          </View>
        </View>

        <View style={{gap: theme.spacing.md}}>
          <Text variant="subtitle">{t('settings.home.rulesTitle')}</Text>
          <Text variant="caption" color="textSecondary">
            {t('settings.home.rulesHint')}
          </Text>

          {MACRO_KEYS.map(macro => (
            <View key={macro} style={{gap: theme.spacing.sm}}>
              <Text variant="bodyStrong">{t(MACRO_LABEL_KEY[macro])}</Text>
              <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
                <TextField
                  label={t('settings.macro.min')}
                  value={macros[macro].min}
                  onChangeText={min =>
                    setMacros(current => ({
                      ...current,
                      [macro]: {...current[macro], min},
                    }))
                  }
                  keyboardType="number-pad"
                  style={{flex: 1}}
                />
                <TextField
                  label={t('settings.macro.max')}
                  value={macros[macro].max}
                  onChangeText={max =>
                    setMacros(current => ({
                      ...current,
                      [macro]: {...current[macro], max},
                    }))
                  }
                  keyboardType="number-pad"
                  style={{flex: 1}}
                />
              </View>
            </View>
          ))}

          {warnings.map(warning => (
            <Text key={warning} variant="caption" color="warning">
              {t(WARNING_LABEL_KEY[warning])}
            </Text>
          ))}

          <TextField
            label={t('settings.field.dailyKcal')}
            helperText={t('settings.field.dailyKcalHelper')}
            value={dailyKcal}
            onChangeText={setDailyKcal}
            keyboardType="number-pad"
          />
        </View>

        <View style={{gap: theme.spacing.sm}}>
          <Text variant="subtitle">{t('settings.home.listsTitle')}</Text>
          <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
            <Chip
              label={t('shopping.grouping.by_category')}
              selected={grouping === 'by_category'}
              onPress={() => setGrouping('by_category')}
            />
            <Chip
              label={t('shopping.grouping.by_meal')}
              selected={grouping === 'by_meal'}
              onPress={() => setGrouping('by_meal')}
            />
          </View>
        </View>

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('common.action.save')}
          onPress={() => void submit()}
          loading={isSaving}
        />
      </View>
    </Screen>
  );
}

function numberToInput(value: number | undefined): string {
  return value === undefined ? '' : formatDecimalInput(value);
}

function rangeToInput(range: {minPct: number; maxPct: number}): {
  min: string;
  max: string;
} {
  return {min: String(range.minPct), max: String(range.maxPct)};
}

function rangeOf(
  parsed: readonly {macro: string; minPct?: number; maxPct?: number}[],
  macro: string,
): {minPct: number; maxPct: number} {
  const entry = parsed.find(candidate => candidate.macro === macro);
  return {minPct: entry?.minPct ?? 0, maxPct: entry?.maxPct ?? 0};
}

/** `'invalid'` odróżnia „pole puste" od „wpisano bzdurę". */
function optionalPositive(raw: string): number | undefined | 'invalid' {
  if (raw.trim().length === 0) {
    return undefined;
  }
  const parsed = parseDecimal(raw);
  return parsed === undefined || parsed <= 0 ? 'invalid' : parsed;
}
