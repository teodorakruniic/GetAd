# Izvedbene naloge za US-16

Naloge si sledijo po številkah. Sprejemni kriteriji so v [specifikaciji](spec.md), parametri in oblika odgovorov pa v [tehničnem načrtu](plan.md). Izvedba se začne po potrditvi tega seznama.

Uporabiti izključno izolirane testne podatke. Preverjanja z bazo izvesti v namenskem lokalnem testnem okolju brez dostopa do datotek `.env` ali produkcijskih storitev. Za namestitev nove odvisnosti je potrebna predhodna odobritev. Podatkovna shema, migracije, nastavitve avtorizacije in cevovod CI/CD so zunaj obsega.

## T01 – Validacija parametrov API

- **Opis** V obstoječi poti `GET /api/quests` prebrati in preveriti `q`, `minReward`, `maxReward`, `deadlineTo`, `sort` in `page`. Ohraniti preverjanje vlog ter odgovor `400` v obliki `{ error }` za neveljavne vrednosti.
- **Datoteke** `backend/src/routes/quests.js`.
- **Merila** AC-02, AC-03, AC-05, AC-06.
- **Preverjanje** S testi T05 potrditi veljavne privzete vrednosti ter zavrnitev ponovljenih parametrov, predolgega izraza, napačnega datuma, obrnjenega razpona nagrade in neveljavne strani ali razvrstitve.
- **Veščina** `add-api-endpoint`.

## T02 – Iskanje in filtri v poizvedbi

- **Opis** Omejiti poizvedbo na odprte queste z veljavnim rokom. Združiti filtre nagrade in roka z delnim ujemanjem v naslovu ali opisu, neodvisno od velikosti črk. Robne presledke odstraniti, posebne znake vzorca obravnavati dobesedno.
- **Datoteke** `backend/src/routes/quests.js`.
- **Merila** AC-02, AC-03, AC-05, AC-06.
- **Preverjanje** S T05 in T06 potrditi zadetke samo v naslovu ali samo v opisu, izključitev preteklih in neodprtih questov, kombinacijo filtrov ter enakovrednost praznega izraza in manjkajočega `q`.
- **Veščina** `add-api-endpoint`.

## T03 – Razvrščanje in paginacija v API

- **Opis** Dodati tri načine razvrščanja in dodatni ključ `id` pri izenačenju. Ob zahtevi za stran vrniti do 12 questov in podatke o paginaciji. Za štetje uporabiti isti pogoj kot za izbor questov. Brez `page` vrniti polje questov.
- **Datoteke** `backend/src/routes/quests.js`.
- **Merila** AC-06.
- **Preverjanje** S T05 potrditi vse tri vrstne rede, stabilno razvrstitev pri izenačenju, obe obliki odgovora, pravilno skupno število in prazno stran zunaj obsega.
- **Veščina** `add-api-endpoint`.

## T04 – Iskanje, kontrole brskanja in stanja seznama

- **Opis** V domači pogled dodati iskalno polje, oddajo in čiščenje iskanja, filtre, izbiro razvrstitve ter gumba za premik med stranmi. Ob spremembi nastavitev naložiti prvo stran in ob navigaciji ohraniti uporabljene parametre. Ločiti nalaganje, napako in prazen rezultat. Preprečiti prepis prikaza z zastarelim odgovorom in ob skrčenju seznama zahtevati zadnjo razpoložljivo stran.
- **Datoteke** `frontend/src/pages/Home.jsx`.
- **Merila** AC-01, AC-02, AC-03, AC-04, AC-05, AC-06.
- **Preverjanje** S T07 potrditi oddajo z Enter in gumbom, predvidene parametre zahtevkov, prikaz »Ni najdenih questov«, ohranitev filtrov ob čiščenju in pravilno navigacijo. V lokalnem prikazu preveriti dostopnost kontrol s tipkovnico.
- **Veščina** `write-tests`.

## T05 – Avtomatizirani testi pogodbe API

- **Opis** Z Vitest in nadomestkom Prisma pokriti parametre, pogoje poizvedbe, oblike odgovorov, razvrstitev, paginacijo ter obstoječa dovoljenja. Uporabiti neodvisne testne primere z izmišljenimi questi.
- **Datoteke** Nova `backend/tests/questList.test.js`.
- **Merila** AC-02, AC-03, AC-04, AC-05, AC-06.
- **Preverjanje** V `backend/` zagnati `npm run test -- tests/questList.test.js`. Preveriti tudi 12 zapisov na prvi strani, zadetek na drugi strani in nič zadetkov pri kombiniranih pogojih.
- **Veščini** `add-api-endpoint`, `write-tests`.

## T06 – Avtomatizirani testi ujemanja v PostgreSQL

- **Opis** Z obstoječima Vitest in Prisma preveriti dejansko ujemanje v namenski lokalni testni bazi. Test naj prejme povezavo iz okolja izvajanja in uporabi lastne izolirane zapise. Lokalne integracijske teste z bazo zagnati namensko, da običajen zagon testov ostane mogoč brez baze.
- **Datoteke** Nova `backend/tests/questSearch.integration.test.js`.
- **Merila** AC-02, AC-03, AC-04, AC-06.
- **Preverjanje** Z lokalno testno povezavo zagnati `npm run test -- tests/questSearch.integration.test.js` iz `backend/`. Potrditi delno ujemanje v naslovu in opisu, šumnike, dobesedni pomen znakov `%`, `_` in poševnice nazaj, prazen izid ter kombinacijo nagrade in roka.
- **Veščini** `add-api-endpoint`, `write-tests`.

## T07 – Avtomatizirani testi uporabniškega vmesnika

- **Opis** Z Vitest in nadzorovanimi odgovori `fetch` pokriti prikaz zadetkov, zahteve ob spremembah iskanja in brskanja ter stanja seznama. Pred izvedbo preveriti možnosti komponentnega testiranja z razpoložljivimi orodji. Če je za izbrani način potrebna nova odvisnost, pred namestitvijo pridobiti odobritev.
- **Datoteke** Nova `frontend/src/tests/Home.test.jsx`.
- **Merila** AC-01, AC-02, AC-03, AC-04, AC-05, AC-06.
- **Preverjanje** V `frontend/` zagnati `npm run test -- src/tests/Home.test.jsx`. Preveriti prikaz vrnjenih zadetkov, prazno stanje, napako, čiščenje iskanja ob aktivnih filtrih, prehod med stranmi, ponastavitev strani ter kasnejši prihod zastarelega odgovora.
- **Veščina** `write-tests`.

## T08 – Končno preverjanje

- **Opis** Zagnati projektna preverjanja in zabeležiti rezultate. Z izoliranimi podatki preveriti celoten potek od iskalnega polja do paginiranih rezultatov.
- **Datoteke** Za to nalogo ni predvidenih sprememb datotek.
- **Merila** AC-01, AC-02, AC-03, AC-04, AC-05, AC-06.
- **Preverjanje** V `backend/` zagnati `npm run lint` in `npm run test`. V `frontend/` zagnati `npm run lint`, `npm run test` in `npm run build`. Preveriti tudi rezultat namenskega zagona T06. V lokalnem prikazu uporabiti iskanje, filter, razvrstitev in drugo stran, nato počistiti iskanje in potrditi vrnitev na prvo stran z aktivnimi filtri.
- **Veščini** `add-api-endpoint`, `write-tests`.
