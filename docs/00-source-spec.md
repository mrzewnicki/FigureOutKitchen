Chcę stworzyć aplikację mobilną na androida. Celem aplikacji jest umożliwienie użytkownikowi zarządzania dostępnymi produktami, przepisami, planowaniem posiłków i zakupami w jednym miejscu. Aplikacja ma pomagać w podejmowaniu decyzji dotyczących codziennego żywienia na podstawie rzeczywiście posiadanych produktów oraz zdefiniowanych przez użytkownika celów żywieniowych. Dane żywieniowe i obliczenia muszą pochodzić z wiarygodnych źródeł i deterministycznych algorytmów, a AI ma pełnić wyłącznie rolę pomocniczą.

Nazwa aplikacji po polsku to „Rozgryzamy Kuchnie", po angielsku „Figure Out Kitchen";
w kodzie projektu utrzymujemy identyfikatory angielskie (`FigureOutKitchen`).
`applicationId` Androida pozostaje `pl.mypantry.app` (decyzja D4).

# Technologia i wymagania
Do zbudowania jej użyjemy **React Native**. Minimalna wersje Androida, która będzie wspierana to: `Android 9 / API 28` ale budujemy na jak najbardziej aktualnych wersjach, które spełniają to założenie.

# Google store
Apka będzie dostępna z poziomu google store ale tylko dla mnie. To będzie moja **prywatna aplikacja**. Możemy to zrobić w ramach Internal testing.   Dystrybucja: Google Play Internal Testing, aplikacja dostępna wyłącznie dla wskazanego konta Google.

# Lokalizacja
Aplikacja będzie tylko w **języku polskim** ale będziemy używali kluczy lokalizacyjnych by w przyszłości móc to rozbudować. Po prostu nie zrobimy przełącznika na inny język.

# Przechowanie danych
Zapisywanie informacji powinno być na **firebase**. Formaty danych będą musiały być dość elastyczne. Więcej o ich wymaganiach będzie w sekcji Funkcjonalności.

# Logowanie i rejestracja
Uzywamy tylko kont google by się zalogować. Zanim można jednak się zalogować
użytkownik będzie musiał wprowadzić kod pin (gdy go włączy). **Aktualizacja:**
PIN nie jest statyczny dla builda — 4-cyfrowy kod ustala się w ustawieniach
aplikacji (hash w Keychain). Spec pierwotnie zakładała hardkod `8138`; to
podejście zostało świadomie zmienione.

# Sztuczna Inteligencja (AI)

W aplikacji będą feature'y które będą wykorzystywały sztuczną inteligencję. W takich przypadkach **użyjemy OpenAI** i **model GPT-5.6 Luna**. Aplikacja react native będzie bezpośrednio wywoływała AI API. Wiem, że powinien być backend ale nie chcę dokładać kolejnej warstwy, która wygeneruje mi koszty. Możemy użyć zaciemniacza kodu by chronić się przed dekompilacją APK. Użycie AI nie będzie ogólne i bezkontekstowe, użyjemy go w kilku konkretnych funkcjonalnościach do zwrotu propozycji dla użytkownika, ale nie tworzymy czatu z nim.

Oto przykłady użycia:
AI #1 — zamiennik:
```
Brak:
śmietany 18%

Kontekst:
przepis X

AI:
jogurt grecki
```

AI #2 — asystent głosowy
```
"Dodaj mleko 2 litry"

↓

intent:
ADD_PRODUCT

product:
mleko

quantity:
2

unit:
liter
```

AI #3 — rekomendacje:
```
"Zaproponuj mi jakie nowe przepisy mogę zrobić z tych produktów"
```

AI #4 — ewentualnie modyfikacja przepisu:
```
"Zmień ten przepis tak, żeby miał mniej niż 500 kcal"
```
Ale AI nie powinno obliczać wartości odżywczych.


# Wiedza domenowa

Aplikacja NIE MOŻE generować danych i algorytmów na których się będziemy opierać. Skorzystamy z rzetelnych źródeł.

* Polska baza PZH - Baza udostępniana jest na podstawie umowy licencyjnej  w formacie pliku `.XLSX`. Musimy sprawdzić licencje. Pomoce w internecie: https://www.pzh.gov.pl/uslugi/tabele-wartosci-odzywczej-produktow/baza-danych-wersja-pelna/?utm_source=chatgpt.com
* USDA FoodData Central - Baza z API. Przy odpytaniu możemy aktualizować swoją baze i zawsze najpierw w niej sprawdzać, a odpytać tylko jeśli nie mamy żadnej informacji.
* Open Food Facts - baza produktów z kodami kreskowymi, informacjami żywieniowymi, składnikami itd.
* EFSA / europejskie bazy - baza żywności EFSA EU Food Composition Database. EFSA opisuje ją jako otwartą europejską bazę danych składu żywności; obejmuje około 28 tys. produktów/towarów żywnościowych i integruje dane z co najmniej 16 krajowych baz.

# Funkcjonalności

## Lodówka

