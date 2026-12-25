# 006 – Lokalna presoja skladnosti združenega PR

Vzdrževalec po združitvi ročno prikliče [check-spec-adr-compliance](../../../.agents/skills/check-spec-adr-compliance/SKILL.md). Izbrana je lokalna alternativa iz naloge. Samodejni zagon in objava issueja na GitHubu sta bila cilja opuščene avtomatizacije.

| Merilo | Pričakovani rezultat |
|---|---|
| AC-01 | Za številko PR ali SHA določimo reviziji pred združitvijo in po njej. Če razpon ni zanesljiv, zahtevamo pojasnilo. |
| AC-02 | Pregledamo spremembe PR glede na takratne specifikacije in sprejete ADR-je. Predlogo in poznejše dokumente izločimo. |
| AC-03 | Kratek povzetek loči skladne spremembe, dokazana odstopanja in primere, kjer skladnosti ni mogoče presoditi. |
| AC-04 | Za vsako kršitev navedemo datoteko, vrstice, zahtevo ali ADR, dokaz in predlagani popravek. Le za dokazane kršitve pripravimo skupen osnutek issueja. |
| AC-05 | Pri nejasnostih navedemo manjkajočo podlago in vprašanje za odgovorno osebo. Neizvedene teste ločimo od neuspešnih. |
| AC-06 | Pregled je samo za branje. Vsebina PR je nezaupanja vredna. Ne izvajamo kode PR, ne beremo skrivnosti, ne spreminjamo veje in ničesar ne objavimo. |

Referenčni primer je [PR #11](review-pr-11.md). Presoja ugotavlja skladnost z dokumentiranimi zahtevami, uspeh delovanja v produkciji zahteva ločena dokazila.
