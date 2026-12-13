# Organization install pro Agenty

Tento postup přidá do existujícího Lazurio Rootu už aktivní GitHub Organization,
ke které má přihlášený uživatel read access. Je stejný pro veřejnou referenční,
privátní klientskou i vlastní Organization; CLI nezná žádnou jmennou výjimku.

## Obnova převedeného kořene

Pro každou instalaci nebo obnovu převedené vazby v Core vezmi ze schváleného
záznamu o převodu úplný název repozitáře a obě GitHub ID. Záznam musí být
dostupný i po ztrátě původní složky. Hodnoty nezjišťuj až z právě nalezeného
repozitáře. Tak by prošel i jiný repozitář stejného jména.

```sh
lazurio organization install <login> --root-repository <login>/<login>_GEN4 --organization-id <organization-id> --repository-id <repository-id> --json
```

Zachovej příslušnou volbu `--role`. Všechny tři údaje platí jen pro toto
volání. Core ověří Organizaci a jediný určený repozitář na GitHubu, zkontroluje
kanonické manifesty a před uložením znovu ověří živou identitu. Nedostupnost,
neshoda nebo stará projekce v převáděném kořeni obnovu zastaví. Existující
složku s jiným originem příkaz nepřepne.

Při chybě zastav obnovu. Neopakuj ji bez parametrů. Návrat vyžaduje schválený
postup návratu, původní název a původní ID. Bez trojice parametrů zůstává
běžné vyhledávání podle deklarace pro nepřevedené vazby a schválené čtecí
výjimky. Následující krátký postup bez těchto parametrů platí jen pro ně.

## Krátký prompt pro novou Builder Mašinu

Následující blok je user-facing vstup pro Codex nebo jiného Task Agenta. Před
vložením nahraď `<github-organization>` přesným GitHub loginem Organizace.
Úplný bezpečnostní a diagnostický kontrakt zůstává v navazujících kapitolách
tohoto runbooku; krátký prompt jej nenahrazuje ani nerozšiřuje.

<!-- lazurio-guide:organization-install-short:start -->
> Připrav tuto Mašinu pro práci Přispěvatele modulu v GitHub Organization
> `<github-organization>`. Nejdřív pouze čtením ověř platformu, aktuální účet,
> Git stav a živá oprávnění. Pro převedenou vazbu použij místo dalších kroků
> tohoto krátkého návodu postup obnovy převedeného kořene s úplným názvem
> repozitáře a oběma ID ze schváleného záznamu. Čtecí výjimka sama o sobě
> neopravňuje k zápisu.
> Vlastník Organizace musí ještě před instalací této
> Mašiny nainstalovat GitHub App **Lazurio for GitHub** pro **All repositories**
> a dokončit jednorázovou aktivaci; jako Přispěvatel modulu jeho `admin:org`
> kontrolu neopakuj ani z její nedostupnosti neodvozuj stav App.
> Před první instalací Přispěvatele modulu musí Vlastník Organizace také nastavit
> base repository permission `none`, ověřit Team `builders` a jeho aktivní členy,
> udělit tomuto Teamu `WRITE` na canonical root a každý aktivní non-restricted
> repo a neudělit Přispěvatelům modulů přístup k `infra` ani jinému restricted
> repu. Pokud live read-back tento stav nedokáže, instalaci nezačínej a vrať
> Vlastníkovi Organizace přesný chybějící member, Team nebo repository grant.
>
> Máš mé výslovné svolení nainstalovat chybějící Git, GitHub CLI, Node.js LTS,
> Codex CLI a přesně verzovaný Bun z jejich oficiálních zdrojů, použít k tomu
> podporovaný standardní OS package manager a standardní OS elevation a
> autonomně změnit User i Machine/system-wide `PATH` v nejmenším rozsahu
> nutném pro jejich fungování. Přidej jen skutečné canonical instalační
> adresáře, zachovej ostatní platné položky a odstraň pouze prokazatelně
> neplatný nebo stínící záznam téhož nástroje. Neobcházej UAC,
> device-management policy ani bezpečnostní ochranu Mašiny. Jiné nástroje
> nebo již vyhovující verze bez dalšího souhlasu neupgraduj. Codex CLI instaluj
> oficiálním OpenAI standalone instalátorem pro tuto platformu podle kapitoly
> „Codex CLI: instalace a aktualizace“; Homebrew, npm ani WinGet nejsou
> podmínkou ani překážkou: vyhovující instalaci zachovej.
>
> Instalaci proveď end-to-end sám přes své background nástroje. Nechtěj po mně
> otevřít Terminal nebo PowerShell, kopírovat či spouštět příkazy ani číst
> konzolový výstup; žádné konzolové okno nemá být součástí user-facing flow.
> Pokud operační systém vyžaduje heslo, UAC nebo jiný nativní consent, otevři
> jen příslušný systémový dialog a srozumitelně mi řekni, co potvrzuji. Pokud
> aktuální agentní prostředí neumí potřebný příkaz spustit skrytě, failni
> zavřeně s přesným blockerem místo přesunutí práce do terminálu uživatele.
>
> Pokud pro právě ověřený GitHub účet chybí použitelný SSH klíč, máš svolení
> vytvořit na této Mašině nový ed25519 klíč, nahrát přes GitHub CLI pouze jeho
> veřejnou část a uložit privátní klíč jen do standardní SSH custody této
> Mašiny. GitHub přihlášení spusť právě jednou přes
> `gh auth login --hostname github.com --git-protocol ssh --web` bez
> `--clipboard`; drž živý proces, vypiš jednorázový uživatelský ověřovací
> (device) kód a `https://github.com/login/device` pouze do tohoto aktuálního
> soukromého chatu a nech mě dokončit jediný osobní krok v čerstvě otevřené
> GitHub stránce. Kód nekopíruj do schránky ani do issue, repozitáře či
> trvalého diagnostického logu. Interní OAuth `device_code`, access token ani
> privátní klíč nikdy nevypisuj.
>
> Na Windows po každé autorizované WinGet instalaci obnov `PATH` pouze pro
> aktuální instalační proces z čerstvých Machine + User hodnot podle tohoto
> runbooku, aby šla bezpečně dokončit právě rozpracovaná operace. Pak do chatu
> napiš přesný resume bod a, pokud to agentní prostředí bezpečně umí, sám úplně
> relaunchnuj Codex a pokračuj v tomto threadu. Jinak po mně chtěj pouze zavřít
> a znovu otevřít Codex v jeho grafickém rozhraní, nikdy práci v PowerShellu.
> Hotový stav dokazuj až z relaunchnutého
> Codexu a jeho nového čistého procesu; nový terminál otevřený ze starého
> Codexu nestačí. Restart Windows použij jen jako fallback. Potom ověř
> správný GitHub účet, `git_protocol=ssh` a exact `git ls-remote` root repa
> `<github-organization>/<github-organization>_GEN3`.
>
> Spusť konvergentně `lazurio install --json`,
> `lazurio doctor --tool-updates --json`,
> `lazurio organization install <github-organization> --role module-contributor --json`
> a finální
> `lazurio doctor`; všechny bezpečně opravitelné required nálezy v tomto
> mandátu vyřeš a kontroly opakuj. Přístupy, secrets ani cizí Organizace
> neměň. Aktivní scope určuje aktuální versioned Organization manifest. Když
> se s ním moje zadání nebo předaná evidence rozchází, nic tiše nepřepisuj ani
> nepřeskakuj: ukaž mi přesný rozpor a vyžádej moje rozhodnutí o navrhované
> změně. Nakonec spusť Launchpad stejnou podporovanou cestou, ověř health
> aktivních aplikací a předej matici `runtime ready` / `editing ready` /
> `publishing ready`. `READ` nikdy nevydávej za `WRITE`, které Přispěvatel
> modulu potřebuje; access blocker pojmenuj přesným účtem, Teamem
> a repozitářem pro Vlastníka Organizace.
<!-- lazurio-guide:organization-install-short:end -->

