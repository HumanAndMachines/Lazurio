# Jak přispívat do Lazuria

> [!WARNING]
> Repozitář je od 1. ledna 2027 uzavřený a příspěvky nepřijímá. Lazurio
> pokračuje v [Lazurio/LazurioPlatform](https://github.com/Lazurio/LazurioPlatform).

Lazurio je **sdílený framework pro celou komunitu Lazuria**.
Každá mašina ho používá jako direct-pull klon (decision 0030 v
manual/decision-register.md): jedna sdílená codebase bez trvalých
per-machine variant kódu — lokální změny vznikají ve worktree a vracejí se
do upstreamu výhradně pull requestem do tohoto repa. Tahle příručka platí pro
uživatele i pro agenty a její cíl je jediný — aby PR do sdíleného repa přidávaly
hodnotu celé komunitě, ne chaos.

## Zlaté pravidlo: konfigurace první, kód poslední

Než sáhneš do sdíleného kódu, projdi tenhle žebřík shora dolů a zastav se na
prvním stupni, který problém řeší:

1. **Nastavení.** Per-machine chování patří do gitignored
   `launchpad.gen3.local.json`; chování aplikace do jejího `package.json`
   manifestu (`companyascode.app`); chování Organizace do jejího
   `company.gen3.json`.
2. **Deklarativní plugin.** Read-only rozšíření detailu aplikace patří do
   `launchpad.plugin.json` (viz `launchpad/plugins/README.md`). Plugin v1
   nesmí spouštět kód ani přidávat akce — pokud tvůj záměr tohle potřebuje,
   patří do sdíleného core (stupeň 4).
3. **Repo Organizace.** Cokoli company-specific — data, moduly, pravidla,
   vzhled, workflow jedné firmy — patří do repa té Organizace
   (`organizations/<Org>_GEN3/`), které si každá Organizace upravuje, jak se
   jí zlíbí. Do sdíleného Lazuria nikdy.
4. **PR do Lazuria.** Teprve generický bug fix nebo funkce užitečná
   každé instalaci na světě.

**Pravidlo pro agenty:** když tvůj uživatel chce změnit chování Launchpadu,
nenavrhuj úpravu „pro nás" — navrhni ji tak, aby byla aplikovatelná pro celou
komunitu (konfigurovatelná, org-agnostic, forkable). Pokud to nejde, není to
změna Lazuria, ale kandidát na plugin nebo obsah Organizace.

## Než otevřeš PR

- **Bug fix** s jasnou reprodukcí můžeš poslat rovnou jako malý PR.
- **Funkce nebo změna chování** začíná issue/návrhem, ne hotovým diffem.
  Popiš záměr, koho v komunitě se týká a proč nestačí nižší stupeň žebříku.
  Velké přepisy a refactory bez předchozí domluvy se zavírají.
- Pracuj v dedikovaném worktree, nikdy v primárním checkoutu — ten zůstává
  na `main` a slouží jako referenční strom. Worktree zakládej kanonickou lane
  `bun run worktrees:create -- --plan <KOD-XXXX>`, jeden na každý pull
  request (další PR téhož plánu přidej s `--name <kebab-case>`); postup
  a guardy drží skill
  `.agents/skills/worktree-development-discipline/SKILL.md`, správnost hlídá
  `bun run worktrees:check`. Dlouhodobá lokální větev na mašině je
  zakázaný stav; práce, která nemíří do PR, do Lazuria nepatří.

## Kvalita PR — co musí platit

- **Scope:** jedna změna, jeden PR. Nemíchej úrovně — sdílený root vs.
  Organizace vs. modul mají vlastní source of truth (viz `AGENTS.md`).
- **Forkability:** žádná reálná jména firem, klientů ani osob v kódu,
  fixtures a příkladech — používej placeholdery (`ExampleOrg`). Žádné
  secrets, tokeny, OAuth data ani osobní overlay. Shared Launchpad nesmí
  hardcodovat porty ani seznam aplikací jedné organizace.
- **Akce v UI:** žádné nové tlačítko bez vyplněného action contractu
  (Intent, Source of truth, Preconditions, Side effects, Failure mode,
  Access boundary, Verification — viz `launchpad/README.md`). Mutace jsou
  POST, guarded, fail-closed; Doctor zůstává read-only diagnostika.
- **Testy a ověření:** nová logika má test vedle sebe (`*.test.mjs`).
  Před odesláním musí projít `bun run check` a `bun run --cwd launchpad
  test`; po změně configů i `bun run doctor`. Výsledky napiš do popisu PR.
- **Jazykový kontrakt:** strojové identifikátory (klíče, slugs, stavy, CLI)
  anglicky bez diakritiky. Launchpad-owned lidský text patří pod významový
  klíč do obou katalogů `launchpad/public/locales/cs.js` a `en.js`; logika se
  nikdy nerozhoduje podle přeložené věty. Organization-owned názvy, popisy,
  commit messages a technická evidence se nepřekládají ani nepřepisují.
- **Čitelnost pro dalšího agenta:** PR musí být srozumitelný bez kontextu
  chatu, ve kterém vznikl. Rozhodnutí a poznatky patří do dokumentace repa,
  ne do konverzace.

### Překlady Launchpadu

Přidání nebo změna Launchpad copy je změna jednoho kontraktu ve dvou
katalozích. Použij stabilní významový klíč, parametry předávej jako data a
počty a datumy formátuj přes `tp`, `formatNumber` a `formatDate`. Error a
warning flow větví podle stabilního `error`/`failure_kind` kódu; text serveru
je pouze technická evidence a nesmí řídit chování ani být běžnou uživatelskou
copy. Testy musí prokázat shodu klíčů katalogů a aspoň jeden anglický consumer.

Dlouhý Guide obsah, který se nehodí do UI katalogu, má stejně přísný párový
kontrakt. Organization install runbook drží češtinu v
`manual/organization-install.md` a anglickou projekci v
`distribution/locales/en/manual/organization-install.md`; oba soubory musí
zachovat stejné strojové markery, příkazy a bezpečnostní invarianty. Consumer
posílá explicitní locale, ověřuje locale i source path odpovědi a při
chybějícím nebo neplatném překladu skončí bez cross-locale fallbacku.

## Review a merge

Otevřený PR je Draft — je vidět, dá se editovat a dá se zavřít. Během aktivní
práce je PR GitHub Draft; jakmile je práce hotová a ověřená, přepne ho agent
na Ready for review sám, ještě před handoffem — Ready není Publikace
(decisions 0103/0112 v manual/decision-register.md). Merge se řídí živými
GitHub právy, ne textovým labelem role: chráněnou `main` merguje Správce
modulu nebo Admin Organizace (včetně vlastního PR, decision 0095); nechráněnou
`main` mladého repozitáře smí publikovat i Přispěvatel modulu, dokud ji Admin
Organizace vědomě nezamkne (progresivní zamykání, 0232). Task Agent merguje
jen na explicitní pokyn svého uživatele platný v aktuálním threadu; z týmového
Environmentu nemerguje vůbec a pull request předá jmenovanému uživateli, který
ho schválí, publikuje a odpovídá za něj (decision 0148, dodatek z 2026-10-05).
Přímý push na `main` tohoto repa nemá nikdo kromě Admina Organizace. Otevřené
PRs zachytává noční PR Sweep persony Organizace (Nightly Steward PR Sweep),
je-li pro repo aktivní; GitHub Draft PR bez aktivity delší než 48 hodin uvede
v reportu jako stale draft vyžadující pozornost. Otevření PR nezakládá nárok
na merge — nekvalitní nebo scope-cizí PR Správce modulu zavře s vysvětlením.

## Jak se změna dostane k uživatelům

Merge do `main` ještě není release. Launchpad dnes umí aktualizovat root přes
dva živé kanály: **Nightly** cílí na `origin/main`, **Stable** na nejvyšší tag
`vX.Y.Z` inzerovaný originem. Stroj volí kanál přes `update_channel` (výchozí
`stable`) v gitignored `launchpad.gen3.local.json`; akce **Aktualizovat**
provede jen bezpečný fast-forward na ověřený cíl kanálu a při divergenci nebo
konfliktu skončí bez přepisu historie. Oba kanály aktualizují tentýž
direct-pull checkout; update Launchpad binárky je samostatná osa a není
součástí tohoto mechanismu. Governance kanálů, pravidla klientských checkoutů
a release policy — včetně toho, kdo smí vytvořit Stable release — drží decision
0059 (viz manual/decision-register.md). Release není Publikace dat.

## Fork policy

Osobní fork na vlastní GitHub účet je dovolený („If you don't like something,
fork it."), netechnickým uživatelům ho ale nedoporučujeme — přicházejí tím
o sdílené aktualizace a podporu. Preferovaná cesta je vždy: nastavení →
plugin → Organizace → PR sem.
