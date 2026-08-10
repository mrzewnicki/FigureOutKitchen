# Kuchnia (Equipment)

Nazwa w UI: **Kuchnia**. W kodzie: `equipment`.

## Cel

Lista sprzętu kuchennego, do którego użytkownik ma dostęp, na **wysokim poziomie
abstrakcji** (kuchenka indukcyjna, blender, mikser, piekarnik). Dzięki niej
aplikacja wie, które przepisy są wykonalne i które kroki można przyspieszyć.

Nie modelujemy marek, mocy ani pojemności. Sprzęt to etykieta, nie urządzenie.

## Model

`Equipment` — `docs/03-data-model.md`.

Kategorie: `heat` (kuchenka, piekarnik, mikrofalówka, frytkownica),
`cooling` (lodówka, zamrażarka), `mixing` (blender, mikser, robot),
`cutting` (nóż szefa, mandolina, szatkownica), `baking` (formy, blachy),
`measuring` (waga, termometr), `other`.

## Ekrany

| Ekran | Trasa | Zawartość |
|---|---|---|
| Lista sprzętu | `Equipment.List` | Sprzęt pogrupowany po kategorii, przełącznik dostępności |
| Dodaj / edytuj | `Equipment.Edit` | Nazwa, kategoria, notatka |

## Zestaw startowy

Przy pierwszym uruchomieniu proponujemy listę typowego wyposażenia do
zaznaczenia (kuchenka, piekarnik, mikrofalówka, blender, mikser, garnki,
patelnia, waga kuchenna). Użytkownik zaznacza, co ma. To skraca onboarding
i od razu zasila filtr wykonalności przepisów.

Lista startowa mieszka w `src/domain/equipment/defaultEquipment.ts` jako klucze
i18n, nie jako polskie stringi.

## Powiązania

- **Przepisy**: `Recipe.equipmentIds` i `RecipeStep.equipmentIds`.
- **Poskładaj z lodówki**: brak wymaganego sprzętu → przepis nie trafia do kubełka
  `READY` i dostaje karę w rankingu (`04-domain-algorithms.md` §6).
- **Gotowanie**: krok pokazuje ikony potrzebnego sprzętu przed rozpoczęciem.

`isAvailable = false` pozwala czasowo wyłączyć sprzęt (awaria, wyjazd) bez
kasowania go z listy — filtr wykonalności traktuje go jak nieistniejący.

## Reguły

- Usunięcie sprzętu używanego w przepisach: ostrzeżenie z listą przepisów,
  po potwierdzeniu usuwamy referencje.
- Nazwy normalizujemy (`nameNormalized`) do wyszukiwania i do komend głosowych.
