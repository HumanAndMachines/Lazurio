# Lazurio Launchpad

Lazurio Launchpad je sdílený vstup Přispěvatelů modulů do jednoho Lazurio Rootu.
Patří do Lazurio Rootu, protože má obsluhovat více Organizací a aktualizovat se
z jednoho společného upstreamu.

Není to místo pro business pravdu konkrétní firmy.

## Co Launchpad vlastní

- UI shell pro seznam dostupných firem a aplikací
- discovery firemních manifestů
- start, stop, health a status aplikací
- kontrolu port kolizí
- načtení read-only plugin metadat
- čitelný stav pro kolegy a agenty

## Co Launchpad nevlastní

- business data jedné firmy
- pevný seznam firemních aplikací
- pevný port map konkrétní firmy
- secrets
- source of truth pro access policy
- přímé zápisy do modulových dat bez validovaného writeru

## Hostované odkazy na aplikace

Stejný Launchpad build může za privátním ingress adapterem otevřít modulovou
aplikaci na operátorem určeném originu. Runtime, health a port ownership dál
pracují výhradně s lokálním `127.0.0.1:<port>`; přepisuje se pouze URL vrácená
pro otevření nového tabu.

Lokální profil je výchozí a zachovává loopback URL. Hosted profil se zapíná
skaláry `LAZURIO_WORKSPACE_PROFILE=hosted`, exact `LAZURIO_ORGANIZATION_SLUG`,
exact lowercase `LAZURIO_TEAM_ID`, společná lowercase DNS zóna
`LAZURIO_HOSTED_DOMAIN=<org>.lazurio.io` a label hostované Mašiny (VM):
buď explicitní `LAZURIO_HOSTED_MACHINE`, nebo odvozený z
`LAZURIO_LAUNCHPAD_EXTERNAL_ORIGIN=https://launchpad.<machine>.<domain>`;
oba zdroje musí souhlasit a bez platného labelu Launchpad nenastartuje. Jiný
lifecycle config neexistuje. Launchpad z manifestů Organizace odvodí všechny
workspace moduly daného Teamu, pro každý zvolí jeho deklarovaný výchozí App a
URL sestaví podle decision 0146 jako `https://<module>.<machine>.<domain>/`
(Mission Control tedy `https://mission-control.<machine>.<domain>/`, žádná
cesta). Label modulu musí splňovat pravidla brány Machines (`[a-z0-9]` s
jednoduchými pomlčkami, nejvýše 63 znaků, ne `launchpad`, `oauth2`, `api`,
`well-known`); chybějící nebo nejednoznačný výchozí App i neplatný label
izoluje jen daný Modul a loopback URL se do hosted odpovědi nikdy nepropíše.
Spouštěný modul dostane tentýž origin bez lomítka stejně jako host/port:
v klíčovaném `LAZURIO_RUNTIME_LISTENER_<ID>_EXTERNAL_ORIGIN` vstupního
listeneru (Knowledgebase čte `..._LISTENER_APP_...`, Mission Control
`..._LISTENER_WEB_...`), v generickém aliasu `LAZURIO_RUNTIME_EXTERNAL_ORIGIN`
pro roli `entrypoint` a v `LAZURIO_RUNTIME_LISTENERS_JSON` (`external_origin`),
aby přijímal same-origin požadavky z hostname, který mu brána předává v
`Host`. Manifesty tím vlastní členství a
výchozí App, modulový kontrakt vlastní port, Machines vlastní hostname, TLS a
autentizaci (`docs/workspace-application-entry.md` v repu Machines). Launchpad
mezi nimi nevytváří druhý katalog.

Hosted browser akce navíc vyžadují
`LAZURIO_LAUNCHPAD_EXTERNAL_ORIGIN=https://<přesný-launchpad-host>` a interní
`LAZURIO_LAUNCHPAD_AUTH_CHECK_URL=https://<přesný-launchpad-host>/oauth2/auth` spolu
s přesným `LAZURIO_LAUNCHPAD_AUTH_COOKIE_NAME=<oauth2-proxy-cookie>`. Server
přijme tento origin pouze v hosted profilu, pouze přes svůj loopback listener a
s browser metadata `Sec-Fetch-Site: same-origin`. Proxy ani identity hlavička
se nepovažuje za důkaz, protože ji proces ve sdíleném loopback namespace umí
napodobit. Launchpad proto před každou chráněnou akcí znovu ověří podepsanou
HttpOnly session u stejného Team-scoped oauth2-proxy přes HTTPS. Auth check
může používat stejný přesný origin jako Launchpad (například
`https://builder.exampleco.lazurio.io/oauth2/auth`) nebo samostatný TLS-autentizovaný
auth host. Cesta musí být přesně `/oauth2/auth`, bez query, fragmentu nebo
přihlašovacích údajů v URL. Gateway musí tuto cestu směrovat přímo na
oauth2-proxy, nikdy na Launchpad ani aplikaci modulu. Na auth origin předá pouze přesně pojmenovanou
oauth2-proxy session cookie; žádnou další browser cookie, lidský display login
ani OAuth token neloguje nebo nepředává a auth check failuje zavřeně. Exact
Team capability je součástí konfigurace této auth session, ne paralelní
Launchpad identity. Tím hostovaný povrch používá stejné `/api/sync`, runtime,
Git a update handlery jako localhost bez druhého IAM nebo druhé implementace
akcí.

Personalspace, `/api/launchpad/identity` a otevření složky v lokálním OS zůstávají
i v hosted profilu local-only. Chybějící nebo neplatný external origin či auth
check URL je startup chyba; chybějící session, neúspěšný auth check, odlišný
origin nebo cross-site request končí `403` před routingem.

### Osobní hosted scope

Výchozí hosted scope je `LAZURIO_HOSTED_SCOPE=organization` (výše popsaný
Team Workspace; jeho výstupy i lifecycle identita se nemění). Osobní hostovaná
Mašina uživatele (decisions 0153/0154/0155) používá
`LAZURIO_HOSTED_SCOPE=personal` s tímto kontraktem:

- `LAZURIO_WORKSPACE_PROFILE=hosted` a `LAZURIO_HOSTED_DOMAIN` přesně
  `lazurio.io` (jiná doména je startup chyba);
- `LAZURIO_HOSTED_OWNER=<osobní DNS slug>` — lowercase login zmrazený při
  založení Mašiny (`[a-z0-9]` s jednoduchými pomlčkami, nejvýše 32 znaků);
  rename GitHub loginu ho nemění a s aktuálním loginem se nikdy neporovnává;
- label Mašiny (`LAZURIO_HOSTED_MACHINE` nebo
  `LAZURIO_LAUNCHPAD_EXTERNAL_ORIGIN=https://launchpad.<slug>.lazurio.io`)
  se musí rovnat `LAZURIO_HOSTED_OWNER`;
- `LAZURIO_HOSTED_PERSONALSPACE=<přesný název složky v personalspace/>`
  (např. `immakermatty_GEN3`; jen název složky `<login>_GEN3`, bez oddělovačů
  cesty) — jediná vazba na Personalspace;
- `LAZURIO_ORGANIZATION_SLUG` ani `LAZURIO_TEAM_ID` nastavené být nesmí —
  osobní Mašina nemá org repozitáře; `LAZURIO_HOSTED_OWNER` a
  `LAZURIO_HOSTED_PERSONALSPACE` naopak organization scope odmítne;
- auth-check a cookie proměnné zůstávají stejné jako výše.

Launchpad při startu (před listenerem) ověří vazbu na přesně tuto složku.
Nastartuje jen při čisté hranici Personalspace — discovery prověřila přesně
nakonfigurovanou složku, v `personalspace/` nesedí žádná jiná složka a
discovery nehlásí hraniční chybu (nečitelný mountpoint, cizí nebo
nerozpoznaný prostor, nevalidní prostor ownera) — a v jednom ze dvou stavů:

- `mounted` — složka je namountovaná a je validním Personalspace svého
  deklarovaného ownera;
- `missing` — složka vůbec neexistuje (ani jako symlink). To je
  čerstvá osobní Mašina, na které owner svůj privátní Personalspace ještě
  nenaklonoval; nikdo jiný ho vytvořit ani číst nesmí (decision 0091).
  Launchpad běží, `/api/apps` vrací prázdný katalog s
  `hosted_personalspace: { state: "missing", mount_path }` a UI v osobním
  scope ukáže lokalizovanou výzvu „Personalspace na této Mašině ještě není
  nastavený" s přesnou cílovou složkou (`<Lazurio Root>/personalspace/<složka>`)
  — owner si do ní naklonuje svůj vlastní repozitář, třeba přes Chat (T3 Code)
  na této Mašině; žádnou repo URL Launchpad nevymýšlí. Chat vstup funguje dál.

Každý jiný stav nenastartuje: složka existuje, ale není validním
Personalspace (prázdný nebo nedokončený checkout, nevalidní
`personal.gen3.json`, cizí owner), vedle chybějící i validní složky leží
jiná (cizí nebo jinak pojmenovaná) složka, discovery hlásí hraniční chybu,
nebo má `LAZURIO_HOSTED_PERSONALSPACE` špatný tvar. Chyby jednotlivých
aplikací nebo modulů uvnitř validního Personalspace ownera (kolize port
lease, nevalidní manifest aplikace, `workspace` symlink mimo prostor) start
naopak nezastaví, stejně jako dřív: postižené Apps discovery izoluje. Discovery
je vrací odděleně od hraničních chyb v `non_fatal_issues` (nehraniční
`failures`, `warnings` a problémy `invalid_apps`); Launchpad každou jejich
novou sadu jednou vypíše do logu a jejich počet hlásí. `/health` vrací dál
`status: "ok"` a navíc `hosted_personalspace: { state, discovery_issues }`
(`state` je `mounted`, `missing`, nebo `invalid`, pokud se vazba rozbila až za
běhu; `discovery_issues` je počet nefatálních problémů); `/api/apps` nese
totéž spolu s `mount_path`. Běžící
Launchpad vazbu obnovuje stejným 15s hosted refreshem jako Team inventory, takže
naklonovaný Personalspace převezme bez restartu unitu (`missing` → `mounted`);
rozbitou vazbu za běhu hlásí jako `invalid` a v logu (krátce i uprostřed
probíhajícího klonu) a další start ji odmítne. Organizační read
model, Organization runtime lane ani Git/worktree API se v osobním scope vůbec
nesestavují: `/api/apps` vrací prázdný katalog bez Organizací a `/api/git/*`
mimo Root update odpovídá `404 organization_lane_unavailable`. Z výběru jsou
jen osobní Apps té složky — pro každý Modul jeho deklarovaná výchozí App
(`lazurio.module.v1` `default_app`, `lazurio.runtime.v1`) — na
`https://<module>.<slug>.lazurio.io/`. `lazurio update` v osobním scope
aktualizuje pouze Lazurio Root. Napojení osobní lane na hosted ingress
(`ensure`) a otevření Personalspace API mimo loopback je samostatný follow-up;
do té doby osobní Mašina žádnou App automaticky nespouští.

