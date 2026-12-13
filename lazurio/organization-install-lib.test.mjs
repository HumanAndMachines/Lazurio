import { afterAll, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile, lstat, readFile, readdir, symlink, rename } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { initGitRepo } from "../launchpad/src/git-fixture-helpers.test.mjs";
import { runGit, runGitInPinnedTemporaryChild } from "./runtime/git-lib.mjs";
import { runLazurioUpdate } from "./runtime/lazurio-update-lib.mjs";
import { createOrganizationScaffold } from "./core/organization-scaffold-lib.mjs";
import {
  organizationLegacyProjectionHash,
  projectLegacyOrganizationManifest,
  resolveOrganizationRootDocuments,
} from "./core/organization-activation-lib.mjs";
import { CANONICAL_GIT_FETCH_REFSPEC } from "./core/git-materialization-lib.mjs";
import { parseBrokeredGitHubEnvironment } from "./core/brokered-github-lib.mjs";
import { githubRoleReadinessUnavailable } from "./core/github-builder-readiness-lib.mjs";
import {
  installOrganization,
  observeOrganizationInstallIdentity,
  observeOrganizationInstallSource,
  organizationInstallExitCode,
  renderHumanOrganizationInstall,
} from "./organization-install-lib.mjs";

const roots = [];
const ids = Object.freeze({ organization: "314957563", repository: "42424242" });
const gen4RepositoryId = "52525252";
const login = "ExampleOrganization";
const fullName = `${login}/${login}_GEN3`;
const fakeHttpsRemote = `https://github.com/${fullName}.git`;
const fakeSshRemote = `git@github.com:${fullName}.git`;
const fakeDataRemote = `git@github.com:${login}/mission-control-data.git`;
const fakeWorkspaceDataRemote = `git@github.com:${login}/content-lazurio-data.git`;

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

test("provider resolves a human login to immutable root identity using read-only GitHub calls", () => {
  const calls = [];
  const documents = scaffoldDocuments();
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    platform: "win32",
    environment: { SystemRoot: "C:\\Windows", USERPROFILE: "C:\\Users\\Example" },
    resolveGitHubCli: () => "C:\\Program Files\\GitHub CLI\\gh.exe",
    runGitHubCli: providerFixture({ calls, documents }),
  });

  expect(source).toMatchObject({
    ok: true,
    organization: { id: ids.organization, login },
    repository: {
      id: ids.repository,
      full_name: fullName,
      private: false,
      clone_url: fakeHttpsRemote,
      ssh_url: fakeSshRemote,
      read_url: fakeHttpsRemote,
    },
  });
  // auth, orgs, the GEN4 probe (404), the GEN3 repository and its three documents.
  expect(calls.length).toBe(7);
  expect(calls.map((call) => call.args[1]).filter((endpoint) => /^repos\/[^/]+\/[^/]+$/u.test(endpoint ?? ""))).toEqual([
    `repos/${login}/${login}_GEN4`,
    `repos/${fullName}`,
  ]);
  for (const call of calls) {
    expect(["api", "auth"]).toContain(call.args[0]);
    expect(call.args).not.toContain("--method");
    expect(call.args).not.toContain("--input");
    expect(call.args).not.toContain("-X");
  }
});

test("Builder install readiness on a hosted Team Machine covers only that Team's selection", () => {
  const documents = scaffoldDocuments();
  const team = (slug) => ({ slug, display_name: slug });
  documents.company.teams.push(team("acme-team"), team("business"), team("alena"), team("bob"));
  documents.modules.teams.push(team("acme-team"), team("business"), team("alena"), team("bob"));
  const moduleSlot = (slug, teams) => ({
    path: `workspace/${slug}`,
    slug,
    teams,
    source_of_truth: "git-native",
    status: "active",
    default_access: "expected",
    required_roles: ["*"],
    git: { url: `git@github.com:${login}/${slug}.git`, branch: "main" },
  });
  documents.modules.module_slots.push(
    moduleSlot("knowledgebase", ["acme-team", "alena", "bob"]),
    moduleSlot("business-offers", ["business"]),
  );
  const writable = new Set([fullName, `${login}/knowledgebase`]);
  const environmentFor = (environment) => ({ SystemRoot: "C:\\Windows", USERPROFILE: "C:\\Users\\Example", ...environment });
  const resolveGitHubCli = () => "C:\\Program Files\\GitHub CLI\\gh.exe";
  const providerFor = (calls) => {
    const base = providerFixture({ calls: [], documents });
    return (call) => {
      calls.push(call.args[1]);
      const endpoint = call.args[1];
      if (endpoint === "user") return ok({ id: 51515151, login: "alena-account" });
      const repository = /^repos\/([^/]+\/[^/]+)$/u.exec(endpoint ?? "")?.[1];
      const permissions = { push: writable.has(repository), pull: true };
      if (repository === fullName) return ok({ ...JSON.parse(base(call).stdout), permissions });
      if (repository) {
        return ok({
          id: 73000000 + repository.length,
          name: repository.split("/")[1],
          full_name: repository,
          owner: { id: Number(ids.organization), login },
          permissions,
        });
      }
      return base(call);
    };
  };
  const observe = (environment, role = "builder") => {
    const calls = [];
    const source = observeOrganizationInstallSource({
      githubLogin: login,
      role,
      platform: "win32",
      environment: environmentFor(environment),
      resolveGitHubCli,
      runGitHubCli: providerFor(calls),
    });
    return { source, calls };
  };

  const hosted = observe(hostedTeamEnvironment("alena"));
  expect(hosted.source, JSON.stringify(hosted.source.access)).toMatchObject({ ok: true, access: { status: "ready" } });
  expect(hosted.source.access.repositories.map((repository) => repository.full_name)).toEqual([
    fullName,
    `${login}/knowledgebase`,
  ]);
  expect(hosted.calls.some((endpoint) => /business|\/teams\/|memberships/u.test(endpoint ?? ""))).toBe(false);

  // Outside the hosted profile the gate keeps the full Organization scope.
  const local = observe({});
  expect(local.source).toMatchObject({ ok: false, code: "builder_access_not_ready" });
  expect(local.source.access.blockers).toEqual([expect.objectContaining({
    reason: "repository_write_missing",
    repository: `${login}/business-offers`,
  })]);

  // An invalid, foreign or undeclared hosted binding never narrows the scope:
  // it fails closed before readiness reads a single repository.
  for (const [environment, code] of [
    [{ ...hostedTeamEnvironment("alena"), LAZURIO_TEAM_ID: "Not A Team" }, "workspace_configuration_invalid"],
    [{ ...hostedTeamEnvironment("alena"), LAZURIO_ORGANIZATION_SLUG: "another-organization" }, "hosted_organization_mismatch"],
    [hostedTeamEnvironment("other-team"), "hosted_team_not_declared"],
  ]) {
    for (const role of ["builder", null]) {
      const rejected = observe(environment, role);
      expect(rejected.source).toMatchObject({ ok: false, code });
      expect(rejected.calls.some((endpoint) => endpoint === "user" || /knowledgebase|business/u.test(endpoint ?? ""))).toBe(false);
    }
  }
});

test("hosted install with an undeclared Team or foreign Organization materializes nothing", async () => {
  for (const [environment, code] of [
    [hostedTeamEnvironment("other-team"), "hosted_team_not_declared"],
    [{ ...hostedTeamEnvironment("workspace"), LAZURIO_ORGANIZATION_SLUG: "another-organization" }, "hosted_organization_mismatch"],
  ]) {
    const fixture = await organizationRemoteFixture();
    const documents = scaffoldDocuments();
    let materialized = false;
    const report = await installOrganization({
      rootPath: fixture.root,
      githubLogin: login,
      role: "builder",
      platform: "win32",
      environment: { SystemRoot: "C:\\Windows", USERPROFILE: "C:\\Users\\Example", ...environment },
      deps: {
        resolveGitHubCli: () => "C:\\Program Files\\GitHub CLI\\gh.exe",
        runGitHubCli: providerFixture({ calls: [], documents }),
        runPinnedChild: async () => {
          materialized = true;
          throw new Error("must not materialize");
        },
      },
    });

    expect(report).toMatchObject({
      state: "blocked",
      target: { reason: code },
      access: { role: "builder", status: "blocked", blockers: [{ reason: code }] },
    });
    expect(materialized).toBe(false);
    expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
  }
});

function brokeredIdentityFixture(repositories = [fullName, `${login}/mission-control-data`]) {
  const policy = Object.fromEntries(repositories.map((name, index) => [name, index + 1]));
  return parseBrokeredGitHubEnvironment([
    "GITHUB_TOKEN_BROKER_URL=https://example.github-broker.lazurio.ai",
    "GITHUB_BROKER_WORKSPACE_ID=example-team",
    "GITHUB_BROKER_CLIENT_CREDENTIAL_FILE=/run/secrets/github_broker_client_token",
    `GITHUB_REPOSITORY_POLICY_JSON='${JSON.stringify(policy)}'`,
    "",
  ].join("\n"));
}

function brokeredProviderFixture({ calls, documents, login: viewer = "lazurio-for-github[bot]" }) {
  const provider = providerFixture({ calls: [], documents, privateRepository: true });
  return (call) => {
    calls.push(call);
    if (call.args.join(" ") === "auth status --json hosts") {
      return ok({
        hosts: {
          "github.com": [{
            state: "success",
            active: true,
            host: "github.com",
            login: viewer,
            tokenSource: "lazurio-broker-live-proof",
            scopes: "",
            gitProtocol: "https",
          }],
        },
      });
    }
    if (call.args[0] === "auth") throw new Error(`personal auth probe on a Team VM: ${call.args.join(" ")}`);
    return provider(call);
  };
}

test("shared Team VM install reads the Organization only as the brokered bot", () => {
  const documents = scaffoldDocuments();
  const observe = (overrides = {}) => {
    const calls = [];
    const source = observeOrganizationInstallSource({
      githubLogin: login,
      platform: "linux",
      environment: { HOME: "/home/team", PATH: "/usr/local/bin:/usr/bin" },
      resolveGitHubCli: () => "/usr/local/bin/gh",
      runGitHubCli: brokeredProviderFixture({ calls, documents, ...overrides.provider }),
      brokeredIdentity: brokeredIdentityFixture(),
      ...overrides.observe,
    });
    return { source, calls };
  };
  const { source, calls } = observe();
  expect(source).toMatchObject({ ok: true, organization: { login }, repository: { full_name: fullName } });
  expect(calls[0].args).toEqual(["auth", "status", "--json", "hosts"]);
  for (const call of calls) {
    expect(call.cwd).toBe("/");
    expect(call.environment.GH_REPO).toBe(fullName);
  }
  expect(observe({ provider: { login: "somebody" } }).source.code).toBe("github_broker_unavailable");
  expect(observe({ observe: { role: "builder" } }).source.code).toBe("github_broker_role_unsupported");
  expect(observe({ observe: { brokeredIdentity: brokeredIdentityFixture([`${login}/mission-control-data`]) } }).source.code)
    .toBe("github_broker_root_outside_policy");
  expect(observe({ observe: { brokeredIdentity: { valid: false } } }).source.code).toBe("github_broker_invalid");
  expect(observe({ observe: { brokeredIdentity: { valid: false } } }).calls).toEqual([]);
});

