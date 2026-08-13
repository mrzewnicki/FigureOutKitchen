import React, {useMemo, useRef, useState} from 'react';
import {Image, Pressable, ScrollView, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Camera, Images, Sparkles, X} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {
  diffProductFields,
  ProductFieldPath,
} from '@/domain/products/productFieldDiff';
import {AiProposalBanner} from '@/features/ai/components/AiProposalBanner';
import {AiRequestStatus} from '@/features/ai/components/AiRequestStatus';
import {useAiRequest} from '@/features/ai/hooks/useAiRequest';
import {aiErrorI18nKey} from '@/features/ai/model/aiErrorI18n';
import {
  PhotoSource,
  pickPhoto,
} from '@/features/shared/media/pickPhoto';
import {useBarcodeScanStore} from '@/features/scanner/store/useBarcodeScanStore';
import {IngredientLabelOcrResponse} from '@/services/ai/schemas';
import {scanIngredientLabel} from '@/services/ai/useCases/scanIngredientLabel';
import {extractValidBarcodes} from '@/services/food/extractValidBarcodes';
import {lookupProductByBarcode} from '@/services/food/lookupByBarcode';
import {AppBar, Button, Screen, Text, useToast} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {FieldDiffRow} from '../components/FieldDiffRow';
import {
  buildPatchFromSelections,
  ocrResponseToComparable,
} from '../model/ingredientScanPatch';
import {
  MAX_INGREDIENT_OCR_PHOTOS,
  useIngredientScanStore,
} from '../store/useIngredientScanStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;
type ScanRoute = RouteProp<
  AppStackParamList,
  typeof Routes.productIngredientScan
>;

