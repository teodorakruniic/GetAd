# Tehnični načrt za US-13 – Povratna informacija na oddajo

Tehnični načrt je potrjen. Začetek implementacije je vezan na potrditev [izvedbenih nalog](tasks.md). Obseg določa [specifikacija US-13](spec.md). Za pogodbo REST in avtorizacijo je uporabljen skill `add-api-endpoint`, za testne scenarije in izolacijo pa `write-tests`.

## 1. Trenutno stanje

- `Submission` ima obvezna `quest_id` in `creator_id`, unikatni par teh dveh polj ter stanja `pending`, `approved`, `rejected` in `withdrawn`. Lastnika questa določa `Quest.company_id → Company.user_id`. `rejection_reason` je razlog zavrnitve administratorja. Podatkovni model in začetna migracija še nimata povratnih informacij podjetja. [Podatkovni model](../../03-podatkovni-model.md) · [Prisma shema](../../../backend/prisma/schema.prisma)
- `GET /api/quests/:id/submissions` je omejen na podjetje, preveri lastništvo questa in vrne odobrene oddaje z imenom ustvarjalca. `GET /api/quests/:id` za ustvarjalca vrne `my_submission` po paru questa in prijavljenega uporabnika. Podrobnost questa za zmagovalca izbere samo ID, naslov in prikazno ime. [Poti questov](../../../backend/src/routes/quests.js)
- Ustvarjalec lahko do roka uredi tudi odobreno oddajo, ki se ob tem vrne v `pending`, ali jo umakne v `withdrawn`. Moderacija odloča o oddajah v `pending`. Moderacijski seznam, odobritev, zavrnitev ter odgovori ob ustvarjanju, urejanju in umiku danes vračajo Prisma zapise oddaj. Video ima ločeno preverjanje dostopa in ga administrator lahko predvaja. [Poti oddaj](../../../backend/src/routes/submissions.js) · [Moderacija](../../../backend/src/routes/admin.js)
- Express uporablja JWT v piškotku `token`. `requireAuth` za vsak zaščiten zahtevek preveri podpis, prebere uporabnika, upošteva blokado in preveri zahtevano vlogo. Na poteh za queste, oddaje in moderacijo `closeExpiredQuests` prestavlja odprte queste po roku v `judging`. [Arhitektura](../../04-arhitektura-in-tehnoloski-sklad.md) · [ADR-0005](../../adr/0005-prijava-z-jwt.md) · [ADR-0007](../../adr/0007-preverjanje-roka-ob-branju.md)
- Podjetje uporablja `QuestSubmissions` na `/questi/:id/oddaje`, kjer so kartice z videi in ločen izbor zmagovalca v stanju `judging`. Ustvarjalec v `QuestDetail` vidi svojo oddajo prek `MySubmission`, ki po urejanju ali umiku trenutni zapis v celoti nadomesti z odgovorom API-ja. Ta mesta ustrezajo WF-04 in WF-02. WF-05 prikazuje ločen proces moderacije. [Frontend poti](../../../frontend/src/App.jsx) · [Skice](../../06-wireframes.md)
- Backend ima Vitest teste middlewarea, HTTP teste seznama questov z nadomestkom Prisma in pogojni integracijski test iskanja z lokalnim PostgreSQL. Frontend ima teste pomožnih funkcij in test pogleda `Home` z jsdom, `createRoot`, `act`, `MemoryRouter` in nadomestkom `fetch`. US-13 še nima namenskih testov. [Backend testi](../../../backend/tests) · [Frontend testi](../../../frontend/src/tests)

## 2. Predlagani podatkovni model in migracija

Dodati model `SubmissionFeedback`, preslikan v tabelo `submission_feedback`. Zasebni tekst bo v ločeni relaciji, ki jo mora poizvedba izrecno zahtevati. To prepreči samodejno vključitev komentarja ob serializaciji obstoječih Prisma zapisov oddaj. [ADR-0003](../../adr/0003-postgresql-podatkovna-baza.md) · [ADR-0004](../../adr/0004-prisma-za-dostop-do-baze.md)

