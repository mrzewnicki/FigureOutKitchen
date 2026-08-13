import type {LucideIcon} from 'lucide-react-native';
import {create} from 'zustand';

export type SideRailAction = {
  id: string;
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
};

/** Id rejestracji — blur starego ekranu nie może skasować FAB-ów nowego. */
export type SideRailOwnerId = number;

interface SideActionRailState {
  actions: SideRailAction[];
  ownerId: SideRailOwnerId | null;
  setActions: (actions: SideRailAction[]) => SideRailOwnerId;
  clearActions: (ownerId: SideRailOwnerId) => void;
}

let nextOwnerId = 1;

/**
 * Ekrany list rejestrują akcje FAB na focusie; MainTabs renderuje je w SideActionRail.
 */
export const useSideActionRailStore = create<SideActionRailState>(set => ({
  actions: [],
  ownerId: null,
  setActions: actions => {
    const ownerId = nextOwnerId;
    nextOwnerId += 1;
    set({actions, ownerId});
    return ownerId;
  },
  clearActions: ownerId =>
    set(state =>
      state.ownerId === ownerId ? {actions: [], ownerId: null} : state,
    ),
}));
