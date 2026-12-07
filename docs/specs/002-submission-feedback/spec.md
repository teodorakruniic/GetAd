# US-13 – Povratna informacija na oddajo

## Uporabniška zgodba

Kot podjetje želim ustvarjalcu napisati kratek komentar, da ve, kaj nam je bilo všeč in kaj bi lahko izboljšal.

## Funkcionalne zahteve

- Podjetje lahko napiše povratno informacijo na odobreno oddajo svojega questa v stanju `open`, `judging` ali `closed`.
- Na posamezno oddajo je mogoče dodati eno povratno informacijo. Shranjenega komentarja pozneje ni mogoče urediti ali izbrisati prek funkcionalnosti US-13.
- Povratna informacija vsebuje največ 500 Unicode kodnih točk po pretvorbi prelomov vrstic v LF in odstranitvi robnih praznin.
- Prazna povratna informacija ni dovoljena.
- Povratna informacija se shrani v podatkovno bazo.
- Avtor oddaje vidi shranjeno povratno informacijo tudi po spremembi stanja oddaje, vključno z umikom.
- Povratno informacijo lahko bereta samo avtor oddaje in podjetje, ki jo je napisalo.

## Sprejemni kriteriji

- AC-01: Podjetje lahko enkrat doda povratno informacijo na odobreno oddajo svojega questa v stanju `open`, `judging` ali `closed`. Nadaljnji vnosi, urejanje in brisanje komentarja prek US-13 niso mogoči.
- AC-02: Podjetje ne more dodati povratne informacije na oddajo tujega questa.
- AC-03: Povratne informacije ni mogoče dodati na neodobreno oddajo ali na oddajo questa zunaj dovoljenih stanj.
- AC-04: Komentar, ki po normalizaciji prelomov vrstic in odstranitvi robnih praznin nima nobene kodne točke ali jih ima več kot 500, se zavrne.
- AC-05: Avtor oddaje vidi prejeto povratno informacijo tudi neposredno po umiku in pri poznejšem ogledu umaknjene oddaje.
- AC-06: Povratno informacijo lahko bereta samo avtor oddaje in podjetje, ki jo je napisalo. Administrator in drugi uporabniki je ne dobijo v API odgovorih.
- AC-07: Povratna informacija ostane shranjena in avtorju vidna po osvežitvi strani in ponovni prijavi, tudi če je oddaja umaknjena.

## Tehnične zahteve

- Uporaba obstoječega REST API-ja in JWT avtentikacije.
- Uporaba obstoječih uporabniških vlog.
- Validacija podatkov na frontendu in backendu.
- Preverjanje lastništva questa in oddaje na backendu.
- Uporabniški vmesnik v slovenskem jeziku.
- Dodajanje avtomatiziranih testov za frontend in backend.
- Uporaba potrjenega modela `SubmissionFeedback` in nove aditivne Prisma migracije.

## Omejitve

- Odobrena sta model `SubmissionFeedback` in priprava nove aditivne migracije. Produkcijski postopek migracije se potrdi ločeno.
- Brez dostopa do produkcijske podatkovne baze med razvojem in testiranjem.
- Brez nepotrebnih novih odvisnosti.
- Brez sprememb obstoječe avtentikacije in CI/CD konfiguracije.
- Obstoječe funkcionalnosti morajo še naprej delovati.

## Zaključek

Funkcionalnost je zaključena, ko so izpolnjeni vsi sprejemni kriteriji, uspešno izvedeni testi in opravljen ročni pregled implementacije.