Hosted profil je privátní vývojový preview povrch uvnitř schváleného
Tailscale/VPN access plane, nikoli produkční deployment. Zdroj lze editovat bez
běžící aplikace a Launchpad spouští dev proces pouze pro UI/API/MCP preview,
testování nebo debugging. `lazurio.runtime.v1` popisuje runnable listenery a
lifecycle pro Launchpad a Doctor; není úplným produkčním kontraktem pro
deployment, ingress, identity ani MCP.

Když je Team Workspace zapnutý, T3 Code a Launchpad jsou `desired-running`;
tenký supervisor hlídá pouze je. Dashboard Development smí projektovat jen
tyto dva stabilní vstupy a žádný modulový lifecycle nevlastní. Launchpad po
vlastní readiness automaticky udržuje výchozí App každého Team modulu.
Přispěvatel modulu může v aktuální Launchpad session přepnout Modul z `main`
na exact worktree; výběr se po restartu neobnovuje a Hosted Workspace znovu
konverguje na `main`. Produkční aplikace smí Dashboard zobrazit až z
pozdějšího ověřeného deployment katalogu, nikdy z vývojového lifecycle stavu
Workspace.

Produkční release patří do samostatného follow-upu: protected source/tag →
reproducible immutable artifact → isolated production runtime s explicitním
`public | authenticated | internal` ingressem, app authn/authz, secrets,
daty, backupem, rollbackem, observability a stateless remote MCP. Produkční
runtime neobsahuje T3, Codex, Launchpad, dev checkouty ani worktrees. Tento
Launchpad kontrakt proto nezavádí per-module produkční kontejnery.

## Lifecycle profily

Výchozí localhost profil je session-scoped. `Start` a `Open` vždy pracují s
explicitním exact `main` nebo `worktree/<canonical slug>` source. Graceful
Server shutdown ukončí všechny Organization i Personalspace process trees
spravované touto instancí a další cold start nic neobnovuje.

Hosted Team Workspace používá stejný runtime manager. Po publikaci readiness mu
Launchpad předá aktuálně odvozenou množinu výchozích Team Apps; manager je
udržuje v paměti, izoluje chybu jednoho Modulu a retryuje ji bez blokování
ostatních. `Stop` je v hosted profilu odmítnutý, protože Modul z Teamu nelze
vypnout kliknutím. Persistentní desired state, service catalog, katalogová
revize ani druhý controller nejsou součástí kontraktu.

Produkční Buildy používají samostatný immutable build/runtime kontrakt bez
Launchpadu a worktrees.

## Nastavení Prostředí

Ozubené kolo v hlavičce (a položka **Nastavení** v profilovém menu) otevře
`/settings/`: nastavení tohoto Prostředí, tedy Mašiny, ze které Launchpad
běží. Údaje o Prostředí a kroky GitHub/SSH jsou za celou Mašinu; jazyk je
volba prohlížeče (`launchpad.locale` v localStorage, viz „Jazyk UI“). Stránka
má jedno rozložení podle T3 Code — vlevo seznam sekcí, vpravo právě jedna sekce
adresovaná cestou (`/settings/general`, `/settings/github`, `/settings/ssh`;
server pro všechny vrací tutéž stránku, holé `/settings` přesměruje na
`/settings/`):

- **Obecné** — typ Prostředí (`Místní prostředí (tento počítač)`, `Vzdálené prostředí Organizace`,
  `Osobní vzdálené prostředí`), label Mašiny, Organizace, Team a doména z
  `GET /api/setup/environment` (jen metadata z definice Mašiny, žádné
  tajemství ani grant; localhost vrací `profile: "local"` a případný
  `--organization` scope) a jazyk Launchpadu v tomto prohlížeči (dřív
  v profilovém menu).
- **Zdrojové kódy (GitHub)** — GitHub účet Mašiny, viz níže.
- **Síť** a **Spojení** — jen na lokálním Launchpadu (laptop), viz
  „Laptopová strana spojení“ níže; hosted server odpoví `available: false`
  a sekce v seznamu nejsou.
- **SSH přístup** — jen v hosted profilu; na localhostu sekce v seznamu není
  (`GET /api/setup/ssh` odpoví `available: false`), viz „Hosted machine path“.
  Je to jeden druh **Spojení** s vyznačeným směrem (příchozí: notebook → tato
  Mašina); opačný směr a spojení Mašina ↔ Mašina jsou plánované další druhy
  téhož seznamu, párované mezi Launchpady obou Mašin.

Každá sekce je samostatný krok (`mountGitHubStep`, `mountSshAccessStep`)
s vlastním malým API modulem pod namespace `setup`; Nastavení je jen jejich
hostitel. Budoucí kroky průvodce (Codex a Claude login, instalace Organizace
nebo personalspace podle profilu Mašiny, preset) přibývají jako další sekce
stejného seznamu.

### Laptopová strana spojení: Síť a Spojení

Cíl: nový uživatel si při onboardingu naklikne maximum sám a zásah do Headscale
zůstává na oprávněném uživateli. Zařízení schvaluje Admin každé dotčené
Organizace (0192, `manual/environment-access-model.md`); správa samotného
Conglomerate Hostu je jiná věc a cílově ji drží jen ten, kdo je Vlastníkem
i Adminem Organizace, která host vlastní (0228, zatím nenasazené;
`manual/conglomerate-owner-administration.md`). Port 22 mezi nody zůstává
grant deklarovaný v Deployment Repu Organizace (`workspace_ssh_grants`). Model hran, směrů a politiky drží issue
HumanAndMachines/Lazurio#416.

**Síť** (`/settings/network`, `GET /api/setup/network`): zjistí Tailscale na
laptopu (macOS: aplikace i CLI, Windows: `Program Files\Tailscale`), aktivní
tailnet a pro každou Organizaci na tomto počítači stav vůči její síti:
`connected` (aktivní tailnet = hostname login serveru a backend `Running`),
`pending` (žádost odeslaná), `none`, nebo `unconfigured` (manifest Organizace
nemá `conglomerate_host.headscale_login_server`; pole je veřejné metadata a
jede v `extensions.legacy` manifestu, discovery ho promítá jako
`organizations[].conglomerate_host`). Pole je **dočasný můstek** jen pro
laptopy v režimu pracovní stanice: cílově sítě dodá přihlášený Lazurio účet z
Dashboardu a pole z manifestů zmizí (HumanAndMachines/Lazurio#416, migrační
README `lazurio/migrations/organization-manifest/`). Tlačítko **Požádat o
přijetí do sítě** (`POST /api/setup/network/join`) spustí
`tailscale login --login-server <url>`, z výstupu nebo z
`tailscale status --json` (`AuthURL`) vezme registrační URL
`https://<server>/register/<klíč>` a žádost založí jako GitHub issue v root
repu Organizace **účtem žadatele** (`gh issue create`): členové tam smějí
psát, infra zůstává zavřené a GitHub zůstává jedinou autoritou přístupů. Issue
obsahuje jméno zařízení, login, registrační klíč a přesné kroky pro Admina
Organizace (`headscale nodes register --user <login> --key <klíč>`, grant
portu 22 v Deployment Repu, zavřít issue); zamítnutí = zavřít bez registrace.
Žádost si Launchpad pamatuje v
`$LAZURIO_LAUNCHPAD_STATE_ROOT/runtime/network/join-requests.json` a ukazuje
stav issue; zavřené issue bez registrace notebooku znamená stav `refused`
(zamítnuto nebo vypršelo) a tlačítko **Požádat znovu**. Aktivní síť laptopu
určuje control server, ke kterému je `tailscaled` přihlášený
(`tailscale debug prefs` → `ControlURL`), porovnaný s login serverem z
manifestu; `CurrentTailnet.Name` je jen záložní zdroj. Bez Tailscale ukáže
„Zablokováno“ s odkazem na instalaci; bez přihlášeného `gh` vrátí registrační
odkaz pro ruční předání Adminovi Organizace.

**Spojení** (`/settings/connections`, `GET /api/setup/connections`): seznam
Mašin, kam se z laptopu jde připojit (`~/.ssh/lazurio/*.conf`), a předávka
z Launchpadu hostované Mašiny. Ta v sekci SSH ukáže **předávací kód**
(base64url JSON s labelem, tailnet adresou, účtem, host klíčem a vlastní URL,
nic tajného), který uživatel vloží do sekce Spojení svého laptopu; stránka Mašiny
nezná adresu laptopového Launchpadu (tu má jen jeho locator) a žádný port
nehádá. Sekce přijme kód holý, jako `connect=<kód>` i ve fragmentu
`#connect=<kód>` vlastní URL. Laptop údaje znovu validuje (label, adresa 100.64.0.0/10, POSIX účet, tailnet,
veřejný host klíč, návratová URL jen `https://*.lazurio.io`), ověří, že je na
stejném tailnetu (`tailnet_mismatch` jinak), a `POST /api/setup/connections/connect`
vytvoří `~/.ssh/lazurio-<label>` (ed25519, `ssh-keygen`), zapíše
`~/.ssh/lazurio/<label>.conf` a připnutý `<label>.known_hosts` a jednou vloží
`Include lazurio/*.conf` na začátek `~/.ssh/config` — stejné rozložení jako
záložní příkaz. Tlačítko **Přidat klíč na <label>** vrátí uživatele na Launchpad
Mašiny s `#add_key=<veřejný klíč>`; stránka klíč předvyplní a uživatel klikne
Přidat (server zůstává jediný, kdo zapisuje `authorized_keys`). Záložní
one‑liner pro laptop bez Lazuria zůstává schovaný pod „Bez Launchpadu na
notebooku“. `POST /api/setup/connections/remove` smaže jen to, co podle
ledgeru vlastnictví (`$LAZURIO_LAUNCHPAD_STATE_ROOT/runtime/network/connections.json`)
Launchpad sám zapsal a co je pořád byte‑for‑byte jeho (ledger nese sha256
confu i known_hosts a veřejný klíč): conf a připnutý host klíč jen při shodě
digestu, soukromý klíč jen když ho vygeneroval a obě jeho poloviny jsou stále ty jeho (`.pub` text i sha256 soukromého klíče);
cokoli uživatel od té doby nahradil zůstává (`kept`). Ručně psaný
`~/.ssh/lazurio/<label>.conf` nebo `<label>.known_hosts` je v seznamu jen ke
čtení a `connect` ho nikdy nepřepíše (`connection_unmanaged`). Klíč na Mašině
zůstává, dokud ho tam uživatel neodebere.

