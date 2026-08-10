import type {LucideIcon} from 'lucide-react-native';
import {create} from 'zustand';

export type SideRailAction = {
  id: string;
  icon: LucideIcon;
  accessibilityLabel: string;
  onPress: () => void;
};

interface SideActionRailState {
  actions: SideRailAction[];
  setActions: (actions: SideRailAction[]) => void;
  clearActions: () => void;
}

/**
 * Ekrany list rejestrują akcje FAB na focusie; MainTabs renderuje je w SideActionRail.
 */
export const useSideActionRailStore = create<SideActionRailState>(set => ({
  actions: [],
  setActions: actions => set({actions}),
  clearActions: () => set({actions: []}),
}));
