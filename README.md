# Babaalvás – babaalvás-követő mobilalkalmazás

Magyar nyelvű, offline működő alváskövető iOS-re és Androidra (React Native + Expo SDK 58, TypeScript, SQLite).

**Élő webes verzió:** https://peter-datatalks.github.io/babaalvas/ – telefonon megnyitva a böngésző „Hozzáadás a kezdőképernyőhöz” menüjével appként is használható. Az adatok csak az adott böngészőben tárolódnak; értesítést a webes verzió nem küld.

A szülő reggel rögzíti a kelést, napközben az **ELALUDT** / **FELÉBREDT** gombot nyomja. Az app minden ébredés után kiszámolja a következő ajánlott altatás **időintervallumát** (életkor, napszak, előző alvás hossza, napi alvásszám, korábbi napok mintázata és a szülő egyéni beállításai alapján), és kíméletes, életkorhoz igazított tanácsokat ad.

## Funkciók

| Fül | Mit tud |
|---|---|
| **Főoldal** | Dátum, életkor, reggeli kelés, ébren/alszik állapot, mai alvások, **következő altatás ablaka visszaszámlálással**, ELALUDT/FELÉBREDT gomb, utólagos időpont-megadás, elalvás módja, tanácskártya, „Miért ez az ajánlás?” |
| **Alvásnapló** | Napok közti lapozás, minden alvás szerkesztése/törlése, kézi hozzáadás, átfedés-figyelmeztetés |
| **Éjszaka** | Esti elalvás, éjszakai ébredés, visszaalvás (+mód), szoptatás kezdete/vége (aktív evés / komfortszopizás), összesítés: ébredések, etetések, alvási szakaszok, leghosszabb szakasz, teljes alvás |
| **Statisztikák** | Napi / heti / havi nézet, átlagok, halmozott oszlopdiagram (nappali + éjszakai), ébredések, alvásszám, 24 órás alvási mintázat |
| **Beállítások** | Babaprofil(ok), egyéni korrekció és napszakonkénti ébrenléti ablakok, tanulás a korábbi napokból, értesítések, CSV export, biztonsági mentés + visszaállítás, adatok törlése |

## 1. Indítás fejlesztői környezetben

Előfeltétel: Node.js 20+ (`brew install node`).

```bash
cd babaalvas
npm install
npx expo start
```

Hasznos parancsok:

```bash
npm test            # 41 egységteszt (időszámítás, éjfél, kalkulátor, éjszaka, statisztika, SQLite-tárolás)
npm run typecheck   # TypeScript ellenőrzés
npx expo start --web  # böngészős előnézet (gyors UI-próbához)
```

## 2. Tesztelés telefonon (leggyorsabb: Expo Go)

1. Telepítsd az **Expo Go** appot (App Store / Google Play).
2. A gépen: `npx expo start`
3. Android: Expo Go → „Scan QR code”. iPhone: a beépített Kamera appal olvasd be a QR-kódot.
4. A telefon és a gép legyen ugyanazon a Wi‑Fi-n. Ha nem megy: `npx expo start --tunnel`.

Minden funkció (SQLite, helyi értesítések, megosztás, fájlválasztó) működik Expo Go-ban.

## 3. Android telepítő (APK) készítése

Felhőben, Android Studio nélkül (ingyenes Expo-fiók kell):

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

A végén kapsz egy letöltési linket / QR-kódot az **.apk** fájlhoz – ezt közvetlenül telepítheted a telefonra (engedélyezd az „ismeretlen forrásból történő telepítést”). Google Play-be: `eas build -p android --profile production` (.aab), majd `eas submit -p android`.

Helyben (Android Studio + SDK szükséges): `npx expo run:android --variant release`.

## 4. iOS build

iOS-re telepíthető buildhez **Apple Developer Program tagság** kell (évi 99 USD) – ezt nem tudom helyetted elintézni.

```bash
eas build -p ios --profile preview      # ad-hoc build regisztrált eszközökre (eas device:create)
eas build -p ios --profile production   # App Store / TestFlight
eas submit -p ios
```

Az EAS a tanúsítványokat és profilokat automatikusan kezeli. Helyi build (`npx expo run:ios`) teljes Xcode-ot igényel – ezen a gépen jelenleg csak a Command Line Tools van telepítve.

Bundle ID / package: `hu.babaalvas.app` (az `app.json`-ban átírható – publikálás előtt érdemes a saját domainedre cserélni). Az ikon jelenleg az Expo alapértelmezett ikonja (`assets/`).

## Webes verzió (GitHub Pages)

