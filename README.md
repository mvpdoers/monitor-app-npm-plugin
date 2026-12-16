# @mvpdoers/npm-monitor

Wtyczka npm, która po instalacji zależności wysyła do aplikacji **Monitor** (MVPdoers) raport o aplikacji Node.js:

- wersja Node.js, system i architektura, menedżer paczek (npm, pnpm, yarn) z wersją,
- rodzaj bazy danych (z `DATABASE_URL`),
- zainstalowane paczki z `node_modules` (nazwa, wersja, czy dev, czy bezpośrednia),
- nazwa i wersja aplikacji (`package.json`).

W raporcie **nie ma** haseł, zmiennych środowiskowych, hosta ani nazwy bazy, ścieżek ani kodu aplikacji. Bez zależności, wymaga Node.js ≥ 18.

## Instalacja

1. W Monitorze: projekt → „Dodaj aplikację Node.js”. Po zapisaniu zobaczysz **token** (tylko raz) i instrukcję.
2. W projekcie aplikacji:

   ```bash
   npm install --save-dev @mvpdoers/npm-monitor
   ```

   Pakiet nie jest na publicznym npm. Wskaż rejestr firmy (np. GitLab Package Registry) w `.npmrc`:
   `@mvpdoers:registry=<adres rejestru>`.

3. Wywołaj wtyczkę po instalacji, w `package.json` aplikacji:

   ```json
   { "scripts": { "postinstall": "mvpdoers-monitor --hook" } }
   ```

   npm nie ma hooka „po każdej instalacji” dla zależności: `postinstall` w **głównym** `package.json` to jedyny sposób, żeby raport wychodził po każdym `npm install`, `npm ci` i `npm update` (działa też z pnpm i yarn).

4. Ustaw zmienne tam, gdzie działa instalacja (CI, build obrazu, serwer):

   ```bash
   MVPDOERS_MONITOR_REPORT_URL=https://apps.mvpdoers.com/monitor/api/reports
   MVPDOERS_MONITOR_TOKEN=mon_...
   ```

   Adres można też dać w `package.json` (`"mvpdoers-monitor": {"url": "…"}`). Token **nigdy** nie powinien trafić do repozytorium.

Zmienne są czytane ze środowiska procesu, a w razie braku z plików `.env.local` i `.env` w katalogu projektu.

## Zachowanie

- `mvpdoers-monitor --hook` (skrypt `postinstall`) **nigdy nie przerywa instalacji**: brak konfiguracji, błąd sieci, odrzucony token albo awaria to co najwyżej ostrzeżenie.
- Bez `MVPDOERS_MONITOR_REPORT_URL` i `MVPDOERS_MONITOR_TOKEN` w trybie `--hook` wtyczka milczy, więc na komputerze programisty niczego nie zmienia.
- `npx mvpdoers-monitor` wysyła raport ręcznie (np. z crona na serwerze) i kończy się kodem 1, gdy się nie uda.
- `npx mvpdoers-monitor --dry-run` drukuje raport zamiast go wysyłać: tak sprawdzisz, co dokładnie wychodzi.
- Raport idzie tylko przez HTTPS (http tylko dla `localhost`, `*.local`, `*.test`), z limitem 8 s, bez śledzenia przekierowań.
- Przy `npm install --ignore-scripts` skrypt `postinstall` się nie uruchomi, więc raport nie wyjdzie.

## Paczki

Raport obejmuje paczki z `node_modules` na najwyższym poziomie (także `@zakres/nazwa`). Zagnieżdżone kopie (`node_modules/a/node_modules/b`) są pomijane, żeby paczka miała jedną wersję. Przy pnpm w `node_modules` są tylko paczki bezpośrednie (reszta jest w `.pnpm`), więc raport pokaże głównie je. Flaga `dev` pochodzi z `devDependencies` albo z `package-lock.json`, a `direct` z `package.json` aplikacji.

## Baza danych

Rodzaj bazy wtyczka bierze ze schematu `DATABASE_URL` (mysql, mariadb, postgresql, sqlite, mongodb, sqlserver), a wersję z parametru `serverVersion` adresu, jeśli jest. **Nie łączy się z bazą** (Node nie ma wspólnych sterowników), więc bez `serverVersion` wersja zostaje pusta.

**Uwaga:** instalacja zależności zwykle działa w CI albo przy budowaniu obrazu, więc raport opisuje środowisko, w którym uruchomiono menedżera paczek (nie zawsze produkcję). Dane z produkcji daje `npx mvpdoers-monitor` uruchomiony na serwerze.

## Zmienne

| Zmienna | Znaczenie |
|---|---|
| `MVPDOERS_MONITOR_REPORT_URL` | adres endpointu (`…/monitor/api/reports`) |
| `MVPDOERS_MONITOR_TOKEN` | token aplikacji z Monitora (`mon_…`) |
| `MVPDOERS_MONITOR_ENABLED=0` | wyłącza wtyczkę |
| `DATABASE_URL` | wykrywanie bazy (rodzaj i `serverVersion`) |

## Kontrakt raportu (schemat 1)

`POST {MVPDOERS_MONITOR_REPORT_URL}`, `Authorization: Bearer <token>`, `Content-Type: application/json`:

```json
{
  "schema": 1,
  "generated_at": "2026-12-16T08:00:00.000Z",
  "trigger": "postinstall",
  "node": {"version": "22.11.0", "platform": "linux", "arch": "x64"},
  "package_manager": {"name": "npm", "version": "10.9.0"},
  "database": {"type": "postgresql", "version": "16"},
  "root": {"name": "firma-panel", "version": "1.4.0"},
  "packages": [{"name": "express", "version": "4.21.1", "dev": false, "direct": true}]
}
```

Odpowiedzi: `200` przyjęto, `400` zły JSON, `401` brak lub zły token, `403` projekt zarchiwizowany, `413` ponad 2 MB, `422` raport bez wersji Node.js lub listy paczek, `429` ponad 60 żądań na minutę z jednego adresu. Ten sam endpoint obsługuje wtyczkę Composera: rodzaj raportu wynika z rodzaju aplikacji, do której należy token.

## Rozwój

```bash
npm test
```

`lib/report.js`, `env.js`, `database.js`, `packages.js` i `send.js` mają testy jednostkowe (`node --test`), a `run.js` testy z lokalnym serwerem HTTP.
