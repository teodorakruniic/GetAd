# 006 – Izvedba in dokazila

| Merilo | Preverjanje lokalnega skilla na PR #11 |
|---|---|
| AC-01 | Koraka 1–2. Potrjeni so enolična združitev, oba starša in seznam 34 sprememb. |
| AC-02 | Koraka 3–4. Upoštevani sta specifikaciji 001 in 002 ter vseh osem takrat sprejetih ADR-jev. |
| AC-03 | Korak 5. [Poročilo](review-pr-11.md) vsebuje povzetek in ločene presoje. |
| AC-04 | Korak 5. Odstopanje D1 ima navedeno omejitev, lokacijo, popravek in osnutek issueja. |
| AC-05 | Koraka 4–5. Poročilo loči nejasnosti o MCP in objavi ter statične dokaze od izvedenih testov. |
| AC-06 | Pregled je potekal brez izvajanja zgodovinske kode, menjave veje in objave issueja. |

## Stanje

- [x] Ohraniti obstoječi SKILL.md in ponoviti pregled na PR #11.
- [x] Pripraviti poročilo in navodila za ročno uporabo.
- [x] Preveriti obliko skilla s quick_validate. Vsi trije testi v `scripts/quality/spec-adr-review.test.mjs` so uspeli. Preverjajo zgodovinski razpon, reference in priklic iz README. Vsebina ugotovitev je preverjena z branjem kode.
- [x] Zabeležiti [tri neuspešne poskuse](plan.md) in odstraniti obe datoteki workflowa za skladnost iz delovnega drevesa.
- [ ] Po ročnem pregledu odločiti o objavi osnutka D1.
- [ ] Po združitvi v main preveriti, da se ob naslednjem PR ne zažene GetAd Spec and ADR Compliance.

Prejšnji odprti preizkus objave komentarja cfgaudit spada k [nalogi 005](../005-agent-security/tasks.md). Ta pregled ga ne potrjuje.