### Zdrojové kódy: GitHub účet Mašiny

Jedno tlačítko **Přihlásit GitHub** provede postup z
`manual/organization-install.md` a
`manual/hosted-machine-first-login.md` celý. Přihlásí `gh` device loginem se
SSH protokolem, `--skip-ssh-key` a scope `admin:public_key`, jednorázový kód ukáže jen na této
stránce a jen kartě, která login spustila (capability ze `start`; nikdy v
logu, souboru ani schránce), SSH klíč
`~/.ssh/id_ed25519` vytvoří jen tehdy, když SSH přístup ke GitHubu ještě
nefunguje, nahraje jeho veřejnou část na právě ověřený účet a výsledek dokáže
přes `ssh -T` a `git ls-remote` root repa zvolené Organizace. Neznámý klíč
serveru GitHubu připne z TLS `https://api.github.com/meta`; změněný nikdy
nepřepíše. Přihlásit jde libovolný účet (decision 0159); přiřazení
v `/etc/lazurio/lazurio.machine.json` přihlášení neomezuje. **Odhlásit**
odebere z účtu SSH klíč této Mašiny a odhlásí `gh`, takže jde vrátit jakékoli
přihlášení i rozbitou konfiguraci. Na Mašině s nasazeným
`lazurio-for-github[bot]` nenabízí nic. Navazující tlačítka volají existující
`POST /api/update` a `lazurio organization install <login> --role
module-contributor --json`; na lokálním Launchpadu běží update stejně jako CLI z izolovaného
bundlu mimo pracovní checkout (`runIsolatedLazurioUpdate`), protože Launchpad
sám běží z checkoutu, který aktualizuje, a engine by ho jinak odmítl
(`runtime_not_isolated`); hostovaný resident je instalovaný mimo working root
a engine volá přímo. Výsledek vždy ukáže stav, důvod a další krok, ne jen
„blocked“; install server znovu ověří připravenost účtu a SSH a na hostované
Mašině Organizace jen její vlastní Organizaci (slug z `company.gen3.json`
root repa). API je jen POST (`/api/setup/github/{status,start,session,cancel}`
a `/api/setup/organization-install`) za stejnou trust branou jako ostatní
mutace, takže kód nikdy neopustí přihlášenou stránku. Není to přihlášení do
Lazuria: to drží brána Mašiny (Lazurio účet), tady jde jen o práva ke kódu.

## Stabilní odkazy na prostor

Launchpad přijímá a při přepnutí prostoru sám udržuje stabilní hash route:

- `/#/org/<URL-encoded company.slug>` otevře přesnou lokálně dostupnou
  Organizaci;
- `/#/personalspace` otevře Personalspace uživatele na této mašině. Route je
  záměrně local-only a neobsahuje username, jméno ani osobní data;
- `/` bez hash route zachová výchozí výběr a po načtení URL kanonizuje podle
  aktivního prostoru.

Neznámý Organization slug, nedostupný Personalspace nebo neplatná route se
nepoužijí jako nový scope: Launchpad zůstane v dostupném bezpečném prostoru,
adresu kanonizuje a zobrazí varování. Slug je přesná hodnota normalizované
Organization identity, ne display name.

Odkaz vždy stav na originu, který ohlásila skutečně běžící instance. Port
nehádej ani nehardcoduj; výchozí `127.0.0.1:4174` je jen příklad a Launchpad při
kolizi zvolí jiný port. Tento Organization/Personalspace slice je první část
širšího Builder Bridge kontraktu pro stabilní odkazy na moduly, Doctor a
worktrees.

Po spuštění Server zapíše svou aktuální lokální adresu, identitu, machine
`root_id` a selected `control_root_id` do jediného locatoru ve standardním
per-user state prostoru operačního systému:
`~/Library/Application Support/Lazurio/server.json` na macOS,
`${XDG_STATE_HOME:-~/.local/state}/lazurio/server.json` na Linuxu a
`%LOCALAPPDATA%\\Lazurio\\server.json` na Windows.
Launcher locator načte a ověří proti běžícímu Serveru; stejný Core kontrakt je
připravený pro navazující CLI a Organization entrypointy Start, Open a Stop.
Pokud je locator starý nebo patří jinému Rootu, launcher bezpečně odmítne druhou
instanci. Locator jen ukazuje na lokální Server; porty Modulů dál vlastní jejich
`lazurio.module.json`. Obnoví jej `bun run launchpad:serve`.
Samotný singleton drží po celou dobu procesu per-user lifetime lease ve stejném
state prostoru, takže ani smazaný locator nepovolí spuštění druhého Serveru a
není potřeba prohledávat všechny možné custom porty.
Tato jediná cesta je součástí lokální instalace Lazuria. Task Agent běžící ve
filesystem sandboxu jí dostane scoped zápis standardním oprávněním svého
harnessu (v Codexu dodatečný `sandbox_workspace_write.writable_roots`); nesmí si
kvůli sandboxu vytvořit checkout-local locator ani druhý singleton. Když grant
chybí, launcher skončí čitelným `LAZURIO_SERVER_STATE_PERMISSION_REQUIRED` a
Agent vyžádá pouze toto oprávnění. Cílově grant nastavuje `lazurio install`.

Launcher reusuje existující lokální instanci jen když sedí hash kanonického
machine rootu, hash selected control rootu i hash skutečných runtime/public
source bytes. Přechod main ↔ worktree nebo změna Server generace proto bezpečně
nahradí tutéž sdílenou instanci a launcher ohlásí její skutečný origin;
nekompatibilní ani cizí listener se nikdy nepřevezme.

## Jazyk UI

Launchpad-owned UI copy žije offline v `public/locales/cs.js` a `en.js`.
Explicitní preference `launchpad.locale` má přednost před jazykem prohlížeče;
fallback je čeština. Jazyk se přepíná v Nastavení → Obecné; přepnutí reloadne
stránku a nemění vybraný prostor ani lifecycle běžících Apps.

In-shell Guide je součást stejného locale kontraktu a nemá vlastní přepínač.
Statické nadpisy, slovník, doporučení i loading/error/copy stavy používají
stejné katalogy. Organization install prompt a úplný policy runbook vyžadují
explicitní `locale` na read-only API; `cs` čte
`manual/organization-install.md`, `en` čte
`distribution/locales/en/manual/organization-install.md`. API vrací vybrané
locale i relativní source path a při chybějící projekci skončí fail-closed —
anglický Guide nesmí zobrazit český runbook jako fallback.

Kód používá pouze stabilní významové klíče a API důvody vyhodnocuje podle
`error`/`failure_kind`, nikdy podle lidské věty. Text Organizace — názvy,
popisy, commit messages, plugin obsah — a raw technická evidence zůstávají
beze změny, protože jejich jazyk vlastní zdrojové repo. Překladový postup a
QA pravidla jsou v [`CONTRIBUTING.md`](../CONTRIBUTING.md).

## Discovery model

Launchpad skládá dostupné Organizace scan-first:

1. `launchpad.gen3.json` drží jen sdílená root metadata a mountpointy; není to
   allowlist ani authored business registry.
2. Core resolver načte Organization manifest (`lazurio.organization.json`,
   během kompatibilitního okna také legacy compatibility projection
   `company.gen3.json`) a vrátí nejvýše jeden lokální Organization resource
   na mount (decision 0042). Když checkout přibude pod `organizations/`, objeví
   se po explicitní akci **Synchronizovat** (`POST /api/sync`) nebo po restartu
   Launchpadu.
3. Uvnitř každé namountované Organizace je
   `modules.manifest.json#module_slots[]` autorita dostupných, omezených a
   plánovaných modulových repozitářů.

Pro aktualizaci musí normalizovaný Organization resource deklarovat Git locator
Organization rootu. Každý aktivní modul pak deklaruje vlastní `git.url`,
`git.branch` a cílovou `path` v `modules.manifest.json#module_slots[]`.

První render a quiet refresh jsou GET-only: čtou lokální snapshot bez fetch a
bez Git mutace. **Synchronizovat** a CLI `lazurio update` volají tentýž jediný
engine. Ten po vrstvách provede Lazurio
Root → Organization Rooty → z čerstvého
manifestu sestavená spravovaná org-level repa a Workspace Moduly; repozitáře
jedné vrstvy běží souběžně s pevným limitem a vnořený slot čeká na svého
předka. Existující
checkouty převádí výhradně na clean `main` přes ff-only; chybějící aktivní
Workspace Modul a chybějící root repo s explicitním
`materialization: doctor_managed_nested_repo` naklonuje atomicky na
deklarovaný `main`. Root repo bez opt-inu, `planned_slot` bez Git souřadnic,
Productionspace ani `mission-control/db` se nikdy automaticky neklonují.
Když aktuální GitHub identita repo nebo branch nedokáže načíst, výsledek je
`blocked` s access handoffem; Launchpad žádný paralelní ACL ani grant nevytváří.
Productionspace, Personalspace, worktrees a root-space repository-db jsou mimo
obecný update engine.

Když Git skutečně změní checkout, stejný engine ověří jeho root package a
package rooty validních Apps deklarovaných v manifestu. Použije pouze frozen
instalaci z verzovaného Bun lockfilu. První pokus zachová existující
`node_modules`; při selhání následuje jedna čistá oprava, která tento přesný
odvozený strom smaže a vytvoří znovu. Běžící managed aplikaci Server před
změnou balíčků zastaví a znovu spustí pouze po ověřeném úspěchu. Selhání nechá
danou aplikaci blokovanou; další Repair začne opět čistě. Balíčky jiných
repozitářů se neskenují ani nemění. Balíček pod `organizations/` nebo
`personalspace/`, jehož vlastní checkout v aktuálním inventáři chybí (třeba
nevybraná Organizace při instalaci jedné Organizace), Lazurio root nezdědí:
update ho neobnoví, nevyhodnotí ani nesestaví.

