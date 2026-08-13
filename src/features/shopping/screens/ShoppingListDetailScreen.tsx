import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {Pressable, SectionList, View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Pencil, Plus, Save} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {matchByName} from '@/domain/search/matchName';
import {sortByCategory} from '@/domain/shopping/buildList';
import {isShoppingListStale} from '@/domain/shopping/generateFromPlan';
import {parseDecimal} from '@/domain/text/parseNumber';
import {
  Id,
  Product,
  ProductCategory,
  PRODUCT_CATEGORIES,
  ShoppingGrouping,
  ShoppingListItem,
  Unit,
} from '@/domain/types';
import {ALL_UNITS} from '@/domain/units/constants';
import {toCanonical} from '@/domain/units/convert';
import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {ProductPickerSheet} from '@/features/products/components/ProductPickerSheet';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {formatQuantity} from '@/features/shared/format/quantity';
import {useRegisterSideRailActions} from '@/features/shared/hooks/useRegisterSideRailActions';
import {createLocalId} from '@/features/shared/id';
import {CATEGORY_ICON} from '@/features/shared/i18n/categoryIcons';
import {
  CATEGORY_LABEL_KEY,
  CONVERSION_ERROR_LABEL_KEY,
  UNIT_LABEL_KEY,
} from '@/features/shared/i18n/labels';
import {
  AppBar,
  Badge,
  Button,
  Chip,
  EmptyState,
  ListItem,
  OptionPickerSheet,
  QuantityInput,
  Screen,
  SelectField,
  Sheet,
  Text,
  TextField,
  useToast,
} from '@/ui/components';
import {useSideActionRailInsets} from '@/ui/components/SideActionRail';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useShoppingStore} from '../store/useShoppingStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

/** Długa nazwa w wierszu listy — skrót, żeby układ nie pękał. */
const ITEM_NAME_MAX_CHARS = 50;

const SOURCE_LABEL_KEY = {
  meal: 'shopping.source.meal',
  always_ready: 'shopping.source.always_ready',
  voice: 'shopping.source.voice',
} as const;

function truncateItemName(name: string): string {
  if (name.length <= ITEM_NAME_MAX_CHARS) {
    return name;
  }
  return `${name.slice(0, ITEM_NAME_MAX_CHARS)}…`;
}

