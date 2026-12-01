import { afterAll, expect, test } from "bun:test";
import { mkdir, readFile, rm, symlink, writeFile } from "fs/promises";
import { join } from "path";
import { runGit } from "../../lazurio/runtime/git-lib.mjs";
import { buildWorktreeIndex, detectNonCanonicalSidecarFields } from "../../lazurio/runtime/worktree-lib.mjs";
import { buildWorktreesResponse } from "../../lazurio/runtime/git-api-lib.mjs";
import { createLaunchpadGitFixture, initGitRepo, writeJson } from "./git-fixture-helpers.test.mjs";

const tempRoots = [];

test.each(["workspace", "root"])("owner-repository %s linked worktrees retain module identity and local plan authority", async (space) => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations/BetaCo_GEN3");
  const slotPath = space === "root" ? "design-system" : "workspace/deals";
  const module = space === "root" ? "design-system" : "deals";
  if (space === "root") {
    const manifestPath = join(orgRoot, "modules.manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.module_slots.push({ path: slotPath, space: "root", category: "design",
      materialization: "doctor_managed_nested_repo",
      git: { url: `git@github.com:BetaCo/${module}.git`, branch: "main" } });
    await writeJson(manifestPath, manifest);
  }
  const repo = join(orgRoot, slotPath);
  await initGitRepo(repo);
  expect((await runGit(["remote", "add", "origin", `git@github.com:BetaCo/${module}.git`], { cwd: repo })).ok).toBe(true);
  const slug = "DEV-9001-module-preview";
  const branch = "codex/DEV-9001-module-preview";
  const checkout = join(repo, ".worktrees/root", slug);
  const added = await runGit(["worktree", "add", "-b", branch, checkout], { cwd: repo });
  expect(added.ok).toBe(true);
  const plan = "data/mission-control/plans/2026/10/DEV-9001-module-preview.yaml";
  await mkdir(join(orgRoot, "mission-control/db/data/mission-control/plans/2026/10"), { recursive: true });
  await writeFile(join(orgRoot, "mission-control/db", plan), "dev_code: DEV-9001\ntitle: Module preview\nstatus: in_progress\n");
  const sidecar = join(repo, ".worktrees/root", `${slug}.worktree.json`);
  const metadata = {
    schema_version: "companiesascode.worktree.v1", branch,
    organization_path: ".", workspace: "root", module, module_path: ".",
    mission_control_plan_code: "DEV-9001", mission_control_plan_path: plan,
  };
  await writeJson(sidecar, metadata);
  const index = await buildWorktreeIndex({ companiesRoot: root, organization: "BetaCo", module });
  expect(index.worktrees.find((item) => item.slug === slug)).toMatchObject({
    ownership_status: "owned", module, module_path: slotPath, branch,
    owner_plan: { code: "DEV-9001" },
  });
  // The public Launchpad response must list it too: the sidecar's
  // owner-relative module_path "." is not the Organization slot.
  const publicResponse = await buildWorktreesResponse({ companiesRoot: root, organization: "BetaCo", module });
  expect(publicResponse.worktrees.some((item) => item.slug === slug)).toBe(true);
  for (const invalid of [
    { branch: "codex/DEV-9999-forged" },
    { mission_control_plan_code: "DEV-9999" },
    { mission_control_authority_path: "organizations/OmegaCo_GEN3/mission-control/db" },
    { mission_control_plan_path: "../../../../personalspace/private.yaml" },
  ]) {
    await writeJson(sidecar, { ...metadata, ...invalid });
    const rejected = await buildWorktreeIndex({ companiesRoot: root, organization: "BetaCo", module });
    expect(rejected.worktrees.find((item) => item.slug === slug)?.ownership_status).not.toBe("owned");
  }
  await writeJson(sidecar, metadata);
  const forged = join(repo, ".worktrees/root/DEV-9002-unregistered");
  await initGitRepo(forged);
  await writeJson(`${forged}.worktree.json`, metadata);
  const registeredOnly = await buildWorktreeIndex({ companiesRoot: root, organization: "BetaCo", module });
  expect(registeredOnly.worktrees.some((item) => item.slug === "DEV-9002-unregistered")).toBe(false);
  expect((await runGit(["remote", "set-url", "origin", `git@github.com:OmegaCo/${module}.git`], { cwd: repo })).ok).toBe(true);
  const wrongOwner = await buildWorktreeIndex({ companiesRoot: root, organization: "BetaCo", module });
  expect(wrongOwner.worktrees.some((item) => item.slug === slug)).toBe(false);
});

