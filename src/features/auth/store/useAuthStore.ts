import {create} from 'zustand';

export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn';

interface AuthState {
  status: AuthStatus;
  uid: string | null;
  /**
   * Firebase zostanie podpięty w kroku 0.2/0.4 planu MVP 1 — wymaga projektu
   * Firebase i pliku google-services.json, których nie ma w repozytorium.
   */
  isBackendConfigured: boolean;
  initialize: () => void;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  /** Wyłącznie do pracy nad UI przed podpięciem Firebase. */
  signInAsDeveloper: () => void;
}

export const useAuthStore = create<AuthState>(set => ({
  status: 'unknown',
  uid: null,
  isBackendConfigured: false,

  initialize: () => {
    set({status: 'signedOut', uid: null});
  },

  signInWithGoogle: async () => {
    throw new Error('Firebase Auth nie jest jeszcze skonfigurowany.');
  },

  signOut: async () => {
    set({status: 'signedOut', uid: null});
  },

  signInAsDeveloper: () => {
    if (!__DEV__) {
      return;
    }
    set({status: 'signedIn', uid: 'dev-local-user'});
  },
}));
