import {Routes} from './routes';

/**
 * Na etapie MVP 0 każda zakładka renderuje pojedynczy ekran. Stosy nawigacyjne
 * (szczegóły, formularze) dochodzą wraz z funkcjami w MVP 1.
 */
export type MainTabsParamList = {
  [Routes.pantryTab]: undefined;
  [Routes.recipesTab]: undefined;
  [Routes.calendarTab]: undefined;
  [Routes.shoppingTab]: undefined;
  [Routes.moreTab]: undefined;
};

export type RootStackParamList = {
  PinGate: undefined;
  Login: undefined;
  Main: undefined;
};
