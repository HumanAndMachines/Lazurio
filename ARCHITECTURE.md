# Architektura Lazuria

> **Cílový přístupový model, 2026-10-06 (0192):**
> [Účet, zařízení a přístupy k Environmentům](manual/environment-access-model.md)
> rozlišuje Lazurio uživatele, schválení zařízení Adminem Organizace,
> plný/aplikační přístup a směrové vzdálené operace. Platí i pro týmový
> Environment bez GitHub identity návštěvníka. GitHub Team dál vymezuje
> zdrojové schopnosti Environmentu. Níže popsané Team/GitHub vstupní vazby
> jsou dosavadní implementace k migraci; nejde o okamžitou změnu runtime.


> **Buddy v Osobním Prostředí (decision 0210).** Buddy běží v Osobním
> Prostředí svého uživatele. Buddy GEN3 (Hermes Agent z forku
> `Lazurio/hermes-agent`) byl 2026-12-08 odstraněn z Osobních Prostředí,
> kde běžel; Buddy, kterého Lazurio dodává, je Buddy GEN4 v Lazurio
> Platform, vlákno sdíleného T3 Code v Osobním Prostředí (dodatek 0180
> z 2026-11-16; stav nasazení vede rejstřík rozhodnutí). Samostatný hostovaný Buddy na
> dedikované VPS, Resident distribuce Buddyho a Zulip skončily; dosavadní
> hostované instalace se do své migrace řídí pravidly svého hostu. Pravidla pro
> agenty drží [manuál Buddyho](manual/buddy.md).


Tento dokument je krátká mapa cílového systému. Popisuje jeho hlavní části,
hranice a pravidla. Neobsahuje podrobný provozní postup ani úplný popis
současné implementace.

Při hledání odpovědi rozlišuj:

- **Formální rozhodnutí** drží [decision register](manual/decision-register.md).
  Pokud je s touto mapou v rozporu, musí se před změnou systému novelizovat.
- **Cílový model** popisuje tento dokument.
- **Aktuálně podporovaný stav** dokazují schémata, manifesty, kód a testy.
- **Pracovní postup Agentů** určuje `AGENTS.md` v příslušné oblasti.
- **Provozní detaily** patří do `manual/` a dokumentace konkrétního nástroje.

Výslovně vedená migrace může dočasně znamenat, že nasazený stav ještě cílovému
modelu neodpovídá. Dokumentace ale nesmí starý a cílový stav vydávat za dvě
rovnocenné architektury.

## Model v jedné větě

> **Owner vlastní Mašinu jako jednu runtime, bezpečnostní a recovery hranici.
> Resident na ní může dlouhodobě žít, Agenti na ní dočasně vykonávají práci a
> Lazurio systém distribuuje a koordinuje, aniž musí stát mezi Ownerem a jeho
> prostředím.**

```text
Owner
└── Machine                         jedna bezpečnostní hranice
    ├── Resident (volitelně)        dlouhodobá identita a mandát
    └── Agent sessions              dočasní vykonavatelé práce

Lazurio                             distribuce, životní cyklus a koordinace
```

## Základní pojmy

| Pojem | Význam |
| --- | --- |
| **Owner** | Uživatel nebo Organizace, která vlastní Mašinu, její data, přístupy a poslední cestu obnovy. |
| **Machine (Mašina)** | Fyzické zařízení, virtuální server nebo providerem izolovaný hostovaný pracovní prostor, který Lazurio chápe jako jednu sdílenou runtime, bezpečnostní a recovery hranici se známým Ownerem. Není to třída hardwaru ani registrovaná identita. |
| **Resident** | Dlouhodobá digitální identita s kontinuitou, pamětí a mandátem. Dnes je jí Buddy, který běží v Osobním Prostředí svého uživatele (decision 0210). |
| **Task Agent** | Dočasná pracovní relace pro konkrétní úkol, například Codex, Claude Code nebo Cursor. V běžné řeči se může zkrátit na „Agent“. |
| **Organizace** | Jedna firma, jedna GitHub Organization a jedna access hranice. |
| **Personalspace** | Privátní prostor právě jednoho uživatele a jeho případného Buddyho. |
| **Modul** | Verzovaná pracovní schopnost uvnitř Organizace nebo Personalspace. Může, ale nemusí obsahovat spustitelnou aplikaci. |
| **Hostující Modul** | Modul jiné (domovské) Organizace namountovaný jako kontext ve `workspace/<DomovskáOrganizace>_GEN3/<repozitář>` hostitelské Organizace. Manifest hostitele ho deklaruje polem `home_organization`; vlastnictví, granty, pravidla i Publikace zůstávají domovské Organizaci, nic se nekopíruje a hostitel ho nespouští (decision 0221 s dodatkem z 2026-10-31). |
| **Lazurio Environment** | Prostředí jedné Mašiny: vybraný profil Mašiny, Lazurio Folder a všechny nástroje a přihlášení, které jsou na Mašině dostupné. Je to prostor, ve kterém pracují Agenti; vlastní ho LazurioPlatform přes `lazurio` CLI a uživatel Mašiny. Uživatelům se ukazuje jeden ze čtyř druhů: Osobní, Pracovní (jeden uživatel), Týmové (sdílené Teamem) nebo Prostředí služeb (Služby serveru, jedno na každém serveru Organizace, jen pro její Ownery a Adminy; decision 0209, dodatek z 2026-10-29). Prostředí služeb je cílový druh: dokud ho nenasadí shell Platformy a Dashboard, rozhraní ho ukazuje jako Pracovní; Prostředí s automatizacemi persony je uživatelům Pracovní a vlastní počítač uživatele druh nemá (decisions 0165, 0207 s dodatkem z 2026-10-18). Česky se mu směrem k uživatelům říká Prostředí a o konkrétním se píše s druhem, například „toto Pracovní Prostředí“ (decision 0170, dodatek 2026-10-15). |
| **Remote Environment** | Uživatelský název hostované Mašiny: pracovní VM Organizace na `launchpad.<mašina>.<org>.lazurio.io` v síti Organizace (decision 0146), nebo osobní VM na `launchpad.<login>.lazurio.io` v domovském tailnetu svého uživatele (decisions 0153–0155). Stejný pojem používají Codex a T3 Code; směrem k uživatelům se neříká „VM“, interní pojem je Mašina (decisions 0160, 0170). Česky hostované Prostředí vlastní jméno nemá; kde je potřeba odlišit ho od místního, popíše se jako „Prostředí na serveru“ (popis umístění, ne název). |
| **Local Environment (česky „váš počítač“)** | Technický pojem pro tento počítač: zařízení, u kterého uživatel právě sedí a které není hostovanou Mašinou. Uživatelům se neukazuje jako druh Prostředí; je to „váš počítač“ (decision 0207, dodatek z 2026-10-18). Listener není klasifikátor (hostovaný Launchpad také běží na loopbacku za svou bránou). Osobní laptop nikdy není Remote Environment (decisions 0155, 0160). |
| **Conglomerate** | Pohled na graf všech Mašin uživatele napříč jeho Organizacemi. Je to diagram a orientace, ne autorita, ACL ani registr; fakta o Mašině zůstávají u jejího Ownera (decision 0144). |
| **Conglomerate Host** | Mašina, která pro jeden Conglomerate provozuje Headscale a pro každou jeho Organizaci vlastní Lazurio Vaultwarden (decision 0203). Nehostuje checkouty ani Workspace Moduly Organizací. |
| **`lazurio.machine.json`** | Identita Mašiny zapsaná při jejím zprovoznění: `machine_id`, Owner, Organizace, profil, custody repozitář a vyšší provider/operator hranice. U volného Prostředí (0216) doplní osobu až přidělení. Zdroj pro každou operaci, která má pojmenovat Mašinu, jejího Ownera a vyšší hranici. |

