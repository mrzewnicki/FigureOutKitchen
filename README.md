# Rozgryzamy Kuchnie (Figure Out Kitchen)

Prywatna aplikacja mobilna na Androida do zarządzania produktami spożywczymi,
przepisami, planem posiłków i zakupami. React Native + Firebase, dystrybucja
przez Google Play Internal Testing dla jednego konta.

**Status: MVP 0 (fundament) w większości ukończony.** Działa bramka PIN,
nawigacja, design system i warstwa i18n. Logowanie Google i Firestore czekają
na utworzenie projektu Firebase.

## Uruchomienie

Wymagania: Node `>= 20.19.4`, Android Studio z SDK 36 i wbudowanym JDK,
katalog projektu **bez znaków narodowych w ścieżce**.

```powershell
npm install

# Konfiguracja lokalna
Copy-Item .env.example .env   # uzupełnij klucze API / GOOGLE_WEB_CLIENT_ID
# PIN ustawiasz w aplikacji: Więcej → Ustawienia → Kod PIN

# Metro + aplikacja na podłączonym urządzeniu
npm start
npm run android
```

Zmienne dla Gradle (jednorazowo w sesji terminala):

```powershell
$env:JAVA_HOME    = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
```

Kontrola jakości przed commitem:

```powershell
npm run check      # tsc --noEmit + eslint + jest
```

## Od czego zacząć czytanie

1. `cursor.manifest` — indeks całej dokumentacji i zasady twarde projektu.
2. `plan/roadmap.md` — kolejność etapów i decyzje otwarte.
3. `plan/mvp-1.md` — bieżący zakres prac ze statusami.

## Struktura

```
cursor.manifest              indeks wiedzy kontekstowej
docs/                        wiedza kontekstowa (specyfikacja, architektura,
                             model danych, algorytmy, funkcjonalności)
plan/                        roadmapa i plany etapów MVP
src/
  app/                       bootstrap: providery, nawigacja
  config/                    wartości z .env (@env)
  domain/                    czysta logika: typy, wzory, algorytmy (bez React/IO)
  data/                      repozytoria Firestore i mapowanie modeli
  services/                  integracje: magazyn bezpieczny, AI, bazy żywieniowe
  features/                  ekrany i komponenty pogrupowane funkcjonalnie
  ui/                        design system: tokeny, motyw, prymitywy
  i18n/                      konfiguracja i pl.json
android/                     projekt natywny (React Native CLI)
```

## Zasady, o których warto pamiętać

- Wartości odżywcze liczą deterministyczne algorytmy z `src/domain/`.
  AI wyłącznie sugeruje i nigdy nie zwraca liczb prezentowanych użytkownikowi.
- Dane żywieniowe pochodzą z wiarygodnych źródeł albo od użytkownika —
  aplikacja ich nie zmyśla.
- Nazwy w kodzie po angielsku, interfejs po polsku przez klucze i18n.
- `src/domain/` nie importuje React, React Native ani warstw wyższych;
  pilnuje tego reguła ESLint.
- Praca na gałęzi `master`, commit po każdej ukończonej funkcji z planu.
