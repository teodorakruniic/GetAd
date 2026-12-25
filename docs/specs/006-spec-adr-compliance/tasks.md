# Naloge in zapisnik

- [x] T01 Pregled specifikacij, ADR-jev in zgodovine združitve #11.
- [x] T02 Priprava Markdown workflowa in generiranje lock.yml z gh-aw 1.4.8 v strogem načinu.
- [x] T03 Razčlenitev YAML, preverjanje sprožilca, vlog, dovoljenj agenta, pripetih akcij, omejitve izhodov in filtra za skill.
- [x] T04 Validacija skilla s quick_validate in lokalni statični pregled PR #11.
- [x] T05 Lokalni cfgaudit z začasnim indeksom Git. Osem datotek, nič napak, obstoječa CFG010 in CFG140, brez ugotovitev v novem skillu.
- [ ] T06 Na GitHubu preveriti cfgaudit, artefakt in komentar na PR s skillom.
- [ ] T07 Potrditi sprejem lock.yml, delovanje Copilota, sprožitev in povzetek na GitHubu.
- [ ] T08 Preveriti pozitivni, negativni in nepresojeni primer ter dovoljenja za forke.
- [x] T09 Po Startup failure PR #16 zamenjati pull_request_target s push na main, ponovno prevesti s pripetim gh-aw in preveriti YAML, dovoljenja ter safe-outputs.
- [x] T10 Sedem lokalnih testov generirane skripte s simuliranim API. Pokriti so merge, squash, rebase, fork, zakasnitev, neposreden push, napačni podatki in ponovitve.
- [ ] T11 Na GitHubu preveriti dejansko povezavo SHA s PR, preskok neposrednih potiskov in preprečevanje dvojnikov.
- [x] T12 Pri PR #17 je resolve uspel. Agent je odpovedal pred zagonom Copilota s kodo AWF 78. Natančen razlog v diagnostiki usmerjevalnika ni potrjen. V novi različici je model-routing izklopljen in lock ponovno generiran.
- [x] T13 Preveriti ročni zagon, zgodovinski SHA, zavrnitev napačnih vhodov, ponovitev po napaki in preskok po uspehu. Vseh 11 lokalnih testov generiranega koraka resolve s simuliranim API je uspelo.
- [x] T14 Preveriti dovoljenja, privzeti model auto, sprožilca, skupno čakalno vrsto, preverjanje poskusa in omejitve safe-outputs v generiranem YAML.
- [ ] T15 Po uvedbi na main ročno sprožiti PR #17. Preveriti uporabo revizije e7422572a4cf6b609a26c671ded58e932c213467, dostop Copilot Student in povzetek. Po uspehu ponoviti ročni zagon in preveriti preskok agenta ter odsotnost podvojenega issueja.

## Omejitve lokalnih preverjanj

Po popravku stroga kompilacija gh-aw 1.4.8 uspe z enim opozorilom. Prevajalnik ni mogel samodejno preveriti starosti Copilot CLI 1.0.115. GitHub API je za izdajo vrnil 24. 11. 2026. Omejitve sprožilca so v [načrtu](plan.md).

Samostojni actionlint 1.7.12 je vrnil 1. Šest prijav se nanaša na pet elementov, ki jih dokumentira GitHub.com v [kontekstu job](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#job-context) in [sintaksi workflowov](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax-for-github-actions). To so job.workflow_ref, job.workflow_sha, copilot-requests, cache-mode in concurrency.queue (dvakrat). Generiranega YAML nismo ročno spreminjali.

## Lokalni pregled PR #11

Pregled združitve [408d55f](https://github.com/teodorakruniic/GetAd/commit/408d55f03266766e446972a8cbe6b22984df0f20) proti prvemu staršu 36718dc zajema seznam 34 spremenjenih datotek in ciljno branje implementacije US-13. Takrat sta obstajali specifikaciji 001 in 002 ter osem sprejetih ADR-jev. Spodnje vrstice veljajo za združeno revizijo.

| Presoja | Dokazi |
|---|---|
| Skladno z 002 AC-01–03 in ADR-0004 | backend/src/submissionFeedback.js:36–61 preverja podjetje, pripadnost oddaje, odobritev in stanje questa v transakciji Prisma. backend/prisma/migrations/20261208120000_submission_feedback/migration.sql:1–10 določa primarni ključ oddaje. Ponovitev vrne 409. |
| Skladno z AC-04 | frontend/src/components/SubmissionFeedbackForm.jsx:11–19 in backend/src/submissionFeedback.js:14–20 normalizirata prelome in robne praznine ter preverita dolžino do 500 kodnih točk. |
| Skladno v pregledanih poteh AC-05–07 | backend/src/routes/submissions.js:52–62 vrne komentar po umiku. backend/src/routes/quests.js:171–180 in 338–357 omejuje branje na avtorja in podjetje. frontend/src/components/MySubmission.jsx:89–92 prikaže komentar. backend/tests/submissionFeedback.integration.test.js:140–177 vsebuje scenarije ponovne prijave, sočasnosti in zasebnosti. Testov nismo ponovno izvajali. |
| Ni mogoče presoditi v celoti | mcp-server/src/api.ts:6–60 in mcp-server/src/tools.ts:100–127 uporabljata podjetniško sejo in zaščiteni REST. ADR-0005 določa JWT v piškotku. Načrt 002 v razdelku 9 predvideva še odločitev o posredovanju identitete MCP. Med takratnimi ADR-ji je ni. Pojasniti je treba dovoljeni obseg in izolacijo seje. |

V pregledanih spremembah ni dokazane kršitve za issue. Render je bil v postopku objave že pred PR #11. Razlike med obstoječo objavo in načrtom ADR-0008 zato ne pripisujemo temu PR. Pregled je statičen in ne potrjuje izvajanja v produkciji.