Lazurio Launchpad čte Lazurio Root a Organization GEN3 manifesty:

```text
launchpad.gen3.json
organizations/*/company.gen3.json
organizations/*/lazurio.organization.json
organizations/*/modules.manifest.json
organizations/*/workspace/*/package.json
organizations/*/workspace/*/app/*/package.json
organizations/*/modules/*/package.json         (přechodový legacy layout)
organizations/*/modules/*/app/*/package.json   (přechodový legacy layout)
organizations/*/apps/*/package.json
```

### Grupování Modulů do Teamů (decision 0041)

Fyzická vrstva se jmenuje Workspace a zůstává plochá. Team je logická
deklarace v manifestu:

- Modul se zobrazí ve všech Teamech z `module_slots[].teams` v
  `modules.manifest.json`; legacy compatibility projection nesmí založit
  druhý repository inventory.
- Starší Organizace mohou během migrace používat `workspaces` nebo singulární
  `workspace`; čtenář je převádí na stejný Team model.
- Chybějící deklarace znamená výchozí Team `workspace`.
- Team se nikdy neodvozuje z cesty. Plochý layout `workspace/<modul>/` i
  přechodový `modules/<modul>/` se grupují podle manifestu.
- `productionspace` je rezervovaný slug: nesmí být Teamem ani hodnotou v
  `teams`, `workspaces` či legacy `workspace`. Productionspace repozitáře
  určuje cesta `productionspace/*` a Launchpad je zobrazuje read-only, bez
  lifecycle akcí; fyzická cesta má přednost i před konfliktním `space`.
- Konflikt explicitního `space` s fyzickou path boundary je blokující Doctor
  chyba. Ostatní přechodové konflikty deklarace vs. realita hlásí Doctor check
  `launchpad.workspace_declarations` jako warn.
- Neúplný aktivní Organization root slot bez celého `git.url` + `git.branch`
  se do akčního git/worktree inventáře vůbec nedostane; root branch se nikdy
  nedoplňuje z Organization defaultu.

Module sloty z manifestu mají readiness stav (decision 0042):

- `available` — mount existuje,
- `missing_access` — slot deklaruje repo, ale checkout chybí (typicky chybějící
  GitHub přístup nebo zatím nespuštěný update/sync),
- `planned_slot` — slot bez repo deklarace.

Fyzický `status` sám neurčuje závažnost. Sdílená diagnostická knihovna proto
ke každému slotu přidává `readiness.severity` (`ok` / `neutral` / `blocking`):

- `missing_access` s `default_access: expected` je blokátor, protože modul má
  být dostupný každému kolegovi;
- `missing_access` s `role_based`, `restricted` nebo `private` je neutrální jen
  když user-scoped `organization_roles` v gitignored
  `launchpad.gen3.local.json` doloží, že žádná z rolí aktuálního Kolegy není
  mezi `required_roles`; bez lokálního role evidence zůstává fail-closed
  blokátorem;
- `planned_slot` je neutrální, dokud jej jiný kanonický check neoznačí jako
  blokující.

Doctor check `launchpad.workspace_declarations` tuto klasifikaci vlastní a UI
ji jen agreguje. Stavový hero aktivní Organizace počítá její appky, manifestované
workspace moduly i productionspace sloty; zelený stav smí ukázat jen bez
`blocking` slotu a bez blokujícího app stavu (například `invalid_manifest`).
Do agregace patří i vnořené deklarované datové mounty, přestože se samostatně
nevykreslují jako dlaždice.
Chip Doctora odděleně říká, zda kontrola běží/doběhla a jak dopadla root
diagnostika. Nestrukturovaná rootová chyba se nepřipisuje každé Organizaci;
tvrdé selhání Personalspace se naopak v jeho aktivním banneru počítá jako
blokátor.

Agregovaná karta `Stav prostoru` je jediný výchozí alarm v denním surface.
Na desktopu je první v pravém sloupci, aby pravdivý stav zůstal viditelný bez
vizuálního překrytí hlavního launcheru; na úzkém viewportu ji zpřístupňuje
stavový badge tlačítka panelů. Podrobný
diagnostický panel se nevykresluje mezi filtry a aplikacemi automaticky;
uživatel jej odhalí až explicitní akcí `Zobrazit problémy` ze stavové karty nebo
stavovým tlačítkem Doctora. Druhá cesta zachovává dosažitelnost globálních
diagnostik, které záměrně nejsou součástí agregace stavové karty.
Výjimkou je skutečné selhání Personalspace: protože osobní surface nemá
prostorový hero banner, zobrazí nenápadný sbalený diagnostický signál sám.
Ruční sbalení detailu přežije tichý refresh.

Pouhá absence repozitáře v lokálním GitHub tokenu není negativní ACL důkaz:
může znamenat SAML, omezený token, rename i chybu manifestu. Doctor ji proto
nesmí použít k neutralizaci blokátoru. `organization_roles` mění pouze
závažnost diagnostiky; nepřiděluje přístup a GitHub zůstává access autoritou.

### Runtime kontrakt Modulů

Každý spustitelný Modul má dvě vrstvy manifestu. Kořenový manifest vlastní
identitu Modulu a jeho porty. Manifest konkrétní aplikace popisuje, jak ji
Launchpad spustí. „Lease“ níže znamená pojmenovanou rezervaci listeneru.

Nevalidní manifest izoluje jen dotčenou aplikaci: karta zůstane viditelná jako
`invalid_manifest`, ale Start a Open jsou zamčené. Zbytek Lazurio rootu dál
funguje. Výjimkou je porušení bezpečnostní hranice, například plugin vedoucí
mimo Organizaci; to zůstává blokující chybou celého discovery.

#### Dvě vrstvy manifestu

Port vlastní kořen modulu v `lazurio.module.json`:

```json
{
  "schema_version": "lazurio.module.v1",
  "id": "deals",
  "company": "ExampleOrg",
  "tcp_port_policy": { "mode": "single" },
  "port_leases": [{
    "id": "main",
    "host": "127.0.0.1",
    "port": 24001
  }],
  "apps": ["app/v1/package.json"],
  "default_app": "app/v1/package.json"
}
```

Konkrétní verze aplikace ve svém `package.json` popíše, jak se spouští, ale na
číselný port pouze odkazuje:

```json
{
  "lazurio": {
    "runtime": {
      "schema_version": "lazurio.runtime.v1",
      "id": "exampleorg-deals-v2",
      "title": "Deals",
      "company": "ExampleOrg",
      "module": "deals",
      "surface": "internal",
      "dev_script": "dev",
      "tags": ["deals", "git-database"],
      "plugin": "./launchpad.plugin.json",
      "listeners": [{
        "id": "web",
        "role": "entrypoint",
        "lease": "main",
        "protocol": "http",
        "health": { "kind": "http", "path": "/health" }
      }]
    }
  }
}
```

#### Pravidla aplikace

Runtime má právě jeden `entrypoint` listener a může mít `auxiliary` listenery.
Všechny patří k jednomu procesu App. Z worktree je to vždy `dev_script`. Z
`main` na localhostu App s `build_output` běží jako sestavení
(`build_script`) servírované statickým serverem Launchpadu a App se
`start_script` jako tento skript v produkčním režimu; ostatní Apps z `main`
spouští dál `dev_script` (decision 0212 bod 9, Module Standard kap. 4.7).
`preview_script` je jen metadata.

Každý listener odkazuje na lease Modulu. Main, verze a worktrees jedné
aplikace tím používají přesně stejné lease; číselný port, `allocation`, `host`
ani `claim` do runtime kontraktu nepatří. Modul s více skutečně oddělenými
aplikacemi může vlastnit více pojmenovaných lease pouze přes zdůvodněnou
`tcp_port_policy.mode: exception`. Dynamické porty ani přemapování worktree nejsou
povolené. Na jednom lease v jednu chvíli běží jen jedna varianta. Legacy
`companyascode.app` se jen čte jako jeden známý entrypoint a neprohlašuje, že
Modul nemá skryté pomocné listenery.
Podporovaný Start/Open vždy vede přes sdílený Launchpad daemon a jeho Module
lock. Ruční `bun run dev` je pouze izolované debugování po vědomém zastavení
Launchpadu; nesmí zavést náhradní port ani být běžným provozním postupem.

#### Migrace a validace

Pro audit/migraci použij
`bun scripts/lazurio-runtime-migrate.mjs [--write] <package.json|adresář>`.
Automatika migruje živé package manifesty, vytvoří kořenový module lease a
ověří shodu všech app verzí. Historické changelogy, dokončené tasky a generované
soubory neprochází. Split web/API appky zachová jako zdůvodněnou výjimku; nový
modul standardně používá jeden TCP listener pro `/` a `/api`.

Read-only inventář před vlastnickými PR spustíš z Lazurio rootu přes
`bun run runtime:inventory -- --organization <slug> --json`. Vychází jen z
deklarovaných workspace slotů, materializovaný Module vyžaduje vlastní Git
checkout a `productionspace`, planned sloty i `repository-db-data` vypisuje
odděleně jako vyloučené položky. Nic nezapisuje a cross-Organization výstup
není nový source of truth.
Doctor v živém runtime source odmítne číselnou kopii lease Modulu, obecné
`HOST`/`PORT` i náhradní číselnou hodnotu napojenou na listener env. Stejnou
kontrolu obecných `HOST`/`PORT` provede v runnable
`dev`/`start`/`preview` skriptech. Historii, build, testy, fixtures, migrace,
archivy, data a generované výstupy nekontroluje.
Start/Open používá `NODE_ENV=development`. Doctor proto kontroluje běžné a
development `.env` soubory i statický mode nebo `--env-file`, který skutečně
načte `dev_script`. Explicitní cesta musí zůstat uvnitř Modulu. Neaktivní test
nebo build env aplikaci neblokuje.

Core nastavuje procesu Install/Repair/Start app-local `node_modules` jako
jediný `NODE_PATH` fallback. GEN3 tím dovoluje module-root a sibling config
source používat deklarované závislosti právě obsluhované aplikace, aniž by
proces zdědil Machine-wide resolution cestu. Běžné package resolution má dál
přednost a chybějící závislost se automaticky nevymýšlí ani nedoinstaluje.
Worktree dostává svou vlastní app-local cestu. Je to přechodová kompatibilita
GEN3 layoutu; modul ji při budoucím přechodu na samostatně builděné package
nebo standardní workspace topologii nepotřebuje.