| Polje | Predlagana definicija |
| --- | --- |
| `submission_id` | `Int`, primarni in tuji ključ na `submissions.id`. Največ ena povratna informacija na oddajo. Predlagan `ON DELETE CASCADE` ob dejanskem brisanju oddaje. Umik je sprememba stanja. |
| `author_company_id` | Obvezen `Int`, tuji ključ na `companies.id`, `ON DELETE RESTRICT`. Ob nastanku se določi iz lastništva questa na strežniku. Ohranjen ID avtorja prepreči, da bi morebitni bodoči prenos lastništva razkril obstoječi komentar novemu lastniku. |
| `comment` | Obvezen `String @db.VarChar(500)`. V migraciji dodati `CHECK (char_length(comment) BETWEEN 1 AND 500)`. Odstranitev robnih praznin in zavrnitev besedila, sestavljenega samo iz praznin, uveljavi aplikacija. |
| `created_at` | `DateTime @default(now())`. V API-ju se serializira kot niz ISO 8601 v UTC. |

Dodati neobvezno povratno relacijo `Submission.feedback` in povratno zbirko na `Company`. Relacija do ustvarjalca je že določena prek oddaje. Za predvidene poizvedbe zadostuje primarni ključ na `submission_id`.

Model in priprava aditivne migracije sta odobrena. Po potrditvi nalog pripraviti migracijo in pregledati SQL za tabelo, tuja ključa, privzeti čas in omejitev dolžine. Stare oddaje v dovoljenih odgovorih dobijo `feedback: null`. Preveriti svežo bazo in nadgradnjo baze s predhodno migracijo ter obstoječimi oddajami. Migracijo uporabiti in Prisma Client regenerirati v izoliranem lokalnem okolju z izrecno testno povezavo. Pri umiku aplikacijske izdaje lahko starejša aplikacija deluje ob dodatni tabeli, tako da že zapisani komentarji ostanejo shranjeni.

### Produkcijska migracija pred objavo

Različica cevovoda v repozitoriju ob potisku na `main` po uspešnih preverjanjih objavi slike v GHCR in sproži Render deploy hooka. Backend artefakt in slika vključujeta mapo `prisma`. Gradnja slike izvede `npx prisma generate`, zagon pa prek `npm start` zažene Express. V različicah workflowa, Dockerfileov in skript `package.json` v repozitoriju ni koraka `prisma migrate deploy`. README dokumentira `prisma migrate dev` za lokalno okolje. Ročni ali predzagonski postopek, nastavljen neposredno v Renderju, iz repozitorija ni razviden. [Workflow](../../../.github/workflows/ci-cd.yml) · [Dockerfile za objavo](../../../backend/Dockerfile.deploy) · [Backend skripte](../../../backend/package.json) · [README](../../../README.md)

**Za poznejšo odobritev pred objavo.** Potrditi, ali že obstaja upravljan postopek uporabe migracij. Če ga ni, predlagati en nadzorovan korak `prisma migrate deploy` z migracijami iste izdaje in preverjenim ciljem, preden začne nova različica backenda sprejemati promet. Ob neuspešni migraciji ustaviti nadaljevanje objave in ohraniti prejšnjo različico. Sedanja naloga pokriva pregled datotek v repozitoriju. Produkcijska izvedba in morebitna sprememba Render, Docker ali CI/CD konfiguracije zahtevata ločeno odobritev.

## 3. REST in avtorizacija

### Dodajanje

`POST /api/quests/:questId/submissions/:submissionId/feedback` v obstoječem usmerjevalniku questov. Telo JSON ima eno polje `comment`. Uspeh vrne `201 Created` in podatke le o novem zapisu.

```json
{
  "submission_id": 41,
  "feedback": {
    "comment": "Uvod hitro pritegne pozornost. Na koncu dodaj jasnejši poziv k dejanju.",
    "created_at": "2026-12-08T10:15:00.000Z"
  }
}
```