test("one plan may own several pull-request worktrees of a module and each stays its own environment", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations/BetaCo_GEN3");
  const repo = join(orgRoot, "workspace/deals");
  await initGitRepo(repo);
  expect((await runGit(["remote", "add", "origin", "git@github.com:BetaCo/deals.git"], { cwd: repo })).ok).toBe(true);
  const plan = "data/mission-control/plans/2026/10/DEV-9003-deals-export.yaml";
  await mkdir(join(orgRoot, "mission-control/db/data/mission-control/plans/2026/10"), { recursive: true });
  await writeFile(join(orgRoot, "mission-control/db", plan), "dev_code: DEV-9003\ntitle: Deals export\nstatus: in_progress\n");
  const environments = [
    ["DEV-9003-deals-export", "agent/DEV-9003-deals-export"],
    ["DEV-9003-csv-columns", "agent/DEV-9003-csv-columns"],
  ];
  for (const [slug, branch] of environments) {
    const added = await runGit(["worktree", "add", "-b", branch, join(repo, ".worktrees/root", slug)], { cwd: repo });
    expect(added.ok).toBe(true);
    await writeJson(join(repo, ".worktrees/root", `${slug}.worktree.json`), {
      schema_version: "companiesascode.worktree.v1", branch,
      organization_path: ".", workspace: "root", module: "deals", module_path: ".",
      mission_control_plan_code: "DEV-9003", mission_control_plan_path: plan,
    });
  }

  const index = await buildWorktreeIndex({ companiesRoot: root, organization: "BetaCo", module: "deals" });
  const owned = index.worktrees
    .filter((item) => item.plan_code === "DEV-9003")
    .map((item) => [item.slug, item.branch, item.ownership_status, item.owner_plan?.code])
    .sort(([left], [right]) => left.localeCompare(right));
  expect(owned).toEqual([
    ["DEV-9003-csv-columns", "agent/DEV-9003-csv-columns", "owned", "DEV-9003"],
    ["DEV-9003-deals-export", "agent/DEV-9003-deals-export", "owned", "DEV-9003"],
  ]);
  const publicResponse = await buildWorktreesResponse({ companiesRoot: root, organization: "BetaCo", module: "deals" });
  expect(publicResponse.worktrees.map((item) => item.slug).sort()).toEqual(
    expect.arrayContaining(["DEV-9003-csv-columns", "DEV-9003-deals-export"]),
  );
});

afterAll(async () => {
  await Promise.all(tempRoots.map((root) => rm(root, { recursive: true, force: true })));
});

test("worktree scanner resolves canonical sidecar metadata to an owning Mission Control plan", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "BetaCo_GEN3");
  const worktreePath = join(orgRoot, ".worktrees", "workspace", "deals", "DEV-6327-deals-git-status");
  const planPath = join(orgRoot, "mission-control", "plans", "2026", "07", "DEV-6327-deals-git-status.yaml");
  await initGitRepo(worktreePath, { branch: "DEV-6327-deals-git-status" });
  await writeFile(
    planPath,
    "dev_code: DEV-6327\ntitle: Deals Git status badges\nstatus: in_progress\n",
  );
  await writeJson(join(orgRoot, ".worktrees", "workspace", "deals", "DEV-6327-deals-git-status.worktree.json"), {
    schema_version: "companiesascode.worktree.v1",
    organization: "BetaCo",
    organization_path: "organizations/BetaCo_GEN3",
    workspace: "workspace",
    module: "deals",
    module_path: "modules/deals",
    repo_kind: "module",
    base_branch: "main",
    branch: "DEV-6327-deals-git-status",
    mission_control_plan_code: "DEV-6327",
    mission_control_plan_path: "mission-control/plans/2026/07/DEV-6327-deals-git-status.yaml",
    worktree_path: ".worktrees/workspace/deals/DEV-6327-deals-git-status",
    created_at: new Date().toISOString(),
    created_by: "examplebuddy-buddy",
    status: "active",
  });

  const index = await buildWorktreeIndex({ companiesRoot: root });
  const owned = index.worktrees.find((worktree) => worktree.plan_code === "DEV-6327");

  expect(owned).toMatchObject({
    organization: "BetaCo",
    workspace: "workspace",
    module: "deals",
    ownership_status: "owned",
    status: "active",
    owner_plan: {
      code: "DEV-6327",
      title: "Deals Git status badges",
      status: "in_progress",
    },
  });
});

