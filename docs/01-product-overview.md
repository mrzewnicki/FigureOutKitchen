# 01 — Przegląd produktu

## Cel

„Rozgryzamy Kuchnie" (EN: **Figure Out Kitchen**, kod: **FigureOutKitchen**)
to prywatna aplikacja mobilna na Androida,
która łączy w jednym miejscu: stan posiadanych produktów spożywczych, przepisy,
planowanie posiłków i zakupy. Aplikacja ma wspierać codzienne decyzje żywieniowe
na podstawie **rzeczywiście posiadanych produktów** i **celów zdefiniowanych
przez użytkownika**.

## Zasady produktowe (nienegocjowalne)

1. **Determinizm przed AI.** Każda liczba pokazana użytkownikowi (kcal, makro,
   braki, ilości na liście zakupów) pochodzi z algorytmu opisanego w
   `04-domain-algorithms.md`. AI nie liczy, AI tylko sugeruje.
2. **Dane z wiarygodnych źródeł.** Wartości odżywcze pochodzą z baz opisanych
   w `05-data-sources.md` albo od użytkownika. Aplikacja ich nie zmyśla i zawsze
   przechowuje informację o pochodzeniu danych (`Product.source`).
3. **Stan posiadania jest źródłem prawdy.** Sugestie przepisów, oznaczenia
   braków i lista zakupów wynikają z zawartości spiżarni oraz planu w kalendarzu.
4. **Elastyczny model produktu.** Katalog obejmuje wszystkie produkty spożywcze,
   więc model musi znosić braki danych i rozszerzenia bez migracji łamiących.
5. **Prywatność i pojedynczy użytkownik.** Aplikacja działa dla jednego konta
   Google. Nie projektujemy współdzielenia danych między użytkownikami.

## Aktor

Jeden użytkownik — właściciel aplikacji. Brak ról, brak uprawnień, brak
onboardingu wieloosobowego. Ułatwia to model danych (wszystko pod `users/{uid}`),
ale nie zwalnia z reguł bezpieczeństwa w Firestore.

## Mapa funkcjonalności

| Obszar | Rola w systemie | Dokument |
|---|---|---|
| Lodówka (Inventory) | Stan posiadania, historia zużycia, skanowanie kodów | `06-features/01-inventory.md` |
| Kuchnia (Equipment) | Lista sprzętu, filtr wykonalności przepisów | `06-features/02-kitchen-equipment.md` |
| Przepisy (Recipes) | Definicje dań, przepisy bazowe, porcje | `06-features/03-recipes.md` |
| Gotowanie (Cooking) | Prowadzenie krok po kroku | `06-features/04-cooking-mode.md` |
| Kalendarz (Calendar) | Plan posiłków, prognoza zużycia w czasie | `06-features/05-calendar.md` |
| Lista zakupów / Zakupy | Generowanie braków, tryb sklepowy, zamienniki | `06-features/06-shopping.md` |
| Ustawienia (Settings) | Profil, reguły zbilansowanego posiłku | `06-features/07-user-settings.md` |
| Kalkulatory (Calculators) | Wspólny silnik obliczeń + osobny ekran | `06-features/08-calculators.md` |
| AI | 4 wąskie zastosowania sugestii | `06-features/09-ai.md` |
| Asystent głosowy (Voice) | Nawigacja i akcje głosem, TTS | `06-features/10-voice-assistant.md` |

## Przepływ główny

```
Katalog produktów ──► Lodówka (stan) ──┐
                                       ├──► Poskładaj z lodówki ──► Gotowanie
Przepisy ──────────────────────────────┤
                                       └──► Kalendarz (plan) ──► Prognoza zużycia
                                                                      │
                                                                      ▼
                                                          Lista zakupów ──► Zakupy
                                                                      │
                                                                      ▼
                                                          Zakup ──► Lodówka (+transakcja)
```

## Słownik pojęć (PL ⇄ EN)

| Polski (UI) | Kod (EN) | Znaczenie |
|---|---|---|
| Produkt | `Product` | Definicja produktu w katalogu: nazwa, kategoria, wartości odżywcze per 100 g/ml, kody kreskowe. **Nie** zawiera ilości. |
| Pozycja w spiżarni / partia | `InventoryItem` | Konkretna ilość konkretnego produktu, którą użytkownik posiada (opcjonalnie z datą ważności). |
| Stan | `Stock` | Zsumowana ilość produktu we wszystkich partiach, w jednostce kanonicznej. |
| Transakcja | `InventoryTransaction` | Wpis historii: dodanie, zużycie, wyrzucenie, korekta. |
| Przepis | `Recipe` | Definicja dania lub bazy. |
| Przepis bazowy | `Recipe.kind = 'base'` | Przepis stanowiący fundament innego (np. ciasto). |
| Porcja | `Serving` | Część dania; przepis ma `defaultServings`, użytkownik może zmienić. |
| Ulubiony | `isFavorite` | Oznaczenie przepisu. |
| Zawsze gotowy | `isAlwaysReady` | Przepis, dla którego zawsze utrzymujemy składniki na 1 porcję. |
| Sprzęt | `Equipment` | Sprzęt kuchenny na wysokim poziomie abstrakcji. |
| Zaplanowany posiłek | `PlannedMeal` | Wpis w kalendarzu: dzień + slot + zawartość. |
| Slot posiłku | `MealSlot` | Miejsce w dniu (np. śniadanie, obiad). |
| Lista zakupów | `ShoppingList` | Zagregowane braki dla zakresu dat. |
| Zamiennik | `Substitute` | Propozycja AI zastąpienia brakującego składnika. |
| Zbilansowany posiłek | `BalanceRules` | Reguły użytkownika: procentowy udział kcal z makroskładników. |
| Wartości odżywcze | `NutritionFacts` | kcal, białko, tłuszcz, węglowodany i pozostałe pola. |

## Ograniczenia świadomie przyjęte

- Brak warstwy backendu. Aplikacja rozmawia bezpośrednio z Firebase i OpenAI.
  Konsekwencje i ryzyka: `08-security-and-auth.md`.
- Brak trybu wielojęzycznego w UI, ale pełna infrastruktura i18n.
- Brak synchronizacji między urządzeniami poza tym, co daje Firestore.