`apps` je explicitní inventář runnable package souborů relativně ke kořeni
Modulu. Neprázdný seznam má právě jeden `default_app`; `apps: []` pravdivě říká,
že Modul vlastní data nebo know-how, ale nemá aplikaci, a proto současně
vyžaduje `tcp_port_policy.mode: none` a prázdné `port_leases`. Chybějící `apps`
se po dobu GEN3 rollout čte jako legacy stav, nikdy jako prázdný seznam.
Jakmile `apps` existuje, nový `lazurio.runtime` mimo tento seznam je nevalidní.

#### Přidělení a změna portu

Existující číselný port je stabilní vlastnictví Modulu. Organization manifest
drží pouze `module_port_pool` pro deterministické přidělování nových lease a
kontrolu uvnitř své access hranice. Pole nese canonical Organization manifest;
legacy compatibility projection `company.gen3.json` po dobu přechodu zachovává
stejný význam. Root-wide
registr neexistuje. Změna portu je koordinovaná migrace všech návazností,
nikoli náhradní hodnota nebo automatické přečíslování.

#### Více Organizací a souběh procesů

V Lazurio rootu s více Organizacemi platí:

- `lazurio.runtime.company` musí odpovídat čistému Organization slugu, pod
  kterým aplikace leží. Fyzická cesta smí mít přechodový generační suffix,
  například `organizations/ExampleOrg_GEN3`, ale app manifest dál používá
  čistou proper-case identitu `ExampleOrg`; shoda je case-sensitive.
- `lazurio.runtime.id` je unikátní v celém Lazurio rootu a používá lowercase
  kebab tvar. Povinný Organization-owned tvar je
  `<lowercase-company-slug>-<module-or-app>-<version>`.
  Pole `company` ve v1 vždy nese přesný Organization slug; Team, brand ani
  GitHub repository owner se do této osy nepromítají. Při duplicitě zůstane
  první aplikace platná a další se podle deterministického pořadí izoluje jako
  `invalid_manifest`.
- každý materializovaný module lease vstupuje do owner-aware indexu. Dvě
  různá Module ID uvnitř stejné Organization nesmějí vlastnit shodný číselný
  port. Oddělené Organizations stejné stabilní číslo mít mohou; jejich pooly
  nejsou globální namespace mezi uživateli ani Mašinami. Na jedné Mašině pak
  skutečně kolidující listener používají po jednom.
- více verzí nebo worktrees jedné aplikace musí odkazovat na shodný pojmenovaný
  lease a současně běží nejvýše jedna varianta.
- Organization manifest je jediná autorita svého `module_port_pool`. Creator
  pod OS-level Organization lockem přidělí první volný port a jednou jej zapíše
  do `lazurio.module.json`; žádný cross-user ani root-wide seznam nevzniká.
- chybějící module lease, inline/dynamický runtime port, odlišný Module ID na
  stejném portu uvnitř jedné Organization nebo drift referencí je hard failure.
  Nový lease přiděluje creator z Organization poolu. Zavedený stabilní lease
  smí zůstat mimo tento allocator interval a automaticky se nepřečísluje;
  explicitní změna portu musí zahrnout všechny ingress/VPN/hosting návaznosti.
- Start/Open preflightuje všechny listenery. Jinou verzi nebo worktree stejného
  Modulu nahradí automaticky. U známého lease jiné Organizace vyžádá potvrzení
  konkrétní nahrazované aplikace a teprve potom ukončí managed proces aktuální
  session. Port se nikdy nepřemapuje. Samotný Stop dál ukončuje jen proces
  spravovaný aktuální instancí Launchpadu; localhost žádný persistentní intent
  nevytváří ani nevypíná.
- Start/Open je pod OS-level Module i listener mutexem napříč instancemi
  Launchpadu. Před převzetím znovu ověří vlastníka a uvolnění listenerů a
  zapíše source/PID/takeover audit. Stop cílí jen managed instanci.
- POSIX runtime běží v samostatné process group a Stop cílí celou skupinu;
  Windows cílí jen známý managed process tree. Runtime po startu porovná
  deklarované a pozorované listenery a neohlášené/missing porty varuje.
- překryv poolů lokálně namountovaných Organizací je viditelné Doctor varování;
  skutečný cross-Organization Module overlap je také varování a vyžaduje
  potvrzený one-at-a-time takeover. Přesné porty vlastní vždy
  `lazurio.module.v1` v module rootu.

## Personalspace (decision 0051, CAC-0048)

Personalspace je **oddělená privátní discovery lane** vedle Organization
discovery. Materializuje pouze osobní prostor uživatele této mašiny; jde o
privátní repo
`<username>/<username>_GEN3` na osobním GitHubu, mimo firemní GitHub organizace.

**Privátní hranice je tvrdá.** Personalspace se NIKDY nemíchá do
`organizations/*` auto-discovery, do `/api/apps` ani do sdílených/doctor
reportů. Osobní data (obsah osobních modulů a gbrain zápisů) neopouštějí mašinu
přes sdílené výstupy. Doctor personalspace check reportuje jen metadata (počty,
validitu, gbrain mount stav), nikdy obsah. Server API pro gbrain je local-only
(server běží jen na `127.0.0.1`) a bounded na vault cestu (žádný path escape).

Lane skenuje výhradně:

```text
personalspace/*/personal.gen3.json
personalspace/*/modules.manifest.json
personalspace/*/workspace/*/**/package.json   (lazurio.runtime; legacy companyascode.app je pouze čtecí fallback)
personalspace/*/gbrain/                        (Obsidian-compatible markdown vault)
```

- `personal.gen3.json` má vlastní lokální schema
  (`lazurio/schemas/personal.gen3.schema.json`),
  aby se osobní prostor NIKDY nesmíchal do org auto-discovery.
- **Identity invariant** (fail-closed): `owner.github_username` ↔ mount
  `personalspace/<username>_GEN3` ↔ repo `<username>/<username>_GEN3` musí
  souhlasit. Nesouhlas → prostor se nematerializuje (žádné osobní appky, žádný
  gbrain), jen se nahlásí chyba.
- Buddy binding je volitelný. Je-li přítomný, validuje se celý; není-li
  přítomný, vlastník dál používá osobní moduly i gbrain bez placeholder identity.
- Verzovaný Buddy binding podle decision 0210 má
  `runtime.deployment_target: owner-personal-environment`, bez
  `runtime.github_repo` a `runtime.local_execution`: Buddy běží v Osobním
  Prostředí svého uživatele. Blok `buddy.hermes` je pozůstatek Buddyho GEN3
  (Hermes Agent byl odstraněn 2026-12-08); validace ho přijme a nic z něj nečte.
  Dosavadní hostovaný blok (`owner-dedicated-personalspace-vps`,
  `local_execution: forbidden`, `runtime.github_repo`) zůstává validní do
  migrace své instalace a Doctor ho hlásí jako deprecation warning (DEV-6676).
  Buddy není personal app a Launchpad mu neposkytuje
  Install/Start/Stop/Restart; smí zobrazit pouze prezentační metadata
  a schválený odkaz.
- `modules.manifest.json` drží **identický kontrakt jako Organizace** (stejné
  `module_slots[]`, stejné readiness stavy `available`/`missing_access`/`planned_slot`).
  Modul bez lokálního checkoutu s deklarovaným repo je `missing_access`; jde o
  stav ownerova repa, ne mechanismus sdílení Personalspace.
- Osobní aplikace nesou příznaky `personal: true` a `surface_scope: "private"`,
  dostávají prefixované runtime id (`personal--<prostor>--<app-id>`) a jsou
  vyloučené z každého org-scoped / shared výstupu. V Launchpad Personalspace
  rail mají **Private badge** a stejné runtime akce jako firemní aplikace
  (Instalovat / Spustit / Zastavit / Restart / Logy / Otevřít) přes oddělenou
  lane `POST /api/personalspace/apps/:id/:action`.
- Přesný listener osobní aplikace vlastní její `lazurio.module.json`.
  Organization `module_port_pool` se na Personalspace nevztahuje a neslouží
  jako root-wide rezervace čísel.
- Prostor uživatele mašiny určuje výhradně gitignored
  `launchpad.gen3.local.json` → `personalspace_owner`. Bez něj se žádný prostor
  nematerializuje; cizí mount vyvolá failure (decision 0091).

### gbrain (root-level vrstva prostoru)

gbrain je privátní paměťová vrstva vlastníka a volitelně jeho Buddyho
(Obsidian-compatible markdown vault), analogie `mission-control/` v rootu
Organizace — ne modul.
Defaultně se nesdílí. Kanonický mount je `personalspace/<owner>_GEN3/gbrain/`;
`personal.gen3.json` může přechodně (`gbrain.transitional_source_path`) ukázat
na živý vault vedle prostoru, dokud neproběhne fyzická migrace.

`gbrain/` je Doctor-managed gitignored checkout samostatného private data repa.
Veřejný `garrytan/gbrain` je pouze software source; nesmí se zaměnit za
Markdown data vlastníka.

Agenti pracují s pamětí VÝHRADNĚ přes gbrain MCP server. Launchpad nabízí jen
read-only lidské rozhraní:

- tlačítko **Otevřít v Obsidianu** (`obsidian://open` deep link; pokud vault
  v Obsidianu není zaregistrovaný, UI ukáže cestu jako fallback),
- read-only **listování zápisů** (strom .md souborů), **náhled zápisu**
  (client-side markdown render) a jednoduchý **fulltext** — vše bounded na vault
  přes `GET /api/personalspace/:space/gbrain/{tree,note,search}`.

### API

```text
GET  /api/personalspace                         # prostory + osobní aplikace (metadata)
POST /api/personalspace/apps/:id/:action        # runtime akce osobní aplikace (oddělená lane)
GET  /api/personalspace/:space/gbrain/tree      # strom .md zápisů (jen metadata)
GET  /api/personalspace/:space/gbrain/note?path=# obsah zápisu pro render (bounded)
GET  /api/personalspace/:space/gbrain/search?q= # fulltext (kontextové výřezy)
```

## Příkazy

```sh
cd launchpad
bun run dev
bun run launch
bun run discover
bun run check
bun run check:strict
bun run test
bun run doctor
bun run doctor:json
```

