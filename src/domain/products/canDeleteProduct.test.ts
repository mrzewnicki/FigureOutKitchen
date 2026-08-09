import {canDeleteProduct, findProductUsageKinds} from './canDeleteProduct';

describe('findProductUsageKinds', () => {
  const productId = 'p1';

  it('zwraca pustą listę, gdy produkt nigdzie nie występuje', () => {
    expect(
      findProductUsageKinds({
        productId,
        inventoryItems: [{productId: 'other'}],
        recipes: [{ingredients: [{productId: 'other'}]}],
        shoppingLists: [{items: [{productId: 'other'}]}],
        plannedMeals: [{entries: [{type: 'product', refId: 'other'}]}],
      }),
    ).toEqual([]);
  });

  it('wykrywa użycie w spiżarni, przepisach, zakupach i kalendarzu', () => {
    expect(
      findProductUsageKinds({
        productId,
        inventoryItems: [{productId}],
        recipes: [{ingredients: [{productId}]}],
        shoppingLists: [{items: [{productId}]}],
        plannedMeals: [{entries: [{type: 'product', refId: productId}]}],
      }),
    ).toEqual(['inventory', 'recipes', 'shopping', 'calendar']);
  });

  it('ignoruje wpisy kalendarza typu recipe', () => {
    expect(
      findProductUsageKinds({
        productId,
        inventoryItems: [],
        recipes: [],
        shoppingLists: [],
        plannedMeals: [{entries: [{type: 'recipe', refId: productId}]}],
      }),
    ).toEqual([]);
  });
});

describe('canDeleteProduct', () => {
  it('pozwala usunąć tylko gdy brak powiązań', () => {
    expect(
      canDeleteProduct({
        productId: 'p1',
        inventoryItems: [],
        recipes: [{ingredients: [{}]}],
        shoppingLists: [{items: [{}]}],
        plannedMeals: [],
      }),
    ).toBe(true);

    expect(
      canDeleteProduct({
        productId: 'p1',
        inventoryItems: [{productId: 'p1'}],
        recipes: [],
        shoppingLists: [],
        plannedMeals: [],
      }),
    ).toBe(false);
  });
});
