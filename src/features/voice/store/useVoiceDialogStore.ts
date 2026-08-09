import {create} from 'zustand';

import {ParsedVoiceCommand} from '@/domain/voice/types';

const DIALOG_TTL_MS = 30_000;
const MAX_CLARIFY = 2;

interface VoiceDialogState {
  pending?: ParsedVoiceCommand;
  clarifyCount: number;
  expiresAt?: number;
  awaitingConfirmation: boolean;
  setPending: (command: ParsedVoiceCommand, awaitingConfirmation: boolean) => void;
  bumpClarify: () => boolean;
  clear: () => void;
  isExpired: () => boolean;
}

export const useVoiceDialogStore = create<VoiceDialogState>((set, get) => ({
  pending: undefined,
  clarifyCount: 0,
  expiresAt: undefined,
  awaitingConfirmation: false,

  setPending: (command, awaitingConfirmation) =>
    set({
      pending: command,
      awaitingConfirmation,
      expiresAt: Date.now() + DIALOG_TTL_MS,
    }),

  bumpClarify: () => {
    const next = get().clarifyCount + 1;
    set({
      clarifyCount: next,
      expiresAt: Date.now() + DIALOG_TTL_MS,
    });
    return next <= MAX_CLARIFY;
  },

  clear: () =>
    set({
      pending: undefined,
      clarifyCount: 0,
      expiresAt: undefined,
      awaitingConfirmation: false,
    }),

  isExpired: () => {
    const expiresAt = get().expiresAt;
    return expiresAt !== undefined && Date.now() > expiresAt;
  },
}));