`dev` spustí webový Launchpad server od `127.0.0.1:4174`; pokud je výchozí port
nebo port z environment `PORT` obsazený, použije další volný port. Pouze
explicitní CLI `--port` je fail-closed a zůstává na zadaném portu; chybějící
hodnota explicitního flagu skončí okamžitou chybou. `launch`
spustí server a pokusí se otevřít prohlížeč. Když na stejném portu už běží
Lazurio Launchpad ze stejného kanonického rootu, druhé spuštění ověří hash identity
rootu a pouze otevře existující instanci. Launchpad z jiného rootu ani cizí HTTP
server se nepřevezme.
`discover` vypíše nalezené aplikace. Discovery nejdřív načte root metadata
z `launchpad.gen3.json`, potom automaticky proskenuje lokální Organization
mounty přes jediný Core resolver. `check` validuje `lazurio.runtime.v1`
podle `lazurio/schemas/lazurio-runtime.schema.json`; legacy
`companyascode.app` zůstává jen čtecí migrační fallback. Nevalidní app manifest
uvnitř konkrétní Organization se přeskočí a reportuje jako warning, aby jeden
stale modul neshodil celý Launchpad. `check` dál selže, pokud chybí Lazurio
root struktura, Organization mountpoint nebo povinné Organization soubory,
plugin poruší read-only hranici, dvě různá Module ID v jedné Organizaci mají
stejný port, verze stejného lease mají odlišné listenery nebo Organizace nemá
platný `module_port_pool` pro přidělení budoucích lease. Zavedený lease smí být
mimo aktuální pool. Překryv poolů či Module leases mezi oddělenými Organizacemi
je owner-aware varování, ne globální chyba ani důvod port přemapovat. Na jednom
hostu pak skutečně kolidující aplikace běží po jedné a takeover vyžaduje
potvrzení konkrétní nahrazované aplikace.

V template repozitáři `check` toleruje chybějící ukázkové organizace. V
reálném Lazurio Rootu používej `check:strict`, aby chybějící Organization
neprošel potichu.

`doctor` vrací read-only diagnostiku pro Launchpad discovery i runtime
stav aplikací. Runtime checks říkají, jestli module-owned lease stojí, startuje,
odpovídá, je adoptovaný po restartu Launchpadu nebo je v problému. Doctor
nikdy aplikace nespouští ani nezastavuje.

Doctor report zároveň obsahuje platform, Git a `.gitignore` checks:

- podporovaný OS, Bun a Git v PATH
- Git root a working tree stav Lazurio Rootu
- použitelnost submodulů a organization mountpointů
- ochranu runtime/log cest v rootu a `private/`/`archive/` cest v Company
  Workspace repozitářích

Tyto checks jsou součást stejného JSON reportu, který čte Launchpad přes
`/api/doctor`.

Z Lazurio Rootu existují stejné spouštěče pro uživatele:

- macOS: `Launchpad.command`
- Windows: `Launchpad.cmd` nebo `Launchpad.ps1`
- Linux: `launchpad.sh`

Windows launchery a runtime nespoléhají na PATH zděděný z interaktivního
terminálu: Bun hledají také v uživatelských instalačních cestách a Git také ve
standardních cestách Git for Windows. Každého kandidáta před použitím ověří
pomocí `--version`, takže nefunkční WindowsApps alias nezastíní skutečnou
instalaci. `Launchpad.ps1` musí mít právě jeden UTF-8 BOM, aby český text
správně načetl i Windows PowerShell 5.1. Git probe jsou neinteraktivní, bez
POSIX askpass cesty a se skrytými child okny.

## Web shell v1

RM-0006 redesign source of truth: `launchpad/docs/launchpad-gen3-redesign-spec.md`.
It turns the local spike/wireframe drafts into an implementation spec for the
left rail, Personalspace, Organization grouping, Workspace apps,
Productionspace systems, Doctor/support loop and action policies.

Web shell v1 je pracovní dashboard nad discovery a runtime daty. Poskytuje:

- `/` statické UI
- `/api/apps` pro nalezené aplikace, firmy, cesty a discovery chyby
- `GET /api/update/status` pro lokální, no-fetch update snapshot
- `POST /api/update` a `POST /api/sync` pro jediný explicitní Lazurio update;
  Sync po doběhnutí vrátí i čerstvou lokální aplikační projekci (decision 0129)
- `/api/doctor` pro strukturovaný Doctor report nad discovery a runtime
  checks
- `/health` pro health samotného Launchpadu
- `/api/apps/:id/health` pro runtime status konkrétní aplikace
- `/api/apps/:id/start` pro spuštění manifestem povoleného `dev_script`
- `/api/apps/:id/switch` pro potvrzené zastavení jiné známé aplikace na stejném
  portu a spuštění cílové aplikace
- `/api/apps/:id/install` pro lokální app-scoped dependency install v app package
  cwd
- `/api/apps/:id/repair` pro idempotentní čistou reinstalaci přesného app
  `node_modules` z verzovaného lockfilu
- `/api/apps/:id/stop` pro zastavení managed procesu na module-owned lease
- `/api/apps/:id/restart` pro bezpečný restart procesu na module-owned lease
- `/api/apps/:id/logs` pro log tail z lokálních runtime logů

U legacy manifestu zůstává adopce diagnostická: Launchpad vyžaduje pozitivní
důkaz CWD a neověřený proces nesignalizuje. Platný `lazurio.module.v1` static
lease je naopak explicitní destruktivní autorita modulu. `Start`/`Open` pod
module mutexem zjistí aktuální PID a identitu, pošle celé process group
SIGTERM, po timeoutu SIGKILL, ověří volný port a teprve potom spustí cílový
main/worktree source. `Stop` zůstává užší a signalizuje pouze managed aktivní
instanci této Launchpad instance. Port ani hostname se při takeoveru nemění.

Web shell nemění konfiguraci ani business data. Runtime stav drží mimo Git v
`launchpad/runtime/` a `launchpad/logs/`. `Install` a `Repair` smějí změnit
pouze odvozený `node_modules` přesného app package rootu. Vždy používají
`bun install --frozen-lockfile`, takže verzovaný `package.json` ani lockfile
nemění. Readiness nejdřív ověří canonical `package.json`, přesně vybraný známý
lockfile (`bun.lock[b]`, npm, pnpm nebo Yarn) i každý existující `node_modules`
resolution root uvnitř přesného owning Module/Personalspace/main/worktree
checkoutu; soubor teprve potom načte. Mutující lifecycle zůstává užší a
vyžaduje ověřený Bun lockfile. Příkaz, cwd, exit code a výstup zapisují do app
logu. Před spuštěním si instalátor připne canonical identitu a přesný obsah
`package.json` i zvoleného Bun lockfilu. Změní-li se během procesu, výsledek
nepřijme. Čistá oprava starý `node_modules` neuchovává: je to odvozený cache,
který lze z autoritativního lockfilu znovu vytvořit. Source ani jiná Git data
nepřepisuje odhadem.

