import React, {useState} from 'react';
import {FlatList, Pressable, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Plus} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {ShoppingList, ShoppingListStatus} from '@/domain/types';
import {formatDate} from '@/features/shared/format/date';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {
  AppBar,
  Badge,
  Button,
  EmptyState,
  ListItem,
  Screen,
  SkeletonList,
  Text,
  useToast,
} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useShoppingStore} from '../store/useShoppingStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

const STATUS_LABEL_KEY = {
  draft: 'shopping.status.draft',
  shopping: 'shopping.status.shopping',
  done: 'shopping.status.done',
} as const satisfies Record<ShoppingListStatus, string>;

const STATUS_TONE = {
  draft: 'neutral',
  shopping: 'info',
  done: 'success',
} as const;

export function ShoppingListsScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();

  const lists = useShoppingStore(state => state.lists);
  const status = useShoppingStore(state => state.status);
  const hasError = useShoppingStore(state => state.hasError);
  const createList = useShoppingStore(state => state.create);
  const grouping = useSettingsStore(state => state.settings.shoppingGrouping);

  const [isCreating, setIsCreating] = useState(false);

  const createEmptyList = async () => {
    if (isCreating) {
      return;
    }
    setIsCreating(true);
    const id = await createList({
      name: t('shopping.lists.defaultName', {date: formatDate(new Date())}),
      status: 'draft',
      grouping,
      items: [],
    });
    setIsCreating(false);

    if (id === undefined) {
      toast.show({message: t('shopping.detail.error.save'), tone: 'danger'});
      return;
    }

    navigation.navigate(Routes.shoppingListDetail, {listId: id});
  };

  const renderList = ({item}: {item: ShoppingList}) => (
    <ListItem
      title={item.name}
      subtitle={t('shopping.lists.itemCount', {count: item.items.length})}
      onPress={() =>
        navigation.navigate(Routes.shoppingListDetail, {listId: item.id})
      }
      trailing={
        <Badge
          label={t(STATUS_LABEL_KEY[item.status])}
          tone={STATUS_TONE[item.status]}
        />
      }
    />
  );

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
          gap: theme.spacing.md,
        }}>
        <AppBar
          title={t('shopping.lists.title')}
          trailing={
            <Pressable
              onPress={() => void createEmptyList()}
              accessibilityRole="button"
              accessibilityLabel={t('shopping.lists.action.add')}
              style={{
                width: minTouchSize,
                height: minTouchSize,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Plus size={24} color={theme.colors.primary} />
            </Pressable>
          }
        />

        <Button
          label={t('shopping.lists.action.fromRecipes')}
          variant="secondary"
          onPress={() => navigation.navigate(Routes.shoppingFromRecipes)}
        />
        <Button
          label={t('shopping.lists.action.fromPlan')}
          variant="secondary"
          onPress={() => navigation.navigate(Routes.shoppingFromPlan)}
        />

        {hasError ? (
          <Text variant="caption" color="danger">
            {t('shopping.lists.error')}
          </Text>
        ) : null}
      </View>

      {status === 'loading' && lists.length === 0 ? (
        <View style={{padding: theme.spacing.lg}}>
          <SkeletonList count={4} />
        </View>
      ) : (
        <FlatList
          data={lists}
          keyExtractor={list => list.id}
          renderItem={renderList}
          contentContainerStyle={
            lists.length === 0 ? {flexGrow: 1} : {paddingTop: theme.spacing.md}
          }
          ListEmptyComponent={
            <EmptyState
              title={t('shopping.lists.empty.title')}
              description={t('shopping.lists.empty.description')}
              actionLabel={t('shopping.lists.action.add')}
              onAction={() => void createEmptyList()}
            />
          }
        />
      )}
    </Screen>
  );
}
