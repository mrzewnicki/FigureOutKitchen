import React, {useMemo} from 'react';
import {View} from 'react-native';
import {useNavigation, useRoute} from '@react-navigation/native';
import type {RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';
import {findSubstitute} from '@/services/ai/useCases/findSubstitute';
import {SubstituteResponse} from '@/services/ai/schemas';
import {AppBar, Button, Card, Screen, Text, useToast} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {AiProposalBanner} from '../components/AiProposalBanner';
import {AiRequestStatus} from '../components/AiRequestStatus';
import {useAiRequest} from '../hooks/useAiRequest';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function AiSubstituteScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const route =
    useRoute<RouteProp<AppStackParamList, typeof Routes.aiSubstitute>>();
  const toast = useToast();

  const products = useProductsStore(state => state.products);
  const items = useInventoryStore(state => state.items);
  const lists = useShoppingStore(state => state.lists);
  const setItems = useShoppingStore(state => state.setItems);

  const availableProducts = useMemo(() => {
    const names = new Set<string>();
    for (const item of items) {
      const product = products.find(candidate => candidate.id === item.productId);
      if (product && !product.isArchived) {
        names.add(product.name);
      }
    }
    return [...names].slice(0, 50);
  }, [items, products]);

  const request = useAiRequest<SubstituteResponse>();
  const missingName = route.params?.missingName ?? '';

  const onAsk = () => {
    void request.run(signal =>
      findSubstitute(
        {
          missingIngredient: {
            name: missingName,
            amount: route.params?.amount ?? 1,
            unit: route.params?.unit ?? 'g',
          },
          recipeContext: route.params?.recipeName
            ? {name: route.params.recipeName}
            : undefined,
          availableProducts,
        },
        {signal},
      ),
    );
  };

  const onAccept = async (suggestedName: string) => {
    const listId = route.params?.shoppingListId;
    const itemId = route.params?.shoppingItemId;
    if (!listId || !itemId) {
      toast.show({message: t('ai.substitute.acceptedLocal'), tone: 'success'});
      navigation.goBack();
      return;
    }

    const list = lists.find(candidate => candidate.id === listId);
    if (!list) {
      return;
    }

    const next = list.items.map(item =>
      item.id === itemId
        ? {
            ...item,
            substitution: {
              suggestedName,
              acceptedProductId: products.find(
                product =>
                  product.name.toLowerCase() === suggestedName.toLowerCase(),
              )?.id,
            },
          }
        : item,
    );

    const saved = await setItems(listId, next);
    if (!saved) {
      toast.show({message: t('ai.substitute.saveError'), tone: 'danger'});
      return;
    }
    toast.show({message: t('ai.substitute.accepted'), tone: 'success'});
    navigation.goBack();
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('ai.substitute.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="body" color="textSecondary">
          {t('ai.substitute.hint', {name: missingName})}
        </Text>

        <Button
          label={t('ai.substitute.action.ask')}
          onPress={onAsk}
          loading={request.loading}
        />

        <AiRequestStatus
          loading={request.loading}
          error={request.error}
          onCancel={request.cancel}
        />

        {request.value?.substitutes.map(item => (
          <Card key={item.name}>
            <AiProposalBanner />
            <Text variant="subtitle">{item.name}</Text>
            <Text variant="caption" color="textSecondary">
              {t('ai.substitute.ratio', {ratio: item.ratio})}
            </Text>
            <Text variant="body">{item.reason}</Text>
            {item.caution ? (
              <Text variant="caption" color="warning">
                {item.caution}
              </Text>
            ) : null}
            {item.availableInPantry ? (
              <Text variant="caption" color="success">
                {t('ai.substitute.inPantry')}
              </Text>
            ) : null}
            <Button
              label={t('ai.substitute.action.accept')}
              onPress={() => {
                void onAccept(item.name);
              }}
            />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