1. Uporabiti `requireAuth('company')`. Identiteto vzeti iz `req.user.id`. Oba ID-ja v poti morata biti decimalni pozitivni celi števili največ `2147483647`. Validacijo opraviti pred pretvorbo oziroma pred uporabo ID-jev v Prisma poizvedbi.
2. Preveriti oddajo z navedenim `submissionId`, povezavo s podanim `questId` in `submission.quest.company.user_id === req.user.id`. Zahtevati `submission.status === 'approved'` in izrecno dovoliti samo `open`, `judging` in `closed` za quest. Podatek o podjetju za zapis vzeti iz preverjene relacije. Pravice, stanji in povezave se preverjajo ob vsakem zahtevku.
3. V kratki transakciji zakleniti vrstico oddaje pred branjem odločilnega stanja ter preverjanjem in ustvarjanjem zapisa. Uporabiti parametrizirano Prisma poizvedbo za zaklep vrstice `FOR UPDATE`, obseg predhodno omejiti na par ID-jev in lastnika. Urejanje in umik tudi posodabljata to vrstico, zato se sprememba stanja in zapis komentarja izvedeta v določenem vrstnem redu. Če sprememba stanja zmaga, se zahtevek za komentar zavrne. Če zmaga zapis, velja spodaj predlagano pravilo za obstoj komentarja ob poznejši spremembi stanja. Pri morebitni prihodnji uvedbi prenosa lastništva bo treba transakcijsko zavarovati tudi to spremembo.
4. Primarni ključ prepreči dvojni zapis. Konflikt unikatnosti na `submission_id` preslikati v `409`. Začasen dvom po omrežni napaki razrešiti s ponovnim branjem obstoječega seznama. Ponovni POST po uspešnem zapisu vrne konflikt in ohrani prvotni komentar.

| Status | Pomen |
| --- | --- |
| `400` | Neveljaven ID, neveljaven JSON ali komentar, ki ne izpolnjuje pravil validacije. |
| `401` | Manjkajoča, neveljavna ali potekla seja oziroma nedostopen ali blokiran račun. |
| `403` | Seja pripada veljavnemu uporabniku brez vloge `company`. |
| `404` | Quest ali oddaja manjka, pripada drugemu podjetju ali se oddaja ne ujema z ID-jem questa. Za vse primere isto sporočilo. |
| `409` | Oddaja ni odobrena, quest je zunaj dovoljenih stanj ali komentar že obstaja. Ti odgovori so dovoljeni šele po preverjenem lastništvu. |
| `413` / `415` | Preveliko telo po obstoječi omejitvi Express ali nepodprta vrsta vsebine. Sprejme se `application/json`. |
| `500` | Nepričakovana strežniška napaka. Odgovor vsebuje splošno sporočilo. |

Za napake funkcionalnosti uporabiti obstoječo obliko `{ "error": "Sporočilo v slovenščini." }`. Ker trenutno globalni `express.json()` zavrne neveljaven JSON in prevelika telesa pred usmerjevalnikom, za to pot predvideti omejeno preslikavo relevantnih napak razčlenjevalnika v isti format. Odgovori in dnevniki napak ne smejo vključevati telesa zahtevka, vsebine komentarja ali podrobnosti Prisma.

### Branje

- `GET /api/quests/:id/submissions` ohrani polje odobrenih oddaj obstoječe oblike. Za prijavljenega lastnika vrne `feedback: { comment, created_at }`, če je njegovo podjetje avtor komentarja, sicer `feedback: null`. Relacijo pridobiti v poizvedbi seznama z omejenim izborom polj brez posameznih poizvedb za kartice. Interni ID avtorja uporabiti za preverjanje in ga izpustiti iz odgovora.
- `GET /api/quests/:id` vrne enako obliko `feedback` znotraj `my_submission` za avtorja oddaje. Pogoj `creator_id = req.user.id` je del poizvedbe. Če ustvarjalec na questu nima oddaje, ostane `my_submission: null`. Ločen GET za komentar v tej fazi ni potreben.

### Branje po umiku