### Volitelný mandát pro upgrade; zápis Issues

Výchozí prompt nahoře je úplný end-to-end mandát pro chybějící povinné
nástroje: výslovně zahrnuje podporovaný standardní OS package manager,
standardní elevation a nezbytnou změnu User i Machine/system-wide `PATH`.
Neautorizuje upgrade již vyhovujících nástrojů ani převod jejich správce.
Tyto oddělené dopady lze pro aktuální instalační relaci vědomě povolit
následujícími dodatky; nejde o nový instalační profil ani trvalé nastavení
Lazuria. Zápis obecné reprodukované vady jako GitHub Issue zvláštní souhlas
nepotřebuje: je to trvalý mandát Agenta (decision 0163) a dodatek níže jen
jmenuje cílové repo.

Do promptu přidej pouze ty odstavce, jejichž dopad uživatel skutečně schvaluje:

> Aktualizuj existující Git, GitHub CLI a Codex CLI
> na aktuální oficiální stable a Node.js na aktuální podporované LTS. Bun
> nastav vždy na exact stabilní verzi deklarovanou aktuálním clean Lazurio
> `lazurio/package.json#packageManager`, i když upstream nabízí novější verzi.
> Codex CLI instaluj a aktualizuj oficiálním OpenAI standalone instalátorem.
> Pokud výslovně požádám o změnu způsobu instalace, smíš převést existující Homebrew/npm/WinGet instalaci
> na standalone: nejdřív ověř novou instalaci, pak odstraň pouze původní balíček
> Codex CLI a zachovej nastavení, přihlášení i historii.
> Preview, beta, nightly ani canary verze nepoužívej. Všechny bezpečně
> opravitelné required nálezy Install Core a Doctoru v tomto mandátu skutečně
> oprav a kontroly opakuj; nekonči pouhým reportem.
>
> Pokud během instalace reprodukuješ obecný Lazurio problém, máš svolení po
> kontrole otevřených i zavřených duplicit a sanitizaci vytvořit nebo doplnit
> GitHub Issue v `<installation-issue-repository>` a uvést jeho URL v handoffu.
> Nezveřejňuj secrets, Personalspace, lokální username ani
> Organization-specific data. Issue nezavírej ani neprioritizuj a nepřiřazuj,
> kromě eskalace chybějícího práva podle `manual/github-issues.md`.

`<installation-issue-repository>` musí být exact owning repo, ne obecný název.
Pro installer, CLI, Doctor, Launchpad a sdílený manuál je dnes
`HumanAndMachines/Lazurio`; Organization-specific nález do něj nepatří.
Publikační postup a sanitizaci drží
[`manual/github-issues.md`](github-issues.md).

Tento doplňkový mandát nepovoluje merge, release, source push, změnu GitHub
membership/Teamů ani instalaci GitHub App mimo výslovně určenou Organizaci.

## Co z GitHub Organization tvoří Lazurio Organization

Prvním konstitutivním krokem je instalace oficiální GitHub App
**Lazurio for GitHub** do cílové GitHub Organization. Pro běžný onboarding
Vlastník Organizace v GitHub installeru zvolí **All repositories**. Tím vznikne
provider-side vazba Organizace na Lazurio a budoucí repozitáře se nestanou
skrytým partial-access stavem. Dokud App chybí, read-only kontrola Vlastníka
Organizace vrací `github_app_installation_required` a vzdálená aktivace nesmí pokračovat.

`All repositories` je kanonický onboarding standard, ne druhý Lazurio ACL.
GitHub dál zůstává jedinou autoritou přístupů. Vědomě omezená instalace
**Only select repositories** je podporovaná scoped výjimka; musí zahrnovat
canonical Organization root a všechny repozitáře, které má Lazurio skutečně
obsluhovat, a její partial access se nikdy nesmí vydávat za plný Organization
scope.

### Design System: Read pro každého Člena Organizace

Každý aktivní Člen Organizace, včetně účtů jejích Prostředí Henry,
má mít alespoň GitHub **Read** ke všem organizačním i produktovým Design
Systemům, které Organizace vlastní. Pravidlo musí být také v jejím vlastním
`AGENTS.md`; při forku nebo synchronizaci zachovej příslušný blok z
`OrganizationTemplate_GEN3`. Organization-scoped práce se tak neopírá jen
o pravidla nadřazeného Lazurio rootu.

Při vytvoření či vyčlenění Design System repa, přijetí Člena Organizace a instalaci
Environmentu porovnej aktivní GitHub členy včetně automatizovaných účtů se
skutečným repo přístupem. Existující vyšší práva nesnižuj. Admin Organizace se
schváleným mandátem doplní Read přes existující Teamy nebo scoped repo grant pro účty,
které Team nepokrývá, a znovu ověří efektivní oprávnění. Bez tohoto readbacku
není onboarding nebo migrace dokončená; handoff jmenuje chybějící účet, repo
a odpovědného Admina Organizace. Samotný úspěch installeru tento procesní gate nedokazuje.

Read není Write, veřejná viditelnost ani přístup jiné Organizace. Nevytvářej
druhý ACL nebo automatický grant bez mandátu. Dosud nevytvořený `planned_slot`
neopravňuje k založení repa; kontrola jeho přístupu nastane při aktivaci.

### Access baseline před první Builder Mašinou

Instalace App sama ještě nedokazuje, že nový Přispěvatel modulu smí pracovat
ve správných repech a současně nevidí restricted scope. Vlastník Organizace
před první instalací Přispěvatele modulu dokončí a read-only ověří jednu
providerovou konfiguraci:

1. Organization base repository permission / API
   `default_repository_permission` je `none`; samotné Organization membership
   neuděluje přístup k privátním repozitářům.
