import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import sharp from "sharp";

import {
  CACHE_SCHEMA_VERSION,
  DEFAULT_CACHE_RELATIVE_PATH,
  computeVerificationFingerprint,
  getExpectedOutputPaths,
  getExpectedSourcePaths,
  resolveCachePath,
  runBrandIcons,
} from "../../scripts/GenerateBrandIcons.mjs";

const execFileAsync = promisify(execFile);
const repoRoot = process.cwd();
const scriptPath = path.join(repoRoot, "scripts", "GenerateBrandIcons.mjs");

async function createTempWorkspace() {
  const dir = await mkdtemp(path.join(tmpdir(), "rico-brand-icons-"));
  const pathsToCopy = [...getExpectedSourcePaths(), ...getExpectedOutputPaths()];

  for (const relativePath of pathsToCopy) {
    await cp(path.join(repoRoot, relativePath), path.join(dir, relativePath));
  }

  return dir;
}

async function seedValidCache(workspace, cachePath) {
  const fingerprint = computeVerificationFingerprint({
    root: workspace,
    scriptPath,
    sharpVersions: sharp.versions,
  });
  await mkdir(path.dirname(cachePath), { recursive: true });
  await writeFile(
    cachePath,
    `${JSON.stringify({ schemaVersion: CACHE_SCHEMA_VERSION, verifiedFingerprint: fingerprint }, null, 2)}\n`,
    "utf8",
  );
  return fingerprint;
}

async function runCliCheck(cwd, { cachePath, extraArgs = [] } = {}) {
  const env = { ...process.env };
  if (cachePath !== undefined) {
    env.RICO_ICON_CACHE_PATH = cachePath;
  } else {
    delete env.RICO_ICON_CACHE_PATH;
  }

  const startedAt = performance.now();
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [scriptPath, "--check", ...extraArgs],
      { cwd, env },
    );
    return {
      exitCode: 0,
      stdout,
      stderr,
      durationMs: performance.now() - startedAt,
    };
  } catch (error) {
    return {
      exitCode: typeof error.code === "number" ? error.code : 1,
      stdout: error.stdout ?? "",
      stderr: error.stderr ?? "",
      durationMs: performance.now() - startedAt,
    };
  }
}

async function runCliGenerate(cwd, { cachePath } = {}) {
  const env = { ...process.env };
  if (cachePath !== undefined) {
    env.RICO_ICON_CACHE_PATH = cachePath;
  } else {
    delete env.RICO_ICON_CACHE_PATH;
  }

  const { stdout, stderr } = await execFileAsync(
    process.execPath,
    [scriptPath],
    { cwd, env },
  );
  return { exitCode: 0, stdout, stderr };
}

async function mutateSingleByte(filePath, byteIndex = 0) {
  const bytes = Buffer.from(await readFile(filePath));
  bytes[byteIndex] ^= 0xff;
  await writeFile(filePath, bytes);
}

