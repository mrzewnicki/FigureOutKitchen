import {PermissionsAndroid, Platform} from 'react-native';
import {
  Asset,
  launchCamera,
  launchImageLibrary,
  PhotoQuality,
} from 'react-native-image-picker';

export type PhotoSource = 'library' | 'camera';

export interface PickedPhoto {
  uri: string;
  fileSize?: number;
  /** Obecne tylko gdy pickPhoto wywołano z includeBase64: true (OCR). */
  base64?: string;
  mimeType?: string;
}

export type PickPhotoResult =
  | {status: 'picked'; photo: PickedPhoto; photos: PickedPhoto[]}
  | {status: 'cancelled'}
  | {status: 'denied'}
  | {status: 'error'};

export interface PickPhotoOptions {
  /** Domyślnie false — zdjęcia przepisów nie potrzebują base64. */
  includeBase64?: boolean;
  /**
   * Limit wyboru (galeria). Aparat zawsze robi 1 zdjęcie na uruchomienie.
   * Domyślnie 1.
   */
  selectionLimit?: number;
}

/**
 * Kompresja przed uploadem: maks. 1600 px dłuższy bok, jakość 0.8
 * (docs/06-features/03-recipes.md). Selektor systemowy skaluje plik sam, więc
 * nie potrzebujemy osobnej biblioteki do obróbki obrazu.
 */
const MAX_EDGE_PX = 1600;
const QUALITY: PhotoQuality = 0.8;

/**
 * `CAMERA` jest zadeklarowane w manifeście (potrzebne też skanowaniu kodów),
 * a wtedy Android wymaga zgody w czasie działania — bez niej selektor odmawia
 * uruchomienia aparatu. Galeria idzie przez selektor systemowy i nie potrzebuje
 * żadnej zgody.
 */
async function hasCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
  );
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

function assetToPhoto(asset: Asset): PickedPhoto | undefined {
  if (!asset.uri) {
    return undefined;
  }
  return {
    uri: asset.uri,
    fileSize: asset.fileSize,
    base64: asset.base64,
    mimeType: asset.type ?? 'image/jpeg',
  };
}

export async function pickPhoto(
  source: PhotoSource,
  options: PickPhotoOptions = {},
): Promise<PickPhotoResult> {
  if (source === 'camera' && !(await hasCameraPermission())) {
    return {status: 'denied'};
  }

  const includeBase64 = options.includeBase64 === true;
  const selectionLimit =
    source === 'camera' ? 1 : Math.max(1, options.selectionLimit ?? 1);

  const pickerOptions = {
    mediaType: 'photo' as const,
    maxWidth: MAX_EDGE_PX,
    maxHeight: MAX_EDGE_PX,
    quality: QUALITY,
    selectionLimit,
    includeBase64,
    saveToPhotos: false,
  };

  try {
    const response =
      source === 'camera'
        ? await launchCamera(pickerOptions)
        : await launchImageLibrary(pickerOptions);

    if (response.didCancel) {
      return {status: 'cancelled'};
    }
    if (response.errorCode) {
      console.error('Nie udało się wybrać zdjęcia:', response.errorMessage);
      return {status: 'error'};
    }

    const photos = (response.assets ?? [])
      .map(assetToPhoto)
      .filter((photo): photo is PickedPhoto => photo !== undefined);

    if (photos.length === 0) {
      return {status: 'error'};
    }

    if (includeBase64 && photos.some(photo => !photo.base64)) {
      console.error('Brak base64 w odpowiedzi selektora zdjęć');
      return {status: 'error'};
    }

    return {
      status: 'picked',
      photo: photos[0]!,
      photos,
    };
  } catch (error) {
    console.error('Nie udało się wybrać zdjęcia:', error);
    return {status: 'error'};
  }
}