2. Roli Přispěvatel modulu dává na GitHubu Team `builders` (nasazený
   identifikátor, rozhodnutí 0234). Zamýšlený Přispěvatel modulu je aktivní
   Člen Organizace i aktivní člen Teamu, ne pending invitation.
3. Team `builders` má user-facing **Write** (GitHub API `push`) na canonical
   Organization rootu a každém aktivním non-restricted repu určeném
   Přispěvateli modulu verzovaným Organization manifestem.
4. Team ani jednotliví Přispěvatelé modulů nemají Teamový nebo přímý grant na
   `infra` ani jiný slot s `default_access: restricted` / `private`. Přístup
   Admina Organizace z jeho role na GitHubu není grant Přispěvatele modulu.

GitHub nenabízí trvalý grant „všechna budoucí repo kromě `infra`“. Každý nový
non-restricted repo proto dostane explicitní Team `builders` `WRITE` grant ve
stejném provisioning kroku, ve kterém se aktivuje v manifestu; restricted repo
se nepřidá. Canonical read-back a přesné příkazy drží
`manual/first-client-organization-rollout.md` §0a. Chybějící App scope, base
permission jiné než `none`, neaktivní membership, READ místo WRITE nebo
grant Přispěvatele modulu na restricted repo blokují instalaci Mašiny. Lokální manifest ani
Lazurio installer tento GitHub stav neopravují a nevytvářejí paralelní ACL.

GitHub App sama nenahrazuje source Organizace. Použitelná Lazurio Organization
má současně:

1. instalovanou `Lazurio for GitHub` App s ověřeným repository scope;
2. canonical root repo `<login>/<login>_GEN4` nebo `<login>/<login>_GEN3` na
   `main` s validním Organization manifestem a immutable Forge bindingem. Při běžném
   vyhledávání bez explicitní vazby, pokud existují oba, kořen je ten, který se ve svých dokumentech deklaruje
   (`root_repository.locator` a `organization.forge_binding.locator`), při
   obou GEN4; přípona jména sama nerozhoduje (LZD-0041 G1);
3. lokální mount vytvořený až konvergentním příkazem
   `lazurio organization install`.

Po instalaci App ji **Vlastník Organizace** na GitHubu jednou ověří přes
immutable GitHub Organization ID:

```sh
lazurio organization activate --check --github-id <immutable-id> --json
```

Teprve Vlastníkem Organizace pozorovaný výsledek `outcome: "active"`, odpovídající App
installation scope a validní root dokazují vzdálenou aktivaci. GitHub settings
stránka nebo textový název Organizace samy nejsou důkaz.

Tato aktivace je provider-side gate Vlastníka Organizace, ne krok na každé
pracovní mašině. Přispěvatel modulu ji neopakuje a nepotřebuje `admin:org`: installations endpoint je pro
něj záměrně nepozorovatelný a GitHub může hranici vrátit jako HTTP 403 i skryté
404. Taková odpověď nedokazuje chybějící App ani rozbitý transport.
Přispěvatel modulu materializuje už aktivní Organizaci přes
`lazurio organization install <github-login> --role module-contributor`. Před
klonem tím prokáže, že přihlášený účet má efektivní WRITE nebo vyšší oprávnění
ke každému repozitáři instalačního scope své role.

## Předpoklady

- produkční nebo development-linked příkaz `lazurio` je v `PATH`;
- Git, přesně pinovaný Bun, podporovaný Node.js a GitHub CLI jsou dostupné
  v `PATH` nového čistého procesu;
- `gh auth status --hostname github.com` potvrzuje správný účet;
- Vlastník Organizace už dokončil jednorázovou aktivaci `Lazurio for GitHub`;
- Vlastník Organizace už read-only ověřil base repository permission `none`,
  aktivní členství v Teamu `builders`, jeho `WRITE` granty na všechny aktivní
  non-restricted repozitáře a nulový grant Přispěvatelů modulů na `infra`
  i další restricted repozitáře;
- kanonický Lazurio Root `<home>/Lazurio` už prošel `lazurio install` a má
  skutečnou složku `organizations/`;
- Organization root repo `<login>/<login>_GEN4` nebo `<login>/<login>_GEN3`
  existuje na `main`, obsahuje validní Forge binding a uživatel jej může číst.
  `company.gen3.json` ani blok `compatibility` nejsou potřeba.

Příkaz je local-only. Nikdy nevytváří nebo nemění GitHub repo, GitHub App grant,
Team membership, branch rules, visibility, port ani commit. K založení remote
Organization slouží oddělený explicitní activation postup.

Role gate volí `--role module-contributor` pro Přispěvatele modulu nebo
`--role module-maintainer` pro Správce modulu. Staré hodnoty `builder` a
`steward` CLI přijímá jen jako zastaralé aliasy s varováním na stderr; report
a `required_roles` manifestu dál nesou tyto nasazené hodnoty (rozhodnutí
0234). Volba vybírá instalační scope a gate je instalační WRITE gate, ne důkaz
role modulu: Správce modulu potřebuje tam, kde repozitář umí branch rules,
`maintain`, a Přispěvatel modulu existuje jen tam, kde je repozitář umí
(rozhodnutí 0232). Dostupnost branch rules gate nečte, takže
`access.status: "ready"` roli modulu nedokazuje a handoff ji tak nepodává.
Gate rozhoduje stejně jako GitHub: instalace je připravená, když přihlášený
účet má na každém repozitáři instalačního scope efektivní WRITE nebo vyšší
(`GET /repos/{owner}/{repo}` → `permissions`). Jakou cestou přístup vznikl —
kterýkoli Team, přímý collaborator nebo Organization role — gate nezkoumá;
Team membership, Team granty ani `teams[].forge_binding` nejsou podmínkou.
Neaktivní členství nebo odebraný grant se projeví chybějícím efektivním WRITE
a gate blokuje; stejně blokuje neověřitelný účet, jiná identita root repa i
každá neúspěšná provider observace. Scope tvoří Organization root a aktivní
ordinary sloty určené dané roli; `planned_slot`, restricted sloty jen pro
Admina Organizace a sloty s malformed access deklarací se záměrně nezařazují a
gate nad nimi neprovede žádné provider čtení. Na hostované Organization Mašině
(`LAZURIO_WORKSPACE_PROFILE=hosted`) gate pokrývá jen to, co instalace pro
Team Mašiny (`LAZURIO_TEAM_ID`) skutečně materializuje: root, jeho root sloty
a Workspace Moduly, jejichž `teams` Team Mašiny obsahují, včetně jejich
`workspace/<module>/db`; Moduly jiných Teamů ani productionspace ji neblokují.
Hostovaná Mašina instaluje jen svou Organizaci (`LAZURIO_ORGANIZATION_SLUG` =
`company.slug`) a Team, který manifest deklaruje; nevalidní konfigurace
(`workspace_configuration_invalid`), cizí Organizace
(`hosted_organization_mismatch`) nebo nedeklarovaný Team
(`hosted_team_not_declared`) instalaci zablokují ještě před čtením repozitářů
a před materializací rootu, s `--role` i bez něj.

