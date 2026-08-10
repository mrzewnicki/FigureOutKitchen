import {DependencyList, useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';

import {
  SideRailAction,
  useSideActionRailStore,
} from '../store/useSideActionRailStore';

/**
 * Podczas focusu ekranu akcje trafiają do SideActionRail; przy blur znika.
 */
export function useRegisterSideRailActions(
  build: () => SideRailAction[],
  deps: DependencyList,
): void {
  const setActions = useSideActionRailStore(state => state.setActions);
  const clearActions = useSideActionRailStore(state => state.clearActions);

  useFocusEffect(
    useCallback(() => {
      setActions(build());
      return () => clearActions();
      // build jest świadomie poza deps — wywołujący podaje `deps`.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps),
  );
}