export function ShoppingListDetailScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const {controlsSide} = useSideActionRailInsets();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.shoppingListDetail>>();
  const {listId} = route.params;
  const toast = useToast();

  const lists = useShoppingStore(state => state.lists);
  const setItems = useShoppingStore(state => state.setItems);
  const updateList = useShoppingStore(state => state.update);
  const removeList = useShoppingStore(state => state.remove);
  const products = useProductsStore(state => state.products);
  const meals = usePlannedMealsStore(state => state.meals);

  const list = useMemo(
    () => lists.find(candidate => candidate.id === listId),
    [listId, lists],
  );

  const planUpdatedAt = useMemo(() => {
    if (!list?.range) {
      return undefined;
    }
    const {from, to} = list.range;
    let latest: Date | undefined;
    for (const meal of meals) {
      if (meal.date < from || meal.date > to) {
        continue;
      }
      if (!latest || meal.updatedAt.getTime() > latest.getTime()) {
        latest = meal.updatedAt;
      }
    }
    return latest;
  }, [list?.range, meals]);

  const isStale = isShoppingListStale(list?.generatedAt, planUpdatedAt);

  const productsById = useMemo(
    () => new Map<Id, Product>(products.map(product => [product.id, product])),
    [products],
  );

  const [name, setName] = useState(list?.name ?? '');
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<Id | undefined>();
  const [pickerVisible, setPickerVisible] = useState(false);
  const [formProduct, setFormProduct] = useState<Product | undefined>();
  const [formFreeText, setFormFreeText] = useState('');
  const [formCategory, setFormCategory] = useState<ProductCategory>('other');
  const [formAmount, setFormAmount] = useState('');
  const [formUnit, setFormUnit] = useState<Unit>('g');
  const [formError, setFormError] = useState<string | undefined>();
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [contextItemId, setContextItemId] = useState<Id | undefined>();
  const [isRenaming, setIsRenaming] = useState(false);

  // Po utworzeniu listy wchodzimy na ekran, zanim dojdzie migawka z Firestore —
  // nazwę uzupełniamy, gdy dokument się pojawi, ale nie nadpisujemy edycji.
  useEffect(() => {
    if (name.length === 0 && list?.name) {
      setName(list.name);
    }
  }, [list?.name, name.length]);

  const sections = useMemo(() => {
    const items = list?.items ?? [];

    if (list?.grouping === 'by_meal') {
      const byMeal = new Map<string, ShoppingListItem[]>();

      for (const item of items) {
        const source = item.sources.find(
          candidate =>
            candidate.kind === 'meal' || candidate.kind === 'always_ready',
        );
        const key = source?.label ?? t('shopping.grouping.otherGroup');
        const bucket = byMeal.get(key);
        if (bucket) {
          bucket.push(item);
        } else {
          byMeal.set(key, [item]);
        }
      }

      return [...byMeal.entries()]
        .sort((left, right) => left[0].localeCompare(right[0], 'pl'))
        .map(([title, data]) => ({title, data: sortByCategory(data)}));
    }

    const byCategory = new Map<ProductCategory, ShoppingListItem[]>();
    for (const item of items) {
      const bucket = byCategory.get(item.category);
      if (bucket) {
        bucket.push(item);
      } else {
        byCategory.set(item.category, [item]);
      }
    }

    return PRODUCT_CATEGORIES.filter(category => byCategory.has(category)).map(
      category => ({
        title: t(CATEGORY_LABEL_KEY[category]),
        data: sortByCategory(byCategory.get(category) ?? []),
      }),
    );
  }, [list?.grouping, list?.items, t]);

  const catalogSuggestions = useMemo(() => {
    const query = formFreeText.trim();
    if (query.length === 0 || formProduct !== undefined) {
      return [];
    }

    const catalog = products.filter(product => !product.isArchived);
    return matchByName(query, catalog, product => [
      product.name,
      ...product.aliases,
    ])
      .map(match => match.item)
      .slice(0, 8);
  }, [formFreeText, formProduct, products]);

  const openAddSheet = useCallback(() => {
    setFormProduct(undefined);
    setFormFreeText('');
    setFormCategory('other');
    setFormAmount('');
    setFormUnit('g');
    setFormError(undefined);
    setIsAdding(true);
  }, []);

  useRegisterSideRailActions(
    () => [
      {
        id: 'addItem',
        icon: Plus,
        accessibilityLabel: t('shopping.detail.action.addItem'),
        onPress: openAddSheet,
      },
    ],
    [openAddSheet, t],
  );

  if (!list) {
    return (
      <Screen scrollable>
        <AppBar
          title={t('shopping.detail.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
        />
        <Text variant="body" color="textSecondary">
          {t('shopping.detail.missing')}
        </Text>
      </Screen>
    );
  }

  const labelOf = (item: ShoppingListItem): string =>
    item.productId
      ? productsById.get(item.productId)?.name ?? item.freeText ?? ''
      : item.freeText ?? '';

  const persist = async (items: readonly ShoppingListItem[]) => {
    const done = await setItems(list.id, items);
    if (!done) {
      toast.show({message: t('shopping.detail.error.save'), tone: 'danger'});
    }
  };

  const checkedCount = list.items.filter(item => item.isChecked).length;

  const toggleChecked = (item: ShoppingListItem) =>
    void persist(
      list.items.map(candidate =>
        candidate.id === item.id
          ? {...candidate, isChecked: !candidate.isChecked}
          : candidate,
      ),
    );

  const setGrouping = (grouping: ShoppingGrouping) =>
    void updateList(list.id, {
      name: list.name,
      status: list.status,
      range: list.range,
      grouping,
      items: list.items,
      generatedAt: list.generatedAt,
    });

  const saveName = () => {
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      setName(list.name);
      return;
    }
    if (trimmed === list.name) {
      return;
    }
    void updateList(list.id, {
      name: trimmed,
      status: list.status,
      range: list.range,
      grouping: list.grouping,
      items: list.items,
      generatedAt: list.generatedAt,
    });
  };

  const finishRenaming = () => {
    saveName();
    setIsRenaming(false);
  };

  const openEditSheet = (item: ShoppingListItem) => {
    setEditingId(item.id);
    setFormProduct(
      item.productId ? productsById.get(item.productId) : undefined,
    );
    setFormFreeText(item.freeText ?? '');
    setFormCategory(item.category);
    setFormAmount(String(item.quantity.amount).replace('.', ','));
    setFormUnit(item.quantity.unit);
    setFormError(undefined);
  };

  const closeSheets = () => {
    setIsAdding(false);
    setEditingId(undefined);
    setCategoryPickerOpen(false);
  };

  const closeContextMenu = () => setContextItemId(undefined);

  const selectFormProduct = (product: Product) => {
    setFormProduct(product);
    setFormFreeText('');
    setFormCategory(product.category);
    setFormUnit(product.defaultUnit === 'package' ? 'g' : product.defaultUnit);
  };

  /**
   * Pozycja tekstowa nie ma produktu, więc nie ma też `canonical` do porównań —
   * zapisujemy zero w sztukach i oznaczamy ją na liście, żeby przy zamykaniu
   * zakupów było jasne, dlaczego nie wejdzie do spiżarni.
   */
  const buildItem = (base?: ShoppingListItem): ShoppingListItem | string => {
    const amount = parseDecimal(formAmount);
    if (amount === undefined || amount <= 0) {
      return t('shopping.detail.error.amount');
    }

    const freeText = formFreeText.trim();
    if (!formProduct && freeText.length === 0) {
      return t('shopping.detail.error.item');
    }

    const quantity = {amount, unit: formUnit};

    if (!formProduct) {
      return {
        id: base?.id ?? createLocalId('item'),
        freeText,
        quantity,
        canonical: {amount: 0, unit: 'piece' as const},
        category: formCategory,
        sources: base?.sources ?? [{kind: 'manual' as const, quantity}],
        isChecked: base?.isChecked ?? false,
      };
    }

    const canonical = toCanonical(quantity, formProduct.measurement);
    if (!canonical.ok) {
      return t(CONVERSION_ERROR_LABEL_KEY[canonical.error]);
    }

    return {
      id: base?.id ?? createLocalId('item'),
      productId: formProduct.id,
      quantity,
      canonical: canonical.value,
      category: formProduct.category,
      sources: base?.sources ?? [{kind: 'manual' as const, quantity}],
      isChecked: base?.isChecked ?? false,
    };
  };

  const submitAdd = async () => {
    const built = buildItem();
    if (typeof built === 'string') {
      setFormError(built);
      return;
    }
    closeSheets();
    await persist([...list.items, built]);
  };

  const submitEdit = async () => {
    const base = list.items.find(item => item.id === editingId);
    if (!base) {
      closeSheets();
      return;
    }

    const built = buildItem(base);
    if (typeof built === 'string') {
      setFormError(built);
      return;
    }
    closeSheets();
    await persist(
      list.items.map(item => (item.id === base.id ? built : item)),
    );
  };

  const removeItem = async (itemId: Id) => {
    closeSheets();
    closeContextMenu();
    await persist(list.items.filter(item => item.id !== itemId));
  };

  const deleteList = async () => {
    const done = await removeList(list.id);
    if (!done) {
      toast.show({message: t('shopping.detail.error.save'), tone: 'danger'});
      return;
    }
    navigation.goBack();
  };

  const renderItem = ({item}: {item: ShoppingListItem}) => {
    const inCatalog = item.productId !== undefined;
    const showCategoryIcon = item.category !== 'other';
    const CategoryIcon = CATEGORY_ICON[item.category];
    const fullName = labelOf(item);
    const checkedBackground = theme.isDark
      ? 'rgba(132, 192, 151, 0.18)'
      : 'rgba(63, 125, 82, 0.15)';

    return (
      <Pressable
        onPress={() => toggleChecked(item)}
        onLongPress={() => setContextItemId(item.id)}
        delayLongPress={350}
        accessibilityRole="checkbox"
        accessibilityState={{checked: item.isChecked}}
        accessibilityLabel={fullName}
        accessibilityHint={t('shopping.detail.contextMenu.hint')}
        style={{
          flexDirection: controlsSide === 'left' ? 'row' : 'row-reverse',
          alignItems: 'center',
          gap: theme.spacing.sm,
          paddingVertical: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
          minHeight: minTouchSize,
          backgroundColor: item.isChecked ? checkedBackground : 'transparent',
        }}>
        <View
          style={{
            flexDirection: controlsSide === 'left' ? 'row' : 'row-reverse',
            alignItems: 'center',
            gap: theme.spacing.xs,
          }}>
          {showCategoryIcon ? (
            <CategoryIcon size={20} color={theme.colors.primary} />
          ) : null}
          <View
            accessible
            accessibilityLabel={
              inCatalog
                ? t('shopping.detail.inCatalog')
                : t('shopping.detail.notInCatalog')
            }>
            <Save
              size={18}
              color={
                inCatalog ? theme.colors.success : theme.colors.textDisabled
              }
            />
          </View>
        </View>

        <View style={{flex: 1, gap: 2}}>
          <Text variant="bodyStrong" color="textPrimary">
            {truncateItemName(fullName)}
          </Text>
          <Text variant="caption" color="textSecondary">
            {formatQuantity(
              item.quantity,
              t(UNIT_LABEL_KEY[item.quantity.unit]),
            )}
          </Text>
          {item.sources
            .filter(source => source.kind !== 'manual')
            .map((source, index) => (
              <Text
                key={`${source.kind}-${source.refId ?? index}`}
                variant="caption"
                color="textSecondary">
                {source.kind === 'voice'
                  ? t(SOURCE_LABEL_KEY.voice)
                  : t(SOURCE_LABEL_KEY[source.kind], {
                      name: source.label ?? '',
                    })}
              </Text>
            ))}
          {item.substitution?.suggestedName ? (
            <Badge
              label={t('shopping.detail.substitution', {
                name: item.substitution.suggestedName,
              })}
              tone="info"
            />
          ) : null}
        </View>

        <Pressable
          onPress={() => openEditSheet(item)}
          accessibilityRole="button"
          accessibilityLabel={t('common.action.edit')}
          style={{
            width: minTouchSize,
            height: minTouchSize,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Pencil size={20} color={theme.colors.textSecondary} />
        </Pressable>
      </Pressable>
    );
  };

  const hasFreeTextItems = list.items.some(
    item => item.productId === undefined,
  );

  const FormCategoryIcon = CATEGORY_ICON[formCategory];
  const contextItem = list.items.find(item => item.id === contextItemId);

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.md,
          gap: theme.spacing.sm,
        }}>
        <AppBar
          title={name.length > 0 ? name : t('shopping.detail.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
          trailing={
            <Pressable
              onPress={() => {
                if (isRenaming) {
                  finishRenaming();
                } else {
                  setIsRenaming(true);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={t('shopping.detail.name.label')}
              style={{
                width: minTouchSize,
                height: minTouchSize,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Pencil size={20} color={theme.colors.textSecondary} />
            </Pressable>
          }
        />

        {isRenaming ? (
          <TextField
            accessibilityLabel={t('shopping.detail.name.label')}
            placeholder={t('shopping.detail.name.label')}
            value={name}
            onChangeText={setName}
            onBlur={finishRenaming}
            onSubmitEditing={finishRenaming}
            autoFocus
            returnKeyType="done"
          />
        ) : null}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            flexWrap: 'wrap',
          }}>
          <Chip
            label={t('shopping.grouping.by_category')}
            selected={list.grouping === 'by_category'}
            onPress={() => setGrouping('by_category')}
          />
          <Chip
            label={t('shopping.grouping.by_meal')}
            selected={list.grouping === 'by_meal'}
            onPress={() => setGrouping('by_meal')}
          />
          <Text variant="caption" color="textSecondary">
            {t('shopping.detail.checkedCount', {
              checked: checkedCount,
              total: list.items.length,
            })}
          </Text>
        </View>

        {isStale ? (
          <View style={{gap: theme.spacing.sm}}>
            <Text variant="caption" color="warning">
              {t('shopping.detail.staleBanner')}
            </Text>
            {list.range ? (
              <Button
                label={t('shopping.detail.action.regenerate')}
                variant="secondary"
                onPress={() =>
                  navigation.navigate(Routes.shoppingFromPlan, {
                    from: list.range?.from,
                    to: list.range?.to,
                    listId: list.id,
                  })
                }
              />
            ) : null}
          </View>
        ) : null}

        {list.range && list.generatedAt && !isStale ? (
          <Button
            label={t('shopping.detail.action.regenerate')}
            variant="ghost"
            onPress={() =>
              navigation.navigate(Routes.shoppingFromPlan, {
                from: list.range?.from,
                to: list.range?.to,
                listId: list.id,
              })
            }
          />
        ) : null}
      </View>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({section}) => (
          <View
            style={{
              paddingHorizontal: theme.spacing.lg,
              paddingTop: theme.spacing.lg,
              paddingBottom: theme.spacing.xs,
            }}>
            <Text variant="caption" color="textSecondary">
              {section.title}
            </Text>
          </View>
        )}
        contentContainerStyle={
          list.items.length === 0 ? {flexGrow: 1} : undefined
        }
        ListEmptyComponent={
          <EmptyState
            title={t('shopping.detail.empty.title')}
            description={t('shopping.detail.empty.description')}
            actionLabel={t('shopping.detail.action.addItem')}
            onAction={openAddSheet}
          />
        }
        ListFooterComponent={
          <View style={{padding: theme.spacing.lg, gap: theme.spacing.sm}}>
            {list.items.length > 0 && list.status !== 'done' ? (
              <Button
                label={t('shopping.detail.action.finish')}
                onPress={() =>
                  navigation.navigate(Routes.shoppingFinish, {listId: list.id})
                }
              />
            ) : null}

            {checkedCount > 0 ? (
              <Button
                label={t('shopping.detail.action.uncheckAll')}
                variant="ghost"
                onPress={() =>
                  void persist(
                    list.items.map(item => ({...item, isChecked: false})),
                  )
                }
              />
            ) : null}

            <Button
              label={t('shopping.detail.action.delete')}
              variant="ghost"
              onPress={() => void deleteList()}
            />

            {hasFreeTextItems ? (
              <Text variant="caption" color="info">
                {t('shopping.detail.freeTextHint')}
              </Text>
            ) : null}
          </View>
        }
      />

      <Sheet
        visible={
          (isAdding || editingId !== undefined) &&
          !pickerVisible &&
          !categoryPickerOpen
        }
        title={
          editingId === undefined
            ? t('shopping.detail.addItem.title')
            : t('common.action.edit')
        }
        onClose={closeSheets}
        closeAccessibilityLabel={t('common.action.cancel')}>
        <View style={{gap: theme.spacing.md}}>
          <Text variant="caption" color="textSecondary">
            {t('shopping.detail.addItem.selected')}
          </Text>
          <Text variant="bodyStrong">
            {formProduct?.name ?? t('recipes.detail.freeText')}
          </Text>

          <Button
            label={t('shopping.detail.addItem.fromCatalog')}
            variant="secondary"
            onPress={() => setPickerVisible(true)}
          />

          {formProduct === undefined ? (
            <>
              {catalogSuggestions.length > 0 ? (
                <View>
                  <Text variant="caption" color="textSecondary">
                    {t('shopping.detail.addItem.suggestions')}
                  </Text>
                  {catalogSuggestions.map(product => {
                    const Icon = CATEGORY_ICON[product.category];
                    return (
                      <ListItem
                        key={product.id}
                        title={product.name}
                        subtitle={[
                          product.brand,
                          t(CATEGORY_LABEL_KEY[product.category]),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        leading={
                          <Icon size={22} color={theme.colors.primary} />
                        }
                        onPress={() => selectFormProduct(product)}
                      />
                    );
                  })}
                </View>
              ) : null}
              <TextField
                label={t('shopping.detail.addItem.freeText')}
                placeholder={t('shopping.detail.addItem.freeTextPlaceholder')}
                value={formFreeText}
                onChangeText={setFormFreeText}
                autoCorrect={false}
              />
              <SelectField
                label={t('products.form.category.label')}
                value={t(CATEGORY_LABEL_KEY[formCategory])}
                placeholder={t('common.field.select')}
                leading={
                  <FormCategoryIcon size={20} color={theme.colors.primary} />
                }
                onPress={() => setCategoryPickerOpen(true)}
              />
            </>
          ) : null}

          <QuantityInput
            label={t('pantry.addItem.quantity.label')}
            placeholder={t('pantry.addItem.quantity.placeholder')}
            amount={formAmount}
            onAmountChange={setFormAmount}
            unit={formUnit}
            onUnitChange={setFormUnit}
            units={ALL_UNITS}
            unitLabel={unit => t(UNIT_LABEL_KEY[unit])}
            unitsLabel={t('pantry.addItem.quantity.unit')}
          />

          {formError ? (
            <Text variant="caption" color="danger">
              {formError}
            </Text>
          ) : null}

          <Button
            label={t('common.action.save')}
            onPress={() =>
              void (editingId === undefined ? submitAdd() : submitEdit())
            }
          />

          {editingId !== undefined ? (
            <Button
              label={t('shopping.detail.action.removeItem')}
              variant="ghost"
              onPress={() => void removeItem(editingId)}
            />
          ) : null}
        </View>
      </Sheet>

      <Sheet
        visible={contextItem !== undefined}
        title={
          contextItem
            ? truncateItemName(labelOf(contextItem))
            : t('shopping.detail.contextMenu.title')
        }
        onClose={closeContextMenu}
        closeAccessibilityLabel={t('common.action.cancel')}>
        {contextItem ? (
          <View>
            <ListItem
              title={t('shopping.detail.action.aiSubstitute')}
              onPress={() => {
                const item = contextItem;
                closeContextMenu();
                navigation.navigate(Routes.aiSubstitute, {
                  missingName: labelOf(item),
                  amount: item.quantity.amount,
                  unit: item.quantity.unit,
                  shoppingListId: list.id,
                  shoppingItemId: item.id,
                });
              }}
            />
            <ListItem
              title={t('common.action.delete')}
              onPress={() => void removeItem(contextItem.id)}
            />
          </View>
        ) : null}
      </Sheet>

      <OptionPickerSheet
        visible={categoryPickerOpen}
        title={t('products.form.category.label')}
        selectedValue={formCategory}
        options={PRODUCT_CATEGORIES.map(candidate => {
          const Icon = CATEGORY_ICON[candidate];
          return {
            value: candidate,
            label: t(CATEGORY_LABEL_KEY[candidate]),
            leading: <Icon size={22} color={theme.colors.primary} />,
          };
        })}
        onSelect={value => setFormCategory(value as ProductCategory)}
        onClose={() => setCategoryPickerOpen(false)}
      />

      <ProductPickerSheet
        visible={pickerVisible}
        title={t('products.picker.title')}
        onClose={() => setPickerVisible(false)}
        onSelect={selectFormProduct}
      />
    </Screen>
  );
}