## Toolchain gate před Organization scope

Instalovaná binárka ještě není připravený nástroj. Onboarding nesmí pokračovat
jen proto, že instalační skript umí spustit Bun absolutní cestou nebo že právě
běžící terminál zdědil dočasně rozšířený `PATH`. Před materializací Organizace
musí nový čistý proces najít příkazy `bun`, `git`, `gh`, `node`, `codex`
a následně `lazurio`; u SSH remote musí fungovat i Gitův SSH transport.

Machine toolchain vlastní top-level instalační tok, nikoli Organizace. Agent
nejdřív spustí `lazurio install --json` a při troubleshootingu také
`lazurio doctor --tool-updates --json`. Install Core odlišuje chybějící nástroj
od stavu `*_not_on_path`; přesnou podporovanou Bun verzi dál vlastní
`package.json#packageManager`. Podporovaný Node rozsah vlastní jedině
`tools.node.minimum` v `lazurio/toolchain.json` (`engines.node`
v `lazurio/package.json` je tatáž hodnota pro npm); aktuálně je to
`>=22.12.0`. Pro novou
Mašinu použij po výslovném souhlasu aktuální
[oficiální Node.js LTS](https://nodejs.org/en/download), nikoli vlastní
latest resolver nebo neznámý registry package. Install Core i Doctor spouštějí
`node --version` a stejný verzovaný rozsah vyhodnotí ještě před Organization
materializací.

### User-facing instalace bez konzole

Krátký prompt výše je vědomě end-to-end: Task Agent provádí CLI, instalátory,
úpravy `PATH` i ověření přes své background nástroje a nepředává uživateli
příkazy k ručnímu spuštění. Terminal ani PowerShell se neotevírají jako
user-facing okno. Nativní browser autorizace GitHubu, UAC, heslo nebo jiný
systémový consent jsou přípustné lidské kroky, protože potvrzují osobní nebo
privilegovanou operaci; Agent je sám vyvolá a předem lidsky vysvětlí.

Pokud konkrétní agentní harness neumí požadovaný proces spustit bez viditelné
konzole, Agent nepřenese shellovou práci na uživatele a nevydá instalaci za
hotovou. Vrátí přesný platformní blocker pro opravu instalačního surface.
Úplný relaunch Codexu po změně persistentního `PATH` provede Agent sám, pokud
to harness bezpečně umí; jinak jediný fallback požadovaný po uživateli je zavřít
a znovu otevřít grafickou aplikaci Codex, nikdy Terminal nebo PowerShell.

Bun není připravený jen tím, že `bun --version` vrátí přesnou verzi. Verzované
skripty repozitářů spouštějí package binárky přes `bun x`, proto Install Core i
Doctor tuto capability skutečně spustí (`bun x --help`) nad exact Bun z `PATH`.
Samostatná binárka `bunx` není podmínkou: oficiální WinGet balíček `Oven-sh.Bun`
ji na Windows nemusí dodat a Doctor její přítomnost uvádí jen informativně.
Selhání (`bun_package_runner_unusable`, `platform.bun_package_runner`) nese
jedinou nápravu — oficiální Bun instalátor připnutý přesně na
`package.json#packageManager` (Windows PowerShell:
`iex "& {$(irm https://bun.com/install.ps1)} -Version <version>"`; macOS/Linux:
`curl -fsSL https://bun.com/install | bash -s "bun-v<version>"`) — a Agent ji
spustí až se scoped mandátem. Balíček z jiného registru ani `bunx` z npm nejsou
náprava. Consumer, který místo `bun x` volá samostatný `bunx`, opravuje svůj
verzovaný skript ve vlastním repu; root gate za něj druhou binárku neinstaluje.

### Windows: pokračování po WinGet ve stejné instalační relaci

WinGet zapisuje nový User `PATH`, ale už běžící PowerShell, Task Agent nebo
Explorer dál drží starý process snapshot. Po autorizované instalaci proto
instalační Agent v témže PowerShell procesu načte aktuální persistentní Machine
a User hodnoty a změní **jen process `PATH`**:

```powershell
$machinePath = [Environment]::GetEnvironmentVariable(
  'Path', [System.EnvironmentVariableTarget]::Machine
)
$userPath = [Environment]::GetEnvironmentVariable(
  'Path', [System.EnvironmentVariableTarget]::User
)
$env:Path = (@($machinePath, $userPath) | Where-Object { $_ }) `
  -join [IO.Path]::PathSeparator
```

Tento krok nic nezapisuje do registru ani shell profilu a nepoužívá ručně
dohledaný verzovaný package adresář. Umožní instalační relaci pokračovat, ale
není finálním důkazem. Po dokončení právě rozpracované atomické operace Agent
do chatu zapíše přesný resume bod a uživatel úplně ukončí Codex včetně všech
oken a znovu jej spustí. Teprve nový čistý proces z relaunchnutého Codexu musí
bez tohoto snippet najít tytéž příkazy. Nový terminál spuštěný starým Codexem
stále dědí jeho environment snapshot a nestačí. Jejich skutečnou identitu a
použitelnost následně ověří `lazurio install --json` a Doctor; pouhé
`Get-Command` nestačí. Odhlášení uživatele nebo restart Windows je až fallback,
pokud persistentní User/Machine hodnoty sedí, ale ani nový Codex je nevidí.

Git, GitHub CLI a Node.js smějí být i na Windows instalované bez admin práv.
Jejich umístění není omezené seznamem prefixů; platí společný kontrakt níže.

### Nástroje z PATH: kompatibilita před způsobem instalace

Homebrew není závislost instalace Lazuria. Nejprve ověř existující příkazy
v prostředí, ze kterého Lazurio skutečně běží. Doctor a Install Core používají
první nalezený executable v `PATH`, ověří jeho spuštění a podporovanou verzi.
Neprohledávají povolené instalační adresáře a při nefunkčním prvním příkazu
nevyberou potichu jinou instalaci. Absolutní cesta je diagnostika, nikoli
potvrzení původu nebo bezpečnosti balíčku.

Git potřebuje alespoň 2.31.0 (absolutní cesty z rev-parse), GitHub CLI 2.57.0
(ověření aktivního účtu). Jejich minima drží `lazurio/toolchain.json`
(`tools.git`, `tools.gh`) a čte je `lazurio/core/toolchain-lib.mjs`. Node
minimum je tamtéž (`tools.node.minimum`); Bun zůstává přesně pinovaný přes
`lazurio/package.json#packageManager`. Codex musí vrátit rozpoznatelnou
stabilní verzi svého CLI; Lazurio dnes nepoužívá funkci vyžadující novější
číselné minimum. Novější upstream release je samostatné doporučení v
`doctor --tool-updates`, ne automatický důvod k neúspěšnému běžnému Doctoru.

Instalační Agent zachová funkční Homebrew/npm, systémovou instalaci i správce
verzí. Instaluje nebo opravuje jen chybějící či nekompatibilní nástroj v uděleném
mandátu. Neinstaluje Homebrew jen proto, že jde o macOS. Shell alias dostupný
pouze v interaktivním terminálu nestačí: příkaz musí fungovat i z procesu
Lazuria. Symlinky a shimy jsou přípustné, pokud fungují také ve skutečném
consumerovi. Konfigurace správce verzí nesmí v jiném pracovním adresáři
vybrat nekompatibilní nástroj. Git konfigurace, přístupy, timeouty a izolace
Organizací zůstávají samostatnými kontrolami.

Na Windows se standardní npm `*.cmd` shim pro Node spouští přes jeho
ověřený JavaScript vstup a nativní `node.exe`, bez shellu. Zachovává se
přednost Node vedle shimu před Node z PATH. Musí odpovídat celý podporovaný
formát npm shimu i deklarace binárky v balíčku; vlastní příkazy, argumenty
interpretu a neznámé `*.bat` obálky se neinterpretují a skončí s diagnostikou.
Takovou obálku Agent neopravuje přepnutím na obecný shell ani výběrem jiné
instalace za zády uživatele.

### Codex CLI: instalace a aktualizace

Pro localhost workstation na macOS, Linuxu i Windows je výchozí cestou
[oficiální OpenAI standalone instalátor](https://developers.openai.com/codex/cli).
Instalaci i další aktualizace vlastní OpenAI; Lazurio na něj pouze naviguje.
Tím se dostupnost verze Codexu neodvíjí od aktualizace Homebrew casku.
Homebrew, npm ani WinGet nejsou povinné ani zakázané. Vyhovující existující
instalaci zachovej; standalone je doporučení pro chybějící Codex, nikoli
podmínka readiness. Immutable hosted Resident/Buddy piny mají vlastní lifecycle.

Na macOS a Linuxu použij pro instalaci i aktualizaci:

```sh
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

Na Windows použij pro instalaci i aktualizaci:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

Použij aktuální oficiální stable, ne preview ani verzi napevno opsanou z manuálu.
Před spuštěním platí scoped instalační nebo aktualizační mandát pro Codex a
příslušnou vrstvu `PATH`. Už udělený mandát se nevyžaduje podruhé; chybí-li,
Agent nejdřív připraví přesnou nápravu a požádá uživatele o souhlas.
Doctor ani `lazurio update` tento příkaz nikdy nespouštějí. `lazurio install`
zůstává reportem machine gate, ne instalátorem externího toolchainu.

**Existující Homebrew/npm/WinGet instalace.** Zjisti všechny příkazy `codex`
v `PATH`, jejich skutečné symlink cíle a správce původního balíčku. Samotná
verze nebo cesta `~/.local/bin/codex` neprokazuje standalone původ: i tato
cesta může být jen odkaz na Homebrew. Funkční starší instalace dál splňuje
runtime dostupnost; Doctor ji automaticky nepřevádí ani její původ nepotvrzuje.

Převod vyžaduje mandát i k odstranění přesného původního Codex balíčku.
Předem si zaznamenej původního správce, verzi a postup obnovy přesného balíčku.
Nejdřív nainstaluj standalone. Z výstupu oficiálního instalátoru zjisti jeho
skutečný instalační adresář a novou binárku spusť explicitní absolutní cestou
s `--version`. Rozbal celý řetězec symlinků a ověř, že cíl patří této
standalone instalaci a neleží v původním Homebrew/npm/WinGet balíčku.
Potom ověř, že běžný `codex` v novém procesu rozliší tutéž standalone binárku;
shodná verze dvou různých souborů nestačí. Při stínění oprav pouze již
autorizovanou vrstvu `PATH`. Nejasný původ nebo chybějící PATH mandát znamená
ponechat starý balíček a předat přesný nález.
Teprve po obou úspěšných probech odinstaluj původní Codex jeho skutečným správcem
(např. `brew uninstall --cask codex` nebo `npm uninstall -g @openai/codex`).
Pokud instalátor nabízí odstranění staré instalace před ověřením nové, odlož
je na tento krok. Neodstraňuj samotný package manager, Node ani jiné nástroje.
Nepoužívej purge/zap a nemaž `CODEX_HOME`, nastavení, přihlášení ani historii.
Při selhání nové instalace zachovej funkční původní instalaci a popiš nález;
nevytvářej vlastní fallback installer nebo wrapper.

Po instalaci i po odstranění starého balíčku ověř rozlišení příkazu a jeho
verzi v novém procesu: na macOS/Linuxu `command -v codex` a skutečný cíl
symlinku, na Windows `Get-Command codex -All`. Ověř `codex --version` a
`codex login status` bez čtení či vypisování credential souborů. Na Windows
obnov process `PATH` a dokonči úplný Codex relaunch podle předchozí kapitoly;
child shell staré relace nestačí. Pokud po odstranění starého balíčku příkaz
selže nebo míří jinam, vrať v uděleném mandátu funkční rozlišení na ověřenou
standalone binárku; pokud to nejde, obnov přesný původní balíček a jeho
původní PATH vazbu podle připraveného recovery kroku. Bez recovery mandátu
nic nehádej: zachovej standalone soubory i uživatelská data a vrať přesný
blokátor. Přechod nevydávej za hotový, dokud probe z nového procesu neprojde.
Nakonec zopakuj
`lazurio doctor --tool-updates --json`.

Windows instalátor vytváří viditelný nativní `codex.exe` a ověřuje jeho verzi.
Samotná `codex-x86_64-pc-windows-msvc.exe` nebo
`codex-aarch64-pc-windows-msvc.exe` na `PATH` není zelený stav.
Nevytvářej ad-hoc `codex.cmd`, nekopíruj target-specific binárku a nepřijímej
ji jako důkaz připravenosti. Doctor tento konkrétní WinGet stav pojmenuje,
ale záměrně jej neopravuje.

Obsahuje-li instalační prompt explicitní mandát pro přesné nástroje a změnu
User nebo Machine `PATH`, Agent nezůstane u handoff warningu:

1. chybějící Git, GitHub CLI, Node.js LTS, Codex CLI nebo přesně pinovaný Bun
   nainstaluje výhradně oficiálním postupem pro zjištěnou platformu;
2. do výslovně autorizovaného User nebo Machine `PATH` doplní pouze skutečný
   instalační adresář nástroje, zachová nesouvisející platné položky a
   nevytvoří vazbu na task worktree;
3. system-wide `PATH`, systémový package manager a upgrade existujícího
   nástroje použije jen tehdy, když prompt každou tuto kategorii výslovně
   povoluje; ani rozšířený mandát neopravňuje přepisovat nesouvisející shell
   profil nebo bezpečnostní nastavení;
4. po přesném resume handoffu úplně ukončí a znovu spustí Codex, zahodí tím
   dočasné PATH dědictví a z jeho nového čistého procesu ověří příkazy
   `bun --version`, `git --version`, `gh --version`, `node --version`,
   `codex --version` a po registraci také `lazurio cli status --json`;
5. znovu spustí Install Core. Bun, Git ani GitHub CLI nesmí mít reason
   `*_not_on_path` a Node musí splnit verzovaný rozsah; teprve potom pokračuje
   `lazurio organization install`.

Doporučený end-to-end autorizační blok instalačního promptu je:

> Máš mé výslovné svolení nainstalovat chybějící Git, GitHub CLI, Node.js LTS,
> Codex CLI a přesně verzovaný Bun z jejich oficiálních zdrojů, použít
> podporovaný standardní OS package manager a standardní OS elevation a
> autonomně upravit User i Machine/system-wide PATH v nejmenším nutném rozsahu.
> Zachovej ostatní platné položky a vyhovující nástroje; jiné verze neupgraduj.
> Všechny příkazy proveď sám background nástroji a nikdy po mně nechtěj otevřít
> Terminal nebo PowerShell ani do nich kopírovat příkaz.

Když prompt změnu konkrétní vrstvy `PATH` neautorizuje, Agent vrátí přesný
instalační report a vyžádá si souhlas; User souhlas se neinterpretuje jako
Machine souhlas a dočasná absolutní cesta není přípustný bypass gate.

### Codex: nástroj na otázky

Agent se uživatele ptá nástrojem harnessu na otázky (decision 0211). Codex
ho jako `request_user_input` v režimu Default nabízí jen se zapnutou funkcí
`default_mode_request_user_input`. V Codexu 0.163.0 je ve stavu „under
development“ a ve výchozím stavu vypnutá. Zapíná se pro každou Mašinu
v uživatelském `~/.codex/config.toml`, který sdílí Codex CLI i Codex
Desktop. Zapni ji oficiálním příkazem, který zbytek souboru zachová:

```sh
codex features enable default_mode_request_user_input
```

Výsledkem je v `~/.codex/config.toml` tento záznam:

```toml
[features]
default_mode_request_user_input = true
```

Je to změna nastavení Codexu na Mašině, proto ji proveď se souhlasem
uživatele; soubor nepřepisuj celý. Ověř ji příkazem `codex features list`,
kde má řádek `default_mode_request_user_input` hodnotu `true`. Projeví se po
novém spuštění Codexu. Codex na zapnutou funkci ve vývoji upozorní
varováním; to je očekávané.

Claude Code nabízí `AskUserQuestion` ve výchozím stavu a nic se nezapíná.
Fork T3 Code
v Lazuriu funkci pro svá vlákna Codexu v Prostředích zapne samostatnou
změnou, která se teprve připravuje; do jejího nasazení na ni nespoléhej.
Kde nástroj chybí, platí textový fallback z decision 0211.

## GitHub přihlášení není Git transport

`gh auth status` dokazuje API přihlášení, nikoli schopnost Gitu číst privátní
SSH remote. Onboarding proto provede přihlášení jen jednou a před
materializací ověří přesný root remote:

```sh
gh auth status --hostname github.com
git ls-remote --exit-code --heads -- \
  git@github.com:<login>/<login>_GEN3.git refs/heads/main
```

Pokud první příkaz selže, přihlas správný účet **jednou** přes oficiální
interaktivní:

```sh
gh auth login --hostname github.com --git-protocol ssh --web
```

Volba `--git-protocol ssh` je součást téhož GitHub device/web párování. GitHub
CLI při loginu vyhledá existující SSH klíče a nabídne nahrání jejich veřejné
části; pokud žádný nenajde, nabídne vytvoření a nahrání nového. Agent tento
prompt smí potvrdit jen s níže uvedeným výslovným mandátem. Nespouští paralelně
druhý login a nepoužije `--clipboard`. Z CLI výstupu předá pouze krátkodobý
uživatelský ověřovací (device) kód a
`https://github.com/login/device` do aktuálního soukromého chatu; právě tento
user-facing kód je určený k opsání do browseru a standardně expiruje. Do
schránky, issue, repozitáře ani trvalého diagnostického logu jej nekopíruje.
Interní OAuth `device_code`, access token a privátní klíč nikdy nezobrazí.
Po otevření autorizační stránky jasně řekne uživateli jediný čekající lidský
krok. Po dokončení stejné relace ověří:

```sh
gh auth status --hostname github.com
gh config get git_protocol --host github.com
git ls-remote --exit-code --heads -- \
  git@github.com:<login>/<login>_GEN3.git refs/heads/main
```

Tím jeden pairing založí API session i SSH Git cestu; `gh auth status` sám
stále není důkaz transportu. Pokud API login uspěje a exact `git ls-remote`
ne, další `gh auth login` neopakuj: oprav jednorázově SSH transport tohoto účtu
standardním GitHub postupem. Nejdřív ověř existující klíč a jeho vazbu na
správný GitHub účet. Samostatné `gh ssh-key add` použij jen jako repair již
přihlášeného účtu, ne jako druhý výchozí onboarding tok. Vytvoření nového SSH
klíče a jeho nahrání je změna přístupu a Agent ji smí udělat jen s výslovným
souhlasem uživatele pro tuto mašinu a účet; privátní klíč nikdy nevypisuje ani
nevkládá do repozitáře. Potom zopakuje přesný `git ls-remote`, ne celý login.

Referenční chování drží oficiální dokumentace
[`gh auth login`](https://cli.github.com/manual/gh_auth_login). Samostatný
`ssh -T git@github.com` je jen doplňkový diagnostický probe a na úspěšné GitHub
autentizaci končí záměrně exit kódem 1; instalační gate proto rozhoduje podle
exact `git ls-remote`, ne podle samotného exit kódu `ssh -T`.

Stejný read-only preflight provádí `lazurio organization install` před klonem.
Reason `materialization_source_unavailable` proto znamená „ověř repo access a
deklarovaný Git transport“, ne „App zřejmě není nainstalovaná“.

Instalační prompt pro novou Builder Mašinu musí tuto hranici uvést výslovně:

- nepoužívej `organization activate --check` jako Builder gate a z odpovědi
  vyžadující `admin:org` neodvozuj stav App;
- při chybějícím SSH klíči smí Agent klíč vytvořit a nahrát **veřejnou** část
  na právě ověřený GitHub účet jen tehdy, když prompt obsahuje explicitní
  svolení k této přesné změně přístupu;
- po přihlášení nebo opravě klíče vždy ověř exact root pomocí `git ls-remote`
  a teprve potom spusť
  `lazurio organization install <github-login> --role module-contributor`.

Chce-li uživatel bez dalšího přerušení autorizovat SSH bootstrap, prompt má
říct: „Pokud pro tento účet chybí použitelný SSH klíč, máš svolení vytvořit na
této Mašině nový ed25519 klíč, nahrát přes `gh ssh-key add` pouze jeho veřejnou
část na právě ověřený GitHub účet a ověřit exact Organization root. Privátní
klíč nikdy nevypisuj ani nekopíruj mimo standardní SSH custody této Mašiny.“

## Konvergentní postup

```sh
lazurio organization install <github-login> --role module-contributor --json
lazurio organization install <github-login> --role module-contributor --json
lazurio doctor
```

Instalační Agent nekončí prvním výpisem. Vždy opakuje nápravu a read-only
ověření, dokud současně neplatí:

1. `lazurio install --json` má `status: "completed"`;
2. `lazurio doctor --tool-updates --json` nemá žádný required `fail`,
   `blocked` ani `incomplete`; chybějící nebo nečitelná verze povinného Gitu,
   GitHub CLI, Node.js či Codexu není warning, ale nedokončená instalace;
3. `lazurio organization install <github-login> --role module-contributor --json` je
   `current` nebo bezpečně `updated`, `access.status` je `ready` a exact SSH
   root probe prošel;
4. finální `lazurio doctor` je zelený včetně všech deklarovaných podřízených
   doctorů.

## Steward Mašina a restricted sloty

Organization manifest deklaruje u každého slotu `default_access` a
`required_roles`. Slot s `default_access: restricted` (nebo `private`) je
**restricted** — scope jen pro Admina Organizace. Klasifikace se čte výhradně
z této deklarace, nikdy z názvu nebo cesty (`infra` není restricted proto, že
se tak jmenuje). `expected`, `optional` i `role_based` jsou běžné sloty: Sync
se o ně pokusí a chybějící GitHub grant vrátí pravdivě jako
`materialization_source_unavailable`. Neznámý režim nebo malformed
`required_roles` je fail-safe `access_classification_unknown`: nic se
neklonuje, nic se na GitHubu nečte a Vlastník Organizace opraví manifest.

Tři cesty se liší jen v tom, co udělají s **absentním** restricted slotem:

```sh
lazurio organization install <github-login> --json
lazurio organization install <github-login> --role module-maintainer --json
lazurio organization install <github-login> --role module-contributor --json
```

- **Bez `--role`** je instalace explicitní operace Admina Organizace
  (`scope.restricted_slots: "include"`): absentní restricted slot se
  materializuje stejně jako běžné.
- **`--role module-maintainer` a `--role module-contributor`**
  (`scope.restricted_slots: "exclude"`) materializují jen běžné sloty a jejich
  descendants včetně podporovaných aktivních `repository_db_mount` na
  `mission-control/db` nebo `workspace/<module>/db`; deprecated
  `modules/<module>/db` se nematerializuje. Restricted slot i každý slot pod
  ním skončí ve výsledku jako `current` s reason `excluded_by_role_scope`: nad
  nimi neproběhne žádný `git clone`, `fetch`, `ls-remote` ani `gh api`. Tento
  stav je záměrný a odlišný od chybějícího grantu
  (`materialization_source_unavailable`, `next_action.kind: github_access`).
  Gate pro `--role module-maintainer` před klonem read-only ověří efektivní
  WRITE přihlášeného účtu na Organization rootu a běžných slotech, jejichž
  `required_roles` jsou prázdné, `*` nebo jmenují `steward`; blokovaný gate
  vrátí `steward_access_not_ready` a nic nematerializuje.
- **Běžný `lazurio update`** (`restricted_slot_policy: "defer"`) absentní
  restricted slot nikdy automaticky neklonuje a vrátí `current` s reason
  `restricted_not_materialized`. Už namountované restricted checkouty dál
  aktualizuje jako každý jiný. Částečná instalace podle role tedy zůstane
  stabilní i po dalších Sync bězích; jediná cesta k restricted slotu je
  explicitní instalace Admina Organizace výše.
- **Doctor** hlásí záměrně absentní restricted slot jako advisory
  `restricted_not_materialized` (severity `neutral`) s návodem na explicitní
  instalaci Admina Organizace. Chybějící povinná aplikace (`expected`) nebo povinný datový
  mount zůstává required `fail`; malformed deklarace je blocking
  `access_classification_unknown`.

Agent Správce modulu po instalaci reportuje zvlášť: aplikace ready, data mount
`repository_db_current`/`repository_db_materialized` a seznam
`excluded_by_role_scope` slotů; vyloučený restricted slot nikdy nevydává za
access blocker ani neřeší vyžádáním grantu.

Každý doporučený warning má v handoffu explicitní disposition: opraveno,
vědomě přijato uživatelem, nebo blokováno chybějící pravomocí. Required nález
se pouze „vezme na vědomí“ nikdy. Po změně perzistentního PATH Agent spustí
novou Codex relaci a z ní čistý proces; na Windows nestačí nový terminál
otevřený ze starého Codexu ani Explorer se starým environment snapshotem.
Restart celých Windows je pouze fallback po neúspěšném Codex relaunchi.

## Windows bez Developer Mode

Lazurio ani OrganizationTemplate nesmějí pro `.claude/skills` vytvářet
symlink nebo junction. Kanonický source je `.agents/skills`; `.claude/skills`
je Git-tracked, byte-for-byte odvozený mirror ověřovaný
`bun run doctor:agent-skills`. Fresh checkout i každý worktree jej proto už
obsahuje a Windows **nemusí být přepnutý do Developer Mode**. Příkaz
`bun run repair:agent-skills` je záměrně no-write diagnostika: drift ani
chybějící mirror nepřepisuje, ale vrátí je Agentovi k explicitní
Git-reviewované opravě v task worktree.

Neřeš to gitignored lokální kopií: ta by po každém checkoutu a worktree
vyžadovala další materializační krok a dovolila by lokální drift. Diagnostická
lane nepřepisuje žádný obsah ani symlink/junction odhadem; každý konflikt vrátí
Agentovi k bezpečné opravě v owning repu.

Stejná hranice platí pro závislosti Organization Apps. Bun hoisted linker
materializuje Organization-local `file:` balíček kopírovací cestou, která pod
standardním ne-elevovaným účtem bez Developer Mode skončí
`EPERM: failed copying files from cache to destination` bez ohledu na
`--backend`; elevovaný terminál ji maskuje, ale není podporovaný consumer.
Launchpad, Doctor i update proto na Windows spouštějí
`bun install --frozen-lockfile --linker=isolated`: Bun přesný cíl hardlinkuje
do `node_modules/.bun` a do `node_modules` vystaví junction, což nevyžaduje
žádné privilegium ani Developer Mode. Příkaz spouští Bun, který App připíná
v `package.json#packageManager`, a App bez přesného pinu Bun uživatele jako
dřív (decision 0171 s dodatkem z 2026-10-24); volbu `--linker` zná Bun od
verze 1.2.19, takže ji umí každá verze od minima v `lazurio/toolchain.json`. Lockfile zůstává byte-identický, Lazurio
přijme jen store, jehož každý soubor je totožný filesystem objekt se souborem
deklarovaného cíle, a layout je pnpm-like bez hoistingu tranzitivních balíčků.
Agent tento stav neobchází spuštěním Codexu „jako správce“, zapnutím Developer
Mode ani ruční kopií balíčku do `node_modules`.

CLI Root nevybírá ani neukládá jako další konfiguraci. Produkční instalace
vždy používá `~/Lazurio` na macOS/Linuxu a `%USERPROFILE%\\Lazurio` na
Windows. Tím mají uživatelé i Agenti jednu předvídatelnou cestu a absolutní cesta
současně nese OS účet Mašiny. `--root` proto tato operace nepřijímá.

První běh materializuje exact Organization root do složky pojmenované podle
root repa, `organizations/<CanonicalLogin>_GEN4` nebo
`organizations/<CanonicalLogin>_GEN3`. Existující složka stejného loginu
s druhou příponou zůstává: Prostředí může mít `organizations/X_GEN3`
s originem už na `X_GEN4`, než se složka přejmenuje (rozhodnutí N2). Dvě
složky jedné Organizace instalaci zastaví. Pak přes běžný update reconciler doplní
dostupné deklarované Moduly. Potom může tentýž explicitní installer atomicky
doplnit aktivní `repository_db_mount` pouze na root-space `mission-control/db`
nebo kanonickém `workspace/<module>/db`, vždy jen pod právě jedním deklarovaným
a skutečně materializovaným parent Git repozitářem. Deprecated
`modules/<module>/db` skončí fail-closed bez materializace. Installer ověří Organization-owned child remote,
deklarovanou branch, Git ignore v parent repozitáři a bezpečnou fyzickou cestu.
Duplicitní legacy `repository_db` projekce není další autorita; rozhodují
normalizovaná Git pole slotu. Nemá-li deklarovaný Mission Control právě jeden
aktivní `mission-control/db` mount s tímto kontraktem, install dál skončí
`blocked` — nesmí hlásit úspěšnou konvergenci s chybějícími daty. Každý
čerstvě materializovaný checkout používá pro úvodní clone
`--single-branch`, ale před publikací dostane přesně jeden kanonický fetch
refspec `+refs/heads/*:refs/remotes/origin/*`. Následný update, review ani
Doctor proto nezdědí úzký refspec omezený jen na bootstrap branch.

Existující repository-db checkout installer nefetchuje ani nefast-forwarduje:
ověří pouze čistý exact Git root, remote a deklarovanou branch. Ongoing sync,
commit a publish zůstávají v repository-db workflow a obecný `lazurio update`
jej dál vynechává. Druhý běh musí být `current`, pokud se mezitím nezměnil
lokální stav. Agent rozhoduje podle stabilních polí `state`, `target.reason`
a vnořeného update reportu, ne podle lokalizované věty.

Veřejné stavy jsou pouze:

- `current` — root i dostupná deklarovaná hierarchie už odpovídají `main`;
- `updated` — alespoň jeden bezpečný checkout byl doplněn nebo fast-forwardnut;
- `blocked` — alespoň jedna část potřebuje přístup nebo bezpečnou nápravu.

`blocked` neznamená rollback už ověřených checkoutů. Typickým případem je
private Modul, který přihlášený uživatel nevidí: dostupné Moduly zůstanou
nainstalované a report označí jen nedostupný slot. Po opravení GitHub accessu
Agent spustí stejný příkaz znovu.

## Kdy Agent nesmí stav opravovat odhadem

CLI failne před přepsáním dat, když cílová cesta:

- je symlink/junction alias, soubor nebo case-insensitive kolize;
- obsahuje dirty tracked či untracked změny;
- používá jiný GitHub origin nebo cizí Forge binding;
- nemá čistý checkout deklarované default branche;
- po fetchi obsahuje ahead/diverged historii nebo neplatný manifest.

V takovém případě zachovej všechny commity a soubory, pracuj v task worktree a
oprav přesnou příčinu. Nepoužívej `reset --hard`, force push ani ruční přesun
cizího checkoutu. Login je jen locator: immutable Organization a repository ID
se ověřují před klonem, ve stagingu i znovu před atomickým přesunem, takže rename
race nebo znovupoužitý namespace nemůže tiše nainstalovat cizí root.

Stejně fail-closed zůstane repository-db target, když jeho parent není přesný
Git root, `db/` není ignorované přímo v tomto parent repozitáři nebo existující
databáze obsahuje lokální změny či jiný remote/branch. Ignore Organization rootu
sám o sobě child databázi neautorizuje.

## Handoff

Do PR nebo instalačního reportu uveď exact CLI verzi, GitHub login, immutable
ID z JSON reportu, výsledný target, celkový stav a všechny blocked repo reasons.
Uveď také stav installer-managed `mission-control/db` mountu; `current` zde
dokazuje identitu a čistotu, nikoli online aktuálnost jeho datové branche.
Secrets, provider stderr ani obsah jiné Organization do reportu nekopíruj.

Reprodukovaný obecný problém Lazurio instalátoru reportuj podle
[`manual/github-issues.md`](github-issues.md) do
`HumanAndMachines/Lazurio`; Organization-specific problém patří do privátního
owning repa. Instalační Agent smí issue vytvořit nebo doplnit jen tehdy, když
prompt obsahuje explicitní publikační mandát pro tento repo. Jinak vrátí
sanitizovaný návrh issue a exact cílový repo v handoffu.

## Logo Organizace

Organization-owned logo pro sdílený Launchpad patří do `brand/logo.png`
v Organization root repozitáři (běžný soubor PNG, nejvýše 2 MiB).
Launchpad jej načte automaticky a obslouží svou existující chráněnou logo
route. Kvůli logu nezakládej Organization-local Launchpad aplikaci.
Historické asset cesty `launchpad/app/v1/web/` zůstávají pouze fallback pro
starší checkouty; `brand/logo.png` má přednost. Symlinky, únik mimo Organization
a příliš velké soubory se nepřijímají.

Moduly používají své standardní statické assety pro hlavičku a favicon.
Kopie organizačního loga drží ve vlastním repu, aby mohly fungovat samostatně
i bez spuštěného Launchpadu. Provenienci a postup aktualizace kopií dokumentuj
u originálu v Organizaci. GitHub avatar se nastavuje zvlášť v profilu Organizace.