**Uživatel** je člověk, pro kterého a se kterým Agenti pracují: ten, kdo
Environment ovládá, a tím ovládá i Agenty, které v něm spouští. Agenti jednají
za něj a v jeho živých právech; uživatel dává pokyn k Publikaci a má poslední
slovo. Uživatelem je vždy člověk: na osobním Environmentu jeho Owner, na
pracovním Remote Environmentu Přidělený uživatel, tedy ten, komu ho
Organizace přiřadila, na týmovém Remote Environmentu právě připojený člen
Teamu a na Environmentu Henry odpovědný Vlastník Organizace nebo Admin
Organizace (decision 0175 s dodatkem z 2026-10-21; starší záznamy mu říkají
Operátor). Není to role v Organizaci ani Uživatel aplikace (role podle
decision 0234). Ve sdíleném Hosted Team Workspace je Ownerem Organizace a
jednotliví uživatelé ho používají s oprávněním; používáním Mašiny její
vlastnictví ani org-wide pravomoci nezískávají. V Organizaci
rozhodují jejich skutečná oprávnění u poskytovatelů, ne textový název role.
Provozovatel hostingu (Lazurio Machines), který Remote Environment dodává, je
jiná role.

Machines a LazurioPlatform se potkávají na handoveru jedné Mašiny (decision
0144): Machines dodají Mašinu online se systémem, sítí, SSH a sudo,
`lazurio.machine.json`, vstupem přes společnou Auth bránu a nainstalovaným
releasem LazurioPlatform; od té chvíle vlastní Lazurio Environment uvnitř
LazurioPlatform a uživatel Mašiny. Pin provozovatele pro release
LazurioPlatform je minimum: rollout Lazurio doinstaluje nebo opraví a Mašinu
pod pinem zvedne, verzi nikdy nesníží; vyšší verzi si uživatel aktualizuje sám
přes `lazurio update` bez rolloutu (decision 0161, dodatek 2026-09-28).
Machines v cílovém kontraktu neudržují vlastní workspace resident ani
artefakty. Současný workspace-VM installer je výslovný migrační stav, nikoli
přenos vlastnictví Environment do Machines. Podrobný kontrakt předání,
prázdného startupu a odpovědností drží
[manuál předání hostované Mašiny](manual/hosted-machine-handover.md).

## Pevná pravidla systému

### 1. Jedna Mašina je jedna bezpečnostní hranice

Mašinu určuje společný podporovaný rozsah dopadu, lokální runtime stav a cesta
obnovy, ne počet fyzických serverů. Lokální workstation, osobní hostovaná
Mašina a celý Hosted Team Workspace proto mohou být třemi konkrétními druhy
Mašiny.
Samotný proces, Modul, aplikace, worktree, browser, Unixový účet nebo libovolný
kontejner Mašinou nejsou.

Procesy s root nebo srovnatelnou autoritou mohou kompromitovat celou Mašinu.
Unixový účet, kontejner nebo aplikační profil uvnitř ní proto nejsou samy o
sobě tvrdou bezpečnostní hranicí. Hostovaný pracovní prostor se počítá jako
Mašina pouze tehdy, když jeho celý podporovaný infrastrukturní obal vymezuje
vlastní soubory, procesy, síť, credentials, lifecycle a obnovu a provider
vynucuje oddělení od sourozeneckých prostorů.

Více Residentů může sdílet Mašinu jen tehdy, když Owner vědomě přijímá společný
rozsah rizika. Pokud mají být skutečně oddělení, potřebují oddělené Mašiny nebo
rovnocenně silnou infrastrukturní izolaci.

