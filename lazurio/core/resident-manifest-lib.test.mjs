import { expect, test } from "bun:test";

import {
  normalizeResidentPath,
  validateResidentManifest,
} from "./resident-manifest-lib.mjs";

test("Resident path normalization remains fail-closed in Core", () => {
  expect(normalizeResidentPath("lazurio/cli.mjs")).toBe("lazurio/cli.mjs");
  for (const path of ["", "../secret", "a/../secret", "/absolute", "a\\windows"]) {
    expect(() => normalizeResidentPath(path)).toThrow();
  }
});

test("complete Resident validator rejects partial identity-only manifests", () => {
  expect(validateResidentManifest({
    schema_version: "lazurio.resident.manifest.v1",
    artifact_id: "lazurio-resident-workspace-0.2.0-candidate.7-darwin-arm64",
    artifact_version: "0.2.0-candidate.7",
    channel: "candidate",
    profile: "workspace",
    target: { os: "darwin", arch: "arm64" },
    source: { repository: "HumanAndMachines/Lazurio", commit: "a".repeat(40) },
    payload: { digest: "b".repeat(64) },
  })).toEqual(expect.arrayContaining([
    "invalid role_overlays",
    "invalid build_contract",
    "invalid compatibility contract",
    "invalid source provenance",
    "invalid GBrain dependency pin",
    "invalid Resident toolchain pin",
    "invalid mutable_mounts",
    "invalid payload inventory",
  ]));
});

test("Resident validator accepts and ignores a leftover Hermes pin", () => {
  // Artifacts built before Buddy GEN3 (Hermes Agent) was retired on 2026-12-08
  // still carry dependencies.hermes; it is neither required nor checked.
  const manifest = {
    schema_version: "lazurio.resident.manifest.v1",
    artifact_id: "lazurio-resident-workspace-0.2.0-candidate.7-darwin-arm64",
    artifact_version: "0.2.0-candidate.7",
    channel: "candidate",
    profile: "workspace",
    role_overlays: [],
    target: { os: "darwin", arch: "arm64" },
    source: {
      repository: "HumanAndMachines/Lazurio",
      commit: "a".repeat(40),
      commit_epoch: 1_700_000_000,
    },
    build_contract: 1,
    compatibility: { resident_root: 1, rollback_from: [1] },
    dependencies: {
      gbrain: {
        repository: "Lazurio/gbrain",
        release_tag: null,
        version: "0.42.67.0",
        commit: "b".repeat(40),
        lock_sha256: "c".repeat(64),
        engine: "pglite",
        transport: "stdio",
      },
      toolchain: { bun: "1.3.10", uv: "0.11.32" },
    },
    mutable_mounts: ["organizations", "personalspace"],
    payload: {
      hash_algorithm: "sha256",
      manifest_excluded_from_inventory: true,
      digest: "d".repeat(64),
      files: [{ path: "AGENTS.md", mode: "0644", size: 1, sha256: "e".repeat(64) }],
    },
  };
  expect(validateResidentManifest(manifest)).toEqual([]);
  expect(validateResidentManifest({
    ...manifest,
    dependencies: { ...manifest.dependencies, hermes: { repository: "anything" } },
  })).toEqual([]);
});
