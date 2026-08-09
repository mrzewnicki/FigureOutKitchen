import React from 'react';
import {Image, Pressable, ScrollView, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Id} from '@/domain/types';
import {Button, Skeleton, Text} from '@/ui/components';
import {minTouchSize, useTheme} from '@/ui/theme';

import {useRecipePhotos} from '../hooks/useRecipePhotos';

const THUMBNAIL_SIZE = 120;

export interface RecipePhotoGalleryProps {
  recipeId: Id;
  paths: readonly string[];
}

/**
 * Galeria zdjęć przepisu. Miniatury są kwadratowe i przewijane w poziomie —
 * zdjęcie jest dodatkiem do przepisu, nie ma zabierać całego ekranu
 * (docs/07-ui-ux.md).
 */
export function RecipePhotoGallery({recipeId, paths}: RecipePhotoGalleryProps) {
  const {t} = useTranslation();
  const theme = useTheme();
  const {photos, busy, error, add, remove} = useRecipePhotos({recipeId, paths});

  return (
    <View style={{gap: theme.spacing.sm}}>
      <Text variant="subtitle">{t('recipes.detail.photosTitle')}</Text>

      {photos.length === 0 ? (
        <Text variant="caption" color="textSecondary">
          {t('recipes.photos.empty')}
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{gap: theme.spacing.sm}}>
          {photos.map((photo, index) => (
            <View key={photo.path} style={{gap: theme.spacing.xs}}>
              {photo.url ? (
                <Image
                  source={{uri: photo.url}}
                  accessibilityRole="image"
                  accessibilityLabel={t('recipes.photos.imageLabel', {
                    number: index + 1,
                  })}
                  style={{
                    width: THUMBNAIL_SIZE,
                    height: THUMBNAIL_SIZE,
                    borderRadius: theme.radius.md,
                    backgroundColor: theme.colors.surfaceVariant,
                  }}
                  resizeMode="cover"
                />
              ) : (
                <Skeleton
                  width={THUMBNAIL_SIZE}
                  height={THUMBNAIL_SIZE}
                  radius={theme.radius.md}
                />
              )}

              <Pressable
                onPress={() => void remove(photo.path)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t('recipes.photos.action.remove', {
                  number: index + 1,
                })}
                accessibilityState={{disabled: busy}}
                style={{
                  minHeight: minTouchSize,
                  justifyContent: 'center',
                  alignItems: 'center',
                  opacity: busy ? 0.5 : 1,
                }}>
                <Text variant="caption" color="danger">
                  {t('common.action.delete')}
                </Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={{flexDirection: 'row', gap: theme.spacing.sm}}>
        <Button
          label={t('recipes.photos.action.fromLibrary')}
          variant="secondary"
          fullWidth={false}
          loading={busy}
          onPress={() => void add('library')}
          style={{flex: 1}}
        />
        <Button
          label={t('recipes.photos.action.fromCamera')}
          variant="secondary"
          fullWidth={false}
          disabled={busy}
          onPress={() => void add('camera')}
          style={{flex: 1}}
        />
      </View>

      {error ? (
        <Text variant="caption" color="danger">
          {t(PHOTO_ERROR_LABEL_KEY[error])}
        </Text>
      ) : null}
    </View>
  );
}

const PHOTO_ERROR_LABEL_KEY = {
  pick: 'recipes.photos.error.pick',
  denied: 'recipes.photos.error.denied',
  tooLarge: 'recipes.photos.error.tooLarge',
  upload: 'recipes.photos.error.upload',
  delete: 'recipes.photos.error.delete',
} as const;
