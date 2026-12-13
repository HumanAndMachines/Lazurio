# Organization install for Agents

This procedure adds an already active GitHub Organization, to which the signed-in
user has read access, into an existing Lazurio Root. It is the same for a public
reference, a private client, and your own Organization; the CLI has no
name-based exception.

## Recovering a converted root

For each Core installation or recovery of a converted binding, take the full
repository name and both GitHub IDs from the approved migration record. Keep
that record available independently of the original folder. Looking up the
expected values in the repository being checked would also accept a replacement
with the same name.

```sh
lazurio organization install <login> --root-repository <login>/<login>_GEN4 --organization-id <organization-id> --repository-id <repository-id> --json
```

Keep the applicable `--role` option. All three values apply to this invocation
only. Core verifies the Organization and the single specified repository on
GitHub, checks the canonical manifests and verifies the live identity again
before saving. Recovery stops if the root is unavailable, the identity differs
or the converted root still contains the legacy projection. The command leaves
an existing folder with a different origin untouched.

On failure, stop. Never retry without the options. A rollback requires the
approved rollback procedure, the original name and the original IDs. Ordinary
discovery by declaration remains available without the three options for
unconverted bindings and approved read exceptions. The short procedure below
is restricted to those cases.

## Short prompt for a new Builder Machine

The following block is user-facing input for Codex or another Task Agent. Before
pasting it, replace `<github-organization>` with the exact GitHub login of the
Organization. The full security and diagnostic contract remains in the
subsequent chapters of this runbook; the short prompt neither replaces nor
extends it.

<!-- lazurio-guide:organization-install-short:start -->
> Prepare this Machine for a Module Contributor's work in the GitHub
> Organization `<github-organization>`. First, using read-only checks, verify
> the platform, the current account, the Git state, and live permissions.
> For a converted binding, skip the rest of this short prompt and follow
> the converted root recovery procedure using the full repository name and
> both IDs from the approved record. A read exception alone does not grant
> write access.
> Before this Machine is installed, the Organization Owner must install the
> GitHub App **Lazurio for GitHub** for **All repositories** and complete the
> one-time activation; as a Module Contributor, do not repeat their `admin:org`
> check and do not infer the App state from its unavailability.
> Before the first Module Contributor installation, the Organization Owner must
> also set base repository permission `none`, verify the Team `builders` and its
> active members, grant that Team `WRITE` on the canonical root and every active
> non-restricted repo, and grant Module Contributors no access to `infra` or any
> other restricted repo. If live read-back cannot prove that state, do not begin
> the installation; return the exact missing member, Team, or repository grant
> to the Organization Owner.
>
> You have my explicit permission to install any missing Git, GitHub CLI,
> Node.js LTS, Codex CLI, and the exactly versioned Bun from their official
> sources, use a supported standard OS package manager and standard OS
> elevation for that purpose, and autonomously change both the User and
> Machine/system-wide `PATH` to the smallest extent required for them to work.
> Add only the actual canonical installation directories, preserve every other
> valid entry, and remove only a demonstrably invalid or shadowing entry for
> the same tool. Do not bypass UAC, device-management policy, or the Machine's
> security protections. Do not upgrade other tools or already compatible
> versions without further consent. Install Codex CLI using the official OpenAI standalone
> installer for this platform as described in “Codex CLI:
> installation and updates”; preserve compatible Homebrew, npm, or WinGet installations.
>
> Complete the installation end to end yourself through your background tools.
> Do not ask me to open Terminal or PowerShell, copy or run commands, or read
> console output; no console window may be part of the user-facing flow. If the
> operating system requires a password, UAC, or another native consent, open
> only the relevant system dialog and explain clearly what I am approving. If
> the current agent environment cannot run a required command without showing
> a console, fail closed with the exact blocker instead of shifting shell work
> to the user.
>
> If no usable SSH key exists for the GitHub account just verified, you have
> permission to create a new ed25519 key on this Machine, upload only its
> public part via the GitHub CLI, and store the private key only in this
> Machine's standard SSH custody. Start the GitHub login exactly once via
> `gh auth login --hostname github.com --git-protocol ssh --web` without
> `--clipboard`; keep the process alive, print the one-time user verification
> (device) code and `https://github.com/login/device` only into this current
> private chat, and let me complete the single personal step in the freshly
> opened GitHub page. Do not copy the code to the clipboard or place it in an
> issue, repository, or durable diagnostic log. Never print the internal OAuth
> `device_code`, access token, or private key.
>
> On Windows, after each authorized WinGet installation, refresh `PATH` only
> for the current installation process from fresh Machine + User values
> according to this runbook so that the current operation can finish safely.
> Then write the exact resume point into the chat and, when the agent
> environment can do so safely, fully relaunch Codex yourself and continue in
> this thread. Otherwise ask me only to close and reopen Codex in its graphical
> interface, never to work in PowerShell. Prove the
> finished state only from the relaunched Codex and its new clean process; a
> new terminal opened from the old Codex is not enough. Use a Windows restart
> only as a fallback. Then verify the correct GitHub account,
> `git_protocol=ssh`, and an exact `git ls-remote` of the root repo
> `<github-organization>/<github-organization>_GEN3`.
>
> Run convergently `lazurio install --json`,
> `lazurio doctor --tool-updates --json`,
> `lazurio organization install <github-organization> --role module-contributor --json`
> and the final
> `lazurio doctor`; resolve all safely fixable required findings within this
> mandate and repeat the checks. Do not change access, secrets, or foreign
> Organizations. The active scope is determined by the
> versioned Organization manifest. When my instructions or the evidence handed to you
> diverge from it, do not silently overwrite or skip anything: show me the
> exact discrepancy and request my decision on the proposed change. Finally,
> start the Launchpad through the same supported path, verify the health of the
> active applications, and hand over the `runtime ready` / `editing ready` /
> `publishing ready` matrix. Never present `READ` as the `WRITE` a Module
> Contributor needs; name any access blocker by the exact account, Team, and
> repository for the Organization Owner.
<!-- lazurio-guide:organization-install-short:end -->

