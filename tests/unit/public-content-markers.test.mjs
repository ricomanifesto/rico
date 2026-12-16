import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  assertPublicArtifactPath,
  decodeEntities,
  findExcludedMarkers,
} from "../../scripts/PublicContentMarkers.mjs";

const contractPath = fileURLToPath(
  new URL("../../contracts/portfolio-primitives-v1.json", import.meta.url),
);
const verifierPath = fileURLToPath(
  new URL("../../contracts/portfolio-primitives-verifier-v1.py", import.meta.url),
);
const fetchScriptPath = fileURLToPath(
  new URL("../../scripts/fetch-portfolio-primitives.py", import.meta.url),
);
const contract = JSON.parse(readFileSync(contractPath, "utf8"));
const boundary = contract.public_artifact_boundary;

const excluded = [
  ["plain title", "<h2>[Virtual Event] Cloud Security Summit</h2>"],
  ["case and spacing", "<p>[ virtual   EVENT ] Register now</p>"],
  ["line break inside marker", "<p>[Virtual\nEvent]</p>"],
  ["split by inline markup", "<p>[Vir<strong>tual</strong> Event]</p>"],
  ["split by a comment", "<p>[Virtual<!-- x --> Event]</p>"],
  ["numeric entities", "<p>&#91;Virtual Event&#93; webinar</p>"],
  ["numeric entities without semicolons", "<p>&#91Virtual Event&#93 webinar</p>"],
  ["hex entities", "<p>&#x5B;Virtual Event&#x5D;</p>"],
  ["hex entities without semicolons", "<p>&#x5BVirtual Event&#x5D</p>"],
  ["double-encoded feed entity", "<title>&amp;#91;Virtual Event&amp;#93;</title>"],
  ["double-encoded entity without semicolons", "<title>&amp#91Virtual Event&amp#93</title>"],
  ["attribute text", '<meta property="og:title" content="[Virtual Event] Summit">'],
];

const eligible = [
  ["words without the bracketed tag", "<p>The virtual event log showed a failed login.</p>"],
  ["different bracketed tag", "<p>[Event] Patch Tuesday</p>"],
];

for (const [name, artifact] of excluded) {
  test(`rejects ${name}`, () => {
    assert.deepEqual(findExcludedMarkers(artifact), ["virtual-event promotion"]);
  });
}

for (const [name, artifact] of eligible) {
  test(`accepts ${name}`, () => {
    assert.deepEqual(findExcludedMarkers(artifact), []);
  });
}

test("decodes HTML entities with and without trailing semicolons safely", () => {
  assert.equal(decodeEntities("&#91;Virtual Event&#93;"), "[Virtual Event]");
  assert.equal(decodeEntities("&#91Virtual Event&#93"), "[Virtual Event]");
  assert.equal(decodeEntities("&#x5BVirtual Event&#x5D"), "[Virtual Event]");
  assert.equal(decodeEntities("a&amp;b &amp c"), "a&b & c");
  assert.equal(decodeEntities("?x=1&amp=2&ampbar=3"), "?x=1&amp=2&ampbar=3");
});

for (const vector of boundary.content_marker_cases) {
  test(`contract content_marker_cases: ${vector.id}`, () => {
    const matches = findExcludedMarkers(vector.input);
    if (vector.excluded) {
      assert.deepEqual(matches, ["virtual-event promotion"]);
    } else {
      assert.deepEqual(matches, []);
    }
  });
}

for (const vector of boundary.path_cases) {
  test(`contract path_cases (${vector.category}): ${vector.path}`, () => {
    if (vector.allowed) {
      assert.equal(assertPublicArtifactPath(vector.path), vector.path);
    } else {
      assert.throws(() => assertPublicArtifactPath(vector.path));
    }
  });
}

test("permits .nojekyll only when allowedDotFiles includes .nojekyll", () => {
  assert.equal(assertPublicArtifactPath(".nojekyll"), ".nojekyll");
  assert.equal(
    assertPublicArtifactPath(".nojekyll", { allowedDotFiles: [".nojekyll"] }),
    ".nojekyll",
  );
  assert.throws(() => assertPublicArtifactPath(".nojekyll", { allowedDotFiles: [] }));
  assert.throws(() => assertPublicArtifactPath("nested/.nojekyll"));
  assert.throws(() => assertPublicArtifactPath(".nojekyll/index.html"));
});

