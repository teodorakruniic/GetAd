# Tehnični načrt za US-16 – Iskanje questov po ključnih besedah

## Obstoječa izvedba

- Domača stran ([Home.jsx](../../../frontend/src/pages/Home.jsx)) za ustvarjalce in administratorje ob nalaganju pokliče `GET /api/quests` brez parametrov in prikaže vse vrnjene kartice. Podjetja preusmeri na »Moji questi«, neprijavljenim pa prikaže predstavitev.
- [Pot za queste](../../../backend/src/routes/quests.js) zahteva vlogo `creator` ali `admin`, izbere zapise s stanjem `open`, jih razvrsti po `created_at` padajoče in vrne polje questov z imenom podjetja in prvo sliko. [Registracija poti](../../../backend/src/index.js) pred usmerjevalnikom uporabi `closeExpiredQuests`, ki pretekle odprte queste prestavi v `judging`.
- [US-08](../../05-uporabniske-zgodbe.md#us-08-brskanje-po-questih) in [WF-01](../../wireframes/WF-01-seznam-questov.png) opisujeta predvideno brskanje. Potrjeni obseg US-16 vključuje štiri nove funkcionalnosti seznama: iskanje po ključnih besedah, filtre po nagradi in roku, izbiro razvrstitve ter paginacijo. Obstoječi vrstni red od najnovejših ostane privzeta izbira.

## Frontend

1. Nad kartice v `Home.jsx` dodati dostopno polje »Išči po naslovu ali opisu«. Iskanje sprožiti z oddajo obrazca prek gumba »Uporabi« ali tipke Enter. Gumb »Počisti iskanje« naj odstrani samo iskalni izraz, ohrani uporabljene filtre in razvrstitev ter takoj naloži prvo stran (AC-01, AC-05).
2. Ob iskanju prikazati meje nagrade, najpoznejši rok in izbiro razvrstitve. Zahtevek sestaviti z `URLSearchParams` iz uporabljenih vrednosti in strani. Ob uporabi spremenjenega izraza, filtrov ali razvrstitve ponastaviti stran na 1. Pri prehodu na drugo stran ohraniti vse uporabljene vrednosti.
3. Ohraniti kartice in povezave do podrobnosti. Pod kartice dodati premik na prejšnjo in naslednjo stran na podlagi podatkov o paginaciji. Ločeno prikazati nalaganje, napako zahtevka in uspešen prazen rezultat. Pri praznem iskanju prikazati »Ni najdenih questov« (AC-04). Prekiniti zastarele zahtevke in zagotoviti, da samo zadnji zahtevek posodobi prikaz.

## API in backend

Razširiti obstoječi `GET /api/quests` z neobveznimi parametri. Veljajo obstoječa pravila dostopa iz ADR-0005.

| Parameter | Predlagana pogodba |
| --- | --- |
| `q` | En niz do 120 znakov po odstranitvi robnih presledkov. Prazen niz pomeni seznam brez iskalnega pogoja. |
| `minReward`, `maxReward` | Vključujoči spodnja in zgornja meja nagrade v EUR. Vrednosti so končna nenegativna decimalna števila, spodnja meja je lahko največ enaka zgornji. |
| `deadlineTo` | Najpoznejši rok kot veljaven koledarski datum `YYYY-MM-DD`, vključno s celim izbranim dnem. Pri pretvorbi uporabiti isti časovni okvir kot pri vnosu roka questa. |
| `sort` | `newest` (privzeto), `reward_desc` ali `deadline_asc`. |
| `page` | Pozitivno celo število z varnim izračunom odmika. Prisotnost parametra vključi paginacijo po 12 questov na stran. Frontend ga pošilja pri vsakem zahtevku seznama. |

Za neveljavno vrednost ali ponovljen podprt parameter vrniti `400` v obstoječi obliki `{ error }`. Uspešen odgovor brez `page` ohrani obstoječe polje questov. S parametrom `page` vrne `{ quests, page, pageSize, total, totalPages }`, pri čemer ima vsak quest obstoječo obliko. Stran za zadnjo vrne prazno polje s podatki o skupnem številu rezultatov. Če se je seznam med brskanjem skrčil, frontend enkrat zahteva zadnjo razpoložljivo stran.

V `backend/src/routes/quests.js` sestaviti pogoje Prisma za odprto stanje, še veljaven rok in izbrane filtre. Tem pogojem z logičnim AND dodati skupino OR za delno ujemanje v `title` ali `description` (`contains` in `mode: 'insensitive'`, AC-02, AC-03). Zajem enega referenčnega časa za poizvedbo in štetje dopolni obstoječe zapiranje ob branju po ADR-0007. Pri večbesednem vnosu iskati celoten vneseni niz kot podniz.

Vrstni red obdelave je filtriranje in iskanje, nato razvrščanje, nato paginacija. Pri enakih vrednostih izbranega kriterija uporabiti `id` kot dodatni ključ razvrščanja. Skupno število izračunati z istim pogojem `where` pred uporabo `skip` in `take` (AC-06). Uporabiti obstoječi Prisma model in parametrizirane poizvedbe v skladu z ADR-0003 in ADR-0004.

Izvedba in preverjanje uporabljata obstoječe odvisnosti. Morebitna nova odvisnost zahteva predhodno odobritev. Za teste uporabiti izključno izolirane podatke in lokalno okolje. Dostop do datotek `.env` in produkcijskih storitev je izključen.

## Testiranje

- **Frontend (Vitest).** Pokriti vnos in oddajo iskanja, kodiranje parametrov, prikaz delnih zadetkov iz naslova in opisa, sporočilo ob praznem rezultatu, ločen prikaz napake ter prezrt zastarel odgovor. Preveriti kombinacijo iskanja, filtrov in razvrstitve, prehod med stranmi in ponastavitev na prvo stran. Ob čiščenju preveriti, da zahtevek izpusti `q` ter ohrani filtre in razvrstitev. Obstoječi frontend testi pokrivajo pomožne funkcije. Za prikaz strani uporabiti komponentni preizkus z nadzorovanim odgovorom `fetch`.
- **Backend (Vitest).** Preveriti privzeti odgovor in razvrstitev, delno ujemanje v vsakem od obeh polj, različne velikosti črk, nič zadetkov, prazen ali manjkajoč `q`, kombinacijo filtrov, razvrstitev pri izenačenih vrednostih, mejo 12 zapisov, skupno število in stran zunaj obsega. Pokriti neveljavne parametre, izključitev neodprtih in preteklih questov ter obstoječe omejitve dostopa. Uporabiti nadomestek Prisma po vzoru `backend/tests/middleware.test.js` za pogodbo poti. Dejanska pravila ujemanja preveriti z izoliranimi testnimi podatki v lokalnem PostgreSQL.
- **Po izvedbi.** V `frontend/` zagnati `npm run lint`, `npm run test` in `npm run build`. V `backend/` zagnati `npm run lint` in `npm run test`.

## Tveganja in robni primeri

- PostgreSQL pri iskanju podniza lahko obravnava `%`, `_` in poševnico nazaj kot posebne znake. Obravnavati jih kot dobesedni vnos in preveriti obnašanje v lokalnem PostgreSQL. Preveriti tudi ujemanje velikih in malih črk pri slovenskih šumnikih.
- Rok lahko poteče med zahtevkoma za sosednji strani. Dodaten ključ razvrščanja stabilizira vrstni red pri izenačenju, spremembe podatkov pa še vedno lahko premaknejo zadetke med stranmi. Preveriti mejni primer roka, ki je enak referenčnemu času, ter okrevanje po skrčenju seznama.
- Iskanje podniza po dveh poljih in štetje zadetkov lahko pri večjem številu questov upočasnita zahtevek. Med preverjanjem izmeriti odziv na reprezentativnih lokalnih podatkih.

## Projektni veščini

- [add-api-endpoint](../../../.agents/skills/add-api-endpoint/SKILL.md) za pogodbo obstoječe poti, validacijo, dovoljenja in dostop prek Prisma.
- [write-tests](../../../.agents/skills/write-tests/SKILL.md) za teste v Vitest in preverjanja obeh delov aplikacije.