test("final Team VM re-observation repeats the exact bot gate before any provider read", () => {
  const documents = scaffoldDocuments();
  const source = {
    organization: { id: ids.organization, login },
    repository: { id: ids.repository, full_name: fullName },
  };
  const botEntry = {
    state: "success",
    active: true,
    host: "github.com",
    login: "lazurio-for-github[bot]",
    tokenSource: "lazurio-broker-live-proof",
    scopes: "",
    gitProtocol: "https",
  };
  const reobserve = (status) => {
    const calls = [];
    const provider = providerFixture({ calls: [], documents, privateRepository: true });
    const result = observeOrganizationInstallIdentity({
      source,
      platform: "linux",
      environment: { HOME: "/home/team", PATH: "/usr/local/bin:/usr/bin" },
      resolveGitHubCli: () => "/usr/local/bin/gh",
      brokeredIdentity: brokeredIdentityFixture(),
      runGitHubCli: (call) => {
        calls.push(call);
        if (call.args.join(" ") === "auth status --json hosts") return ok(status);
        if (call.args[0] === "auth") throw new Error(`personal auth probe on a Team VM: ${call.args.join(" ")}`);
        if (call.args[1] === `repositories/${ids.repository}`) {
          return ok({ id: Number(ids.repository), full_name: fullName, owner: { id: Number(ids.organization) } });
        }
        return provider(call);
      },
    });
    return { result, apiCalls: calls.filter((call) => call.args[0] === "api") };
  };
  const accepted = reobserve({ hosts: { "github.com": [botEntry] } });
  expect(accepted.result).toEqual({ ok: true });
  expect(accepted.apiCalls.length).toBe(2);
  for (const status of [
    { hosts: { "github.com": [botEntry, { ...botEntry, login: "personal-user", tokenSource: "keyring" }] } },
    { hosts: { "github.com": [{ ...botEntry, login: "personal-user", tokenSource: "keyring" }] } },
    { hosts: { "github.com": [botEntry] }, extra: true },
    { hosts: {} },
  ]) {
    const refused = reobserve(status);
    expect(refused.result.code).toBe("github_broker_unavailable");
    expect(refused.apiCalls).toEqual([]);
  }
});

test("update on a shared Team VM leaves repositories outside the broker policy unmaterialized", async () => {
  const fixture = await restrictedScopeFixture();
  const knowledgebaseKey = "lazurio-example-organization::knowledgebase";
  await installOrganization({ rootPath: fixture.root, githubLogin: login, role: "steward", deps: fixture.deps });
  await rm(join(fixture.organizationRoot, "workspace", "knowledgebase"), { recursive: true, force: true });
  fixture.materialized.length = 0;
  fixture.gitCalls.length = 0;
  const report = await fixture.runUpdate({ rootPath: fixture.root, brokeredIdentity: brokeredIdentityFixture() });
  expect(report.results).toContainEqual(expect.objectContaining({
    repo_key: knowledgebaseKey,
    state: "current",
    reason: "excluded_by_broker_policy",
    materialization_scope: "excluded_by_broker_policy",
  }));
  expect(fixture.materialized).not.toContain(knowledgebaseKey);
  expectNoProviderOperation(fixture, "workspace/knowledgebase");
  const allowed = await fixture.runUpdate({
    rootPath: fixture.root,
    brokeredIdentity: brokeredIdentityFixture([fullName, `${login}/mission-control-data`, `${login}/knowledgebase`]),
  });
  expect(allowed.results.some((result) => result.reason === "excluded_by_broker_policy")).toBe(false);
  expect(fixture.materialized).toContain(knowledgebaseKey);
});

test("private Organization install keeps SSH while public read-only install uses HTTPS", () => {
  const documents = scaffoldDocuments();
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents, privateRepository: true }),
  });

  expect(source).toMatchObject({
    ok: true,
    repository: {
      private: true,
      clone_url: fakeHttpsRemote,
      ssh_url: fakeSshRemote,
      read_url: fakeSshRemote,
    },
  });
});

test("provider observation verifies the expected immutable Organization before reading its root", () => {
  const calls = [];
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    expectedOrganizationId: "99999999",
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls, documents: scaffoldDocuments() }),
  });

  expect(source).toMatchObject({ ok: false, code: "organization_identity_mismatch" });
  expect(calls.filter((call) => call.args[0] === "api").map((call) => call.args[1])).toEqual([
    `orgs/${login}`,
  ]);
});

test("immutable Organization expectation blocks a renamed or reused login before materialization", async () => {
  const fixture = await organizationRemoteFixture();
  let materialized = false;
  let updated = false;
  const source = sourceObservation();
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    expectedOrganizationId: ids.organization,
    deps: {
      observe: async () => ({
        ...source,
        organization: { ...source.organization, id: "99999999" },
      }),
      runPinnedChild: async () => {
        materialized = true;
        throw new Error("must not materialize");
      },
      runUpdate: async () => {
        updated = true;
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "organization_identity_mismatch" },
  });
  expect(materialized).toBe(false);
  expect(updated).toBe(false);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
});

test("Organization install requires an already prepared real Lazurio Root before provider access", async () => {
  const root = await mkdtemp(join(tmpdir(), "lazurio-organization-root-not-ready-"));
  roots.push(root);
  let observed = false;
  const report = await installOrganization({
    rootPath: root,
    githubLogin: login,
    deps: {
      observe: async () => {
        observed = true;
        return sourceObservation();
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "lazurio_root_not_ready" },
  });
  expect(observed).toBe(false);
});

test("case-folded Organization mount blocks before clone on every host", async () => {
  const fixture = await organizationRemoteFixture();
  let updateCalled = false;
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation(),
      readDirectory: async () => ["exampleorganization_gen3"],
      runUpdate: async () => {
        updateCalled = true;
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "materialization_target_case_collision" },
  });
  expect(updateCalled).toBe(false);
});

test("missing Organization root converges once and a second install is a no-op", async () => {
  const fixture = await organizationRemoteFixture();
  const updates = [];
  const source = sourceObservation();
  const deps = {
    observe: async () => source,
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote),
    runPinnedChild: translatedPinnedGitRunner(fixture.remote),
    runUpdate: async ({ organizations }) => {
      updates.push(organizations);
      return updateReport("current");
    },
  };

  const first = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps,
  });
  const second = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps,
  });

  expect(first).toMatchObject({
    state: "updated",
    ok: true,
    access: { authority: "github", role: null, status: "not_requested" },
    target: { state: "updated", reason: "root_materialized" },
  });
  expect(second).toMatchObject({
    state: "current",
    ok: true,
    target: { state: "current", reason: "root_current" },
  });
  expect(organizationInstallExitCode(first)).toBe(0);
  expect(organizationInstallExitCode(second)).toBe(0);
  expect(updates).toHaveLength(2);
  expect(updates[0]).toEqual([{
    slug: "lazurio-example-organization",
    display_name: "Lazurio Example Organization",
    path: `organizations/${login}_GEN3`,
    status: "active",
    default_branch: "main",
    repository: fakeHttpsRemote,
  }]);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`, "company.gen3.json"))).toBe(true);
});

test("explicit Organization install materializes an active repository-db mount once", async () => {
  const fixture = await organizationRepositoryDbFixture();
  const source = sourceObservation({ documents: fixture.documents });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeDataRemote, fixture.dataRemote],
  ]);
  const deps = {
    observe: async () => source,
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote, remoteMap),
    runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
    runUpdate: async () => {
      await ensureRepositoryDbParentCheckout(fixture);
      return updateReport("current");
    },
  };

  const first = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  const second = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  const dataPath = join(fixture.root, "organizations", `${login}_GEN3`, "mission-control", "db");

  expect(first).toMatchObject({ state: "updated", ok: true });
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    state: "updated",
    reason: "repository_db_materialized",
    path: `organizations/${login}_GEN3/mission-control/db`,
  }));
  expect(second).toMatchObject({ state: "current", ok: true });
  expect(second.convergence.results).toContainEqual(expect.objectContaining({
    state: "current",
    reason: "repository_db_current",
  }));
  expect(existsSync(join(dataPath, "repository-db.yaml"))).toBe(true);
  expect((await runGit(["branch", "--show-current"], { cwd: dataPath })).stdout).toBe("v3");
  expect((await runGit(["remote", "get-url", "origin"], { cwd: dataPath })).stdout).toBe(fakeDataRemote);
  expect((await runGit(
    ["config", "--local", "--get-all", "remote.origin.fetch"],
    { cwd: dataPath },
  )).stdout).toBe(CANONICAL_GIT_FETCH_REFSPEC);
});

test("explicit Organization install materializes every active Workspace repository-db mount", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture();
  const source = sourceObservation({ documents: fixture.documents });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeWorkspaceDataRemote, fixture.dataRemote],
  ]);
  const deps = {
    observe: async () => source,
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote, remoteMap),
    runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
    runUpdate: async () => {
      await ensureWorkspaceRepositoryDbParentCheckout(fixture);
      return updateReport("current");
    },
  };

  const first = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  const second = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  const dataPath = join(
    fixture.root,
    "organizations",
    `${login}_GEN3`,
    "workspace",
    "content-lazurio",
    "db",
  );

  expect(first).toMatchObject({ state: "updated", ok: true });
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::content-lazurio-data",
    state: "updated",
    reason: "repository_db_materialized",
    path: `organizations/${login}_GEN3/workspace/content-lazurio/db`,
  }));
  expect(second).toMatchObject({ state: "current", ok: true });
  expect(second.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::content-lazurio-data",
    state: "current",
    reason: "repository_db_current",
  }));
  expect(existsSync(join(dataPath, "repository-db.yaml"))).toBe(true);
  expect((await runGit(["branch", "--show-current"], { cwd: dataPath })).stdout).toBe("v3");
  expect((await runGit(["remote", "get-url", "origin"], { cwd: dataPath })).stdout).toBe(fakeWorkspaceDataRemote);
});

test("explicit Organization install materializes a guest Module's repository-db from its home Organization", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({ guestHome: "HomeOrg" });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fixture.workspaceDataRemote, fixture.dataRemote],
  ]);
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote, remoteMap),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
      runUpdate: async () => {
        await ensureWorkspaceRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });
  const dataPath = join(fixture.organizationRoot, "workspace", "HomeOrg_GEN3", "content-lazurio", "db");

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    state: "updated",
    reason: "repository_db_materialized",
    path: `organizations/${login}_GEN3/workspace/HomeOrg_GEN3/content-lazurio/db`,
  }));
  expect((await runGit(["remote", "get-url", "origin"], { cwd: dataPath })).stdout).toBe(fixture.workspaceDataRemote);
});

test("a guest repository-db owned by anyone but its home Organization fails closed before any provider call", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({ guestHome: "HomeOrg", guestDataOwner: login });
  const dataProviderCalls = [];
  const recordDataProviderCall = (runner) => async (args, options) => {
    if (args.includes(fixture.workspaceDataRemote)) dataProviderCalls.push([...args]);
    return runner(args, options);
  };
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: recordDataProviderCall(translatedGitRunner(fixture.remote)),
      runPinnedChild: recordDataProviderCall(translatedPinnedGitRunner(fixture.remote)),
      runUpdate: async () => {
        await ensureWorkspaceRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "blocked", ok: false });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    state: "blocked",
    reason: "repository_db_manifest_invalid",
    message: expect.stringContaining("home_organization \"HomeOrg\""),
  }));
  expect(dataProviderCalls).toEqual([]);
  expect(existsSync(join(fixture.organizationRoot, "workspace", "HomeOrg_GEN3", "content-lazurio", "db"))).toBe(false);
});

test("inactive Workspace repository-db remains absent", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({ repositoryDbStatus: "inactive" });
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => {
        await ensureWorkspaceRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results.some((result) => result.module === "content-lazurio-data")).toBe(false);
  expect(existsSync(join(fixture.organizationRoot, "workspace", "content-lazurio", "db"))).toBe(false);
});

test("role-scoped install inherits a restricted Workspace parent without touching its repository-db", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({ parentAccess: "restricted" });
  const source = {
    ...sourceObservation({ documents: fixture.documents }),
    access: roleReadiness("steward"),
  };
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "steward",
    deps: {
      observe: async () => source,
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => updateReport("current"),
    },
  });

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    module: "content-lazurio-data",
    state: "current",
    reason: "excluded_by_role_scope",
  }));
  expect(existsSync(join(fixture.organizationRoot, "workspace", "content-lazurio", "db"))).toBe(false);
});

test("hosted Team install leaves another Team's Workspace repository-db unselected with its parent", async () => {
  // A person's hosted work Machine whose Team owns no Workspace Module, so
  // the scoped update never materializes the parent and install must neither
  // select its data mount nor block on the absent parent.
  const fixture = await organizationWorkspaceRepositoryDbFixture({ teams: ["acme-team"] });
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "builder",
    environment: hostedTeamEnvironment("alena"),
    deps: {
      observe: async () => ({ ...sourceObservation({ documents: fixture.documents }), access: roleReadiness("builder") }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => updateReport("current"),
    },
  });

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.state).toBe("current");
  expect(report.convergence.results.some((result) => result.module === "content-lazurio-data")).toBe(false);
  expect(existsSync(join(fixture.organizationRoot, "workspace", "content-lazurio"))).toBe(false);
});

test("hosted Team install still materializes the Workspace repository-db of its own Module", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({ teams: ["acme-team"] });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeWorkspaceDataRemote, fixture.dataRemote],
  ]);
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    environment: hostedTeamEnvironment("acme-team"),
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote, remoteMap),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
      runUpdate: async () => {
        await ensureWorkspaceRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    module: "content-lazurio-data",
    state: "updated",
    reason: "repository_db_materialized",
  }));
  expect(existsSync(join(fixture.organizationRoot, "workspace", "content-lazurio", "db", "repository-db.yaml"))).toBe(true);
});

test("hosted Team install keeps the Mission Control repository-db in scope", async () => {
  const fixture = await organizationRepositoryDbFixture();
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeDataRemote, fixture.dataRemote],
  ]);
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    environment: hostedTeamEnvironment("alena"),
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote, remoteMap),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
      runUpdate: async () => {
        await ensureRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    state: "updated",
    reason: "repository_db_materialized",
    path: `organizations/${login}_GEN3/mission-control/db`,
  }));
});

test("malformed active Workspace repository-db fails closed", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture({
    repositoryDbMaterialization: "doctor_managed_nested_repo",
  });
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => {
        await ensureWorkspaceRepositoryDbParentCheckout(fixture);
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "blocked", ok: false });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    module: "content-lazurio-data",
    state: "blocked",
    reason: "repository_db_materialization_invalid",
  }));
  expect(existsSync(join(fixture.organizationRoot, "workspace", "content-lazurio", "db"))).toBe(false);
});

test("deprecated modules repository-db path blocks before any data provider operation", async () => {
  const fixture = await organizationWorkspaceRepositoryDbFixture();
  for (const slot of fixture.documents.modules.module_slots) {
    if (slot.path === "workspace/content-lazurio") slot.path = "modules/content-lazurio";
    if (slot.path === "workspace/content-lazurio/db") slot.path = "modules/content-lazurio/db";
  }
  await writeFile(
    join(fixture.source, "modules.manifest.json"),
    `${JSON.stringify(fixture.documents.modules, null, 2)}\n`,
  );
  await runGit(["add", "modules.manifest.json"], { cwd: fixture.source });
  await runGit(["commit", "-m", "Declare deprecated modules repository-db path"], { cwd: fixture.source });
  await runGit(["push", "origin", "main"], { cwd: fixture.source });
  const dataProviderCalls = [];
  const recordDataProviderCall = (runner) => async (args, options) => {
    if (args.includes(fakeWorkspaceDataRemote)) dataProviderCalls.push([...args]);
    return runner(args, options);
  };
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation({ documents: fixture.documents }),
      reobserve: async () => ({ ok: true }),
      runGit: recordDataProviderCall(translatedGitRunner(fixture.remote)),
      runPinnedChild: recordDataProviderCall(translatedPinnedGitRunner(fixture.remote)),
      runUpdate: async () => updateReport("current"),
    },
  });

  expect(report).toMatchObject({ state: "blocked", ok: false });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    module: "content-lazurio-data",
    state: "blocked",
    reason: "repository_db_manifest_invalid",
  }));
  expect(dataProviderCalls).toEqual([]);
  expect(existsSync(join(fixture.organizationRoot, "modules", "content-lazurio", "db"))).toBe(false);
});

// Each Git-backed scenario gets the suite timeout independently on slower Windows runners.
for (const scenario of [
    {
      options: { includeRepositoryDb: false },
      reason: "repository_db_required_missing",
    },
    {
      options: { repositoryDbStatus: "inactive" },
      reason: "repository_db_not_active",
    },
    {
      options: { repositoryDbMaterialization: "doctor_managed_nested_repo" },
      reason: "repository_db_materialization_invalid",
    },
  ]) {
  test(`declared Mission Control rejects ${scenario.reason} without its active repository-db mount`, async () => {
    const fixture = await organizationRepositoryDbFixture(scenario.options);
    const source = sourceObservation({ documents: fixture.documents });
    const report = await installOrganization({
      rootPath: fixture.root,
      githubLogin: login,
      deps: {
        observe: async () => source,
        reobserve: async () => ({ ok: true }),
        runGit: translatedGitRunner(fixture.remote),
        runPinnedChild: translatedPinnedGitRunner(fixture.remote),
        runUpdate: async () => updateReport("current"),
      },
    });

    expect(report).toMatchObject({ state: "blocked", ok: false });
    expect(report.convergence.results).toContainEqual(expect.objectContaining({
      state: "blocked",
      reason: scenario.reason,
    }));
    expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`, "mission-control", "db"))).toBe(false);
  });
}

