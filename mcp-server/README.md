# GetAd MCP Server

## Opis

MCP strežnik omogoča agentu dostop do aplikacije GetAd prek obstoječega REST API-ja. Implementiran je v TypeScriptu z uradnim MCP SDK-jem in uporablja komunikacijo prek stdio.

Agent uporablja namenski uporabniški račun z vlogo `company`.

## Tehnologije

- Node.js (20.6 ali novejši)
- TypeScript
- Model Context Protocol SDK
- Zod
- REST API
- JWT avtentikacija

## Namestitev

V mapi `mcp-server` izvedemo:

```bash
npm ci
npm run build
```

## Konfiguracija

Ustvarimo lokalno datoteko `.env` po predlogi `.env.example`.

```dotenv
GETAD_API_URL=http://127.0.0.1:3001/api
GETAD_AGENT_EMAIL=
GETAD_AGENT_PASSWORD=
```

Vnesemo podatke namenskega uporabniškega računa.

Datoteka `.env` ni vključena v Git repozitorij.

## Zagon

Iz korenske mape projekta:

```bash
node --env-file=mcp-server/.env mcp-server/dist/index.js
```

Pred zagonom morata delovati lokalni backend in PostgreSQL.

## MCP orodja

| Orodje | Tip | Parametri | Opis |
|---|---|---|---|
| `list_my_quests` | Read | Brez parametrov | Pridobi queste prijavljenega podjetja. |
| `list_approved_submissions` | Read | `questId` | Pridobi odobrene oddaje izbranega questa. |
| `add_submission_feedback` | Write | `questId`, `submissionId`, `comment` | Doda zasebno povratno informacijo. |

Vsa orodja imajo opis in vhodno shemo. Parametri se preverjajo s knjižnico Zod.

Komentar mora vsebovati od 1 do 500 znakov.

## MCP vir

URI: `getad://data-model`

Vir vsebuje opis podatkovnega modela, povezav med entitetami, poslovnih pravil in priporočenega poteka uporabe orodij.

## Povezava z agentom

Konfiguracija MCP strežnika je vključena v `.codex/config.toml`.

Agent uporablja namenski račun podjetja in dostopa do lokalnega REST API-ja.

## Primer uporabe

Agentu podamo nalogo, naj poišče odprt quest, pridobi odobrene oddaje in doda povratno informacijo na oddajo brez komentarja.

Potek izvedbe:

1. Branje vira `getad://data-model`.
2. Klic orodja `list_my_quests`.
3. Klic orodja `list_approved_submissions`.
4. Prikaz izbrane oddaje in komentarja uporabniku.
5. Pridobitev uporabnikove potrditve.
6. Klic orodja `add_submission_feedback`.
7. Ponovni klic `list_approved_submissions` za preverjanje zapisa.

## Rezultati demonstracije

Demonstracija je bila izvedena z agentom Codex CLI 0.174.0 in modelom GPT-6.2-Sol.

Agent je našel quest z ID 2 in oddajo z ID 2. Pred zapisom je zahteval potrditev uporabnika.

Po potrditvi je uspešno shranil komentar:

> Hvala za oddajo videa. Predlagamo jasnejšo predstavitev izdelka in bolj poudarjen zaključek.

Uspešen zapis je preveril s ponovnim klicem MCP orodja. Komentar je bil nato viden tudi ustvarjalcu v aplikaciji.

## Testiranje

Z MCP Inspectorjem smo preverili povezavo s strežnikom, obe orodji za branje in dostop do vira.

Z agentom Codex smo preverili celoten potek, vključno z zapisom povratne informacije.

## Varnost

- Uporaba namenskega uporabniškega računa.
- Poverilnice se hranijo v lokalnih okoljskih spremenljivkah.
- MCP strežnik ne dostopa neposredno do podatkovne baze.
- Backend preverja uporabniške vloge in lastništvo podatkov.
- Agent pred zapisom komentarja zahteva potrditev uporabnika.
- Povratna informacija je zasebna.
- Testiranje je bilo izvedeno v lokalnem okolju.