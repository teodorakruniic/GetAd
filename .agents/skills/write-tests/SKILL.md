---
name: write-tests
description: Uporabi ta skill pri pisanju, posodabljanju ali izvajanju frontend in backend testov v projektu GetAd.
---

# Pisanje testov

## Namen

Zagotoviti kakovost novih funkcionalnosti in preprečiti regresijske napake.

## Postopek

1. Preberi AGENTS.md in sprejemne kriterije funkcionalnosti.
2. Preglej obstoječe teste in njihove konvencije.
3. Določi scenarije, ki jih je treba preveriti.
4. Uporabi Vitest.
5. Dodaj teste v skladu z obstoječo strukturo projekta.
6. Preveri uspešne, neuspešne in robne primere.
7. Zaženi vse teste in lint.
8. Odpravi napake, povezane z implementirano funkcionalnostjo.

## Pravila

- Imena testov naj jasno opisujejo pričakovano vedenje.
- Uporabljaj obstoječe testne pripomočke.
- Testi naj bodo neodvisni in ponovljivi.
- Po potrebi uporabi mock za zunanje odvisnosti.
- Ne uporabljaj produkcijske baze.
- Ne odstranjuj obstoječih testov zaradi neuspešnega izvajanja.
- Ne spreminjaj pričakovanih rezultatov samo zato, da testi uspejo.
- Integracijske teste izvajaj v izolirani lokalni testni bazi.
- Pred uvozom odjemalca Prisma ali zagonom njegovih ukazov preveri, da izrecno nastavljeni URL kaže na lokalni strežnik in namensko testno bazo. Preveri tudi nastavitve Prisma za migracije in generirani odjemalec, da uporabljajo testno povezavo brez samodejnega nalaganja datotek `.env`.
- Preveri celoten niz migracij na prazni lokalni testni bazi in nadgradnjo baze s predhodno shemo in obstoječimi testnimi podatki. Po nadgradnji preveri ohranitev teh podatkov in uveljavljanje novih omejitev.
- V testih sočasnosti uporabi ločene povezave ali transakcije in uskladi zahtevke na znani točki, na primer z nadzorovanim zaklepom. Preveri odgovore in končno stanje v bazi brez zanašanja na časovne zakasnitve.
- Pri preverjanju zasebnosti pokrij dovoljene in nedovoljene vloge ter lastništvo zapisa. Kjer je relevantno, vključi anonimne uporabnike in administratorje. V celotnih odgovorih preveri, da so zasebne vrednosti in metapodatki prisotni samo pri upravičenih uporabnikih.
- Po testiranju odstrani testne podatke in ustavi začasne vsebnike.
- Dodaj regresijske teste za napake, odkrite pri ročnem pregledu.
- Ločeno poročaj o mock testih, integracijskih testih in preskočenih testih.

## Preverjanje frontenda

V direktoriju frontend izvedi:

    npm run lint
    npm run test
    npm run build

## Preverjanje backenda

V direktoriju backend izvedi:

    npm run lint
    npm run test

## Pokritost testov

Po potrebi izvedi:

    npm run test:coverage

Poročaj o dodanih testih, rezultatih in morebitnih napakah.