Dodawanie produktów do swojej lodówki w celu tworzenia bazy na temat dostępnych produktów. Z tej listy będzie wynikało źródło wiedzy do innych funkcjonalności. Lodówka powinna umożliwiać dodawanie produktu po sztuce, po gramaturze, kilogramach, miligramach, litrach. Użytkownik sam sobie zdecyduje, który produkt dodać.

Funkcjonalność jest uogólnieniem. Może przechowywać też produkty które w rzeczywistości nie są przechowywane w lodówce jak makarony, przetwory itd. 

Bardzo ważne w tym zakresie jest model danych produktu. Musi być dość elastyczny w rozbudowie bo będą tu wszystkie produkty spożywcze.

Na potrzeby prowadzenia historii potrzebujemy zapisywać historię zużycia produktów. Zrobimy to za pomocą Inventory Transaction.

Definicje jednostek:
```
- g
- kg
- mg
- ml
- l
- szt.
- opakowanie
```

### Skanowanie kodów kreskowych

Funkcją ułatwiającą dodawanie powinno być skanowanie kodu kreskowego przez zrobienie zdjęcia. Użytkownik przesuwa telefon nad kod kreskowy, pod nim znajdują się cyfry więc aplikacja je zczytuje i sprawdza w naszej bazie lub sprawdza w `Open Food Facts`.

### Asysten głosowy

Funkcją ułatwiającą zarządzanie powinien być asystent głosowy. Jeśli użytkownik powie "Dodaj mleko, 1 opakowanie" to asysten powinien dodać taki produkt. Jeśli trzeba coś uzupełnić danych to asysten powinien zadawć kolejne pytania. Tak samo jeśli powie "Usuń mleko, 1 opakowanie"

### Znajdź przepis

Umożliwia sugerowanie użytkownikowi dania na bazie posiadanych w lodówce produktów i zapisanych przepisów. Bierzemy pod uwagę przede wszystkim te dania do których mamy produkty. Te do których brakuje nam 1-3 produktów wyświetlamy tylko na żądanie potwierdzone przyciskiem użytkownika "Mało brakuje do tych dań". By je wyszukać użyjemy wbuidowanego algorytmu w aplikację, a nie AI.

## Kuchnia

Umożliwia dodanie sprzętów kuchennych do listy do których ma sie dostęp. Działamy tu na dużyum poziomie abstrakcji. Czyli dodajemy kuchenka indukcyjna, blender, mikser. Dzięki temu aplikacja będzie wiedziała co możemy zrobić lub sobie przyśpieszyć dzięki nim.

## Przepisy

Funkcjonalność umozliwia dodawanie własnych przepisów. Każdy przepis powinien móc przechowywać przynajmniej:
- nazwę
- kategorie (wiele tagów, takich jak: keto, vege, baza itp)
- opis ogólny
- zdjęcia
- wymagane produkty
- wymagane sprzęty z kuchni
- kroki w przepisie
- porady/sugestie/ostrzeżenia
- orientacyjny czas przygotowania w minutach

Każdy krok powinien zawierać:
- numer kroku
- opis
- porady/sugestie/ostrzeżenia

Przepisy mogą być od początku do końca lub mogą być przepisem na baze. Przykładem może być bazowy przepis na ciasto, a dodatki definiuje się w drugim przepisie. Wtedy z dwóch przepisów powstaje 1 danie. Ułatwi to tworzenie nowych dań wybierając istniejące bazy jako referencje startową.

Każdy przepis może być dodatkowo oznaczony na 2 sposoby. Jako `Ulubiony` lub `Zawsze gotowy`.

Dodatkowo musimy rozróżnić porcje. Przepis może być na całe danie z którego zostanie wydzielone X porcji o szukanej kaloryce. Użytkownik sam określa na ile porcji chce ugotować przepis. Wtedy jedną z porcji możemy przenieść na inny dzień posiłek i dzień tygodnia.

## Gotowanie

Jest to tryb który uruchamiamy wybierając przepis. Wtedy Aplikacja będzie prowadziła nas po każdym kroku wybranego przepisu.

### Asystent głosowy

Asystent głosowy powinien być w stanie przełączać kroki w przód i tył na polecenia użytkownika. Powinna być też opcja przeczytania przez asystenta opisu danego kroku na komende głosową.

## Kalendarz

Wykorzystując kalendarz możemy zaplanować swój dzień pod kątem żywienia. Użytkownik wybiera ilość posiłków, a następnie umożliwia przypisanie różnych przepisów do tych miejsc.

Jeśli wybierzemy jakiś przepis do którego nie mamy produktów (wiemy to dzięki funkcjonalności Lodówka), wtedy karta przepisu w kalendarzu powinna być oznaczona na czerwono.

Kalendarz powinien korzystać z funkcjonalności kalkulatorów by sprawdzić czy posiłek jest zbilansowany, by podliczyć jego kalorie.

Ilość produktów nalezy przewidywać w czasie. Przykład:
- Określamy w Lodówce, że mamy 2 bułki
- Określamy w kalendarzu, że w poniedziałek zjemy 2 bułki na śniadanie
- Określamy w kalendarzu, że we wtorek zjemy 2 bułki na śniadanie
- Aplikacja powinna się zorientować, że suma bułek w kalendarzu to jest 4 więc nam zabraknie we wtorek, ale przepisy w poniedziałek mają zapewnione produkty. 

