# 006 – Skladnost združenih sprememb

Vzdrževalec po združitvi potrebuje sledljiv pregled sprememb, ne da bi agent posegal v kodo ali objavo.

- AC-01 Pregled se zažene ob združitvi v main, tudi za PR iz forka. Zaprtje brez združitve, druga ciljna veja in neposreden push ne sprožijo presoje.
- AC-02 Pregled se nanaša na spremembe konkretnega PR in stanje ob združitvi. Merila izhajajo iz ustreznih spec.md in sprejetih ADR-jev. Predloga ADR je izključena.
- AC-03 Povzetek loči skladne, neskladne in nepresojene primere. Za vsako odstopanje navede pot, vrstice, revizijo, zahtevo ali ADR, opaženo vedenje in predlog popravka.
- AC-04 Za dokazane kršitve se prek safe-outputs odpre največ en skupen issue na zagon. Nejasnosti, nedostopni podatki in tehnične napake sami ne upravičujejo issueja.
- AC-05 Vsebina PR je nezaupanja vreden vhod. Agent ne izvaja pregledovane kode, ne spreminja repozitorija in ne razkriva občutljivih podatkov.
- AC-06 Lokalni skill uporabi enaka merila brez objave. Zgodovinski preizkus uporablja PR #11.
- AC-07 Pri merge, squash in rebase se pregled veže na končni SHA združitve na main. Več commitov istega PR, ponovni zagon ali ponovljena povezava API ne smejo ustvariti dodatne presoje ali podvojenega issueja.
- AC-08 Ročni zagon na main sprejme številko združenega PR v tem repozitoriju. Presoja uporablja potrjeni SHA združitve, tudi če se je main medtem premaknil. Druga veja, dodatni kontekst in neveljavni vhodi ustavijo pregled.
- AC-09 Po tehnični napaki je dovoljena ponovitev vseh opravil. Obe poti pred zagonom agenta preverita predhodne uspehe. Ob izklopljenem usmerjanju AWF prepustimo izbiro modela Copilotu.
