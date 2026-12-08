# Izvedbene naloge za US-13 – Povratna informacija na oddajo

Naloge sledijo [potrjenemu tehničnemu načrtu](plan.md) in [specifikaciji](spec.md). Izvedba se začne po odobritvi tega seznama. Uporabiti skilla `add-api-endpoint` in `write-tests`. Delo z bazo poteka izključno v izoliranem lokalnem okolju z izrecno testno povezavo in brez uvoza datotek `.env`. Produkcijska objava in konfiguracija cevovoda imata ločeno odobritev.

## T01 – Podatkovni model

- **Odvisnosti** Odobritev izvedbenih nalog.
- **Opis** Modelirati en trajen komentar na oddajo in shraniti identiteto podjetja, ki ga je napisalo.
- **Pričakovane spremembe** V `backend/prisma/schema.prisma` dodati `SubmissionFeedback`, preslikavo na `submission_feedback` in povratni relaciji na `Submission` in `Company`. Uporabiti `submission_id` kot primarni in tuji ključ, `author_company_id` kot obvezni tuji ključ, `comment` kot `VarChar(500)` in `created_at` s privzetim časom.
- **Kriteriji zaključka** Shema je veljavna. Relacija oddaje je neobvezna, identiteta avtorja obvezna in druga povratna informacija na isti oddaji podatkovno onemogočena. Pravili brisanja ustrezata načrtu.

## T02 – Aditivna migracija in lokalna verifikacija

- **Odvisnosti** T01.
- **Opis** Pripraviti novo migracijo in preveriti tako svežo bazo kot nadgradnjo baze z obstoječimi oddajami.
- **Pričakovane spremembe** Nova datoteka `backend/prisma/migrations/<oznaka>/migration.sql` s tabelo, primarnim in tujima ključema, privzetim časom ter omejitvijo `char_length(comment)` od 1 do 500. Lokalno regenerirati Prisma Client. Uporabiti ločeno testno povezavo s preverjenim lokalnim naslovom in imenom baze.
- **Kriteriji zaključka** Migracija je pregledana in uspešna v obeh lokalnih scenarijih. Obstoječe oddaje ostanejo dostopne, predhodne migracije ostanejo nedotaknjene ter dodatna tabela je pripravljena za teste.

## T03 – Zapis komentarja in avtorizacija REST

- **Odvisnosti** T02.
- **Opis** Dodati preverjeno pot za zapis komentarja na odobreno oddajo v lasti podjetja.
- **Pričakovane spremembe** Dodati `POST /api/quests/:questId/submissions/:submissionId/feedback`, preveriti JWT, vlogo, ID-je, tip vsebine, JSON, normaliziran komentar in lastništvo. V kratki transakciji z zaklepom vrstice preveriti stanje oddaje in dovoljeno stanje questa ter ustvariti zapis. Preslikati napake v pogodbo API in dodati `no-store`.
- **Kriteriji zaključka** Lastnik na odobreni oddaji v `open`, `judging` in `closed` dobi `201`. Napačno lastništvo ali par ID-jev vrne `404`. Neprimerno stanje ali podvojeni vnos vrne `409`. Neveljaven komentar se zavrne. Urejanje in brisanje komentarja nimata izpostavljene poti (AC-01–04).

## T04 – Zasebnost odgovorov in branje po umiku

- **Odvisnosti** T02, T03.
- **Opis** Dodati zasebni izbor polj na dovoljenih poteh in pregledati vse obstoječe odgovore z oddajami.
- **Pričakovane spremembe** Razširiti seznam odobrenih oddaj lastnika in `my_submission` v podrobnostih questa. Ob urejanju ali umiku lastniku oddaje vrniti isti izbor `feedback`, vključno s časom. Na dovoljenih odgovorih nastaviti `Cache-Control: private, no-store`. Pri moderaciji, zmagovalcu, drugih odgovorih in napakah izpustiti zasebno vsebino ter metapodatke.
- **Kriteriji zaključka** Komentar prejmeta samo upravičena avtorja v skladu z matriko v načrtu. Avtor oddaje dobi `status: "withdrawn"` in isti `feedback` takoj ob umiku ter pri naslednjem GET. Ukrep umika ohrani vrstico komentarja. Drugi uporabniki in administrator podatka ne dobijo (AC-05–07).

## T05 – Obrazec za podjetje

- **Odvisnosti** T03, T04.
- **Opis** V obstoječi pogled odobrenih oddaj dodati vnos in prikaz shranjenega komentarja.
- **Pričakovane spremembe** V `QuestSubmissions.jsx` dodati obrazec na primerni kartici, števec po pravilih API-ja, lokalno validacijo, stanje pošiljanja, prikaz napak in ločeno posodobitev kartice po `201`. Ob konfliktu ali nejasnem izidu omogočiti ponovno branje. Zavarovati prehode med različnimi questi in sejami.
- **Kriteriji zaključka** Obrazec v slovenščini deluje s tipkovnico. Neveljaven vnos ne pošlje zahteve, sočasni klik ne podvoji POST-a, napaka ohrani osnutek in shranjeni komentar ob ponovnem obisku nadomesti obrazec. Izbor zmagovalca še deluje (AC-01, AC-04, AC-07).

