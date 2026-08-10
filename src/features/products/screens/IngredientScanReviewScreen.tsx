import React, {useEffect, useMemo, useState} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Camera, Images} from 'lucide-react-native';

import type {AppStackParamList} from '@/app/navigation/types';
import {
  diffProductFields,
  ProductFieldPath,
} from '@/domain/products/productFieldDiff';
import {AiProposalBanner} from '@/features/ai/components/AiProposalBanner';
import {AiRequestStatus} from '@/features/ai/components/AiRequestStatus';
import {useAiRequest} from '@/features/ai/hooks/useAiRequest';
import {
  PhotoSource,
  pickPhoto,
} from '@/features/shared/media/pickPhoto';
import {IngredientLabelOcrResponse} from '@/services/ai/schemas';
import {scanIngredientLabel} from '@/services/ai/useCases/scanIngredientLabel';
import {AppBar, Button, Screen, Text, useToast} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {FieldDiffRow} from '../components/FieldDiffRow';
import {
  buildPatchFromSelections,
  ocrResponseToComparable,
} from '../model/ingredientScanPatch';
import {useIngredientScanStore} from '../store/useIngredientScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const FIELD_LABEL_KEY = {
  name: 'ai.ingredientOcr.fieldLabel.name',
  brand: 'ai.ingredientOcr.fieldLabel.brand',
  ingredientsText: 'ai.ingredientOcr.fieldLabel.ingredientsText',
  allergens: 'ai.ingredientOcr.fieldLabel.allergens',
  nutritionBasis: 'ai.ingredientOcr.fieldLabel.nutritionBasis',
  packageAmount: 'ai.ingredientOcr.fieldLabel.packageAmount',
  packageUnit: 'ai.ingredientOcr.fieldLabel.packageUnit',
  'nutrition.kcal': 'ai.ingredientOcr.fieldLabel.nutrition.kcal',
  'nutrition.protein': 'ai.ingredientOcr.fieldLabel.nutrition.protein',
  'nutrition.fat': 'ai.ingredientOcr.fieldLabel.nutrition.fat',
  'nutrition.saturatedFat':
    'ai.ingredientOcr.fieldLabel.nutrition.saturatedFat',
  'nutrition.carbs': 'ai.ingredientOcr.fieldLabel.nutrition.carbs',
  'nutrition.sugars': 'ai.ingredientOcr.fieldLabel.nutrition.sugars',
  'nutrition.fiber': 'ai.ingredientOcr.fieldLabel.nutrition.fiber',
  'nutrition.salt': 'ai.ingredientOcr.fieldLabel.nutrition.salt',
  'nutrition.sodium': 'ai.ingredientOcr.fieldLabel.nutrition.sodium',
} as const;

type FieldLabelKey = (typeof FIELD_LABEL_KEY)[keyof typeof FIELD_LABEL_KEY];

function labelForField(
  field: ProductFieldPath,
  t: (
    key: FieldLabelKey | 'ai.ingredientOcr.fieldLabel.nutrition.micro',
    options?: {key: string},
  ) => string,
): string {
  if (field.startsWith('nutrition.micro.')) {
    return t('ai.ingredientOcr.fieldLabel.nutrition.micro', {
      key: field.slice('nutrition.micro.'.length),
    });
  }
  const key = FIELD_LABEL_KEY[field as keyof typeof FIELD_LABEL_KEY];
  return key ? t(key) : field;
}

