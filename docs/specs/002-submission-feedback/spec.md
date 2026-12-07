# US-13 – Povratna informacija na oddajo

## Uporabniška zgodba

Kot podjetje želim ustvarjalcu napisati kratek komentar, da ve, kaj nam je bilo všeč in kaj bi lahko izboljšal.

## Funkcionalne zahteve

- Podjetje lahko napiše povratno informacijo na odobreno oddajo svojega questa.
- Povratna informacija vsebuje največ 500 znakov.
- Prazna povratna informacija ni dovoljena.
- Povratna informacija se shrani v podatkovno bazo.
- Ustvarjalec lahko vidi povratno informacijo pri svoji oddaji.
- Drugi ustvarjalci nimajo dostopa do povratne informacije.

## Sprejemni kriteriji

- AC-01: Podjetje lahko doda povratno informacijo na odobreno oddajo svojega questa.
- AC-02: Podjetje ne more dodati povratne informacije na oddajo tujega questa.
- AC-03: Povratne informacije ni mogoče dodati na neodobreno oddajo.
- AC-04: Prazen komentar ali komentar z več kot 500 znaki se zavrne.
- AC-05: Avtor oddaje lahko vidi prejeto povratno informacijo.
- AC-06: Drugi uporabniki nimajo dostopa do zasebne povratne informacije, razen podjetja, ki jo je napisalo.
- AC-07: Povratna informacija ostane shranjena po osvežitvi strani in ponovni prijavi.

## Tehnične zahteve

- Uporaba obstoječega REST API-ja in JWT avtentikacije.
- Uporaba obstoječih uporabniških vlog.
- Validacija podatkov na frontendu in backendu.
- Preverjanje lastništva questa in oddaje na backendu.
- Uporabniški vmesnik v slovenskem jeziku.
- Dodajanje avtomatiziranih testov za frontend in backend.

## Omejitve

- Spremembe podatkovnega modela in migracije zahtevajo predhodno odobritev.
- Brez dostopa do produkcijske podatkovne baze med razvojem in testiranjem.
- Brez nepotrebnih novih odvisnosti.
- Brez sprememb obstoječe avtentikacije in CI/CD konfiguracije.
- Obstoječe funkcionalnosti morajo še naprej delovati.

## Zaključek

Funkcionalnost je zaključena, ko so izpolnjeni vsi sprejemni kriteriji, uspešno izvedeni testi in opravljen ročni pregled implementacije.