Pregled kode potrjuje, da umik spremeni stanje obstoječe vrstice v `withdrawn`, podrobnosti questa pa poiščejo lastno oddajo po paru `quest_id` in `creator_id` brez filtra stanja. `MySubmission` po uspešnem umiku prek `onChange(data)` zamenja celoten prikazani zapis. Zato mora odgovor na `POST /api/submissions/:id/withdraw` avtorju vrniti `status: "withdrawn"` skupaj z obstoječim `feedback`. Enak komentar mora vrniti poznejši `GET /api/quests/:id`, tudi po novi prijavi. Prikaz komentarja je odvisen od prisotnosti podatka, neodvisno od zmožnosti urejanja oddaje in roka questa. To je pregled obstoječe poti v kodi. Izvedbo potrdita test dejanskega zapisa v lokalno bazo in test prehoda prikaza po umiku. [Pot umika](../../../backend/src/routes/submissions.js) · [Podrobnosti questa](../../../backend/src/routes/quests.js) · [MySubmission](../../../frontend/src/components/MySubmission.jsx)

## 4. Validacija komentarja

- Sprejeti objekt JSON z enim obveznim poljem `comment`, katerega vrednost je niz. Zavrniti manjkajoče polje, `null`, nenizovne vrednosti, polje JSON na vrhu in dodatna polja. Na strežniku za zapis sestaviti izrecen izbor polj.
- Pretvoriti CRLF in CR v LF ter uporabiti `trim()` na robovih. Ohraniti notranje prelome vrstic in presledke. Nato zahtevati od 1 do 500 Unicode kodnih točk, na primer z iteracijo niza. Zavrniti NUL in neparne nadomestne znake UTF-16 pred zapisom v PostgreSQL. Unicode normalizacije sestavljenih znakov ne izvajati.
- Enako normalizacijo, štetje in preverjanje uporabiti v brskalniku. Števec pod poljem naj odraža normalizirano besedilo. Vgrajeni `maxLength` šteje enote UTF-16, zato uporabiti programsko validacijo. Backend je odločilen pri vseh zahtevkih. Besedilo prikazati z Reactovim izpisom niza in prelomi vrstic brez vstavljanja HTML.

## 5. Zasebnost obstoječih odgovorov

Izrecno izbirati zasebno relacijo samo v dovoljenih poizvedbah. Obstoječi Prisma `include` izbere vsa skalarna polja modela, zato zaščita temelji tudi na ločeni tabeli. Pri spremembah uporabljati namensko sestavljene odgovore brez širjenja objekta relacije. Vsem odgovorom, ki lahko vsebujejo komentar, dodati `Cache-Control: private, no-store`, tudi različicam obeh bralnih poti brez komentarja.

| Obstoječa pot | Pravilo za povratno informacijo |
| --- | --- |
| `GET /api/quests/:id/submissions` | Odobrene oddaje lastnika. Komentar se vrne samo podjetju, ki ga je napisalo. |
| `GET /api/quests/:id` | Zasebni podatek samo v `my_submission` prijavljenega ustvarjalca. `winner` ohrani obstoječi omejeni izbor, tudi če gre za isto oddajo. |
| `POST /api/quests/:id/submissions` | Obstoječi odgovor nove oddaje brez relacije. |
| `PUT /api/submissions/:id` in `POST /api/submissions/:id/withdraw` | Po uspehu avtorju vrniti isti zasebni izbor kot pri branju njegove oddaje, ker frontend odgovor uporabi kot celoten nov zapis. Pri napaki se komentar izpusti. Dodati `no-store`. |
| `GET /api/admin/submissions` in `POST /api/admin/submissions/:id/{approve,reject}` | Izpustiti celotno relacijo, avtorja komentarja, čas in podatek o obstoju. Pravilo velja za vsak filter in za odgovore sprememb stanja, tudi če ima oddaja zgodovinski komentar. |
| `GET /api/submissions/:id/video` in poti referenčnih slik | Vračajo datoteke. Pravica do videa ali slike ne daje pravice do komentarja. |
| Seznami questov, `/mine`, urejanje in pošiljanje questa v pregled, izbor zmagovalca, moderiranje questov, API avtentikacije in `/api/health` | Obstoječe projekcije oziroma odgovori brez relacije. Pri regresiji posebej preveriti objavo in prikaz zmagovalca. |

V Reactu hraniti komentar in osnutek v stanju trenutnega pogleda. Ob spremembi questa ali prijavljene identitete ponastaviti pogled in preprečiti, da bi zakasneli odgovor starega zahtevka posodobil trenutno stran. Pri odjavi zasebnih podatkov ne hraniti v trajni shrambi brskalnika.

