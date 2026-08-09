import {NativeModules} from 'react-native';

/**
 * Vision Camera registers `CameraView` + `CameraDevices` native modules.
 * If the JS bundle runs against an APK built before the dependency was linked,
 * these are undefined and importing the library throws.
 */
export function isVisionCameraAvailable(): boolean {
  return (
    NativeModules.CameraView != null && NativeModules.CameraDevices != null
  );
}
