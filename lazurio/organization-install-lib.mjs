import { lstat, readFile, readdir, realpath } from "node:fs/promises";
import { dirname, join, posix, resolve } from "node:path";

import {
  GIT_LOCAL_TIMEOUT_MS,
  materializeGitCheckout,
} from "./core/git-materialization-lib.mjs";
import {
  createTrustedGitHubProvider,
  readGitHubRepositoryJsonDocument,
  runTrustedGitHubCliSync,
} from "./core/github-provider-lib.mjs";
import {
  ORGANIZATION_INSTALL_ROLES,
  githubRoleReadinessNotRequested,
  organizationInstallRoleGateLabel,
  organizationInstallRoleIdentifier,
  resolveOrganizationInstallRoleOption,
  githubRoleReadinessUnavailable,
  isValidGitHubRoleReadiness,
  observeGitHubRoleReadiness,
} from "./core/github-builder-readiness-lib.mjs";
import { resolveGitHubCliExecutableOnPath } from "./core/toolchain-lib.mjs";
import {
  brokeredAuthStatusSatisfied,
  brokeredGitHubIdentity,
  brokeredGitHubProviderContext,
  brokeredRepositoryAllowed,
} from "./core/brokered-github-lib.mjs";
import {
  ORGANIZATION_ACTIVATABLE_MANIFEST_FORMATS,
  resolveOrganizationRootDocuments,
} from "./core/organization-activation-lib.mjs";
import { readOrganizationRoot } from "./core/organization-root-reader-lib.mjs";
import {
  ORGANIZATION_ROOT_REPOSITORY_GENERATIONS,
  organizationRootDeclaresItself,
  organizationRootRepositoryName,
  parseOrganizationRootRepositoryName,
  selectOrganizationRootRepository,
} from "./core/organization-root-repository-lib.mjs";
import { isValidOrganizationForgeBinding } from "./core/organization-scaffold-lib.mjs";
import {
  classifyOrganizationSlotAccess,
  githubRepositoryCoordinate,
  isOrganizationRepositoryDbSlot,
  normalizeOrganizationSlotPath,
  organizationGuestSlotDeclarationIssues,
  organizationSlotHomeOrganization,
  organizationSlotRepositoryBranch,
  organizationSlotRepositoryRemote,
  organizationSlotScope,
  organizationSlotTeams,
} from "./core/organization-slot-scope-lib.mjs";
import { isSamePath } from "./core/path-boundary-lib.mjs";
import {
  createHostedWorkspaceConfiguration,
  hostedTeamSelectsModule,
  hostedWorkspaceConfigurationFromEnvironment,
} from "./runtime/hosted-app-url-lib.mjs";
import { runIsolatedLazurioUpdate } from "./runtime/lazurio-update-runner-lib.mjs";
import {
  runGit,
  runGitInPinnedTemporaryChild,
  safeGitRemoteEnv,
} from "./runtime/git-lib.mjs";

export const ORGANIZATION_INSTALL_REPORT_SCHEMA = "lazurio.organization.install.v0";
export const ORGANIZATION_INSTALL_STATES = Object.freeze(["current", "updated", "blocked"]);
export const ORGANIZATION_INSTALL_RESTRICTED_SLOT_SCOPES = Object.freeze(["include", "exclude"]);

const githubLoginPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/u;

export async function installOrganization({
  rootPath,
  githubLogin,
  role = null,
  expectedOrganizationId = null,
  expectedRootRepository = null,
  expectedRepositoryId = null,
  platform = process.platform,
  environment = process.env,
  deps = {},
} = {}) {
  if (!rootPath) throw new TypeError("Organization install requires a Lazurio Root.");
  const locator = normalizeGitHubLogin(githubLogin);
  const requestedRole = normalizeOptionalInstallRole(role);
  // Explicitní Admin instalace (bez --role) je jediný opt-in pro absentní
  // restricted sloty. Role-scoped instalace je vyloučí bez provider operace;
  // běžný `lazurio update` je vždy jen odloží (`defer`).
  const restrictedSlotPolicy = installRestrictedSlotPolicy(requestedRole);
  const scope = freeze({ role: requestedRole, restricted_slots: restrictedSlotPolicy });
  const expectedId = normalizeOptionalOrganizationId(expectedOrganizationId);
  const binding = expectedRootBinding(locator, expectedId, expectedRootRepository, expectedRepositoryId);
  const absoluteRoot = resolve(rootPath);
  const observe = deps.observe ?? observeOrganizationInstallSource;
  const reobserve = deps.reobserve ?? observeOrganizationInstallIdentity;
  const run = deps.runGit ?? runGit;
  const runPinnedChild = deps.runPinnedChild ?? runGitInPinnedTemporaryChild;
  const runUpdate = deps.runUpdate ?? runIsolatedLazurioUpdate;
  const installRepositoryDb = deps.installRepositoryDb ?? installOrganizationRepositoryDbMounts;

  const localRoot = await verifyInstallRootBoundary(absoluteRoot);
  if (!localRoot.ok) {
    return blockedReport({
      rootPath: absoluteRoot,
      locator,
      role: requestedRole,
      scope,
      root: rootOutcome("blocked", localRoot.code, provisionalOrganizationPath(locator, binding?.name), localRoot.message),
    });
  }

  const source = await observe({
    githubLogin: locator,
    role: requestedRole,
    expectedOrganizationId: expectedId,
    expectedRootRepository,
    expectedRepositoryId,
    platform,
    environment,
    resolveGitHubCli: deps.resolveGitHubCli,
    runGitHubCli: deps.runGitHubCli,
  });
  if (!source.ok) {
    return blockedReport({
      rootPath: absoluteRoot, locator, role: requestedRole, scope, source,
      root: binding && rootOutcome("blocked", source.code, provisionalOrganizationPath(locator, binding.name), source.message),
    });
  }
  if (requestedRole !== null && source.access?.status !== "ready") {
    return blockedReport({
      rootPath: absoluteRoot,
      locator,
      role: requestedRole,
      scope,
      source: {
        ...source,
        ok: false,
        code: roleAccessNotReadyCode(requestedRole),
        message: roleAccessNotReadyMessage(requestedRole),
      },
    });
  }
  if (expectedId !== null && source.organization.id !== expectedId) {
    return blockedReport({
      rootPath: absoluteRoot,
      locator,
      role: requestedRole,
      scope,
      source,
      root: rootOutcome(
        "blocked",
        "organization_identity_mismatch",
        provisionalOrganizationPath(source.organization.login, source.repository?.name),
        "GitHub Organization login už neodpovídá očekávané immutable identitě.",
      ),
    });
  }

  if (binding && !matchesExpectedRepository(source.repository, binding)) {
    return blockedReport({
      rootPath: absoluteRoot, locator, role: requestedRole, scope, source,
      root: rootOutcome("blocked", "root_repository_identity_mismatch", provisionalOrganizationPath(locator, binding.name),
        "Repozitář neodpovídá očekávanému kořeni Organizace."),
    });
  }

  // The folder is not derived from the repository name alone (LZD-0041 G1,
  // decision N2): an Environment keeps `organizations/X_GEN3` while its origin
  // already points at `X_GEN4` until the folder is renamed, and a new install
  // of a GEN4 root gets `organizations/X_GEN4`.
  const mount = await resolveOrganizationMount({
    organizationsPath: join(absoluteRoot, "organizations"),
    login: source.organization.login,
    repositoryName: source.repository.name,
    stat: deps.lstat ?? lstatOrNull,
  });
  if (!mount.ok) {
    return blockedReport({
      rootPath: absoluteRoot,
      locator,
      role: requestedRole,
      scope,
      source,
      root: rootOutcome("blocked", mount.code, provisionalOrganizationPath(source.organization.login, source.repository.name), mount.message),
    });
  }
  const targetName = mount.folderName;
  const organizationPath = `organizations/${targetName}`;
  const targetPath = join(absoluteRoot, organizationPath);
  const caseCollision = await caseFoldedOrganizationTarget({
    organizationsPath: join(absoluteRoot, "organizations"),
    targetName,
    // Both generation names count (LZD-0041 G1): `exampleorganization_GEN3`
    // collides with a target `ExampleOrganization_GEN4` as much as with
    // `ExampleOrganization_GEN3`, so a second root is never materialized.
    otherNames: ORGANIZATION_ROOT_REPOSITORY_GENERATIONS
      .map((generation) => organizationRootRepositoryName(source.organization.login, generation)),
    readDirectory: deps.readDirectory ?? readdir,
  });
  if (caseCollision) {
    return blockedReport({
      rootPath: absoluteRoot,
      locator,
      role: requestedRole,
      scope,
      source,
      root: rootOutcome(
        "blocked",
        "materialization_target_case_collision",
        organizationPath,
        `Cílová Organization koliduje s existující cestou ${caseCollision}.`,
      ),
    });
  }
  const existing = await lstatOrNull(targetPath);
  let rootResult;
  if (existing) {
    if (existing.isSymbolicLink() || !existing.isDirectory()) {
      return blockedReport({
        rootPath: absoluteRoot,
        locator,
        role: requestedRole,
        scope,
        source,
        root: rootOutcome("blocked", "root_target_unsafe", organizationPath),
      });
    }
    const verification = await verifyOrganizationRootCheckout({
      path: targetPath,
      source,
      binding,
      run,
    });
    if (!verification.ok) {
      return blockedReport({
        rootPath: absoluteRoot,
        locator,
        role: requestedRole,
        scope,
        source,
        root: rootOutcome("blocked", verification.code, organizationPath, verification.message),
      });
    }
    const identity = await reobserveSourceIdentity({
      source,
      platform,
      environment,
      deps,
      reobserve,
    });
    if (!identity.ok) {
      return blockedReport({
        rootPath: absoluteRoot,
        locator,
        role: requestedRole,
        scope,
        source,
        root: rootOutcome("blocked", identity.code, organizationPath, identity.message),
      });
    }
    rootResult = rootOutcome("current", "root_current", organizationPath);
  } else {
    const materialized = await materializeGitCheckout({
      mode: "organization-root",
      boundaryRoot: absoluteRoot,
      targetPath,
      remote: source.repository.read_url,
      branch: source.repository.default_branch,
      run,
      runPinnedChild,
      remoteEnvironment: safeGitRemoteEnv(platform),
      verifyStaged: async ({ path }) => {
        const checkout = await verifyOrganizationRootCheckout({ path, source, binding, run });
        if (!checkout.ok) return checkout;
        return reobserveSourceIdentity({
          source,
          platform,
          environment,
          deps,
          reobserve,
        });
      },
      deps: deps.materialization,
    });
    if (!materialized.ok) {
      return blockedReport({
        rootPath: absoluteRoot,
        locator,
        source,
        role: requestedRole,
        scope,
        root: rootOutcome(
          "blocked",
          materialized.code ?? "root_materialization_failed",
          organizationPath,
          materialized.message,
        ),
      });
    }
    rootResult = rootOutcome("updated", "root_materialized", organizationPath);
  }

  const organization = organizationInventoryDescriptor({ source, organizationPath });
  let convergence = await runUpdate({ rootPath: absoluteRoot, organizations: [organization], restrictedSlotPolicy });
  const blockers = (convergence.results ?? []).filter((result) => result.state === "blocked");
  if (convergence.state !== "blocked" || (blockers.length > 0 && blockers.every((result) => result.reason === "managed_checkout_not_repository"))) {
    const recovered = await recoverOrganizationRepositoryDbParent({
      rootPath: absoluteRoot, organizationPath, organizationRoot: targetPath,
      source, platform, run, runPinnedChild, materializationDeps: deps.materialization, restrictedSlotPolicy,
    });
    if (recovered?.state === "updated") {
      convergence = appendConvergenceResults(await runUpdate({ rootPath: absoluteRoot, organizations: [organization], restrictedSlotPolicy }), [recovered]);
    } else if (recovered) convergence = appendConvergenceResults(convergence, [recovered]);
  }

  if (convergence.state !== "blocked") {
    let hostedWorkspace;
    try {
      hostedWorkspace = hostedWorkspaceConfigurationFromEnvironment(environment);
    } catch (error) {
      hostedWorkspace = null;
      convergence = appendConvergenceResults(convergence, [repositoryDbBlockedResult({
        source,
        organizationPath,
        reason: "workspace_configuration_invalid",
        message: error.message,
      })]);
    }
    if (hostedWorkspace) convergence = appendConvergenceResults(convergence, await installRepositoryDb({
      rootPath: absoluteRoot,
      organizationPath,
      organizationRoot: targetPath,
      source,
      platform,
      run,
      runPinnedChild,
      materializationDeps: deps.materialization,
      restrictedSlotPolicy,
      hostedWorkspace,
    }));
  }
  const state = convergence.state === "blocked"
    ? "blocked"
    : rootResult.state === "updated" || convergence.state === "updated"
      ? "updated"
      : "current";
  const report = freeze({
    schema_version: ORGANIZATION_INSTALL_REPORT_SCHEMA,
    state,
    ok: state !== "blocked",
    root: absoluteRoot,
    organization: organizationIdentity(source, locator),
    access: source.access ?? githubRoleReadinessNotRequested(),
    scope,
    target: rootResult,
    convergence,
  });
  if (!isValidOrganizationInstallReport(report)) {
    throw new Error("Organization install produced an invalid report.");
  }
  return report;
}