Kód App (`Install`, `Repair`, start, sestavení App z `main` a její
`start_script`, obnovu balíčků i sestavení po `lazurio update`)
spouští přesně Bun, který App připíná v `package.json#packageManager`
(`bun@x.y.z`, decision 0171 s dodatkem z 2026-10-24). Je to runtime App, ne
nástroj uživatele: použije se Bun uživatele, když hlásí přesně tuto verzi
(nic se nestahuje a prostředí App zůstává beze změny), jinak verze z mezipaměti
runtime Lazuria, jinak ji Lazurio jednou ověřeně stáhne Bunovým vlastním
instalátorem z oficiálního registru npm (`bun add --exact --ignore-scripts
@oven/bun-<cíl>@<verze>` v soukromé složce s vlastním `package.json`, domovem
a cache; integrita sha512, žádné instalační skripty, program musí hlásit
přesnou verzi) a umístí ji jedním přejmenováním. Adresář verze jde v PATH
procesů App na první místo, takže vnořený `bun`, `bun x` i `bunx` jsou tatáž
verze. Mezipaměť sdílí s LazurioPlatform na téže mašině:
`~/.local/share/lazurio/runtimes/bun/<verze>/`, změny jedné verze vylučuje
jeden kernelový `flock` na `~/.local/share/lazurio/runtimes/bun.locks/<verze>`
(soubor se nemaže, mrtvý držitel zámek uvolní). Na Windows leží mezipaměť
v `%LOCALAPPDATA%\Lazurio\runtimes\bun\<verze>\` a zámek mezi procesy tam není,
stejně jako v Platformě bez kvalifikovaného `flock`: dva procesy opravující
tutéž rozbitou verzi se nevylučují, zůstává jen kontrola identity před
odsunutím rozbité kopie a přejmenování jedním krokem. App bez přesného pinu
běží Bunem uživatele jako dřív a vlastní procesy Lazuria, včetně statického
serveru sestavení, zůstávají na Bunu, na kterém běží. Co nejde mít, Lazurio
odmítne dřív, než cokoli zastaví, uvolní nebo spustí, a nikdy nepoužije
jinou verzi: `runtime-unavailable` (registr
neodpověděl), `runtime-integrity-failed`, `runtime-version-unknown`,
`runtime-disk-full` (méně než 300 MB) nebo `runtime-unsupported-platform`.
U App z `main`, která běží sestavená, je pin nového commitu, který nejde mít,
neúspěšné sestavení nového klíče: běžící App i předchozí statické sestavení
běží dál s nálezem (rozhodnutí 0212 bod 6, Module Standard kap. 4.7).
Doctor tyto piny jen ukazuje v kontrole `launchpad.module_runtimes`: každou
přesnou verzi, kterou namountované App připínají, s počtem App, zda ji
mezipaměť pro tento systém drží, a velikost mezipaměti. Kontrola je vždy
`ok`; nepřesný pin hlásí `MS-02` v `lazurio module setup`.

Organization App může relativním `file:` specem deklarovat read-only package
cíl v jiném checkoutu téže Organizace. Write a ancestor-resolution hranicí
zůstává owning checkout; Lazurio přijme jen přesný canonical cíl, Bun
link-farm, jehož všechny symlinky zůstávají uvnitř tohoto cíle, a Bun isolated
hardlink store, ve kterém je každý soubor totožný filesystem objekt (stejný
device a inode) se souborem přesného cíle a strom se s cílem kryje jedna ku
jedné. Prostá kopie, soubor navíc ani neúplný strom nejsou deklarovaná
dependency. Změna owning
repozitáře cíle zahrne do post-update obnovy i jinak nezměněného App consumera.
Personalspace, template, absolutní/UNC cíle a cross-Organization odkazy tuto
výjimku nezískávají.

Na Windows Lazurio spouští `bun install --frozen-lockfile --linker=isolated`,
a to Bunem, který App připíná, nebo bez přesného pinu Bunem uživatele (viz
výše); volbu `--linker` zná Bun od verze
1.2.19, takže ji umí každá verze od minima v `lazurio/toolchain.json`.
Hoisted linker materializuje `file:` adresář přes kopírovací cestu, která pod
ne-elevovaným účtem bez Developer Mode skončí `EPERM` bez ohledu na
`--backend`; isolated linker přesný cíl hardlinkuje do `node_modules/.bun` a
vystaví ho junction bez jakéhokoli privilegia. Lockfile je pro oba linkery
byte-identický, takže frozen kontrakt platí beze změny. Důsledkem je
pnpm-like layout bez hoistingu tranzitivních balíčků; App, která na Windows
spoléhala na nedeklarovanou (phantom) dependency, ji musí deklarovat.

`/api/apps` a `/api/apps/:id/health` vrací sdílený dependency stav
`dependencies.state`, který používá stejné labely v UI i Doctor detailech:

- `ready` — package je čitelný a Start je povolený;
- `needs_install` — v app-local až checkout-local `node_modules` chybí metadata
  alespoň jednoho přímého `dependency` nebo `devDependency`; UI nabízí
  `Install` jen s podporovaným Bun lockfilem a Start je blokovaný. Samotné
  `peerDependencies` a `optionalDependencies` readiness neblokují;
- `missing_lockfile` — povinný balíček chybí, ale package root nemá přesný
  podporovaný lockfile; Install ani Repair se nenabídne a UI připraví Codex
  handoff k vědomému vytvoření a commitnutí lockfilu;
- `dependency_boundary_invalid` — package, lockfile, `node_modules` root nebo
  dependency symlink překračuje owning Module/Personalspace/main/worktree
  checkout bez přesné Organization-local `file:` autority, případně tato
  autorita míří mimo svůj deklarovaný package cíl; Launchpad strom nepoužije
  ani nezmění, prostor jej započítá jako blokátor a připraví scoped handoff do
  Codexu;
- `missing_package` — manifest ukazuje na skutečně chybějící package;
- `unknown_package_manager` — Launchpad neumí bezpečně spustit package manager
  nebo deklarovaný `packageManager` neodpovídá vybranému lockfilu; automatický
  Install se nenabídne a diagnostika vyžádá jejich vědomé sjednocení;
- `invalid_manifest` — `lazurio.runtime` (nebo čtený legacy
  `companyascode.app`) manifest není validní; appka je
  viditelná, runtime akce jsou zamčené, oprava patří do app manifestu
  (decision 0043).

Dependency objekt zároveň nese `package_manager`, `install_command`, `cwd`,
`package_path`, `node_modules_present`, `required_dependency_count`, seřazené
`missing_required_dependencies`, lockfile metadata a `checked_at`.

Runtime akční chyby z `Start`/`Install` vrací kromě `error`, `message` a
`details` také `failure_kind`, když ho Launchpad umí určit. Aktuální hodnoty jsou
`missing_dependencies`, `missing_script`, `port_conflict`, `bad_cwd`,
`start_spawn_failed`, `unknown_early_exit` a dependency-state labely pro případy,
kdy akci blokuje připravenost appky. Odmítnutí Bunu, který App připíná
(`error: app_runtime_refused`, HTTP 409), nese jako `failure_kind` jeden
z důvodů `runtime-*` výše a v `package_path` soubor, který verzi připíná.

UI v1 je wireframe. Design není finální, ale každý ovládací prvek musí mít
jasný mechanismus:

- `Synchronizovat` volá `POST /api/sync`, tedy jediný update engin nad celou
  spravovanou hierarchií, a potom znovu čte lokální aplikace i Doctor. Tichý
  refresh je GET-only a běží po 15 sekundách pouze ve viditelné a fokusované
  kartě. Při `document.hidden` nebo ztrátě fokusu se úplně zastaví a po návratu
  proběhne jeden okamžitý refresh.
- `Otevřít` otevře URL z manifestu, aplikaci nestartuje.
- Filtry mění jen lokální pohled nad načteným API výstupem.
- Detail aplikace ukazuje source-of-truth cestu a manifest data.
- Read-only plugin zobrazí metadata, odkazy a sekce v detailu aplikace.
- `Start` spustí jen aplikaci objevenou discovery vrstvou a jen její
  `dev_script`.
- `Install`/`Repair` je lokální dependency repair pro objevenou aplikaci. Source
  of truth je app manifest + package cwd; precondition je validní app checkout s
  `package.json` a Bun lockfilem. `Install` provede frozen instalaci bez mazání.
  `Repair` odstraní přesný odvozený `node_modules` a provede frozen instalaci.
  Sdílená postcondition musí znovu najít všechny přímé runtime/dev balíčky s
  čitelnými a odpovídajícími package metadaty uvnitř owning checkoutu. Exit
  code 0 s neúplným nebo neplatným stromem je selhání; částečný strom se
  odstraní a další Repair začne znovu čistě. Běžící managed App po dobu mutace
  zastaví a znovu spustí pouze po ověřeném úspěchu. Výsledek loguje do
  `launchpad/logs/apps/<app-id>.log`. Tlačítko nesmí
  měnit lockfile, grantovat GitHub access, klonovat repo, zapisovat business
  data ani obcházet Organization nebo Productionspace guardrails.
- `Stop` zastaví pouze current-instance managed proces na module-owned lease;
  proces přeživší restart ani proces jiné instance pro samotný Stop neadoptuje
  a nesignalizuje. Nad známým session recordem ověří PID a pošle signál. Na
  Windows používá managed proces cílený
  `taskkill /PID <pid> /T /F` nad PID uloženým v runtime recordu a po ukončení
  čeká na potvrzení původního child handle. Pokud handle exit nepotvrdí,
  Launchpad ponechá managed ownership a selže bezpečně bez druhého signálu;
  opakovaný `Stop` vrátí `app_stop_in_progress`. Managed slot drží až do
  úspěšného zápisu stavu `stopped`, takže souběžný `Start` nemůže v krátkém
  okně mezi exitem a finalizací osiřet nový proces. Selhání ještě před signálem
  nebo potvrzená chyba `taskkill` vrátí živý managed proces do retryable stavu;
  po potvrzeném exitu opakuje další `Stop` už jen zápis finalizace, nikdy signál.
  Stejný child-handle kontrakt platí na POSIX po eskalaci `SIGTERM` → `SIGKILL`.
  Po potvrzeném exitu je každý nový listener na module-owned lease samostatný
  proces i při numericky shodném reused PID; Launchpad starý record uklidí.
  Následující explicitní
  `Start`/`Restart`/`Otevřít` však u validního `lazurio.module.v1` lease
  vyhledá pod OS-level mutexem aktuální process group na deklarovaném portu,
  pošle `SIGTERM` a při potřebě `SIGKILL`, ověří uvolnění portu, spustí zvolený
  modul a ověří jeho nové vlastnictví před uvolněním mutexu. CWD ani původ
  procesu nejsou veto: vyhrazený port patří modulu.
- `Restart` je `Stop` + `Start` nad module-owned lease.
- `Otevřít` serializuje lifecycle podle `company/module`. Main, jiná
  `app/vN` verze i worktree jedné aplikace sdílejí přesné pojmenované lease;
  poslední explicitně otevřená varianta nahradí předchozí. Jiný modul uvnitř
  stejné Organization nesmí stejný číselný port deklarovat. Oddělené
  Organizations jej mohou stabilně vlastnit, ale na jedné mašině běží daný
  listener vždy jen jednou a další explicitní Start/Open jej převezme.
- `Logs` čte lokální log mimo Git.
- **Synchronizovat** je jediná Git update akce pro netechnického Přispěvatele
  modulu. Engine ověří přesný origin, fetchne `main`, uloží případné tracked,
  untracked i binary změny do pojmenovaného a ověřeného recovery stashe a
  tento stash automaticky neobnovuje ani nemaže. Cizí branch přepne zpět na
  `main`, ale její commity zachová. Potom provede jen
  `pull --ff-only --no-rebase` a stav znovu ověří. Lokální main commity,
  diverged historie, nebezpečný detached stav nebo rozpracovaný
  merge/rebase/am vrátí `blocked` s přesným tlačítkem/promptem **Vyřešit s
  Codexem**. Každé nové spuštění stav znovu zjistí; nevzniká plan/apply/resume
  ani skrytý update journal.
- Nový commit v Organization rootu může změnit manifest. Engine proto po
  update všech Organization rootů jednou znovu načte inventář a teprve pak
  aktualizuje namountovaná
  org-level repa, atomicky materializuje explicitně opt-in root repa a
  aktualizuje nebo atomicky materializuje Workspace Moduly.
  Po skutečné změně repa obnoví jeho root
  package a pouze package rooty validních Apps z čerstvého manifestu. Každý
  přesný root zpracuje nejvýše jednou. Instalace používá
  `bun install --frozen-lockfile`; neúspěšný první pokus jednou zopakuje čistě
  po odstranění přesného `node_modules`. Další selhání izoluje danou aplikaci a
  nechá další Repair znovu konvergovat z prázdného odvozeného stromu. Neplatný
  lockfile update zablokuje pro Agenta místo lokálního vygenerování jiné
  dependency verze.

Pokud Git read model zjistí rozpracovaný rebase nebo `git am`, Launchpad stav
jen klasifikuje a nabídne přesný handoff do Codexu. Obecný algoritmus žádnou
z těchto operací automaticky nedokončuje ani neabortuje.

### Čerstvost Git stavu

Údaj „novější verze / N commitů pozadu“ se počítá vůči lokálním remote refs,
ale jejich síťové obnovení je řízené samostatně:

- `/api/apps` používá krátkou sdílenou cache lokální Git kontroly a nikdy samo
  nespouští síťový fetch;
- aktivní Organization pohled žádá `/api/git/repos?company=<slug>` jen pro
  zvolenou Organizaci; první požadavek asynchronně naplánuje kontrolovaný fetch
  přesně manifestové větve do jejího očekávaného `origin/<branch>` refu, takže
  síť neblokuje hlavní mřížku a cizí remote se nikdy nefetchuje;
- jedna Launchpad server instance deduplikuje požadavky všech karet a pro jedno
  repo obnovuje remote nejvýše jednou za 5 minut plus stabilní jitter do
  60 sekund; souběžně běží nejvýše dva fetch procesy;
- po chybě zůstane poslední známý Git stav viditelný, ale je označen jako
  neověřený; další pokus přijde přibližně za minutu. Chybová odpověď nepropouští
  stderr ani remote credentials;
- server nemá vlastní periodický fetch timer. Když není aktivní Launchpad okno,
  nevzniká žádný vzdálený Git provoz. `git fetch` používá Git transport, ne
  GitHub REST API limit; omezení přesto chrání síť, SSH a GitHub před bursty.
- explicitní pull akce jsou mezi kartami serializované a po dobu mutace pozastaví
  background remote refresh, aby dva Git procesy neměnily stejné repo současně.

API nese `freshness.local_checked_at`, `remote_checked_at`,
`remote_refresh_state`, `next_remote_refresh_at` a `remote_stale`. Detail modulu
ukazuje, kdy byla vzdálená verze ověřena, zda právě probíhá kontrola, nebo zda se
poslední kontrola nepovedla.

Nové tlačítko smí přibýt až po popisu intentu, source of truth,
preconditions, side effects, failure mode, access boundary a ověření.

Launchpad v1 binduje jen na `127.0.0.1` nebo `localhost`. Vzdálený přístup
má řešit bezpečný tunel, ne vystavení serveru na `0.0.0.0`.

Všechny mutující metody pod `/api/` procházejí před routingem jednotnou request
trust kontrolou. Lokálně musí `Host` být `127.0.0.1` nebo `localhost`, případný
`Origin` musí přesně odpovídat request originu a `Sec-Fetch-Site` smí být jen
`same-origin` nebo `none`. Hosted profil přijme jen přesný nakonfigurovaný HTTPS
origin, `Sec-Fetch-Site: same-origin` a jedinou přesně pojmenovanou podepsanou
Team session, kterou Launchpad nezávisle znovu ověřil u interního oauth2-proxy
přes oddělenou TLS route. Proxy ani identity hlavičky se do rozhodnutí
nezapojují; backend listener zůstává loopback-only. Cross-origin,
DNS-rebinding, pouze header-spoofed a neautentizované hosted požadavky končí
`403` dřív, než se spustí
Git, worktree, runtime nebo synchronizační akce. Nový mutující endpoint tuto
centrální ochranu dědí automaticky; Personalspace a další local-only routy mají
ještě užší gate.

## Plugin model

Pluginy jsou firemní nebo modulová rozšíření sdíleného Launchpadu. V1 je
pouze deklarativní JSON manifest:

```text
launchpad.plugin.json
```

Plugin může dodat metadata, odkazy a read-only sekce do detailu aplikace.
Nesmí spouštět kód, definovat akce ani zapisovat data. Detailní kontrakt je
v `launchpad/plugins/README.md`.

## Doctor guard

Doctor musí hlídat:

- povinné složky Lazurio Rootu
- existenci firem uvedených v `launchpad.gen3.json`
- validitu `lazurio.runtime.v1` a read-compatible legacy manifestů jako warnings pro jednotlivé stale appky
  a jako hard failure jen pro root/security/konfliktní validní runtime případy
- owner-aware kolize materializovaných lease, chybějící module manifesty a
  chybějící Organization `module_port_pool` pro budoucí deterministické alokace
- existenci `dev_script`
- existenci a validitu read-only plugin manifestu, pokud je uvedený
- u Organizací, které přijaly agent-skills entrypoint kontrakt, že
  `.claude/skills` je samostatný Git-tracked mirror bez symlinků, byte-for-byte
  shodný s aktivními skilly kanonického `.agents/skills` (výběr podle
  `.agents/skills/manifest.json`, bez manifestu každý adresář s `SKILL.md`;
  decision 0104). Shared Doctor nikdy nespouští Organization skript ani mirror
  nematerializuje, pouze vrací `ok`, `repair_needed` nebo `blocked`; legacy
  symlink (`mirror_legacy_link`), placeholder a drift jsou `repair_needed` a
  opravují se explicitní reviewovanou úpravou v task worktree, protože
  `repair:agent-skills` nic nezapisuje. Explicitní capability mode
  `codex-only` lze pro lokální Doctor nastavit přes
  `COMPANYASCODE_AGENT_CAPABILITY_MODE=codex-only`. Jen v tomto režimu je na
  Windows chybějící mirror nebo jeho textový Git placeholder stav `ok`, protože
  Codex čte přímo `.agents/skills`. V
  bezpečném výchozím režimu `claude-compatible` zůstává mirror vyžadovaný

Když Doctor selže, chyba má být napsaná tak, aby ji mohl opravit další
agent bez znalosti historie.

## Hosted machine path

`LAZURIO_LAUNCHPAD_BASE_PATH=/launchpad/` mounts the Launchpad UI, assets,
health endpoint and API under one path. The default `/` preserves local
workstation URLs. The path must start and end with `/` and contain only
lowercase slug segments. Requests outside the configured mount return 404;
the bare mount redirects to its trailing-slash form. Browser resources and
API calls resolve against this mount, leaving sibling applications such as
`/t3code/` to the machine gateway. This is URL routing, not an additional
access boundary; the existing request trust checks still apply.

### Chat: entry into the Machine's T3 Code

A hosted Machine may configure `LAZURIO_T3CODE_URL` (the clean HTTPS mount of
its own T3 Code, ending with `/`, for example
`https://t3code.<vm>.<org>.lazurio.io/t3code/`) and
`LAZURIO_T3CODE_PAIRING_COMMAND` (a JSON argv whose first two items are the
absolute Node and T3 CLI paths, followed by `auth pairing create --base-dir
<T3 home>`). Both come from the Machine definition; Launchpad derives nothing
from the request. With both set, the top bar shows **Chat**; setting only one
is a start-up error, and a local profile refuses the pair entirely.