const FIELD_LABEL_KEY = {
  name: 'ai.ingredientOcr.fieldLabel.name',
  brand: 'ai.ingredientOcr.fieldLabel.brand',
  barcodes: 'ai.ingredientOcr.fieldLabel.barcodes',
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
  const route = useRoute<ScanRoute>();
  const toast = useToast();

  const autoCapture = route.params?.autoCapture === true;
  const pantryEntry = route.params?.pantryEntry === true;

  const photos = useIngredientScanStore(state => state.photos);
  const currentFields = useIngredientScanStore(state => state.currentFields);
  const addPhotos = useIngredientScanStore(state => state.addPhotos);
  const removePhotoAt = useIngredientScanStore(state => state.removePhotoAt);
  const clearPhotos = useIngredientScanStore(state => state.clearPhotos);
  const setPendingPatch = useIngredientScanStore(state => state.setPendingPatch);
  const clear = useIngredientScanStore(state => state.clear);
  const setLookup = useBarcodeScanStore(state => state.setLookup);

  const request = useAiRequest<IngredientLabelOcrResponse>();
  const [selections, setSelections] = useState<Record<string, boolean>>({});
  const [selectionsReady, setSelectionsReady] = useState(false);
  const [picking, setPicking] = useState(false);
  /** Po starcie OCR zostajemy w trybie wyników, aż „Zrób inne zdjęcia”. */
  const [analysisStarted, setAnalysisStarted] = useState(false);
  /** Lookup EAN / nawigacja po OCR z lodówki/katalogu. */
  const [routingBusy, setRoutingBusy] = useState(false);
  /** true gdy finishPantryCapture rzucił — pokaż ponów bez fałszywego flashu po sukcesie. */
  const [routingFailed, setRoutingFailed] = useState(false);
  const autoCaptureStarted = useRef(false);

  const roomLeft = MAX_INGREDIENT_OCR_PHOTOS - photos.length;
  const canAddMore = roomLeft > 0;
  const busy = picking || request.loading || routingBusy;

  const diffs = useMemo(() => {
    if (!request.value || !currentFields) {
      return [];
    }
    return diffProductFields(
      currentFields,
      ocrResponseToComparable(request.value),
    );
  }, [currentFields, request.value]);

  React.useEffect(() => {
    if (!request.value || selectionsReady || pantryEntry) {
      return;
    }
    const next: Record<string, boolean> = {};
    for (const diff of diffs) {
      next[diff.field] = diff.status === 'new';
    }
    setSelections(next);
    setSelectionsReady(true);
  }, [diffs, pantryEntry, request.value, selectionsReady]);

  const onApply = () => {
    const patch = buildPatchFromSelections(diffs, selections);
    setPendingPatch(patch);
    navigation.goBack();
  };

  const onBack = () => {
    if (routingBusy) {
      return;
    }
    request.cancel();
    clear();
    navigation.goBack();
  };

  const onPick = async (source: PhotoSource): Promise<boolean> => {
    if (busy || !canAddMore) {
      return false;
    }
    setPicking(true);
    try {
      const picked = await pickPhoto(source, {
        includeBase64: true,
        selectionLimit: source === 'library' ? roomLeft : 1,
      });
      if (picked.status === 'cancelled') {
        return false;
      }
      if (picked.status === 'denied') {
        toast.show({
          message: t('products.form.ocr.error.denied'),
          tone: 'warning',
        });
        return false;
      }
      if (picked.status === 'error') {
        toast.show({
          message: t('products.form.ocr.error.camera'),
          tone: 'danger',
        });
        return false;
      }
      const next = picked.photos
        .filter(photo => photo.base64)
        .map(photo => ({
          base64: photo.base64!,
          mimeType: photo.mimeType ?? 'image/jpeg',
          uri: photo.uri,
        }));
      if (next.length === 0) {
        toast.show({
          message: t('products.form.ocr.error.camera'),
          tone: 'danger',
        });
        return false;
      }
      addPhotos(next);
      if (photos.length + next.length >= MAX_INGREDIENT_OCR_PHOTOS) {
        toast.show({
          message: t('ai.ingredientOcr.maxPhotos', {
            count: MAX_INGREDIENT_OCR_PHOTOS,
          }),
          tone: 'neutral',
        });
      }
      return true;
    } finally {
      setPicking(false);
    }
  };

  const finishPantryCapture = async (ocr: IngredientLabelOcrResponse) => {
    setRoutingBusy(true);
    setRoutingFailed(false);
    try {
      const patch = ocrResponseToComparable(ocr);
      const barcode = extractValidBarcodes(ocr.barcodes)[0];

      if (ocr.confidence !== 'high') {
        toast.show({
          message: t('ai.ingredientOcr.lowConfidenceWarning'),
          tone: 'warning',
        });
      }

      if (barcode) {
        try {
          const result = await lookupProductByBarcode(barcode);
          if (result.ok) {
            setLookup({
              barcode,
              source: result.value.source,
              product: result.value.product,
              draft: result.value.draft,
              externalId: result.value.externalId,
            });
            if (!result.value.product) {
              setPendingPatch(patch);
            }
          } else {
            setLookup({barcode, source: 'none'});
            setPendingPatch(patch);
          }
        } catch {
          setLookup({barcode, source: 'none'});
          setPendingPatch(patch);
        }
        navigation.replace(Routes.pantryScanResult, {barcode});
        return;
      }

      setPendingPatch(patch);
      navigation.replace(Routes.productForm, undefined);
    } catch {
      setRoutingFailed(true);
      toast.show({
        message: t('ai.error.generic'),
        tone: 'danger',
      });
    } finally {
      setRoutingBusy(false);
    }
  };

  const runOcrWithImages = async (
    images: {base64: string; mimeType: string}[],
  ) => {
    if (images.length === 0 || request.loading || routingBusy) {
      return;
    }
    setSelectionsReady(false);
    setAnalysisStarted(true);
    setRoutingFailed(false);
    const result = await request.run(signal =>
      scanIngredientLabel(
        {
          images: images.map(image => ({
            base64: image.base64,
            mimeType: image.mimeType,
          })),
        },
        {signal},
      ),
    );
    if (!result) {
      return;
    }
    if (!result.ok) {
      if (result.error.code !== 'cancelled') {
        toast.show({
          message: t(aiErrorI18nKey(result.error.code)),
          tone: 'danger',
        });
      }
      return;
    }
    if (pantryEntry) {
      await finishPantryCapture(result.value);
    }
  };

  const runOcr = () => {
    void runOcrWithImages(
      photos.map(photo => ({
        base64: photo.base64,
        mimeType: photo.mimeType,
      })),
    );
  };

  const openCameraAndMaybeOcr = async () => {
    if (busy) {
      return;
    }
    setPicking(true);
    let ocrImages: {base64: string; mimeType: string}[] | null = null;
    try {
      const picked = await pickPhoto('camera', {
        includeBase64: true,
        selectionLimit: 1,
      });
      if (picked.status === 'cancelled') {
        if (autoCapture && photos.length === 0) {
          clear();
          navigation.goBack();
        }
        return;
      }
      if (picked.status === 'denied') {
        toast.show({
          message: t('products.form.ocr.error.denied'),
          tone: 'warning',
        });
        if (autoCapture && photos.length === 0) {
          clear();
          navigation.goBack();
        }
        return;
      }
      if (picked.status === 'error' || !picked.photos[0]?.base64) {
        toast.show({
          message: t('products.form.ocr.error.camera'),
          tone: 'danger',
        });
        if (autoCapture && photos.length === 0) {
          clear();
          navigation.goBack();
        }
        return;
      }
      const next = picked.photos
        .filter(photo => photo.base64)
        .map(photo => ({
          base64: photo.base64!,
          mimeType: photo.mimeType ?? 'image/jpeg',
          uri: photo.uri,
        }));
      addPhotos(next);
      if (pantryEntry) {
        ocrImages = next.map(photo => ({
          base64: photo.base64,
          mimeType: photo.mimeType,
        }));
      }
    } finally {
      setPicking(false);
    }
    if (ocrImages) {
      await runOcrWithImages(ocrImages);
    }
  };

  React.useEffect(() => {
    if (!autoCapture || !currentFields || autoCaptureStarted.current) {
      return;
    }
    autoCaptureStarted.current = true;
    // Sam setTimeout — InteractionManager na emulatorze bywa „wieczny”
    // (nieskończone interakcje → spinner bez aparatu).
    const timer = setTimeout(() => {
      void openCameraAndMaybeOcr();
    }, 450);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCapture, currentFields]);

  const onRetake = () => {
    if (routingBusy) {
      return;
    }
    request.reset();
    setSelectionsReady(false);
    setAnalysisStarted(false);
    setRoutingFailed(false);
    clearPhotos();
  };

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

  // Staging: zbieranie 1..N zdjęć przed OCR.
  if (!analysisStarted) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('ai.ingredientOcr.title')}
          onBack={onBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <View style={{gap: theme.spacing.md}}>
          {autoCapture ? (
            <>
              <AiRequestStatus
                loading={picking}
                error={request.error}
                onCancel={
                  request.loading && !routingBusy ? request.cancel : undefined
                }
              />
              {!picking && !routingBusy ? (
                <Button
                  label={t('ai.ingredientOcr.action.takePhoto')}
                  icon={Camera}
                  onPress={() => {
                    void openCameraAndMaybeOcr();
                  }}
                />
              ) : null}
              <Button
                label={t('common.action.cancel')}
                variant="ghost"
                onPress={onBack}
              />
            </>
          ) : (
            <Text variant="body" color="textSecondary">
              {t('ai.ingredientOcr.captureHint')}
            </Text>
          )}

          {photos.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{gap: theme.spacing.sm}}>
              {photos.map((photo, index) => (
                <View key={photo.uri ?? `photo-${index}`}>
                  {photo.uri ? (
                    <Image
                      source={{uri: photo.uri}}
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: theme.radius.md,
                        backgroundColor: theme.colors.surfaceVariant,
                      }}
                    />
                  ) : (
                    <View
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: theme.radius.md,
                        backgroundColor: theme.colors.surfaceVariant,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <Text variant="caption">{index + 1}</Text>
                    </View>
                  )}
                  {!autoCapture ? (
                    <Pressable
                      onPress={() => removePhotoAt(index)}
                      accessibilityRole="button"
                      accessibilityLabel={t(
                        'ai.ingredientOcr.action.removePhoto',
                      )}
                      hitSlop={theme.spacing.sm}
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -6,
                        width: minTouchSize * 0.55,
                        height: minTouchSize * 0.55,
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.colors.danger,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}>
                      <X size={14} color={theme.colors.textOnPrimary} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          ) : null}

          {!autoCapture && photos.length > 0 ? (
            <Text variant="caption" color="textSecondary">
              {t('ai.ingredientOcr.photoCount', {
                count: photos.length,
                max: MAX_INGREDIENT_OCR_PHOTOS,
              })}
            </Text>
          ) : null}

          {!autoCapture && canAddMore ? (
            <>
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
            </>
          ) : null}

          {!autoCapture && photos.length > 0 ? (
            <Button
              label={t('ai.ingredientOcr.action.analyze')}
              icon={Sparkles}
              onPress={runOcr}
            />
          ) : null}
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
        {photos.length > 1 ? (
          <Text variant="caption" color="textSecondary">
            {t('ai.ingredientOcr.multiPhotoHint', {count: photos.length})}
          </Text>
        ) : null}

        <AiRequestStatus
          loading={request.loading || routingBusy}
          error={routingBusy ? null : request.error}
          onCancel={routingBusy ? undefined : request.cancel}
        />

        {request.error && !request.loading && !routingBusy ? (
          <View style={{gap: theme.spacing.sm}}>
            <Button
              label={t('common.action.retry')}
              onPress={runOcr}
            />
            <Button
              label={t('ai.ingredientOcr.action.retake')}
              variant="secondary"
              onPress={onRetake}
            />
          </View>
        ) : null}

        {!request.loading &&
        !routingBusy &&
        !request.error &&
        !request.value ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="body" color="textSecondary">
              {t('ai.ingredientOcr.analysisIncomplete')}
            </Text>
            <Button label={t('common.action.retry')} onPress={runOcr} />
            <Button
              label={t('ai.ingredientOcr.action.retake')}
              variant="secondary"
              onPress={onRetake}
            />
          </View>
        ) : null}

        {routingFailed &&
        pantryEntry &&
        request.value &&
        !request.loading &&
        !routingBusy ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="body" color="textSecondary">
              {t('ai.ingredientOcr.routingFailed')}
            </Text>
            <Button
              label={t('common.action.retry')}
              onPress={() => {
                void finishPantryCapture(request.value!);
              }}
            />
            <Button
              label={t('ai.ingredientOcr.action.retake')}
              variant="secondary"
              onPress={onRetake}
            />
          </View>
        ) : null}

        {request.value && !pantryEntry ? (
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