test("Organization-level ignore cannot authorize a repository-db clone into a non-repository parent", async () => {
  const fixture = await organizationRepositoryDbFixture();
  const source = sourceObservation({ documents: fixture.documents });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeDataRemote, fixture.dataRemote],
  ]);
  const dataPath = join(fixture.root, "organizations", `${login}_GEN3`, "mission-control", "db");
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => source,
      reobserve: async () => ({ ok: true }),
      runGit: translatedGitRunner(fixture.remote, remoteMap),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
      runUpdate: async () => {
        await mkdir(dirname(dataPath), { recursive: true });
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({ state: "blocked", ok: false });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    state: "blocked",
    reason: "repository_db_parent_not_repository",
  }));
  expect(existsSync(dataPath)).toBe(false);
});

test("existing dirty repository-db checkout stays untouched and blocks reinstall", async () => {
  const fixture = await organizationRepositoryDbFixture();
  const source = sourceObservation({ documents: fixture.documents });
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeDataRemote, fixture.dataRemote],
  ]);
  const deps = {
    observe: async () => source,
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote, remoteMap),
    runPinnedChild: translatedPinnedGitRunner(fixture.remote, remoteMap),
    runUpdate: async () => {
      await ensureRepositoryDbParentCheckout(fixture);
      return updateReport("current");
    },
  };
  const first = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  expect(first.ok).toBe(true);
  const dataPath = join(fixture.root, "organizations", `${login}_GEN3`, "mission-control", "db");
  const draftPath = join(dataPath, "local-draft.txt");
  await writeFile(draftPath, "keep\n");

  const second = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });

  expect(second).toMatchObject({ state: "blocked", ok: false });
  expect(second.convergence.results).toContainEqual(expect.objectContaining({
    state: "blocked",
    reason: "repository_db_identity_mismatch",
  }));
  expect(await Bun.file(draftPath).text()).toBe("keep\n");
});

test("provider identity change after clone leaves no final Organization target", async () => {
  const fixture = await organizationRemoteFixture();
  let updateCalled = false;
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation(),
      reobserve: async () => ({
        ok: false,
        code: "provider_identity_changed",
        message: "renamed",
      }),
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => {
        updateCalled = true;
        return updateReport("current");
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    target: { state: "blocked", reason: "provider_identity_changed" },
  });
  expect(updateCalled).toBe(false);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
});

test("foreign staged Forge binding never reaches the Organization target", async () => {
  const fixture = await organizationRemoteFixture({ repositoryId: "52525252" });
  let reobserved = false;
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      observe: async () => sourceObservation(),
      reobserve: async () => {
        reobserved = true;
        return { ok: true };
      },
      runGit: translatedGitRunner(fixture.remote),
      runPinnedChild: translatedPinnedGitRunner(fixture.remote),
      runUpdate: async () => updateReport("current"),
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "root_manifest_identity_mismatch" },
  });
  expect(reobserved).toBe(false);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
});