Hranice mohou být vrstevnaté. Organization Host může být providerovou Mašinou
a současně hostit několik Mašin typu Hosted Team Workspace na tenantní vrstvě.
Pro Přispěvatele modulu a Agenta je nejbližší hranicí jeho Team Workspace;
root nebo srovnatelná autorita hostu ale zůstává vyšší doménou kompromitace a
obnovy a může ovlivnit všechny Workspaces na hostu. Izolace sourozeneckých
Teamů proto není tvrzením, že jsou izolované od oprávněného host operatora
nebo provideru.

V komunikaci vždy používej konkrétní druh hranice: například „lokální Mašina
Kolegy“, „osobní hostovaná Mašina“, „Hosted Team Workspace Mašina“ nebo
„Organization Host Mašina“. „Team Machine“ je nanejvýš hovorová zkratka pro
Hosted Team Workspace, ne další systémový objekt. Lazurio pro Mašiny nezavádí
centrální registr ani vlastní IAM; konkrétní hranici dokazují její
podporovaný profil a infrastruktura daného Ownera a provideru. Jediný lokální popis identity je
`lazurio.machine.json` (decision 0144): owner-bound soubor zapsaný při
handoveru z desired state v Deployment Repu Ownera, který uvnitř Mašiny jen
jmenuje Mašinu, Ownera a vyšší hranici. Není to registr, manifest s
oprávněními ani zdroj přístupu; nic neautorizuje a bez něj Mašina nebyla
dodána přes Machines.

### 2. Přístup drží existující poskytovatelé

- **GitHub** určuje členství, přístup k repozitářům, review a možnost
  publikovat.
- **Tailscale nebo jiná schválená přístupová vrstva** určuje síťový přístup.
- **Poskytovatel Mašiny** drží vlastnictví infrastruktury a cestu obnovy.

Lazurio tato oprávnění nekopíruje do druhého interního IAM. Lokální přítomnost
checkoutu také sama nedokazuje přístup u poskytovatele.

Manifest interní Team pouze váže na neměnné ID odpovídajícího GitHub Teamu;
oprávnění z něj nevzniká. Builder readiness je explicitní čerstvý readback
efektivního oprávnění přihlášeného GitHub účtu na přesných repozitářích, které
instalace na dané Mašině materializuje; cestu grantu (Team, přímý collaborator)
nezkoumá, protože přístup skládá GitHub sám. Běžný offline Doctor tento síťový
provider gate nepředstírá.

### 3. Resident a Agent jsou různé identity

Resident má dlouhodobý vztah, paměť a mandát. Agent dostane konkrétní úkol,
pracuje v ohraničené relaci a odevzdá atribuovaný výsledek. Resident může práci
Agentovi delegovat; jejich identity se tím neslučují. Buddy svou vlastní práci
deleguje botům MausBotu a agenti ve vláknech T3 Code ho sami neoslovují
(dodatek 0210 z 2026-10-20 noc).

### 4. Lazurio není povinný prostředník

Lazurio distribuuje software, drží kontrakty, Doctor, Launchpad, Guide a
životní cyklus. Nemá být povinnou cestou každé zprávy, inference nebo lokální
operace a nemá automaticky číst obsah Personalspace, GBrainu ani organizační
paměti.

Plný Resident musí po dočasném odpojení Lazuria dál komunikovat se svým
Ownerem, používat lokální paměť a nástroje a pracovat s již udělenými
přístupy u poskytovatelů.

## Buddy a Prostředí Henry

Hard pravidlo Lazuria: jeden uživatel má právě jednu vlastní hostovanou osobní Mašinu, své Osobní Prostředí. Buddy běží přímo v ní a funguje v jejím rámci (decision 0210); žádný vedlejší osobní Buddy host ani výjimka ze singletonu. Další hostované Mašiny vyžadují Organizaci. Organizace může vlastnit více oprávněných Mašin i pro stejného uživatele; GitHub určuje oprávnění. Více fyzických klientských zařízení, migrace nebo záloha nejsou druhé nezávislé hostované osobní prostředí. Osobní URL je `<app>.<personal-dns-slug>.lazurio.io`; organizační URL `<app>.<machine>.<github-org-login>.lazurio.io`. Kanonický zápis je lowercase, hostname case-insensitive; tím nevzniká nový grant ani runtime změna. Autoritou jsou [root rozhodnutí 0153/0154](manual/decision-register.md).

Prostředí vznikají předem do zásoby (decision 0216). Server dané třídy nese pevný počet dílů (díl = 4 vCPU / 8 GiB / 60 GiB; Prostředí má 1, 2 nebo 4 díly) a mimo ně jedno Prostředí služeb; paměť ani disk se nesdílí. *Volné Prostředí* je nainstalované, bez osoby a s neutrálním technickým jménem; Ownerem volného osobního Prostředí je provozovatel, volného Pracovního Prostředí Organizace. *Přidělení* je jediný zápis v Lazurio Auth (přidělený člověk a generace); vstup, adresa s osobním slugem, certifikát, síť a přehled v Dashboardu se z něj odvozují a Prostředí se samo dokončí pod účtem člověka. Osobní slug se zmrazí při přidělení a člověk se tím jednou a natrvalo stává Ownerem osobního Prostředí. Uvolněné Prostředí se nepředává: zanikne a pipeline vytvoří nové volné.