## T06 – Prikaz za ustvarjalca

- **Odvisnosti** T04.
- **Opis** V podrobnostih questa prikazati povratno informacijo znotraj lastne oddaje.
- **Pričakovane spremembe** V `QuestDetail.jsx` in `MySubmission.jsx` uporabiti strežniške podatke pri prvem branju in po spremembah oddaje. Izpisati običajno besedilo s prelomi vrstic. Komentar prikazati tudi, če je oddaja umaknjena ali je urejanje onemogočeno.
- **Kriteriji zaključka** Avtor komentar vidi pred umikom, neposredno po potrditvi umika, po osvežitvi in po ponovni prijavi. Ob manjkajočem komentarju se razdelek ne izriše. Razlog zavrnitve in prikaz zmagovalca delujeta ločeno (AC-05–07).

## T07 – Backend testi z nadomestkom Prisma

- **Odvisnosti** T03, T04.
- **Opis** Pokriti pogodbo HTTP, validacijo in matriko pravic z Vitest, lokalno testno sestavo Express ter dejanskim JWT middlewareom.
- **Pričakovane spremembe** Namenski testi v `backend/tests/` za dovoljeni in zavrnjeni zapis, vse vloge, vsa relevantna stanja, napačne ID-je, blokado, 0/1/500/501 kodnih točk, napake JSON, podvojeni zapis, zasebne projekcije in glave predpomnjenja.
- **Kriteriji zaključka** Testi preverijo statuse, oblike odgovorov in odsotnost zapisov pri zavrnitvah. Pri umiku preverijo `withdrawn` z enakim komentarjem za avtorja. V celotnih odgovorih moderacije in pri zmagovalcu preverijo odsotnost komentarja in zasebnih metapodatkov (AC-01–07).

## T08 – Backend integracijski testi z lokalnim PostgreSQL

- **Odvisnosti** T02, T03, T04.
- **Opis** Preveriti dejanski zapis, trajnost, zasebnost in sočasnost z lokalno testno bazo ter izoliranimi računi.
- **Pričakovane spremembe** Dodati namenski Vitest integracijski test z varovalko za lokalni naslov in namensko bazo, brez samodejnega uvoza nastavitev iz datotek `.env`. Za konkurenčne zahtevke uporabiti ločene povezave in po testih počistiti testne zapise.
- **Kriteriji zaključka** Na odobreni oddaji odprtega questa podjetje zapiše komentar. Avtor vidi isti tekst in čas pred umikom, v odgovoru umika, ob svežem GET in po novi prijavi. Drugi ustvarjalec in administrator ga ne prejmeta. Dvojni POST ustvari en zapis. Testa tekme z urejanjem in umikom potrdita oba vrstna reda ter ohranitev zapisa, kadar komentar nastane prvi (AC-01, AC-03, AC-05–07).

## T09 – Frontend avtomatizirani testi

- **Odvisnosti** T05, T06.
- **Opis** Z Vitest in jsdom testirati oba pogleda z nadzorovanimi odgovori REST.
- **Pričakovane spremembe** Dodati teste pod `frontend/src/tests/` po vzoru `Home.test.jsx` za validacijo, pošiljanje, dvojni klik, napako, konflikt, zastarele odgovore in nalaganje že shranjenega komentarja. Pri ustvarjalcu simulirati dejanski klik in potrditev umika z odgovorom `withdrawn`.
- **Kriteriji zaključka** Test potrdi vidnost istega komentarja po zamenjavi zapisa zaradi umika in ob svežem prikazu umaknjene oddaje. Pokriti so odsotnost komentarja, dobesedni prikaz HTML podobnega besedila, prehodi uporabnikov in regresija izbora zmagovalca (AC-01, AC-04–07).

## T10 – Končna preverjanja in predaja

- **Odvisnosti** T01–T09.
- **Opis** Izvesti projektna preverjanja ter lokalni ročni pregled sprejemnih kriterijev. Predati ugotovitve o postopku produkcijske migracije.
- **Pričakovane spremembe** Zagnati `npm run lint` in `npm run test` v obeh projektih ter `npm run build` v `frontend/`. Zagnati namenski lokalni integracijski preizkus in zabeležiti rezultate ločeno od testov z nadomestki. V lokalnem vmesniku preveriti zapis, umik, osvežitev, ponovno prijavo in neprikaz komentarja drugim vlogam.
- **Kriteriji zaključka** AC-01–07 so preverjeni, lint, testi in gradnja uspejo ter ročni pregled je opravljen. Poročilo izrecno navede neuspešna ali preskočena preverjanja in razloge. Pred produkcijsko objavo mora biti ločeno potrjeno, kateri korak zagotovi uporabo migracije pred zagonom novega backenda. Ugotovitev in morebitna sprememba objavnega postopka se obravnavata po razdelku o produkcijski migraciji v načrtu.