test("root without a verified Forge binding is refused identically as legacy and as its migrated transition", async () => {
  // DEV-6512 parity evidence: explicit install demands the verified immutable
  // ID pair in every format, so a legacy -> transition migration of an unbound
  // root changes nothing here (unlike the update and activation gates).
  const modules = scaffoldDocuments().modules;
  const canonical = {
    schema_version: "lazurio.organization.v1",
    kind: "organization",
    organization: {
      slug: "lazurio-example-organization",
      display_name: "Lazurio Example Organization",
      forge_binding: { forge: "github", locator: login, binding_state: "unverified" },
      metadata: {},
    },
    root_repository: null,
    manifests: { modules: "modules.manifest.json" },
    extensions: { legacy: {} },
    compatibility: {
      legacy_projection: {
        path: "company.gen3.json",
        algorithm: "sha256-canonical-json-v1",
        sha256: `sha256:${"0".repeat(64)}`,
      },
    },
  };
  canonical.compatibility.legacy_projection.sha256 = organizationLegacyProjectionHash(canonical, modules);
  const company = projectLegacyOrganizationManifest(canonical, modules);
  const resolve = (canonicalManifest) => resolveOrganizationRootDocuments({
    companyManifest: company,
    modulesManifest: modules,
    canonicalManifest,
  });
  expect(resolve(null)).toMatchObject({ state: "legacy", resource: { root_repository: null } });
  expect(resolve(canonical)).toMatchObject({ state: "transition", resource: { root_repository: null } });
  expect(resolve(canonical).semantic_hash).toBe(resolve(null).semantic_hash);

  for (const format of ["legacy", "transition"]) {
    const fixture = await organizationRemoteFixture();
    await writeFile(join(fixture.source, "company.gen3.json"), `${JSON.stringify(company, null, 2)}\n`);
    if (format === "transition") {
      await writeFile(join(fixture.source, "lazurio.organization.json"), `${JSON.stringify(canonical, null, 2)}\n`);
    }
    await runGit(["add", "--all"], { cwd: fixture.source });
    await runGit(["commit", "-m", `Publish unbound ${format} Organization root`], { cwd: fixture.source });
    await runGit(["push", "origin", "main"], { cwd: fixture.source });

    const report = await installOrganization({
      rootPath: fixture.root,
      githubLogin: login,
      deps: {
        observe: async () => sourceObservation(),
        reobserve: async () => ({ ok: true }),
        runGit: translatedGitRunner(fixture.remote),
        runPinnedChild: translatedPinnedGitRunner(fixture.remote),
        runUpdate: async () => updateReport("current"),
      },
    });

    expect(report, format).toMatchObject({
      state: "blocked",
      target: { reason: "root_manifest_identity_mismatch" },
    });
    expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`)), format).toBe(false);
  }
});

test("dirty existing root fails closed before scoped update", async () => {
  const fixture = await organizationRemoteFixture();
  const deps = {
    observe: async () => sourceObservation(),
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote),
    runPinnedChild: translatedPinnedGitRunner(fixture.remote),
    runUpdate: async () => updateReport("current"),
  };
  const first = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps });
  expect(first.ok).toBe(true);
  const target = join(fixture.root, "organizations", `${login}_GEN3`);
  await writeFile(join(target, "local-draft.txt"), "keep\n");
  let updateCalled = false;

  const second = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      ...deps,
      runUpdate: async () => {
        updateCalled = true;
        return updateReport("current");
      },
    },
  });

  expect(second).toMatchObject({
    state: "blocked",
    target: { state: "blocked", reason: "root_local_changes" },
  });
  expect(updateCalled).toBe(false);
  expect(await Bun.file(join(target, "local-draft.txt")).text()).toBe("keep\n");
});

test("CLI exposes install without weakening activation flags", () => {
  const help = Bun.spawnSync([process.execPath, "lazurio/cli.mjs", "--help"], {
    cwd: join(import.meta.dirname, ".."),
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(help.exitCode).toBe(0);
  expect(help.stdout.toString()).toContain("lazurio organization install <github-login> [--role module-contributor|module-maintainer] [--json]");
  expect(help.stdout.toString()).not.toContain("lazurio organization install <github-login> [--role module-contributor|module-maintainer] [--json] [--root");
  expect(help.stdout.toString()).toContain("builder a steward jsou zastaralé aliasy");

  const invalid = Bun.spawnSync([
    process.execPath,
    "lazurio/cli.mjs",
    "organization",
    "install",
    login,
    "--check",
  ], {
    cwd: join(import.meta.dirname, ".."),
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stderr.toString()).toContain("přijímá GitHub login, ne --check");

  const alternateRoot = Bun.spawnSync([
    process.execPath,
    "lazurio/cli.mjs",
    "organization",
    "install",
    login,
    "--root",
    join(tmpdir(), "alternate-root"),
  ], {
    cwd: join(import.meta.dirname, ".."),
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(alternateRoot.exitCode).toBe(2);
  expect(alternateRoot.stderr.toString()).toContain("vždy používá kanonický Lazurio Root v home");

  const invalidRole = Bun.spawnSync([
    process.execPath,
    "lazurio/cli.mjs",
    "organization",
    "install",
    login,
    "--role",
    "admin",
  ], {
    cwd: join(import.meta.dirname, ".."),
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(invalidRole.exitCode).toBe(2);
  expect(invalidRole.stderr.toString()).toContain("--role podporuje pouze hodnoty module-contributor a module-maintainer");
});

// Decision 0234: `--role` takes the role identifiers; `builder` and `steward`
// stay deprecated aliases with a warning on stderr. The report keeps the
// deployed values. Without gh on PATH the install blocks before any provider
// call or materialization, so the CLI runs without side effects.
test("CLI --role takes the 0234 identifiers and keeps builder and steward as deprecated aliases", async () => {
  const home = await mkdtemp(join(tmpdir(), "lazurio-install-role-option-"));
  roots.push(home);
  const emptyBin = join(home, "bin");
  await mkdir(emptyBin);
  const runInstall = (role) => Bun.spawnSync([
    process.execPath,
    "lazurio/cli.mjs",
    "organization",
    "install",
    login,
    "--role",
    role,
    "--json",
  ], {
    cwd: join(import.meta.dirname, ".."),
    env: { HOME: home, PATH: emptyBin },
    stdout: "pipe",
    stderr: "pipe",
  });

  for (const [option, deployed, alias] of [
    ["module-contributor", "builder", null],
    ["module-maintainer", "steward", null],
    ["builder", "builder", "module-contributor"],
    ["steward", "steward", "module-maintainer"],
  ]) {
    const result = runInstall(option);
    const report = JSON.parse(result.stdout.toString());
    expect(result.exitCode).toBe(1);
    expect(report).toMatchObject({
      state: "blocked",
      access: { role: deployed, status: "blocked" },
      scope: { role: deployed, restricted_slots: "exclude" },
      target: { reason: "github_cli_unavailable" },
    });
    // The human report names the install WRITE gate by its option and says
    // it is no proof of the Module role (review on #722).
    const identifier = alias ?? option;
    expect(renderHumanOrganizationInstall(report))
      .toContain(`Access: blocked · instalační WRITE gate pro --role ${identifier} (roli modulu nedokazuje)`);
    expect(renderHumanOrganizationInstall(report)).toContain(`Scope: ${identifier} · restricted sloty`);
    const stderr = result.stderr.toString();
    if (alias) {
      expect(stderr).toContain(`--role ${option} je zastaralý alias; použijte --role ${alias}`);
    } else {
      expect(stderr).not.toContain("zastaralý alias");
    }
  }
});

test("Builder role blocks before materialization when provider observation did not prove readiness", async () => {
  const fixture = await organizationRemoteFixture();
  let materialized = false;
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "builder",
    deps: {
      observe: async () => sourceObservation(),
      runPinnedChild: async () => {
        materialized = true;
        throw new Error("must not materialize");
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    access: {
      authority: "github",
      role: "builder",
      status: "blocked",
      blockers: [{ reason: "builder_access_not_ready", message: "Instalační WRITE gate pro --role module-contributor neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers." }],
    },
    scope: { role: "builder", restricted_slots: "exclude" },
    target: {
      reason: "builder_access_not_ready",
      // An unverified observation is not proof of missing WRITE (review on #722).
      message: "Instalační WRITE gate pro --role module-contributor neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers.",
    },
  });
  const human = renderHumanOrganizationInstall(report);
  expect(human).toContain("Access: blocked · instalační WRITE gate pro --role module-contributor (roli modulu nedokazuje)");
  expect(human).not.toContain("nemá");
  expect(materialized).toBe(false);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
});

test("Steward role blocks before materialization when provider observation did not prove readiness", async () => {
  const fixture = await organizationRemoteFixture();
  let materialized = false;
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "steward",
    deps: {
      observe: async () => sourceObservation(),
      runPinnedChild: async () => {
        materialized = true;
        throw new Error("must not materialize");
      },
    },
  });

  expect(report).toMatchObject({
    state: "blocked",
    access: {
      authority: "github",
      role: "steward",
      status: "blocked",
      blockers: [{ reason: "steward_access_not_ready", message: "Instalační WRITE gate pro --role module-maintainer neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers." }],
    },
    scope: { role: "steward", restricted_slots: "exclude" },
    target: {
      reason: "steward_access_not_ready",
      // An unverified observation is not proof of missing WRITE (review on #722).
      message: "Instalační WRITE gate pro --role module-maintainer neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers.",
    },
  });
  const human = renderHumanOrganizationInstall(report);
  expect(human).toContain("Access: blocked · instalační WRITE gate pro --role module-maintainer (roli modulu nedokazuje)");
  expect(human).not.toContain("nemá");
  expect(materialized).toBe(false);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN3`))).toBe(false);
});

// Review on #722: a gate that could not be verified keeps the provider's own
// blocker in the report; the summary in target.message and in the human
// output never claims missing WRITE.
test("a failed provider observation behind the --role gate is reported as unverified, not as missing WRITE", async () => {
  for (const [deployed, identifier] of [["builder", "module-contributor"], ["steward", "module-maintainer"]]) {
    const fixture = await organizationRemoteFixture();
    let materialized = false;
    const report = await installOrganization({
      rootPath: fixture.root,
      githubLogin: login,
      role: identifier,
      deps: {
        observe: async () => ({
          ...sourceObservation(),
          access: githubRoleReadinessUnavailable(deployed, "provider_observation_failed", "GitHub vrátil HTTP 502 pro repos/ExampleOrganization/knowledgebase."),
        }),
        runPinnedChild: async () => {
          materialized = true;
          throw new Error("must not materialize");
        },
      },
    });

    expect(report).toMatchObject({
      state: "blocked",
      access: {
        role: deployed,
        status: "blocked",
        blockers: [{ reason: "provider_observation_failed", message: "GitHub vrátil HTTP 502 pro repos/ExampleOrganization/knowledgebase." }],
      },
      scope: { role: deployed, restricted_slots: "exclude" },
      target: {
        reason: `${deployed}_access_not_ready`,
        message: `Instalační WRITE gate pro --role ${identifier} neprošel nebo nešel ověřit; přesný důvod uvádí access.blockers.`,
      },
    });
    const human = renderHumanOrganizationInstall(report);
    expect(human).toContain("! GitHub vrátil HTTP 502 pro repos/ExampleOrganization/knowledgebase.");
    expect(human).not.toContain("nemá");
    expect(materialized).toBe(false);
  }
});

test("Steward install converges ordinary apps and the Mission Control data mount without touching the restricted root slot", async () => {
  const fixture = await restrictedScopeFixture();
  const infraKey = "lazurio-example-organization::infra";
  const first = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "steward",
    deps: fixture.deps,
  });

  expect(first, JSON.stringify(first)).toMatchObject({
    state: "updated",
    ok: true,
    access: { role: "steward", status: "ready" },
    scope: { role: "steward", restricted_slots: "exclude" },
    target: { state: "updated", reason: "root_materialized" },
  });
  expect(first.convergence.restricted_slot_policy).toBe("exclude");
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: infraKey,
    state: "current",
    reason: "excluded_by_role_scope",
    materialization_scope: "excluded_by_role_scope",
  }));
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::mission-control",
    state: "updated",
    reason: "organization_repository_materialized",
  }));
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::knowledgebase",
    state: "updated",
    reason: "module_materialized",
  }));
  expect(first.convergence.results).toContainEqual(expect.objectContaining({
    state: "updated",
    reason: "repository_db_materialized",
    path: `organizations/${login}_GEN3/mission-control/db`,
  }));
  expect(fixture.materialized).not.toContain(infraKey);
  expect(fixture.materialized).toEqual(expect.arrayContaining([
    "lazurio-example-organization::mission-control",
    "lazurio-example-organization::knowledgebase",
  ]));
  expect(existsSync(join(fixture.organizationRoot, "infra"))).toBe(false);
  expect(existsSync(join(fixture.organizationRoot, "mission-control", "db", "repository-db.yaml"))).toBe(true);
  expectNoProviderOperation(fixture, "infra");

  const materializedBeforeRerun = fixture.materialized.length;
  const second = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    role: "steward",
    deps: fixture.deps,
  });
  expect(second, JSON.stringify(second)).toMatchObject({ state: "current", ok: true });
  expect(second.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: infraKey,
    reason: "excluded_by_role_scope",
  }));
  expect(second.convergence.results).toContainEqual(expect.objectContaining({ reason: "repository_db_current" }));
  expect(fixture.materialized).toHaveLength(materializedBeforeRerun);
  expectNoProviderOperation(fixture, "infra");
  expect(organizationInstallExitCode(first)).toBe(0);
  expect(organizationInstallExitCode(second)).toBe(0);
});

test("generic update after a Steward install defers the absent restricted slot but keeps updating a mounted one", async () => {
  const fixture = await restrictedScopeFixture();
  const infraKey = "lazurio-example-organization::infra";
  await installOrganization({ rootPath: fixture.root, githubLogin: login, role: "steward", deps: fixture.deps });

  const deferred = await fixture.runUpdate({ rootPath: fixture.root });
  expect(deferred, JSON.stringify(deferred)).toMatchObject({ state: "current", ok: true, restricted_slot_policy: "defer" });
  expect(deferred.results).toContainEqual(expect.objectContaining({
    repo_key: infraKey,
    state: "current",
    reason: "restricted_not_materialized",
    materialization_scope: "restricted_deferred",
  }));
  expect(fixture.materialized).not.toContain(infraKey);
  expect(fixture.updated).not.toContain(infraKey);
  expectNoProviderOperation(fixture, "infra");

  await initGitRepo(join(fixture.organizationRoot, "infra"));
  const mounted = await fixture.runUpdate({ rootPath: fixture.root });
  expect(mounted, JSON.stringify(mounted)).toMatchObject({ state: "current", ok: true });
  expect(fixture.updated).toContain(infraKey);
  expect(mounted.results.some((result) => result.repo_key === infraKey && result.reason === "restricted_not_materialized")).toBe(false);
  expect(fixture.materialized).not.toContain(infraKey);
});

test("Admin install without a role still materializes the restricted root slot", async () => {
  const fixture = await restrictedScopeFixture();
  const infraKey = "lazurio-example-organization::infra";
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });

  expect(report, JSON.stringify(report)).toMatchObject({
    state: "updated",
    ok: true,
    access: { role: null, status: "not_requested" },
    scope: { role: null, restricted_slots: "include" },
  });
  expect(report.convergence.restricted_slot_policy).toBe("include");
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: infraKey,
    state: "updated",
    reason: "organization_repository_materialized",
  }));
  expect(fixture.materialized).toContain(infraKey);
  expect(existsSync(join(fixture.organizationRoot, "infra"))).toBe(true);
  expect(JSON.stringify(report)).not.toContain("excluded_by_role_scope");
});

test("Builder install shares the restricted exclusion semantics of the Steward scope", async () => {
  const fixture = await restrictedScopeFixture({ role: "builder" });
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, role: "builder", deps: fixture.deps });

  expect(report, JSON.stringify(report)).toMatchObject({
    state: "updated",
    ok: true,
    scope: { role: "builder", restricted_slots: "exclude" },
  });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::infra",
    reason: "excluded_by_role_scope",
  }));
  expect(fixture.materialized).not.toContain("lazurio-example-organization::infra");
  expectNoProviderOperation(fixture, "infra");
});

