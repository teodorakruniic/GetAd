# GetAd
[![GetAd CI/CD](https://github.com/teodorakruniic/GetAd/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/teodorakruniic/GetAd/actions/workflows/ci-cd.yml)

**GetAd** je spletna platforma za tekmovanja v AI video oglasih. Podjetja objavijo natečaj (quest) z opisom želenega videa, referenčnim gradivom, nagrado in rokom. Ustvarjalci z AI orodji po lastni izbiri pripravijo video in ga oddajo. Administrator pregleda queste in oddaje, po izteku roka pa podjetje izbere zmagovalca.

Uporabniške vloge: **podjetje**, **ustvarjalec** in **administrator**.

### Skladnost s specifikacijami in ADR-ji

Ob potisku v `main` workflow **GetAd Spec and ADR Compliance** prek GitHub API preveri, ali končni SHA pripada združenemu PR (merge, squash ali rebase). Neposredni potiski brez takega PR preskočijo Copilota. Pregled pripravi povzetek, loči nejasne zahteve in ob dokazani kršitvi lahko odpre en issue z oznako `[Skladnost]`.

Za pretekli PR v **Actions → GetAd Spec and ADR Compliance → Run workflow** izberi `main` in vpiši številko PR brez znaka # (npr. `17`). Druga polja pusti prazna. Po tehnični napaki v novi različici izberi **Re-run all jobs**. Uspešno pregledani PR se preskoči. Za lokalni pregled brez objave uporabi `$check-spec-adr-compliance Preglej združeni PR #11`. [Nastavitve in omejitve](docs/specs/006-spec-adr-compliance/plan.md).

### Varnost konfiguracije agenta

Ob spremembi navodil, skillov ali konfiguracije Codex na PR v `main` se zažene cfgaudit 1.24.0. Rezultat in povezava do poročila sta v komentarju PR. Lokalno z Node.js 24 in Dockerjem v korenu zaženi `node .github/scripts/agent-security.mjs`. Skripta pregleda različice datotek iz indeksa Git in izpiše pot do poročila. [Obseg, omejitve in testi](docs/specs/005-agent-security/plan.md).

## Tehnologije

| Del | Tehnologija |
|---|---|
| Frontend | React, Vite, React Router, Tailwind CSS |
| Backend | Node.js, Express |
| Podatkovna baza | PostgreSQL, Prisma |
| Avtentikacija | JWT v piškotku, bcrypt |
| Hramba datotek | lokalna mapa `uploads` (kasneje Supabase Storage) |

## Struktura repozitorija

```
GetAd/
├── README.md
├── .gitignore
├── frontend/          React aplikacija (Vite)
├── backend/           Express API, Prisma, mapa uploads
└── docs/
    ├── 01-06 *.md     projektna dokumentacija
    ├── wireframes/    žičnati modeli zaslonov
    └── adr/           arhitekturne odločitve (ADR)
```

## Lokalni zagon

### Potrebna orodja

- [Node.js](https://nodejs.org/) 24 ali novejši
- [PostgreSQL](https://www.postgresql.org/) 17 (lokalno, privzeta vrata `5432`)

### 1. Backend

```bash
cd backend
npm install
```

Kopiraj `.env.example` v `.env` in po potrebi popravi vrednosti (uporabnik in geslo za PostgreSQL ter poljuben dolg `JWT_SECRET`).

Ob prvem zagonu ustvari tabele v bazi in testne podatke:

```bash
npx prisma migrate dev    # ustvari bazo getad in tabele
npx prisma db seed        # doda testne uporabnike
```

Zagon backenda (teče na `http://localhost:3000`):

```bash
npm run dev
```

### 2. Frontend

V drugem terminalu:

```bash
cd frontend
npm install
npm run dev
```

Aplikacija je dostopna na `http://localhost:5173`. Zahtevke na `/api` Vite posreduje backendu.

### Testni računi

Vsi imajo geslo `geslo123`.

| Vloga | E-pošta |
|---|---|
| Administrator | `admin@getad.si` |
| Podjetje | `company@getad.si` |
| Ustvarjalec | `user@getad.si` |

Naložene slike in videi se shranijo v mapo `backend/uploads`, ki se ustvari sama.

## Dokumentacija

1. [Zasnova rešitve](docs/01-zasnova-resitve.md)
2. [Funkcionalnosti in obseg](docs/02-funkcionalnosti-in-obseg.md)
3. [Podatkovni model](docs/03-podatkovni-model.md)
4. [Arhitektura in tehnološki sklad](docs/04-arhitektura-in-tehnoloski-sklad.md)
5. [Uporabniške zgodbe](docs/05-uporabniske-zgodbe.md)
6. [Wireframes](docs/06-wireframes.md)

### Arhitekturne odločitve (ADR)

- [Predloga ADR](docs/adr/adr-template.md)
- [0001 – Ločen frontend (React + Vite) in backend (Express)](docs/adr/0001-locen-frontend-in-backend.md)
- [0002 – React za uporabniški vmesnik](docs/adr/0002-react-za-uporabniski-vmesnik.md)
- [0003 – PostgreSQL kot podatkovna baza](docs/adr/0003-postgresql-podatkovna-baza.md)
- [0004 – Prisma za dostop do baze](docs/adr/0004-prisma-za-dostop-do-baze.md)
- [0005 – Prijava z JWT žetonom v piškotku](docs/adr/0005-prijava-z-jwt.md)
- [0006 – Hramba datotek v lokalni mapi](docs/adr/0006-hramba-datotek-v-lokalni-mapi.md)
- [0007 – Preverjanje roka ob branju](docs/adr/0007-preverjanje-roka-ob-branju.md)
- [0008 – Pripravljenost za selitev v oblak](docs/adr/0008-pripravljenost-za-oblak.md)

## Razvojni proces

Razvoj poteka po strategiji **GitHub Flow**:

1. Za vsako spremembo ustvari novo vejo iz `main` (npr. `feature/oddaja-videa`, `docs/adr`).
2. Spremembe commitaj na to vejo in jo potisni na GitHub.
3. Odpri pull request v `main`.
4. Po pregledu se pull request združi, veja se izbriše.

Veja `main` je zaščitena: neposredni push, prisilno prepisovanje zgodovine in brisanje niso dovoljeni.


## CI/CD

Projekt uporablja GitHub Actions za avtomatizirano preverjanje kode in uvajanje aplikacije.

### Produkcijsko okolje

- Frontend: https://getad-frontend.onrender.com
- Backend: https://getad.onrender.com
- Preverjanje delovanja API-ja: https://getad.onrender.com/api/health
- Podatkovna baza: PostgreSQL (Neon)
- Gostovanje: Render

### CI/CD pipeline

Workflow je definiran v `.github/workflows/ci-cd.yml`.

Pipeline se sproži ob vsakem pull requestu v vejo `main` in ob vsakem pushu v `main`.

**Lint**
- Preveri kakovost kode frontenda in backenda z ESLint.

**Build**
- Namesti odvisnosti z `npm ci`.
- Zgradi frontend z Vite.
- Pripravi backend za objavo.
- Shrani frontend in backend kot GitHub Actions artefakta.

**Test**
- Izvede avtomatizirane teste frontenda in backenda.
- Ustvari poročili o pokritosti kode.
- Shrani poročili kot GitHub Actions artefakta.

**Deploy**
- Izvede se samo ob pushu v vejo `main`.
- Začne se šele po uspešnih opravilih lint, build in test.
- Uporablja GitHub environment `production`.
- Prenese pripravljena build artefakta.
- Prek Render Deploy Hooks sproži objavo frontenda in backenda.

Render trenutno ob objavi ponovno izvede svoje build ukaze, zato prenesena GitHub Actions artefakta še nista neposredno uporabljena za produkcijsko objavo.

### Varnost in nastavitve

Veja `main` je zaščitena z obveznimi preverjanji lint, build in test.

Zaupni podatki za sprožitev objave so shranjeni v GitHub environment secrets:
- `RENDER_FRONTEND_DEPLOY_HOOK`
- `RENDER_BACKEND_DEPLOY_HOOK`

Produkcijske nastavitve, kot so `DATABASE_URL`, `JWT_SECRET` in `VITE_API_URL`, so nastavljene v okolju Render.

## Agentno programiranje

Pri razvoju projekta uporabljamo Codex CLI, ki omogoča agentno programiranje neposredno v terminalu.

### Namestitev in zagon

Namestitev Codex CLI:

```bash
npm install -g @openai/codex
```

Preverjanje različice:

```bash
codex --version
```

Zagon iz korenskega direktorija projekta GetAd:

```bash
codex
```

Pri prvem zagonu se uporabnik prijavi in potrdi zaupanje v projekt.

Pri implementaciji US-16 smo uporabili:
- Orodje: Codex CLI 0.172.0.
- Model: GPT-6.2-Sol.
- Reasoning effort: low.

### Konfiguracijske datoteke

| Datoteka | Namen |
|---|---|
| `AGENTS.md` | Navodila, pravila in omejitve za agenta |
| `.agents/skills/add-api-endpoint/SKILL.md` | Dodajanje in spreminjanje API končnih točk |
| `.agents/skills/write-tests/SKILL.md` | Pisanje in izvajanje testov |
| `.codex/config.toml` | Konfiguracija sandboxa in MCP strežnika |
| `.codex/rules/default.rules` | Prepoved določenih nevarnih ukazov |
| `.codex/hooks.json` | Konfiguracija samodejnega lint hooka |
| `.codex/hooks/lint-changed.mjs` | Lint spremenjenih JavaScript datotek |
| `docs/specs/` | Specifikacije, načrti in izvedbene naloge |

### Skills

Projekt vsebuje dva ponovno uporabna skilla:

- `add-api-endpoint` – navodila za implementacijo API končnih točk, validacijo podatkov, avtorizacijo in testiranje.
- `write-tests` – navodila za pisanje frontend, backend in integracijskih testov.

Pri implementaciji US-16 sta bila uporabljena oba skilla.

### Varnost in samodejno preverjanje

Agent uporablja workspace-write sandbox z omejenim omrežnim dostopom in potrjevanjem ukazov.

Varnostna pravila prepovedujejo določene nevarne ukaze, kot so `git push --force`, `git reset --hard`, `git clean -fd` in `rm -rf`.

Po spremembah JavaScript datotek lint hook samodejno preveri spremenjene datoteke.

Delovanje pravil je bilo preverjeno z ukazom `execpolicy check`, delovanje hooka pa z namerno lint napako.

Agent ne sme uporabljati produkcijske baze ali brati občutljivih datotek. Zaradi omejitev Windows sandboxa tehnična prepoved branja datotek `.env` ni potrjena.

### MCP strežnik

Projekt uporablja Playwright MCP za delo z brskalnikom in preverjanje uporabniškega vmesnika.

Konfiguracija je shranjena v `.codex/config.toml` in ne vsebuje gesel ali dostopnih žetonov.

Povezavo preverimo v Codex CLI z ukazom:

```text
/mcp
```

Playwright MCP je bil uporabljen za:
- Odpiranje obstoječe spletne aplikacije GetAd.
- Preverjanje uporabniškega vmesnika.
- Testiranje iskanja, filtriranja, razvrščanja in paginacije.

Pri testiranju nove funkcionalnosti so bili uporabljeni posnemani API odgovori.

### Spec-driven razvoj

Nova funkcionalnost US-16 omogoča iskanje questov po ključnih besedah.

Razvoj je potekal po naslednjih korakih:

1. Priprava uporabniške zgodbe in sprejemnih kriterijev.
2. Priprava tehničnega načrta z agentom.
3. Ročni pregled in potrditev načrta.
4. Razdelitev implementacije na manjše naloge.
5. Implementacija funkcionalnosti in testov z agentom.
6. Samodejno preverjanje kakovosti kode.
7. Ročni pregled implementacije in dodatni popravki.
8. Priprava pull requesta.

Dokumentacija funkcionalnosti:

- [Specifikacija](docs/specs/001-quest-search/spec.md)
- [Tehnični načrt](docs/specs/001-quest-search/plan.md)
- [Izvedbene naloge](docs/specs/001-quest-search/tasks.md)

### Rezultati preverjanja

- Backend: 38 uspešnih testov.
- Frontend: 15 uspešnih testov.
- Backend in frontend lint: uspešno.
- Frontend build: uspešno.
- Playwright MCP: uspešno.
- Integracijski test z izolirano lokalno PostgreSQL bazo: uspešno pred zadnjimi popravki.

Pri frontend lint preverjanju sta ostali dve opozorili v generiranih datotekah coverage.

Na podlagi izkušenj med implementacijo smo dopolnili AGENTS.md in oba skilla z dodatnimi pravili za validacijo, časovne pasove, varno testiranje in regresijske teste.

## Agentsko programiranje – drugi del

### Implementacija uporabniške zgodbe US-13

Implementirana je uporabniška zgodba **US-13 – Povratna informacija na oddajo**.

Podjetje lahko doda zasebno povratno informacijo na odobreno oddajo svojega questa. Povratna informacija je vidna podjetju in ustvarjalcu oddaje.

Uporabili smo pristop Spec-Driven Development:

- `docs/specs/002-submission-feedback/spec.md`
- `docs/specs/002-submission-feedback/plan.md`
- `docs/specs/002-submission-feedback/tasks.md`

### Izboljšave agentskih navodil

Na podlagi izkušenj pri implementaciji smo dopolnili:

- `AGENTS.md`
- Skill `add-api-endpoint`
- Skill `write-tests`

Dodali smo pravila za zasebne podatke, sočasne zahteve, testiranje migracij, izolirano testno okolje in varno uporabo MCP orodij.

### Lastni MCP strežnik

Implementirali smo lokalni MCP strežnik v TypeScriptu z uradnim MCP SDK-jem.

Strežnik uporablja obstoječi REST API aplikacije GetAd in namenski uporabniški račun podjetja.

Orodja:

- `list_my_quests` – pridobivanje questov podjetja.
- `list_approved_submissions` – pridobivanje odobrenih oddaj.
- `add_submission_feedback` – zapis povratne informacije.

Vir: `getad://data-model`.

Podrobna dokumentacija je na voljo v [mcp-server/README.md](mcp-server/README.md).

### Demonstracija agenta

Uporabili smo Codex CLI 0.174.0 in model GPT-6.2-Sol.

Agent je prebral podatkovni model, poiskal quest in odobreno oddajo brez povratne informacije. Pred zapisom komentarja je zahteval potrditev uporabnika.

Po potrditvi je komentar shranil in s ponovnim klicem orodja preveril uspešnost zapisa.

Demonstracija je vključevala štiri klice MCP orodij in branje enega vira. Rezultat smo preverili tudi v uporabniškem vmesniku aplikacije.

### Testiranje

- 80 uspešnih backend testov, vključno z integracijskimi testi.
- 22 uspešnih frontend testov.
- Uspešno preverjanje ESLint.
- Uspešno kompajliranje frontend aplikacije in MCP strežnika.
- Testiranje migracij na lokalni PostgreSQL bazi.
- Ročno testiranje uporabniškega vmesnika.
- Testiranje MCP strežnika z MCP Inspectorjem.
- Uspešna demonstracija z agentom Codex.

### Težave in rešitve

Pri povezovanju MCP strežnika s Codexom je prišlo do težave s posredovanjem okoljskih spremenljivk.

Težavo smo rešili z lokalno datoteko `.env` in možnostjo `--env-file` v Node.js. Poverilnice niso vključene v Git repozitorij.

CI/CD konfiguracijo smo dopolnili s preverjanjem kompajliranja MCP strežnika. Docker konfiguracijo backenda smo dopolnili z izvajanjem Prisma migracij pred zagonom aplikacije.

### Znane omejitve

NPM audit je zaznal štiri ranljivosti visoke stopnje v tranzitivnih odvisnostih Prisma. Samodejna odprava zahteva večjo nadgradnjo Prisma, zato je potrebna ločena obravnava in testiranje.

Produkcijske migracije in spremenjeni CI/CD postopek še niso bili preverjeni v produkcijskem okolju.