test("detectNonCanonicalSidecarFields flags legacy aliases and missing recovery metadata but stays quiet for canonical sidecars", () => {
  expect(
    detectNonCanonicalSidecarFields({
      plan_code: "CAC-0042",
      owner: "examplebuddy-buddy",
      repo_kind: "root",
      status: "in_review",
    }),
  ).toEqual(expect.arrayContaining([
    expect.stringContaining("plan_code"),
    expect.stringContaining("owner"),
    expect.stringContaining("root"),
    expect.stringContaining("in_review"),
    expect.stringContaining("conversation_origin"),
    expect.stringContaining("recovery_handoff"),
  ]));

  expect(
    detectNonCanonicalSidecarFields({
      mission_control_plan_code: "CAC-0042",
      created_by: "ultracode-opus",
      repo_kind: "root_repo",
      status: "merged_cleanup_needed",
      conversation_origin: {
        machine_ref: "fixture-machine",
        surface: "codex",
        agent_label: "Ultracode",
        thread_id: "thread-123",
        thread_locator_status: "captured",
        local_only: true,
        captured_at: "2026-07-22T00:00:00Z",
      },
      recovery_handoff: {
        state: "ready_for_review",
        summary: "Ready.",
        blocker: null,
        next_action: "Review the diff.",
        updated_at: "2026-07-22T00:00:00Z",
      },
    }),
  ).toEqual([]);
});

test("worktree index surfaces schema-shape warnings for non-canonical sidecar fields without blocking ownership", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "BetaCo_GEN3");
  const worktreePath = join(orgRoot, ".worktrees", "workspace", "deals", "DEV-6328-deals-owner-alias");
  const planPath = join(orgRoot, "mission-control", "plans", "2026", "07", "DEV-6328-deals-owner-alias.yaml");
  await initGitRepo(worktreePath, { branch: "DEV-6328-deals-owner-alias" });
  await writeFile(planPath, "dev_code: DEV-6328\ntitle: Owner alias\nstatus: in_progress\n");
  await writeJson(join(orgRoot, ".worktrees", "workspace", "deals", "DEV-6328-deals-owner-alias.worktree.json"), {
    schema_version: "companiesascode.worktree.v1",
    organization: "BetaCo",
    organization_path: "organizations/BetaCo_GEN3",
    workspace: "workspace",
    module: "deals",
    module_path: "modules/deals",
    repo_kind: "module",
    base_branch: "main",
    branch: "DEV-6328-deals-owner-alias",
    mission_control_plan_code: "DEV-6328",
    mission_control_plan_path: "mission-control/plans/2026/07/DEV-6328-deals-owner-alias.yaml",
    worktree_path: ".worktrees/workspace/deals/DEV-6328-deals-owner-alias",
    created_at: new Date().toISOString(),
    owner: "examplebuddy-buddy",
    status: "active",
  });

  const index = await buildWorktreeIndex({ companiesRoot: root });
  const owned = index.worktrees.find((worktree) => worktree.plan_code === "DEV-6328");
  expect(owned.ownership_status).toBe("owned");
  expect(
    index.warnings.some(
      (warning) => warning.slug === "DEV-6328-deals-owner-alias" && /owner/.test(warning.message),
    ),
  ).toBe(true);
});

test("worktree scanner flags canonical folders without resolvable plan ownership as orphans", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "BetaCo_GEN3");
  const orphanPath = join(orgRoot, ".worktrees", "workspace", "deals", "DEV-9999-orphan");
  await initGitRepo(orphanPath, { branch: "DEV-9999-orphan" });

  const index = await buildWorktreeIndex({ companiesRoot: root });
  const orphan = index.worktrees.find((worktree) => worktree.slug === "DEV-9999-orphan");

  expect(orphan).toMatchObject({
    organization: "BetaCo",
    module: "deals",
    ownership_status: "orphan_missing_plan",
    status: "orphan_missing_plan",
  });
});

test("worktree scanner reports legacy worktree locations as invalid contract violations", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "OmegaCo_GEN3");
  await mkdir(join(orgRoot, ".claude", "worktrees", "old-agent-work"), { recursive: true });
  await mkdir(join(orgRoot, ".worktrees", "modules", "studio", "DEV-1234-old-layout"), { recursive: true });

  const index = await buildWorktreeIndex({ companiesRoot: root });

  expect(index.invalid_locations.map((item) => item.path)).toEqual(
    expect.arrayContaining([
      "organizations/OmegaCo_GEN3/.claude/worktrees",
      "organizations/OmegaCo_GEN3/.worktrees/modules",
    ]),
  );
});