*Stanoviště* (decision 0217) je Pracovní Prostředí Organizace LazurioDevelopment přidělené jednomu člověku. Nese Lazurio root s Organizacemi, ve kterých má ten člověk živá práva, jako jeho počítač. Vůči ostatním Organizacím je jeho klientem. V tailnetu vlastního Conglomerate je už uzlem a k Prostředím jiných Organizací má jen dosah schváleného zařízení svého člověka (decision 0192), který deklaruje Admin každé té Organizace. Do tailnetu jiného Conglomerate vstupuje jen headless klientem, kterého schválí Admin té Organizace. Každý takový tailnet má na stanovišti vlastní síťový prostor, všechny běží naráz a vlákno tailnet volí u příkazu; globální profil, který by si vlákna přepínala, neexistuje. Mezi tailnety nic neroutuje. Personalspace na stanovišti není. Server LazurioDevelopment se nedělí na díly 0216; nese jen stanoviště, Prostředí Henry a Prostředí služeb, rozdělené na míru.

Buddy a Prostředí Henry se liší vlastníkem, mandátem a správou dat. Buddy běží
od decision 0210 v Osobním Prostředí svého uživatele, dnes jako Buddy GEN4:
vlákno sdíleného T3 Code (Buddy GEN3 na Hermes Agentovi byl odstraněn 2026-12-08).
Automatizovanou
práci Organizace nese Prostředí Henry: obyčejné Pracovní Prostředí Organizace
s nastavenými automatizacemi, ve kterém práci dělají boti Lazurio MausBotu pod
vlastním GitHub účtem persony a ve kterém může pracovat i uživatel (decisions
0169 a 0170 s dodatkem z 2026-10-19).

| Vlastnost | Buddy | Prostředí Henry |
| --- | --- | --- |
| Owner | jeden uživatel | Organizace |
| Odpovědný uživatel | Owner Osobního Prostředí | Vlastník Organizace nebo Admin Organizace, který automatizace nastavuje |
| Mandát | osobní | pracovní a organizační |
| Paměť | osobní GBrain | paměť Lazurio MausBotu, oddělená pro každou Organizaci |
| Síťová bezpečnostní hranice | Ownerova | organizační |
| Přístupy | delegace Ownera | granty Organizace pro vlastní GitHub účet persony |
| Technický základ | vlákno sdíleného T3 Code v Osobním Prostředí (Buddy GEN4) | Pracovní Prostředí Organizace s týmem botů Lazurio MausBotu |

Buddyho oslovuje jen jeho uživatel, Owner Osobního Prostředí, a jen on mu zadává
tahy (decision 0210 body 4 a 12). Owner Mašinu vlastní a může ji měnit. Buddy
pracuje bez sandboxu s plnými právy Osobního Prostředí jako ostatní agenti
(decisions 0172 a 0210); hranici drží Osobní Prostředí, mandáty a to, že tahy
zadává jen jeho uživatel.

S personou Prostředí Henry se běžně spolupracuje přes GitHub: pull requesty,
review a přiřazení. SSH do něj má jen jeho odpovědný uživatel pro servisní
zákroky a vlastní pull requesty persony schvaluje člověk: Vlastník
Organizace, Admin Organizace nebo Správce modulu (decision 0169 body 1 a 5,
názvy rolí podle 0234). Persona je jméno a charakter agentů
v Prostředí, ne uživatel ani pravomoc.

Pravidla pro práci s Buddym, jeho profilem a pamětí drží
[manuál Buddyho](manual/buddy.md). Immutable runtime Lazuria a jeho profil
Workspace popisuje [manuál Residentů](manual/lazurio-resident-profiles.md).

**Osobní Prostředí:** osobní VM uživatele, ve které běží Buddy. Drží Personalspace, osobní paměť a identity, nikoli organizační klony. Ty zůstávají na přidělených Organization-owned Mašinách; individuální pracovní VM vlastněná Organizací se tím nestává osobní. Produktové pořadí a Dashboard etapy určuje kanonický plán v Mission Control v3. Dosavadní hostované instalace Buddyho na dedikované VPS zůstávají do své migrace, jak jsou, a řídí se pravidly svého hostu (decision 0210 bod 1).

## Pracovní prostory

Lokální a hostovaný Workspace mají pro Přispěvatele modulu stejný model:
Lazurio root, Organization checkouty, worktrees, nástroje Agentů, Launchpad a
vývojové procesy Modulů. Liší se infrastrukturním a síťovým obalem.

### Individuální hostovaná VM

Individuální VM je pracovní Mašina jednoho přiřazeného uživatele. Machines
připraví čisté Lazurio; uživatel se přihlásí vlastním GitHub účtem a vybírá
Organizace podle svých živých práv a pravidel umístění dat. Ownerem VM může
zůstat Organizace, ale její vlastnický label není allowlist jejího pracovního
obsahu. Přístup do VM není přihlášení k repozitářům. Jednočlenný Team použitý
pro gateway admission sám neurčuje sdílenou Git identitu.

Více Organizací na individuální VM je cílový kontrakt; současný hosted runtime
ještě používá single-Organization/Team filtr. Dokud tento rozdíl není
verzovaně odstraněný a ověřený, jde o migrační omezení popsané v manuálu
předání, nikoli o hotovou podporu. Hosted request trust zůstává zachovaný.

### Hosted Team Workspace

Každý Hosted Team Workspace se na tenantní vrstvě počítá jako samostatná
Machine. Ne proto, že obsahuje kontejner, ale proto, že celý podporovaný obal
Workspace vymezuje jednu sdílenou vývojovou dílnu pro konkrétní Team:

- členové Teamu sdílejí soubory, procesy a síťový prostor;
- různé Team Workspaces jsou od sebe oddělené na tenantní vrstvě;
- jednočlenný Team Workspace stále používá týmovou identitu a kontrakt;
  není náhradou individuální VM s osobním GitHub přihlášením;
