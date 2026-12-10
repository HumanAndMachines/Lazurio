# Proposal: Lazurio manifest family

> **GEN4 je autorita (0225).** Kontrakt manifestu Organizace vlastní od
> 2026-11-01 LazurioPlatform: [`docs/organization-contract.md`](https://github.com/Lazurio/LazurioPlatform/blob/main/docs/organization-contract.md)
> a čtečky Platformy. Schéma `lazurio/lazurio.organization.v1.schema.json` je
> schéma LazurioPlatform připnuté commitem a SHA-256
> (`lazurio/lazurio.organization.v1.schema.provenance.json`,
> Lazurio/LazurioPlatform#811); root ho sám nemění. Tento soubor zůstává
> záznamem GEN3.

Status: **Organization contract accepted by decision amendments 0026, 0031 and
0042; Personalspace naming remains a separate proposal and rollout**
Decision owner: Lazurio developers
Tracking: `DEV-6488`

## Proposed target

Review and, after explicit decision-record amendments, adopt one visible
Lazurio-owned manifest family:

```text
lazurio.organization.json
lazurio.module.json
lazurio.personalspace.json
```

The filename identifies the resource. Schema versions live inside the file:

```text
lazurio.organization.v1
lazurio.module.v1
lazurio.personalspace.v1
```

`company.gen3.json` is the temporary Organization legacy compatibility
projection. The `personal.gen3.json` proposal remains unaccepted by this
Organization-only implementation slice. This contract does not rename or
remove either deployed file by itself.

## Why

- `company.gen3.json` carries the deprecated CompaniesAsCode name instead of
  identifying a Lazurio Organization root.
- `personal.gen3.json` carries historical HumanAndMachines/GEN3 and
  GitHub-specific terminology.
- `lazurio.module.json` already establishes the clearer pattern.
- A schema version should not require another repository-wide filename rename.

This is not a cosmetic rename. These files currently participate in discovery,
Doctor composition, Git inventory, update and worktree resolution. Readers must
become compatible before any repository migrates.

## Three resource contracts

| Manifest | Declares | Does not declare |
| --- | --- | --- |
| `lazurio.organization.json` | One Organization root, Organization identity, Organization-wide policy, optional root Forge binding and subordinate manifest pointers | Module runtime, provider grants or Dashboard account state |
| `lazurio.module.json` | One workspace Module, its explicit applications and module-owned local leases | Organization authority, production deployment or Forge ACL |
| `lazurio.personalspace.json` | One Personalspace owned by a single user, its privacy boundary, subordinate manifests and optional Resident bindings | Organization membership or another user's context |

`launchpad.gen3.json` remains Machine-root configuration. `modules.manifest.json`
remains the sole Organization repository-slot inventory and Git materialization
authority in v1. The new Organization manifest points to it; it does not add
another repository or Module list.

### Repository inventory and catalog presentation

An entry in `modules.manifest.json` declares an Organization-owned repository
slot or nested materialization target. It does not, by itself, assert that every
listed repository is a workspace Module. The target Module identity comes from
`lazurio.module.json`; root repositories, Productionspace repositories and
nested repository-db checkouts remain distinct resource kinds.

The repository-slot entry may carry Organization-owned catalog metadata that
Core normalizes for all consumers:

- `name` and `description` provide the human-facing catalog identity; an
  application-owned description remains more specific and takes precedence;
- `ui_exposure: module | diagnostics-only` controls only the everyday Launchpad
  catalog projection;
- `diagnostics-only` keeps the slot in inventory, Git materialization and Doctor
  diagnostics while excluding it from normal Module cards;
- an absent or unknown presentation value preserves the slot's existing
  Core-classified default (`module` for ordinary repository slots and
  `diagnostics-only` for slots already classified that way); only a recognized,
  reviewed value overrides that presentation default.

These fields grant no access, do not change runtime ownership and cannot turn a
non-Module repository into a Module. Lazurio Core owns their validation and
normalization; Launchpad consumes the normalized presentation instead of
parsing or defaulting these fields independently.

## `lazurio.organization.v1`

The first schema must contain or preserve:

- `schema_version: lazurio.organization.v1`;
- `kind: organization | template` — the mapping from legacy
  `organization_kind` is mandatory because `template` excludes the mount from
  runtime, worktree and publication surfaces;
- `organization.slug` and `organization.display_name`;
- an optional local-first/remote-active root repository binding containing
  `forge`, readable `locator`, `default_branch` and `binding_state`;
- `binding_state: unverified` preserves locator and branch without inventing a
  provider ID; `repository_id` appears only after live Forge readback changes
  the state to `verified`;
- `manifests.modules: modules.manifest.json`;
- `module_port_pool` as the Organization-wide interval for deterministic new
  Module lease allocation; exact ports remain owned only by each
  `lazurio.module.json`;
- current Organization-owned governance, Team, task-source and Doctor sections
  without semantic loss;
- the optional, closed `settings` section with Organization-wide settings
  (decision 0194; see [Organization settings](#organization-settings-settings)).

The current `humanandmachines.doctor.declaration.v1` remains unchanged during
this migration. Renaming the Doctor declaration schema is a separate decision.

During the legacy compatibility window, a declared root binding uses the
existing managed-root invariant: its GitHub owner matches the Organization
locator and its default branch is `main`. Verified Organization and repository
IDs appear as one complete pair and must satisfy the existing Forge-binding
contract; a partial verified pair cannot be represented losslessly to an old
reader and therefore fails closed. Canonical `organization.metadata` cannot
reuse legacy `company` authority-field names; such values belong in their
canonical fields or in a reviewed non-reserved extension.

An opaque cross-Forge Organization ID is deliberately deferred. It has no
current minting authority or consumer. V1 uses the existing Organization slug
and, when connected, the provider-stable repository ID. Cross-Forge identity
that survives a provider migration needs its own consumer-driven decision.

Legacy `company.gen3.json#modules` is not copied into the new manifest. The
migrator must reconcile every entry into `modules.manifest.json` or stop on a
conflict. The new contract must not preserve two module inventories.

Legacy `company.gen3.json#module_port_pool` is instead mapped without semantic
change to `lazurio.organization.v1#module_port_pool`. It is Organization
policy, not repository inventory. The migrator must prove semantic parity; it
must not create a root-wide port registry or rewrite exact Module leases.

Provider-specific data stays inside the root repository binding. Installing a
Forge integration grants connectivity; it does not by itself create a Lazurio
Organization. Exact Forge activation and remote lookup are outside this
filename decision.

Local Core, CLI and Launchpad discovery never consult Dashboard state. A future
Dashboard registry may cache a verified root lookup for remote Dashboard
operations, but it cannot become local identity, access or runtime authority.

## Organization settings (`settings`)

Decision 0194 makes settings that apply to the whole Organization code in its
root repository: the optional, closed `settings` section of
`lazurio.organization.json`. The first setting is the Composio switch of
decision 0162 (addendum 2026-10-09):

```json
"settings": {
  "integrations": {
    "composio": { "allowed": false }
  }
}
```

- `settings`, `settings.integrations` and `settings.integrations.composio`
  are closed objects; `allowed` is a required boolean whenever `composio` is
  present. Every level is optional. The schema is `$defs.organizationSettings`
  in `lazurio/lazurio.organization.v1.schema.json`, pinned from
  LazurioPlatform; Core validates the same closed tree in
  `lazurio/core/organization-settings-lib.mjs` and a test pins the two
  together. A new setting is added in LazurioPlatform first (its reader and
  schema, decision 0225); the Root follows with a new pin, the same field in
  Core, the consumer that applies it and its status report; no new channel.
  `workspace.tabs` (GEN4's Apps tabs) is validated and reported here so that
  an Organization that sets it keeps its other settings; the GEN3 Launchpad
  shows no tabs.
  `tools` (the Organization's tools, LazurioPlatform decision F73: a catalog
  tool and a minimum version each) is validated and reported the same way:
  GEN4's `lazurio update` installs them in the Organization's Environments,
  while GEN3 installs nothing on a person's computer.
- **Absent value:** the Organization does not govern it and every Environment
  decides for itself, exactly as before the section existed. Existing
  Organizations therefore change nothing.
- **Present value:** governs every work Environment of the Organization, and
  the Launchpad says at that switch that the Organization sets it. Personal
  Environments ignore Organization settings.
- **New Organizations** start with `"allowed": false`; the Core scaffold
  (`lazurio/core/organization-scaffold-lib.mjs`) writes it. The migrator never
  adds the section to an existing Organization.
- **Who changes it:** an Organization Admin, as an exact change approved in
  the Dashboard and written with the Organization Admin's own rights, or an
  agent's pull request that the Organization Admin approves; the approval is
  Publication (decision 0194 point 2). Secrets never live here; a setting
  names a vault entry instead.
- **Delivery:** Environments ask the Dashboard what applies to them; a local
  install with a cloned root reads the same document from Git through
  `readOrganizationRoot(...).settings` (or `readOrganizationSettings`).

The section is excluded from the legacy compatibility projection and from the
semantic hash. Editing it touches one file, never needs `lazurio migrate
organization-manifest --write` and never changes the root state; a later
projection regeneration keeps it unchanged.

The resolver reports the section next to the normalized resource, never inside
it, as `settings` (`lazurio.organization.settings.v1`):

| Root | `settings.status` | Consumer behavior |
| --- | --- | --- |
| canonical manifest is the read authority, no section | `absent` | nothing governed; `values` is `{}` |
| canonical manifest is the read authority, valid section | `valid` | apply `values` (exactly the declared keys); `effective[]` lists every key Environments apply and whether the Organization governs it |
| canonical manifest is the read authority, invalid section | `invalid` | apply nothing from this version and keep the last applied one; `issues[]` names every problem with a JSON Pointer |
| `legacy` | `absent` | a legacy root cannot declare settings and governs nothing |
| `conflict` or `missing` | `unavailable` | no safe authority; keep the last applied version |

An invalid section is deliberately **not** a `conflict`. A `conflict` stops
`lazurio update`, discovery and mutations for the whole Organization (see the
[Machine update compatibility gate](#machine-update-compatibility-gate)); one
malformed policy must not hold back unrelated changes, nor the commit that
fixes it. The section is instead never applied, Launchpad discovery and Doctor
show a precise warning, and the authoring tools refuse it: `lazurio
organization check` fails, the Organization compiler stops and the migrator
does not write it back. Every other unknown top-level field still makes the
root a `conflict`.

### Microsoft 365 company app (`settings.integrations.microsoft365`)

Decision 0162 (addendum 2026-10-14) gives an Organization one single-tenant
Entra app in its own Microsoft tenant, registered as a public client with
tenant-wide admin consent. The setting carries only the identifiers that are
not secrets; the runbook is
[integrations/microsoft-365.md](integrations/microsoft-365.md).

```json
"settings": {
  "integrations": {
    "microsoft365": {
      "tenant_id": "<lowercase GUID>",
      "client_id": "<lowercase GUID>",
      "apps": ["outlook", "one_drive", "share_point"],
      "callbacks": [
        "https://launchpad.<machine>.<github-org-login>.lazurio.io/api/integrations/oauth/callback"
      ]
    }
  }
}
```

- `microsoft365` is a closed object; all four fields are required once it is
  present. Any other field is refused, so a secret, a password or a certificate
  can never be declared here.
- `tenant_id` and `client_id` are lowercase GUIDs, as the Azure CLI prints them.
- `apps` is a non-empty set of the parts the company app offers: `outlook`
  (mail and calendar), `one_drive`, `share_point`, `microsoft_teams` (reading
  only, since 2026-12-10). A
  user connects an account once and gets every enabled part as one
  Integration; `apps` selects the parts and so the delegated scopes, which
  live in LazurioPlatform, not in the setting.
- `callbacks` is the projection of the Launchpad callbacks registered as
  redirect URIs of the Entra app: unique HTTPS URLs on the hosted work
  Launchpad host `launchpad.<machine>.<github-org-login>.lazurio.io` (lowercase,
  no port, query or fragment), path exactly `/api/integrations/oauth/callback`;
  any other host is refused, because it would receive the authorization
  response. At most 255 entries: Entra allows 256 redirect URIs per app and the
  localhost fallback takes one. It may be empty. Executor's
  `http://localhost/api/oauth/callback`, the Environment browser fallback, is
  always registered and never listed.
- Two optional booleans, absent meaning off: `send_mail` (agents send a mail
  draft the person approved; `Mail.Send`) and `write_sites` (agents add and
  change the items of existing SharePoint lists; `Sites.ReadWrite.All` in
  place of `Sites.Read.All`). Write them only once the Environments run a
  LazurioPlatform release that knows them (readers first).
- Core reports each of the fields as its own key in `effective[]`
  (`integrations.microsoft365.tenant_id` and so on); consumers apply them
  together. A well-typed value of the wrong form (pattern, unknown app, empty
  `apps`, duplicate) is `settings_value_invalid`.
- **Readers first, again.** A reader that knows `settings` but not
  `microsoft365` judges the whole section `invalid` and applies none of it, so
  its Composio switch would also stop at the last applied version. No
  Organization adds `microsoft365` until Lazurio Core, the Dashboard and the
  LazurioPlatform release that apply it are out, in the order of
  [Readers first](#readers-first).

### Access requests (`settings.access_requests`)

`"access_requests": { "enabled": true }` switches on access requests for the
Organization (decision 0204, addendum 2026-10-17 afternoon, point b): a closed
object whose `enabled` boolean is required once it is present. It is a setting
of the Dashboard alone, so Core validates it but lists it in
`ORGANIZATION_SETTINGS_DASHBOARD_KEYS`, not in `effective[]`, and no
Environment receives, applies or reports it.

### Check in CI

```text
lazurio organization check <organization-root>          # summary; exit 0 valid, 1 invalid, 2 usage error
lazurio organization check <organization-root> --json   # lazurio.organization.check.v0
```

The check is read-only. It accepts exactly the states that activation, install
and update accept today (`legacy`, `transition`), validates the rest of
`lazurio.organization.json` against the published schema, validates the
settings and prints their effective values. An Organization repository's CI can
run it on every pull request (decision 0194 point 5).

### Readers first

A reader that does not know `settings` treats it as an unknown top-level field:
older Lazurio Core reports `conflict`, so `lazurio update` keeps the whole
Organization at its previous commit, and older LazurioPlatform releases reject
the manifest. Every reader therefore ships before any Organization adds the
section:

1. Lazurio Core with this contract on `main`. A workstation receives it with
   `lazurio update` of its Root; the run that fast-forwards the Root still
   judges Organization targets with the previous Core, so one more run follows.
2. Resident Lazurio artifacts that Machines pins on Organization Hosts, rebuilt
   from a commit with this contract.
3. The LazurioPlatform release whose canonical manifest parser accepts the
   section, on every Environment of the Organization (the Machines pin is only
   a minimum).

Only then may an Organization add `settings`: first by a reviewed pull request
to its root, later through the Dashboard editor.

## Ownership

Lazurio Core owns:

- candidate filename resolution and one-resource-per-mount deduplication;
- schema validation;
- legacy/current normalization into one canonical read model;
- repository-slot kind and catalog-presentation normalization, including
  `description` and `ui_exposure`;
- semantic parity and conflict detection;
- deterministic migration planning and legacy projection;
- machine-readable states, errors and migration evidence.

The authored document uses `lazurio.organization.v1`. The resolver envelope
uses `lazurio.organization.root-resolution.v1`, and its normalized resource
uses the distinct `lazurio.organization.resource.v1`; consumers must not
validate the normalized read model as if it were the authored manifest.
The envelope's optional `recovery_identity` is presentation-only metadata for
one root recovery surface. It never authorizes Organization or child actions
and is `null` whenever present documents disagree on kind, slug, or display
name.

Consumers use that Core result:

- Lazurio CLI exposes Doctor and explicit migration commands and owns their
  Git/worktree preflight plus atomic filesystem execution;
- Launchpad displays normalized catalog presentation, state and recovery
  actions but has no second parser and never migrates during Synchronize;
- a future Dashboard consumer may consume a versioned normalized JSON contract
  for authorized remote operations without becoming local authority;
- OrganizationTemplate and PersonalspaceTemplate distribute scaffolds,
  pointers and compatibility tests — never copies of the Core resolver,
  schemas, migrator or a real Organization/Personalspace manifest.

Core owns migration planning, validation and deterministic projection. The CLI
adapter executes the explicit write after its Git/worktree gates. It is not a
Launchpad Server action. Launchpad Server continues to own only its long-running
runtime/process state, consistent with DEV-6439.

## Compatibility states

| Files present | State | Behavior |
| --- | --- | --- |
| only legacy | `legacy` | supported; Doctor offers migration |
| both, normalized semantics match and the projection file is the generator's output | `transition` | supported; Lazurio file is canonical and legacy is a generated projection |
| semantics match but the projection file differs from the generator's output | `projection_drift` | canonical Lazurio read remains available; mutations block until projection regeneration |
| normalized semantics differ | `conflict` | fail closed for mutation; never choose silently |
| only Lazurio (with or without a `compatibility` block) | `current` | supported since LZD-0041 phase B: activation, install and update accept it exactly like `transition`; Core mutation tools that still write the projection keep refusing it |
| neither | `missing` | not a Lazurio resource; fail only when the mount is expected |
| any present document is invalid or unreadable | `conflict` | fail closed; `issues[]` identifies the malformed or unreadable document even when no second file exists |

Since LZD-0041 phase B (LazurioPlatform since phase A, #1114) the
`compatibility` block is optional and the declared digest never decides a
state: a stale `compatibility.legacy_projection.sha256` is reported as the
issue `canonical_projection_hash_invalid` next to `transition` or `current`.
`lazurio organization check` still fails on it while the root declares the
block, because readers up to Lazurio 0.1.23 and older Core pins still decide
by it, and `lazurio migrate organization-manifest --write` still rewrites it.
A clean GEN4 root has only `lazurio.organization.json` and
`modules.manifest.json`.

One mount always produces at most one resource and at most one child Doctor.
Two filenames never create two Organizations or two Personalspaces. An invalid
`settings` section never changes the state; see
[Organization settings](#organization-settings-settings).

The legacy projection is required during the compatibility window because old
supported Machines have hardcoded legacy structural gates and there is no
complete reader-version evidence today. It is not a second authority:

- edits target only the Lazurio manifest;
- one command regenerates the legacy projection;
- Core compares normalized semantics to prove lossless mapping and the
  canonical-JSON projection hash to prove exact equivalence to the
  deterministic generator output;
- canonical JSON uses deterministic serialization independent of indentation,
  LF/CRLF and host platform, so formatting-only drift is not a semantic error;
- a manual legacy edit that changes the canonical projection becomes
  `projection_drift` or `conflict`, never a second authority;
- extensions are preserved losslessly; only an unknown field that cannot be
  preserved or mapped blocks migration.

## Doctor and migrator

Doctor remains read-only and returns the next safe command. The Organization
migrator is **implemented for `legacy → transition` and projection regeneration
only** (DEV-6512 task 010). **Finalization (`transition → current`) is not
implemented**: opening `current` requires a separately accepted
reader-readiness mechanism that proves trusted identity continuity live
(decision 0145) — an offline tool can only restate what the manifest asserts
about itself. Until then every Organization stays in `transition` with the
generated projection. The migrator lives, together with its
tests and fixtures, in the dedicated migration folder
`lazurio/migrations/organization-manifest/` — never in Core, Doctor or the
compiler (root `AGENTS.md`: migration code is separated from current-direction
modules and deleted when every Organization is `current`). The Personalspace
migrator remains a separate, unimplemented rollout.

```text
lazurio migrate organization-manifest <organization-root>                   # plan only, exit 0 when a safe plan exists
lazurio migrate organization-manifest <organization-root> --write           # legacy → transition, or regenerate the projection
lazurio migrate organization-manifest <organization-root> --finalize        # not implemented: refused, `finalize_not_implemented`, exit 1
lazurio migrate organization-manifest <organization-root> --json            # lazurio.organization.manifest-migration.v0

lazurio migrate personalspace-manifest                                      # not implemented
lazurio migrate personalspace-manifest --write
lazurio migrate personalspace-manifest --finalize --write
```

Implemented behavior per resolver state:

| Before | Operation | Result |
| --- | --- | --- |
| `legacy` | `migrate` | derives `lazurio.organization.json` as the exact inverse of the Core projection (the resolver's normalized legacy resource re-shaped into `lazurio.organization.v1` plus the declared projection hash), regenerates `company.gen3.json` from it, and accepts only when the staged pair resolves to `transition` with `issues: []`, the same semantic hash as the legacy input and both JSON schemas valid |
| `projection_drift`, or `conflict` with a canonical document present | `regenerate` | recomputes the declared hash of the canonical manifest and rewrites the legacy projection from it; the canonical file is the only authority, a hand edit of the legacy file is discarded visibly in the Git diff |
| `transition` | none | `noop`; this is the end state of the implemented migrator |
| `current` | none | `noop` |
| any state + `--finalize` (with or without `--write`) | none | refused before anything is planned: `blocked` with `finalize_not_implemented`, exit 1; nothing is read back or written. `company.gen3.json` is never removed by this tool |
| `missing`, malformed, `kind: template`, legacy `modules[]` not reconciled | — | `blocked`; nothing is written |

`company.gen3.json#modules[]` is never copied: every entry must be a declared
`modules.manifest.json` slot projecting identically (`legacy_modules_unreconciled`
otherwise). The Organization aligns `modules.manifest.json` first, in its own
PR; only then does `--write` proceed. The compiler classifies
`lazurio.organization.json` by the Organization's own `governance.file_ownership`,
so list it next to `modules.manifest.json` (typically under `manual`) before or
in the migration PR.

Contract:

- without `--write`, print a plan and machine-readable diff summary;
- Organization `--write` operates only in a clean plan-owned worktree on its
  expected branch; it never edits a primary checkout (implemented gate: linked
  Git worktree, branch other than `main`/`master`, no detached HEAD, no dirty
  path other than the two managed manifests);
- Personalspace `--write` uses an owner-private task/worktree contract and
  never depends on an Organization Mission Control;
- build and validate the complete Lazurio manifest and legacy projection before
  replacing either file; never claim filesystem-level multi-file atomicity;
- validate schemas, normalized parity, root Git provenance, template kind and
  subordinate manifest references;
- never commit, push, merge or mutate Forge/Dashboard state;
- emit tool version, before/after semantic hashes, deterministic projection
  hash and changed files;
- preserve supported extension fields; refuse ambiguous roots, dirty
  worktrees, unpreservable fields, binding mismatch and path traversal;
- keep `--finalize` refused (`finalize_not_implemented`; not implemented, no
  plan and no write) until a separate accepted mechanism proves the minimum
  reader version for every supported Machine cohort **and** trusted identity
  continuity of the canonical-only root, live against the Forge (decision
  0145). Core `ORGANIZATION_ACTIVATABLE_MANIFEST_FORMATS` only names the
  formats activation, install and update accept today (`legacy`,
  `transition`); it is not a finalization switch.

### Authoring worktree protocol

Git is the recovery authority for authoring. The migrator uses a clean,
plan-owned worktree, computes both complete documents before touching either
path, validates the staged pair through Core and replaces each file atomically
on its own path. It then validates the files as read from disk and leaves the
result as an ordinary reviewable Git diff.

An interruption between the two replacements may leave `projection_drift` or
`conflict`. That state fails closed and remains visible in `git status`; the
migrator can deterministically regenerate the projection from the canonical
manifest, or the Task Agent can inspect and restore the worktree with normal Git
tools. Lazurio does not maintain a hidden transaction registry, receipt or
second rollback authority. Windows replacement behavior, case-preserving
repository names and separators remain hard gates alongside macOS and Linux.

### Machine update compatibility gate

The updater transports an already reviewed Git revision. It does not implement
a manifest-specific activation lifecycle:

1. Under the existing global update lock, fetch and pin the exact target OID
   without moving the checkout; verify the expected remote again after fetch.
2. Read the exact target documents through Git object inspection and resolve
   them with the same Core resolver as the live filesystem. Bind the normalized
   Organization and root-repository identity to the already verified checkout
   and remote. Only `legacy`, parity-valid `transition` and (since LZD-0041
   phase B) `current` targets may advance; `projection_drift`, `conflict`,
   `missing`, malformed, unreadable or mismatched targets block before stash,
   branch switch or pull. A target without an explicit root repository
   binding — a `legacy` root or its parity-valid `transition` migration, which
   cannot invent a binding the legacy root never declared — is bound to a
   GitHub origin by the canonical root repository name (`<owner>`,
   `<owner>_GEN3` or `<owner>_GEN4`, case-insensitive); activation applies the
   same legacy-equivalent rule to an unverified transition pair. A `current`
   target always requires the explicit binding, so origin and
   `root_repository.locator` switch from GEN3 to GEN4 together.
3. Apply the existing local-work gates, verified recovery stash and exact
   pinned fast-forward update. Verify final HEAD and source identity against the
   pinned OID, then rediscover the Organization inventory and invalidate stale
   child caches before continuing.

Git HEAD is the only durable activation authority. A process or OS failure
during checkout may require ordinary Git recovery on the next run; Lazurio
detects and blocks unsafe states but does not promise unattended rollback.
Concurrent readers observing a multi-file Git checkout are a general runtime
snapshot or quiescence problem. If zero mixed-generation observation becomes a
hard requirement, it must be solved once for the whole runtime with an
immutable generation pointer or process quiescence, not with manifest-specific
shadow state.

## Rollout

### 0. Accept the Organization contract

DEV-6512 amended decisions 0026, 0031 and 0042 for the Organization contract.
Decision 0051 remains the Personalspace authority and is explicitly unchanged.
The resolver slice introduces no Organization writer or migration by itself.

The proposal and later rollout use a new Mission Control plan and DEV code.
They are independent of DEV-6439 and PR #129: DEV-6439 keeps its current
hosted-Organization Core/CLI/lifecycle scope and does not deprecate Organization or Personalspace
manifests. The new plan may consume its Core read-model patterns after they land
without becoming part of its implementation sequence.

### 1. Make readers compatible in small follow-up slices

1. Add a Core resolver with legacy-identical behavior.
2. Move Organization discovery to it.
3. Move Git inventory, update and worktrees to it.
4. Move Doctor composition to it and prove one child per mount.
5. Move CLI to the same normalized model.
6. Add the binding-aware exact target-tree gate to the Organization update
   entrypoint before any checkout mutation.

No resource may enter `transition` until all mutation-capable consumers use the
Core resolver and every supported Machine is covered by the target-tree update
gate. Each slice keeps existing files canonical and carries golden parity,
real-Organization smoke and Windows CI.

#### Consumer impact map at the resolver baseline

The map below is the exact direct-reader inventory at Lazurio `main`
`5859fe524a2042053c781641810527db04407d38`. It is an implementation gate, not
a second registry: each follow-up removes a direct document read by consuming
`resolveOrganizationRootDocuments` and its normalized resource instead.

| Follow-up owner | Direct consumers at this baseline | Required convergence |
| --- | --- | --- |
| Core compatibility adapters | `lazurio/organization-activation-lib.mjs`, `lazurio/organization-install-lib.mjs` | Already call the single resolver; they intentionally retain the legacy-only activation projection until the reader/update gate. |
| Launchpad discovery and diagnostics | `launchpad/src/discovery-lib.mjs`, `launchpad/src/diagnostics-lib.mjs`, `launchpad/src/git-inventory-lib.mjs`, `launchpad/src/doctor-children-lib.mjs`, `launchpad/src/module-location-repair-lib.mjs`, `launchpad/src/workspace-parity-runner.mjs` | Consume one normalized Organization resource, preserve fail-closed conflict, and compose exactly one Organization child Doctor per mount. |
| Lazurio CLI, update and Module policy | `lazurio/lib.mjs`, `lazurio/module-port-lib.mjs`, `lazurio/module-setup-lib.mjs` | Stop opening the legacy projection as authority; use the same normalized identity, policy and repository inventory. |
| Root scripts and worktree inventory | `scripts/worktree-create.mjs`, `scripts/lazurio-module-inventory.mjs`, `scripts/mission-control-trust-smoke.mjs`, `.agents/skills/worktree-development-discipline/scripts/worktree-inventory.mjs`, `.claude/skills/worktree-development-discipline/scripts/worktree-inventory.mjs` | Resolve the mount once through Core; keep the two tracked skill mirrors byte-identical. |
| Bootstrap follow-up | `lazurio/core/organization-scaffold-lib.mjs` | Done: the scaffold emits `lazurio.organization.json` plus its deterministic legacy compatibility projection, so a new root starts in `transition`. |

`launchpad/src/doctor-surface-lib.mjs`, `launchpad/src/module-folder-lib.mjs` and
`lazurio/core/module-location-repair-contract-lib.mjs` mention the legacy
filename only in user guidance or interface documentation; they are copy
follow-ups, not independent readers. `lazurio/lazurio.organization.v1.schema.json`
and `lazurio/core/organization-activation-lib.mjs` are the schema and resolver
authorities introduced by the first slice and therefore are not migration
consumers.

### 2. Distribute migration capability

The Lazurio distribution delivers the versioned Organization schema, resolver,
migrator and Doctor integration. OrganizationTemplate Sync delivers only the
scaffold/pointers and compatibility tests needed by an Organization. The
Organization manifest is Organization-owned and is never copied from the
template.

Personalspace receives its capability separately through Lazurio and
PersonalspaceTemplate. OrganizationTemplate never reads or migrates it.

### 3. Canary, then per-resource PRs

Migrate one canary Organization in a plan-owned worktree. The PR contains the
new canonical manifest and verified legacy projection. Old and new readers must
produce the same normalized inventory. Then repeat with one reviewed PR per
Organization. Pull/sync never authors or regenerates a manifest; it may only
validate and fast-forward to the exact reviewed target revision.

During `transition`, contributors edit the Lazurio file and regenerate the
legacy projection. Editing the legacy file directly always produces
`projection_drift` or `conflict`, and mutation remains blocked until repaired.

New bootstraps emit the Lazurio manifest plus a compatibility projection while
the supported window requires it. Template `kind: template` remains preserved
and cannot become an actionable Organization.

### 4. Finalize later

`--finalize` remains unavailable — the shipped command refuses it with
`finalize_not_implemented` — until a separate accepted design proves reader
readiness for online, offline and returning Machines and a live-verifiable
identity anchor for the canonical-only root. Finalization then
requires no conflicts, cross-platform regeneration tests and an owner-approved
PR for the exact Organization or Personalspace.

Legacy reader removal is a later major compatibility change, never part of the
first migration PR.

## Required evidence

1. Golden normalization for remote-active, local-first and template
   Organizations.
2. Golden normalization for Personalspace variants without exporting private
   content.
3. All six states across Core and each consumer adapter.
4. One resource and one child Doctor when both files exist.
5. Old-reader compatibility against generated projections.
6. Unknown-field and lossy-mapping refusal.
7. Authoring interruption remains a visible fail-closed Git worktree state and
   deterministic rerun restores parity without hidden transaction state.
8. Windows/macOS/Linux per-file atomic replacement, path, case and projection
   behavior.
9. Exact target OID pinning plus proof that incompatible content, identity or
   remote drift blocks before stash, switch or pull; interrupted Git updates
   remain recoverable by the ordinary next-run Git gates.
10. Read-only smoke over all available Organizations without cross-Organization
   output.
11. Catalog projection proving that `diagnostics-only` slots remain in Doctor
    and materialization inventory but never become normal Module cards, while
    Module and application descriptions preserve their declared precedence.
12. Template ownership: mechanisms managed; manifests resource-owned.

## Non-goals

- No file rename or runtime behavior change in this proposal PR.
- No Forge, Cursor Origin, GitLab or self-hosted Forge implementation.
- No new IAM, daemon, state store, Dashboard authority or Launchpad parser.
- No filename/schema migration of `modules.manifest.json`, no migration of
  `launchpad.gen3.json` and no migration of Module runtime declarations.
- No business/legal profile decomposition hidden inside filename migration.
- No Personalspace rollout coupled to an Organization rollout.
- No broad rename PR; implementation follows as small, reversible plans.

## Review questions

Reviewers should answer explicitly:

1. Accept the three filenames and internal schema-version rule?
2. Accept Core ownership and consumer-only Launchpad/Dashboard adapters?
3. Accept the generated legacy projection and distinct repairable
   `projection_drift` state until reader readiness is provable?
4. Preserve current Organization-owned sections in v1, except eliminating the
   deprecated duplicate `modules[]` surface?
5. Keep `modules.manifest.json` as the only v1 repository-slot inventory and
   materialization authority, including Core-normalized catalog presentation,
   without treating every listed repository as a Module?
6. Keep local runtime fully independent of any Dashboard lookup index?
7. Keep `--finalize` blocked pending a separate Machine-readiness mechanism?
8. Accept Personalspace naming now but implement its migration separately?

## Independent review

Claude Fable 5 reviewed the proposal and current contracts on 2026-08-18. Its
initial verdict was **ACCEPT WITH CHANGES** and this revision incorporates its
blocking findings: Dashboard scope, unchanged Doctor schema, template-kind
preservation, plan-owned worktree writes, Core deduplication/consumer ordering,
canonical projection drift and the explicitly blocked finalization gate. Final
review evidence belongs to the PR, not to this proposal's own authority.

The active DEV-6439 architecture task independently reviewed the live import
graph and agreed with the direction while requiring a separate Mission Control
plan, independence from PR #129, verified/unverified Forge binding, canonical
projection drift, extension-safe migration, a Personalspace-private worktree
contract and Lazurio-owned executable tooling. This revision incorporates those
requirements.
