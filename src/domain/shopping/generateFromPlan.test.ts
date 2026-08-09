import {forecast} from '../forecast/forecast';
import {alwaysReadyRequirements} from '../forecast/alwaysReady';
import {
  Id,
  IsoDate,
  PlannedMeal,
  PlannedMealEntry,
  Product,
  ShoppingListItem,
} from '../types';
import {
  generateShoppingItemsFromPlan,
  isShoppingListStale,
  mergeRegeneratedItems,
} from './generateFromPlan';

const TODAY: IsoDate = '2026-08-10';

function product(id: Id, overrides: Partial<Product> = {}): Product {
  return {
    id,
    name: id,
    nameNormalized: id,
    aliases: [],
    category: 'other',
    defaultUnit: 'piece',
    measurement: {},
    nutritionBasis: 'per_100g',
    barcodes: [],
    source: {provider: 'user'},
    tags: [],
    allergens: [],
    isArchived: false,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

function meal(
  overrides: Partial<PlannedMeal> & {
    id: Id;
    date: IsoDate;
    entries: PlannedMealEntry[];
  },
): PlannedMeal {
  return {
    slotIndex: 0,
    status: 'planned',
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    schemaVersion: 1,
    ...overrides,
  };
}

describe('generateFromPlan', () => {
  it('resztka (fromLeftoverOfMealId) nie generuje dodatkowej pozycji zakupów', () => {
    const bun = product('bun', {name: 'Bułka', category: 'bakery'});
    const original = meal({
      id: 'original',
      date: TODAY,
      entries: [
        {
          id: 'e1',
          type: 'product',
          refId: 'bun',
          quantity: {amount: 2, unit: 'piece'},
        },
      ],
    });
    const leftover = meal({
      id: 'leftover',
      date: '2026-08-11',
      entries: [
        {
          id: 'e2',
          type: 'product',
          refId: 'bun',
          quantity: {amount: 1, unit: 'piece'},
          fromLeftoverOfMealId: 'original',
        },
      ],
    });

    const forecastResult = forecast({
      range: {from: TODAY, to: '2026-08-11'},
      today: TODAY,
      plannedMeals: [original, leftover],
      stock: [],
      context: {
        recipeById: () => undefined,
        productById: id => (id === 'bun' ? bun : undefined),
      },
    });

    const alwaysReady = alwaysReadyRequirements({
      recipes: [],
      balancesAfterForecast: forecastResult.finalBalances,
      context: {
        recipeById: () => undefined,
        productById: id => (id === 'bun' ? bun : undefined),
      },
    });

    const items = generateShoppingItemsFromPlan({
      forecast: forecastResult,
      alwaysReady,
      plannedMeals: [original, leftover],
      productById: id => (id === 'bun' ? bun : undefined),
      mealLabel: id => id,
      nextId: (() => {
        let n = 0;
        return () => `item-${n++}` as Id;
      })(),
    });

    expect(items).toHaveLength(1);
    expect(items[0]?.productId).toBe('bun');
    expect(items[0]?.quantity.amount).toBe(2);
    expect(items[0]?.sources.every(source => source.refId !== 'leftover')).toBe(
      true,
    );
  });

  it('mergeRegeneratedItems zachowuje ręczne pozycje i odznaczenia', () => {
    const existing: ShoppingListItem[] = [
      {
        id: 'a',
        productId: 'milk',
        quantity: {amount: 1, unit: 'l'},
        canonical: {amount: 1000, unit: 'ml'},
        category: 'dairy',
        sources: [
          {
            kind: 'meal',
            refId: 'm1',
            label: 'śniadanie',
            quantity: {amount: 1, unit: 'l'},
          },
        ],
        isChecked: true,
      },
      {
        id: 'b',
        freeText: 'drożdże',
        quantity: {amount: 1, unit: 'package'},
        canonical: {amount: 0, unit: 'piece'},
        category: 'other',
        sources: [{kind: 'manual', quantity: {amount: 1, unit: 'package'}}],
        isChecked: false,
      },
    ];

    const generated: ShoppingListItem[] = [
      {
        id: 'new-a',
        productId: 'milk',
        quantity: {amount: 2, unit: 'l'},
        canonical: {amount: 2000, unit: 'ml'},
        category: 'dairy',
        sources: [
          {
            kind: 'meal',
            refId: 'm2',
            label: 'obiad',
            quantity: {amount: 2, unit: 'l'},
          },
        ],
        isChecked: false,
      },
    ];

    const {items, preview} = mergeRegeneratedItems(existing, generated);

    expect(items.find(item => item.productId === 'milk')?.isChecked).toBe(true);
    expect(items.find(item => item.productId === 'milk')?.id).toBe('a');
    expect(items.some(item => item.freeText === 'drożdże')).toBe(true);
    expect(preview.keptManual).toHaveLength(1);
    expect(preview.keptChecked).toBe(1);
  });

  it('isShoppingListStale wykrywa zmianę planu po generatedAt', () => {
    expect(
      isShoppingListStale(
        new Date('2026-08-10T10:00:00Z'),
        new Date('2026-08-10T12:00:00Z'),
      ),
    ).toBe(true);
    expect(
      isShoppingListStale(
        new Date('2026-08-10T12:00:00Z'),
        new Date('2026-08-10T10:00:00Z'),
      ),
    ).toBe(false);
  });
});
