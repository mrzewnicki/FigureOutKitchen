import {DependencyList, useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';

import {
  SideRailAction,
  useSideActionRailStore,
} from '../store/useSideActionRailStore';

/**
 * Podczas focusu ekranu akcje trafiają do SideActionRail; przy blur znika.
 * Czyszczenie jest powiązane z ownerId — kolejność blur/focus przy stacku
 * nie może skasować FAB-ów już ustawionych przez kolejny ekran.
 */
export function useRegisterSideRailActions(
  build: () => SideRailAction[],
  deps: DependencyList,
): void {
  const setActions = useSideActionRailStore(state => state.setActions);
  const clearActions = useSideActionRailStore(state => state.clearActions);

  useFocusEffect(
    useCallback(() => {
      const ownerId = setActions(build());
      return () => clearActions(ownerId);
      // build jest świadomie poza deps — wywołujący podaje `deps`.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps),
  );
}