- uvnitř běží T3 Code, nástroje Agentů, Launchpad, checkouty a worktrees;
- řídicí infrastruktura, klíče poskytovatele, Tailscale/VPN sidecar a HTTPS ingress
  zůstávají mimo pracovní prostředí.

Ownerem je Organizace; členové Teamu jsou oprávnění uživatelé sdílené Mašiny.
Workspace nepřebírá ani nemountuje jejich Personalspace. Organization Host
operator zůstává vyšší doménou obnovy a kompromitace, ale běžný Team ani jeho
Agent tím nezískává přístup k host OS, jinému Workspace nebo org-wide
credentials.

Cílový model GitHub identity Hosted Team Workspace určují decisions 0147 až
0149 (`manual/decision-register.md`). Workspace nemá přiřazeného uživatele:
uživatelem je ten, kdo je právě připojený a má oprávnění (decisions 0175/0192). Jeho Git identitou je platformní GitHub App Lazurio for GitHub dosahovaná
přes per-Organization token broker, který vydává krátkodobé tokeny scoped na
jeden repozitář — privátní klíč App na Mašině nikdy neleží. Nasazený broker
autorizuje podle id workspace, jeho unikátního credentialu a
`repository_ids`; vazba workspace na neměnný `github_team_id` a živé ověření
GitHub Team → repository grantu při každém vydání tokenu (fail closed) je
cílový kontrakt, který vyžaduje versionovanou změnu `Lazurio/github-app`
s testy a migrací existujících policy před rolloutem. Commity z Workspace
mají committera `lazurio-for-github[bot]`, autora jako Teamovou
pseudo-identitu a trailer `Lazurio-Workspace: <organization-slug>/<team-slug>`
(cílově vedle něj `Lazurio-Environment: <machine>.<org>`, decision 0167);
každá změna jde přes pull request otevřený botem s labelem `team:<slug>`;
přímo do `main` se nepushuje. Každý pull request z Team Workspace schválí a
publikuje jmenovaný uživatel, který za něj odpovídá; agent se zeptá, komu
publikaci předat, a sám nemerguje (decision 0148 ve znění dodatku
z 2026-10-05, LazurioPlatform F31). Token s `contents: write` umí na
nechráněné `main` pushnout i merge dokončit, proto na GitHub Free pravidlo
„jen přes PR“ drží proces a policy a provider-enforced je až s branch
protection na placeném plánu; principy jsou stejné. Jedinou živou autoritou přístupu Teamu k repozitářům zůstává GitHub
(decision 0149): Dashboard smí vlastnit chtěné mapování jako reviewovaný
vstup broker policy, ale samo přístup neuděluje ani neudržuje.

Supervisor udržuje pouze T3 Code a Launchpad. Vývojové procesy Modulů spouští a
zastavuje Launchpad. Dashboard pouze zpřístupňuje vstupy pracovního prostoru;
procesy Modulů neřídí. Per-module kontejnery, Docker-in-Docker a další
orchestrátor nejsou součástí tohoto modelu.

Hosted Team Workspace je privátní vývojové prostředí, ne produkční nasazení.
Hostovaný odkaz na aplikaci vede přes autentizovaný HTTPS/WSS ingress; interní
port Modulu se veřejně nevystavuje. Produkční aplikace se v Dashboardu mohou
objevit jen z ověřeného katalogu produkčních nasazení, nikdy ze seznamu
vývojových služeb Workspace.

Launchpad proto používá tři oddělené lifecycle profily:

- **localhost** je úsporná dílna. `Start` a `Open` spouštějí přesný `main` nebo
  worktree jen pro život aktuální Server instance. Kliknutí nevytváří trvalý
  intent; graceful shutdown ukončí celý spravovaný process tree a další start
  Launchpadu nic neobnovuje. App z `main`, která deklaruje sestavenou verzi
  (`build_output` nebo `start_script`), běží jako sestavení aktuálního commitu
  uložené mimo checkout, nikdy jako vývojový server; ten běží jen z worktree
  (decision 0212 bod 9, Module Standard kap. 4.7);
- **Hosted Team Workspace** drží T3 a Launchpad always-on, ale moduly spouští
  podle potřeby (DEV-6579, náhrada eager části decision 0137). Manifesty
  Organizace určují dostupné Team moduly a jejich výchozí Apps. `Open` i
  autentizovaný přímý odkaz používají stejný module lease a runtime manager;
  `Stop` modul zastaví až do dalšího otevření. Browserové požadavky na pozadí
  (fetch, asset nebo WebSocket reconnect) nejsou nové otevření; ingress je
  pouze zkontroluje. Navigace a přímí nebrowseroví klienti mohou App otevřít.
  Spuštěnou App manager udržuje v aktuální session, dostupnost katalogu ani
  health kontrola ji neprobouzí. Cold start nic nespouští; první otevření
  použije `main`. Volba worktree Přispěvatele modulu žije jen v aktuální
  session a ingress ji zachovává;
- **production** přijímá jen reprodukovatelný Build a běží na samostatném
  produkčním runtime. Team katalog, Launchpad proces ani worktree nejsou
  deployment input.

Machine-wide evidence odvozená ze Start/Open kliknutí není konfigurace žádného
z těchto profilů. Launchpad ji nevytváří ani nečte.

Launchpad LazurioPlatform, který rezidentní Launchpad nahradí (decision 0167),
tyto profily mění: na Linuxu jsou moduly služby operačního systému, spouští je
Launchpad i CLI `lazurio module …` a restart Launchpadu přežijí; na macOS
zůstávají vázané na session. Spouští moduly z `main`; volba worktree nepatří do
přepnutí hostovaných Mašin; náhled pull requestu tam dostane dočasnou URL
Environmentu jako lease (směr rozhodnutý dodatkem 0167, pravidla lease jsou
návrh shapingu).
Profily výše platí pro Launchpad instalací Root Repa do jejich migrace
(decision 0164).

