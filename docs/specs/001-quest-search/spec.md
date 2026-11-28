# US-16 – Iskanje questov po ključnih besedah

## Namen

Ustvarjalcem omogočiti hitrejše iskanje zanimivih questov.

## Uporabniška zgodba

Kot ustvarjalec želim iskati odprte queste po ključnih besedah, da lahko hitro najdem queste, ki ustrezajo mojim interesom.

## Funkcionalne zahteve

- Na seznamu questov je prikazano iskalno polje.
- Iskanje poteka po naslovu in opisu questa.
- Iskanje ne razlikuje med velikimi in malimi črkami.
- Iskanje podpira delno ujemanje besed.
- Seznam dobi nove filtre po razponu nagrade in najpoznejšem roku.
- Seznam dobi novo izbiro razvrstitve po najnovejših questih, najvišji nagradi ali najbližjem roku. Privzeto so najnovejši questi prvi.
- Seznam dobi novo paginacijo z največ 12 questi na stran. Iskanje, filtri in razvrstitev se uporabijo pred paginacijo.

## Sprejemni kriteriji

- AC-01: Uporabnik lahko vnese ključno besedo v iskalno polje.
- AC-02: Prikazani so samo odprti questi, katerih naslov ali opis vsebuje iskano besedo.
- AC-03: Velike in male črke ne vplivajo na rezultate.
- AC-04: Če ni rezultatov, se prikaže sporočilo »Ni najdenih questov«.
- AC-05: Če uporabnik izbriše iskano besedo, se ponovno prikaže seznam questov ob upoštevanju aktivnih filtrov.
- AC-06: Uporabnik lahko išče, filtrira po nagradi in roku, izbere razvrstitev ter prehaja med stranmi z največ 12 questi. Ob prehodu med stranmi ostanejo iskanje, filtri in razvrstitev aktivni. Sprememba katere koli od teh nastavitev vrne prikaz na prvo stran.

## Omejitve

- Podatkovni model ostane nespremenjen.
- Nove migracije niso potrebne.
- Obstoječa avtentikacija in avtorizacija ostaneta nespremenjeni.
- CI/CD cevovod ostane nespremenjen.
- Uporabniški vmesnik je v slovenščini.

## Testiranje

Dodati je treba frontend in backend teste za iskanje, prazne rezultate, delno ujemanje ter kombinirano delovanje novih filtrov, izbire razvrstitve in paginacije.

Vsi obstoječi testi morajo ostati uspešni.
