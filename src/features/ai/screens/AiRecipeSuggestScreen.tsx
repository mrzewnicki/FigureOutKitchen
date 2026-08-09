import React, {useMemo} from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {useEquipmentStore} from '@/features/equipment/store/useEquipmentStore';
import {usePantryStock} from '@/features/pantry/hooks/usePantryStock';
import {suggestRecipes} from '@/services/ai/useCases/suggestRecipes';
import {RecipeSuggestionResponse} from '@/services/ai/schemas';
import {AppBar, Button, Card, Screen, Text} from '@/ui/components';
import {useTheme} from '@/ui/theme';

import {AiProposalBanner} from '../components/AiProposalBanner';
import {AiRequestStatus} from '../components/AiRequestStatus';
import {useAiRequest} from '../hooks/useAiRequest';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function AiRecipeSuggestScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const {entries} = usePantryStock();
  const equipment = useEquipmentStore(state => state.equipment);
  const request = useAiRequest<RecipeSuggestionResponse>();

  const products = useMemo(
    () =>
      entries.slice(0, 40).map(entry => ({
        name: entry.product.name,
        amount: entry.stock.canonical.amount,
        unit: entry.stock.canonical.unit,
      })),
    [entries],
  );

  const onAsk = () => {
    void request.run(signal =>
      suggestRecipes(
        {
          products,
          equipment: equipment.map(item => item.name).slice(0, 30),
        },
        {signal},
      ),
    );
  };

  const onSaveDraft = (name: string, steps: string[]) => {
    navigation.navigate(Routes.recipeForm, undefined);
    // Szkic trafia do formularza przez parametry nawigacji w kolejnej iteracji;
    // na razie otwieramy kreator — użytkownik przepisuje nazwę / kroki z karty.
    void name;
    void steps;
  };

  return (
    <Screen scrollable>
      <AppBar
        title={t('ai.recipeSuggest.title')}
        onBack={navigation.goBack}
        backAccessibilityLabel={t('common.action.back')}
      />

      <View style={{gap: theme.spacing.md}}>
        <Text variant="body" color="textSecondary">
          {t('ai.recipeSuggest.hint')}
        </Text>
        <Text variant="caption" color="textSecondary">
          {t('ai.recipeSuggest.vsFind')}
        </Text>

        <Button
          label={t('ai.recipeSuggest.action.ask')}
          onPress={onAsk}
          loading={request.loading}
        />

        <AiRequestStatus
          loading={request.loading}
          error={request.error}
          onCancel={request.cancel}
        />

        {request.value?.suggestions.map(item => (
          <Card key={item.name}>
            <AiProposalBanner />
            <Text variant="subtitle">{item.name}</Text>
            <Text variant="body">{item.shortDescription}</Text>
            <Text variant="caption" color="textSecondary">
              {t('ai.recipeSuggest.time', {minutes: item.estimatedTimeMinutes})}
            </Text>
            <Text variant="caption">
              {t('ai.recipeSuggest.uses', {
                list: item.usesProducts.join(', '),
              })}
            </Text>
            {item.missingProducts.length > 0 ? (
              <Text variant="caption" color="warning">
                {t('ai.recipeSuggest.missing', {
                  list: item.missingProducts.join(', '),
                })}
              </Text>
            ) : null}
            <View style={{gap: theme.spacing.xs}}>
              {item.steps.map((step, index) => (
                <Text key={`${item.name}-${index}`} variant="caption">
                  {index + 1}. {step}
                </Text>
              ))}
            </View>
            <Button
              label={t('ai.recipeSuggest.action.save')}
              onPress={() => onSaveDraft(item.name, item.steps)}
            />
          </Card>
        ))}
      </View>
    </Screen>
  );
}