### Optional mandate for upgrades; filing Issues

The default prompt above is a complete end-to-end mandate for missing required
tools: it explicitly includes a supported standard OS package manager,
standard elevation, and the necessary change to both the User and
Machine/system-wide `PATH`. It does not authorize upgrades of already
compatible tools or migration between package managers. Those separate
effects can be consciously authorized for the current installation session
with the following additions; this is neither a new installation profile nor
a permanent Lazurio setting. Filing a general reproduced defect as a GitHub
Issue needs no separate consent: it is a standing mandate of the Agent
(decision 0163), and the addition below only names the target repository.

Add only the paragraphs whose impact the user actually approves:

> Update existing Git, GitHub CLI, and Codex CLI to the
> current official stable versions, and Node.js to the current supported LTS.
> Always set Bun to the exact stable version declared by the current clean
> Lazurio `lazurio/package.json#packageManager`, even when upstream offers a
> newer release. Install and update Codex CLI using the official OpenAI standalone
> installer. If I explicitly request a change of installation method, you may migrate an existing
> Homebrew/npm/WinGet installation to standalone: first verify the new
> installation, then remove only the previous Codex CLI package and preserve
> settings, authentication, and history.
> Do not use preview, beta, nightly, or canary versions. Resolve
> every safely fixable required Install Core and Doctor finding within this
> mandate and repeat the checks; do not stop after merely reporting it.
>
> If you reproduce a general Lazurio problem during installation, you have my
> permission—after checking open and closed duplicates and sanitizing the
> evidence—to create or extend a GitHub Issue in
> `<installation-issue-repository>` and include its URL in the handoff. Do not
> publish secrets, Personalspace, the local username, or Organization-specific
> data. Do not close or prioritize the issue, and do not assign it except to
> escalate a missing right as `manual/github-issues.md` describes.

`<installation-issue-repository>` must be the exact owning repo, not a generic
name. For the installer, CLI, Doctor, Launchpad, and shared manual, that is
currently `HumanAndMachines/Lazurio`; an Organization-specific finding does
not belong there. Follow the publication and sanitization process in
[`manual/github-issues.md`](github-issues.md).

This additional mandate does not authorize a merge, release, source push,
GitHub membership or Team changes, or GitHub App installation outside the
explicitly named Organization.

## What turns a GitHub Organization into a Lazurio Organization

The first constitutive step is installing the official GitHub App **Lazurio
for GitHub** into the target GitHub Organization. For regular onboarding, the
Organization Owner selects **All repositories** in the GitHub installer. This
creates the provider-side binding of the Organization to Lazurio, and future
repositories do not end up in a hidden partial-access state. As long as the
App is missing, the Organization Owner's read-only check returns
`github_app_installation_required` and remote activation must not proceed.

`All repositories` is the canonical onboarding standard, not a second Lazurio
ACL. GitHub remains the sole authority for access. A deliberately restricted
**Only select repositories** installation is a supported scoped exception; it
must include the canonical Organization root and all repositories that Lazurio
is actually meant to serve, and its partial access must never be presented as
the full Organization scope.

### Design System: Read for every Organization Member

Every active Organization Member, including accounts used by Automated
Environments, must have at least GitHub **Read** access to every Organization
and product Design System owned by that Organization. The rule must also live
in its own `AGENTS.md`; preserve the corresponding block from
`OrganizationTemplate_GEN3` when forking or synchronizing it. Organization-scoped
work must not depend only on instructions in the enclosing Lazurio root.

When creating or extracting a Design System repository, onboarding an
Organization Member, or installing an Environment, compare active GitHub
members, including automated accounts, against effective repository access.
Preserve existing stronger permissions. An Organization Admin with the
approved mandate supplies Read through existing Teams or a scoped repository
grant for accounts not covered by a Team, then verifies effective permissions
again. Without this readback, onboarding or migration is incomplete; the
handoff names the missing account, repository, and responsible Organization
Admin. Installer success alone does not prove this process gate.

Read does not imply Write, public visibility, or another Organization's access.
Do not create a second ACL or an automatic grant without a mandate. An uncreated
`planned_slot` does not authorize creating a repository; verify access when the
slot is activated.

### Access baseline before the first Builder Machine

Installing the App alone does not prove that a new Module Contributor can work
in the right repositories while remaining outside restricted scope. Before the
first Module Contributor installation, the Organization Owner completes and
read-only verifies one provider configuration:

1. The Organization base repository permission / API
   `default_repository_permission` is `none`; Organization membership alone
   grants no access to private repositories.
2. The Module Contributor role is granted on GitHub by the Team `builders` (a
   deployed identifier, decision 0234). The intended Module Contributor is an
   active Organization Member and an active Team member, not a pending
   invitation.
3. The Team `builders` has user-facing **Write** (GitHub API `push`) on the
   canonical Organization root and every active non-restricted repository
   assigned to Module Contributors by the versioned Organization manifest.