test("restricted Mission Control excludes its repository-db descendant from a Steward install without any provider operation", async () => {
  const fixture = await restrictedScopeFixture({ missionControlAccess: "restricted" });
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, role: "steward", deps: fixture.deps });

  expect(report, JSON.stringify(report)).toMatchObject({ state: "updated", ok: true });
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    repo_key: "lazurio-example-organization::mission-control",
    reason: "excluded_by_role_scope",
  }));
  expect(report.convergence.results).toContainEqual(expect.objectContaining({
    path: `organizations/${login}_GEN3/mission-control/db`,
    state: "current",
    reason: "excluded_by_role_scope",
  }));
  expect(report.convergence.results.some((result) => result.reason === "repository_db_materialized")).toBe(false);
  expect(fixture.materialized).toEqual(["lazurio-example-organization::knowledgebase"]);
  expect(existsSync(join(fixture.organizationRoot, "mission-control"))).toBe(false);
  expectNoProviderOperation(fixture, "mission-control");
  expect(fixture.gitCalls.some((call) => call.args.includes(fakeDataRemote))).toBe(false);

  const admin = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(admin, JSON.stringify(admin)).toMatchObject({ state: "updated", ok: true, scope: { role: null, restricted_slots: "include" } });
  expect(admin.convergence.results).toContainEqual(expect.objectContaining({ reason: "repository_db_materialized" }));
});

test("unknown slot access classification fails safe for every install scope", async () => {
  for (const role of ["steward", null]) {
    const fixture = await restrictedScopeFixture({ infraAccess: "secret" });
    const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, role, deps: fixture.deps });
    expect(report, JSON.stringify(report)).toMatchObject({ state: "blocked", ok: false });
    expect(report.convergence.results).toContainEqual(expect.objectContaining({
      repo_key: "lazurio-example-organization::infra",
      state: "blocked",
      reason: "access_classification_unknown",
    }));
    expect(fixture.materialized).not.toContain("lazurio-example-organization::infra");
    expectNoProviderOperation(fixture, "infra");
  }
});

function roleReadiness(role) {
  return {
    authority: "github",
    role,
    status: "ready",
    account: { id: "51515151", login: `${role}-account` },
    organization_membership: { state: "active", role: "member" },
    teams: [],
    repositories: [],
    blockers: [],
  };
}

// Organization s běžnými sloty, Mission Control app/data hranicí a restricted
// root slotem `infra`. Install používá skutečný update reconciler nad reálným
// inventářem; Git i materializace jsou špehované, takže test dokáže, že se nad
// vyloučeným slotem nespustila žádná provider operace.
async function restrictedScopeFixture({
  role = "steward",
  infraAccess = "restricted",
  missionControlAccess = "expected",
} = {}) {
  const fixture = await organizationRepositoryDbFixture();
  const documents = fixture.documents;
  const missionControl = documents.modules.module_slots.find((slot) => slot.path === "mission-control");
  missionControl.default_access = missionControlAccess;
  missionControl.required_roles = ["organization-admin"];
  documents.company.layers.push({ path: "infra", kind: "root-docs", ownership: "manual" });
  documents.modules.module_slots.push(
    {
      path: "infra",
      slug: "infra",
      space: "root",
      status: "active",
      default_access: infraAccess,
      required_roles: ["organization-admin"],
      materialization: "doctor_managed_nested_repo",
      git: { url: `git@github.com:${login}/infra.git`, branch: "main" },
    },
    {
      path: "workspace/knowledgebase",
      slug: "knowledgebase",
      status: "active",
      default_access: "expected",
      required_roles: ["*"],
      teams: ["workspace"],
      git: { url: `git@github.com:${login}/knowledgebase.git`, branch: "main" },
    },
  );
  await writeFile(join(fixture.source, "company.gen3.json"), `${JSON.stringify(documents.company, null, 2)}\n`);
  await writeFile(join(fixture.source, "modules.manifest.json"), `${JSON.stringify(documents.modules, null, 2)}\n`);
  await runGit(["add", "company.gen3.json", "modules.manifest.json"], { cwd: fixture.source });
  await runGit(["commit", "-m", "Declare restricted scope fixture"], { cwd: fixture.source });
  await runGit(["push", "origin", "main"], { cwd: fixture.source });

  const organizationRoot = join(fixture.root, "organizations", `${login}_GEN3`);
  const remoteMap = new Map([
    [fakeHttpsRemote, fixture.remote],
    [fakeDataRemote, fixture.dataRemote],
  ]);
  const gitCalls = [];
  const materialized = [];
  const updated = [];
  const spy = (runner) => async (args, options) => {
    gitCalls.push({ args, cwd: options?.cwd ?? null });
    return runner(args, options);
  };
  const identity = (item) => ({
    repo_key: item.key,
    repo_kind: item.repo_kind,
    organization: item.organization ?? null,
    module: item.module ?? null,
    path: item.repo_path ?? item.absolute_path,
  });
  const runUpdate = async ({ rootPath, organizations = null, restrictedSlotPolicy = "defer", brokeredIdentity = undefined }) => runLazurioUpdate({
    rootPath,
    organizations,
    restrictedSlotPolicy,
    runtimeRoot: join(fixture.root, "..", "runtime"),
    deps: {
      ...(brokeredIdentity === undefined ? {} : { brokeredIdentity }),
      acquireLock: async () => ({ release: async () => {} }),
      updateRepo: async (item) => {
        updated.push(item.key);
        return { ...identity(item), state: "current", reason: "already_current", message: "current" };
      },
      materializeRepo: async ({ repo }) => {
        materialized.push(repo.key);
        gitCalls.push({ args: ["clone", repo.repo], cwd: repo.absolute_path });
        if (repo.module === "mission-control") await ensureRepositoryDbParentCheckout(fixture);
        else await initGitRepo(repo.absolute_path);
        return { ok: true, outcome: "materialized", head: "a".repeat(40) };
      },
      discoverApps: async () => ({ apps: [], failures: [] }),
    },
  });
  const deps = {
    observe: async ({ role: requestedRole }) => ({
      ...sourceObservation({ documents }),
      ...(requestedRole ? { access: roleReadiness(requestedRole) } : {}),
    }),
    reobserve: async () => ({ ok: true }),
    runGit: spy(translatedGitRunner(fixture.remote, remoteMap)),
    runPinnedChild: spy(translatedPinnedGitRunner(fixture.remote, remoteMap)),
    runUpdate,
  };
  return { ...fixture, organizationRoot, deps, runUpdate, gitCalls, materialized, updated, role };
}

function expectNoProviderOperation(fixture, slotPath) {
  const slotRoot = join(fixture.organizationRoot, slotPath);
  const offending = fixture.gitCalls.filter((call) => (
    (typeof call.cwd === "string" && (call.cwd === slotRoot || call.cwd.startsWith(`${slotRoot}/`)))
    || call.args.some((arg) => typeof arg === "string" && arg.includes(`/${slotPath}.git`))
  ));
  expect(offending).toEqual([]);
}

function sourceObservation({ documents = scaffoldDocuments() } = {}) {
  return {
    ok: true,
    organization: { id: ids.organization, login, label: "GitHub Organization" },
    repository: {
      id: ids.repository,
      name: `${login}_GEN3`,
      full_name: fullName,
      default_branch: "main",
      private: false,
      clone_url: fakeHttpsRemote,
      ssh_url: fakeSshRemote,
      read_url: fakeHttpsRemote,
    },
    documents,
  };
}

// A clean GEN4 root: canonical manifest and modules only, no company.gen3.json
// and no compatibility block (LZD-0041 B and G1). The scaffold still founds
// GEN3 roots, so the fixture re-binds a scaffolded manifest to the GEN4
// repository instead of founding one.
function cleanGen4Documents({ repositoryId = gen4RepositoryId } = {}) {
  const scaffold = createOrganizationScaffold({
    organization: {
      id: ids.organization,
      login,
      slug: "lazurio-example-organization",
      displayName: "Lazurio Example Organization",
    },
    repository: { id: ids.repository, name: `${login}_GEN3`, fullName, defaultBranch: "main" },
  });
  const files = new Map(scaffold.files.map((file) => [file.path, file.content]));
  const canonical = JSON.parse(files.get("lazurio.organization.json"));
  canonical.root_repository = { ...canonical.root_repository, locator: `${login}/${login}_GEN4`, repository_id: repositoryId };
  delete canonical.compatibility;
  return { company: null, modules: JSON.parse(files.get("modules.manifest.json")), canonical };
}

function scaffoldDocuments() {
  const scaffold = createOrganizationScaffold({
    organization: {
      id: ids.organization,
      login,
      slug: "lazurio-example-organization",
      displayName: "Lazurio Example Organization",
    },
    repository: {
      id: ids.repository,
      name: `${login}_GEN3`,
      fullName,
      defaultBranch: "main",
    },
  });
  const files = new Map(scaffold.files.map((file) => [file.path, file.content]));
  return {
    company: JSON.parse(files.get("company.gen3.json")),
    modules: JSON.parse(files.get("modules.manifest.json")),
    canonical: null,
  };
}

async function organizationRemoteFixture({ repositoryId = ids.repository } = {}) {
  const root = await mkdtemp(join(tmpdir(), "lazurio-organization-install-"));
  roots.push(root);
  await mkdir(join(root, "organizations"), { recursive: true });
  const source = join(root, "source");
  const remote = join(root, "remote.git");
  await initGitRepo(source, { remotePath: remote });
  const scaffold = createOrganizationScaffold({
    organization: {
      id: ids.organization,
      login,
      slug: "lazurio-example-organization",
      displayName: "Lazurio Example Organization",
    },
    repository: {
      id: repositoryId,
      name: `${login}_GEN3`,
      fullName,
      defaultBranch: "main",
    },
  });
  // These fixtures model a legacy Organization root that tests then edit
  // through company.gen3.json. A scaffold now also emits the canonical
  // lazurio.organization.json (transition); keeping it here would turn every
  // hand edit of the legacy file into the fail-closed `conflict` state. The
  // canonical scaffold pair is covered by the scaffold and migration tests.
  for (const file of scaffold.files.filter((entry) => entry.path !== "lazurio.organization.json")) {
    const path = join(source, file.path);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.content);
  }
  await runGit(["add", "--all"], { cwd: source });
  await runGit(["commit", "-m", "Add Organization scaffold"], { cwd: source });
  await runGit(["push", "origin", "main"], { cwd: source });
  return { root, remote, source };
}

async function organizationRepositoryDbFixture({
  includeRepositoryDb = true,
  repositoryDbStatus = "active",
  repositoryDbMaterialization = "repository_db_mount",
} = {}) {
  const fixture = await organizationRemoteFixture();
  const documents = scaffoldDocuments();
  documents.company.layers ??= [];
  documents.company.layers.push({ path: "mission-control", kind: "root-docs", ownership: "manual" });
  documents.modules.module_slots.push({
    path: "mission-control",
    slug: "mission-control",
    source_of_truth: "git-native",
    space: "root",
    status: "active",
    materialization: "doctor_managed_nested_repo",
    git: { url: `git@github.com:${login}/mission-control.git`, branch: "main" },
  });
  if (includeRepositoryDb) {
    documents.modules.module_slots.push({
      path: "mission-control/db",
      slug: "mission-control-data",
      source_of_truth: "repository-db:v3",
      space: "root",
      status: repositoryDbStatus,
      materialization: repositoryDbMaterialization,
      git: { url: fakeDataRemote, branch: "v3" },
    });
  }
  await writeFile(join(fixture.source, "company.gen3.json"), `${JSON.stringify(documents.company, null, 2)}\n`);
  await writeFile(join(fixture.source, "modules.manifest.json"), `${JSON.stringify(documents.modules, null, 2)}\n`);
  await runGit(["add", "company.gen3.json", "modules.manifest.json"], { cwd: fixture.source });
  await runGit(["commit", "-m", "Declare repository-db fixture"], { cwd: fixture.source });
  await runGit(["push", "origin", "main"], { cwd: fixture.source });

  const dataSource = join(fixture.root, "data-source");
  const dataRemote = join(fixture.root, "data-remote.git");
  await initGitRepo(dataSource, { remotePath: dataRemote });
  await runGit(["switch", "-c", "v3"], { cwd: dataSource });
  await writeFile(join(dataSource, "repository-db.yaml"), "schema_version: repository-db.config.v1\n");
  await runGit(["add", "repository-db.yaml"], { cwd: dataSource });
  await runGit(["commit", "-m", "Add repository-db fixture"], { cwd: dataSource });
  await runGit(["push", "origin", "v3"], { cwd: dataSource });
  return { ...fixture, documents, dataRemote };
}

