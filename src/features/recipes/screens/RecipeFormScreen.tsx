import React, {useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {validateRecipeDraft} from '@/domain/recipes/validate';
import {Id, Product, RECIPE_KINDS, RecipeKind} from '@/domain/types';
import {useEquipmentStore} from '@/features/equipment/store/useEquipmentStore';
import {ProductPickerSheet} from '@/features/products/components/ProductPickerSheet';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {
  RECIPE_KIND_LABEL_KEY,
  RECIPE_VALIDATION_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Button,
  Chip,
  ChipRow,
  ListItem,
  Screen,
  SelectField,
  Sheet,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {IngredientEditor} from '../components/IngredientEditor';
import {StepEditor} from '../components/StepEditor';
import {NoteListEditor} from '../components/NoteListEditor';
import {useRecipeDraftStorage} from '../hooks/useRecipeDraftStorage';
import {
  draftFromForm,
  emptyRecipeForm,
  formFromRecipe,
  IngredientFormValue,
  newIngredient,
  newStep,
  RecipeFormState,
  StepFormValue,
} from '../model/formState';
import {useRecipesStore} from '../store/useRecipesStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const WIZARD_STEPS = ['basics', 'ingredients', 'steps', 'extras'] as const;
type WizardStep = (typeof WIZARD_STEPS)[number];

const WIZARD_STEP_LABEL_KEY = {
  basics: 'recipes.form.step.basics',
  ingredients: 'recipes.form.step.ingredients',
  steps: 'recipes.form.step.steps',
  extras: 'recipes.form.step.extras',
} as const satisfies Record<WizardStep, string>;

export function RecipeFormScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.recipeForm>>();
  const recipeId = route.params?.recipeId;
  const toast = useToast();

  const recipes = useRecipesStore(state => state.recipes);
  const createRecipe = useRecipesStore(state => state.create);
  const updateRecipe = useRecipesStore(state => state.update);
  const products = useProductsStore(state => state.products);
  const equipment = useEquipmentStore(state => state.equipment);

  const existing = useMemo(
    () => recipes.find(candidate => candidate.id === recipeId),
    [recipeId, recipes],
  );

  const draftStorage = useRecipeDraftStorage(recipeId === undefined);

  const [state, setState] = useState<RecipeFormState>(() =>
    existing ? formFromRecipe(existing) : emptyRecipeForm(),
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [nameError, setNameError] = useState<string | undefined>();
  const [servingsError, setServingsError] = useState<string | undefined>();
  const [ingredientsError, setIngredientsError] = useState<string | undefined>();
  const [stepsError, setStepsError] = useState<string | undefined>();
  const [basesError, setBasesError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);
  const [pickerFor, setPickerFor] = useState<Id | undefined>();
  const [basesPickerOpen, setBasesPickerOpen] = useState(false);
  const [equipmentPickerOpen, setEquipmentPickerOpen] = useState(false);

  // Szkic wczytujemy raz — po wpisaniu czegokolwiek nadpisanie stanu byłoby
  // cofnięciem pracy użytkownika.
  const [hasAdoptedDraft, setHasAdoptedDraft] = useState(false);
  useEffect(() => {
    if (hasAdoptedDraft || recipeId !== undefined || !draftStorage.isLoaded) {
      return;
    }
    if (draftStorage.initialState) {
      setState(draftStorage.initialState);
    }
    setHasAdoptedDraft(true);
  }, [draftStorage.initialState, draftStorage.isLoaded, hasAdoptedDraft, recipeId]);

  useEffect(() => {
    if (recipeId === undefined && hasAdoptedDraft) {
      draftStorage.persist(state);
    }
  }, [draftStorage, hasAdoptedDraft, recipeId, state]);

  const productsById = useMemo(
    () => new Map<Id, Product>(products.map(product => [product.id, product])),
    [products],
  );

  const baseCandidates = useMemo(
    () =>
      recipes.filter(
        candidate => candidate.kind === 'base' && candidate.id !== recipeId,
      ),
    [recipeId, recipes],
  );

  const patch = (changes: Partial<RecipeFormState>) =>
    setState(current => ({...current, ...changes}));

  const patchIngredient = (id: Id, changes: Partial<IngredientFormValue>) =>
    setState(current => ({
      ...current,
      ingredients: current.ingredients.map(ingredient =>
        ingredient.id === id ? {...ingredient, ...changes} : ingredient,
      ),
    }));

  const patchStep = (id: Id, changes: Partial<StepFormValue>) =>
    setState(current => ({
      ...current,
      steps: current.steps.map(step =>
        step.id === id ? {...step, ...changes} : step,
      ),
    }));

  const moveStepAt = (from: number, to: number) =>
    setState(current => {
      if (to < 0 || to >= current.steps.length) {
        return current;
      }
      const steps = [...current.steps];
      const [moved] = steps.splice(from, 1);
      if (moved) {
        steps.splice(to, 0, moved);
      }
      return {...current, steps};
    });

  const toggleBase = (id: Id) =>
    patch({
      baseRecipeIds: state.baseRecipeIds.includes(id)
        ? state.baseRecipeIds.filter(candidate => candidate !== id)
        : [...state.baseRecipeIds, id],
    });

  const toggleEquipment = (id: Id) =>
    patch({
      equipmentIds: state.equipmentIds.includes(id)
        ? state.equipmentIds.filter(candidate => candidate !== id)
        : [...state.equipmentIds, id],
    });

  const save = async () => {
    const draft = draftFromForm(state, {photos: existing?.photos});
    const codes = validateRecipeDraft({
      draft,
      recipeId,
      existingRecipes: recipes,
    });

    setNameError(undefined);
    setServingsError(undefined);
    setIngredientsError(undefined);
    setStepsError(undefined);
    setBasesError(undefined);
    setFormError(undefined);

    if (codes.length > 0) {
      let targetStep: number | undefined;
      const preferStep = (step: number) => {
        targetStep =
          targetStep === undefined ? step : Math.min(targetStep, step);
      };

      for (const code of codes) {
        const message = t(RECIPE_VALIDATION_LABEL_KEY[code]);
        switch (code) {
          case 'name_required':
          case 'name_duplicate':
            setNameError(message);
            preferStep(0);
            break;
          case 'servings_too_low':
            setServingsError(message);
            preferStep(0);
            break;
          case 'ingredient_amount_invalid':
            setIngredientsError(message);
            preferStep(1);
            break;
          case 'step_description_required':
            setStepsError(message);
            preferStep(2);
            break;
          case 'composition_cycle':
          case 'composition_too_deep':
          case 'base_kind_invalid':
            setBasesError(message);
            preferStep(0);
            break;
          default:
            setFormError(message);
            break;
        }
      }
      if (targetStep !== undefined) {
        setStepIndex(targetStep);
      }
      return;
    }

    setIsSaving(true);
    const saved = existing
      ? await updateRecipe(existing.id, draft)
      : (await createRecipe(draft)) !== undefined;
    setIsSaving(false);

    if (!saved) {
      setFormError(t('recipes.form.error.save'));
      return;
    }

    if (recipeId === undefined) {
      await draftStorage.clear();
    }
    navigation.goBack();
  };

  const discardDraft = async () => {
    await draftStorage.clear();
    setState(emptyRecipeForm());
    setStepIndex(0);
  };

  useEffect(() => {
    if (draftStorage.wasRestored) {
      toast.show({message: t('recipes.form.draftRestored')});
    }
    // Komunikat pokazujemy raz, po wczytaniu szkicu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftStorage.wasRestored]);

  const currentStep = WIZARD_STEPS[stepIndex] ?? 'basics';

  const selectedBaseNames = useMemo(
    () =>
      baseCandidates
        .filter(candidate => state.baseRecipeIds.includes(candidate.id))
        .map(candidate => candidate.name),
    [baseCandidates, state.baseRecipeIds],
  );

  const selectedEquipmentNames = useMemo(
    () =>
      equipment
        .filter(item => state.equipmentIds.includes(item.id))
        .map(item => item.name),
    [equipment, state.equipmentIds],
  );

  return (
    <Screen scrollable>
      <AppBar
        title={existing ? t('recipes.form.editTitle') : t('recipes.form.addTitle')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.lg}}>
        <View style={{gap: theme.spacing.sm}}>
          <Text variant="caption" color="textSecondary">
            {t('recipes.form.progress', {
              current: stepIndex + 1,
              total: WIZARD_STEPS.length,
            })}
          </Text>
          <ChipRow contentContainerStyle={{paddingVertical: theme.spacing.xs}}>
            {WIZARD_STEPS.map((candidate, index) => (
              <Chip
                key={candidate}
                label={t(WIZARD_STEP_LABEL_KEY[candidate])}
                selected={index === stepIndex}
                onPress={() => setStepIndex(index)}
              />
            ))}
          </ChipRow>
        </View>

        {currentStep === 'basics' ? (
          <View style={{gap: theme.spacing.lg}}>
            <TextField
              label={t('recipes.form.name.label')}
              placeholder={t('recipes.form.name.placeholder')}
              value={state.name}
              onChangeText={name => patch({name})}
              errorText={nameError}
            />

            <TextField
              label={t('recipes.form.description.label')}
              placeholder={t('recipes.form.description.placeholder')}
              value={state.description}
              onChangeText={description => patch({description})}
              multiline
            />

            <View style={{gap: theme.spacing.sm}}>
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.kind.label')}
              </Text>
              <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
                {RECIPE_KINDS.map((candidate: RecipeKind) => (
                  <Chip
                    key={candidate}
                    label={t(RECIPE_KIND_LABEL_KEY[candidate])}
                    selected={state.kind === candidate}
                    onPress={() => patch({kind: candidate})}
                  />
                ))}
              </View>
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.kind.helper')}
              </Text>
            </View>

            <TextField
              label={t('recipes.form.tags.label')}
              helperText={t('recipes.form.tags.helper')}
              value={state.tags}
              onChangeText={tags => patch({tags})}
            />

            <TextField
              label={t('recipes.form.servings.label')}
              value={state.servings}
              onChangeText={servings => patch({servings})}
              keyboardType="number-pad"
              errorText={servingsError}
            />

            <TextField
              label={t('recipes.form.prepTime.label')}
              value={state.prepTime}
              onChangeText={prepTime => patch({prepTime})}
              keyboardType="number-pad"
            />

            {baseCandidates.length === 0 ? (
              <View style={{gap: theme.spacing.sm}}>
                <Text variant="caption" color="textSecondary">
                  {t('recipes.form.bases.label')}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {t('recipes.form.bases.none')}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {t('recipes.form.bases.helper')}
                </Text>
                {basesError ? (
                  <Text variant="caption" color="danger">
                    {basesError}
                  </Text>
                ) : null}
              </View>
            ) : (
              <SelectField
                label={t('recipes.form.bases.label')}
                value={selectedBaseNames.join(', ')}
                placeholder={t('common.field.select')}
                helperText={t('recipes.form.bases.helper')}
                errorText={basesError}
                onPress={() => setBasesPickerOpen(true)}
              />
            )}
          </View>
        ) : null}

        {currentStep === 'ingredients' ? (
          <View style={{gap: theme.spacing.lg}}>
            {state.ingredients.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.ingredient.empty')}
              </Text>
            ) : (
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.ingredient.count', {
                  count: state.ingredients.length,
                })}
              </Text>
            )}

            {ingredientsError ? (
              <Text variant="caption" color="danger">
                {ingredientsError}
              </Text>
            ) : null}
            {state.ingredients.map(ingredient => (
              <IngredientEditor
                key={ingredient.id}
                value={ingredient}
                product={
                  ingredient.productId
                    ? productsById.get(ingredient.productId)
                    : undefined
                }
                onChange={changes => patchIngredient(ingredient.id, changes)}
                onPickProduct={() => setPickerFor(ingredient.id)}
                onClearProduct={() =>
                  patchIngredient(ingredient.id, {productId: undefined})
                }
                onRemove={() =>
                  patch({
                    ingredients: state.ingredients.filter(
                      candidate => candidate.id !== ingredient.id,
                    ),
                  })
                }
              />
            ))}

            <Button
              label={t('recipes.form.action.addIngredient')}
              variant="secondary"
              onPress={() =>
                patch({ingredients: [...state.ingredients, newIngredient()]})
              }
            />
          </View>
        ) : null}

        {currentStep === 'steps' ? (
          <View style={{gap: theme.spacing.lg}}>
            {state.steps.length === 0 ? (
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.stepItem.empty')}
              </Text>
            ) : null}

            {stepsError ? (
              <Text variant="caption" color="danger">
                {stepsError}
              </Text>
            ) : null}
            {state.steps.map((step, index) => (
              <StepEditor
                key={step.id}
                value={step}
                number={index + 1}
                equipment={equipment}
                canMoveUp={index > 0}
                canMoveDown={index < state.steps.length - 1}
                onChange={changes => patchStep(step.id, changes)}
                onMoveUp={() => moveStepAt(index, index - 1)}
                onMoveDown={() => moveStepAt(index, index + 1)}
                onRemove={() =>
                  patch({
                    steps: state.steps.filter(
                      candidate => candidate.id !== step.id,
                    ),
                  })
                }
              />
            ))}

            <Button
              label={t('recipes.form.action.addStep')}
              variant="secondary"
              onPress={() => patch({steps: [...state.steps, newStep()]})}
            />
          </View>
        ) : null}

        {currentStep === 'extras' ? (
          <View style={{gap: theme.spacing.lg}}>
            {equipment.length === 0 ? (
              <View style={{gap: theme.spacing.sm}}>
                <Text variant="caption" color="textSecondary">
                  {t('recipes.form.equipment.label')}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {t('recipes.form.equipment.none')}
                </Text>
              </View>
            ) : (
              <SelectField
                label={t('recipes.form.equipment.label')}
                value={selectedEquipmentNames.join(', ')}
                placeholder={t('common.field.select')}
                onPress={() => setEquipmentPickerOpen(true)}
              />
            )}

            <View style={{gap: theme.spacing.sm}}>
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.flags.label')}
              </Text>
              <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
                <Chip
                  label={t('recipes.flag.favorite')}
                  selected={state.isFavorite}
                  onPress={() => patch({isFavorite: !state.isFavorite})}
                />
                <Chip
                  label={t('recipes.flag.alwaysReady')}
                  selected={state.isAlwaysReady}
                  onPress={() => patch({isAlwaysReady: !state.isAlwaysReady})}
                />
              </View>
              <Text variant="caption" color="textSecondary">
                {t('recipes.form.flags.alwaysReadyHelper')}
              </Text>
            </View>

            <NoteListEditor
              notes={state.notes}
              onChange={notes => patch({notes})}
            />
          </View>
        ) : null}

        {formError ? (
          <Text variant="caption" color="danger">
            {formError}
          </Text>
        ) : null}

        <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
          {stepIndex > 0 ? (
            <Button
              label={t('recipes.form.action.previous')}
              variant="secondary"
              fullWidth={false}
              onPress={() => setStepIndex(stepIndex - 1)}
            />
          ) : null}
          {stepIndex < WIZARD_STEPS.length - 1 ? (
            <Button
              label={t('recipes.form.action.next')}
              fullWidth={false}
              onPress={() => setStepIndex(stepIndex + 1)}
            />
          ) : null}
        </View>

        <Button
          label={t('recipes.form.action.finish')}
          onPress={() => void save()}
          loading={isSaving}
        />

        {recipeId === undefined ? (
          <Button
            label={t('recipes.form.action.discardDraft')}
            variant="ghost"
            onPress={() => void discardDraft()}
          />
        ) : null}
      </View>

      <ProductPickerSheet
        visible={pickerFor !== undefined}
        title={t('products.picker.title')}
        onClose={() => setPickerFor(undefined)}
        onSelect={product => {
          if (pickerFor !== undefined) {
            patchIngredient(pickerFor, {
              productId: product.id,
              freeText: '',
              unit: product.defaultUnit,
            });
          }
        }}
      />

      <Sheet
        visible={basesPickerOpen}
        title={t('recipes.form.bases.label')}
        onClose={() => setBasesPickerOpen(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View>
          {baseCandidates.map(candidate => (
            <ListItem
              key={candidate.id}
              title={candidate.name}
              trailingText={
                state.baseRecipeIds.includes(candidate.id)
                  ? t('common.picker.selected')
                  : undefined
              }
              onPress={() => toggleBase(candidate.id)}
            />
          ))}
        </View>
      </Sheet>

      <Sheet
        visible={equipmentPickerOpen}
        title={t('recipes.form.equipment.label')}
        onClose={() => setEquipmentPickerOpen(false)}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View>
          {equipment.map(item => (
            <ListItem
              key={item.id}
              title={item.name}
              trailingText={
                state.equipmentIds.includes(item.id)
                  ? t('common.picker.selected')
                  : undefined
              }
              onPress={() => toggleEquipment(item.id)}
            />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