4. Neither the Team nor individual Module Contributors have a Team or direct
   grant on `infra` or any other slot with `default_access: restricted` /
   `private`. An Organization Admin's access from their GitHub role is not a
   Module Contributor grant.

GitHub offers no persistent “all future repositories except `infra`” grant.
Every new non-restricted repository therefore receives an explicit Team
`builders` `WRITE` grant in the same provisioning step that activates it in
the manifest; a restricted repository is not added. The canonical read-back
and exact commands live in
`manual/first-client-organization-rollout.md` §0a. A missing App scope, a base
permission other than `none`, inactive membership, READ instead of WRITE, or a
Module Contributor grant on a restricted repository blocks Machine
installation. The
local manifest and Lazurio installer neither repair this GitHub state nor
create a parallel ACL.

The GitHub App itself does not replace the Organization source. A usable
Lazurio Organization has all of the following at once:

1. the `Lazurio for GitHub` App installed with a verified repository scope;
2. the canonical root repo `<login>/<login>_GEN4` or `<login>/<login>_GEN3` on
   `main` with a valid Organization manifest and an immutable Forge binding.
   During ordinary discovery without an explicit binding, when both exist,
   the root is the one its own documents declare
   (`root_repository.locator` and `organization.forge_binding.locator`), GEN4
   when both do; the name suffix alone never decides (LZD-0041 G1);
3. a local mount created only by the convergent command
   `lazurio organization install`.

After installing the App, the **Organization Owner** on GitHub verifies it once
via the immutable GitHub Organization ID:

```sh
lazurio organization activate --check --github-id <immutable-id> --json
```

Only the Organization Owner-observed result `outcome: "active"`, a matching
App installation scope, and a valid root prove remote activation. The GitHub
settings page or the textual name of the Organization are not proof on their
own.

This activation is a provider-side Organization Owner gate, not a step on every
working machine. The Module Contributor does not repeat it and does not need
`admin:org`: the
installations endpoint is deliberately unobservable for them, and GitHub may
return the boundary as HTTP 403 or even a hidden 404. Such a response proves
neither a missing App nor a broken transport. The Module Contributor
materializes the already active Organization via
`lazurio organization install <github-login> --role module-contributor`. Before
cloning, this proves that the signed-in account has effective WRITE or higher
permission on every repository in the install scope of their role.

## Prerequisites

- the production or development-linked `lazurio` command is in `PATH`;
- Git, the exactly pinned Bun, a supported Node.js, and the GitHub CLI are
  available in the `PATH` of a new clean process;
- `gh auth status --hostname github.com` confirms the correct account;
- the Organization Owner has already completed the one-time activation of
  `Lazurio for GitHub`;
- the Organization Owner has already read-only verified base repository
  permission `none`, active Team `builders` membership, its `WRITE` grants on
  all active non-restricted repositories, and no Module Contributor grant on
  `infra` or any other restricted repository;
- the canonical Lazurio Root `<home>/Lazurio` has already gone through
  `lazurio install` and has a real `organizations/` folder;
- the Organization root repo `<login>/<login>_GEN4` or `<login>/<login>_GEN3`
  exists on `main`, contains a valid Forge binding, and the user can read it.
  Neither `company.gen3.json` nor a `compatibility` block is required.

The command is local-only. It never creates or changes a GitHub repo, a GitHub
App grant, Team membership, branch rules, visibility, a port, or a commit. A
separate explicit activation procedure serves to establish a remote
Organization.

The role gate takes `--role module-contributor` for a Module Contributor or
`--role module-maintainer` for a Module Maintainer. The CLI accepts the old
values `builder` and `steward` only as deprecated aliases with a warning on
stderr; the report and the manifest's `required_roles` keep carrying these
deployed values (decision 0234). The option selects the install scope, and the
gate is an install WRITE gate, not proof of the Module role: a Module
Maintainer needs `maintain` where the repository can have branch rules, and a
Module Contributor exists only where it can (decision 0232). The gate does not
read whether branch rules are available, so `access.status: "ready"` does not
prove the Module role and the handoff does not present it so. The gate decides
exactly like GitHub: the installation is ready when the signed-in account has
effective WRITE or higher on every repository in the install scope
(`GET /repos/{owner}/{repo}` → `permissions`). How that access was granted —
any Team, a direct collaborator, or an Organization role — is not examined;
Team membership, Team grants, and `teams[].forge_binding` are not conditions.
An inactive membership or a revoked grant shows up as missing effective WRITE
and the gate blocks; it also blocks on an unverifiable account, a different
root repository identity, and every failed provider observation. The scope is
the Organization root and the active ordinary slots assigned to the given
role; `planned_slot`, restricted slots for the Organization Admin only, and
slots with a malformed access declaration are deliberately not included, and
the gate performs no provider read over them. On a hosted Organization Machine
(`LAZURIO_WORKSPACE_PROFILE=hosted`) the gate covers only what the install
actually materializes for the Machine's Team (`LAZURIO_TEAM_ID`): the root,
its root slots, and the Workspace Modules whose `teams` include the Machine's
Team, including their `workspace/<module>/db`; other Teams' Modules and
productionspace do not block it. A hosted Machine installs only its own
Organization (`LAZURIO_ORGANIZATION_SLUG` = `company.slug`) and a Team the
manifest declares; an invalid configuration
(`workspace_configuration_invalid`), a foreign Organization
(`hosted_organization_mismatch`), or an undeclared Team
(`hosted_team_not_declared`) blocks the install before any repository read and
before the root is materialized, with or without `--role`.

