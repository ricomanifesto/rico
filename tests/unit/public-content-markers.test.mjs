import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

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

test("deployment fetch accepts complete responses and rejects incomplete HTTP bodies before comparison", async (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-http-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const contractBytes = readFileSync(contractPath);
  const server = createServer((request, response) => {
    response.setHeader("Connection", "close");
    if (request.url === "/short-chunked") {
      response.socket.end("HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\n\r\n4\r\nabc");
      return;
    }
    if (request.url === "/chunked") {
      response.setHeader("Transfer-Encoding", "chunked");
      response.write(contractBytes.subarray(0, 4096));
      response.end(contractBytes.subarray(4096));
      return;
    }
    const bytes = request.url === "/oversized" ? Buffer.alloc(1_000_001) : contractBytes;
    if (request.url === "/partial") response.statusCode = 206;
    response.setHeader("Content-Length", bytes.length + Number(request.url === "/short-matching"));
    response.end(request.url === "/short" ? bytes.subarray(0, 4096) : bytes);
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const adapter = join(import.meta.dirname, "../../scripts/verify-portfolio-primitives.py");
  const python = promisify(execFile);
  for (const mode of ["whole", "chunked", "short", "short-matching", "short-chunked", "partial", "oversized"]) {
    const output = join(workDir, mode);
    const fetch = python("python3", [
      "-B", adapter, "fetch", "--artifact", "contract", "--canonical-url", `${base}/${mode}`,
      "--canonical-output", output, "--attempts", "1", "--timeout-seconds", "3",
    ], { env: { ...process.env, no_proxy: "127.0.0.1" }, timeout: 10000 });
    if (mode === "whole" || mode === "chunked") {
      await fetch;
      assert.deepEqual(readFileSync(output), contractBytes);
      await python("python3", [verifierPath, "compare", "--artifact", "contract",
        "--local-artifact", contractPath, "--canonical-artifact", output]);
    } else {
      await assert.rejects(fetch, { code: 2, stderr: /unavailable/ }, mode);
      assert.equal(existsSync(output), false, mode);
    }
  }

  const recovered = join(workDir, "recovered");
  const result = await python("python3", [
    fetchScriptPath, "--artifact", "contract", "--canonical-url", `${base}/short-matching`,
    "--secondary-url", `${base}/short`, "--canonical-output", recovered, "--rounds", "1",
    "--attempts", "1", "--timeout-seconds", "3",
  ], { env: { ...process.env, no_proxy: "127.0.0.1" }, timeout: 10000 });
  assert.equal(JSON.parse(result.stdout).fallback, "pinned_local_artifact");
  assert.deepEqual(readFileSync(recovered), contractBytes);
});

test("fetch-portfolio-primitives.py dual-origin and pinned fallback checks", (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-primitives-fetch-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const missingPrimary = join(workDir, "missing-primary.json");
  const missingSecondary = join(workDir, "missing-secondary.json");
  const missingPin = join(workDir, "missing-pin.json");
  const changed = join(workDir, "changed-contract.json");
  const original = readFileSync(contractPath);
  writeFileSync(changed, Buffer.concat([original, Buffer.from("\n")]));

  function fetch(name, { primary = missingPrimary, secondary = missingSecondary, pin } = {}) {
    const output = join(workDir, name);
    const result = spawnSync("python3", [
      fetchScriptPath, "--artifact", "contract", "--canonical-url", pathToFileURL(primary).href,
      "--secondary-url", pathToFileURL(secondary).href, "--canonical-output", output,
      "--rounds", "1", "--backoff-seconds", "0", "--attempts", "1",
      ...(pin ? ["--pinned-artifact", pin] : []),
    ], { encoding: "utf8" });
    return { ...result, output };
  }

  for (const [name, options, expected] of [
    ["primary", { primary: contractPath }, original],
    ["secondary", { secondary: contractPath, pin: missingPin }, original],
    ["new-primary", { primary: changed, secondary: contractPath }, readFileSync(changed)],
  ]) {
    const live = fetch(name, options);
    assert.equal(live.status, 0, live.stderr);
    assert.equal(live.stderr, "");
    assert.match(live.stdout, /^Canonical portfolio primitives contract fetched: SHA-256 /);
    assert.deepEqual(readFileSync(live.output), expected);
    const comparison = spawnSync("python3", [
      verifierPath, "compare", "--artifact", "contract", "--local-artifact", contractPath,
      "--canonical-artifact", live.output,
    ], { encoding: "utf8" });
    assert.equal(comparison.status, name === "new-primary" ? 3 : 0, comparison.stderr);
  }

  const sha256 = createHash("sha256").update(original).digest("hex");
  for (const [name, secondary] of [["outage", missingSecondary], ["lagging", changed]]) {
    const fallback = fetch(name, { secondary });
    assert.equal(fallback.status, 0, fallback.stderr);
    assert.deepEqual(readFileSync(fallback.output), original);
    assert.equal(fallback.stderr.trim(),
      "::warning title=Canonical portfolio primitives contract fallback::" +
      `Live canonical portfolio primitives contract fetch was unavailable; using SHA-256-verified pinned artifact (${sha256}).`);
    assert.deepEqual(JSON.parse(fallback.stdout), {
      code: "canonical_primitives_fetch_fallback", artifact: "contract", sha256, fallback: "pinned_local_artifact",
    });

    const denied = fetch(`${name}-tampered`, { secondary, pin: changed });
    assert.equal(denied.status, 3);
    assert.equal(existsSync(denied.output), false);
    assert.match(denied.stderr, /::error .*drift/);
    assert.equal(denied.stdout, "");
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
