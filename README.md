# Lazurio

> [!WARNING]
> **Tento repozitář je od 1. ledna 2027 uzavřený.** Lazurio GEN3 dál nevyvíjíme
> ani neudržujeme. Nové verze ani opravy nevyjdou a issues ani pull requesty tu
> nepřijímáme. Obsah zůstává veřejně ke čtení jako archiv.
>
> Lazurio pokračuje v repozitáři
> [Lazurio/LazurioPlatform](https://github.com/Lazurio/LazurioPlatform).
>
> *This repository is closed as of January 1, 2027. Lazurio GEN3 is no longer
> developed or maintained. Lazurio continues in
> [Lazurio/LazurioPlatform](https://github.com/Lazurio/LazurioPlatform).*

Text níže popisuje GEN3 v podobě, v jaké skončila.

[![Testy](https://github.com/HumanAndMachines/Lazurio/actions/workflows/checks.yml/badge.svg?branch=main&event=push)](https://github.com/HumanAndMachines/Lazurio/actions/workflows/checks.yml)

**Lazurio je lokální pracovní systém, ve kterém uživatelé a AI spolupracují na
firmách, projektech i osobní agendě — s jasným kontextem, oddělenými přístupy
a vědomou kontrolou nad tím, co se zveřejní.**

Z jednoho počítače pomáhá dlouhodobě spravovat více firem, projektů, aplikací
a osobních podkladů, aniž by se jejich repozitáře, data nebo oprávnění slily
dohromady. Grafický rozcestník ukazuje dostupné aplikace a rozpracovanou práci;
příkazové nástroje, diagnostika a Git udržují stav a dohledatelnou historii.

Každý úkol začíná jednoznačným kontextem: pro koho se pracuje, které firmy nebo
projektu se týká, jaká data smí AI nástroj použít a kdo může výsledek schválit
nebo zveřejnit. Výsledek zůstává editovatelný a kontrolovatelný, dokud jej
oprávněný uživatel nebo AI spolupracovník vědomě neposune dál.

Lazurio není nový AI model ani společné cloudové úložiště všech dat. Je to
koordinační vrstva, která propojuje uživatele, AI nástroje, repozitáře a aplikace
pod jednou sadou srozumitelných pravidel.

Projekt je určený technickým zakladatelům, vývojářům a týmům, které chtějí
dlouhodobě spolupracovat s AI pomocí srozumitelných postupů, skutečných
oprávnění v používaných službách a výsledků, které lze před zveřejněním
zkontrolovat a upravit — ne pomocí neviditelné agentní magie.

## Společný slovník Lazuria

Lazurio používá malý počet záměrně přesných pojmů pro role, pracovní prostory
a rozhodování. Nejsou to jen interní názvy. **Společný slovník je součástí
fungování Lazuria:** zajišťuje, aby uživatelé i AI nástroje stejně rozuměli tomu,
pro koho se pracuje, kdo má jaká oprávnění, kde končí hranice dat a kdy je
výsledek jen připravený ke kontrole, nebo už skutečně publikovaný.

Bez společných definic mohou běžná slova jako „agent“, „uživatel“, „vlastník“
nebo „schválení“ znamenat pro každého něco jiného. Od tohoto místa proto README
používá následující pojmy s jejich přesným významem.

### Uživatelé a agentní role

| Pojem | Co znamená běžnou řečí |
| --- | --- |
| **Uživatel** | Člověk, pro kterého a se kterým Agenti pracují. Ovládá Environment, a tím i Agenty, které v něm spouští: Agent pracuje pro něj, vychází z jeho oprávnění a poslední slovo má uživatel. Starší záznamy mu říkají Operátor; není to role User v Organizaci. |
| **Kolega** | Uživatel v Organizaci zapojený do práce podle svých firemních rolí a oprávnění. |
| **Prostředí Henry** | Pracovní Prostředí Organizace, které pracuje samo přes boty Lazurio MausBotu pod účtem své persony; odpovídá za něj jmenovaný uživatel. Není to další člověk ani seat. |
| **Task Agent (hovorově Agent)** | Dočasná relace AI nástroje, která pro svého uživatele řeší konkrétní úkol. Sama nevlastní žádná oprávnění. |
| **Buddy** | Osobní AI zástupce právě jednoho uživatele. Jedná v mezích jeho oprávnění a trvalých, ohraničených a odvolatelných mandátů. |

### Prostory a práce

| Pojem | Co znamená běžnou řečí |
| --- | --- |
| **Mašina** | Fyzické zařízení, virtuální server nebo providerem izolovaný hostovaný pracovní prostor, který tvoří jednu sdílenou runtime, bezpečnostní a recovery hranici se známým Ownerem. Není to typ hardwaru ani nový IAM objekt. |
| **Organizace** | Jedna firma, její GitHub organizace a samostatná hranice repozitářů, dat a přístupů. |
| **Personalspace** | Soukromý prostor jednoho uživatele a jeho případného Buddyho. S firemní Organizací se automaticky nesdílí. |
| **Root** | Kořenová složka pracovního prostředí, která zastřešuje Lazurio, dostupné Organizace a případný Personalspace. |
| **Pull request a Publikace** | Pull request je vratný a editovatelný výsledek práce agenta. Publikace jej zviditelní navenek nebo z něj udělá obtížně vratnou změnu a vyžaduje vědomé rozhodnutí oprávněného uživatele. |

Tento zkrácený slovník stačí pro čtení README. Úplný model spolupráce drží
[pravidla pro Agenty](AGENTS.md#jak-se-tu-pracuje) a cílové
vztahy mezi rolemi, prostory a runtime popisuje [architektura](ARCHITECTURE.md).

## Proč Lazurio vzniká

Běžné agentní nástroje umějí dobře vykonat jednotlivý úkol. Hůř se v nich ale
udržuje dlouhodobý kontext: komu Agent slouží, ve které firmě právě pracuje,
kam patří výsledek, co smí být sdílené a kdo může změnu publikovat.

Lazurio nad tím staví malý počet pevných pravidel:

- **jedna Mašina je jeden deklarovaný společný rozsah dopadu** se známým Ownerem;
- **GitHub je autorita pracovních přístupů** — Lazurio nevytváří paralelní
  systém oprávnění;
- **každá Organizace je samostatná hranice** a samostatný Git repozitář;
- **Personalspace je privátní** a nikdy se automaticky nesdílí s Organizací;
- **Agent pracuje pro svého uživatele** a odevzdává editovatelný pull request;
- **publikace zůstává vědomým rozhodnutím oprávněného uživatele**.

Výsledkem má být pracovní prostředí, ve kterém uživatelé i agenti používají
stejnou organizační strukturu, stejné zdroje pravdy a stejné kontrolovatelné
procesy.

## Jak Lazurio zapadá dohromady

### Dnešní vývojový tok

```text
Git repozitář Lazurio
        │
        ├── Lazurio CLI v0 a sdílené Core
        ├── Launchpad, Guide, Doctor a manuály
        ├── lokálně připojené Organizace
        └── lokálně připojený Personalspace
```

Toto je dnešní podporovaný **Source Root**: důvěryhodný Git checkout Lazuria
přímo v home je současně pracovní Root. Některé existující instalace ještě
nesou historický název složky, například `<home>/Conglomerate`; do řízené
migrace jej není potřeba ručně přejmenovávat. Příkazy se spouštějí přes Bun;
primární checkout lze také zpřístupnit jako uživatelský příkaz `lazurio` v
`PATH`. Opakovaný `lazurio install` tento profil nesmí označit za rozbitý ani
jej bez explicitní volby migrovat.

### Cíl: Lazurio Folder, ne Managed Root

Dříve plánovaný Managed Root (generovaný non-Git Root s package-managed
`lazurio`) se podle decision 0164 nestaví. Instalace Root Repa přejdou
jednosměrně, bez rollbacku, do Lazurio Folderu, který spravuje
[LazurioPlatform](https://github.com/Lazurio/LazurioPlatform); migraci a její
manuály připravuje LazurioPlatform (issue #50). Do své migrace funguje Source
Root beze změny.

Cílově CLI/Core vlastní stavová pravidla, instalaci, validaci, lifecycle a
výsledný report. Dnešní Launchpad vedle grafického UI ještě přímo řídí start,
stop a obnovu lokálních modulových procesů; tato odpovědnost se postupně skládá
do společného Core. Produktová hranice se nemění: **Launchpad je klient
společného kontraktu**, ne druhý nezávislý runtime engine. Lazurio Dashboard je
samostatný povrch pro administraci Organizací a vstup do produkčních aplikací;
Launchpad ho nenahrazuje.

## Hlavní části systému

| Část | Úloha |
| --- | --- |
| **Lazurio CLI/Core** | Headless kontrakt pro kontext, diagnostiku, synchronizaci, instalaci a reportování. Současné CLI v0 je interní a nestabilní. |
| **Launchpad** | Grafický povrch pro Přispěvatele modulů nad stejnými pravidly: objevuje Organizace a moduly, spouští vývojové aplikace a ukazuje jejich stav. |
| **Guide** | Netechnický průvodce spoluprací uživatelů, agentů a digitálních kanceláří. |
| **Personalspace** | Privátní prostor právě jednoho vlastníka a jeho případného Buddyho; neleží uvnitř firemní Organizace. |
| **Organizace** | Jedna firma, jedna GitHub Organization, jeden samostatný super-repozitář a jedna access hranice. |
| **Workspace moduly** | Samostatné repozitáře pro každodenní práci uvnitř Organizace; Teamy jsou nad nimi logické N:M seskupení. |
| **Productionspace** | Org-level repozitáře s vlastním release a provozním modelem, které Launchpad standardně ukazuje read-only. |
| **Resident** | Dlouhodobá instalace Lazuria na Mašině, například na Prostředí na serveru. |
| **Task Agent** | Dočasná relace AI nástroje pro konkrétní úkol; sama nevlastní žádná oprávnění. |

Podrobný cílový model vysvětluje [ARCHITECTURE.md](ARCHITECTURE.md) a fyzické
rozložení repozitářů [MAP.md](MAP.md).

## Co funguje dnes a co je cílový stav

| Oblast | Stav |
| --- | --- |
| Source checkout a Bun workflow | **Funguje dnes.** Obsahuje Launchpad, Guide, CLI v0, Doctory, manuály, šablony a build kontrakty. |
| Launchpad | **Funguje dnes.** Slouží Přispěvatelům modulů a dynamicky objevuje lokálně připojené Organizace. |
| Lazurio CLI v0 | **Experimentální.** Umí omezený kontext, Doctor, synchronizaci, instalaci desktopového launcheru a scoped search. Primární checkout lze přes Bun zpřístupnit jako uživatelský příkaz `lazurio`; nejde ještě o stabilní distribuční balíček ani veřejné API. |
| Resident artefakty | **První funkční řez.** Deterministický build a lifecycle dnes pokrývají vybrané profily a platformy; nejde ještě o obecný onboarding každého uživatele. |
| Source Root | **Podporovaný dnešní profil.** Ověřený Lazurio Git checkout přímo v home je pracovní Root a smí do migrace zachovat existující název složky; žádná automatická migrace se nyní neprovádí. |
| Lazurio Folder (LazurioPlatform) | **Cílový stav podle decision 0164.** Instalace Root Repa do něj přejdou jednosměrně; Managed Root se nestaví. První instalaci má obsloužit skript z `https://lazurio.ai/install`, který ještě není nasazený; migraci připravuje LazurioPlatform (issue #50). |
| Lazurio Dashboard | **Samostatně vyvíjený povrch.** Není součástí tohoto root repozitáře ani runtime autoritou Launchpadu. |

## Rychlý start pro vývojáře

Aktuální podporovaná vývojová cesta vede přes source checkout. Potřebuješ
[Git](https://git-scm.com/) a [Bun](https://bun.sh/). Dokud package installer
není vydaný, nevytvářej ručně neúplný `~/Lazurio` jen kvůli cílové cestě:

```sh
git clone https://github.com/HumanAndMachines/Lazurio.git
cd Lazurio

# Bezpečná projekce lokálního kontextu
bun run lazurio -- context --json

# Diagnostika checkoutu a připojených částí
bun run lazurio -- doctor

# Spuštění Launchpadu v prohlížeči
bun run launchpad
```

Na dnešní Mašině pracuj přímo v podporovaném Source Rootu a drž jeho primary
checkout na `main`. Managed profil se podle decision 0164 nestaví; strom
`<home>/Lazurio/development/Lazurio` proto nevytvářej.

Stejný primární checkout můžeš bezpečně a opakovaně zpřístupnit v `PATH`:

```sh
bun run lazurio -- cli install
lazurio cli status
```

Čerstvý checkout nemusí mít připojenou žádnou Organizaci ani Personalspace.
To je platný stav: Launchpad je objevuje až z lokálních, Gitignored mountů a
jejich manifestů. Varování Doctoru proto vždy čti podle uvedeného vlastníka a
dalšího kroku; neopravuj je plošným kopírováním dat do root repozitáře.

Na macOS a Windows lze z **primárního checkoutu** nainstalovat uživatelský
desktopový launcher:

```sh
bun run lazurio -- launchpad install
```

Tento příkaz sám CLI do `PATH` neregistruje, nemění Git checkout a na Linuxu
zatím desktopový instalační slice nepodporuje. Detaily drží
[dokumentace CLI](lazurio/README.md#instalace-launchpadu).

Po registraci CLI je stejná operace dostupná jako `lazurio launchpad install`.

### Kontrola změn

```sh
bun run check
bun run doctor
```

`check` ověřuje sdílené kontrakty a testy; `doctor` posuzuje konkrétní lokální
instalaci a může správně hlásit stav připojených Organizací nebo aplikací.

## Postupná instalace

Cílem je jedno package-managed `lazurio` CLI pro macOS, Linux a Windows.
Instalace má být bezpečně opakovatelná i po částečném selhání nebo aktualizaci
instalátoru a má končit pravdivým reportem současného stavu:

```text
inspect → reconcile → final inspect → report
```

Jednotlivé komponenty mají být idempotentní a crash-safe. Lazurio nemá
udržovat druhý globální rollback systém ani skrytý paralelní stav; riskantní
změny zůstávají explicitní a migrace dnešního Gitového Rootu bude samostatná,
silně hlídaná operace s inventurou a obnovitelným rollbackem.

Dnešní `lazurio cli install` pouze zpřístupní CLI z tohoto checkoutu. První
read-only podoba opakovatelného příkazu už umí podat český, anglický nebo JSON
report bez změny mašiny:

```sh
lazurio install
lazurio install --language en
lazurio install --json
```

Fresh target odvozuje vždy jako `<home>/Lazurio`; root picker ani
`--root` nepřijímá. Když příkaz běží z ověřeného existujícího Source Rootu
přímo v home, inspectuje tento Root bez vytvoření druhého locatoru. Kontroluje
platformu, exact Bun a jeho příkaz v `PATH`, Git a GitHub CLI v `PATH`,
přihlášení i tvar rozpoznaného Rootu.
Chybějící součásti zatím pouze pojmenuje; nic neinstaluje a dnešní Source Root
nepřesouvá. Managed Root se podle decision 0164 nestaví; cílem je Lazurio
Folder spravovaný LazurioPlatform. Aktuální build rezidentních artefaktů popisuje
[distribution/README.md](distribution/README.md) a profily
[manual/lazurio-resident-profiles.md](manual/lazurio-resident-profiles.md).

## Bezpečnost a soukromí

- **GitHub oprávnění rozhodují.** Textový název role ani lokální adresář
  nevytvářejí přístup. Chybějící checkout také neznamená, že přístup neexistuje;
  bez živého provider readbacku je stav pouze neověřený.
- **Organizace se nemíchají.** Secrets, zákaznická data, firemní strategie ani
  osobní overlaye se mezi nimi nekopírují. Sdílet lze jen obecné patterny,
  anonymizované šablony a public-safe software.
- **Personalspace je intimní hranice.** Patří jednomu vlastníkovi a jeho
  případnému Buddymu. Cizí Personalspace se nemountuje ani neprohledává.
- **Secrets nepatří do Gitu ani chatu.** Do repozitáře smějí pouze standardní
  cesty, názvy proměnných a metadata-only ověření — nikdy tokeny, hesla,
  OAuth soubory nebo obsah soukromé paměti.
- **Mašina je bezpečnostní jednotka.** Pokud mají dva runtime procesy
  root-equivalent přístup na stejné Mašině, běžný adresář nebo Unix user z nich
  nedělá dvě nezávislé trust domény. Hosted Team Workspace se počítá jako
  Mašina pouze jako celý podporovaný infrastrukturní obal; root Organization
  Hostu zůstává vyšší doménou kompromitace a obnovy.

Podrobnosti najdeš v [architektuře](ARCHITECTURE.md#1-jedna-mašina-je-jedna-bezpečnostní-hranice),
[pravidlech pro Agenty](AGENTS.md#hranice) a
[standardu lokálního držení secrets](manual/security/local-secret-custody.md).
Bezpečnostní problém nepublikuj do veřejného issue spolu s citlivými daty;
nejdřív odstraň secrets a zákaznický či osobní obsah z reprodukce.

## Orientace v repozitáři

| Cesta | Co v ní hledat |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Cílový systémový model, pojmy a trust hranice. |
| [MAP.md](MAP.md) | Lidská mapa fyzického rootu a jednotlivých scope. |
| [manual/lazurio-root-for-agents.md](manual/lazurio-root-for-agents.md) | Stručný postup pro Agenty: dnešní Source Root, CLI provenance a bezpečná údržba; Managed Root nahradila decision 0164. |
| [lazurio/](lazurio/README.md) | Aktuální interní CLI v0 a jeho bezpečnostní kontrakty. |
| [launchpad/](launchpad/README.md) | Launchpad pro Přispěvatele modulů, discovery, runtime a UI kontrakty. |
| [distribution/](distribution/README.md) | Deterministický build non-Git Resident rootů, updater a rollback. |
| [guide/](guide/README.md) | Netechnický onboarding do digitální kanceláře a spolupráce s AI. |
| [manual/](manual/README.md) | Provozní a maintenance dokumentace Lazurio rootu. |
| [templates/](templates/README.md) | Sdílené public-safe šablony. |
| [organizations/](organizations/README.md) | Pravidla mountpointu oddělených Organization repozitářů. |
| [personalspace/](personalspace/README.md) | Privacy, custody a lokální mount osobního prostoru. |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Scope změn, kvalita PR, testy a review workflow. |

## Jak přispět

Lazurio má zůstat sdíleným a fork-friendly frameworkem. Do tohoto repozitáře
patří obecná oprava nebo funkce použitelná napříč instalacemi; pravidlo,
workflow, vzhled nebo data jedné firmy patří do její Organizace.

1. U chyby přilož malou, anonymizovanou reprodukci. Větší funkci nejdřív
   prober v [GitHub issue](https://github.com/HumanAndMachines/Lazurio/issues).
2. Před změnou si přečti [CONTRIBUTING.md](CONTRIBUTING.md) a pravidla scope
   v [AGENTS.md](AGENTS.md).
3. Pracuj v samostatné větvi nebo worktree, drž změnu úzce zaměřenou a přidej
   odpovídající test nebo ověření.
4. Před pull requestem spusť `bun run check`; u změn konfigurace nebo runtime
   také `bun run doctor`.
5. Do issue, commitu ani PR nikdy nevkládej secrets, osobní data nebo interní
   obsah některé Organizace.

## Licence

Exact stav tohoto repozitáře se řídí souborem [LICENSE.md](LICENSE.md), který
dnes používá **FSL-1.1-Apache-2.0**. Jde o source-available licenci s budoucím
přechodem jednotlivých verzí na Apache 2.0; není to zatím finální OSS licenční
režim, který má Lazurio nabídnout komunitě.

Volba a publikace navazující OSS licence je samostatné explicitní rozhodnutí
vlastníků projektu. Dokud není nová licence skutečně publikovaná, nelze ji z plánů ani
záměru projektu domýšlet a platí přesné znění aktuálního `LICENSE.md`.
