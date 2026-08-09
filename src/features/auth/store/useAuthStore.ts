import {getApp} from '@react-native-firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as signOutFromFirebase,
} from '@react-native-firebase/auth';
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {create} from 'zustand';

import {appConfig} from '@/config/appConfig';

export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn';
export type AuthErrorReason = 'cancelled' | 'generic';

interface AuthState {
  status: AuthStatus;
  uid: string | null;
  error: AuthErrorReason | null;
  initialize: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  clearError: () => void;
  /** Wyłącznie do pracy nad UI na emulatorze bez konta Google. */
  signInAsDeveloper: () => void;
}

let isGoogleSigninConfigured = false;

function ensureGoogleSigninConfigured(): void {
  if (isGoogleSigninConfigured) {
    return;
  }
  GoogleSignin.configure({webClientId: appConfig.googleWebClientId});
  isGoogleSigninConfigured = true;
}

export const useAuthStore = create<AuthState>(set => ({
  status: 'unknown',
  uid: null,
  error: null,

  initialize: () => {
    ensureGoogleSigninConfigured();
    onAuthStateChanged(getAuth(getApp()), user => {
      set({status: user ? 'signedIn' : 'signedOut', uid: user?.uid ?? null});
    });
  },

  signInWithGoogle: async () => {
    set({error: null});
    ensureGoogleSigninConfigured();

    try {
      await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
      const response = await GoogleSignin.signIn();

      if (!isSuccessResponse(response)) {
        set({error: 'cancelled'});
        return;
      }

      const {idToken} = response.data;
      if (!idToken) {
        throw new Error('Brak idToken w odpowiedzi Google Sign-In.');
      }

      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(getAuth(getApp()), credential);
    } catch (err) {
      if (__DEV__) {
        // Diagnoza logowania Google (np. DEVELOPER_ERROR / brak idToken).
        console.warn('[auth] Google Sign-In failed', err);
      }
      const isCancelled =
        isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED;
      set({error: isCancelled ? 'cancelled' : 'generic'});
    }
  },

  signOut: async () => {
    await Promise.all([
      signOutFromFirebase(getAuth(getApp())),
      GoogleSignin.signOut(),
    ]);
    set({status: 'signedOut', uid: null});
  },

  clearError: () => {
    set({error: null});
  },

  signInAsDeveloper: () => {
    if (!__DEV__) {
      return;
    }
    set({status: 'signedIn', uid: 'dev-local-user'});
  },
}));