## Lista zakupów

Kiedy w poprzedniej funkcojnalności ustalimy swój plan możemy wygenerować listę zakupów. Lista powinna umożliwić wyświetlenie listy z organizacją na dania lub kategorie produktów jak nabiał, pieczywo, warzywa, owoce itd.

Kiedy jakiś produkt z naszej listy ma oznacznie `Zawsze gotowy` to zawsze powinniśmy sprawdzać czy mamy produkty by w razie potrzeby go przygotować dla 1 porcji.

Ilość produktów nalezy przewidywać w czasie. Przykład:
- Określamy w Lodówce, że mamy 2 bułki
- Określamy w kalendarzu, że w poniedziałek zjemy 2 bułki na śniadanie
- Określamy w kalendarzu, że we wtorek zjemy 2 bułki na śniadanie
- Aplikacja powinna się zorientować, że suma bułek w kalendarzu to jest 4 więc nam zabraknie we wtorek, ale przepisy w poniedziałek mają zapewnione produkty. 

### Asystent głosowy

Powinniśmy móc dodać lub usunąć jakiś produkt za pomocą asystenta głosowego mówiąc "Dodaj mleko"

## Zakupy

Jest to tryb w który przechodzimy z Listy zakupów. Oznacza on, że już nie jesteśmy na etapie planowania tylko robienia zakupów. Chodząc po sklepie powinniśmy móc łatwo odznaczać co już jest kupione, a co nie.

Czasem bywa tak, że nie ma jakiegoś produktu, wtedy możemy użyć guzika "Szukaj zamiennika z AI". Ten guzik będzie szukał zamiennika odpytując AI. Jeśli szukamy pod przepis to AI powinien poznać to jako kontekst.

### Asystent głosowy

Powinniśmy móc dodać lub usunąć jakiś produkt za pomocą asystenta głosowego mówiąc "Dodaj mleko"/"Wziąłem masło" itd.

## Ustawienia użytkownika

Użytkownik może zdefiniować swoją płeć, wiek, wagę i wzrost. Przełącznik asystenta głosowego.

Każdy użytkownik może też zdefiniować czym jest dla niego zbilansowny posiłek za pomocą reguł. Może ustalić, że chce by jego posiłki spełniały na przykład poniższe warunki:
20–30% kcal z białka
40–50% kcal z węglowodanów
20–30% kcal z tłuszczu



## Kalkulatory

Na podstawie danych z ustawień użytkownika, produktów i przepisów potrzebujemy stworzyć algorytmy przelcizające dla kaloryki różnych produktów, ich zawartości białek, węgli i tłuszczy. Wiele funkcji w aplikacji będzie korzystało z tego by sprawdzić czy posiłek jest zbilansowany, ale kalkulatory powinny być dostępne jako osobny feature by użytkownik mógł sobie sam coś przeliczyć jeśli jest taka potrzeba

Product nutrition:
value = valuePer100g × consumedAmount / 100

recipeNutrition =
    SUM(all ingredient nutrition)

servingNutrition =
    recipeNutrition / numberOfServings

Meal nutrition =
    SUM(recipe/ingredient nutrition)

## Asystent głosowy

To funkcja, która umożliwia nawigowanie po aplikacji głsoem użytkownika i wchodzenie w interakcje z systemem przez polecenia głosowe. Bardzo ważne będą takie polecenia jak: Dodaj, Usuń, Znajdź, Zamiennik, Dalej, Cofnij. Ponadto powinniśmy być w stanie przejść do dowolnej funkcji po jej nazwie mówiąc na przykład "Włącz Lodówka", "Pokaż listę zakupów". 

W ustawieniach użytkownika powinnieć być toggle button by całkowicie wyłączyuć asystenta głosowego.

Asystent głosowy powinien być w stanie też czytac nam opisy i kroki przepisów orazy opisy produktów. Dlatego ta komnikacja musi zachodzić w 2 strony.

# Wygląd interfejsu

Aplikacja powinna być nowoczesna z prostym intefrejsem, który będzie gładko animowany. Zależny nam na tym by interfejs był intuicyjny i uspokajający. Grafiki i teksty muszą być czytelne w różnych rozdzielczościach.


# Plan MVP

MVP 1:
```
Produkty
↓
Lodówka
↓
Przepisy
↓
Kalkulator
↓
Lista zakupów
```

MVP 2:
```
Kalendarz
↓
prognozowanie zużycia
↓
automatyczna lista zakupów
```

MVP 3:
```
Skanowanie
AI
zamienniki
```

MVP 4:
```
Asystent głosowy
tryb gotowania
TTS
```

Po analizie całego planu potrzebujemy rozpisać wiedzę kontekstową dla całej aplikacji do późniejszego programowania z agentami.

Plan realizacji każdego etapu MVP powinien być rozpisany dla każdego z nich i na bieżąco korygowany w razie zmian.

Po implementacji każdej funkcji z planu commitujemy zmiany. W wiadomości opisujemy zmianę i dodajemy z którego MVP ona była. Pracować będziemy na masterze.