async function organizationWorkspaceRepositoryDbFixture({
  repositoryDbStatus = "active",
  repositoryDbMaterialization = "repository_db_mount",
  parentAccess = "role_based",
  teams = ["lazurio"],
  guestHome = null,
  guestDataOwner = guestHome,
} = {}) {
  const fixture = await organizationRemoteFixture();
  const organizationRoot = join(fixture.root, "organizations", `${login}_GEN3`);
  const documents = scaffoldDocuments();
  // Hostující varianta (DEV-6694): stejný pár Modul + data mount, ale jako
  // Modul domovské Organizace guestHome ve workspace/<guestHome>_GEN3/.
  const parentSlotPath = guestHome ? `workspace/${guestHome}_GEN3/content-lazurio` : "workspace/content-lazurio";
  const workspaceDataRemote = guestHome
    ? `git@github.com:${guestDataOwner}/content-lazurio-data.git`
    : fakeWorkspaceDataRemote;
  const guest = guestHome ? { home_organization: guestHome } : {};
  documents.modules.module_slots.push(
    {
      path: parentSlotPath,
      slug: "content-lazurio",
      ...guest,
      teams,
      source_of_truth: "git-native",
      status: "active",
      default_access: parentAccess,
      required_roles: ["team-member"],
      git: { url: `git@github.com:${guestHome ?? login}/content-lazurio.git`, branch: "main" },
    },
    {
      path: `${parentSlotPath}/db`,
      slug: "content-lazurio-data",
      ...guest,
      teams,
      source_of_truth: "repository-db:v3",
      status: repositoryDbStatus,
      default_access: "role_based",
      required_roles: ["team-member"],
      materialization: repositoryDbMaterialization,
      git: { url: workspaceDataRemote, branch: "v3" },
    },
  );
  await writeFile(join(fixture.source, "company.gen3.json"), `${JSON.stringify(documents.company, null, 2)}\n`);
  await writeFile(join(fixture.source, "modules.manifest.json"), `${JSON.stringify(documents.modules, null, 2)}\n`);
  await runGit(["add", "company.gen3.json", "modules.manifest.json"], { cwd: fixture.source });
  await runGit(["commit", "-m", "Declare Workspace repository-db fixture"], { cwd: fixture.source });
  await runGit(["push", "origin", "main"], { cwd: fixture.source });

  const dataSource = join(fixture.root, "workspace-data-source");
  const dataRemote = join(fixture.root, "workspace-data-remote.git");
  await initGitRepo(dataSource, { remotePath: dataRemote });
  await runGit(["switch", "-c", "v3"], { cwd: dataSource });
  await writeFile(join(dataSource, "repository-db.yaml"), "schema_version: repository-db.config.v1\n");
  await runGit(["add", "repository-db.yaml"], { cwd: dataSource });
  await runGit(["commit", "-m", "Add Workspace repository-db fixture"], { cwd: dataSource });
  await runGit(["push", "origin", "v3"], { cwd: dataSource });
  return { ...fixture, organizationRoot, documents, dataRemote, parentSlotPath, workspaceDataRemote };
}

async function ensureRepositoryDbParentCheckout(fixture) {
  const parentPath = join(fixture.root, "organizations", `${login}_GEN3`, "mission-control");
  if (existsSync(join(parentPath, ".git"))) return parentPath;
  const parentRemote = join(fixture.root, "mission-control-remote.git");
  await initGitRepo(parentPath, { remotePath: parentRemote });
  await writeFile(join(parentPath, ".gitignore"), "db/\n");
  await runGit(["add", ".gitignore"], { cwd: parentPath });
  await runGit(["commit", "-m", "Ignore repository-db checkout"], { cwd: parentPath });
  await runGit(["push", "origin", "main"], { cwd: parentPath });
  return parentPath;
}

async function ensureWorkspaceRepositoryDbParentCheckout(fixture) {
  const parentPath = join(fixture.organizationRoot, ...(fixture.parentSlotPath ?? "workspace/content-lazurio").split("/"));
  if (existsSync(join(parentPath, ".git"))) return parentPath;
  const parentRemote = join(fixture.root, "content-lazurio-remote.git");
  await mkdir(dirname(parentPath), { recursive: true });
  await initGitRepo(parentPath, { remotePath: parentRemote });
  await writeFile(join(parentPath, ".gitignore"), "db/\n");
  await runGit(["add", ".gitignore"], { cwd: parentPath });
  await runGit(["commit", "-m", "Ignore Workspace repository-db checkout"], { cwd: parentPath });
  await runGit(["push", "origin", "main"], { cwd: parentPath });
  return parentPath;
}

function translatedGitRunner(localRemote, remoteMap = new Map([[fakeHttpsRemote, localRemote]])) {
  return async (args, options) => {
    const declaredRemote = args.find((arg) => remoteMap.has(arg)) ?? null;
    const translated = args.map((arg) => remoteMap.get(arg) ?? arg);
    const result = await runGit(translated, options);
    if (args.includes("clone") && result.ok && declaredRemote) {
      const staging = args.at(-1);
      const setRemote = await runGit(["remote", "set-url", "origin", declaredRemote], { cwd: staging });
      if (!setRemote.ok) return setRemote;
    }
    return result;
  };
}

function translatedPinnedGitRunner(localRemote, remoteMap = new Map([[fakeHttpsRemote, localRemote]])) {
  return async (args, options) => {
    const declaredRemote = args.find((arg) => remoteMap.has(arg)) ?? null;
    const translated = args.map((arg) => remoteMap.get(arg) ?? arg);
    const result = await runGitInPinnedTemporaryChild(translated, options);
    if (args.includes("clone") && result.ok && declaredRemote) {
      const staging = join(options.cwd, result.child_name);
      const setRemote = await runGit(["remote", "set-url", "origin", declaredRemote], { cwd: staging });
      if (!setRemote.ok) return setRemote;
    }
    return result;
  };
}

function hostedTeamEnvironment(teamId) {
  return {
    LAZURIO_WORKSPACE_PROFILE: "hosted",
    LAZURIO_ORGANIZATION_SLUG: "lazurio-example-organization",
    LAZURIO_TEAM_ID: teamId,
    LAZURIO_HOSTED_DOMAIN: "example.lazurio.io",
    LAZURIO_HOSTED_MACHINE: "vm-01",
  };
}

function updateReport(state) {
  return {
    schema_version: "lazurio.update.v1",
    state,
    ok: state !== "blocked",
    run_id: "fixture",
    generated_at: "2026-08-26T00:00:00.000Z",
    root: "/fixture",
    results: [],
    warnings: [],
    next_action: null,
  };
}

// `gen3: null` makes the GEN3 candidate absent; `gen4` (absent by default)
// adds `<login>_GEN4` with its own documents (LZD-0041 G1).
// `failures` maps a contents endpoint (`<owner>/<repo>/<path>`) to an HTTP
// status the read fails with.
function providerFixture({ calls, documents, privateRepository = false, gen3 = true, gen4 = null, failures = {} }) {
  const encoded = (value) => Buffer.from(`${JSON.stringify(value)}\n`).toString("base64");
  const notFound = { status: 1, stdout: "", stderr: "gh: Not Found (HTTP 404)" };
  const gen4FullName = `${login}/${login}_GEN4`;
  return (call) => {
    calls.push(call);
    if (call.args[0] === "auth") return { status: 0, stdout: "", stderr: "" };
    const endpoint = call.args[1];
    const failing = Object.entries(failures).find(([key]) => {
      const [owner, repo, ...path] = key.split("/");
      return endpoint === `repos/${owner}/${repo}/contents/${path.join("/")}?ref=main`;
    });
    if (failing) return { status: 1, stdout: "", stderr: `gh: Request failed (HTTP ${failing[1]})` };
    if (endpoint === `orgs/${login}`) return ok({ id: Number(ids.organization), login });
    if (endpoint === `repos/${gen4FullName}`) {
      if (gen4 === null) return notFound;
      return ok({
        id: Number(gen4.id ?? gen4RepositoryId),
        name: `${login}_GEN4`,
        full_name: gen4FullName,
        default_branch: "main",
        private: privateRepository,
        clone_url: `https://github.com/${gen4FullName}.git`,
        ssh_url: `git@github.com:${gen4FullName}.git`,
        owner: { id: Number(ids.organization), login },
      });
    }
    if (endpoint?.startsWith(`repos/${gen4FullName}/contents/`)) {
      const document = {
        "company.gen3.json": gen4.documents.company,
        "modules.manifest.json": gen4.documents.modules,
        "lazurio.organization.json": gen4.documents.canonical,
      }[endpoint.slice(`repos/${gen4FullName}/contents/`.length).replace(/\?ref=main$/u, "")];
      return document === null || document === undefined ? notFound : ok({ encoding: "base64", content: encoded(document) });
    }
    if (endpoint?.startsWith(`repos/${fullName}`) && gen3 === null) return notFound;
    if (gen3 !== true && endpoint?.startsWith(`repos/${fullName}/contents/`)) {
      const document = {
        "company.gen3.json": gen3.company,
        "modules.manifest.json": gen3.modules,
        "lazurio.organization.json": gen3.canonical,
      }[endpoint.slice(`repos/${fullName}/contents/`.length).replace(/\?ref=main$/u, "")];
      return document === null || document === undefined ? notFound : ok({ encoding: "base64", content: encoded(document) });
    }
    if (endpoint === `repos/${fullName}`) {
      return ok({
        id: Number(ids.repository),
        name: `${login}_GEN3`,
        full_name: fullName,
        default_branch: "main",
        private: privateRepository,
        clone_url: fakeHttpsRemote,
        ssh_url: fakeSshRemote,
        owner: { id: Number(ids.organization), login },
      });
    }
    if (endpoint === `repos/${fullName}/contents/company.gen3.json?ref=main`) {
      return ok({ encoding: "base64", content: encoded(documents.company) });
    }
    if (endpoint === `repos/${fullName}/contents/modules.manifest.json?ref=main`) {
      return ok({ encoding: "base64", content: encoded(documents.modules) });
    }
    if (endpoint === `repos/${fullName}/contents/lazurio.organization.json?ref=main`) {
      return { status: 1, stdout: "", stderr: "gh: Not Found (HTTP 404)" };
    }
    throw new Error(`unexpected provider call ${call.args.join(" ")}`);
  };
}

function ok(value) {
  return { status: 0, stdout: JSON.stringify(value), stderr: "" };
}