test("resolves default and overridden cache paths and invalidates fingerprint on input changes", async () => {
  const workspace = await createTempWorkspace();
  const scriptCopyPath = path.join(workspace, "GenerateBrandIcons.mjs");

  try {
    assert.equal(
      resolveCachePath(workspace, {}),
      path.join(workspace, DEFAULT_CACHE_RELATIVE_PATH),
    );
    assert.equal(
      resolveCachePath(workspace, { RICO_ICON_CACHE_PATH: "tmp/custom.json" }),
      path.join(workspace, "tmp", "custom.json"),
    );

    await cp(scriptPath, scriptCopyPath);
    const baseline = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: sharp.versions,
    });

    const changedSharpVersions = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: { ...sharp.versions, vips: `${sharp.versions.vips}-next` },
    });
    assert.notEqual(changedSharpVersions, baseline);

    await writeFile(scriptCopyPath, `${await readFile(scriptCopyPath, "utf8")}\n`, "utf8");
    const changedScript = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: sharp.versions,
    });
    assert.notEqual(changedScript, baseline);

    await cp(scriptPath, scriptCopyPath);
    await mutateSingleByte(path.join(workspace, "public/images/SentrySearch.jpg"), 0);
    const changedSource = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: sharp.versions,
    });
    assert.notEqual(changedSource, baseline);

    await cp(path.join(repoRoot, "public/images/SentrySearch.jpg"), path.join(workspace, "public/images/SentrySearch.jpg"));
    await mutateSingleByte(path.join(workspace, "public/images/SentrySearch-dark.jpg"), 0);
    const changedDarkSource = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: sharp.versions,
    });
    assert.notEqual(changedDarkSource, baseline);

    await cp(path.join(repoRoot, "public/images/SentrySearch-dark.jpg"), path.join(workspace, "public/images/SentrySearch-dark.jpg"));
    await mutateSingleByte(path.join(workspace, "public/images/writing/causal-state-ledger-dark.jpg"), 0);
    const changedWritingDarkSource = computeVerificationFingerprint({
      root: workspace,
      scriptPath: scriptCopyPath,
      sharpVersions: sharp.versions,
    });
    assert.notEqual(changedWritingDarkSource, baseline);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("warm --check hits cache with zero sharp invocations and lower latency than cold --check", async () => {
  const workspace = await createTempWorkspace();
  const cachePath = path.join(workspace, "custom-cache", "brand-icons-check.json");

  try {
    let sharpCalls = 0;
    const spySharp = Object.assign(
      (...args) => {
        sharpCalls += 1;
        return sharp(...args);
      },
      { versions: sharp.versions },
    );

    const coldResult = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      cachePath,
      sharpFn: spySharp,
    });
    assert.equal(coldResult.status, "matched");
    assert.equal(coldResult.cacheHit, false);
    assert.ok(sharpCalls > 0, "cold --check must invoke sharp to verify raster and WebP outputs");

    const cacheRecord = JSON.parse(await readFile(cachePath, "utf8"));
    assert.equal(cacheRecord.schemaVersion, CACHE_SCHEMA_VERSION);
    assert.match(cacheRecord.verifiedFingerprint, /^[a-f0-9]{64}$/);

    sharpCalls = 0;
    const warmResult = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      cachePath,
      sharpFn: spySharp,
    });
    assert.equal(warmResult.status, "matched");
    assert.equal(warmResult.cacheHit, true);
    assert.equal(sharpCalls, 0, "warm --check must execute zero sharp rasterizations or WebP encodes");

    sharpCalls = 0;
    const bypassedResult = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      noCache: true,
      cachePath,
      sharpFn: spySharp,
    });
    assert.equal(bypassedResult.status, "matched");
    assert.equal(bypassedResult.cacheHit, false);
    assert.ok(sharpCalls > 0, "--no-cache must bypass warm cache and run full sharp verification");

    const cliCachePath = path.join(workspace, "cli-cache.json");
    const coldCli = await runCliCheck(workspace, { cachePath: cliCachePath });
    assert.equal(coldCli.exitCode, 0);
    assert.match(coldCli.stdout, /Generated brand icons match their source\./);

    const warmCli = await runCliCheck(workspace, { cachePath: cliCachePath });
    assert.equal(warmCli.exitCode, 0);
    assert.match(warmCli.stdout, /Generated brand icons match their source\./);
    assert.ok(
      warmCli.durationMs < coldCli.durationMs,
      `expected warm --check (${warmCli.durationMs.toFixed(1)}ms) to be faster than cold --check (${coldCli.durationMs.toFixed(1)}ms)`,
    );
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("mutating a single byte of any committed output invalidates cache and fails --check", async () => {
  const mutatedTargets = [
    { relativePath: "public/favicon.svg", byteIndex: 10 },
    { relativePath: "public/apple-touch-icon.png", byteIndex: 0 },
    { relativePath: "public/images/SentrySearch-640.webp", byteIndex: 0 },
    { relativePath: "public/images/SentrySearch-dark-640.webp", byteIndex: 0 },
    { relativePath: "public/images/writing/causal-state-ledger-dark-640.webp", byteIndex: 0 },
  ];

  const workspace = await createTempWorkspace();
  const cachePath = path.join(workspace, ".cache", "brand-icons-check-v1.json");
  const fingerprint = () => computeVerificationFingerprint({
    root: workspace,
    scriptPath,
    sharpVersions: sharp.versions,
  });
  const mutate = ({ relativePath, byteIndex }) => mutateSingleByte(path.join(workspace, relativePath), byteIndex);

  try {
    const baselineFingerprint = await seedValidCache(workspace, cachePath);

    for (const target of mutatedTargets) {
      await mutate(target);
      assert.notEqual(
        fingerprint(),
        baselineFingerprint,
        `mutating ${target.relativePath} must change the composite fingerprint`,
      );
      await mutate(target);
      assert.equal(fingerprint(), baselineFingerprint, `${target.relativePath} must be restored`);
    }

    // Each failing --check renders every output again, so check the files in two groups that share no file.
    // The SVG drifts alone, so it cannot hide drift that --check misses in the images.
    const [svgTarget, ...imageTargets] = mutatedTargets;
    for (const group of [[svgTarget], imageTargets]) {
      const drifted = group.map(({ relativePath }) => relativePath);
      for (const target of group) {
        await mutate(target);
      }

      const result = await runCliCheck(workspace, { cachePath });
      assert.equal(result.exitCode, 1, `drift in ${drifted.join(", ")} must fail --check with exit code 1`);
      const reported = [...result.stderr.matchAll(/^- (.+)$/gm)].map(([, relativePath]) => relativePath);
      assert.deepEqual(reported.sort(), [...drifted].sort(), "stderr must name exactly the drifted files");

      const cacheAfterFailure = JSON.parse(await readFile(cachePath, "utf8"));
      assert.equal(
        cacheAfterFailure.verifiedFingerprint,
        baselineFingerprint,
        "failed --check must not overwrite cache with mutated fingerprint",
      );

      for (const target of group) {
        await mutate(target);
      }
      assert.equal(fingerprint(), baselineFingerprint, `${drifted.join(", ")} must be restored`);
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("deleting a committed output immediately fails --check without trusting cache", async () => {
  const workspace = await createTempWorkspace();
  const cachePath = path.join(workspace, ".cache", "brand-icons-check-v1.json");

  try {
    await seedValidCache(workspace, cachePath);

    const deletedOutput = "public/icons/icon-192.png";
    await unlink(path.join(workspace, deletedOutput));

    let sharpCalls = 0;
    const spySharp = Object.assign(
      (...args) => {
        sharpCalls += 1;
        return sharp(...args);
      },
      { versions: sharp.versions },
    );

    const directResult = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      cachePath,
      sharpFn: spySharp,
    });
    assert.equal(directResult.status, "drift");
    assert.equal(directResult.cacheHit, false);
    assert.deepEqual(directResult.drift, [deletedOutput]);
    assert.equal(sharpCalls, 0, "missing output should record drift immediately without trusting cache");

    const cliResult = await runCliCheck(workspace, { cachePath });
    assert.equal(cliResult.exitCode, 1);
    assert.match(cliResult.stderr, /- public\/icons\/icon-192\.png/);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("corrupt cache JSON gracefully falls back to full verification and repairs the cache", async () => {
  const workspace = await createTempWorkspace();
  const corruptCachePath = path.join(workspace, "corrupt-cache.json");

  try {
    await writeFile(corruptCachePath, "{not valid json", "utf8");

    const cliResult = await runCliCheck(workspace, { cachePath: corruptCachePath });
    assert.equal(cliResult.exitCode, 0);
    assert.match(cliResult.stdout, /Generated brand icons match their source\./);

    const repaired = JSON.parse(await readFile(corruptCachePath, "utf8"));
    const expectedFingerprint = computeVerificationFingerprint({
      root: workspace,
      scriptPath,
      sharpVersions: sharp.versions,
    });
    assert.equal(repaired.schemaVersion, CACHE_SCHEMA_VERSION);
    assert.equal(repaired.verifiedFingerprint, expectedFingerprint);

    let sharpCalls = 0;
    const spySharp = Object.assign(
      (...args) => {
        sharpCalls += 1;
        return sharp(...args);
      },
      { versions: sharp.versions },
    );
    const warmAfterRepair = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      cachePath: corruptCachePath,
      sharpFn: spySharp,
    });
    assert.equal(warmAfterRepair.cacheHit, true);
    assert.equal(sharpCalls, 0);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("one or all failed illustration renders leave every output and the verified cache untouched", async (t) => {
  const root = await createTempWorkspace();
  t.after(() => rm(root, { recursive: true, force: true }));
  const cachePath = path.join(root, "verified.json");
  const snapshot = () => computeVerificationFingerprint({ root, scriptPath, sharpVersions: sharp.versions });
  const before = snapshot();
  for (const failAll of [false, true]) {
    let illustrations = 0;
    const sharpFn = Object.assign((input) => {
      if (typeof input !== "string") return sharp(input);
      const index = ++illustrations;
      return {
        resize() { return this; },
        webp() { return this; },
        async toBuffer() {
          if (failAll || index === 3) throw new Error("illustration render failed");
          return Buffer.from("replacement illustration");
        },
      };
    }, { versions: sharp.versions });
    await assert.rejects(runBrandIcons({ root, cachePath, sharpFn }), /illustration render failed/);
    assert.ok(illustrations > 3);
    assert.equal(snapshot(), before);
    await assert.rejects(readFile(cachePath), { code: "ENOENT" });
  }
});

test("non-check generation mode regenerates outputs and primes the verified cache", async () => {
  const workspace = await createTempWorkspace();
  const cachePath = path.join(workspace, ".cache", "brand-icons-check-v1.json");

  try {
    await unlink(path.join(workspace, "public/favicon.svg"));

    const genResult = await runCliGenerate(workspace, { cachePath });
    assert.equal(genResult.exitCode, 0);
    assert.match(genResult.stdout, /Generated brand icons updated\./);

    let sharpCalls = 0;
    const spySharp = Object.assign(
      (...args) => {
        sharpCalls += 1;
        return sharp(...args);
      },
      { versions: sharp.versions },
    );

    const warmAfterGenerate = await runBrandIcons({
      root: workspace,
      checkOnly: true,
      cachePath,
      sharpFn: spySharp,
    });
    assert.equal(warmAfterGenerate.status, "matched");
    assert.equal(warmAfterGenerate.cacheHit, true);
    assert.equal(sharpCalls, 0);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});

test("unwritable cache path does not fail --check or generation when assets are valid", async () => {
  const workspace = await createTempWorkspace();
  const blockingFilePath = path.join(workspace, "not-a-directory");
  const unwritableCachePath = path.join(blockingFilePath, "brand-icons-check-v1.json");

  try {
    await writeFile(blockingFilePath, "block directory creation", "utf8");

    const checkResult = await runCliCheck(workspace, { cachePath: unwritableCachePath });
    assert.equal(checkResult.exitCode, 0, `--check should succeed when cache path is unwritable: ${checkResult.stderr}`);
    assert.match(checkResult.stdout, /Generated brand icons match their source\./);

    const genResult = await runCliGenerate(workspace, { cachePath: unwritableCachePath });
    assert.equal(genResult.exitCode, 0);
    assert.match(genResult.stdout, /Generated brand icons updated\./);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
});