## 6. Uporabniški vmesnik

**Podjetje.** V `QuestSubmissions.jsx` na vsaki odobreni kartici prikazati shranjeni komentar ali obrazec »Povratna informacija« z označenim večvrstičnim poljem, števcem in gumbom »Pošlji povratno informacijo«. Osnutek, napaka in stanje pošiljanja pripadajo posamezni oddaji. Med pošiljanjem onemogočiti ponovni klik. Po `201` posodobiti samo zadevno kartico s strežniškim odgovorom in prikazati »Povratna informacija je shranjena.« Pri neuspehu ohraniti vnos in ponuditi ponovno branje seznama ob konfliktu ali nejasnem izidu pošiljanja. Preveriti `res.ok` pri začetnem branju in ločiti nalaganje, prazen seznam ter napako. Obrazec za komentar in potrditev zmagovalca imata ločena dejanja.

**Ustvarjalec.** V `MySubmission.jsx` pod stanjem oddaje dodati razdelek »Povratna informacija podjetja«, kadar `my_submission.feedback` vsebuje komentar. Vsebina prihaja iz zaščitenega odgovora podrobnosti questa ter se ohrani v prikazu po dovoljenem urejanju ali umiku. Podatek se ob ponovnem obisku pridobi iz baze prek REST. Komentar je ločen od razloga moderacijske zavrnitve in prikaza zmagovalca.

Uporabiti obstoječe sloge kartic, dostopne oznake polj, vidno napako ob polju ter primerno obvestilo bralnikom zaslona ob končanem pošiljanju. Preveriti uporabo s tipkovnico ter prikaz dolgih besed in več vrstic na ozkih zaslonih. [ADR-0002](../../adr/0002-react-za-uporabniski-vmesnik.md) · [WF-04](../../wireframes/WF-04-izbor-zmagovalca.png) · [WF-02](../../wireframes/WF-02-quest-in-oddaja.png)

## 7. Testni načrt

### Backend z nadomestki

Uporabiti Vitest in vzorec lokalnega Express strežnika iz `questList.test.js`, z dejanskim `requireAuth`, testnim JWT in nadomestkom Prisma. Namestiti ustrezne usmerjevalnike v testno aplikacijo z razčlenjevanjem JSON in piškotkov. Kjer je pomembna sestava middlewarea, vključiti tudi `closeExpiredQuests` z nadomestkom. Import produkcijskega zagona bi sprožil `dotenv/config` in poslušanje na vratih, zato uporabiti testno sestavo.

| Kriterij | Preverjanje |
| --- | --- |
| AC-01 | Lastnik in odobrena oddaja v vsakem od treh dovoljenih stanj questa vrneta `201` in zapis z ID-jem podjetja iz baze. Ponovitev vrne `409` in ohrani prvi zapis. |
| AC-02 | Tuj quest, tuja oddaja, napačen par ID-jev in manjkajoč zapis imajo isti `404`. Poskus z vlogo ustvarjalca ali administratorja vrne `403`. Manjkajoč, potekel ali neveljaven JWT in blokiran račun vrnejo `401`. |
| AC-03 | Za `pending`, `rejected` in `withdrawn` ter za questa v `draft` in `in_review` je odgovor `409`. V nobenem zavrnjenem primeru se komentar ne zapiše. |
| AC-04 | Primeri 0, 1, 500 in 501 kodnih točk, same praznine, obrezovanje, prelomi vrstic, šumniki, emoji in sestavljeni znaki. Preveriti napačne tipe, neveljaven JSON, NUL, neparni nadomestni znak, manjkajoče in dodatno polje ter neveljavne in prevelike ID-je. |
| AC-05 | Avtor dobi komentar samo pri svoji oddaji in v lastniških odgovorih urejanja in umika, drugi ustvarjalec na istem questu pa dobi samo svojo oddajo ali `null`. |
| AC-06 | Podjetje avtor vidi svoj komentar, drugo podjetje ga ne dobi. V surovih odgovorih moderacije, seznama questov, izbora in prikaza zmagovalca preveriti odsotnost unikatnega testnega komentarja in zasebnih polj. Pokriti tudi anonimnega uporabnika, blokado in `Cache-Control`. |
| AC-07 | Test HTTP z nadomestkom preveri, da ločeni zahtevki za branje uporabljajo poizvedbo po podatkih. Trajnost potrdi integracijski test. |