async function dbFirstFixture() {
  const fixture = await organizationRepositoryDbFixture();
  const parentRemote = join(fixture.root, "app-remote.git");
  const appSource = join(fixture.root, "app-source");
  await initGitRepo(appSource, { remotePath: parentRemote });
  await writeFile(join(appSource, ".gitignore"), "db/\n");
  await mkdir(join(appSource, "app"));
  await writeFile(join(appSource, "app/main.mjs"), "app code\n");
  await runGit(["add", "."], { cwd: appSource });
  await runGit(["commit", "-m", "App fixture"], { cwd: appSource });
  await runGit(["push", "origin", "main"], { cwd: appSource });
  const organizationRoot = join(fixture.root, "organizations", `${login}_GEN3`);
  expect((await runGit(["clone", "--branch", "main", fixture.remote, organizationRoot], { cwd: fixture.root })).ok).toBe(true);
  await runGit(["remote", "set-url", "origin", fakeHttpsRemote], { cwd: organizationRoot });
  const parent = join(organizationRoot, "mission-control");
  const db = join(parent, "db");
  await mkdir(parent);
  await runGit(["clone", "--branch", "v3", fixture.dataRemote, db], { cwd: fixture.root });
  await runGit(["remote", "set-url", "origin", fakeDataRemote], { cwd: db });
  const remotes = new Map([[fakeHttpsRemote, fixture.remote], [fakeDataRemote, fixture.dataRemote], [`git@github.com:${login}/mission-control.git`, parentRemote]]);
  const deps = {
    observe: async () => sourceObservation({ documents: fixture.documents }), reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(fixture.remote, remotes), runPinnedChild: translatedPinnedGitRunner(fixture.remote, remotes),
    runUpdate: async () => existsSync(join(parent, ".git")) ? updateReport("current") : {
      ...updateReport("blocked"), results: [{ state: "blocked", reason: "managed_checkout_not_repository", repo_key: `${login}::mission-control`, repo_kind: "root_repo", module: "mission-control", path: `organizations/${login}_GEN3/mission-control` }],
    },
  };
  return { ...fixture, deps, parent, db, appSource };
}
const macRecoveryTest = process.platform === "darwin" ? test : test.skip;
macRecoveryTest("db-first Organization install preserves canonical data and converges idempotently", async () => {
  const fixture = await dbFirstFixture();
  const before = await lstat(fixture.db);
  const head = (await runGit(["rev-parse", "HEAD"], { cwd: fixture.db })).stdout;
  const contents = await readFile(join(fixture.db, "repository-db.yaml"), "utf8");
  const first = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(first, JSON.stringify(first)).toMatchObject({ state: "updated", ok: true });
  expect(first.convergence.results).toContainEqual(expect.objectContaining({ reason: "repository_parent_recovered" }));
  expect(await readFile(join(fixture.parent, "app/main.mjs"), "utf8")).toBe("app code\n");
  expect((await lstat(fixture.db)).ino).toBe(before.ino);
  expect((await runGit(["rev-parse", "HEAD"], { cwd: fixture.db })).stdout).toBe(head);
  expect(await readFile(join(fixture.db, "repository-db.yaml"), "utf8")).toBe(contents);
  expect((await runGit(["remote", "get-url", "origin"], { cwd: fixture.db })).stdout).toBe(fakeDataRemote);
  expect((await runGit(["branch", "--show-current"], { cwd: fixture.db })).stdout).toBe("v3");
  expect(await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps })).toMatchObject({ state: "current", ok: true });
});
for (const fault of ["dirty", "foreign", "branch", "unknown", "symlink", "tracked-db", "not-ignored"]) macRecoveryTest(`db-first recovery rejects ${fault} without app publication`, async () => {
  const fixture = await dbFirstFixture();
  if (fault === "symlink") { await rename(fixture.db, join(fixture.root, "db-original")); await symlink(join(fixture.root, "db-original"), fixture.db); }
  if (fault === "dirty") await writeFile(join(fixture.db, "local-note"), "keep");
  if (fault === "foreign") await runGit(["remote", "set-url", "origin", "git@github.com:Other/data.git"], { cwd: fixture.db });
  if (fault === "branch") await runGit(["checkout", "-b", "local-work"], { cwd: fixture.db });
  if (fault === "unknown") await writeFile(join(fixture.parent, "local-note"), "keep");
  if (fault === "tracked-db" || fault === "not-ignored") {
    await writeFile(join(fixture.appSource, ".gitignore"), "");
    if (fault === "tracked-db") { await mkdir(join(fixture.appSource, "db")); await writeFile(join(fixture.appSource, "db/foreign"), "never publish"); }
    await runGit(["add", "."], { cwd: fixture.appSource });
    await runGit(["commit", "-m", "Fault fixture"], { cwd: fixture.appSource });
    await runGit(["push", "origin", "main"], { cwd: fixture.appSource });
  }
  const before = await lstat(fixture.db);
  const head = (await runGit(["rev-parse", "HEAD"], { cwd: fixture.db })).stdout;
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({ state: "blocked", ok: false });
  expect(report.target.state).toBe("current");
  expect(report.convergence.results).toContainEqual(expect.objectContaining({ reason: fault === "symlink" ? "repository_db_target_unsafe" : fault === "unknown" ? "repository_parent_recovery_content_unknown" : ["tracked-db", "not-ignored"].includes(fault) ? "repository_parent_db_preservation_failed" : "repository_db_identity_mismatch" }));
  expect(existsSync(join(fixture.parent, ".git"))).toBe(false);
  expect(existsSync(join(fixture.parent, "app"))).toBe(false);
  expect((await lstat(fixture.db)).ino).toBe(before.ino);
  expect((await runGit(["rev-parse", "HEAD"], { cwd: fixture.db })).stdout).toBe(head);
});


// LZD-0041 G1: install probes `<login>_GEN4` and `<login>_GEN3` and takes the
// root its own documents declare; GEN4 wins when both declare themselves.
test("G1: install observes a clean GEN4 root without company.gen3.json or compatibility", () => {
  const calls = [];
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls, documents: scaffoldDocuments(), gen3: null, gen4: { documents: cleanGen4Documents() } }),
  });
  expect(source).toMatchObject({
    ok: true,
    repository: { id: gen4RepositoryId, name: `${login}_GEN4`, full_name: `${login}/${login}_GEN4` },
    documents: { company: null },
    resource: { organization: { slug: "lazurio-example-organization" }, root_repository: { locator: `${login}/${login}_GEN4` } },
  });
});

test("G1: install keeps GEN3 while the GEN4 copy still declares GEN3, and takes GEN4 once both declare themselves", () => {
  const gen3Documents = scaffoldDocuments();
  const copyDeclaringGen3 = { documents: { ...gen3Documents } };
  const keep = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: gen3Documents, gen4: copyDeclaringGen3 }),
  });
  expect(keep).toMatchObject({ ok: true, repository: { id: ids.repository, full_name: fullName } });

  const both = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: gen3Documents, gen4: { documents: cleanGen4Documents() } }),
  });
  expect(both).toMatchObject({ ok: true, repository: { id: gen4RepositoryId, full_name: `${login}/${login}_GEN4` } });
});

test("G1: an unreadable GEN4 candidate stops the install instead of falling back to GEN3 (Pablo's review of #734)", () => {
  for (const status of [500, 403]) {
    const source = observeOrganizationInstallSource({
      githubLogin: login,
      resolveGitHubCli: () => "/usr/bin/gh",
      runGitHubCli: providerFixture({
        calls: [],
        documents: scaffoldDocuments(),
        gen4: { documents: cleanGen4Documents() },
        failures: { [`${login}/${login}_GEN4/modules.manifest.json`]: status },
      }),
    });
    expect(source.ok, `HTTP ${status}`).toBe(false);
    expect(source.code).toBe(status === 403 ? "github_access_denied" : "github_transport_failed");
  }
});

test("G1: a GEN4 candidate without root documents (HTTP 404) stays empty beside a working GEN3", () => {
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: scaffoldDocuments(), gen4: { documents: {} } }),
  });
  expect(source).toMatchObject({ ok: true, repository: { id: ids.repository, full_name: fullName } });
});

test("G1: a GEN4 root declared by its own manifest but missing modules.manifest.json stops the install instead of falling back to GEN3 (Pablo's review of #734)", () => {
  const incomplete = { documents: { ...cleanGen4Documents(), modules: null } };
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: scaffoldDocuments(), gen4: incomplete }),
  });
  expect(source).toMatchObject({ ok: false, code: "root_repository_incomplete" });

  const alone = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: scaffoldDocuments(), gen3: null, gen4: incomplete }),
  });
  expect(alone.ok).toBe(false);
});

test("G1: a GEN4 copy with only modules.manifest.json, declaring nothing, stays empty beside a working GEN3", () => {
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: scaffoldDocuments(), gen4: { documents: { modules: cleanGen4Documents().modules } } }),
  });
  expect(source).toMatchObject({ ok: true, repository: { id: ids.repository, full_name: fullName } });
});

test("B: a failed read of an optional root document stops verification; only HTTP 404 means absent (Pablo's review of #734)", () => {
  for (const path of ["company.gen3.json", "lazurio.organization.json"]) {
    for (const status of [500, 403]) {
      const source = observeOrganizationInstallSource({
        githubLogin: login,
        resolveGitHubCli: () => "/usr/bin/gh",
        runGitHubCli: providerFixture({ calls: [], documents: scaffoldDocuments(), failures: { [`${fullName}/${path}`]: status } }),
      });
      expect(source.ok, `${path} HTTP ${status}`).toBe(false);
      expect(source.code).toBe(status === 403 ? "github_access_denied" : "github_transport_failed");
    }
  }
});

test("G1: two root candidates without a safe choice stop the install", () => {
  const undeclared = scaffoldDocuments();
  const foreign = structuredClone(undeclared);
  delete foreign.company.forge_binding;
  delete foreign.company.company.root_repository;
  delete foreign.company.company.repository;
  const source = observeOrganizationInstallSource({
    githubLogin: login,
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli: providerFixture({ calls: [], documents: foreign, gen4: { documents: foreign } }),
  });
  expect(source).toMatchObject({ ok: false, code: "root_repository_ambiguous" });
});

// Decision N2 (LZD-0041): a GEN4 root installs into `organizations/X_GEN4`;
// an Environment that still has `organizations/X_GEN3` keeps that folder
// while its origin points at X_GEN4 until the folder is renamed.
const gen4FullName = `${login}/${login}_GEN4`;
const gen4HttpsRemote = `https://github.com/${gen4FullName}.git`;

function gen4SourceObservation() {
  const documents = cleanGen4Documents();
  return {
    ok: true,
    organization: { id: ids.organization, login, label: "GitHub Organization" },
    repository: {
      id: gen4RepositoryId,
      name: `${login}_GEN4`,
      full_name: gen4FullName,
      default_branch: "main",
      private: false,
      clone_url: gen4HttpsRemote,
      ssh_url: `git@github.com:${gen4FullName}.git`,
      read_url: gen4HttpsRemote,
    },
    documents,
    resource: resolveOrganizationRootDocuments({
      companyManifest: null,
      modulesManifest: documents.modules,
      canonicalManifest: documents.canonical,
    }).resource,
  };
}

async function gen4RemoteFixture({ canonical, modules } = cleanGen4Documents()) {
  const root = await mkdtemp(join(tmpdir(), "lazurio-organization-install-gen4-"));
  roots.push(root);
  await mkdir(join(root, "organizations"), { recursive: true });
  const source = join(root, "source");
  const remote = join(root, "remote.git");
  await initGitRepo(source, { remotePath: remote });
  await writeFile(join(source, "lazurio.organization.json"), `${JSON.stringify(canonical, null, 2)}\n`);
  await writeFile(join(source, "modules.manifest.json"), `${JSON.stringify(modules, null, 2)}\n`);
  await runGit(["add", "--all"], { cwd: source });
  await runGit(["commit", "-m", "Clean GEN4 root"], { cwd: source });
  await runGit(["push", "origin", "main"], { cwd: source });
  const remotes = new Map([[gen4HttpsRemote, remote]]);
  const updates = [];
  const deps = {
    observe: async () => gen4SourceObservation(),
    reobserve: async () => ({ ok: true }),
    runGit: translatedGitRunner(remote, remotes),
    runPinnedChild: translatedPinnedGitRunner(remote, remotes),
    runUpdate: async ({ organizations }) => {
      updates.push(organizations);
      return updateReport("current");
    },
  };
  return { root, remote, deps, updates };
}

async function cloneInto(fixture, folder, origin) {
  const path = join(fixture.root, "organizations", folder);
  expect((await runGit(["clone", "--branch", "main", fixture.remote, path], { cwd: fixture.root })).ok).toBe(true);
  await runGit(["remote", "set-url", "origin", origin], { cwd: path });
  return path;
}

test("N2: a new install of a clean GEN4 root materializes organizations/X_GEN4", async () => {
  const fixture = await gen4RemoteFixture();
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({
    state: "updated",
    ok: true,
    organization: { repository: gen4FullName, repository_id: gen4RepositoryId },
    target: { state: "updated", reason: "root_materialized", path: `organizations/${login}_GEN4` },
  });
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN4`, "lazurio.organization.json"))).toBe(true);
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN4`, "company.gen3.json"))).toBe(false);
  expect(fixture.updates[0]).toEqual([{
    slug: "lazurio-example-organization",
    display_name: "Lazurio Example Organization",
    path: `organizations/${login}_GEN4`,
    status: "active",
    default_branch: "main",
    repository: gen4HttpsRemote,
  }]);
});