Minden `main`-re pusholáskor a `.github/workflows/deploy-pages.yml` lefuttatja a típusellenőrzést és a teszteket, majd elkészíti és kiteszi a webes buildet ide: https://peter-datatalks.github.io/babaalvas/

Helyben ugyanez: `EXPO_BASE_URL=/babaalvas npm run build:web` (kimenet: `dist/`). A böngészős SQLite-hoz „cross-origin isolated” oldal kell; mivel a GitHub Pages nem küld ilyen fejléceket, a `coi-serviceworker.js` állítja be őket (a `scripts/postbuild-web.mjs` teszi bele a buildbe).

## 5. Hol tárolódnak az adatok?

- Egy helyi **SQLite adatbázisban** (`babaalvas.db`) a telefonon, az app saját, védett tárterületén (expo-sqlite alapértelmezett könyvtára; a pontos útvonal a Beállítások → Adatok alatt látszik). Webes előnézetben a böngésző privát tárhelyén (OPFS).
- Minden gombnyomás azonnal, tranzakcióban mentődik – app bezárás, újraindítás, frissítés után is megmarad. Internet nem kell.
- Az adatbázis-séma verziózott (`PRAGMA user_version` migrációk), így későbbi frissítések nem vesztik el az adatokat.
- **Biztonsági mentés:** Beállítások → „Biztonsági mentés készítése” (JSON fájl, elmenthető iCloud Drive-ra / Google Drive-ra / e-mailbe). Visszaállításkor az újabb helyi módosítás sosem íródik felül.
- **CSV export:** pontosvesszővel tagolt, UTF‑8 BOM-mal – magyar Excelben közvetlenül megnyílik.
- Az app nem küld adatot sehova.

## Felhő-szinkron később

Minden rekord UUID-azonosítójú, `updated_at` időbélyeggel és soft delete-tel (`deleted_at`) tárolódik, így egy későbbi szinkron (pl. Supabase / Firebase / saját API) „updated_at > utolsó szinkron” alapon cserélhet sorokat, last-write-wins ütközéskezeléssel. A `Repository` osztály egyetlen, kis `SqlDb` interfészen keresztül éri el az adatbázist.

## Felépítés

```
src/
  app/                 Expo Router képernyők (_layout = onboarding + navigáció)
    (tabs)/            index (Főoldal), naplo, ejszaka, statisztika, beallitasok
    tanacsok.tsx       tanácsok (modal)
  domain/              típusok, magyar feliratok
  lib/time.ts          időkezelés (helyi nap-kulcsok, éjfél, DST, magyar formázás)
  logic/               tiszta, tesztelt üzleti logika – React nélkül
    ageProfiles.ts     életkor szerinti kiinduló ébrenléti ablakok
    calculator.ts      következő altatás kalkulátor
    commands.ts        gombok állapotátmenetei (elaludt, felébredt, éjszakai események)
    night.ts           éjszakai összesítő
    stats.ts           napi/időszakos statisztika, idővonal
    tips.ts            életkorhoz igazított tanácsok
    csv.ts, backup.ts  export / mentés
  data/                SQLite repository + migrációk
  services/            értesítések, fájlmegosztás
  state/               React store + hookok
  ui/                  téma és komponensek
```

### Napok és éjszakák szabálya (nincs dupla számolás)

- A nappali alvás ahhoz a naphoz tartozik, amelyiken **elkezdődött** (éjfélen átnyúló alvás is).
- Az éjszaka annak az estének a dátumát kapja, amikor **elkezdődött** (00:30-as lefekvés → előző este).
- A D nap a D−1 éjszaka reggeli kelésével indul, és a D esti lefekvésig tart.

### A kalkulátor röviden

1. Életkor → korcsoport (pl. 12–16 hét: reggel 75–90, délelőtt 85–100, kora délután 85–100, késő délután 90–105, este 75–100 perc).
2. Napszak: az első ébrenlét „Reggel”, az utolsó lefekvés előtti „Este”, a többi az ébredés órája szerint.
3. Esti lefekvés jön-e: napi alvásszám és a szokásos lefekvési idő alapján.
4. Korrekciók: korábbi 14 nap jól sikerült alvásai (max ±20%), rövid alvás után rövidebb ablak, hosszú után kicsit hosszabb, kevés nappali alvás után korábbi lefekvés, a szülő egyéni korrekciója / saját ablakai.
5. Eredmény mindig **időintervallum**, státusszal (korai / hamarosan / ideális / túl a becsült időn).

Az ajánlások becslések, nem orvosi tanácsok; az app nem javasol sírni hagyásos módszert.
