# ULAMEX — Kalkulator wartości punktu rozładunku

Rozbija całkowity koszt transportu na poszczególne miejsca rozładunku. Wartość punktu to średnia z dwóch spojrzeń na ten sam fracht: za sam postój i za przewożoną wagę.

Bez logowania, bez backendu. Jeden plik HTML + CSS + JS. Działa też offline (otwierasz `index.html` w przeglądarce).

## Jak liczy

Dla każdego punktu rozładunku:

```
x  = całkowita suma za transport (fracht)
y  = ilość miejsc rozładunkowych  (liczba wierszy w tabeli)
z  = waga danego punktu
W  = waga całego transportu       (suma wag wszystkich punktów)

1. wartość za stop     A = x ÷ y
2. wartość z proporcji  z ÷ W = B ÷ x   →   B = (z ÷ W) × x
3. wartość punktu      V = (A + B) ÷ 2
```

Proporcja z działania 2 zapisana tak, jak się ją stawia na kartce:

```
     z              B  (szukana)
  ───────   =   ───────
     W              x
```

waga punktu ma się do wagi całego transportu tak, jak szukana wartość do wartości całego transportu. Mnożenie na krzyż daje `B = z × x ÷ W`.

### Skąd bierze się waga całego transportu

`W` nie jest osobnym polem — to suma wag wpisanych w tabeli punktów. Bez tego proporcja z działania 2 nie ma mianownika. Uwaga: gdyby wszystkie punkty ważyły tyle samo, działanie 2 dałoby dokładnie to samo co działanie 1 i uśrednianie nic by nie zmieniło. Metoda zaczyna mieć sens dopiero, gdy punkty różnią się wagą.

### Dlaczego średnia, a nie jedna z metod

Samo `x ÷ y` krzywdzi małe dostawy: punkt z jedną paletą płaci tyle co punkt z pełną naczepą. Samo liczenie po wadze jest odwrotnie: lekki punkt wychodzi prawie za darmo, choć kierowca i tak musiał tam dojechać i rozładować. Średnia obejmuje oba koszty.

### Kontrola poprawności

Suma wartości wszystkich punktów zawsze wychodzi równo `x`. Połowa frachtu rozchodzi się po równo na punkty, druga połowa proporcjonalnie do wagi:

```
Σ V = y × (x÷y)÷2 + (Σz ÷ W) × x÷2 = x÷2 + x÷2 = x
```

Panel boczny pokazuje tę kontrolkę na bieżąco. Różnice rzędu grosza to zaokrąglenia do dwóch miejsc.

## Co potrafi

- Tabela punktów: nazwa i waga, dowolna liczba wierszy (Enter w wierszu dokłada kolejny)
- Waga całego transportu i liczba punktów liczone automatycznie z tabeli
- Przeliczanie na żywo, dla wszystkich punktów naraz
- Kliknięcie wiersza wyników pokazuje całe wyliczenie krok po kroku, z proporcją narysowaną jak na kartce
- Kontrolka „Suma punktów” — pilnuje, żeby rozbicie zgadzało się z kwotą transportu
- Kilogramy albo tony (wynik ten sam, proporcja jest bezwymiarowa)
- Przecinek i kropka jako separator dziesiętny
- Kopiowanie wyniku jako gotowy tekst, eksport CSV (średnik + przecinek dziesiętny, otwiera się w polskim Excelu), wydruk
- Dane zapisują się lokalnie w przeglądarce, po odświeżeniu strony nie trzeba wpisywać ich od nowa
- Działa na telefonie i na komputerze

Kwoty są netto.

## Uruchomienie lokalne

Najprościej: kliknij dwa razy w `index.html`.

Albo przez lokalny serwer (Python 3):

```bash
python -m http.server 5600
# otwórz http://localhost:5600
```

## Publikacja na Git i Render

### 1. Repozytorium

```bash
cd "kalkulator-transport-punkty"
git init
git add .
git commit -m "Kalkulator wartosci punktu rozladunku"
git branch -M main
git remote add origin https://github.com/UZYTKOWNIK/kalkulator-transport-punkty.git
git push -u origin main
```

### 2. Render — opcja A: panel (najprościej)

1. W Render kliknij **New +** > **Static Site**.
2. Wskaż repozytorium.
3. Ustaw:
   - **Build Command:** zostaw puste
   - **Publish Directory:** `.` (kropka)
4. **Create Static Site**. Po chwili dostaniesz link `https://...onrender.com`.

### 2. Render — opcja B: Blueprint (`render.yaml`)

W repo jest już plik `render.yaml`. W Render kliknij **New +** > **Blueprint**, wskaż repo, zatwierdź. Reszta ustawi się sama.

Każdy `git push` na `main` odpala nowy deploy automatycznie.

## Zmiana koloru marki

Kolor jest zapisany jako zmienna CSS na górze `styles.css`:

```css
:root { --red: #E2001A; }
```

## Struktura plików

```
kalkulator-transport-punkty/
├── index.html          # struktura strony, objaśnienia, FAQ
├── styles.css          # wygląd, brand ULAMEX, responsywność, wydruk
├── script.js           # przeliczanie, tabela punktów, eksport, zapis lokalny
├── assets/
│   └── logo-ulamex.png # logo
├── render.yaml         # konfiguracja Render (Blueprint)
├── .gitignore
└── README.md
```
