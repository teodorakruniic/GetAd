---
name: add-api-endpoint
description: Uporabi ta skill pri dodajanju ali spreminjanju REST API končnih točk v GetAd backendu.
---

# Dodajanje API končne točke

## Namen

Zagotoviti enoten postopek dodajanja varnih in testiranih API končnih točk.

## Postopek

1. Preberi AGENTS.md in specifikacijo funkcionalnosti.
2. Preglej obstoječe Express poti in način dostopa do baze.
3. Določi HTTP metodo, URL, vhodne podatke in pričakovani odgovor.
4. Preveri avtentikacijo in potrebna uporabniška dovoljenja.
5. Implementiraj končno točko v skladu z obstoječo strukturo.
6. Za dostop do podatkov uporabi Prisma.
7. Dodaj validacijo vhodnih podatkov.
8. Uporabi ustrezne HTTP statusne kode.
9. Dodaj teste za uspešne in neuspešne zahteve.
10. Zaženi lint in teste.

## Pravila

- Uporabljaj obstoječo JWT avtentikacijo.
- Zasebna polja pridobi z eksplicitno projekcijo Prisma (`select`) samo v dovoljenih poizvedbah. Telo odgovora sestavi iz izrecno dovoljenih polj, tudi pri ugnezdenih relacijah.
- Ob dodajanju ali spremembi zasebnih podatkov preglej vse obstoječe API odgovore, vključno z napakami, in preveri, da ne razkrivajo zasebnih polj, vrednosti ali metapodatkov nepooblaščenim uporabnikom.
- Na odgovorih poti, ki lahko vrne občutljive podatke, nastavi `Cache-Control: private, no-store`, tudi kadar posamezen odgovor teh podatkov ne vsebuje.
- Pri spremembah podatkov preveri sočasne zahtevke za isti zapis, zlasti podvojene vnose in zapise ob sočasni spremembi stanja. Preveri izide zahtevkov in končno stanje zapisa.
- Uporabljaj obstoječi format API odgovorov.
- Ne spreminjaj podatkovnega modela ali migracij brez potrditve.
- Ne uporabljaj produkcijske baze za testiranje.

## Preverjanje

V direktoriju backend izvedi:

    npm run lint
    npm run test

Poročaj o dodanih končnih točkah, testih in rezultatih preverjanja.
