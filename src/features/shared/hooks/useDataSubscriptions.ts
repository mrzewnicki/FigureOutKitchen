import {useEffect} from 'react';

import {usePlannedMealsStore} from '@/features/calendar/store/usePlannedMealsStore';
import {useEquipmentStore} from '@/features/equipment/store/useEquipmentStore';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useRecipesStore} from '@/features/recipes/store/useRecipesStore';
import {useSettingsStore} from '@/features/settings/store/useSettingsStore';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';

/**
 * Jeden punkt wejścia dla nasłuchów Firestore. Montowany w nawigatorze zakładek,
 * czyli dopiero po zalogowaniu — reguły bezpieczeństwa i tak odrzuciłyby odczyt
 * bez UID, a subskrypcja założona za wcześnie kończyłaby się błędem uprawnień.
 */
export function useDataSubscriptions(): void {
  const subscribeProducts = useProductsStore(state => state.subscribe);
  const subscribeInventory = useInventoryStore(state => state.subscribe);
  const subscribeRecipes = useRecipesStore(state => state.subscribe);
  const subscribeEquipment = useEquipmentStore(state => state.subscribe);
  const subscribeShopping = useShoppingStore(state => state.subscribe);
  const subscribeSettings = useSettingsStore(state => state.subscribe);
  const subscribePlannedMeals = usePlannedMealsStore(state => state.subscribe);

  useEffect(() => {
    const unsubscribes = [
      subscribeProducts(),
      subscribeInventory(),
      subscribeRecipes(),
      subscribeEquipment(),
      subscribeShopping(),
      subscribeSettings(),
      subscribePlannedMeals(),
    ];

    return () => {
      for (const unsubscribe of unsubscribes) {
        unsubscribe();
      }
    };
  }, [
    subscribeProducts,
    subscribeInventory,
    subscribeRecipes,
    subscribeEquipment,
    subscribeShopping,
    subscribeSettings,
    subscribePlannedMeals,
  ]);
}