test("permits public Markdown twins and llms.txt while rejecting private Markdown paths", () => {
  for (const allowedPath of [
    "llms.txt",
    "projects/sentrysearch.md",
    "projects/sentrydigest.md",
    "projects/sentryinsight.md",
    "projects/grcinsight.md",
    "projects/sentrysearch/llm-evaluation.md",
    "writing/how-one-security-report-can-look-like-five.md",
  ]) {
    assert.equal(assertPublicArtifactPath(allowedPath), allowedPath);
  }

  for (const rejectedPath of [
    "agents.md",
    "AGENTS.md",
    "claude.md",
    "projects/claude.md",
    "docs/notes/internal.md",
    "docs/notes/readme.md",
  ]) {
    assert.throws(() => assertPublicArtifactPath(rejectedPath));
  }
});

test("portfolio-primitives-verifier-v1.py fetch and compare offline checks", () => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-primitives-verifier-"));
  try {
    const fetchedPath = join(workDir, "fetched-contract.json");
    const fetchOk = spawnSync(
      "python3",
      [
        verifierPath,
        "fetch",
        "--artifact",
        "contract",
        "--canonical-url",
        pathToFileURL(contractPath).href,
        "--canonical-output",
        fetchedPath,
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(fetchOk.status, 0, fetchOk.stderr);
    assert.equal(
      readFileSync(fetchedPath).equals(readFileSync(contractPath)),
      true,
      "fetched contract bytes should match canonical contract",
    );

    const oversizedSource = join(workDir, "oversized.json");
    const oversizedOutput = join(workDir, "oversized-out.json");
    writeFileSync(oversizedSource, Buffer.alloc(1_000_001, 0x61));
    const fetchOversized = spawnSync(
      "python3",
      [
        verifierPath,
        "fetch",
        "--artifact",
        "contract",
        "--canonical-url",
        pathToFileURL(oversizedSource).href,
        "--canonical-output",
        oversizedOutput,
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(fetchOversized.status, 2);
    assert.equal(existsSync(oversizedOutput), false);

    const missingOutput = join(workDir, "missing-out.json");
    const fetchUnavailable = spawnSync(
      "python3",
      [
        verifierPath,
        "fetch",
        "--artifact",
        "contract",
        "--canonical-url",
        "http://127.0.0.1:9/missing",
        "--canonical-output",
        missingOutput,
        "--attempts",
        "1",
        "--timeout-seconds",
        "0.2",
      ],
      { encoding: "utf8" },
    );
    assert.equal(fetchUnavailable.status, 2);
    assert.equal(existsSync(missingOutput), false);

    const compareMatch = spawnSync(
      "python3",
      [
        verifierPath,
        "compare",
        "--artifact",
        "contract",
        "--local-artifact",
        contractPath,
        "--canonical-artifact",
        fetchedPath,
      ],
      { encoding: "utf8" },
    );
    assert.equal(compareMatch.status, 0, compareMatch.stderr);

    const compareUnavailable = spawnSync(
      "python3",
      [
        verifierPath,
        "compare",
        "--artifact",
        "contract",
        "--local-artifact",
        contractPath,
        "--canonical-artifact",
        join(workDir, "does-not-exist.json"),
      ],
      { encoding: "utf8" },
    );
    assert.equal(compareUnavailable.status, 2);

    const driftedLocal = join(workDir, "drifted-contract.json");
    writeFileSync(driftedLocal, `${readFileSync(contractPath, "utf8")}\n`);
    const compareDrift = spawnSync(
      "python3",
      [
        verifierPath,
        "compare",
        "--artifact",
        "contract",
        "--local-artifact",
        driftedLocal,
        "--canonical-artifact",
        fetchedPath,
      ],
      { encoding: "utf8" },
    );
    assert.equal(compareDrift.status, 3);

    const compareMissingLocal = spawnSync(
      "python3",
      [
        verifierPath,
        "compare",
        "--artifact",
        "contract",
        "--local-artifact",
        join(workDir, "missing-local.json"),
        "--canonical-artifact",
        fetchedPath,
      ],
      { encoding: "utf8" },
    );
    assert.equal(compareMissingLocal.status, 3);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("fetch-portfolio-primitives.py dual-origin and pinned fallback checks", () => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-primitives-fetch-"));
  try {
    const missingPrimaryUrl = pathToFileURL(join(workDir, "missing-primary.json")).href;
    const missingSecondaryUrl = pathToFileURL(join(workDir, "missing-secondary.json")).href;
    const contractFileUrl = pathToFileURL(contractPath).href;

    const primaryOutput = join(workDir, "primary-contract.json");
    const primaryOk = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        contractFileUrl,
        "--canonical-output",
        primaryOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(primaryOk.status, 0, primaryOk.stderr);
    assert.equal(
      readFileSync(primaryOutput).equals(readFileSync(contractPath)),
      true,
      "primary file:// fetch should match canonical contract bytes",
    );

    const secondaryOutput = join(workDir, "secondary-contract.json");
    const secondaryOk = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        missingPrimaryUrl,
        "--secondary-url",
        contractFileUrl,
        "--canonical-output",
        secondaryOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(secondaryOk.status, 0, secondaryOk.stderr);
    assert.equal(
      readFileSync(secondaryOutput).equals(readFileSync(contractPath)),
      true,
      "secondary file:// fetch should match canonical contract bytes",
    );

    const laggingSecondary = join(workDir, "lagging-secondary.json");
    writeFileSync(laggingSecondary, `${readFileSync(contractPath, "utf8")}\n`);
    const laggingOutput = join(workDir, "lagging-output.json");
    const laggingFallback = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        missingPrimaryUrl,
        "--secondary-url",
        pathToFileURL(laggingSecondary).href,
        "--canonical-output",
        laggingOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(laggingFallback.status, 0, laggingFallback.stderr);
    assert.equal(
      readFileSync(laggingOutput).equals(readFileSync(contractPath)),
      true,
      "lagging secondary digest should fall through to verified pinned local bytes",
    );
    assert.match(laggingFallback.stderr, /::warning /);
    const laggingAdvisory = JSON.parse(laggingFallback.stdout.trim());
    assert.equal(laggingAdvisory.code, "canonical_primitives_fetch_fallback");
    assert.equal(laggingAdvisory.artifact, "contract");

    const fallbackOutput = join(workDir, "fallback-contract.json");
    const fallbackOk = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        missingPrimaryUrl,
        "--secondary-url",
        missingSecondaryUrl,
        "--canonical-output",
        fallbackOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(fallbackOk.status, 0, fallbackOk.stderr);
    assert.equal(
      readFileSync(fallbackOutput).equals(readFileSync(contractPath)),
      true,
      "pinned fallback should write intact local contract bytes",
    );
    assert.match(fallbackOk.stderr, /::warning /);
    const advisory = JSON.parse(fallbackOk.stdout.trim());
    assert.equal(advisory.code, "canonical_primitives_fetch_fallback");
    assert.equal(advisory.artifact, "contract");

    const tamperedPinned = join(workDir, "tampered-contract.json");
    writeFileSync(tamperedPinned, `${readFileSync(contractPath, "utf8")}\n`);
    const tamperedOutput = join(workDir, "tampered-output.json");
    const fallbackTampered = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        missingPrimaryUrl,
        "--secondary-url",
        missingSecondaryUrl,
        "--pinned-artifact",
        tamperedPinned,
        "--canonical-output",
        tamperedOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(fallbackTampered.status, 3);
    assert.equal(existsSync(tamperedOutput), false);
    assert.match(fallbackTampered.stderr, /::error /);

    const laggingTamperedOutput = join(workDir, "lagging-tampered-output.json");
    const laggingTampered = spawnSync(
      "python3",
      [
        fetchScriptPath,
        "--artifact",
        "contract",
        "--canonical-url",
        missingPrimaryUrl,
        "--secondary-url",
        pathToFileURL(laggingSecondary).href,
        "--pinned-artifact",
        tamperedPinned,
        "--canonical-output",
        laggingTamperedOutput,
        "--rounds",
        "1",
        "--backoff-seconds",
        "0",
        "--attempts",
        "1",
      ],
      { encoding: "utf8" },
    );
    assert.equal(laggingTampered.status, 3);
    assert.equal(existsSync(laggingTamperedOutput), false);
    assert.match(laggingTampered.stderr, /::error /);
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
});

test("the output audit reports unsafe paths and content together while leaving binary images alone", async () => {
  const { auditArtifacts } = await import("../../scripts/AuditArtifacts.mjs");
  const dist = mkdtempSync(join(tmpdir(), "artifact-check-"));
  try {
    const files = ["example.html", "analytics.js", "photo.HEIC", "safe.png"].map(name => join(dist, name));
    writeFileSync(files[0], "old-post &mdash; [Virtual Event] https://preview.vercel.app");
    writeFileSync(files[1], "");
    writeFileSync(files[2], "");
    writeFileSync(files[3], "old-post");
    const errors = auditArtifacts(dist, files, ["old-post"]);
    for (const message of ["analytics.js", "photo.HEIC", "removed writing post", "em-dash", "virtual-event", "vercel.app"]) {
      assert.ok(errors.some(error => error.includes(message)), message);
    }
    assert.ok(errors.every(error => !error.includes("safe.png")));
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
});