## Toolchain gate before the Organization scope

An installed binary is not yet a ready tool. Onboarding must not proceed merely
because the installation script can run Bun via an absolute path or because the
currently running terminal inherited a temporarily extended `PATH`. Before the
Organization is materialized, a new clean process must find the commands `bun`,
`git`, `gh`, `node`, `codex`, and subsequently `lazurio`; for an SSH remote,
Git's SSH transport must also work.

The machine toolchain is owned by the top-level installation flow, not by the
Organization. The Agent first runs `lazurio install --json` and, when
troubleshooting, also `lazurio doctor --tool-updates --json`. Install Core
distinguishes a missing tool from the `*_not_on_path` state; the exact
supported Bun version continues to be owned by `package.json#packageManager`.
The supported Node range is owned solely by `tools.node.minimum` in
`lazurio/toolchain.json` (`engines.node` in `lazurio/package.json` is the
same value for npm); currently it is `>=22.12.0`. For a new
Machine, after explicit consent, use the current
[official Node.js LTS](https://nodejs.org/en/download), not a custom latest
resolver or an unknown registry package. Both Install Core and Doctor run
`node --version` and evaluate the same versioned range before Organization
materialization.

### Console-free user-facing installation

The short prompt above is deliberately end to end: the Task Agent runs the
CLI, installers, `PATH` changes, and verification through its background tools
and does not hand commands to the user for manual execution. Terminal and
PowerShell are not opened as user-facing windows. Native GitHub browser
authorization, UAC, a password, or another system consent remain valid human
steps because they approve a personal or privileged operation; the Agent
invokes them and explains them in plain language beforehand.

If a particular agent harness cannot start the required process without a
visible console, the Agent does not shift shell work to the user and does
not present the installation as complete. It returns the exact platform
blocker so the installation surface can be fixed. The Agent performs the full
Codex relaunch after a persistent `PATH` change when the harness can do so
safely; otherwise the only fallback requested from the user is to close and
reopen the Codex graphical application, never Terminal or PowerShell.

Bun is not ready merely because `bun --version` returns the exact version.
Versioned repository scripts execute package binaries through `bun x`, so both
Install Core and Doctor actually run that capability (`bun x --help`) against
the exact Bun on `PATH`. A standalone `bunx` binary is not a requirement: the
official `Oven-sh.Bun` WinGet package may not ship it on Windows, and Doctor
reports its presence only as information. A failure
(`bun_package_runner_unusable`, `platform.bun_package_runner`) carries a single
remedy — the official Bun installer pinned exactly to
`package.json#packageManager` (Windows PowerShell:
`iex "& {$(irm https://bun.com/install.ps1)} -Version <version>"`; macOS/Linux:
`curl -fsSL https://bun.com/install | bash -s "bun-v<version>"`) — and the Agent
runs it only under a scoped mandate. A package from another registry or `bunx`
from npm is not a remedy. A consumer that calls a standalone `bunx` instead of
`bun x` fixes its own versioned script in its own repository; the root gate does
not install a second binary on its behalf.

### Windows: continuing after WinGet in the same installation session

WinGet writes a new User `PATH`, but an already running PowerShell, Task Agent,
or Explorer keeps holding the old process snapshot. After an authorized
installation, the installing Agent therefore loads the current persistent
Machine and User values in the same PowerShell process and changes **only the
process `PATH`**:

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

This step writes nothing to the registry or the shell profile and does not use
a manually located versioned package directory. It allows the installation
session to continue, but it is not the final proof. After the currently active
atomic operation finishes, the Agent records the exact resume point in the
chat and the user fully closes every Codex window and starts Codex again.
Only a new clean process from the relaunched Codex may prove that the same
commands are available without this snippet. A new terminal started by the old
Codex still inherits its environment snapshot and is not sufficient. Their
actual identity and usability are subsequently verified by
`lazurio install --json` and Doctor; a mere `Get-Command` is not enough. User
sign-out or a Windows restart is only a fallback when the persistent User and
Machine values are correct but the new Codex still cannot see them.

Git, GitHub CLI, and Node.js may also be installed without admin rights on
Windows. Their locations are not restricted to an approved prefix list; the
shared contract below applies.

### Tools from PATH: compatibility before installation method

Homebrew is not a Lazurio installation dependency. First check existing commands
in the environment that actually launches Lazurio. Doctor and Install Core select
the first executable in `PATH`, run it and check the supported version. They do
not search approved installation directories or silently fall back to another
installation when the selected command fails. The absolute path is diagnostic,
not proof of package provenance or safety.

Git requires at least 2.31.0 (absolute rev-parse paths) and GitHub CLI 2.57.0
(active-account checks). Their minimums live in `lazurio/toolchain.json`
(`tools.git`, `tools.gh`), read by `lazurio/core/toolchain-lib.mjs`. The Node
minimum lives there too (`tools.node.minimum`); Bun remains exactly pinned through
`lazurio/package.json#packageManager`. Codex must report a recognizable stable
CLI version; Lazurio currently consumes no feature requiring a newer numeric
minimum. A newer upstream release is a separate advisory in
`doctor --tool-updates`, not an automatic ordinary Doctor failure.

The installation Agent preserves compatible Homebrew/npm, system installations
and version managers. It installs or repairs only missing or incompatible tools
within its mandate. It does not install Homebrew merely because the OS is macOS.
An alias available only in an interactive shell is insufficient: the command
must also work from the Lazurio process. Symlinks and shims are acceptable if they
work in the actual consumer. Version-manager configuration must not select an
incompatible tool in another working directory. Git configuration, access,
timeouts and Organization isolation remain independent controls.

On Windows, a standard npm `*.cmd` Node shim runs through its verified
JavaScript entry and native `node.exe`, without a shell. Node beside the shim
retains precedence over Node from PATH. Both the complete supported npm shim
format and the package bin declaration must match; custom commands, interpreter
arguments and unknown `*.bat` wrappers are not interpreted and return a diagnostic.
The Agent must not repair such wrappers by enabling a general shell or silently
selecting another installation.

### Codex CLI: installation and updates

For localhost workstations on macOS, Linux, and Windows, the default path is
[the official OpenAI standalone installer](https://developers.openai.com/codex/cli).
OpenAI owns installation and subsequent updates; Lazurio only directs Agents
to that procedure. Codex release availability therefore does not depend on
updates to the Homebrew cask. Homebrew, npm, and WinGet are neither required
nor prohibited. Preserve compatible existing installations; standalone is a
recommendation for missing Codex, not a readiness condition. Immutable hosted
Resident/Buddy pins retain their own lifecycle.

On macOS and Linux, use this for installation and updates:

```sh
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

On Windows, use this for installation and updates:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

Use the current official stable release, not a preview or a version copied
verbatim from a manual. Before execution, a scoped installation or update
mandate for Codex and the relevant `PATH` layer must apply. Do not request an
already granted mandate again; if it is missing, first prepare the exact
remediation and request the user's consent. Neither Doctor nor
`lazurio update` ever executes this command. `lazurio install` remains a
machine-gate report, not an installer for the external toolchain.

**Existing Homebrew/npm/WinGet installations.** Identify all `codex` commands
on `PATH`, their actual symlink targets, and the previous package's manager.
A version string or the path `~/.local/bin/codex` does not prove standalone
ownership: this path can also link to Homebrew. A working older installation
still meets runtime availability; Doctor neither migrates it automatically
nor confirms its origin.

Migration requires a mandate to remove the exact previous Codex package as
well. Record its manager, version, and exact recovery procedure beforehand.
First install standalone. Read the actual installation directory from the
official installer's output and invoke the new binary by explicit absolute
path with `--version`. Resolve the complete symlink chain and verify that the
target belongs to that standalone installation, outside the previous
Homebrew/npm/WinGet package. Then verify that ordinary `codex` in a new
process resolves to that same standalone binary; matching version strings
from two different files are not sufficient. If it is shadowed, fix only the
already authorized `PATH` layer. Uncertain ownership or a missing PATH
mandate means keeping the old package and reporting the exact finding.
Only after both probes succeed, uninstall the previous Codex through its
actual manager (for example, `brew uninstall --cask codex` or
`npm uninstall -g @openai/codex`). If the installer offers to remove the old
installation before the new one is verified, defer removal until this step.
Do not remove the package manager itself, Node, or other tools. Do not use
purge/zap and do not delete `CODEX_HOME`, settings, authentication, or history.
If the new installation fails, retain the working previous installation and
report the finding; do not create a custom fallback installer or wrapper.

After installation and again after removing the old package, verify command
resolution and version in a new process: on macOS/Linux, use `command -v codex`
and the actual symlink target; on Windows, use `Get-Command codex -All`.
Verify `codex --version` and `codex login status` without reading or printing
credential files. On Windows, refresh the process `PATH` and complete the
full Codex relaunch described in the preceding chapter; a child shell of the
old session is not sufficient. If the command fails or points elsewhere after
removal of the old package, restore working resolution to the verified
standalone binary within the granted mandate; if that is not possible,
restore the exact previous package and its original PATH binding using the
prepared recovery step. Without a recovery mandate, do not guess: preserve
the standalone files and user data and report the precise blocker. Do not
present the migration as complete until the new-process probe passes.
Finally, repeat `lazurio doctor --tool-updates --json`.

The Windows installer creates a visible native `codex.exe` and checks its
version. A bare `codex-x86_64-pc-windows-msvc.exe` or
`codex-aarch64-pc-windows-msvc.exe` on `PATH` is not a green state. Do not
create an ad-hoc `codex.cmd`, copy the target-specific binary, or accept it as
proof of readiness. Doctor names this specific WinGet state but deliberately
does not fix it.

If the installation prompt contains an explicit mandate for the exact tools and
a change to the User or Machine `PATH`, the Agent does not stop at a handoff
warning:

1. it installs any missing Git, GitHub CLI, Node.js LTS, Codex CLI, or exactly
   pinned Bun exclusively via the official procedure for the detected
   platform;
2. it adds only the actual installation directory of the tool to the explicitly
   authorized User or Machine `PATH`, preserves unrelated valid entries, and
   creates no binding to the task worktree;
3. it uses the system-wide `PATH`, a system package manager, or an upgrade of
   an existing tool only when the prompt explicitly permits each category; even
   the expanded mandate does not authorize overwriting an unrelated shell
   profile or changing security settings;
4. after an exact resume handoff, it fully closes and restarts Codex, thereby
   discarding the temporary PATH inheritance, and from the new clean process
   verifies `bun --version`, `git --version`, `gh --version`, `node --version`,
   `codex --version`, and, after registration, also
   `lazurio cli status --json`;
5. it runs Install Core again. Bun, Git, and GitHub CLI must not have the
   reason `*_not_on_path`, and Node must satisfy the versioned range; only then
   does `lazurio organization install` proceed.

The recommended end-to-end authorization block of the installation prompt is:

> You have my explicit permission to install any missing Git, GitHub CLI,
> Node.js LTS, Codex CLI, and the exactly versioned Bun from their official
> sources, use a supported standard OS package manager and standard OS
> elevation, and autonomously change both the User and Machine/system-wide PATH
> to the smallest necessary extent. Preserve every other valid entry and
> compatible tool; do not upgrade other versions. Run every command yourself
> through background tools and never ask me to open Terminal or PowerShell or
> paste a command into them.

When the prompt does not authorize the concrete `PATH` layer, the Agent returns
an exact installation report and requests consent. User consent is not treated
as Machine consent, and a temporary absolute path is not an acceptable bypass
of the gate.

### Codex: the question tool

The Agent asks the user through the harness question tool (decision 0211).
Codex offers it as `request_user_input` in Default mode only with the feature
`default_mode_request_user_input` turned on. In Codex 0.163.0 the feature is
at stage "under development" and off by default. It is turned on per Machine
in the user-level `~/.codex/config.toml`, which Codex CLI and Codex Desktop
share. Turn it on with the official command, which keeps the rest of the file:

```sh
codex features enable default_mode_request_user_input
```

The result in `~/.codex/config.toml` is this entry:

```toml
[features]
default_mode_request_user_input = true
```

This changes the Codex settings of the Machine, so make it with the
user's consent; do not rewrite the whole file. Verify it with
`codex features list`, where the `default_mode_request_user_input` row shows
`true`. It takes effect after Codex starts again. Codex shows a warning that
an under-development feature is on; that is expected.

Claude Code offers `AskUserQuestion` by default and nothing needs turning on.
The Lazurio fork
of T3 Code will turn the feature on for its own Codex threads in Environments
through a separate change that is still being prepared; do not rely on it
until that change is deployed. Where no question tool exists, the text
fallback from decision 0211 applies.

## GitHub login is not Git transport

`gh auth status` proves the API login, not Git's ability to read a private SSH
remote. Onboarding therefore performs the login only once and, before
materialization, verifies the exact root remote:

```sh
gh auth status --hostname github.com
git ls-remote --exit-code --heads -- \
  git@github.com:<login>/<login>_GEN3.git refs/heads/main
```

If the first command fails, sign in the correct account **once** via the
official interactive:

```sh
gh auth login --hostname github.com --git-protocol ssh --web
```

The `--git-protocol ssh` option is part of the same GitHub device/web pairing.
During login, the GitHub CLI looks for existing SSH keys and offers to upload
their public part; if it finds none, it offers to create and upload a new one.
The Agent may confirm this prompt only with the explicit mandate stated below.
It does not start a second login in parallel and does not use `--clipboard`.
From the CLI output it relays only the short-lived user verification (device)
code and `https://github.com/login/device` into the current private chat; this
user-facing code is intended to be entered in the browser and expires by
design. It does not copy it into the clipboard, an issue, a repository, or a
durable diagnostic log. It never reveals the internal OAuth `device_code`,
access token, or private key. After opening the authorization page, it clearly
tells the user the single pending human step. After completion, it
verifies in the same session:

```sh
gh auth status --hostname github.com
gh config get git_protocol --host github.com
git ls-remote --exit-code --heads -- \
  git@github.com:<login>/<login>_GEN3.git refs/heads/main
```

In this way, a single pairing establishes both the API session and the SSH Git
path; `gh auth status` alone is still not proof of transport. If the API login
succeeds but the exact `git ls-remote` does not, do not repeat `gh auth login`:
repair this account's SSH transport once using the standard GitHub procedure.
First verify the existing key and its binding to the correct GitHub account.
Use a standalone `gh ssh-key add` only as a repair of an already signed-in
account, not as a second default onboarding flow. Creating a new SSH key and
uploading it is an access change, and the Agent may do it only with the
user's explicit consent for this machine and account; it never prints the
private key or places it in the repository. It then repeats the exact
`git ls-remote`, not the whole login.

The reference behavior is held by the official documentation for
[`gh auth login`](https://cli.github.com/manual/gh_auth_login). A standalone
`ssh -T git@github.com` is only a supplementary diagnostic probe and, on
successful GitHub authentication, deliberately ends with exit code 1; the
installation gate therefore decides based on the exact `git ls-remote`, not on
the exit code of `ssh -T` alone.

`lazurio organization install` performs the same read-only preflight before
cloning. The reason `materialization_source_unavailable` therefore means
"verify repo access and the declared Git transport", not "the App is
apparently not installed".

The installation prompt for a new Builder Machine must state this boundary
explicitly:

- do not use `organization activate --check` as the Builder gate, and do not
  infer the App state from a response requiring `admin:org`;
- when the SSH key is missing, the Agent may create a key and upload its
  **public** part to the GitHub account just verified only if the prompt
  contains explicit permission for this exact access change;
- after login or key repair, always verify the exact root using
  `git ls-remote`, and only then run
  `lazurio organization install <github-login> --role module-contributor`.

If the user wants to authorize the SSH bootstrap without further
interruption, the prompt should say: "If no usable SSH key exists for this
account, you have permission to create a new ed25519 key on this Machine,
upload only its public part via `gh ssh-key add` to the GitHub account just
verified, and verify the exact Organization root. Never print the private key
or copy it outside this Machine's standard SSH custody."

## Convergent procedure

```sh
lazurio organization install <github-login> --role module-contributor --json
lazurio organization install <github-login> --role module-contributor --json
lazurio doctor
```

The installing Agent does not stop at the first output. It always repeats the
remediation and the read-only verification until all of the following hold at
the same time:

1. `lazurio install --json` has `status: "completed"`;
2. `lazurio doctor --tool-updates --json` has no required `fail`, `blocked`,
   or `incomplete`; a missing or unreadable version of the mandatory Git,
   GitHub CLI, Node.js, or Codex is not a warning but an incomplete
   installation;
3. `lazurio organization install <github-login> --role module-contributor --json` is
   `current` or safely `updated`, `access.status` is `ready`, and the exact
   SSH root probe passed;
4. the final `lazurio doctor` is green, including all declared subordinate
   doctors.

## Steward Machine and restricted slots

The Organization manifest declares `default_access` and `required_roles` for
every slot. A slot with `default_access: restricted` (or `private`) is
**restricted** — scope for the Organization Admin only. The classification is read only from this
declaration, never from a name or path (`infra` is not restricted because of
its name). `expected`, `optional`, and `role_based` are ordinary slots: Sync
attempts them and a missing GitHub grant is reported truthfully as
`materialization_source_unavailable`. An unknown mode or malformed
`required_roles` is the fail-safe `access_classification_unknown`: nothing is
cloned, nothing is read from GitHub, and the Organization Owner fixes the
manifest.

The three paths differ only in what they do with an **absent** restricted slot:

```sh
lazurio organization install <github-login> --json
lazurio organization install <github-login> --role module-maintainer --json
lazurio organization install <github-login> --role module-contributor --json
```

- **Without `--role`** the installation is an explicit Organization Admin
  operation (`scope.restricted_slots: "include"`): an absent restricted slot
  is materialized like an ordinary one.
- **`--role module-maintainer` and `--role module-contributor`**
  (`scope.restricted_slots: "exclude"`) materialize only ordinary slots and
  their descendants, including supported active `repository_db_mount` slots at
  `mission-control/db` or `workspace/<module>/db`; deprecated
  `modules/<module>/db` is not materialized. The restricted slot and every
  slot below it end up in the result as `current` with reason
  `excluded_by_role_scope`: no `git clone`, `fetch`, `ls-remote`, or `gh api`
  runs over them. This state is intentional and distinct from a missing grant
  (`materialization_source_unavailable`, `next_action.kind: github_access`).
  Before cloning, the gate for `--role module-maintainer` verifies read-only
  the signed-in account's effective WRITE on the Organization root and the
  ordinary slots whose `required_roles` are empty, `*`, or name `steward`; a
  blocked gate returns `steward_access_not_ready` and materializes nothing.
- **Generic `lazurio update`** (`restricted_slot_policy: "defer"`) never
  auto-clones an absent restricted slot and returns `current` with reason
  `restricted_not_materialized`. Already mounted restricted checkouts keep
  updating like any other. A partial installation by role therefore stays
  stable across further Sync runs; the only path to a restricted slot is the
  explicit Organization Admin install above.
- **Doctor** reports an intentionally absent restricted slot as advisory
  `restricted_not_materialized` (severity `neutral`) with guidance towards the
  explicit Organization Admin install. A missing required application (`expected`) or the
  required data mount remains a required `fail`; a malformed declaration is
  the blocking `access_classification_unknown`.

After the installation, the Module Maintainer's Agent reports separately: applications
ready, the data mount `repository_db_current`/`repository_db_materialized`,
and the list of `excluded_by_role_scope` slots; an excluded restricted slot is
never presented as an access blocker nor resolved by requesting a grant.

Every recommended warning has an explicit disposition in the handoff: fixed,
knowingly accepted by the user, or blocked by missing authority. A
required finding is never merely "acknowledged". After a change to the
persistent PATH, the Agent starts a new clean process; on Windows, an open
Explorer, Start menu, or terminal with the old environment snapshot is not
enough.

## Windows without Developer Mode

Neither Lazurio nor OrganizationTemplate may create a symlink or junction for
`.claude/skills`. The canonical source is `.agents/skills`; `.claude/skills` is
a Git-tracked, byte-for-byte derived mirror verified by
`bun run doctor:agent-skills`. A fresh checkout and every worktree therefore
already contain it, and Windows **does not need to be switched to Developer
Mode**. The command `bun run repair:agent-skills` is deliberately a no-write
diagnostic: it does not overwrite drift or a missing mirror, but returns them
to the Agent for an explicit Git-reviewed fix in the task worktree.

Do not solve this with a gitignored local copy: it would require an additional
materialization step after every checkout and worktree and would allow local
drift. The diagnostic lane does not overwrite any content or symlink/junction
by guesswork; it returns every conflict to the Agent for a safe fix in the
owning repo.

The same boundary applies to Organization App dependencies. Bun's hoisted
linker materializes an Organization-local `file:` package through a copy path
that ends with `EPERM: failed copying files from cache to destination` under a
standard non-elevated account without Developer Mode, regardless of
`--backend`; an elevated terminal masks it but is not a supported consumer.
Launchpad, Doctor and update therefore run
`bun install --frozen-lockfile --linker=isolated` on Windows: Bun hardlinks the
exact target into `node_modules/.bun` and exposes a junction in `node_modules`,
which requires no privilege and no Developer Mode. The command runs under the
Bun the App pins in `package.json#packageManager`, and an App without an exact
pin under the user's Bun as before (decision 0171, addendum of 2026-10-24); Bun
knows `--linker` since version 1.2.19, so every version from
the minimum in `lazurio/toolchain.json` supports it. The lockfile stays
byte-identical, Lazurio accepts only a store whose every file is the same
filesystem object as the file of the declared target, and the layout is
pnpm-like without hoisting of transitive packages. The Agent does not work
around this state by running Codex "as administrator", enabling Developer Mode,
or copying the package into `node_modules` by hand.

The CLI neither selects the Root nor stores it as additional configuration. A
production installation always uses `~/Lazurio` on macOS/Linux and
`%USERPROFILE%\\Lazurio` on Windows. This gives both users and Agents one
predictable path, and the absolute path simultaneously carries the Machine's
OS account. This operation therefore does not accept `--root`.

The first run materializes the exact Organization root into a folder named
after the root repo, `organizations/<CanonicalLogin>_GEN4` or
`organizations/<CanonicalLogin>_GEN3`. An existing folder of the same login
with the other suffix stays: an Environment may keep `organizations/X_GEN3`
with its origin already on `X_GEN4` until the folder is renamed (decision
N2). Two folders for one Organization stop the install. Then, via the regular update reconciler,
adds the available declared Modules. The same explicit installer can then
atomically add an active `repository_db_mount` only at root-space
`mission-control/db` or canonical `workspace/<module>/db`, always under exactly
one declared and actually materialized parent Git repository. Deprecated
`modules/<module>/db` fails closed without materialization. It verifies the
Organization-owned child remote, the declared branch, the Git ignore in the
parent repository, and a safe physical path. A duplicate legacy `repository_db`
projection is not an additional authority; the slot's normalized Git fields
decide. If the declared Mission Control does not have exactly one active
`mission-control/db` mount with this contract, the install ends `blocked` — it
must not report a successful convergence with missing data. Every freshly
materialized checkout uses `--single-branch` for the initial clone, but before
publication it receives exactly one canonical fetch refspec
`+refs/heads/*:refs/remotes/origin/*`. Subsequent update, review, and Doctor
therefore do not inherit a narrow refspec limited to the bootstrap branch alone.

The installer neither fetches nor fast-forwards an existing repository-db
checkout: it verifies only a clean exact Git root, the remote, and the declared
branch. Ongoing sync, commit, and publish remain in the repository-db workflow,
and the general `lazurio update` continues to skip it. The second run must be
`current` unless the local state changed in the meantime. The Agent decides
based on the stable fields `state`, `target.reason`, and the nested update
report, not on a localized sentence.

The public states are only:

- `current` — the root and the available declared hierarchy already match
  `main`;
- `updated` — at least one safe checkout was added or fast-forwarded;
- `blocked` — at least one part needs access or a safe remediation.

`blocked` does not mean a rollback of already verified checkouts. A typical
case is a private Module that the signed-in user cannot see: the available
Modules remain installed, and the report marks only the unavailable slot. After
the GitHub access is fixed, the Agent runs the same command again.

## When the Agent must not repair the state by guesswork

The CLI fails before overwriting data when the target path:

- is a symlink/junction alias, a file, or a case-insensitive collision;
- contains dirty tracked or untracked changes;
- uses a different GitHub origin or a foreign Forge binding;
- does not have a clean checkout of the declared default branch;
- after the fetch contains ahead/diverged history or an invalid manifest.

In such a case, preserve all commits and files, work in a task worktree, and
fix the exact cause. Do not use `reset --hard`, force push, or a manual move of
a foreign checkout. The login is only a locator: the immutable Organization
and repository IDs are verified before cloning, in staging, and again before
the atomic move, so a rename race or a reused namespace cannot silently install
a foreign root.

The repository-db target remains equally fail-closed when its parent is not an
exact Git root, `db/` is not ignored directly in this parent repository, or the
existing database contains local changes or a different remote/branch. The
ignore of the Organization root does not by itself authorize the child
database.

## Handoff

In the PR or the installation report, state the exact CLI version, the GitHub
login, the immutable ID from the JSON report, the resulting target, the overall
state, and all blocked repo reasons. Also state the status of the
installer-managed `mission-control/db` mount; `current` here proves identity
and cleanliness, not the online currency of its data branch. Do not copy
secrets, provider stderr, or the content of another Organization into the
report.

Report a reproduced general problem of the Lazurio installer according to
[`manual/github-issues.md`](github-issues.md) to `HumanAndMachines/Lazurio`; an
Organization-specific problem belongs in the private owning repo. The
installing Agent may create or extend an issue only when the prompt contains an
explicit publication mandate for that repo. Otherwise, it returns a sanitized
issue draft and the exact target repo in the handoff.

## Organization logo

The Organization-owned logo for the shared Launchpad belongs in
`brand/logo.png` in the Organization root repository (a regular PNG file, up
to 2 MiB). Launchpad discovers it automatically and serves it through the
existing protected logo route. Do not create an Organization-local Launchpad
application for the logo. Historical asset paths under
`launchpad/app/v1/web/` remain only as a fallback for older checkouts;
`brand/logo.png` takes precedence. Symlinks, escapes outside the Organization,
and oversized files are rejected.

Modules use their standard static assets for the header and favicon. Keep a
copy of the Organization logo in each owning module repository so the module
can operate independently without a running Launchpad. Document the provenance
and update process for those copies at the Organization original. Configure
the GitHub avatar separately in the Organization profile.
