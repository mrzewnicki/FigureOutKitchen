import {useEffect} from 'react';

import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';

/**
 * Jeden punkt wejścia dla nasłuchów Firestore. Montowany w nawigatorze zakładek,
 * czyli dopiero po zalogowaniu — reguły bezpieczeństwa i tak odrzuciłyby odczyt
 * bez UID, a subskrypcja założona za wcześnie kończyłaby się błędem uprawnień.
 */
export function useDataSubscriptions(): void {
  const subscribeProducts = useProductsStore(state => state.subscribe);
  const subscribeInventory = useInventoryStore(state => state.subscribe);

  useEffect(() => {
    const unsubscribeProducts = subscribeProducts();
    const unsubscribeInventory = subscribeInventory();

    return () => {
      unsubscribeProducts();
      unsubscribeInventory();
    };
  }, [subscribeProducts, subscribeInventory]);
}
