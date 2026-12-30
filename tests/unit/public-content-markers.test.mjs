import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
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

// The Python boundary check in evals/task_harness.py runs these same cases.
const sharedCases = JSON.parse(
  readFileSync(new URL("../fixtures/content-marker-cases.json", import.meta.url), "utf8"),
);

for (const { name, input, excluded } of sharedCases) {
  test(`${excluded ? "rejects" : "accepts"} ${name}`, () => {
    assert.deepEqual(findExcludedMarkers(input), excluded ? ["virtual-event promotion"] : []);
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
    "projects/sentrysearch/llm-evaluation.md",
    "writing/how-one-security-report-can-look-like-five.md",
  ]) {
    assert.equal(assertPublicArtifactPath(allowedPath), allowedPath);
  }

  for (const rejectedPath of [
    "AGENTS.md",
    "claude.md",
    "projects/claude.md",
    "docs/notes/readme.md",
  ]) {
    assert.throws(() => assertPublicArtifactPath(rejectedPath));
  }
});

test("portfolio-primitives-verifier-v1.py fetch and compare offline checks", () => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-primitives-verifier-"));
  try {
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
        contractPath,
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

test("the pinned contract covers an outage but never a refusal from the primary origin", async (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-refused-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const contractBytes = readFileSync(contractPath);
  const requests = new Map();
  // Each path lists its answers in order, such as /case/primary/404,200. The last one repeats.
  const server = createServer((request, response) => {
    const count = requests.get(request.url) ?? 0;
    requests.set(request.url, count + 1);
    const answers = request.url.split("/").at(-1).split(",");
    const answer = answers[Math.min(count, answers.length - 1)];
    response.setHeader("Connection", "close");
    if (answer === "cut") {
      response.setHeader("Content-Length", contractBytes.length);
      response.end(contractBytes.subarray(0, 4096));
      return;
    }
    if (answer === "drop") {
      request.socket.destroy();
      return;
    }
    response.statusCode = answer === "changed" ? 200 : Number(answer);
    if (answer === "changed") response.end(Buffer.concat([contractBytes, Buffer.from("\n")]));
    else response.end(answer === "200" ? contractBytes : "");
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  async function fetchContract(primary, secondary, rounds) {
    const name = `${primary}-${secondary}`;
    const output = join(workDir, name);
    const base = `http://127.0.0.1:${server.address().port}/${name}`;
    const args = [
      fetchScriptPath, "--artifact", "contract", "--canonical-url", `${base}/primary/${primary}`,
      "--secondary-url", `${base}/secondary/${secondary}`, "--canonical-output", output,
      "--rounds", String(rounds), "--backoff-seconds", "0", "--attempts", "1",
    ];
    const result = await promisify(execFile)("python3", args, {
      env: { ...process.env, no_proxy: "127.0.0.1" }, timeout: 60000,
    }).then((done) => ({ ...done, code: 0 }), (error) => error);
    assert.equal(requests.get(`/${name}/primary/${primary}`), rounds, `${name} attempts`);
    return { ...result, bytes: existsSync(output) ? readFileSync(output) : null };
  }

  for (const [primary, secondary, status, rounds = 1] of [
    ["401", "503", 401], ["403", "403", 403], ["404", "404", 404], ["410", "drop", 410],
    ["404", "changed", 404], ["404,503", "503", 404, 2],
  ]) {
    const refused = await fetchContract(primary, secondary, rounds);
    assert.equal(refused.code, 4, `${primary} then ${secondary} must stop: ${refused.stdout}`);
    assert.match(refused.stderr, new RegExp(`refused the request with HTTP ${status}\\.`));
    assert.match(refused.stderr, /::error title=Canonical portfolio primitives contract refused::/);
    assert.equal(refused.stdout, "");
    assert.equal(refused.bytes, null);
  }

  // The mirror does not own the contract, so its refusal does not turn an outage into a refusal.
  for (const [primary, secondary] of [
    ["429", "429"], ["503", "500"], ["408", "drop"], ["cut", "cut"], ["503", "403"], ["drop", "404"],
  ]) {
    const outage = await fetchContract(primary, secondary, 1);
    assert.equal(outage.code, 0, `${primary} then ${secondary} is an outage: ${outage.stderr}`);
    assert.equal(JSON.parse(outage.stdout).fallback, "pinned_local_artifact");
    assert.deepEqual(outage.bytes, contractBytes);
  }

  // A later attempt or the mirror can still answer after a refusal.
  for (const [primary, secondary, rounds] of [["404,200", "404", 2], ["404", "200", 1]]) {
    const live = await fetchContract(primary, secondary, rounds);
    assert.equal(live.code, 0, `${primary} then ${secondary} was served: ${live.stderr}`);
    assert.match(live.stdout, /^Canonical portfolio primitives contract fetched: SHA-256 /);
    assert.deepEqual(live.bytes, contractBytes);
  }
});

test("a download gives up on an origin that stops answering and treats it as an outage", async (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-silent-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const contractBytes = readFileSync(contractPath);
  const requests = [];
  const server = createServer((request, response) => {
    requests.push(request.url);
    if (request.url.startsWith("/half/")) {
      response.setHeader("Content-Length", contractBytes.length);
      response.write(contractBytes.subarray(0, 4096));
    }
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  // Closing the open connections also ends a download that would still be waiting.
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });

  for (const answer of ["nothing", "half"]) {
    const output = join(workDir, answer);
    const base = `http://127.0.0.1:${server.address().port}/${answer}`;
    // One request at the default limit of 15 seconds already runs into the time limit of this test.
    const result = await promisify(execFile)("python3", [
      "-B", fetchScriptPath, "--artifact", "contract", "--canonical-url", `${base}/primary`,
      "--secondary-url", `${base}/mirror`, "--canonical-output", output, "--rounds", "1",
      "--attempts", "1", "--timeout-seconds", "0.2",
    ], { env: { ...process.env, no_proxy: "127.0.0.1", TMPDIR: workDir }, timeout: 12000 })
      .then((done) => ({ ...done, code: 0 }), (error) => error);
    assert.ok(!result.killed, `the download still waited for an origin that sent ${answer}`);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).fallback, "pinned_local_artifact");
    assert.deepEqual(readFileSync(output), contractBytes);
    // The download can end before a busy server has read its last request.
    const expected = [`/${answer}/mirror`, `/${answer}/primary`];
    for (let tries = 0; requests.length < expected.length && tries < 1000; tries += 1) await delay(20);
    assert.deepEqual(requests.splice(0).sort(), expected);
  }
});

// Python loads this at startup. Sleeping only moves the clock, which starts at a fixed date.
const fakeClock = `
import os, time

def slept():
    with open(os.environ["TIMELINE"], encoding="utf-8") as timeline:
        return sum(float(line[6:]) for line in timeline if line.startswith("sleep "))

def sleep(seconds):
    with open(os.environ["TIMELINE"], "a", encoding="utf-8") as timeline:
        timeline.write(f"sleep {seconds}\\n")

time.sleep = sleep
time.monotonic = slept
time.time = lambda: 1893456000 + slept()  # 2030-01-01T00:00:00Z
`;

// Each origin gives its answers in order, as a status and an optional Retry-After. The last one repeats.
async function startDownloads(t) {
  const workDir = mkdtempSync(join(tmpdir(), "rico-waits-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  writeFileSync(join(workDir, "sitecustomize.py"), fakeClock);
  const timeline = join(workDir, "timeline");
  const output = join(workDir, "contract.json");
  const contractBytes = readFileSync(contractPath);
  let answers;
  let onRequest;
  const server = createServer((request, response) => {
    const origin = request.url.slice(1);
    appendFileSync(timeline, `${origin}\n`);
    onRequest(origin);
    const [status, retryAfter] = answers[origin].length > 1 ? answers[origin].shift() : answers[origin][0];
    response.writeHead(status, { Connection: "close", ...(retryAfter === undefined ? {} : { "Retry-After": retryAfter }) });
    response.end(status === 200 ? contractBytes : "");
  });
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());

  // Returns the requests in order, with the seconds slept between them.
  return async ({ primary, mirror = [[503]], rounds = 1, attempts = 1, env = {}, watch = () => {} }) => {
    onRequest = watch;
    answers = { primary: [...primary], mirror: [...mirror] };
    writeFileSync(timeline, "");
    rmSync(output, { force: true });
    const base = `http://127.0.0.1:${server.address().port}`;
    const result = await promisify(execFile)("python3", [
      "-B", fetchScriptPath, "--artifact", "contract", "--canonical-url", `${base}/primary`,
      "--secondary-url", `${base}/mirror`, "--canonical-output", output,
      "--rounds", String(rounds), "--attempts", String(attempts),
    ], {
      env: { ...process.env, no_proxy: "127.0.0.1", PYTHONPATH: workDir, TIMELINE: timeline, ...env }, timeout: 60000,
    }).then((done) => ({ ...done, code: 0 }), (error) => error);
    const steps = [];
    for (const line of readFileSync(timeline, "utf8").trim().split("\n")) {
      if (!line.startsWith("sleep ")) steps.push(line);
      else if (typeof steps.at(-1) === "number") steps[steps.length - 1] += Number(line.slice(6));
      else steps.push(Number(line.slice(6)));
    }
    const source = result.code !== 0 ? `exit ${result.code}`
      : result.stdout.includes("canonical_primitives_fetch_fallback") ? "pinned" : "live";
    assert.deepEqual(existsSync(output) ? readFileSync(output) : null, result.code === 0 ? contractBytes : null);
    return { steps, source };
  };
}

test("a download waits as long as an origin asks before the next request", async (t) => {
  const download = await startDownloads(t);
  for (const [status, retryAfter, seconds] of [
    [503, "30", 30], [429, "60", 60], [403, "30", 30],
    [503, "Tue, 01 Jan 2030 00:00:45 GMT", 45],
    [503, "Tuesday, 01-Jan-30 00:00:45 GMT", 45],
    [503, "Tue Jan  1 00:00:45 2030", 45],
  ]) {
    for (const [place, tries] of [["within a round", { attempts: 2 }], ["between rounds", { rounds: 2 }]]) {
      assert.deepEqual(
        await download({ primary: [[status, retryAfter], [200]], ...tries }),
        { steps: ["primary", seconds, "primary"], source: "live" },
        `${status} with Retry-After ${retryAfter} ${place}`,
      );
    }
  }
});

test("a download keeps its own waits and number of tries when an origin asks for less or nothing valid", async (t) => {
  const download = await startDownloads(t);
  const past = "Mon, 31 Dec 2029 23:59:00 GMT";
  for (const retryAfter of [undefined, "", "0", "1", "-90", "1.5", "+90", "soon", past, "Tue, 41 Jan 2030 00:00:45 GMT"]) {
    assert.deepEqual(
      await download({ primary: [[503, retryAfter]], rounds: 2, attempts: 3 }),
      { steps: ["primary", 1, "primary", 2, "primary", 5, "primary", 1, "primary", 2, "primary", "mirror", 1, "mirror", 2, "mirror"], source: "pinned" },
      `Retry-After ${retryAfter}`,
    );
  }
  assert.deepEqual(
    await download({ primary: [[503, "10"]], rounds: 2, attempts: 2 }),
    { steps: ["primary", 10, "primary", 10, "primary", 10, "primary", "mirror", 1, "mirror"], source: "pinned" },
    "a requested wait must not add tries",
  );
});

test("a download stops asking an origin that wants too long a wait and treats it as an outage", async (t) => {
  const download = await startDownloads(t);
  for (const tooLong of ["61", "9".repeat(5000), "Tue, 01 Jan 2030 00:01:01 GMT"]) {
    assert.deepEqual(
      await download({ primary: [[503, tooLong]], mirror: [[200]], rounds: 3, attempts: 4 }),
      { steps: ["primary", "mirror"], source: "live" },
      `Retry-After ${tooLong.slice(0, 40)}`,
    );
  }
  for (const [place, tries] of [["within a round", { attempts: 4 }], ["between rounds", { rounds: 4 }]]) {
    assert.deepEqual(
      await download({ primary: [[503, "60"], [503, "60"], [200]], ...tries }),
      { steps: ["primary", 60, "primary", 60, "primary"], source: "live" },
      `120 seconds in total ${place}`,
    );
    assert.deepEqual(
      await download({ primary: [[503, "60"], [503, "60"], [503, "1"], [200]], mirror: [[503, "61"]], ...tries }),
      { steps: ["primary", 60, "primary", 60, "primary", "mirror"], source: "pinned" },
      `121 seconds in total ${place}`,
    );
  }
});

test("a download waits for the longest valid request when an origin sends several", async (t) => {
  const download = await startDownloads(t);
  for (const [retryAfter, seconds] of [
    [["10", "30", "20"], 30], [["soon", "30"], 30], [["10", "Tue, 01 Jan 2030 00:00:45 GMT"], 45], [["soon", "-90"], 1],
  ]) {
    assert.deepEqual(
      await download({ primary: [[503, retryAfter], [200]], attempts: 2 }),
      { steps: ["primary", seconds, "primary"], source: "live" },
      `Retry-After ${retryAfter.join(" and ")}`,
    );
  }
  assert.deepEqual(
    await download({ primary: [[503, ["10", "61"]]], attempts: 2 }),
    { steps: ["primary", "mirror", 1, "mirror"], source: "pinned" },
    "the longest request is above the limit",
  );
});

test("a download neither reads nor changes the wait state of another run", async (t) => {
  const download = await startDownloads(t);
  const outerDir = mkdtempSync(join(tmpdir(), "rico-outer-"));
  t.after(() => rmSync(outerDir, { recursive: true, force: true }));
  const outer = join(outerDir, "waits.json");
  for (const saved of ["{", '{"total": 119, "wait": 50, "stopped": true}']) {
    for (const [mirror, source] of [[[[503, "20"], [200]], "live"], [[[503, "20"], [503]], "pinned"]]) {
      writeFileSync(outer, saved);
      assert.deepEqual(
        await download({ primary: [[503, "30"]], mirror, attempts: 2, env: { PORTFOLIO_FETCH_WAIT_STATE: outer } }),
        { steps: ["primary", 30, "primary", "mirror", 20, "mirror"], source },
        `outer state ${saved}`,
      );
      assert.equal(readFileSync(outer, "utf8"), saved, "the outer state must stay as it was");
    }
  }
});

test("a download removes the folder with its requested waits after a success and after a failure", async (t) => {
  const download = await startDownloads(t);
  const tempDir = mkdtempSync(join(tmpdir(), "rico-temp-"));
  t.after(() => rmSync(tempDir, { recursive: true, force: true }));
  const waitFolders = () => readdirSync(tempDir)
    .filter((name) => name.startsWith("portfolio-fetch-"))
    .map((name) => readdirSync(join(tempDir, name)));
  for (const [last, steps, source] of [
    [200, ["primary", 30, "primary"], "live"],
    [503, ["primary", 30, "primary", "mirror"], "pinned"],
    [404, ["primary", 30, "primary", "mirror"], "exit 4"],
  ]) {
    const seen = [];
    const result = await download({
      primary: [[503, "30"], [last]], rounds: 2, env: { TMPDIR: tempDir },
      watch: (origin) => origin === "primary" && seen.push(waitFolders()),
    });
    assert.deepEqual(result, { steps, source }, `${last} as the last answer`);
    assert.deepEqual(seen, [[[]], [["waits.json"]]], `the folder must exist during the download that ends with ${last}`);
    assert.deepEqual(waitFolders(), [], `the folder must be gone after ${last}`);
  }
});

test("the download command refuses waits and time limits that are not usable numbers", (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-limits-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const output = join(workDir, "contract.json");
  const fetch = (option, value) => spawnSync("python3", [
    fetchScriptPath, "--artifact", "contract", "--canonical-url", pathToFileURL(contractPath).href,
    "--canonical-output", output, `${option}=${value}`,
  ], { encoding: "utf8" });
  for (const [option, rule, allowed, refused] of [
    ["--backoff-seconds", ">= 0", ["0", "2.5"], ["nan", "inf", "-1"]],
    ["--timeout-seconds", "> 0", ["2.5"], ["nan", "inf", "0", "-1"]],
  ]) {
    for (const value of refused) {
      const result = fetch(option, value);
      assert.equal(result.status, 2, `${option} ${value}`);
      assert.ok(result.stderr.endsWith(`error: ${option} must be ${rule}\n`), `${option} ${value}: ${result.stderr}`);
      assert.equal(existsSync(output), false);
    }
    for (const value of allowed) {
      const result = fetch(option, value);
      assert.equal(result.status, 0, result.stderr);
      rmSync(output);
    }
  }
});

test("the mirror follows its own requested waits and not those of the primary", async (t) => {
  const download = await startDownloads(t);
  assert.deepEqual(
    await download({ primary: [[503, "40"]], mirror: [[503, "30"], [503, "50"], [200]], attempts: 3 }),
    { steps: ["primary", 40, "primary", 40, "primary", "mirror", 30, "mirror", 50, "mirror"], source: "live" },
  );
});

test("a requested wait never turns a refusal by the primary into an outage", async (t) => {
  const download = await startDownloads(t);
  for (const [primary, steps] of [
    [[[404], [503, "30"]], ["primary", 5, "primary", 30, "primary", "mirror"]],
    [[[404], [429, "3600"]], ["primary", 5, "primary", "mirror"]],
    [[[404, "3600"]], ["primary", "mirror"]],
  ]) {
    assert.deepEqual(await download({ primary, rounds: 3 }), { steps, source: "exit 4" }, JSON.stringify(primary));
  }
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
    if (name === "new-primary") {
      const comparison = spawnSync("python3", [
        verifierPath, "compare", "--artifact", "contract", "--local-artifact", contractPath,
        "--canonical-artifact", live.output,
      ], { encoding: "utf8" });
      assert.equal(comparison.status, 3, comparison.stderr);
    }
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
  }

  const denied = fetch("lagging-tampered", { secondary: changed, pin: changed });
  assert.equal(denied.status, 3);
  assert.equal(existsSync(denied.output), false);
  assert.match(denied.stderr, /::error .*drift/);
  assert.equal(denied.stdout, "");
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
