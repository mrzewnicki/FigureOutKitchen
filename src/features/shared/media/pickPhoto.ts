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
  | {status: 'picked'; photo: PickedPhoto}
  | {status: 'cancelled'}
  | {status: 'denied'}
  | {status: 'error'};

export interface PickPhotoOptions {
  /** Domyślnie false — zdjęcia przepisów nie potrzebują base64. */
  includeBase64?: boolean;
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

export async function pickPhoto(
  source: PhotoSource,
  options: PickPhotoOptions = {},
): Promise<PickPhotoResult> {
  if (source === 'camera' && !(await hasCameraPermission())) {
    return {status: 'denied'};
  }

  const includeBase64 = options.includeBase64 === true;

  const pickerOptions = {
    mediaType: 'photo' as const,
    maxWidth: MAX_EDGE_PX,
    maxHeight: MAX_EDGE_PX,
    quality: QUALITY,
    selectionLimit: 1,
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

    const asset: Asset | undefined = response.assets?.[0];
    if (!asset?.uri) {
      return {status: 'error'};
    }

    if (includeBase64 && !asset.base64) {
      console.error('Brak base64 w odpowiedzi selektora zdjęć');
      return {status: 'error'};
    }

    return {
      status: 'picked',
      photo: {
        uri: asset.uri,
        fileSize: asset.fileSize,
        base64: asset.base64,
        mimeType: asset.type ?? 'image/jpeg',
      },
    };
  } catch (error) {
    console.error('Nie udało się wybrać zdjęcia:', error);
    return {status: 'error'};
  }
}