test("N2: an existing organizations/X_GEN3 folder whose origin moved to X_GEN4 stays the root folder", async () => {
  const fixture = await gen4RemoteFixture();
  await cloneInto(fixture, `${login}_GEN3`, gen4HttpsRemote);
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({
    state: "current",
    ok: true,
    target: { state: "current", reason: "root_current", path: `organizations/${login}_GEN3` },
  });
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN4`))).toBe(false);
  expect(fixture.updates[0][0].path).toBe(`organizations/${login}_GEN3`);
});

test("N2: a case-folded organizations/x_gen3 folder blocks a GEN4 install instead of materializing a second root (Codex review of #734)", async () => {
  const fixture = await gen4RemoteFixture();
  const report = await installOrganization({
    rootPath: fixture.root,
    githubLogin: login,
    deps: {
      ...fixture.deps,
      readDirectory: async () => [`${login}_GEN3`.toLowerCase()],
    },
  });
  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "materialization_target_case_collision" },
  });
  expect(existsSync(join(fixture.root, "organizations", `${login}_GEN4`))).toBe(false);
  expect(fixture.updates).toEqual([]);
});

test("N2: a renamed organizations/X_GEN4 folder is the root folder", async () => {
  const fixture = await gen4RemoteFixture();
  await cloneInto(fixture, `${login}_GEN4`, gen4HttpsRemote);
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({ state: "current", target: { reason: "root_current", path: `organizations/${login}_GEN4` } });
});

test("N2: an X_GEN3 folder still on the GEN3 origin is not silently switched to the GEN4 root", async () => {
  const fixture = await gen4RemoteFixture();
  await cloneInto(fixture, `${login}_GEN3`, fakeHttpsRemote);
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({
    state: "blocked",
    target: { reason: "root_git_identity_mismatch", path: `organizations/${login}_GEN3` },
  });
  expect(fixture.updates).toHaveLength(0);
});

test("N2: two folders for one Organization are never guessed between", async () => {
  const fixture = await gen4RemoteFixture();
  await cloneInto(fixture, `${login}_GEN3`, gen4HttpsRemote);
  await cloneInto(fixture, `${login}_GEN4`, gen4HttpsRemote);
  const report = await installOrganization({ rootPath: fixture.root, githubLogin: login, deps: fixture.deps });
  expect(report).toMatchObject({ state: "blocked", target: { reason: "organization_mount_ambiguous" } });
  expect(fixture.updates).toHaveLength(0);
});

const approvedRoot = {
  githubLogin: login,
  expectedOrganizationId: ids.organization,
  expectedRootRepository: gen4FullName,
  expectedRepositoryId: gen4RepositoryId,
};

function recoveryProvider(calls, overrides = {}) {
  const provider = providerFixture({
    calls, documents: scaffoldDocuments(), gen4: { documents: cleanGen4Documents() }, ...overrides,
  });
  return {
    resolveGitHubCli: () => "/usr/bin/gh",
    runGitHubCli(call) {
      if (call.args[1] === `repositories/${gen4RepositoryId}`) {
        calls.push(call);
        return ok({ id: Number(gen4RepositoryId), full_name: gen4FullName, owner: { id: Number(ids.organization) } });
      }
      return provider(call);
    },
  };
}

test("bound recovery rejects incomplete or malformed expectations before contacting GitHub", () => {
  const calls = [];
  for (const change of [
    { expectedOrganizationId: null }, { expectedRepositoryId: null }, { expectedRootRepository: null },
    { expectedRepositoryId: ["1"] }, { expectedOrganizationId: ["1"] },
    { expectedRepositoryId: "0" }, { expectedRepositoryId: "1.5" }, { expectedRepositoryId: "01" },
    { expectedRootRepository: `Other/${login}_GEN4` }, { expectedRootRepository: `${login}/Other_GEN4` },
    { expectedRootRepository: `${gen4FullName}/extra` },
  ]) {
    expect(() => observeOrganizationInstallSource({ ...approvedRoot, ...change, ...recoveryProvider(calls) })).toThrow(TypeError);
  }
  expect(calls).toEqual([]);
});

test("bound recovery checks both live IDs before reading documents, even for a self-consistent replacement", () => {
  const calls = [];
  const replacement = { id: "7777777", documents: cleanGen4Documents({ repositoryId: "7777777" }) };
  const provider = recoveryProvider(calls, { gen4: replacement });
  expect(observeOrganizationInstallSource({ ...approvedRoot, ...provider, expectedOrganizationId: "999" }))
    .toMatchObject({ ok: false, code: "organization_identity_mismatch" });
  expect(observeOrganizationInstallSource({ ...approvedRoot, ...provider }))
    .toMatchObject({ ok: false, code: "root_repository_identity_mismatch" });
  expect(calls.filter(({ args }) => args[0] === "api").map(({ args }) => args[1]))
    .toEqual([`orgs/${login}`, `orgs/${login}`, `repos/${gen4FullName}`]);
});

test("bound recovery never consults GEN3 on an absent, unreadable or inconsistent GEN4 and preserves local work", async () => {
  const fixture = await gen4RemoteFixture();
  const target = await cloneInto(fixture, `${login}_GEN3`, fakeHttpsRemote);
  const draft = join(target, "draft.txt");
  await writeFile(draft, "keep");
  const { canonical, modules } = cleanGen4Documents();
  const legacy = { company: projectLegacyOrganizationManifest(canonical, modules), modules, canonical: null };
  for (const [options, reason] of [
    [{ gen4: null }, "root_repository_unavailable"],
    [{ gen4: { documents: scaffoldDocuments() } }, "root_manifest_identity_mismatch"],
    [{ gen4: { documents: legacy } }, "root_manifest_identity_mismatch"],
    [{ gen4: { documents: cleanGen4Documents({ repositoryId: "777" }) } }, "root_manifest_identity_mismatch"],
    [{ failures: { [`${gen4FullName}/lazurio.organization.json`]: 503 } }, "github_transport_failed"],
    [{ failures: { [`${gen4FullName}/lazurio.organization.json`]: 404 } }, "root_manifest_unavailable"],
  ]) {
    const calls = [];
    const report = await installOrganization({
      ...approvedRoot, rootPath: fixture.root,
      deps: { ...recoveryProvider(calls, options), runGit: () => { throw new Error("unexpected local Git"); } },
    });
    expect(report).toMatchObject({ state: "blocked", target: { reason, path: `organizations/${login}_GEN4` } });
    expect(calls.some(({ args }) => args[1]?.includes("_GEN3"))).toBe(false);
  }
  expect(await readFile(draft, "utf8")).toBe("keep");
  expect((await runGit(["remote", "get-url", "origin"], { cwd: target })).stdout).toBe(fakeHttpsRemote);
  expect(await readdir(join(fixture.root, "organizations"))).toEqual([`${login}_GEN3`]);
});

test("bound recovery checks the observed repository before materialization", async () => {
  const fixture = await gen4RemoteFixture();
  const source = gen4SourceObservation();
  for (const change of [{ id: "777" }, { full_name: fullName }]) {
    const report = await installOrganization({
      ...approvedRoot, rootPath: fixture.root,
      deps: { ...fixture.deps, observe: async () => ({ ...source, repository: { ...source.repository, ...change } }) },
    });
    expect(report).toMatchObject({ state: "blocked", target: { reason: "root_repository_identity_mismatch" } });
  }
  expect(await readdir(join(fixture.root, "organizations"))).toEqual([]);
  expect(fixture.updates).toEqual([]);
});

test("bound recovery rejects either ID changing only in the downloaded GEN4 commit", async () => {
  for (const field of ["organization_id", "repository_id"]) {
    // The provider still serves the approved documents. Only Git sees the new main.
    const downloaded = cleanGen4Documents();
    if (field === "organization_id") downloaded.canonical.organization.forge_binding.organization_id = "777";
    else downloaded.canonical.root_repository.repository_id = "777";
    const fixture = await gen4RemoteFixture(downloaded);
    const calls = [];
    const { runGit, runPinnedChild, runUpdate } = fixture.deps;
    const report = await installOrganization({
      ...approvedRoot,
      rootPath: fixture.root,
      deps: { runGit, runPinnedChild, runUpdate, ...recoveryProvider(calls) },
    });
    expect(report, field).toMatchObject({ state: "blocked", target: { reason: "root_manifest_identity_mismatch" } });
    expect(calls.some(({ args }) => args[1]?.includes("_GEN3"))).toBe(false);
    expect(await readdir(join(fixture.root, "organizations"))).toEqual([]);
    expect(fixture.updates).toEqual([]);
  }
});

test("bound recovery rechecks GitHub before saving a clean checkout and on repeat", async () => {
  const fixture = await gen4RemoteFixture();
  const calls = [];
  const { runGit, runPinnedChild, runUpdate } = fixture.deps;
  const provider = recoveryProvider(calls);
  const deps = { runGit, runPinnedChild, runUpdate, ...provider };
  const options = { ...approvedRoot, rootPath: fixture.root, deps };
  const changed = await installOrganization({ ...options, deps: {
    ...deps,
    runGitHubCli: (call) => call.args[1] === `repositories/${gen4RepositoryId}`
      ? ok({ id: 777, full_name: gen4FullName, owner: { id: Number(ids.organization) } })
      : provider.runGitHubCli(call),
  } });
  expect(changed).toMatchObject({ state: "blocked", target: { reason: "provider_identity_changed" } });
  expect(await readdir(join(fixture.root, "organizations"))).toEqual([]);
  expect(fixture.updates).toEqual([]);
  expect(await installOrganization(options)).toMatchObject({ state: "updated", organization: { repository_id: gen4RepositoryId } });
  expect(await installOrganization(options)).toMatchObject({ state: "current" });
  expect(calls.filter(({ args }) => args[1] === `repositories/${gen4RepositoryId}`)).toHaveLength(2);
  expect(calls.some(({ args }) => args[1]?.includes("_GEN3"))).toBe(false);
  expect(fixture.updates).toHaveLength(2);
});

test("bound recovery requires all three CLI options together and only for install", async () => {
  const home = await mkdtemp(join(tmpdir(), "lazurio-install-binding-"));
  roots.push(home);
  const install = ["organization", "install", login];
  const flags = ["--root-repository", gen4FullName, `--organization-id=${ids.organization}`, "--repository-id", gen4RepositoryId];
  const run = (...args) => Bun.spawnSync([process.execPath, "lazurio/cli.mjs", ...args], {
    cwd: join(import.meta.dirname, ".."), env: { HOME: home, PATH: home }, stdout: "pipe", stderr: "pipe",
  });
  const blocked = run(...install, ...flags, "--json");
  expect(blocked.exitCode).toBe(1);
  expect(JSON.parse(blocked.stdout.toString()).target).toMatchObject({
    reason: "github_cli_unavailable", path: `organizations/${login}_GEN4`,
  });
  const help = run(...install, ...flags, "--role", "module-contributor", "--help");
  expect(help.exitCode).toBe(0);
  expect(help.stdout.toString()).toContain("--root-repository <owner/name> --organization-id <id> --repository-id <id>");
  for (const args of [
    [...install, ...flags.slice(2)], [...install, ...flags.slice(0, 3)],
    [...install, ...flags.slice(0, 2), ...flags.slice(3)],
    ["organization", "check", ".", ...flags], ["doctor", ...flags],
  ]) {
    const result = run(...args, "--help");
    expect(result.exitCode).toBe(2);
    expect(result.stderr.toString()).toContain("patří společně");
  }
  expect(run(...install, ...flags, "--repository-id=1", "--help").exitCode).toBe(2);
  const invalid = run(...install, ...flags.slice(0, -1), "0");
  expect(invalid.exitCode).toBe(2);
  expect(invalid.stderr.toString()).toContain("kladná ID");
});

test("bound recovery selects GEN3 only when explicitly requested, and Organization-only discovery still works", () => {
  const calls = [];
  const provider = recoveryProvider(calls);
  const rollback = observeOrganizationInstallSource({
    ...approvedRoot, ...provider, expectedRootRepository: fullName, expectedRepositoryId: ids.repository,
  });
  expect(rollback).toMatchObject({ ok: true, repository: { full_name: fullName } });
  expect(calls.some(({ args }) => args[1]?.includes("_GEN4"))).toBe(false);
  const discovered = observeOrganizationInstallSource({
    githubLogin: login, expectedOrganizationId: ids.organization, ...recoveryProvider([], { gen4: null }),
  });
  expect(discovered).toMatchObject({ ok: true, repository: { full_name: fullName } });
});