export function IngredientScanReviewScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();

  const photo = useIngredientScanStore(state => state.photo);
  const currentFields = useIngredientScanStore(state => state.currentFields);
  const setPhoto = useIngredientScanStore(state => state.setPhoto);
  const clearPhoto = useIngredientScanStore(state => state.clearPhoto);
  const setPendingPatch = useIngredientScanStore(state => state.setPendingPatch);
  const clear = useIngredientScanStore(state => state.clear);

  const request = useAiRequest<IngredientLabelOcrResponse>();
  const [selections, setSelections] = useState<Record<string, boolean>>({});
  const [selectionsReady, setSelectionsReady] = useState(false);
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (!photo) {
      return;
    }
    setSelectionsReady(false);
    void request.run(signal =>
      scanIngredientLabel(
        {imageBase64: photo.base64, mimeType: photo.mimeType},
        {signal},
      ),
    );
    // Jednorazowo przy nowym photo — nie re-run przy zmianie request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo?.base64]);

  const diffs = useMemo(() => {
    if (!request.value || !currentFields) {
      return [];
    }
    return diffProductFields(
      currentFields,
      ocrResponseToComparable(request.value),
    );
  }, [currentFields, request.value]);

  useEffect(() => {
    if (!request.value || selectionsReady) {
      return;
    }
    const next: Record<string, boolean> = {};
    for (const diff of diffs) {
      // new → domyślnie dodaj; changed → domyślnie zachowaj obecną
      next[diff.field] = diff.status === 'new';
    }
    setSelections(next);
    setSelectionsReady(true);
  }, [diffs, request.value, selectionsReady]);

  const onApply = () => {
    const patch = buildPatchFromSelections(diffs, selections);
    setPendingPatch(patch);
    navigation.goBack();
  };

  const onBack = () => {
    request.cancel();
    clear();
    navigation.goBack();
  };

  const onPick = async (source: PhotoSource) => {
    if (picking) {
      return;
    }
    setPicking(true);
    try {
      const picked = await pickPhoto(source, {includeBase64: true});
      if (picked.status === 'cancelled') {
        return;
      }
      if (picked.status === 'denied') {
        toast.show({
          message: t('products.form.ocr.error.denied'),
          tone: 'warning',
        });
        return;
      }
      if (picked.status === 'error' || !picked.photo.base64) {
        toast.show({
          message: t('products.form.ocr.error.camera'),
          tone: 'danger',
        });
        return;
      }
      setPhoto({
        base64: picked.photo.base64,
        mimeType: picked.photo.mimeType ?? 'image/jpeg',
      });
    } finally {
      setPicking(false);
    }
  };

  // Brak sesji z formularza — nic do zrobienia.
  if (!currentFields) {
    return (
      <Screen>
        <AppBar
          title={t('ai.ingredientOcr.title')}
          onBack={onBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text variant="body" color="danger">
          {t('ai.ingredientOcr.missingSession')}
        </Text>
      </Screen>
    );
  }

  // Przed zdjęciem: ekran z AppBar (anuluj) + wybór źródła.
  if (!photo) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('ai.ingredientOcr.title')}
          onBack={onBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md}}>
          <Text variant="body" color="textSecondary">
            {t('ai.ingredientOcr.captureHint')}
          </Text>
          <Button
            label={t('ai.ingredientOcr.action.takePhoto')}
            icon={Camera}
            loading={picking}
            onPress={() => {
              void onPick('camera');
            }}
          />
          <Button
            label={t('ai.ingredientOcr.action.pickFromGallery')}
            variant="secondary"
            icon={Images}
            loading={picking}
            onPress={() => {
              void onPick('library');
            }}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable>
      <AppBar
        title={t('ai.ingredientOcr.title')}
        onBack={onBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <AiProposalBanner />

        <AiRequestStatus
          loading={request.loading}
          error={request.error}
          onCancel={request.cancel}
        />

        {request.error && !request.loading ? (
          <View style={{gap: theme.spacing.sm}}>
            <Button
              label={t('common.action.retry')}
              onPress={() => {
                setSelectionsReady(false);
                void request.run(signal =>
                  scanIngredientLabel(
                    {imageBase64: photo.base64, mimeType: photo.mimeType},
                    {signal},
                  ),
                );
              }}
            />
            <Button
              label={t('ai.ingredientOcr.action.retake')}
              variant="secondary"
              onPress={() => {
                request.reset();
                setSelectionsReady(false);
                clearPhoto();
              }}
            />          </View>
        ) : null}

        {request.value ? (
          <>
            {request.value.confidence !== 'high' ? (
              <Text variant="caption" color="warning">
                {t('ai.ingredientOcr.lowConfidenceWarning')}
              </Text>
            ) : null}

            {diffs.length === 0 ? (
              <View style={{gap: theme.spacing.sm}}>
                <Text variant="body">{t('ai.ingredientOcr.noDiff')}</Text>
                <Button label={t('common.action.back')} onPress={onBack} />
              </View>
            ) : (
              <>
                <Text variant="caption" color="textSecondary">
                  {t('ai.ingredientOcr.hint')}
                </Text>
                {diffs.map(diff => (
                  <FieldDiffRow
                    key={diff.field}
                    diff={diff}
                    fieldLabel={labelForField(diff.field, t)}
                    useScanned={selections[diff.field] ?? diff.status === 'new'}
                    onChange={useScanned =>
                      setSelections(current => ({
                        ...current,
                        [diff.field]: useScanned,
                      }))
                    }
                  />
                ))}
                <Button
                  label={t('ai.ingredientOcr.apply')}
                  onPress={onApply}
                />
              </>
            )}
          </>
        ) : null}
      </View>
    </Screen>
  );
}
