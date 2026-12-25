# Izvedba pregleda skladnosti

## Nastavitev

Na GitHub.com omogočimo Actions in Issues. Osebni račun potrebuje aktiven Copilot CLI in razpoložljive kredite. V Actions secrets uporabimo `COPILOT_GITHUB_TOKEN` z dovoljenjem računa Copilot Requests – Read. Za pisanje issuejev uporablja gh-aw ločen GitHub Actions token. Globalnih pravic pisanja ne vklapljamo.

Urejamo `.github/workflows/spec-adr-compliance.md`. Iz korena z [uradnim gh-aw](https://github.com/github/gh-aw/releases/tag/v1.4.8) v1.4.8 ponovno ustvarimo lock in pregledamo spremembe.

Po napaki AWF 78 pri PR #17 uporabljamo `engine: copilot` in `model-routing: false` brez izbire konkretnega modela. Za samodejno izbiro naj bosta spremenljivki Actions `GH_AW_MODEL_AGENT_COPILOT` in `GH_AW_DEFAULT_MODEL_COPILOT` prazni. Nastavljeni vrednosti bi preglasili privzeti `auto`. Zaznavanje nevarnih izhodov ostaja vključeno.

```sh
gh aw compile spec-adr-compliance --strict --action-mode action --action-tag 77d9990c6365a3aec005be071518ac236abafce5
```

SHA pripada github/gh-aw-actions v1.4.8. Prevajalnik je dodal tudi oznako linguist-generated za lock datoteke v .gitattributes. V PR vključimo Markdown in generirani YAML skupaj.

## Sprožitev in dovoljenja

Po združitvi PR #16 je GitHub ustavil prvotni pull_request_target zaradi privzete politike javnih repozitorijev. Popravek uporablja push na main. Politika ostane nespremenjena. Pogoj za aktivacijo ostaja vloga write, maintain ali admin.

Opravilo resolve ima bralna dovoljenja za vsebino, PR in zagone Actions. Brez checkouta prebere [PR za končni SHA](https://docs.github.com/en/rest/commits/commits#list-pull-requests-associated-with-a-commit). Za vsak običajen GitHub merge, squash ali rebase je [merge_commit_sha](https://docs.github.com/en/rest/pulls/pulls#get-a-pull-request) po združitvi končna revizija na ciljni veji. Pri rebase pregledamo celoten PR enkrat. Preverimo ciljni repozitorij, main, stanje, čas združitve in SHA ter z ločenim klicem potrdimo merged. Agent prejme samo preverjeno številko in SHA dogodka. Izvorna veja je lahko v forku.

Pri praznem rezultatu poizvedbo ponovimo še dvakrat v razmiku treh sekund. Če povezave še vedno ni, se agent preskoči kot pri neposrednem potisku. Če API odpove ali so rezultati dvoumni, resolve odpove brez presoje. Ustvarjanje, brisanje in prisilni premiki veje so izključeni. Ročni paketni potisk več zgodovinskih združitev ne sproža ločenih pregledov za vmesne SHA.

Agent ima samo contents: read in pull-requests: read. Bralna orodja GitHub pridobijo PR, spremembe in datoteke pri merge_commit_sha. Agent nima checkouta ali ukazne lupine. Pomožna koraka aktivacije in zaznave uporabljata privzeto revizijo ciljne veje brez shranjenih poverilnic. Noben korak ne prevzame glave forka.

Privzeta dovoljenja so prazna. gh-aw za podporna opravila doda branje Actions in OIDC, za safe_outputs in conclusion pa issues: write. Agent lahko predlaga samo create_issue ali noop. Izklopljeno je samodejno odpiranje issuejev zaradi napak, manjkajočih podatkov, orodij in nepopolnih pregledov. Ob presoji dokazov se zanašamo na model.

## Ročni pregled in ponovitev

V Actions odpri GetAd Spec and ADR Compliance in izberi Run workflow na main. Vnesi samo številko PR brez predpone, npr. `17`. Polje aw_context pusti prazno. Resolve uporabi pulls.get za trenutni repozitorij in preveri številko, stanje, združitev, ciljno vejo, ID repozitorija in obliko SHA. Ročni vnos ne določa revizije ali navodil agentu. Pregled uporablja zgodovinsko kodo in dokumentacijo pri potrjenem merge_commit_sha.

Po tehnični napaki izberi **Re-run all jobs**. Aktivacija in agent zahtevata izhod resolve iz trenutnega poskusa. Samo **Re-run failed jobs** lahko izpusti ta korak in zato preskoči agenta. Za napake pred uvedbo popravka, vključno s PR #17, uporabi novi ročni zagon na main, saj stari zagon ob ponovitvi uporablja izvirno različico workflowa.

Ročni in samodejni zagoni se izvajajo zaporedno v isti čakalni vrsti. Resolve v zgodovini Actions za main poišče samodejne zagone po SHA združitve in ročne po naslovu z natančno številko PR. Pregled šteje za opravljen, če sta v istem poskusu uspela agent in safe_outputs. Preskočeni agent, neuspešen izhod ali zgolj zelen status workflowa ne zadoščajo. Ob napaki API se postopek ustavi.

Zaščita velja, dokler GitHub hrani zgodovino zagonov in opravil. Po izbrisu zgodovine je ponovna presoja mogoča. Safe-outputs dodatno omeji število novih issuejev na enega na zagon in preveri podvajanje po naslovu s številko PR. Obstoječih naslovov ne spreminjamo.

Za lokalni preizkus koraka resolve s simuliranim API izvedemo `node --test scripts/quality/spec-adr-trigger.test.mjs` po kompilaciji.

## Preverjanje na GitHubu

1. Na PR z novim SKILL.md preverimo obstoječi GetAd Agent Security, prenesemo JSON in preverimo komentar. Po posodobitvi PR preverimo še isti ID komentarja.
2. Ko je workflow na main, preverimo združitev skladnega PR, povzetek in odsotnost issueja. V preizkusnem repozitoriju preverimo vse tri načine združitve, neposredni push in ponovitev zagona. Ob zaprtju brez združitve ni dogodka push.
3. Na izoliranem preizkusnem repozitoriju preverimo dokazano neskladnost, en issue s pravilnimi povezavami, nejasen primer brez issueja in združitev iz forka. Ne uvajamo namernih napak v main projekta GetAd.