## Runtime Modulu a porty

Port je součást verzovaného kontraktu Modulu. „Lease“ v tomto kontextu znamená
pojmenovanou rezervaci konkrétního listeneru.

`lazurio.runtime.v1` popisuje vývojový proces pro Launchpad a Doctor: příkaz,
listenery a health check. Není to kontrakt produkčního nasazení.

| Vrstva | Co vlastní |
| --- | --- |
| Organization manifest | Rozsah `module_port_pool` pro přidělení **nových** portů. Kanonická authoring autorita je `lazurio.organization.json`; dosud nemigrovaný mount zůstává ve stavu `legacy` a `company.gen3.json` je po migraci jen parity-ověřená legacy compatibility projection. |
| `lazurio.module.json` | Přesný port, jeho název a seznam aplikací Modulu. Je jedinou autoritou konkrétního čísla. |
| `package.json#lazurio.runtime` | Příkaz, protokol, health check a odkaz na pojmenovaný lease. Číslo portu znovu neurčuje. |
| Launchpad | Při startu načte lease, předá host a port procesu a řídí jeho životní cyklus. Port nevymýšlí ani trvale neukládá. |
| Hosted infrastruktura | Ze stejné přesné revize zdroje odvodí proxy, subdoménu a interní cíl. Port nepřepisuje. |

Při přímém vývojářském startu načte aplikace lease sama z
`lazurio.module.json`. Při startu přes Launchpad dostane stejné hodnoty jako
procesní vstup a odmítne je, pokud s manifestem nesouhlasí.

Na jedné Mašině běží pro daného uživatele jeden sdílený Lazurio Server. Jeho
aktuální lokální adresu, obsluhovaný machine `root_id` a právě vybraný
`control_root_id` (main nebo konkrétní worktree) drží jediný locator ve
standardním per-user state prostoru operačního systému (`Application Support`,
`XDG_STATE_HOME` nebo `LocalAppData`). Jde o ukazatel na Server, ne o registr
modulových portů; změna control rootu nahradí tutéž sdílenou instanci, nevytvoří
druhý Server. Singleton nevynucuje hledání portů: Server po celou dobu života
drží per-user lifetime lease ve stejném state prostoru. Chybějící locator proto
nezruší důkaz, že Server stále běží, a další proces zůstane fail-closed.

Z toho plynou tato pravidla:

1. Přesný port je v Gitu právě jednou: v `lazurio.module.json` daného Modulu.
   Není v `.env`, náhradní hodnotě ve spouštěcím skriptu ani v centrálním
   registru Lazurio rootu.
2. `module_port_pool` je pouze přidělovač nových portů. Již používaný port se
   automaticky nepřečísluje, ani když leží mimo později zvolený pool.
3. Dvě různé Module ID v jedné Organizaci nesmějí vlastnit stejné číslo.
   Oddělené Organizace stejné číslo mít mohou; globální ani veřejný seznam
   portů napříč uživateli nevzniká.
4. Main, verze a worktrees stejného Modulu sdílejí jeho lease. Na jedné Mašině
   běží v jednu chvíli nejvýše jedna varianta.
5. Pokud na jedné lokální Mašině kolidují Moduly dvou namountovaných
   Organizací, Launchpad je nepřemapuje. Umožní potvrzené přepnutí z jedné
   konkrétní aplikace na druhou. Oddělené Hosted Team Workspaces mají vlastní
   síťové prostory, takže se jejich interní čísla neovlivní.
6. Změna již používaného portu je koordinovaná migrace. Musí současně
   aktualizovat module manifest a všechny navázané proxy, subdomény, VPN,
   hosting a monitoring kontrakty a ověřit jejich shodu.
7. Modul bez aplikace deklaruje prázdný seznam aplikací a žádný TCP lease.
   Root-local a Personalspace aplikace mohou mít vlastní `lazurio.module.json`,
   ale nepoužívají pool cizí ani syntetické Organizace.

`.env` zůstává určený pro lokální hodnoty Mašiny, které nejsou identitou
runtime. Podrobnou validaci manifestů, aktivních env souborů, kolizí a přebírání
procesu popisuje [dokumentace Launchpadu](launchpad/README.md).

## Konverzační a nástrojové povrchy

- **Osobní kontakt s Buddym probíhá v jeho vlákně v Osobním Prostředí.** Soukromý obsah zůstává v osobní hranici.
- **GitHub Discussions je cílová asynchronní organizační domluva.** Odeslání zprávy neznamená okamžité převzetí úkolu; implementace doručování zbývá ověřit. Mission Control dál drží úkoly a jejich stav.
- **T3 Code nebo jiné agentní CLI je chat s Agenty na Mašině.** Slouží
  konkrétní práci, opravám a diagnostice.
- **Lazurio CLI je nástroj Agentů.** Promítá bezpečný kontext, Doctor a
  ohraničené vyhledávání. Není třetí identita, nový IAM ani nový datový store.

Když Resident nebo jeho chat nefunguje, opravuje jej Agent přímo na Mašině.
Podrobný aktuální kontrakt CLI je v [`lazurio/README.md`](lazurio/README.md).

## Source, instalace a aktualizace

