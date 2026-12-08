# Vytvoření vlastního Personalspace GEN3

Personalspace je integrální privátní vrstva Lazurio. Lazurio je
veřejný direct-pull framework a není GitHub template; pro osobní repo je
připravená veřejná GitHub template
[`Lazurio/PersonalspaceTemplate_GEN3`](https://github.com/Lazurio/PersonalspaceTemplate_GEN3).
Root příkaz její `public` visibility a `isTemplate=true` živě ověřuje a při
jakémkoli driftu fail-closed nic nevytvoří.

Výstupem jsou dva samostatné private repozitáře na osobním GitHub účtu:

```text
<login>/<login>_GEN3
<login>/<login>-gbrain
```

První je katalog a privacy kontrakt Personalspace, druhý drží pouze soukromou
Markdown paměť. Software se instaluje z veřejného `garrytan/gbrain`.

Má-li vlastník Buddyho, přibude třetí private repo:

```text
<login>/<login>-buddy
```

Je to secret-free profil Buddyho GEN3 se `SOUL.md`, nikoli runtime backup.
Buddy GEN3 (Hermes Agent) byl odstraněn 2026-12-08; Buddy, kterého Lazurio dodává, je Buddy GEN4
v Lazurio Platform a běží v Osobním Prostředí svého uživatele (decision 0210,
[manuál Buddyho](buddy.md)). Tento root příkaz Buddy repo nevytváří.

## Na hostované osobní Mašině

Osobní Mašina uživatele (`LAZURIO_HOSTED_SCOPE=personal`) dostane nainstalované
Lazurio bez Personalspace: jeho privátní repo leží na osobním GitHub účtu
ownera a nikdo jiný ho vytvořit ani naklonovat nesmí (decision 0091). Dokud
chybí, Launchpad běží a v osobním scope ukazuje výzvu „Personalspace na této
Mašině ještě není nastavený" s přesnou cílovou složkou
`<Lazurio Root>/personalspace/<login>_GEN3` (název je
`LAZURIO_HOSTED_PERSONALSPACE`). Owner si tam svůj existující
`<login>/<login>_GEN3` naklonuje sám, třeba přes Chat (T3 Code) na téže
Mašině, případně ho nejdřív vytvoří postupem níže. Launchpad složku převezme
při dalším 15s refreshi bez restartu; složka, která existuje, ale není validním
Personalspace, nebo cizí složka v `personalspace/` (i vedle validního
Personalspace) start Launchpadu dál odmítne; chyba jednotlivé osobní aplikace
(např. kolize portu) ho nezastaví, jen se nahlásí. Kontrakt drží `launchpad/README.md`, sekce „Osobní hosted scope".

## Self-service

V kořeni Lazurio spusť read-only preflight:

```text
gh auth status
bun run personalspace:create -- --display-name "<jméno>"
```

Preflight musí potvrdit `visibility=public` a `isTemplate=true`; jinak skončí
chybou před jakýmkoli zápisem.

Po kontrole proveď vytvoření a instalaci:

```text
bun run personalspace:create -- --display-name "<jméno>" --apply --install-gbrain
```

Stejný příkaz funguje v macOS/Linux shellu i Windows PowerShellu; implementace
nepoužívá shell interpolation ani platformní path separátory.

Bootstrap živě ověří:

- přihlášený GitHub login;
- public + template stav upstreamu;
- private visibility owner a gbrain repa;
- přesný remote a mount `personalspace/<login>_GEN3`;
- rootový i lokální `.gitignore`;
- nepřítomnost `.gitmodules` a gitlinků;
- manifest bez povinného Buddyho;
- oddělení veřejného gbrain software od private Markdown dat;
- že nepublikovaný `--with-buddy` adapter je odmítnut jako neznámý argument.

`--install-gbrain` instaluje pouze CLI. Gbrain inicializace, API/embedding
provider a search režim mají privacy i nákladový dopad, proto zůstávají
vědomým rozhodnutím vlastníka. Navazující přesný postup je v
`personalspace/<login>_GEN3/manual/bootstrap-personalspace.md` a aktuálním
upstream
[`INSTALL_FOR_AGENTS.md`](https://github.com/garrytan/gbrain/blob/master/INSTALL_FOR_AGENTS.md).

Pro Personalspace bez Buddyho může být tato lokální aktivace záměrná. Parser
odmítá samotný `--with-buddy` a třetí repo nevytváří. Blok `buddy` podle
decision 0210 deklaruje `buddy.runtime.deployment_target:
owner-personal-environment` a nenese `buddy.runtime.github_repo` ani
`buddy.runtime.local_execution`; jiný cíl nebo tato pole failují stejně jako
v šabloně Personalspace. Blok `buddy.hermes` je pozůstatek Buddyho GEN3: root
ho přijme a nic z něj nečte ani nekontroluje.

Doctor odděluje strukturální platnost od rollout stavu. Dosavadní hostovaný
blok (`owner-dedicated-personalspace-vps`, `local_execution: forbidden`
a známý `runtime.github_repo`) zůstává do migrace své instalace validní
a Doctor ho hlásí jako deprecation warning odkazující na decision 0210;
neúplný hostovaný blok nebo neznámý runtime source dál failují.
`buddy.slug` je stabilní osobní identita a nemusí kopírovat technický název
private profile repozitáře. Buddy bere gbrain z forku `Lazurio/gbrain`;
přímý upstream gbrainu je u Personalspace s Buddym jen warning.

## Když owner repo už existuje

Root příkaz jej automaticky nebootstrapuje: kanonický název sám o sobě
nedokazuje původ repa a není oprávněním ke spuštění jeho kódu.

Nová instance musí mít marker `personalspace.template.json` s verzí
`humanandmachines.personalspace-template.v1`. Zkontroluj marker a bootstrap
skripty proti aktuálnímu template, spusť jeho `bun run check` a až potom
pokračuj uvnitř owner checkoutu podle jeho manuálu.

Repo bez markeru je legacy instance. Nematerializuj mu nové hodnoty tichým
defaultem; použij
[`manual/migrate-personalspace-custody-v1.md`](migrate-personalspace-custody-v1.md).

## Publikace

Bootstrap záměrně necommitne ani nepushne lokální konfiguraci za vlastníka.
Po kontrole následuj kroky vypsané v terminálu. Personalspace super-repo,
gbrain data repo a případný Buddy profile repo publikuj samostatně; každý má
vlastní historii a access.

## Ověření a recovery

Uvnitř owner checkoutu:

```text
bun run doctor
```

V rootu:

```text
bun run doctor
```

U Personalspace bez Buddyho po owner-gated lokální aktivaci gbrainu ověř také:

```text
gbrain doctor --json
```

`Personalspace Doctor PASS` používá přihlášené `gh` a živě ověřuje skutečnou
GitHub visibility owner, gbrain a volitelného Buddy repa. Nestačí deklarace
`private` v manifestu: public, internal, nedostupné nebo neověřitelné repo je
hard failure. Samotná dostupnost gbrain CLI ještě neznamená aktivovaný brain.

U Personalspace s Buddym ověřuje gbrain a MCP Osobní Prostředí, ve kterém
Buddy běží (decision 0210); dosavadní hostované instalace se do své migrace
řídí pravidly svého hostu. Hranici drží [manuál Buddyho](buddy.md).

Pokud gate selže, neopravuj ho přidáním submodulu ani zveřejněním repa. Oprav
remote/visibility/mount podle diagnostiky nebo smaž pouze necommitnutý lokální
checkout a zopakuj clone. Pokud vzdálené owner repo vzniklo, ale bootstrap se
nedokončil, další rootový apply se bezpečně zastaví; použij kontrolovaný resume
postup výše. GitHub private repo nemaž jako recovery krok bez výslovného
rozhodnutí vlastníka.
