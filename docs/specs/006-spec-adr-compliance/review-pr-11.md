# PR #11 – Povratna informacija na oddajo in strežnik MCP

**Sklep.** V pregledanih poteh US-13 so za vseh sedem sprejemnih meril prisotni izvedbeni dokazi. Ugotovil sem eno neskladje med zapisanim obsegom in vsebino PR. Specifikacija 002 izključuje spremembe CI/CD, PR pa dodaja preverjanje gradnje MCP. Predlagam uskladitev dokumentacije z odobrenim obsegom. Iz pregleda ne izhaja potreba po odstranitvi delujoče gradnje.

## Obseg in metoda

Pregled [PR #11](https://github.com/teodorakruniic/GetAd/pull/11) primerja [prvega starša 36718dc](https://github.com/teodorakruniic/GetAd/tree/36718dcea44a0934144d6a843d777235009c8287) in [združeno revizijo 408d55f](https://github.com/teodorakruniic/GetAd/tree/408d55f03266766e446972a8cbe6b22984df0f20). Drugi starš je 7aac890. Seznam vsebuje 34 spremenjenih datotek. Pregledal sem spremembe in izbrane poti za zapis, branje, prikaz, migracije, MCP ter CI/CD. Navedene vrstice veljajo za združeno revizijo.

Takrat sta obstajali samo specifikaciji 001 in 002. PR je dodal 002 skupaj z implementacijo. [001, AC-01–06](https://github.com/teodorakruniic/GetAd/blob/408d55f/docs/specs/001-quest-search/spec.md#L23-L28) ureja iskanje in strani seznama questov. Spremembe v usmerjevalniku zadevajo podrobnosti questa in oddaje. Pravila iskanja so zunaj neposrednega obsega. Poznejših specifikacij 003–006 za nazaj ne uporabljam.

## Neskladno

### D1 – Sprememba CI/CD presega zapisani obseg US-13

- **Zahteva.** [Omejitve specifikacije 002](https://github.com/teodorakruniic/GetAd/blob/408d55f/docs/specs/002-submission-feedback/spec.md#L37-L43), `docs/specs/002-submission-feedback/spec.md:42`, izključujejo spremembe obstoječe konfiguracije CI/CD.
- **Dokaz.** [Spremenjeno opravilo build](https://github.com/teodorakruniic/GetAd/blob/408d55f/.github/workflows/ci-cd.yml#L62-L78) vključuje `mcp-server/package-lock.json` pri predpomnjenju (`.github/workflows/ci-cd.yml:62`) ter namestitev in gradnjo MCP (`.github/workflows/ci-cd.yml:72-78`). Dodatek potrjuje tudi `README.md:354`.
- **Meja ugotovitve.** PR združuje US-13 in delo na MCP. Sprememba CI/CD je dokazana. Iz razlike med specifikacijo in PR ni mogoče sklepati, da je bila izvedena brez dovoljenja.
- **Predlagani popravek.** Pri odgovorni osebi preveriti ločeno odobritev MCP. Če obstaja, v dokumentaciji obsega povezati odločitev s korakoma gradnje in razmejiti US-13 od MCP. Če je ni, zahtevati odločitev vzdrževalca. Pri prihodnjih spremembah ločiti infrastrukturne dopolnitve v samostojen PR.

## Skladno v pregledani kodi

Merila so iz [specifikacije 002, vrstice 19–35](https://github.com/teodorakruniic/GetAd/blob/408d55f/docs/specs/002-submission-feedback/spec.md#L19-L35). Gre za statično presojo.

| Merilo | Mesto in ugotovitev |
|---|---|
| AC-01, en zapis | `backend/src/routes/quests.js:336` zahteva podjetje. `backend/src/submissionFeedback.js:36-61` zapisuje v transakciji in ponovitev zavrne s 409. `backend/prisma/migrations/20261208120000_submission_feedback/migration.sql:1-10` določa ključ oddaje. US-13 dodaja POST brez poti za spreminjanje ali brisanje komentarja. |
| AC-02, lastništvo | `backend/src/submissionFeedback.js:38-46` poveže oddajo, quest in podjetje z ID prijavljenega uporabnika. Če povezave ni, vrne 404. |
| AC-03, dovoljena stanja | `backend/src/submissionFeedback.js:47-49` zahteva odobreno oddajo ter quest v stanju open, judging ali closed. |
| AC-04, dolžina | `frontend/src/components/SubmissionFeedbackForm.jsx:11-20` in `backend/src/submissionFeedback.js:14-20` poenotita prelome, odstranita robne praznine in zavrneta prazno besedilo ali več kot 500 kodnih točk. |
| AC-05, umik | `backend/src/routes/submissions.js:52-63` vrne komentar tudi po spremembi statusa v withdrawn. `frontend/src/components/MySubmission.jsx:89-94` prikaže besedilo komentarja tudi pri umaknjeni oddaji. |
| AC-06, zasebnost | `backend/src/routes/quests.js:171-180` omeji osebno oddajo na ustvarjalca. `backend/src/routes/quests.js:338-357` preveri lastništvo questa in avtorja komentarja. Pri umiku se lastništvo preveri v `backend/src/routes/submissions.js:10-26`. |
| AC-07, obstojnost | `backend/prisma/schema.prisma:129-138` hrani komentar ločeno od statusa oddaje. Po novem branju podrobnosti se komentar pridobi po paru quest in ustvarjalec. Scenarij ponovne prijave pokriva `backend/tests/submissionFeedback.integration.test.js:140-166`. |

**Tehnične zahteve.** Komponenta uporablja slovenska sporočila in obstoječi REST. Primeri z nadomestki preverjajo dovoljenja, Unicode in zasebnost v `backend/tests/submissionFeedback.test.js:49-136`. Frontend preverja dvojno pošiljanje, pozne odgovore in ponovni prikaz v `frontend/src/tests/SubmissionFeedback.test.jsx:84-168`. Integracijski scenariji sočasnega zapisa in izključitve zasebnih podatkov so v `backend/tests/submissionFeedback.integration.test.js:167-197`.

## Presoja arhitekturnih odločitev

Vseh osem [takratnih odločitev](https://github.com/teodorakruniic/GetAd/tree/408d55f/docs/adr) ima status »sprejeta«. Predloga ni odločitev.

| ADR in vir | Presoja spremembe PR |
|---|---|
| 0001 · `docs/adr/0001-locen-frontend-in-backend.md:27` | **Skladno.** Obrazec kliče REST v `frontend/src/components/SubmissionFeedbackForm.jsx:28-35`. Express obdela POST v `backend/src/routes/quests.js:336`. |
| 0002 · `docs/adr/0002-react-za-uporabniski-vmesnik.md:27` | **Skladno.** `frontend/src/pages/QuestSubmissions.jsx:105-111` uporabi ločeno komponento React za posamezno oddajo. |
| 0003 · `docs/adr/0003-postgresql-podatkovna-baza.md:28` | **Skladno.** `backend/prisma/schema.prisma:7-10` ohrani PostgreSQL. Nova migracija doda tabelo, tuja ključa in omejitev dolžine. |
| 0004 · `docs/adr/0004-prisma-za-dostop-do-baze.md:27` | **Skladno.** Model je opisan v shemi Prisma. `backend/src/submissionFeedback.js:36-54` uporablja parametriziran $queryRaw v transakciji in zapis prek Prisma. |
| 0005 · `docs/adr/0005-prijava-z-jwt.md:28` | **Skladno za REST.** `backend/src/routes/auth.js:67-71` nastavi httpOnly, `backend/src/middleware/auth.js:10-17` preveri JWT. Identiteta uporabnika v MCP ostaja odprto vprašanje N1. |
| 0006 · `docs/adr/0006-hramba-datotek-v-lokalni-mapi.md:27` | **Brez posega.** PR ne spreminja hrambe videov ali slik. Komentar je besedilo v podatkovni bazi. |
| 0007 · `docs/adr/0007-preverjanje-roka-ob-branju.md:27` | **Skladno.** `backend/src/index.js:34-36` ohranja preverjanje pred obdelavo zahtevkov. `backend/src/middleware/closeExpired.js:7-13` prestavi potekle queste v judging. |
| 0008 · `docs/adr/0008-pripravljenost-za-oblak.md:28` in `docs/adr/0008-pripravljenost-za-oblak.md:58` | **Ni mogoče presoditi v celoti.** Deploy na Render v `.github/workflows/ci-cd.yml:210-218` je obstajal že pri prvem staršu. Razlike glede načrtovanega Amplify in Supabase zato ne pripisujem PR #11. Glej N2. |

## Ni mogoče presoditi

| Primer | Manjkajoče dokazilo in predlog |
|---|---|
| N1 – Identiteta MCP | `mcp-server/src/api.ts:6-60` vzdržuje sejo podjetja. `mcp-server/src/tools.ts:100-127` pošlje komentar prek REST. `docs/specs/002-submission-feedback/plan.md:153-157` predvideva ločeno odločitev o identiteti. ADR-0005 ne določa, kdo sme deliti proces MCP. Dokumentirati, ali ima vsak uporabnik ločen proces in račun, ter preveriti izolacijo dveh sej. |
| N2 – Odobritev migracij in izbira okolja | `backend/Dockerfile.deploy:23` doda migracije pred zagonom strežnika. `docs/specs/002-submission-feedback/spec.md:39` zahteva ločeno potrditev postopka. `README.md:360` navaja takrat še nepreverjeno produkcijsko izvedbo. Priložiti odločitev o odobritvi in dokazilo o uspešni izvedbi ter pojasniti dejansko izbiro ponudnika v nasledniku ADR-0008. |
| N3 – Izpolnitev zaključnih pogojev | `docs/specs/002-submission-feedback/spec.md:43-47` zahteva delujoče obstoječe funkcije, uspešne teste in ročni pregled. Prisotnost testov ne potrdi njihove izvedbe. Za zaključek pridobiti rezultate CI in zapis ročnega pregleda pri ustreznem SHA. |

Pri tej presoji nisem izvajal aplikacijskih testov z nadomestki, testov s podatkovno bazo, MCP ali produkcijske objave. Pregled ni zahteval branja datotek okolja.

## Osnutek skupnega issueja za ročni pregled

**[Skladnost] PR #11 – uskladitev obsega US-13 s preverjanjem gradnje MCP**

V reviziji 408d55f je PR #11 v `.github/workflows/ci-cd.yml:62-78` dodal nameščanje in gradnjo MCP ter vključil njegov lockfile v predpomnjenje. Omejitev v `docs/specs/002-submission-feedback/spec.md:42` izključuje spremembe CI/CD. Prosimo za potrditev, ali je bil MCP ločeno odobren. Za zaprtje povežite odločitev z dokumentacijo obsega ali zabeležite dogovorjeni popravek. N1–N3 niso dokazane kršitve in jih v issue ne vključujemo.

Osnutek ni objavljen.