async function recoverOrganizationRepositoryDbParent({ rootPath, organizationPath, organizationRoot, source, platform, run, runPinnedChild, materializationDeps, restrictedSlotPolicy = "include" }) {
  const resolution = readOrganizationRoot({ organizationRoot });
  if (!["current", "legacy", "transition"].includes(resolution.state) || resolution.resource_count !== 1) return null;
  const inventory = resolution.resource?.repository_inventory ?? [];
  const slots = inventory.filter((slot) => slot.path === "mission-control/db" && slot.status === "active" && slot.materialization === "repository_db_mount");
  if (slots.length !== 1) return null;
  const slot = slots[0];
  // Db-first recovery klonuje parent app-code. Nad restricted nebo malformed
  // Mission Control hranicí ji role-scoped install nikdy nespustí; výsledek
  // pravdivě vrátí repository-db krok níže.
  if (repositoryDbScopeResult({
    source,
    organizationPath,
    slot,
    parentSlot: inventory.filter((candidate) => normalizeOrganizationSlotPath(candidate?.path) === "mission-control")[0] ?? null,
    restrictedSlotPolicy,
  })) return null;
  const parentPath = join(organizationRoot, "mission-control");
  const parent = await lstatOrNull(parentPath);
  if (!parent || await lstatOrNull(join(parentPath, ".git")) || !await lstatOrNull(join(parentPath, "db"))) return null;
  const identity = { ...repositoryDbResultIdentity({ source, organizationPath, slot }), repo_key: `${source.organization.login}::mission-control`, module: "mission-control", path: `${organizationPath}/mission-control` };
  const fail = (reason, message) => ({ ...identity, state: "blocked", reason, message });
  if (platform !== "darwin") return fail("repository_parent_recovery_platform_unsupported", "Doplnění app-code nad existujícím db je zatím podporované jen na macOS; obsah zůstal nedotčený.");
  const validation = await validateOrganizationRepositoryDbMount({ rootPath, organizationPath, organizationRoot, source, slot, repositoryInventory: inventory, run, requireParentCheckout: false });
  if (!validation.ok) return fail(validation.code, validation.message);
  const parentSlot = validation.parentSlot;
  const parentRemote = organizationSlotRepositoryRemote(parentSlot, "mission-control");
  const parentBranch = organizationSlotRepositoryBranch(parentSlot, "mission-control");
  const coordinate = githubRepositoryCoordinate(parentRemote);
  if (!coordinate || coordinate.owner.toLowerCase() !== source.organization.login.toLowerCase() || coordinate.repository !== parentSlot.slug || parentBranch !== "main") {
    return fail("repository_parent_manifest_invalid", "Parent app-code nemá přesné Organization-owned repo a main branch.");
  }
  const contents = await readdir(parentPath);
  if (contents.length !== 1 || contents[0] !== "db") return fail("repository_parent_recovery_content_unknown", "Db-first parent obsahuje neznámé položky; instalace nic nepřepsala.");
  const data = await verifyExistingRepositoryDbCheckout({ targetPath: validation.targetPath, remote: validation.remote, branch: validation.branch, run });
  if (!data.ok) return fail(data.code, data.message);
  const before = await lstat(validation.targetPath);
  const result = await materializeGitCheckout({
    mode: "repository-db-parent", boundaryRoot: organizationRoot, targetPath: parentPath,
    remote: parentRemote, branch: parentBranch, run, runPinnedChild,
    remoteEnvironment: safeGitRemoteEnv(platform), deps: materializationDeps,
    verifyStaged: async ({ path }) => {
      const [ignore, tracked, liveData] = await Promise.all([
        run(["check-ignore", "--quiet", "--no-index", "--", "db/"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
        run(["ls-files", "--", "db"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
        verifyExistingRepositoryDbCheckout({ targetPath: validation.targetPath, remote: validation.remote, branch: validation.branch, run }),
      ]);
      const current = await lstat(validation.targetPath);
      if (!ignore.ok || !tracked.ok || tracked.stdout || !liveData.ok || liveData.head !== data.head || current.dev !== before.dev || current.ino !== before.ino) {
        return providerFailure("repository_parent_db_preservation_failed", "Staged app-code neignoruje db nebo se canonical db změnilo; nic se nepublikovalo.");
      }
      return { ok: true };
    },
  });
  if (!result.ok) return fail(result.code, result.message);
  const after = await lstat(validation.targetPath);
  const verified = await verifyExistingRepositoryDbCheckout({ targetPath: validation.targetPath, remote: validation.remote, branch: validation.branch, run });
  if (!verified.ok || verified.head !== data.head || before.dev !== after.dev || before.ino !== after.ino) return fail("repository_db_changed_during_parent_recovery", "App-code byl doplněn, ale souběžná změna db vyžaduje kontrolu; data nebyla přepisována.");
  return { ...identity, state: "updated", reason: "repository_parent_recovered", message: "App-code byl doplněn nad existujícím db; canonical cesta, inode i HEAD dat zůstaly zachované.", head: result.head, actions: ["materialize"] };
}

// Role readiness covers what this install materializes. On a hosted
// Organization Machine that is the root, its root slots and the Workspace
// Modules its Team selects through the same `hostedTeamSelectsModule`
// predicate as the scoped `lazurio update`; a nested Workspace slot (such as
// `workspace/<module>/db`) follows its declared parent Module exactly like the
// repository-db step below. Productionspace is never materialized by install.
// Every other profile keeps the full Organization scope.
export function hostedInstallSlotScope(hostedWorkspace) {
  if (hostedWorkspace?.profile !== "hosted" || hostedWorkspace.scope !== "organization") {
    return () => true;
  }
  return (slot, inventory = []) => {
    const path = normalizeOrganizationSlotPath(slot?.path);
    if (!path) return true;
    const space = organizationSlotScope(slot, path);
    if (space === "root") return true;
    if (space !== "workspace") return false;
    const parentPath = posix.dirname(path);
    const parents = inventory.filter((candidate) => normalizeOrganizationSlotPath(candidate?.path) === parentPath);
    const parent = parents.length === 1 && organizationSlotScope(parents[0], parentPath) === "workspace"
      ? parents[0]
      : null;
    return hostedTeamSelectsModule(
      hostedWorkspace,
      parent ? organizationSlotTeams(parent, parentPath) : organizationSlotTeams(slot, path),
    );
  };
}

// A hosted Organization Machine installs only its own Organization and a Team
// that Organization declares, the same binding the scoped update enforces
// ("Hosted Workspace Team is not declared by its Organization"). It is checked
// against the verified root manifest before readiness narrows its scope and
// before any root materialization; an invalid or foreign binding fails closed
// instead of widening or narrowing the scope.
function installHostedWorkspace(environment, resource) {
  let hostedWorkspace;
  try {
    hostedWorkspace = hostedWorkspaceConfigurationFromEnvironment(environment);
  } catch (error) {
    return providerFailure("workspace_configuration_invalid", error.message);
  }
  if (hostedWorkspace.profile !== "hosted" || hostedWorkspace.scope !== "organization") {
    return { ok: true, hostedWorkspace };
  }
  const organizationSlug = resource?.organization?.slug ?? null;
  if (hostedWorkspace.organization_slug !== organizationSlug) {
    return providerFailure(
      "hosted_organization_mismatch",
      `Hostovaná Mašina patří Organizaci '${hostedWorkspace.organization_slug}', ne instalované '${organizationSlug}'; instalace nic nematerializovala.`,
    );
  }
  const teams = (Array.isArray(resource?.teams) ? resource.teams : []).map((team) => team?.slug);
  if (!teams.includes(hostedWorkspace.team_id)) {
    return providerFailure(
      "hosted_team_not_declared",
      `Team hostované Mašiny '${hostedWorkspace.team_id}' Organization manifest nedeklaruje; instalace nic nematerializovala.`,
    );
  }
  return { ok: true, hostedWorkspace };
}

// General `lazurio update` intentionally excludes repository-db checkouts from
// its Git action inventory. The explicit Organization install command is the
// bounded bootstrap authority: it may materialize active declared mounts only
// at mission-control/db or canonical workspace/<module>/db under the exact
// managed Git parent. Deprecated modules/<module>/db remains readable by the
// shared compatibility matcher but is never materialized. The installer never
// gains repository-db commit/publish or ongoing sync authority.
export async function installOrganizationRepositoryDbMounts({
  rootPath,
  organizationPath,
  organizationRoot,
  source,
  platform = process.platform,
  run = runGit,
  runPinnedChild = runGitInPinnedTemporaryChild,
  materializationDeps = {},
  restrictedSlotPolicy = "include",
  hostedWorkspace = createHostedWorkspaceConfiguration(),
} = {}) {
  if (!ORGANIZATION_INSTALL_RESTRICTED_SLOT_SCOPES.includes(restrictedSlotPolicy)) {
    throw new TypeError("Repository-db install restrictedSlotPolicy must be include or exclude.");
  }
  let resolution;
  try {
    resolution = readOrganizationRoot({ organizationRoot });
  } catch {
    return [repositoryDbBlockedResult({
      source,
      organizationPath,
      reason: "repository_db_manifest_invalid",
      message: "Organization root nemá čitelné manifesty pro repository-db instalaci.",
    })];
  }
  if (
    !["current", "legacy", "transition"].includes(resolution.state)
    || resolution.resource_count !== 1
    || !Array.isArray(resolution.resource?.repository_inventory)
  ) {
    return [repositoryDbBlockedResult({
      source,
      organizationPath,
      reason: "repository_db_manifest_invalid",
      message: "Organization root nemá jednoznačný validní repository inventory pro repository-db instalaci.",
    })];
  }
  const repositoryInventory = resolution.resource?.repository_inventory ?? [];
  const missionControlSlots = repositoryInventory
    .filter((slot) => normalizeOrganizationSlotPath(slot?.path) === "mission-control");
  const missionControlRepositoryDbSlots = repositoryInventory
    .filter((slot) => normalizeOrganizationSlotPath(slot?.path) === "mission-control/db");

  // A plain Organization scaffold may not have Mission Control at all. Once
  // either side of the app/data boundary is declared, however, an explicit
  // install must not claim convergence while leaving its required data mount
  // absent, inactive, or under the wrong materialization contract.
  if (missionControlSlots.length > 0 || missionControlRepositoryDbSlots.length > 0) {
    if (missionControlSlots.length !== 1) {
      return [repositoryDbBlockedResult({
        source,
        organizationPath,
        reason: "repository_db_parent_invalid",
        message: "Mission Control boundary nemá právě jeden deklarovaný parent repozitář.",
      })];
    }
    if (missionControlRepositoryDbSlots.length === 0) {
      return [repositoryDbBlockedResult({
        source,
        organizationPath,
        reason: "repository_db_required_missing",
        message: "Deklarovaný Mission Control nemá povinný mission-control/db repository-db mount.",
      })];
    }
    if (missionControlRepositoryDbSlots.length !== 1) {
      return [repositoryDbBlockedResult({
        source,
        organizationPath,
        reason: "repository_db_manifest_invalid",
        message: "Mission Control deklaruje více než jeden mission-control/db repository-db mount.",
      })];
    }
    const [missionControlRepositoryDb] = missionControlRepositoryDbSlots;
    if (missionControlRepositoryDb?.status !== "active") {
      return [repositoryDbBlockedResult({
        source,
        organizationPath,
        slot: missionControlRepositoryDb,
        reason: "repository_db_not_active",
        message: "Mission Control repository-db mount musí být přesně aktivní mission-control/db.",
      })];
    }
    if (missionControlRepositoryDb.materialization !== "repository_db_mount") {
      return [repositoryDbBlockedResult({
        source,
        organizationPath,
        slot: missionControlRepositoryDb,
        reason: "repository_db_materialization_invalid",
        message: "Aktivní mission-control/db musí používat materialization: repository_db_mount.",
      })];
    }
  }

  const repositoryDbSlots = repositoryInventory
    .filter((slot) => activeRepositoryDbDeclaration(slot))
    .sort((left, right) => String(left.path).localeCompare(String(right.path)));
  const results = [];
  for (const slot of repositoryDbSlots) {
    const parentPath = posix.dirname(normalizeOrganizationSlotPath(slot?.path) ?? "");
    const parentSlots = repositoryInventory
      .filter((candidate) => normalizeOrganizationSlotPath(candidate?.path) === parentPath);
    const parentSlot = parentSlots.length === 1 ? parentSlots[0] : null;
    // A Workspace data mount follows its parent Module's hosted Team work
    // selection, exactly as `lazurio update` leaves that parent unselected.
    // Mission Control's root data mount has no Team and stays in scope.
    if (
      parentSlot
      && organizationSlotScope(parentSlot, parentPath) === "workspace"
      && !hostedTeamSelectsModule(hostedWorkspace, organizationSlotTeams(parentSlot, parentPath))
    ) continue;
    const scoped = repositoryDbScopeResult({
      source,
      organizationPath,
      slot,
      parentSlot,
      restrictedSlotPolicy,
    });
    if (scoped) {
      results.push(scoped);
      continue;
    }
    results.push(await installOrganizationRepositoryDbMount({
      rootPath,
      organizationPath,
      organizationRoot,
      source,
      slot,
      repositoryInventory,
      platform,
      run,
      runPinnedChild,
      materializationDeps,
    }));
  }
  return results;
}

function activeRepositoryDbDeclaration(slot) {
  if (slot?.status !== "active") return false;
  const sourceOfTruth = typeof slot.source_of_truth === "string"
    ? slot.source_of_truth.trim().toLowerCase()
    : "";
  return slot.materialization === "repository_db_mount"
    || sourceOfTruth.startsWith("repository-db:");
}

async function installOrganizationRepositoryDbMount({
  rootPath,
  organizationPath,
  organizationRoot,
  source,
  slot,
  repositoryInventory,
  platform,
  run,
  runPinnedChild,
  materializationDeps,
}) {
  const identity = repositoryDbResultIdentity({ source, organizationPath, slot });
  const validation = await validateOrganizationRepositoryDbMount({
    rootPath,
    organizationPath,
    organizationRoot,
    source,
    slot,
    repositoryInventory,
    run,
  });
  if (!validation.ok) {
    return { ...identity, state: "blocked", reason: validation.code, message: validation.message };
  }
  const existing = await lstatOrNull(validation.targetPath);
  if (existing) {
    const verification = await verifyExistingRepositoryDbCheckout({
      targetPath: validation.targetPath,
      remote: validation.remote,
      branch: validation.branch,
      run,
    });
    if (!verification.ok) {
      return { ...identity, state: "blocked", reason: verification.code, message: verification.message };
    }
    return {
      ...identity,
      state: "current",
      reason: "repository_db_current",
      message: "Deklarovaný repository-db checkout je přítomný, čistý a odpovídá remote i branchi.",
      head: verification.head,
    };
  }
  const materialized = await materializeGitCheckout({
    mode: "nested-repo",
    boundaryRoot: organizationRoot,
    targetPath: validation.targetPath,
    remote: validation.remote,
    branch: validation.branch,
    run,
    runPinnedChild,
    remoteEnvironment: safeGitRemoteEnv(platform),
    verifyStaged: ({ path: stagingPath }) => (
      isSamePath(dirname(stagingPath), validation.parentRealPath)
        ? { ok: true }
        : providerFailure(
            "repository_db_parent_identity_changed",
            "Parent repository-db mountu se během materializace fyzicky změnil.",
          )
    ),
    deps: materializationDeps,
  });
  if (!materialized.ok) {
    return {
      ...identity,
      state: "blocked",
      reason: materialized.code ?? "repository_db_materialization_failed",
      message: materialized.message,
    };
  }
  return {
    ...identity,
    state: "updated",
    reason: "repository_db_materialized",
    message: "Repository-db checkout byl ověřený a atomicky materializovaný explicitní Organization instalací.",
    head: materialized.head,
    actions: ["materialize"],
  };
}

async function validateOrganizationRepositoryDbMount({
  rootPath,
  organizationPath,
  organizationRoot,
  source,
  slot,
  repositoryInventory,
  run,
  requireParentCheckout = true,
}) {
  const path = normalizeOrganizationSlotPath(slot?.path);
  const remote = organizationSlotRepositoryRemote(slot, path);
  const branch = organizationSlotRepositoryBranch(slot, path);
  const coordinate = githubRepositoryCoordinate(remote);
  const sourceOfTruth = typeof slot?.source_of_truth === "string" ? slot.source_of_truth.trim() : "";
  const organizationLogin = source?.organization?.login;
  // Hostující data mount (DEV-6694) patří domovské Organizaci: jeho remote
  // vlastní home_organization, ne hostitel. Neplatná deklarace se neklonuje.
  const guestDeclarationIssues = organizationGuestSlotDeclarationIssues(slot, { githubOrg: organizationLogin });
  if (guestDeclarationIssues.length > 0) {
    return providerFailure(
      "repository_db_manifest_invalid",
      `Hostující repository-db mount má neplatnou deklaraci: ${guestDeclarationIssues.map((issue) => issue.detail).join("; ")}.`,
    );
  }
  const homeOrganization = organizationSlotHomeOrganization(slot);
  const expectedOwner = homeOrganization ?? organizationLogin;
  const isMissionControlRepositoryDb = path === "mission-control/db";
  const isCanonicalWorkspaceRepositoryDb = typeof path === "string"
    && path.startsWith("workspace/")
    && isOrganizationRepositoryDbSlot(slot, path);
  if (slot?.status !== "active") {
    return providerFailure("repository_db_not_active", "Repository-db mount musí být aktivní.");
  }
  if (slot.materialization !== "repository_db_mount") {
    return providerFailure(
      "repository_db_materialization_invalid",
      "Aktivní repository-db slot musí používat materialization: repository_db_mount.",
    );
  }
  if (
    !path
    || path !== slot.path
    || !(isMissionControlRepositoryDb || isCanonicalWorkspaceRepositoryDb)
    || !/^repository-db:[a-z0-9]+(?:[._-][a-z0-9]+)*$/u.test(sourceOfTruth)
    || typeof remote !== "string"
    || typeof branch !== "string"
    || !coordinate
    || coordinate.owner.toLowerCase() !== String(expectedOwner).toLowerCase()
    || coordinate.repository !== slot.slug
  ) {
    return providerFailure(
      "repository_db_manifest_invalid",
      "Aktivní repository-db mount nemá úplné a shodné Organization-owned path, remote, branch a repository-db souřadnice.",
    );
  }
  const targetPath = resolve(organizationRoot, path);
  const expectedTargetPath = resolve(rootPath, organizationPath, path);
  if (!isSamePath(targetPath, expectedTargetPath)) {
    return providerFailure("repository_db_path_forbidden", "Repository-db target neleží v deklarovaném Organization rootu.");
  }
  const parentSlotPath = posix.dirname(path);
  const parentSlots = (Array.isArray(repositoryInventory) ? repositoryInventory : [])
    .filter((candidate) => normalizeOrganizationSlotPath(candidate?.path) === parentSlotPath);
  const parentSlot = parentSlots.length === 1 ? parentSlots[0] : null;
  if (
    !parentSlot
    || parentSlot.path !== parentSlotPath
    || parentSlot.status !== "active"
    || (organizationSlotHomeOrganization(parentSlot) ?? "").toLowerCase() !== (homeOrganization ?? "").toLowerCase()
    || (isMissionControlRepositoryDb
      ? parentSlot.materialization !== "doctor_managed_nested_repo"
        || organizationSlotScope(parentSlot, parentSlotPath) !== "root"
      : organizationSlotScope(parentSlot, parentSlotPath) !== "workspace")
  ) {
    return providerFailure(
      "repository_db_parent_invalid",
      "Repository-db mount nemá právě jeden aktivní deklarovaný parent repozitář ve stejné spravované hranici.",
    );
  }
  const parentPath = dirname(targetPath);
  const expectedParentPath = resolve(rootPath, organizationPath, parentSlotPath);
  if (!isSamePath(parentPath, expectedParentPath)) {
    return providerFailure("repository_db_parent_forbidden", "Parent repository-db mountu neleží v deklarovaném Organization rootu.");
  }
  const parent = await lstatOrNull(parentPath);
  if (!parent?.isDirectory() || parent.isSymbolicLink()) {
    return providerFailure(
      "repository_db_parent_missing",
      "Repository-db parent repozitář ještě není bezpečně materializovaný.",
    );
  }
  if (!requireParentCheckout) return { ok: true, targetPath, remote, branch, parentPath, parentSlot };
  const [parentRoot, ignore, ref] = await Promise.all([
    run(["rev-parse", "--show-toplevel"], {
      cwd: parentPath,
      timeoutMs: GIT_LOCAL_TIMEOUT_MS,
    }),
    run(["check-ignore", "--quiet", "--no-index", "--", `${posix.basename(path)}/`], {
      cwd: parentPath,
      timeoutMs: GIT_LOCAL_TIMEOUT_MS,
    }),
    run(["check-ref-format", "--branch", branch], {
      cwd: organizationRoot,
      timeoutMs: GIT_LOCAL_TIMEOUT_MS,
    }),
  ]);
  if (!parentRoot.ok) {
    return providerFailure(
      "repository_db_parent_not_repository",
      "Repository-db parent není ověřitelný Git checkout.",
    );
  }
  let parentRealPath;
  let parentRootRealPath;
  try {
    [parentRealPath, parentRootRealPath] = await Promise.all([
      realpath(parentPath),
      realpath(parentRoot.stdout),
    ]);
  } catch {
    return providerFailure(
      "repository_db_parent_unverifiable",
      "Repository-db parent nemá ověřitelnou kanonickou cestu.",
    );
  }
  if (!isSamePath(parentRealPath, parentRootRealPath)) {
    return providerFailure(
      "repository_db_parent_not_repository",
      "Repository-db parent není kořenem deklarovaného Git checkoutu.",
    );
  }
  if (!ignore.ok) {
    return providerFailure("repository_db_target_not_ignored", "Repository-db target není gitignored ve svém parent repozitáři.");
  }
  if (!ref.ok) {
    return providerFailure("repository_db_branch_invalid", "Repository-db manifest deklaruje neplatnou Git branch.");
  }
  return { ok: true, targetPath, remote, branch, parentRealPath };
}

async function verifyExistingRepositoryDbCheckout({ targetPath, remote, branch, run }) {
  const entry = await lstatOrNull(targetPath);
  if (!entry?.isDirectory() || entry.isSymbolicLink()) {
    return providerFailure("repository_db_target_unsafe", "Existující repository-db target není skutečná lokální složka.");
  }
  const [root, currentBranch, origin, head, status] = await Promise.all([
    run(["rev-parse", "--show-toplevel"], { cwd: targetPath, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["branch", "--show-current"], { cwd: targetPath, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["remote", "get-url", "origin"], { cwd: targetPath, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["rev-parse", "--verify", "HEAD^{commit}"], { cwd: targetPath, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["status", "--porcelain=v1", "--untracked-files=all"], { cwd: targetPath, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
  ]);
  if ([root, currentBranch, origin, head, status].some((result) => !result.ok)) {
    return providerFailure("repository_db_git_unverifiable", "Existující repository-db checkout nejde bezpečně ověřit.");
  }
  let realRoot;
  let realTarget;
  try {
    [realRoot, realTarget] = await Promise.all([realpath(root.stdout), realpath(targetPath)]);
  } catch {
    return providerFailure("repository_db_path_unverifiable", "Repository-db checkout nemá ověřitelnou kanonickou cestu.");
  }
  if (
    !isSamePath(realRoot, realTarget)
    || currentBranch.stdout !== branch
    || (origin.stdout !== remote && !brokeredSameRepository(origin.stdout, remote))
    || status.stdout !== ""
    || !/^[0-9a-f]{40}$/u.test(head.stdout)
  ) {
    return providerFailure(
      "repository_db_identity_mismatch",
      "Existující repository-db checkout neodpovídá přesnému remote, branchi nebo čistému HEADu; zůstal nedotčený.",
    );
  }
  return { ok: true, head: head.stdout };
}

// Datový mount dědí access scope svého parent app repozitáře: restricted nebo
// malformed Mission Control hranice nesmí vyvolat žádnou provider operaci
// (clone, fetch, ls-remote) při role-scoped instalaci. Admin instalace
// (`include`) pokračuje běžnou cestou; malformed deklarace blokuje vždy.
function repositoryDbScopeResult({ source, organizationPath, slot, parentSlot, restrictedSlotPolicy, brokeredIdentity = brokeredGitHubIdentity() }) {
  const classifications = [
    [slot, slot?.path ?? "mission-control/db"],
    [parentSlot, parentSlot?.path ?? "mission-control"],
  ];
  const unknown = classifications.find(([candidate]) => classifyOrganizationSlotAccess(candidate) === "unknown");
  if (unknown) {
    return repositoryDbBlockedResult({
      source,
      organizationPath,
      slot,
      reason: "access_classification_unknown",
      message: `Slot ${unknown[1]} deklaruje neznámý default_access nebo malformed required_roles; Lazurio repository-db fail-safe nematerializuje.`,
    });
  }
  // Shared Team VM: a data mount or its app parent outside the broker policy
  // is out of scope, exactly like an absent module slot in `lazurio update`.
  if (brokeredIdentity?.valid) {
    const outside = classifications.find(([candidate]) => (
      candidate && !brokeredRepositoryAllowed(brokeredIdentity, organizationSlotRepositoryRemote(candidate))
    ));
    if (outside) {
      return {
        ...repositoryDbResultIdentity({ source, organizationPath, slot }),
        state: "current",
        reason: "excluded_by_broker_policy",
        message: `Slot ${outside[1]} je mimo repozitáře, které broker Organizace této sdílené Team VM povoluje; žádná GitHub operace se nespustila.`,
        materialization_scope: "excluded_by_broker_policy",
      };
    }
  }
  if (restrictedSlotPolicy !== "exclude") return null;
  const restricted = classifications.find(([candidate]) => classifyOrganizationSlotAccess(candidate) === "restricted");
  if (!restricted) return null;
  return {
    ...repositoryDbResultIdentity({ source, organizationPath, slot }),
    state: "current",
    reason: "excluded_by_role_scope",
    message: `Restricted slot ${restricted[1]} je záměrně mimo scope role-scoped Organization instalace; repository-db mount pod ním neproběhl a žádná GitHub operace se nespustila. Materializaci provede jen Admin Organizace explicitním \`lazurio organization install <login>\` bez --role.`,
    materialization_scope: "excluded_by_role_scope",
  };
}

function repositoryDbResultIdentity({ source, organizationPath, slot }) {
  const organization = source?.documents?.company?.company?.slug ?? source?.organization?.login ?? null;
  return {
    repo_key: `${organization}::${slot?.slug ?? "repository-db"}`,
    repo_kind: "root_repo",
    organization,
    module: slot?.slug ?? null,
    path: `${organizationPath}/${slot?.path ?? "repository-db"}`,
  };
}

function repositoryDbBlockedResult({ source, organizationPath, slot = null, reason, message }) {
  return {
    ...repositoryDbResultIdentity({ source, organizationPath, slot }),
    state: "blocked",
    reason,
    message,
  };
}

function appendConvergenceResults(convergence, additions) {
  if (!Array.isArray(additions) || additions.length === 0) return convergence;
  const results = [...(convergence.results ?? []), ...additions];
  const state = results.some((result) => result.state === "blocked")
    ? "blocked"
    : results.some((result) => result.state === "updated")
      ? "updated"
      : "current";
  const firstBlocked = results.find((result) => result.state === "blocked") ?? null;
  return {
    ...convergence,
    state,
    ok: state !== "blocked",
    message: state === "blocked"
      ? firstBlocked?.message ?? "Část Organization instalace potřebuje pomoc."
      : state === "updated"
        ? "Lazurio Organization je aktualizovaná."
        : "Lazurio Organization je aktuální.",
    summary: {
      current: results.filter((result) => result.state === "current").length,
      updated: results.filter((result) => result.state === "updated").length,
      blocked: results.filter((result) => result.state === "blocked").length,
    },
    results,
    next_action: firstBlocked
      ? {
          kind: firstBlocked.reason === "materialization_source_unavailable" ? "github_access" : "codex",
          label: firstBlocked.reason === "materialization_source_unavailable"
            ? "Ověřit přístup na GitHub"
            : "Vyřešit s Codexem",
          prompt: null,
        }
      : null,
  };
}

export function observeOrganizationInstallSource({
  githubLogin,
  role = null,
  expectedOrganizationId = null,
  expectedRootRepository = null,
  expectedRepositoryId = null,
  platform = process.platform,
  environment = process.env,
  resolveGitHubCli = resolveGitHubCliExecutableOnPath,
  runGitHubCli = runTrustedGitHubCliSync,
  brokeredIdentity = brokeredGitHubIdentity({ platform }),
} = {}) {
  const locator = normalizeGitHubLogin(githubLogin);
  const requestedRole = normalizeOptionalInstallRole(role);
  const expectedId = normalizeOptionalOrganizationId(expectedOrganizationId);
  const binding = expectedRootBinding(locator, expectedId, expectedRootRepository, expectedRepositoryId);
  // Shared Team VM: the Organization bot through the broker is the only
  // identity; there is no personal login to verify and no human role.
  const brokered = brokeredInstallContext({ platform, organizationLogin: locator, brokeredIdentity });
  if (brokered && !brokered.ok) return brokered;
  if (brokered && requestedRole !== null) {
    return providerFailure(
      "github_broker_role_unsupported",
      "Sdílená Team VM jedná jako bot Organizace přes broker, ne jako člověk v roli; spusťte instalaci bez --role.",
    );
  }
  const provider = createTrustedGitHubProvider({
    platform,
    environment,
    resolveExecutable: resolveGitHubCli,
    runCommand: runGitHubCli,
    ...(brokered ? { cwd: brokered.cwd, repository: brokered.repository } : {}),
  });
  if (!provider.available) return providerFailure("github_cli_unavailable", "GitHub CLI nebylo nalezeno.");
  if (brokered) {
    const gate = brokeredIdentityGate(provider);
    if (!gate.ok) return gate;
  } else {
    const authentication = provider.command(
      ["auth", "status", "--hostname", "github.com", "--active"],
      { json: false },
    );
    if (!authentication.ok) return providerFailure("github_auth_required", "GitHub CLI vyžaduje přihlášení.");
  }

  const organizationResponse = provider.json(["api", `orgs/${locator}`]);
  if (!organizationResponse.ok) return responseFailure(organizationResponse, "organization_not_found");
  const organization = providerIdentity(organizationResponse.value, "GitHub Organization");
  if (!organization || organization.login.toLowerCase() !== locator.toLowerCase()) {
    return providerFailure("organization_identity_mismatch", "GitHub Organization locator změnil identitu během ověření.");
  }
  if (expectedId !== null && organization.id !== expectedId) {
    return providerFailure(
      "organization_identity_mismatch",
      "GitHub Organization login už neodpovídá očekávané immutable identitě.",
    );
  }

  const root = binding
    ? observeBoundRootRepository({ provider, organization, binding })
    : observeProviderRootRepository({ provider, organization });
  if (!root.ok) return root;
  const { repository, documents } = root;
  const rootVerification = verifyOrganizationRootDocuments({ documents, organization, repository, binding });
  if (!rootVerification.ok) return rootVerification;
  const hosted = installHostedWorkspace(environment, rootVerification.resource);
  if (!hosted.ok) return hosted;
  const access = requestedRole !== null
    ? observeGitHubRoleReadiness({
        provider,
        organization,
        rootRepository: repository,
        resource: rootVerification.resource,
        role: requestedRole,
        slotInInstallScope: hostedInstallSlotScope(hosted.hostedWorkspace),
      })
    : githubRoleReadinessNotRequested();
  if (access.status === "blocked") {
    return freeze({
      ok: false,
      code: roleAccessNotReadyCode(requestedRole),
      message: roleAccessNotReadyMessage(requestedRole),
      organization,
      repository,
      documents,
      access,
    });
  }
  return freeze({ ok: true, organization, repository, documents, access, resource: rootVerification.resource });
}

// An explicit recovery uses the independently approved identity throughout.
// Never enter discovery, even on a 404 or a redirect to another generation.
function observeBoundRootRepository({ provider, organization, binding }) {
  const response = provider.json(["api", `repos/${binding.fullName}`]);
  if (!response.ok) return responseFailure(response, "root_repository_unavailable");
  const repository = providerRepository(response.value, {
    organization, repositoryName: binding.name, fullName: binding.fullName,
  });
  if (!matchesExpectedRepository(repository, binding)) {
    return providerFailure("root_repository_identity_mismatch", "Repozitář neodpovídá očekávanému kořeni Organizace.");
  }
  const documents = readProviderRootDocuments({ provider, repository });
  return documents.ok ? { ok: true, repository, documents } : documents;
}

// Probes `<login>_GEN4` and `<login>_GEN3` and picks the root by its own
// declaration (selectOrganizationRootRepository, LZD-0041 G1). An
// Organization with only one of them behaves exactly as before; two existing
// candidates without a safe choice stop the install.
function observeProviderRootRepository({ provider, organization }) {
  const candidates = [];
  for (const generation of ORGANIZATION_ROOT_REPOSITORY_GENERATIONS) {
    const repositoryName = organizationRootRepositoryName(organization.login, generation);
    const fullName = `${organization.login}/${repositoryName}`;
    const response = provider.json(["api", `repos/${fullName}`]);
    if (!response.ok && response.httpStatus === 404) {
      candidates.push({ generation, presence: "absent", declares: false, failure: responseFailure(response, "root_repository_unavailable") });
      continue;
    }
    if (!response.ok) return responseFailure(response, "root_repository_unavailable");
    const redirected = parseOrganizationRootRepositoryName(response.value?.name);
    if (
      response.value?.name !== repositoryName
      && redirected
      && redirected.login.toLowerCase() === organization.login.toLowerCase()
      && redirected.generation !== generation
    ) {
      // GitHub's rename redirect onto the other candidate, probed on its own.
      candidates.push({ generation, presence: "absent", declares: false, failure: responseFailure({ httpStatus: 404 }, "root_repository_unavailable") });
      continue;
    }
    const repository = providerRepository(response.value, { organization, repositoryName, fullName });
    if (!repository) {
      // Never selected beside a working candidate; alone it stops the install.
      candidates.push({
        generation,
        presence: "empty",
        declares: false,
        documents: providerFailure("root_repository_identity_mismatch", "Root repo neodpovídá kanonické Organization identitě."),
      });
      continue;
    }
    const documents = readProviderRootDocuments({ provider, repository });
    // Only documents GitHub reported missing (HTTP 404) make a candidate
    // empty. A candidate that could not be read (403, 5xx, invalid content)
    // may be the declared root, so the choice cannot be verified and the
    // install stops instead of falling back to the other candidate.
    if (!documents.ok && documents.missing !== true) return documents;
    // A candidate with some root documents missing is empty only when the
    // documents it has do not declare it the root; an incomplete declared
    // root may be the one to install, so the choice cannot be verified.
    if (!documents.ok && organizationRootDeclaresItself({
      fullName,
      login: organization.login,
      canonicalManifest: documents.partial.canonical,
      companyManifest: documents.partial.company,
    })) {
      return providerFailure(
        "root_repository_incomplete",
        `${repositoryName} se deklaruje jako kořen, ale chybí mu kořenové dokumenty; instalace nepokračuje.`,
      );
    }
    candidates.push({
      generation,
      presence: documents.ok ? "present" : "empty",
      declares: documents.ok && organizationRootDeclaresItself({
        fullName,
        login: organization.login,
        canonicalManifest: documents.canonical,
        companyManifest: documents.company,
      }),
      repository,
      documents,
    });
  }
  const selection = selectOrganizationRootRepository(candidates);
  if (selection.status === "absent") return candidates.at(-1).failure;
  if (selection.status === "conflict") {
    return providerFailure(
      "root_repository_ambiguous",
      `Organizace má ${candidates.map((candidate) => organizationRootRepositoryName(organization.login, candidate.generation)).join(" i ")} a ani jeden se bezpečně nedeklaruje jako kořen; instalace nepokračuje.`,
    );
  }
  const { repository, documents } = selection.candidate;
  if (!documents.ok) return documents;
  return { ok: true, repository, documents };
}

// Folder of the Organization root inside `organizations/`. An existing folder
// named after the repository wins; otherwise an existing folder of the same
// login with the other generation suffix carries the root (the folder is
// renamed separately from the origin switch, decision N2); a new install
// uses the repository name. Two existing folders are never guessed between.
async function resolveOrganizationMount({ organizationsPath, login, repositoryName, stat }) {
  const names = [repositoryName, ...ORGANIZATION_ROOT_REPOSITORY_GENERATIONS
    .map((generation) => organizationRootRepositoryName(login, generation))
    .filter((name) => name !== repositoryName)];
  const existing = [];
  for (const name of names) {
    if (await stat(join(organizationsPath, name))) existing.push(name);
  }
  if (existing.length > 1) {
    return providerFailure(
      "organization_mount_ambiguous",
      `V organizations/ jsou složky ${existing.join(" i ")} pro jednu Organizaci; instalace mezi nimi nevybírá.`,
    );
  }
  return { ok: true, folderName: existing[0] ?? repositoryName };
}

function provisionalOrganizationPath(login, repositoryName = null) {
  return `organizations/${repositoryName ?? organizationRootRepositoryName(login, "GEN3")}`;
}

export function observeOrganizationInstallIdentity({
  source,
  platform = process.platform,
  environment = process.env,
  resolveGitHubCli = resolveGitHubCliExecutableOnPath,
  runGitHubCli = runTrustedGitHubCliSync,
  brokeredIdentity = brokeredGitHubIdentity({ platform }),
} = {}) {
  const brokered = brokeredInstallContext({ platform, organizationLogin: source.organization.login, brokeredIdentity });
  if (brokered && !brokered.ok) return brokered;
  const provider = createTrustedGitHubProvider({
    platform,
    environment,
    resolveExecutable: resolveGitHubCli,
    runCommand: runGitHubCli,
    ...(brokered ? { cwd: brokered.cwd, repository: brokered.repository } : {}),
  });
  if (!provider.available) return providerFailure("github_cli_unavailable", "GitHub CLI nebylo nalezeno.");
  // The final re-observation before publishing the checkout repeats the exact
  // bot gate: credential or config changes since the first check never let a
  // provider read run under another identity.
  if (brokered) {
    const gate = brokeredIdentityGate(provider);
    if (!gate.ok) return gate;
  }
  const organizationResponse = provider.json(["api", `orgs/${source.organization.login}`]);
  if (!organizationResponse.ok) return responseFailure(organizationResponse, "organization_identity_unavailable");
  const organization = providerIdentity(organizationResponse.value, "GitHub Organization");
  const repositoryResponse = provider.json(["api", `repositories/${source.repository.id}`]);
  if (!repositoryResponse.ok) return responseFailure(repositoryResponse, "root_repository_identity_unavailable");
  const repository = repositoryResponse.value;
  if (
    !organization
    || organization.id !== source.organization.id
    || organization.login !== source.organization.login
    || String(repository?.id ?? "") !== source.repository.id
    || repository?.full_name !== source.repository.full_name
    || String(repository?.owner?.id ?? "") !== source.organization.id
  ) {
    return providerFailure("provider_identity_changed", "GitHub Organization nebo root repo změnily identitu během instalace.");
  }
  return { ok: true };
}

export async function verifyOrganizationRootCheckout({ path, source, binding, run = runGit } = {}) {
  const [root, branch, origin, head, status] = await Promise.all([
    run(["rev-parse", "--show-toplevel"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["branch", "--show-current"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["remote", "get-url", "origin"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["rev-parse", "--verify", "HEAD^{commit}"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
    run(["status", "--porcelain=v1", "--untracked-files=all"], { cwd: path, timeoutMs: GIT_LOCAL_TIMEOUT_MS }),
  ]);
  if ([root, branch, origin, head, status].some((result) => !result.ok)) {
    return providerFailure("root_git_unverifiable", "Lokální Organization root nejde bezpečně ověřit.");
  }
  let realRoot;
  let realPath;
  try {
    [realRoot, realPath] = await Promise.all([realpath(root.stdout), realpath(path)]);
  } catch {
    return providerFailure("root_path_unverifiable", "Lokální Organization root nemá ověřitelnou kanonickou cestu.");
  }
  if (!isSamePath(realRoot, realPath) || branch.stdout !== source.repository.default_branch) {
    return providerFailure("root_git_identity_mismatch", "Lokální Organization root není přesný main checkout očekávaného repa.");
  }
  if (status.stdout !== "") {
    return providerFailure("root_local_changes", "Lokální Organization root obsahuje změny; Organization install je nepřepisuje.");
  }
  const expectedCoordinate = githubRepositoryCoordinate(source.repository.read_url);
  const actualCoordinate = githubRepositoryCoordinate(origin.stdout);
  if (
    !expectedCoordinate
    || !actualCoordinate
    || actualCoordinate.ownerRepo.toLowerCase() !== expectedCoordinate.ownerRepo.toLowerCase()
  ) {
    return providerFailure("root_git_identity_mismatch", "Lokální Organization root používá jiný GitHub origin.");
  }
  if (!/^[0-9a-f]{40}$/u.test(head.stdout)) {
    return providerFailure("root_git_unverifiable", "Lokální Organization root nemá ověřitelný HEAD.");
  }

  const documents = await readLocalRootDocuments(path);
  if (!documents.ok) return documents;
  return verifyOrganizationRootDocuments({
    documents,
    organization: source.organization,
    repository: source.repository,
    binding,
  });
}

export function isValidOrganizationInstallReport(report) {
  return Boolean(
    report
    && report.schema_version === ORGANIZATION_INSTALL_REPORT_SCHEMA
    && ORGANIZATION_INSTALL_STATES.includes(report.state)
    && report.ok === (report.state !== "blocked")
    && typeof report.root === "string"
    && report.organization
    && typeof report.organization.locator === "string"
    && isValidGitHubRoleReadiness(report.access)
    && isValidInstallScope(report.scope, report.access)
    && report.target
    && ORGANIZATION_INSTALL_STATES.includes(report.target.state)
    && typeof report.target.reason === "string"
    && typeof report.target.path === "string"
    && (report.state === "blocked" || report.convergence?.schema_version === "lazurio.update.v1")
  );
}

export function organizationInstallExitCode(report) {
  return isValidOrganizationInstallReport(report) && report.state !== "blocked" ? 0 : 1;
}

export function renderHumanOrganizationInstall(report) {
  const lines = [
    `Lazurio Organization install: ${report.state}`,
    `Organization: ${report.organization.login ?? report.organization.locator}${report.organization.id ? ` · ID ${report.organization.id}` : ""}`,
    `Access: ${report.access.status}${report.access.role ? ` · ${organizationInstallRoleGateLabel(report.access.role)} (roli modulu nedokazuje)` : ""}`,
    `Scope: ${report.scope.role ? organizationInstallRoleIdentifier(report.scope.role) ?? report.scope.role : "organization-admin (bez --role)"} · restricted sloty ${report.scope.restricted_slots === "include" ? "zahrnuté" : "vyloučené bez provider operace"}`,
    `Root: ${report.target.state} — ${report.target.reason} (${report.target.path})`,
  ];
  if (report.access.account) lines.push(`  GitHub account: ${report.access.account.login} · ID ${report.access.account.id}`);
  for (const repository of report.access.repositories) {
    lines.push(`  Repo ${repository.full_name}: ${repository.effective_permission}`);
  }
  for (const blocker of report.access.blockers) {
    lines.push(`! ${blocker.message}`);
  }
  if (report.target.message) lines.push(`  ${report.target.message}`);
  for (const result of report.convergence?.results ?? []) {
    const symbol = result.state === "blocked" ? "!" : result.state === "updated" ? "✓" : "·";
    lines.push(`${symbol} ${result.path}: ${result.state} — ${result.message}`);
  }
  for (const warning of report.convergence?.warnings ?? []) lines.push(`! ${warning}`);
  return lines.join("\n");
}

async function reobserveSourceIdentity({ source, platform, environment, deps, reobserve }) {
  return reobserve({
    source,
    platform,
    environment,
    resolveGitHubCli: deps.resolveGitHubCli,
    runGitHubCli: deps.runGitHubCli,
  });
}

async function verifyInstallRootBoundary(rootPath) {
  const organizationsPath = join(rootPath, "organizations");
  try {
    const [root, organizations] = await Promise.all([
      lstat(rootPath),
      lstat(organizationsPath),
    ]);
    if (
      root.isSymbolicLink()
      || !root.isDirectory()
      || organizations.isSymbolicLink()
      || !organizations.isDirectory()
    ) {
      return providerFailure(
        "lazurio_root_unsafe",
        "Lazurio Root a jeho organizations/ musí být skutečné lokální složky, ne symlinky nebo junction aliasy.",
      );
    }
    return { ok: true };
  } catch {
    return providerFailure(
      "lazurio_root_not_ready",
      "Lazurio Root není připravený; nejdřív dokončete `lazurio install`.",
    );
  }
}

async function caseFoldedOrganizationTarget({ organizationsPath, targetName, otherNames = [], readDirectory }) {
  const folded = new Set([targetName, ...otherNames].map((name) => name.toLocaleLowerCase("en-US")));
  const entries = await readDirectory(organizationsPath);
  return entries.find((entry) => (
    entry !== targetName && folded.has(entry.toLocaleLowerCase("en-US"))
  )) ?? null;
}

// A clean GEN4 root has no company.gen3.json (LZD-0041 B); a GEN3 root still
// carries it for the parity gate and a legacy root has nothing else.
function readProviderRootDocuments({ provider, repository }) {
  const company = readProviderJson(
    provider,
    repository.full_name,
    "company.gen3.json",
    repository.default_branch,
    { optional: true },
  );
  if (!company.ok) return company;
  const modules = readProviderJson(
    provider,
    repository.full_name,
    "modules.manifest.json",
    repository.default_branch,
    { optional: true },
  );
  if (!modules.ok) return modules;
  const canonical = readProviderJson(
    provider,
    repository.full_name,
    "lazurio.organization.json",
    repository.default_branch,
    { optional: true },
  );
  if (!canonical.ok) return canonical;
  // Every document was read or reported missing (HTTP 404); the ones present
  // stay on the failure so the caller can tell an empty candidate from an
  // incomplete declared root.
  const partial = { company: company.value, modules: modules.value, canonical: canonical.value };
  if (company.value === null && canonical.value === null) {
    return { ...providerFailure("root_manifest_unavailable", "Root repo nemá lazurio.organization.json ani company.gen3.json."), missing: true, partial };
  }
  if (modules.value === null) {
    return { ...providerFailure("root_manifest_unavailable", "Root repo nemá modules.manifest.json."), missing: true, partial };
  }
  return { ok: true, company: company.value, modules: modules.value, canonical: canonical.value };
}

function readProviderJson(provider, fullName, path, ref, { optional = false } = {}) {
  const document = readGitHubRepositoryJsonDocument({
    invoke: (args) => provider.json(args),
    fullName,
    path,
    ref,
  });
  // Absent means a documented 404 only; any other failed read stops the
  // verification, also for optional documents (Pablo's review of #734).
  if (!document.ok) return responseFailure(document, "root_manifest_unavailable");
  if (!document.present) {
    if (optional) return { ok: true, value: null };
    return responseFailure(document, "root_manifest_unavailable");
  }
  if (!document.valid) {
    return providerFailure("root_manifest_invalid", `${path} nemá podporovaný GitHub content formát.`);
  }
  return { ok: true, value: document.value };
}

async function readLocalRootDocuments(path) {
  try {
    return { ok: true, resolution: readOrganizationRoot({ organizationRoot: path }) };
  } catch {
    return providerFailure("root_manifest_invalid", "Lokální Organization root nemá validní manifesty.");
  }
}

function verifyOrganizationRootDocuments({ documents, organization, repository, binding }) {
  const resolution = documents.resolution ?? resolveOrganizationRootDocuments({
    companyManifest: documents.company,
    modulesManifest: documents.modules,
    canonicalManifest: documents.canonical,
    expectedOrganizationId: organization.id,
    expectedOrganizationLogin: organization.login,
    expectedRepositoryId: repository.id,
    expectedRepositoryFullName: repository.full_name,
    activationFormats: ORGANIZATION_ACTIVATABLE_MANIFEST_FORMATS,
  });
  const identity = resolution.resource;
  const bindingSupported = identity?.organization?.forge_binding?.binding_state === "verified"
    && identity?.root_repository?.binding_state === "verified"
    && isValidOrganizationForgeBinding({
      schema_version: "lazurio.forge-binding.github.v0",
      provider: "github",
      organization: {
        id: identity.organization.forge_binding.organization_id,
        asserted_login: identity.organization.forge_binding.locator,
      },
      repository: {
        id: identity.root_repository.repository_id,
        asserted_full_name: identity.root_repository.locator,
        default_branch: identity.root_repository.default_branch,
      },
    }, {
      organizationId: organization.id,
      organizationLogin: organization.login,
      repositoryId: repository.id,
      repositoryFullName: repository.full_name,
    });
  const compatibleState = binding?.generation === "GEN4"
    ? resolution.state === "current"
    : ORGANIZATION_ACTIVATABLE_MANIFEST_FORMATS.includes(resolution.state);
  const resolverSupported = documents.resolution !== undefined || resolution.activation.status === "supported";
  if (!compatibleState || !resolverSupported || !bindingSupported) {
    return providerFailure(
      "root_manifest_identity_mismatch",
      "Organization root manifesty neodpovídají immutable GitHub Organization a repository identitě.",
    );
  }
  return { ok: true, company: documents.company, modules: documents.modules, resource: resolution.resource };
}

// Identity comes from the verified normalized resource (canonical manifest
// whenever present), never from company.gen3.json (LZD-0041 B).
function organizationInventoryDescriptor({ source, organizationPath }) {
  const organization = source.resource?.organization
    ?? resolveOrganizationRootDocuments({
      companyManifest: source.documents.company ?? null,
      modulesManifest: source.documents.modules,
      canonicalManifest: source.documents.canonical ?? null,
    }).resource?.organization;
  return {
    slug: organization?.slug,
    display_name: organization?.display_name,
    path: organizationPath,
    status: "active",
    default_branch: source.repository.default_branch,
    repository: source.repository.read_url,
  };
}

function organizationIdentity(source, locator) {
  return {
    locator,
    id: source?.organization?.id ?? null,
    login: source?.organization?.login ?? null,
    repository_id: source?.repository?.id ?? null,
    repository: source?.repository?.full_name ?? null,
  };
}

function blockedReport({ rootPath, locator, role = null, scope = null, source = null, root = null }) {
  const target = root ?? rootOutcome(
    "blocked",
    source?.code ?? "provider_observation_failed",
    provisionalOrganizationPath(source?.organization?.login ?? locator, source?.repository?.name ?? null),
    source?.message,
  );
  return freeze({
    schema_version: ORGANIZATION_INSTALL_REPORT_SCHEMA,
    state: "blocked",
    ok: false,
    root: rootPath,
    organization: organizationIdentity(source, locator),
    access: source?.access ?? (role !== null
      ? githubRoleReadinessUnavailable(role, source?.code, source?.message)
      : githubRoleReadinessNotRequested()),
    scope: scope ?? { role, restricted_slots: installRestrictedSlotPolicy(role) },
    target,
    convergence: null,
  });
}

function installRestrictedSlotPolicy(role) {
  return role === null ? "include" : "exclude";
}

function isValidInstallScope(scope, access) {
  return Boolean(
    scope
    && typeof scope === "object"
    && (scope.role === null || ORGANIZATION_INSTALL_ROLES.includes(scope.role))
    && scope.role === (access?.role ?? null)
    && scope.restricted_slots === installRestrictedSlotPolicy(scope.role),
  );
}

function roleAccessNotReadyCode(role) {
  return `${role}_access_not_ready`;
}

// Platí pro každý blokovaný gate, také když provider nebo účet nešel ověřit,
// proto netvrdí chybějící WRITE; přesný důvod nesou `access.blockers`.
function roleAccessNotReadyMessage(role) {
  const label = organizationInstallRoleGateLabel(role);
  return `${label.charAt(0).toUpperCase()}${label.slice(1)} neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers.`;
}

function rootOutcome(state, reason, path, message = null) {
  return { state, reason, path, message };
}

// On a brokered Team VM the system `url.https://github.com/.insteadOf`
// rewrite makes `git remote get-url` report the HTTPS form of an SSH-style
// manifest remote; the same GitHub repository is the same checkout there.
function brokeredSameRepository(actual, expected, identity = brokeredGitHubIdentity()) {
  if (!identity?.valid) return false;
  const left = githubRepositoryCoordinate(actual);
  const right = githubRepositoryCoordinate(expected);
  return Boolean(left && right && left.ownerRepo.toLowerCase() === right.ownerRepo.toLowerCase());
}

// Exact brokered bot proof; no provider read may run before it succeeds.
function brokeredIdentityGate(provider) {
  const status = provider.json(["auth", "status", "--json", "hosts"]);
  if (!status.ok || !brokeredAuthStatusSatisfied(status.value)) {
    return providerFailure("github_broker_unavailable", "Broker Organizace nepotvrdil identitu bota; osobní přihlášení na sdílené Team VM nepatří.");
  }
  return { ok: true };
}

// Null on every Machine without the Machines-managed broker environment.
function brokeredInstallContext({ organizationLogin, brokeredIdentity }) {
  if (brokeredIdentity === null || brokeredIdentity === undefined) return null;
  if (!brokeredIdentity.valid) {
    return providerFailure("github_broker_invalid", "Konfigurace brokeru této Team VM je poškozená; instalace fail-closed nepokračuje.");
  }
  const context = brokeredGitHubProviderContext(brokeredIdentity, organizationLogin);
  if (!context) {
    return providerFailure(
      "github_broker_root_outside_policy",
      "Root repo Organizace není v repozitářích, které broker této Team VM povoluje.",
    );
  }
  return { ok: true, ...context };
}

function providerIdentity(value, label) {
  const id = String(value?.id ?? "");
  const login = typeof value?.login === "string" ? value.login.trim() : "";
  if (!/^[1-9][0-9]{0,19}$/u.test(id) || !githubLoginPattern.test(login)) return null;
  return { id, login, label };
}

function providerRepository(value, { organization, repositoryName, fullName }) {
  const id = String(value?.id ?? "");
  const sshUrl = typeof value?.ssh_url === "string" ? value.ssh_url.trim() : "";
  const cloneUrl = typeof value?.clone_url === "string" ? value.clone_url.trim() : "";
  const isPrivate = value?.private;
  const readUrl = isPrivate === false ? cloneUrl : sshUrl;
  if (
    !/^[1-9][0-9]{0,19}$/u.test(id)
    || value?.name !== repositoryName
    || value?.full_name !== fullName
    || value?.default_branch !== "main"
    || String(value?.owner?.id ?? "") !== organization.id
    || value?.owner?.login !== organization.login
    || typeof isPrivate !== "boolean"
    || githubRepositoryCoordinate(readUrl)?.ownerRepo.toLowerCase() !== fullName.toLowerCase()
  ) return null;
  return {
    id,
    name: repositoryName,
    full_name: fullName,
    default_branch: "main",
    private: isPrivate,
    clone_url: cloneUrl,
    ssh_url: sshUrl,
    read_url: readUrl,
  };
}

function responseFailure(response, fallbackCode) {
  if (response?.httpStatus === 401) return providerFailure("github_auth_required", "GitHub CLI vyžaduje přihlášení.");
  if (response?.httpStatus === 404) return providerFailure(fallbackCode, "GitHub resource není dostupný.");
  if (response?.httpStatus === 403) return providerFailure("github_access_denied", "GitHub přístup nestačí ke čtení Organization rootu.");
  return providerFailure("github_transport_failed", response?.error?.message ?? "GitHub provider selhal.");
}

function providerFailure(code, message) {
  return { ok: false, code, message };
}

function normalizeGitHubLogin(value) {
  const login = typeof value === "string" ? value.trim() : "";
  if (!githubLoginPattern.test(login)) throw new TypeError("Organization install vyžaduje validní GitHub Organization login.");
  return login;
}

function expectedRootBinding(login, organizationId, fullName, repositoryId) {
  // Organization-only callers predate bound recovery and still use discovery.
  if (fullName === null && repositoryId === null) return null;
  const [owner, name, extra] = typeof fullName === "string" ? fullName.split("/") : [];
  const parsed = parseOrganizationRootRepositoryName(name);
  if (!organizationId || !parsed || extra !== undefined || owner.toLowerCase() !== login.toLowerCase()
    || parsed.login.toLowerCase() !== login.toLowerCase()
    || (typeof repositoryId !== "string" && !Number.isSafeInteger(repositoryId))
    || !/^[1-9][0-9]{0,19}$/u.test(String(repositoryId))) {
    throw new TypeError("Obnova vyžaduje úplný název kořene Organizace a kladná ID Organizace a repozitáře.");
  }
  return { fullName, name, generation: parsed.generation, id: String(repositoryId) };
}

function matchesExpectedRepository(repository, binding) {
  return repository?.id === binding.id && repository.full_name === binding.fullName && repository.name === binding.name;
}

function normalizeOptionalOrganizationId(value) {
  if (value === null || value === undefined) return null;
  const id = String(value).trim();
  if ((typeof value !== "string" && !Number.isSafeInteger(value)) || !/^[1-9][0-9]{0,19}$/u.test(id)) {
    throw new TypeError("Organization install expected immutable GitHub Organization ID must be positive.");
  }
  return id;
}

// Přijímá nasazenou hodnotu role (`builder`, `steward`) i identifikátor role
// z volby `--role` (`module-contributor`, `module-maintainer`, rozhodnutí
// 0234); report dál nese nasazenou hodnotu.
function normalizeOptionalInstallRole(value) {
  if (value === null || value === undefined || value === "") return null;
  const resolved = resolveOrganizationInstallRoleOption(value);
  if (!resolved || !ORGANIZATION_INSTALL_ROLES.includes(resolved.role)) {
    throw new TypeError("Organization install --role podporuje pouze hodnoty module-contributor a module-maintainer; Admin Organizace instaluje bez --role.");
  }
  return resolved.role;
}

async function readJson(path, { optional = false } = {}) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (optional && error?.code === "ENOENT") return null;
    throw error;
  }
}

async function lstatOrNull(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

function freeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) freeze(child);
  return Object.freeze(value);
}