### Backend z lokalnim PostgreSQL

Po vzoru `questSearch.integration.test.js` zahtevati ločeno, izrecno testno povezavo in preveriti lokalni naslov ter namensko ime baze pred povezovanjem. Teste in generiranje odjemalca izvajati v izoliranem lokalnem okolju brez samodejnega uvoza datotek `.env`. Pri Prisma 6 preveriti tudi poti za samodejno nalaganje nastavitev generiranega odjemalca pred uvozom. Uporabiti testne račune in podatke. Za sočasne zahtevke uporabiti ločene povezave z lastnimi transakcijami in namensko čiščenje testnih zapisov.

- Preveriti migracijo na prazni bazi in nadgradnjo z že obstoječimi oddajami. Preveriti primarni ključ, oba tuja ključa ter omejitev dolžine na ravni baze.
- Zapisati komentar prek HTTP na odobreno oddajo odprtega questa. Kot avtor prebrati komentar, umakniti oddajo in preveriti `withdrawn` ter isti komentar v odgovoru umika in ob svežem GET. Po odjavi in ponovni prijavi znova pridobiti podrobnosti questa ter primerjati tekst in čas. V ločenih sejah drugega ustvarjalca in administratorja preveriti zasebnost (AC-05–07).
- Poslati dva konkurenčna POST-a z različnima komentarjema. Pričakovati en `201`, en `409` in en sam zapis s prvotno potrjeno vsebino. Pri tekmi z urejanjem oziroma umikom preveriti oba vrstna reda. Kadar sprememba stanja zmaga, zapis manjka. Kadar zapis zmaga, komentar ostane v bazi ter ga avtor vidi po spremembi stanja.

### Frontend z nadomestkom REST

Uporabiti obstoječi Vitest/jsdom pristop iz `Home.test.jsx` in testirati prave poglede prek njihovih obstoječih vhodov.

- `QuestSubmissions` naloži in prikaže obrazec le na primernih karticah. Zavrniti praznine in 501 znakov brez POST-a, poslati 500 znakov s pravilnim telesom in preveriti ujemanje števca z backendom. Po uspehu posodobiti samo pravo kartico, ob dvojni oddaji poslati en zahtevek ter prikazati shranjeni komentar pri svežem prikazu.
- Simulirati `409`, nedostopno sejo, napako seznama in zavrnjen `fetch`. Preveriti ohranjen osnutek pri napaki, sporočilo in usklajevanje po ponovnem branju. Preveriti, da zakasneli odgovor po menjavi questa ali računa ne pokaže vsebine prejšnjega pogleda. Potrditev zmagovalca še vedno kliče svojo pot.
- `QuestDetail` in `MySubmission` prikažeta komentar samo znotraj lastne oddaje, ob `null` ni razdelka, HTML podoben vnos se prikaže dobesedno, osveženi podatki po urejanju in umiku ohranijo prikaz. Preveriti obstoječo oddajo, moderacijski razlog in prikaz zmagovalca.

Po implementaciji v `backend/` samostojno izvesti `npm run lint` in `npm run test`, v `frontend/` pa `npm run lint`, `npm run test` in `npm run build`. V lokalni aplikaciji ročno pregledati vloge in pot od zapisa do osvežitve ter ponovne prijave. Ločeno poročati o rezultatih testov z nadomestki, z dejansko lokalno bazo ter o preskočenih preverjanjih in razlogih. Zaključek zahteva uspešna preverjanja in ročni pregled.

## 8. Potrjene odločitve in tveganja