> **Legacy navigation.** The top bar belongs to this resident Launchpad. On
> hosted Environments the Platform Launchpad replaces it (decision 0167); the
> target navigation has no top bar and puts **Chat** in the app switch
> Chat · Apps · Automate at the top of the left column (decision 0179).

`POST /api/chat/pair` passes the shared mutation trust gate (same origin plus a
gateway-revalidated session), runs the CLI without a shell with `--ttl 60s
--label launchpad-chat --json` and returns `<T3 mount>pair#token=<token>`.
The browser navigates there and T3 consumes the one-time token. The token
never enters a log or an error message. This adds no new boundary: anyone with
a shell on the Machine can mint the same token, and anyone admitted to
Launchpad already may change the Machine's source and settings. Opening T3
directly still shows its pairing page.

### SSH: connect a laptop over the Headscale tailnet

In the hosted profile Settings lists **SSH access** (localhost never does;
`GET /api/setup/ssh` answers `{ "available": false }` there and the write
routes return 404). The step reads everything on the Machine at request
time: the workspace OS user, the tailnet IPv4 (`tailscale status --json` →
`Self.TailscaleIPs`) and the tailnet identity resolved by the same code the
laptop uses (`src/tailscale-identity-lib.mjs`: host of `tailscale debug prefs`
→ `ControlURL`, `CurrentTailnet.Name` only as fallback), the
public host key `/etc/ssh/ssh_host_ed25519_key.pub` with its SHA256
fingerprint, and a host label (`machine.id` from
`/etc/lazurio/lazurio.machine.json`, which the Machines contract qualifies by
Organization or owner, else the Headscale node name, else `hostname`).
`lazurio.machine.v1` carries no tailnet address, so without Tailscale the
step explains what is missing instead of offering a command.

1. **Prepare the laptop.** One idempotent paste for macOS (Terminal) or
   Windows (PowerShell 5.1+, built-in OpenSSH, no administrator and no Git for
   Windows). It first checks that the laptop's Tailscale is on the Machine's
   tailnet (`tailscale debug prefs` → `ControlURL` host, else `tailscale
   status --json` → `CurrentTailnet.Name`, including the
   macOS app and `Program Files` CLI locations) and stops without writing
   anything when it is not; without a Tailscale CLI it warns and continues. It
   then creates `~/.ssh/lazurio-<label>` (ed25519, no passphrase) if missing,
   rewrites `~/.ssh/lazurio/<label>.conf` (`Host <label>` with `HostName`,
   `User`, `IdentityFile`, `IdentitiesOnly yes`, `HostKeyAlias <label>`,
   `UserKnownHostsFile ~/.ssh/lazurio/<label>.known_hosts`,
   `StrictHostKeyChecking yes`) and `~/.ssh/lazurio/<label>.known_hosts`,
   puts `Include lazurio/*.conf` at the top of `~/.ssh/config` once, and copies
   the public key to the clipboard. The include comes first, so the managed
   block wins over any older block with the same name, and pasting again picks
   up a new address or host key. `100.64.x.y` repeats in every tailnet, so the
   strict pin also refuses a Machine reached on the wrong tailnet; the shared
   `~/.ssh/known_hosts` is never touched.
2. **Paste the public key.** `POST /api/setup/ssh/keys` accepts exactly one
   `ssh-ed25519`, `ecdsa-sha2-*` or `ssh-rsa` line that `ssh-keygen -l`
   accepts, refuses private key material, deduplicates by fingerprint and
   appends it to the workspace user's own `~/.ssh/authorized_keys` (directory
   0700, file 0600, atomic replace, symlinks refused).
3. **Connect** with `ssh <label>` or pick the host in Codex or Claude Code;
   the step shows the Machine fingerprint to compare.

Both write routes pass the shared mutation trust gate, like Chat. Keys added
here carry the comment prefix `lazurio-launchpad`; only those can be removed
from the page (`POST /api/setup/ssh/keys/remove`), so the recovery keys
Machines provisioned, whose presence every Machine readback proves, stay out
of reach of a click. Each add and remove first appends one line with the
time, action, key type and fingerprint to
`$LAZURIO_LAUNCHPAD_STATE_ROOT/runtime/audit/ssh-access.jsonl` (no key
material); if that line cannot be written, nothing changes, and a change that
fails afterwards is appended as `"result": "failed"`. An existing `~/.ssh` is
tightened to 0700 before any write. This adds no new boundary: the user can edit the same
file from a shell on the Machine. Headscale ACLs still decide which tailnet
nodes may reach port 22.

Hosted module links use the same machine origin as Launchpad. A module must
serve its assigned path; there is no fallback to per-module container hosts.
The lifecycle configuration fingerprint includes the machine-path routing
contract so a server using the previous layout is not silently reused.
