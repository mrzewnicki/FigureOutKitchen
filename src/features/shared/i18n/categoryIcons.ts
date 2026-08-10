import type {LucideIcon} from 'lucide-react-native';
import {
  Apple,
  Beef,
  Candy,
  Carrot,
  CircleDot,
  CookingPot,
  Croissant,
  CupSoda,
  Droplets,
  Egg,
  Fish,
  FlaskConical,
  Leaf,
  Milk,
  Nut,
  Package,
  Snowflake,
  Soup,
  Sprout,
  Wheat,
} from 'lucide-react-native';

import {ProductCategory} from '@/domain/types';

/** Ikony kategorii produktów — Lucide, spójne z resztą UI. */
export const CATEGORY_ICON: Record<ProductCategory, LucideIcon> = {
  vegetables: Carrot,
  fruits: Apple,
  bakery: Croissant,
  dairy: Milk,
  eggs: Egg,
  meat: Beef,
  fish: Fish,
  grains_pasta: Wheat,
  legumes: Sprout,
  nuts_seeds: Nut,
  fats_oils: Droplets,
  spices_herbs: Leaf,
  sauces_condiments: FlaskConical,
  canned_preserves: Package,
  frozen: Snowflake,
  ready_meals: Soup,
  baking: CookingPot,
  sweets_snacks: Candy,
  beverages: CupSoda,
  other: CircleDot,
};