| Področje | Potrjeno pravilo oziroma posledica za izvedbo |
| --- | --- |
| Število komentarjev in spremembe | En trajen komentar na oddajo, brez urejanja ali brisanja v US-13. Ponoven POST vrne `409`. |
| Stanje questa | Komentiranje na odobreni oddaji v `open`, `judging` ali `closed`, neodvisno od zmagovalca. Za `draft` in `in_review` zapis zavrne tudi neposreden klic API-ja. |
| Kaj se zgodi po urejanju, umiku ali ponovni moderaciji? | Komentar je vezan na oddajo in ostane viden njenemu avtorju. Podjetje ga prek svojega seznama ponovno vidi, če je ista oddaja spet odobrena. Novega komentarja na isto oddajo ni mogoče dodati. Pri urejanju se lahko vsebina oddaje medtem spremeni. Če mora komentar veljati samo za določeno različico, je potreben model različic in novo pravilo vidnosti. |
| Kdo lahko bere komentar? | Pri odločanju ima prednost AC-06 v [specifikaciji](spec.md), ki izrecno dovoljuje branje podjetju, ki je napisalo komentar, in avtorju oddaje. Splošni opis US-13 v uporabniških zgodbah izrecno omenja samo avtorja oddaje. Dostop podjetja poteka prek odobrenih oddaj njegovega questa. [Uporabniške zgodbe](../../05-uporabniske-zgodbe.md#us-13-povratna-informacija) |
| Kaj šteje kot znak? | Unicode kodne točke po normalizaciji prelomov vrstic in odstranitvi robnih praznin. Sestavljeni grafemi lahko štejejo več kot en znak. Pravilo je usklajeno z načinom štetja PostgreSQL za veljavno Unicode besedilo. |

Največje regresijsko tveganje je razkritje prek naknadno dodanega `include` za moderacijo ali zmagovalca. Eksplicitni izbor relacije in testi celih odgovorov pokrijejo obstoječe poti. Pri pisanju sta glavna robna primera sočasna sprememba stanja in večkratno pošiljanje. Zaklep vrstice, primarni ključ in ponovno branje po nejasnem izidu pokrijejo oba primera. Za piškotkovni POST uporabiti obstoječi način dostopa z istega izvora, sprejeti samo JSON ter preizkusiti zavrnitev obrazčne vsebine. Obstoječe nastavitve piškotkov, CORS in CI/CD ostanejo zunaj obsega US-13.

## 9. Poznejša uporaba prek lastnega MCP strežnika

REST je v tej fazi edini vmesnik. Poznejši lastni MCP strežnik lahko doda orodje za zapis s parametri `questId`, `submissionId`, `comment` in orodje za branje s parametroma `questId` in `submissionId`. Strežnik naj klice izvaja v imenu konkretnega prijavljenega uporabnika prek zaščitenega REST. Pri branju lahko ponovno uporabi obstoječi vlogi prilagojeni poti in izbere zahtevano oddajo. Če se kasneje pokaže potreba po branju posamezne povratne informacije, je možen namenski REST GET z istimi strežniškimi preverjanji. Enaka pravila veljajo za blokado, lastništvo, odobritev, zasebnost in napake.

Pred uvedbo MCP določiti način prenosa preverjene uporabniške identitete, ki ustreza obstoječi prijavi z JWT v `httpOnly` piškotku. To je ločena arhitekturna odločitev. Uporabniškega ID-ja ali vloge ne sprejemati kot dokaz identitete iz argumentov orodja. MCP naj uporablja REST z uporabniško identiteto, brez neposrednega dostopa do baze, skupne privilegirane seje ali vključevanja komentarjev v dnevnike. Rezultati orodij naj vsebujejo samo avtorizirane podatke, komentar pa naj se obravnava kot uporabniško besedilo. Poznejši testi MCP morajo ponoviti matriko vlog, preveriti konflikt ter potrditi, da ni zasebnih podatkov v napakah in dnevnikih.

## 10. Zaporedje izvedbe po odobritvi

1. Potrditi [izvedbene naloge](tasks.md) za že odobreni načrt, model in pripravo migracije.
2. Pripraviti in preveriti aditivno migracijo v izolirani lokalni bazi.
3. Dodati validacijo in transakcijski zapis ter razširiti avtorizirane odgovore. Hkrati preveriti projekcije obstoječih API-jev.
4. Dodati obrazec podjetja in prikaz ustvarjalca ter avtomatizirane scenarije iz testnega načrta.
5. Izvesti lint, teste, frontend build in lokalni ročni pregled po AC-01–07. Rezultate in morebitna odstopanja predati v ročni pregled.
