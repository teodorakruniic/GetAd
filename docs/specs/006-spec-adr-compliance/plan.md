# Postopek lokalnega pregleda

1. V lokalnem repozitoriju s potrebno zgodovino Git v Codex vnesi `$check-spec-adr-compliance Preglej združeni PR #11`. Za drugi pregled zamenjaj številko PR. Pregled ne potrebuje skrivnosti GitHub Actions ali zagona aplikacije.
2. Preveri identiteto združitve na main in primerjaj združeno drevo s prvim staršem. Pri squash ali rebase uporabi preverjen razpon PR. Če ga ni mogoče določiti, najprej pridobi oba SHA.
3. Preglej seznam spremenjenih poti in spremembe po področjih. Ne odpiraj poverilnic ali datotek okolja. Pri združeni reviziji preveri spec.md, vključno z omejitvami, ter sprejete ADR-je. Primerjaj tudi prejšnje zahteve, kadar so se spremenile. Načrt in naloge so dodatna razlaga.
4. Za vsako ugotovitev zapiši dokaz, presojo in po potrebi popravek ali vprašanje. Izloči predhodna odstopanja, ki jih PR ni uvedel. Preveri vrstice pri navedeni reviziji. Primer je [končno poročilo](review-pr-11.md).
5. Človek pregleda osnutek issueja in odloči o objavi. Pred objavo preveri, ali za isto ugotovitev že obstaja issue. Skill nima koraka za pisanje v GitHub.

Lokalno preverjanje `node --test scripts/quality/spec-adr-review.test.mjs` preveri zgodovinski razpon, dokumentirane reference in povezavo s skillom. Potrebuje zgodovino PR #11. Vsebinska presoja ostane naloga pregledovalca.

## Trije neuspešni poskusi GitHub Agentic Workflows

| Različica | Opaženi rezultat | Naslednja odločitev |
|---|---|---|
| [PR #16](https://github.com/teodorakruniic/GetAd/pull/16), `df928cb` | GitHub je ob začetku zavrnil `pull_request_target` zaradi privzete politike dogodkov javnega repozitorija. Agent se ni zagnal. | Politike nismo sprostili. Sprožilec smo zamenjali s push na main in preverjanjem povezanega PR prek GitHub API. |
| [PR #17, zagon 51797456151](https://github.com/teodorakruniic/GetAd/actions/runs/51797456151), popravek `cdf2871` | Preverjanje PR in aktivacija sta uspela. AWF je vrnil 78 med izbiro modela pred zagonom Copilota. Zaključno opravilo je ločeno poročalo o onemogočenih Issues. Dostop do celotne diagnostike ni bil na voljo, zato `no_route` ni potrjen. | Issues so bili pozneje omogočeni. Izklopili smo usmerjanje AWF, ohranili samodejno izbiro modela in dodali ročni pregled ter ponovitve. |
| [Popravek 2f4a728](https://github.com/teodorakruniic/GetAd/commit/2f4a728) | Po poročilu uporabnice je agent po zadnji spremembi vrnil 1. Brez podrobnejših dnevnikov vzroka ne moremo določiti. | Uporabimo lokalni skill. Odstranimo izvorni Markdown in generirani YAML tega workflowa ter nadomestimo test odstranjenega sprožilca. |

Noben od teh rezultatov ne dokazuje omejitve paketa Copilot Student. Prejšnja lokalna kompilacija in preizkusi s simuliranim API so preverjali konfiguracijo in pogoje proženja. Delovanja agenta na GitHubu niso potrdili. Po združitvi odstranitve v main se ta workflow ob prihodnjih združitvah ne bo več izvajal. Zgodovina je ohranjena v Gitu.
