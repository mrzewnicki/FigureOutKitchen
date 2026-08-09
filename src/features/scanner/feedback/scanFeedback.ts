import {Vibration} from 'react-native';

/**
 * Feedback po udanym skanie: wibracja + „dźwięk” jako podwójny impuls
 * (bez osobnej biblioteki audio — wystarczające na Androidzie).
 */
export function playScanFeedback(): void {
  Vibration.vibrate([0, 40, 60, 40]);
}