test("worktree scanner reports empty forbidden containers with safe cleanup guidance and keeps residue fail-closed", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "OmegaCo_GEN3");
  const invalidContainer = join(orgRoot, ".codex-tmp");
  await mkdir(invalidContainer, { recursive: true });

  let index = await buildWorktreeIndex({ companiesRoot: root });
  let invalidLocation = index.invalid_locations.find(
    (item) => item.path === "organizations/OmegaCo_GEN3/.codex-tmp",
  );
  expect(invalidLocation?.message).toContain("Prázdná nepovolená legacy worktree složka");
  expect(invalidLocation?.details.join("\n")).toContain("rmdir");
  expect(invalidLocation?.details.join("\n")).toContain("nikdy nepoužívej rekurzivní mazání");

  const invalidCheckout = join(invalidContainer, "old-agent-work");
  await initGitRepo(invalidCheckout, { branch: "legacy-agent-work" });
  await writeFile(join(invalidCheckout, "draft.md"), "unpublished draft\n");
  index = await buildWorktreeIndex({ companiesRoot: root });
  invalidLocation = index.invalid_locations.find(
    (item) => item.path === "organizations/OmegaCo_GEN3/.codex-tmp",
  );
  expect(invalidLocation?.message).toContain("obsahuje data");
  expect(invalidLocation?.message).toContain("1 Git checkoutů");
  expect(invalidLocation?.details).toEqual(expect.arrayContaining([
    "state: non_empty",
    "git_checkouts: 1",
    expect.stringContaining("branch=legacy-agent-work"),
    expect.stringMatching(/head=[0-9a-f]{40}/),
    expect.stringContaining("untracked_files=1"),
    expect.stringContaining("worktree-development-discipline"),
  ]));
  expect(invalidLocation?.details.join("\n")).toContain("git worktree remove");
  expect(invalidLocation?.details.join("\n")).not.toContain("cleanup_candidate");

  await rm(invalidContainer, { recursive: true, force: true });
  const emptyTarget = join(orgRoot, "empty-worktree-target");
  await mkdir(emptyTarget);
  await symlink(emptyTarget, invalidContainer, "junction");
  index = await buildWorktreeIndex({ companiesRoot: root });
  invalidLocation = index.invalid_locations.find(
    (item) => item.path === "organizations/OmegaCo_GEN3/.codex-tmp",
  );
  expect(invalidLocation?.message).toContain("je symlink");
  expect(invalidLocation?.message).toContain("cíl neotevřel ani nezměnil");
  expect(invalidLocation?.details.join("\n")).toContain("nikdy jeho cíl");
});

test("worktree lifecycle stays declarative and never infers cleanup from age", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  const orgRoot = join(root, "organizations", "BetaCo_GEN3");
  const worktreePath = join(orgRoot, ".worktrees", "workspace", "deals", "DEV-7000-old-draft");
  const planPath = join(orgRoot, "mission-control", "plans", "2026", "07", "DEV-7000-old-draft.yaml");
  await initGitRepo(worktreePath, { branch: "DEV-7000-old-draft" });
  await writeFile(planPath, "dev_code: DEV-7000\ntitle: Old dirty draft\nstatus: in_progress\n");
  await writeJson(join(orgRoot, ".worktrees", "workspace", "deals", "DEV-7000-old-draft.worktree.json"), {
    schema_version: "companiesascode.worktree.v1",
    organization: "BetaCo",
    organization_path: "organizations/BetaCo_GEN3",
    workspace: "workspace",
    module: "deals",
    module_path: "modules/deals",
    repo_kind: "module",
    base_branch: "main",
    branch: "DEV-7000-old-draft",
    mission_control_plan_code: "DEV-7000",
    mission_control_plan_path: "mission-control/plans/2026/07/DEV-7000-old-draft.yaml",
    worktree_path: ".worktrees/workspace/deals/DEV-7000-old-draft",
    created_at: "2026-06-01T00:00:00.000Z",
    created_by: "examplebuddy-buddy",
    status: "active",
  });

  const index = await buildWorktreeIndex({ companiesRoot: root });
  const draft = index.worktrees.find((worktree) => worktree.plan_code === "DEV-7000");

  expect(draft).toMatchObject({
    ownership_status: "owned",
    status: "active",
  });
});

test("worktree scanner reports forbidden containers in the Lazurio root scope", async () => {
  const root = await createLaunchpadGitFixture();
  tempRoots.push(root);
  await mkdir(join(root, ".codex-tmp"), { recursive: true });

  const index = await buildWorktreeIndex({ companiesRoot: root });
  expect(index.invalid_locations).toEqual(expect.arrayContaining([
    expect.objectContaining({
      organization: null,
      scope: "root",
      path: ".codex-tmp",
      message: expect.stringContaining("Prázdná nepovolená legacy worktree složka"),
      details: expect.arrayContaining(["state: empty", "entries: 0"]),
    }),
  ]));
});