Na localhost workstation existuje právě jeden pracovní Root přímo v home
uživatele Mašiny: **Source Root**, ověřený Lazurio Git checkout, který je
současně pracovním Rootem. Fresh target je `~/Lazurio` na macOS/Linuxu a
`%USERPROFILE%\Lazurio` na Windows; existující Source Root smí do své migrace
zachovat historický název složky. Top-level installer nemá root picker a
nevytváří druhý aktivní Root. Source Root používá source-linked `lazurio`.
Organization checkouty, Personalspace a runtime data zůstávají samostatné
měnitelné mounty.

Dříve plánovaný **Managed Root** (generovaný non-Git Root s package-managed
`lazurio`) se podle decision 0164 nestaví. Cílem je Lazurio Folder spravovaný
LazurioPlatform; migraci a její manuály připravuje LazurioPlatform (issue #50).

Launchpad locale je oproti tomu runtime preference prohlížeče, ne varianta
Rootu. Launchpad-owned copy je offline v párových katalozích; přednost má
explicitně uložená volba, potom podporovaný jazyk prohlížeče a nakonec český
fallback. Přepnutí reloadne stejnou URL a nemění scope ani běžící procesy.
Guide je součást veřejné dokumentace na `documentation.lazurio.ai`, nikoli
lokální obsahový surface Launchpadu. Launchpad zobrazuje lokalizovanou dlaždici
a odkazuje na odpovídající `cs`/`en` stránku s pevným bezpečným atributem
vstupu; historický hash `#/guide` přesměruje na stejný cíl. Dlouhý Organization
install runbook zůstává technickou Root-owned dokumentací: českou autoritou je
`manual/organization-install.md` a anglickou projekcí
`distribution/locales/en/manual/organization-install.md`.
Core a API zůstávají locale-neutral: poskytují stabilní reason kódy a parametry,
zatímco UI vlastní lidské error, warning a loading texty. Organization-owned
názvy, popisy, commit messages a technická evidence se zobrazují beze změny.

`lazurio install` Root Repa je jediný konvergenční vstup Source Rootu; nad ním
jej defaultně zachová a opraví jen podporovaný stav. Source → Managed migrace
se podle decision 0164 nestaví: instalace Root Repa
přejdou jednosměrně, bez rollbacku, do Lazurio Folderu spravovaného
LazurioPlatform (nejdřív Linux, potom macOS, Windows po buildu Platformy) a
selhání opraví Agent vpřed ve Folderu. Do své migrace Source Root funguje beze
změny. Ruční přesun Source Rootu není podporovaný postup.

Hosted Resident profily dnes používají verzovaný immutable artefakt s
atomickou aktivací a rollbackem. Cílově podle decision 0166 nemá Lazurio ani
Machines návrat na předchozí verzi jako způsob opravy a rezidentní Launchpad
pracovních Mašin zaniká přepnutím na Launchpad LazurioPlatform (decision 0167);
změnu rolí Machines provede samostatné rozhodnutí Machines. Ani tam se běžící
runtime neaktualizuje přepisem source checkoutu a artefakt nesmí vytvořit druhou
datovou autoritu.

Pracovní checkouty aktualizuje jediná explicitní akce `lazurio update`, kterou
volá CLI i tlačítko **Synchronizovat**. Postupuje shora dolů přes Lazurio,
Organization rooty a všechny spravované modulové checkouty na `main` — jak
org-level repa typu Mission Control, tak Workspace Moduly. Chybějící Workspace
Modul se materializuje z úplných Git souřadnic; chybějící root repo jen tehdy,
když manifest explicitně deklaruje `materialization:
doctor_managed_nested_repo`. Productionspace a repository-db tím v obecném
update autoritu nezískávají. Jedinou úzkou bootstrap výjimkou je explicitní
`lazurio organization install`: po materializaci aktivního deklarovaného
parent Git repozitáře smí jednorázově atomicky doplnit aktivní
`repository_db_mount` pouze na root-level `mission-control/db` nebo kanonickém
`workspace/<module>/db`; deprecated `modules/<module>/db` se nematerializuje.
Jakmile je deklarovaná Mission Control app/data hranice
neúplná, neaktivní nebo pod jiným materializačním kontraktem, instalace dál
fail-closed skončí jako blokovaná. Existující databázi pouze ověří; nefetchuje
ji, nefast-forwarduje a nezískává commit ani publish autoritu.
Dirty obsah primárního checkoutu nejdřív
uloží do ověřeného recovery stashe, který nikdy automaticky nevrací, a potom
použije jen fast-forward. Historii s lokálními commity nebo konfliktem
nepřepisuje — předá ji Agentovi. Tento `lazurio update` je příkaz Root Repa
(decision 0129); stejnojmenný `lazurio update` LazurioPlatform aktualizuje
produkt v Lazurio Environment a checkouty nesynchronizuje (decision 0161).

Po skutečné změně source se obnovují pouze package rooty deklarovaných Apps v
dotčeném repozitáři. Autoritou je verzovaný lockfile, ne stáří souborů. První
pokus zachová existující `node_modules`; pokud selže, následuje jedna čistá
instalace po odstranění tohoto přesného odvozeného stromu. Selhání ani pád
procesu neobnovují starý cache: aplikace zůstane blokovaná, neúplný strom se
při dalším Repair znovu odstraní a frozen instalace se bezpečně zopakuje.
Běžící managed aplikaci Launchpad po dobu opravy zastaví a znovu spustí pouze
po ověřeném úspěchu. Neplatný lockfile je source chyba pro Agenta, ne důvod
vytvořit lokálně jinou verzi dependencies. Na počítači pak update sestaví nový
commit každé App posunutého Modulu, která z `main` běží sestavená; běžící App
nerestartuje, na nové sestavení ji převede až další `Open`.

Hranice mutace a hledání balíčků je vždy přesný owning checkout. Relativní
`file:` dependency smí jako read-only zdroj ukázat i do jiného checkoutu uvnitř
téže Organizace (například na sdílené kontrakty), ale jen na přesně deklarovaný
kanonický adresář. Jeho package identita se připne spolu s manifestem a
lockfilem; každý symlink v cíli i instalovaném link-farmu musí zůstat uvnitř
přesného package cíle. Změna repozitáře, který tento cíl vlastní, zahrne do
post-update obnovy i jinak nezměněné App consumery. Cíl mimo Organizaci nebo
změna autority během instalace jsou fail-closed. Personalspace, template a
obecné repo package rooty tuto Organization výjimku nezískávají.

Přesný technický důvod selhání aktualizace patří do API, CLI a Doctoru pro
Agenty. Běžný Launchpad jej nikdy nevypisuje přímo: stabilní reason kódy
promítá do vlastní lidské copy a stav bez smysluplné uživatelské akce na
denní ploše nezobrazuje.

Přesné rozhraní drží
[manuál immutable runtime](manual/lazurio-runtime-install-interface.md) a
[manuál Residentů](manual/lazurio-resident-profiles.md). Praktický
workstation postup pro Task Agenty drží
[manuál Lazurio Rootu](manual/lazurio-root-for-agents.md).

## Produkce je oddělený systém

Vývojová aplikace v Launchpadu ani Hosted Team Workspace není produkční
nasazení. Produkční cesta začíná chráněným source commitem nebo tagem, vytvoří
reprodukovatelný neměnný (immutable) artefakt a spustí jej v izolovaném
produkčním runtime.

Produkce musí samostatně určit ingress (`public | authenticated | internal`),
autentizaci a autorizaci aplikace, secrets, data, zálohy,
rollback a dohled. Neobsahuje T3 Code, Codex, Launchpad, dev checkouty
ani worktrees. Konkrétní produkční topologie vyžaduje vlastní kontrakt.

## Kde žije která pravda

| Druh informace | Kanonický domov |
| --- | --- |
| Osobní konverzace s Buddym | Buddyho vlákno v Osobním Prostředí |
| Asynchronní organizační domluva (cílově) | GitHub Discussions příslušného repozitáře |
| Dlouhodobá znalost Residenta | GBrain |
| Software, dokumentace a review | GitHub |
| Plán, stav a odpovědnost | Mission Control |
| Provozní a obnovitelný runtime stav | Machine |
| Důvod zásadního rozhodnutí | decision record |

Tyto vrstvy se nekopírují automaticky jedna do druhé. GBrain není kopie
Mission Controlu, Discussions není druhý task ledger a Lazurio není vzdálený sklad veškeré
paměti Residenta.

## Generace nejsou produkty

GEN2 je ověřovací kohorta a GEN3 první veřejně opakovatelná distribuce.
Dlouhodobé názvy produktu jsou Lazurio a Buddy. Generační označení
může zůstat v historii a migračních formátech, ale není samostatnou vrstvou
architektury.

Agentům pro orientaci slouží dva pojmy (0219). **GEN3** je Lazurio Root na
počítači uživatele s Organizacemi `<login>_GEN3` a root CLI. **GEN4** je
Prostředí s Lazurio Folderem, který spravuje LazurioPlatform. Nejsou to
názvy produktů, složek ani repozitářů. Root se na mechanismech Folderu
sjednocuje, aby obě instalace jednoho uživatele fungovaly stejně.

## Kontrola nového návrhu

Nový návrh musí umět jednoduše odpovědět:

1. Kdo je Owner?
2. Která Machine tvoří společnou bezpečnostní hranici?
3. Kdo je Resident a jaký má mandát?
4. Který Agent vykonává práci a komu se výsledek připíše?
5. Který provider vynucuje přístup?
6. Kde bude trvalý výsledek a kde paměť?
7. Funguje Resident dál, když Lazurio není dostupné?
8. Řeší nový mechanismus konkrétní problém?

Pokud odpovědi vyžadují další skryté autority, registry nebo identity, návrh
ještě není dost jednoduchý.

## Další mapy a kontrakty

- [MAP.md](MAP.md) — co v Lazurio rootu leží a kam změna patří.
- [Launchpad README](launchpad/README.md) — discovery, procesy a runtime
  kontrakt Modulů.
- [Manifest family](manual/lazurio-manifest-family.md) — návrh přechodu z
  generačních názvů manifestů na rodinu `lazurio.*.json`.
- [Buddy](manual/buddy.md) — Buddy v Osobním Prostředí, jeho profil, paměť a
  kdo k němu smí.
- [Resident profiles](manual/lazurio-resident-profiles.md) — profil Workspace,
  instalovaný root a provozní hranice.
- [AGENTS.md](AGENTS.md) — pravidla spolupráce, pravomoci a publikace.

## Git-native Knowledgebase authoring

Knowledgebase, wiki a dokumentace nepoužívají samostatný browser Editor.
Knowledgebase reader nabízí statický dialog „Upravit Knowledgebase“ s žádostí
pro chat a návodem ke kontrole náhledu v interním browseru v pravém sidebaru.
Agent upravuje Git soubory v worktree; Publikace zůstává schvalovaná operace.
Dialog nemá writer API, další server ani port. Content/CMS editory nejsou
součástí tohoto retirementu.

Rollout nejprve aktualizuje reader moduly a odstraní jejich editorové leases,
teprve potom odstraňuje sdílenou komponentu rootu. Discovery ani inventář
nenabízejí vyřazené document editory. Pokus spustit starý reader s editorovým
lease skončí konkrétní žádostí o synchronizaci modulu ještě před převzetím
portů či spuštěním procesu.
