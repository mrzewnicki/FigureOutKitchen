import React, {useMemo, useState} from 'react';
import {Pressable, SectionList, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useTranslation} from 'react-i18next';
import {Plus} from 'lucide-react-native';

import {Routes} from '@/app/navigation/routes';
import type {AppStackParamList} from '@/app/navigation/types';
import {DEFAULT_EQUIPMENT} from '@/domain/equipment/defaultEquipment';
import {normalize} from '@/domain/search/normalize';
import {
  Equipment,
  EquipmentCategory,
  EquipmentDraft,
  EQUIPMENT_CATEGORIES,
} from '@/domain/types';
import {
  DEFAULT_EQUIPMENT_LABEL_KEY,
  EQUIPMENT_CATEGORY_LABEL_KEY,
} from '@/features/shared/i18n/labels';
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

import {useEquipmentStore} from '../store/useEquipmentStore';

type Navigation = NativeStackNavigationProp<AppStackParamList>;

export function EquipmentListScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const navigation = useNavigation<Navigation>();
  const toast = useToast();

  const equipment = useEquipmentStore(state => state.equipment);
  const status = useEquipmentStore(state => state.status);
  const hasError = useEquipmentStore(state => state.hasError);
  const setAvailable = useEquipmentStore(state => state.setAvailable);
  const createMany = useEquipmentStore(state => state.createMany);

  const [isAddingSet, setIsAddingSet] = useState(false);

  const sections = useMemo(() => {
    return EQUIPMENT_CATEGORIES.map(category => ({
      category,
      title: t(EQUIPMENT_CATEGORY_LABEL_KEY[category]),
      data: equipment
        .filter(item => item.category === category)
        .sort((left, right) => left.name.localeCompare(right.name, 'pl')),
    })).filter(section => section.data.length > 0);
  }, [equipment, t]);

  /**
   * Zestaw startowy dopisujemy tylko w brakującej części — powtórne naciśnięcie
   * nie ma duplikować sprzętu, który użytkownik już ma (albo już usunął i dodał
   * pod inną nazwą).
   */
  const missingDefaults = useMemo(() => {
    const present = new Set(equipment.map(item => item.nameNormalized));

    return DEFAULT_EQUIPMENT.filter(entry => {
      const labelKey = DEFAULT_EQUIPMENT_LABEL_KEY[
        entry.key as keyof typeof DEFAULT_EQUIPMENT_LABEL_KEY
      ];
      return labelKey !== undefined && !present.has(normalize(t(labelKey)));
    });
  }, [equipment, t]);

  const addStarterSet = async () => {
    const drafts: EquipmentDraft[] = missingDefaults.map(entry => ({
      name: t(
        DEFAULT_EQUIPMENT_LABEL_KEY[
          entry.key as keyof typeof DEFAULT_EQUIPMENT_LABEL_KEY
        ],
      ),
      category: entry.category,
      isAvailable: true,
    }));

    setIsAddingSet(true);
    const done = await createMany(drafts);
    setIsAddingSet(false);

    if (!done) {
      toast.show({message: t('equipment.form.error.save'), tone: 'danger'});
    }
  };

  const toggleAvailability = async (item: Equipment) => {
    const done = await setAvailable(item.id, !item.isAvailable);
    if (!done) {
      toast.show({message: t('equipment.form.error.save'), tone: 'danger'});
    }
  };

  const renderItem = ({item}: {item: Equipment}) => (
    <ListItem
      title={item.name}
      subtitle={item.note}
      onPress={() =>
        navigation.navigate(Routes.equipmentForm, {equipmentId: item.id})
      }
      trailing={
        <Pressable
          onPress={() => void toggleAvailability(item)}
          accessibilityRole="switch"
          accessibilityState={{checked: item.isAvailable}}
          accessibilityLabel={
            item.isAvailable
              ? t('equipment.availability.available')
              : t('equipment.availability.unavailable')
          }
          style={{
            minHeight: minTouchSize,
            justifyContent: 'center',
          }}>
          <Badge
            label={
              item.isAvailable
                ? t('equipment.availability.available')
                : t('equipment.availability.unavailable')
            }
            tone={item.isAvailable ? 'success' : 'neutral'}
          />
        </Pressable>
      }
    />
  );

  const renderSectionHeader = ({
    section,
  }: {
    section: {category: EquipmentCategory; title: string};
  }) => (
    <View
      style={{
        paddingHorizontal: theme.spacing.lg,
        paddingTop: theme.spacing.lg,
        paddingBottom: theme.spacing.xs,
        backgroundColor: theme.colors.background,
      }}>
      <Text variant="caption" color="textSecondary">
        {section.title}
      </Text>
    </View>
  );

  return (
    <Screen padded={false}>
      <View
        style={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
        }}>
        <AppBar
          title={t('equipment.list.title')}
          onBack={navigation.goBack}
          backAccessibilityLabel={t('common.action.back')}
          trailing={
            <Pressable
              onPress={() => navigation.navigate(Routes.equipmentForm)}
              accessibilityRole="button"
              accessibilityLabel={t('equipment.list.action.add')}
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

        {hasError ? (
          <Text variant="caption" color="danger">
            {t('equipment.list.error')}
          </Text>
        ) : null}
      </View>

      {status === 'loading' && equipment.length === 0 ? (
        <View style={{padding: theme.spacing.lg}}>
          <SkeletonList count={6} />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          renderSectionHeader={renderSectionHeader}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={
            sections.length === 0 ? {flexGrow: 1} : undefined
          }
          ListEmptyComponent={
            <EmptyState
              title={t('equipment.list.empty.title')}
              description={t('equipment.list.empty.description')}
              actionLabel={t('equipment.list.action.starterSet')}
              onAction={() => void addStarterSet()}
            />
          }
          ListFooterComponent={
            <View
              style={{
                padding: theme.spacing.lg,
                gap: theme.spacing.sm,
              }}>
              {missingDefaults.length > 0 && equipment.length > 0 ? (
                <>
                  <Button
                    label={t('equipment.list.action.starterSet')}
                    variant="secondary"
                    loading={isAddingSet}
                    onPress={() => void addStarterSet()}
                  />
                  <Text variant="caption" color="textSecondary">
                    {t('equipment.list.starterSetHint')}
                  </Text>
                </>
              ) : null}

              {equipment.length > 0 ? (
                <Text variant="caption" color="textSecondary">
                  {t('equipment.list.availabilityHint')}
                </Text>
              ) : null}
            </View>
          }
        />
      )}
    </Screen>
  );
}
