import React, {useEffect, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {ChevronRight, Save} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {isValidIsoDate} from '@/domain/date/isoDate';
import {balanceRulesWarnings, MACRO_KEYS} from '@/domain/nutrition/balance';
import {formatDecimalInput, parseDecimal} from '@/domain/text/parseNumber';
import {CUSTOM_MEAL_SLOT_KEY, reindexMealSlots} from '@/domain/settings/mealSlots';
import {
  ACTIVITY_LEVELS,
  ActivityLevel,
  BalanceRules,
  ControlsSide,
  MealSlotDefinition,
  Sex,
  ShoppingGrouping,
  UserSettings,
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
  DateField,
  ExpandableSection,
  ListItem,
  Screen,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {MealSlotsEditor} from '../components/MealSlotsEditor';
import {PinSettingsSection} from '../components/PinSettingsSection';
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
  const [controlsSide, setControlsSide] = useState<ControlsSide>(
    settings.controlsSide,
  );
  const [mealSlots, setMealSlots] = useState<MealSlotDefinition[]>(() =>
    reindexMealSlots(settings.mealSlots),
  );
  const [macros, setMacros] = useState<MacroInputs>(() => ({
    protein: rangeToInput(settings.balanceRules.protein),
    carbs: rangeToInput(settings.balanceRules.carbs),
    fat: rangeToInput(settings.balanceRules.fat),
  }));
  const [voiceAssistantEnabled, setVoiceAssistantEnabled] = useState(
    settings.voiceAssistantEnabled,
  );
  const [ttsEnabled, setTtsEnabled] = useState(settings.ttsEnabled);
  const [ttsRate, setTtsRate] = useState(settings.ttsRate);
  const [cookingContinuousListen, setCookingContinuousListen] = useState(
    settings.cookingContinuousListen,
  );
  const [error, setError] = useState<string | undefined>();
  const [birthDateError, setBirthDateError] = useState<string | undefined>();
  const [weightError, setWeightError] = useState<string | undefined>();
  const [heightError, setHeightError] = useState<string | undefined>();
  const [macrosError, setMacrosError] = useState<string | undefined>();
  const [slotError, setSlotError] = useState<string | undefined>();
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
    setControlsSide(settings.controlsSide);
    setMealSlots(reindexMealSlots(settings.mealSlots));
    setMacros({
      protein: rangeToInput(settings.balanceRules.protein),
      carbs: rangeToInput(settings.balanceRules.carbs),
      fat: rangeToInput(settings.balanceRules.fat),
    });
    setVoiceAssistantEnabled(settings.voiceAssistantEnabled);
    setTtsEnabled(settings.ttsEnabled);
    setTtsRate(settings.ttsRate);
    setCookingContinuousListen(settings.cookingContinuousListen);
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

  const isDirty = useMemo(() => {
    if (settings.uid.length === 0 || adoptedUid.current !== settings.uid) {
      return false;
    }
    return !draftMatchesSettings({
      sex,
      birthDate,
      weight,
      height,
      activity,
      dailyKcal,
      macros,
      mealSlots,
      grouping,
      controlsSide,
      voiceAssistantEnabled,
      ttsEnabled,
      ttsRate,
      cookingContinuousListen,
      settings,
    });
  }, [
    sex,
    birthDate,
    weight,
    height,
    activity,
    dailyKcal,
    macros,
    mealSlots,
    grouping,
    controlsSide,
    voiceAssistantEnabled,
    ttsEnabled,
    ttsRate,
    cookingContinuousListen,
    settings,
  ]);

  const submit = async () => {
    setBirthDateError(undefined);
    setWeightError(undefined);
    setHeightError(undefined);
    setMacrosError(undefined);
    setSlotError(undefined);
    setError(undefined);

    if (!rules) {
      setMacrosError(t('settings.error.number'));
      return;
    }

    if (birthDate.trim().length > 0 && !isValidIsoDate(birthDate.trim())) {
      setBirthDateError(t('settings.error.birthDate'));
      return;
    }

    const weightKg = optionalPositive(weight);
    const heightCm = optionalPositive(height);
    if (weightKg === 'invalid') {
      setWeightError(t('settings.error.number'));
      return;
    }
    if (heightCm === 'invalid') {
      setHeightError(t('settings.error.number'));
      return;
    }

    const slots = reindexMealSlots(mealSlots);
    if (
      slots.some(
        slot =>
          slot.nameKey === CUSTOM_MEAL_SLOT_KEY &&
          (slot.customName?.trim().length ?? 0) === 0,
      )
    ) {
      setSlotError(t('settings.error.slotName'));
      return;
    }

    const draft: UserSettingsDraft = {
      sex,
      birthDate: birthDate.trim().length > 0 ? birthDate.trim() : undefined,
      weightKg,
      heightCm,
      activityLevel: activity,
      balanceRules: rules,
      mealSlots: slots,
      shoppingGrouping: grouping,
      controlsSide,
      voiceAssistantEnabled,
      ttsEnabled,
      ttsRate,
      cookingContinuousListen,
    };

    setIsSaving(true);
    const done = await save(draft);
    setIsSaving(false);

    if (!done) {
      setError(t('settings.home.saveError'));
      return;
    }

    toast.show({message: t('settings.home.saved'), tone: 'success'});
  };

  const chevronColor = theme.colors.textSecondary;

  return (
    <Screen scrollable>
      <AppBar
        title={t('settings.home.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        {hasError ? (
          <Text variant="caption" color="danger">
            {t('settings.home.error')}
          </Text>
        ) : null}

        <Text variant="caption" color="textSecondary">
          {t('settings.home.dietSection')}
        </Text>

        <ExpandableSection
          title={t('settings.home.profileTitle')}
          description={t('settings.home.profileHint')}>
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

          <DateField
            label={t('settings.field.birthDate')}
            value={birthDate}
            onChange={next => {
              setBirthDate(next ?? '');
              setBirthDateError(undefined);
            }}
            helperText={t('common.date.formatHint')}
            errorText={birthDateError}
          />

          <TextField
            label={t('settings.field.weight')}
            value={weight}
            onChangeText={setWeight}
            keyboardType="decimal-pad"
            errorText={weightError}
          />

          <TextField
            label={t('settings.field.height')}
            value={height}
            onChangeText={setHeight}
            keyboardType="decimal-pad"
            errorText={heightError}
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
        </ExpandableSection>

        <ExpandableSection
          title={t('settings.home.mealsTitle')}
          description={t('settings.home.mealsHint')}>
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

          {macrosError ? (
            <Text variant="caption" color="danger">
              {macrosError}
            </Text>
          ) : null}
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
        </ExpandableSection>

        <ExpandableSection
          title={t('settings.home.dayPlanTitle')}
          description={t('settings.home.dayPlanHint')}>
          <MealSlotsEditor
            slots={mealSlots}
            onChange={setMealSlots}
            showHeader={false}
          />
          {slotError ? (
            <Text variant="caption" color="danger">
              {slotError}
            </Text>
          ) : null}
        </ExpandableSection>

        <ExpandableSection
          title={t('settings.home.shoppingTitle')}
          description={t('settings.home.shoppingHint')}>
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
        </ExpandableSection>

        <Text variant="caption" color="textSecondary">
          {t('settings.home.appSection')}
        </Text>

        <ExpandableSection
          title={t('settings.home.controlsSideTitle')}
          description={t('settings.controlsSide.hint')}>
          <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
            <Chip
              label={t('settings.controlsSide.left')}
              selected={controlsSide === 'left'}
              onPress={() => setControlsSide('left')}
            />
            <Chip
              label={t('settings.controlsSide.right')}
              selected={controlsSide === 'right'}
              onPress={() => setControlsSide('right')}
            />
          </View>
        </ExpandableSection>

        <ExpandableSection
          title={t('settings.pin.title')}
          description={t('settings.pin.hint')}>
          <PinSettingsSection />
        </ExpandableSection>

        <ExpandableSection
          title={t('settings.voice.title')}
          description={t('settings.voice.hint')}>
          <View style={{gap: theme.spacing.sm}}>
            <Chip
              label={t('settings.voice.assistant')}
              selected={voiceAssistantEnabled}
              onPress={() => setVoiceAssistantEnabled(value => !value)}
            />
            <Chip
              label={t('settings.voice.tts')}
              selected={ttsEnabled}
              onPress={() => setTtsEnabled(value => !value)}
            />
            <Chip
              label={t('settings.voice.continuousCooking')}
              selected={cookingContinuousListen}
              onPress={() => setCookingContinuousListen(value => !value)}
            />
            <Text variant="caption" color="textSecondary">
              {t('settings.voice.rateLabel', {rate: ttsRate.toFixed(1)})}
            </Text>
            <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
              <Button
                label={t('settings.voice.rateSlower')}
                variant="secondary"
                fullWidth={false}
                onPress={() =>
                  setTtsRate(value => Math.max(0.5, Number((value - 0.1).toFixed(1))))
                }
              />
              <Button
                label={t('settings.voice.rateFaster')}
                variant="secondary"
                fullWidth={false}
                onPress={() =>
                  setTtsRate(value => Math.min(1.5, Number((value + 0.1).toFixed(1))))
                }
              />
            </View>
          </View>
        </ExpandableSection>

        <View
          style={{
            borderWidth: 1,
            borderColor: theme.colors.outline,
            borderRadius: theme.radius.md,
            overflow: 'hidden',
            backgroundColor: theme.colors.surface,
          }}>
          <ListItem
            title={t('settings.dataSources.open')}
            trailing={<ChevronRight size={20} color={chevronColor} />}
            onPress={() => navigation.navigate(Routes.dataSources)}
          />
        </View>

        {error ? (
          <Text variant="caption" color="danger">
            {error}
          </Text>
        ) : null}

        <Button
          label={t('common.action.save')}
          icon={Save}
          onPress={() => void submit()}
          loading={isSaving}
          disabled={!isDirty || isSaving}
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

function sameOptionalNumber(
  raw: string,
  stored: number | undefined,
): boolean {
  if (raw.trim().length === 0) {
    return stored === undefined;
  }
  const parsed = parseDecimal(raw);
  return parsed !== undefined && parsed === stored;
}

function sameMacroRange(
  input: {min: string; max: string},
  range: {minPct: number; maxPct: number},
): boolean {
  return (
    parseDecimal(input.min) === range.minPct &&
    parseDecimal(input.max) === range.maxPct
  );
}

function draftMatchesSettings(args: {
  sex: Sex | undefined;
  birthDate: string;
  weight: string;
  height: string;
  activity: ActivityLevel | undefined;
  dailyKcal: string;
  macros: MacroInputs;
  mealSlots: MealSlotDefinition[];
  grouping: ShoppingGrouping;
  controlsSide: ControlsSide;
  voiceAssistantEnabled: boolean;
  ttsEnabled: boolean;
  ttsRate: number;
  cookingContinuousListen: boolean;
  settings: UserSettings;
}): boolean {
  const {settings} = args;
  const trimmedBirth = args.birthDate.trim();
  const birthDate =
    trimmedBirth.length > 0 ? trimmedBirth : undefined;

  if (args.sex !== settings.sex) {
    return false;
  }
  if (birthDate !== settings.birthDate) {
    return false;
  }
  if (!sameOptionalNumber(args.weight, settings.weightKg)) {
    return false;
  }
  if (!sameOptionalNumber(args.height, settings.heightCm)) {
    return false;
  }
  if (args.activity !== settings.activityLevel) {
    return false;
  }
  if (!sameOptionalNumber(args.dailyKcal, settings.balanceRules.dailyKcalTarget)) {
    return false;
  }
  if (
    !sameMacroRange(args.macros.protein, settings.balanceRules.protein) ||
    !sameMacroRange(args.macros.carbs, settings.balanceRules.carbs) ||
    !sameMacroRange(args.macros.fat, settings.balanceRules.fat)
  ) {
    return false;
  }
  if (
    JSON.stringify(reindexMealSlots(args.mealSlots)) !==
    JSON.stringify(reindexMealSlots(settings.mealSlots))
  ) {
    return false;
  }
  if (args.grouping !== settings.shoppingGrouping) {
    return false;
  }
  if (args.controlsSide !== settings.controlsSide) {
    return false;
  }
  if (args.voiceAssistantEnabled !== settings.voiceAssistantEnabled) {
    return false;
  }
  if (args.ttsEnabled !== settings.ttsEnabled) {
    return false;
  }
  if (args.ttsRate !== settings.ttsRate) {
    return false;
  }
  if (args.cookingContinuousListen !== settings.cookingContinuousListen) {
    return false;
  }
  return true;
}
