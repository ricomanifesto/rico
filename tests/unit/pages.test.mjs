import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { parse } from "yaml";

const readWorkflow = (name) => parse(readFileSync(`.github/workflows/${name}`, "utf8"));
const { jobs } = readWorkflow("deploy.yml");
const mainEvent = "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main'";

const checkJobs = Object.keys(jobs).filter((name) => name !== "deploy");

test("only a main event whose checks all passed authorizes a single Pages deployment", () => {
  const writers = Object.entries(jobs).filter(([, job]) =>
    job.permissions?.pages === "write"
    || job.permissions?.["id-token"] === "write"
    || job.steps?.some((step) => step.uses?.startsWith("actions/deploy-pages@")),
  );
  assert.deepEqual(writers.map(([name]) => name), ["deploy"]);
  assert.deepEqual([...jobs.deploy.needs].sort(), [...checkJobs].sort());
  assert.equal(jobs.deploy.if, mainEvent);
  assert.equal(jobs.deploy.steps.filter((step) => step.uses?.startsWith("actions/deploy-pages@")).length, 1);
  for (const name of checkJobs) {
    assert.ok(!("continue-on-error" in jobs[name]), `${name} must block the deployment`);
  }
  assert.equal(jobs.build.steps.at(-2).run, "npm run check:site", "the smoke check must inspect the uploaded build");
  assert.ok(jobs.build.steps.at(-1).uses.startsWith("actions/upload-pages-artifact@"));
});

test("both hosts receive only the built site", (t) => {
  const checkout = mkdtempSync(join(tmpdir(), "rico-upload-"));
  t.after(() => rmSync(checkout, { recursive: true, force: true }));
  const built = ["index.html", ".nojekyll", "projects/index.html"];
  const kept = [
    ".env", ".git/config", "private-notes.md", "node_modules/tool/index.js", "public/draft.html",
    "src/content/draft.md", "test-results/trace.zip", "dist-notes/plan.md",
  ];
  for (const file of [...built.map((name) => `dist/${name}`), ...kept]) {
    mkdirSync(dirname(join(checkout, file)), { recursive: true });
    writeFileSync(join(checkout, file), file);
  }

  const upload = jobs.build.steps.find((step) => step.uses?.startsWith("actions/upload-pages-artifact@"));
  const { outputDirectory } = JSON.parse(readFileSync("vercel.json", "utf8"));
  for (const [host, path] of [["Pages", upload.with.path], ["Vercel", outputDirectory]]) {
    const folder = resolve(checkout, path);
    const sent = readdirSync(folder, { recursive: true }).filter((name) => statSync(join(folder, name)).isFile());
    assert.deepEqual(sent.sort(), [...built].sort(), `${host} must receive the built files and nothing else`);
  }
});

test("a refused download stops its workflow step without another try", (t) => {
  const workDir = mkdtempSync(join(tmpdir(), "rico-steps-"));
  t.after(() => rmSync(workDir, { recursive: true, force: true }));
  const calls = join(workDir, "calls");
  // Stands in for python3: records each call, then ends the first one with the given code.
  writeFileSync(join(workDir, "python3"), `#!/bin/sh
echo "$*" >> "$CALLS"
[ "$(wc -l < "$CALLS")" -eq 1 ] && exit "$FIRST_EXIT"
exit 0
`, { mode: 0o755 });

  const downloads = Object.values(jobs).flatMap((job) => job.steps ?? [])
    .filter((step) => /portfolio-primitives\.py/.test(step.run ?? ""));
  assert.equal(downloads.length, 2);
  for (const { name, run } of downloads) {
    for (const code of [4, 0]) {
      writeFileSync(calls, "");
      const step = spawnSync("bash", ["-e", "-c", run], {
        encoding: "utf8",
        env: { ...process.env, PATH: `${workDir}:${process.env.PATH}`, RUNNER_TEMP: workDir, CALLS: calls, FIRST_EXIT: String(code) },
      });
      assert.equal(step.status, code, `${name} must end with the result of its download`);
      const made = readFileSync(calls, "utf8").trim().split("\n");
      assert.equal(made.length, 1, `${name} must not start again after its download`);
    }
  }
});

test("the check jobs together run the whole local check", () => {
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  const parts = scripts.check.split("&&").map((part) => part.trim());
  assert.deepEqual(parts, ["npm run check:site", "npm run browser"]);
  const commands = checkJobs.flatMap((name) => jobs[name].steps.map((step) => step.run?.trim()));
  for (const part of parts) {
    assert.equal(commands.filter((command) => command === part || command?.startsWith(`${part} -- `)).length, 1, part);
  }
});

test("the browser shards cover the whole suite exactly once", () => {
  const { strategy, steps } = jobs.browser;
  assert.equal(steps.at(-1).run, "npm run browser -- --fully-parallel --shard=${{ matrix.shard }}");
  const shards = strategy.matrix.shard;
  assert.ok(shards.length > 0);
  assert.deepEqual(strategy, {
    "fail-fast": false,
    matrix: { shard: shards.map((_, index) => `${index + 1}/${shards.length}`) },
  });
});

test("Workflow Lint is skipped only when none of the files it reads changed", () => {
  const lint = readWorkflow("workflow-lint.yml");
  const inputs = [".github/**", "**/action.yml", "**/action.yaml"];
  assert.deepEqual(lint.on, {
    pull_request: { paths: inputs },
    push: { branches: ["main"], paths: inputs },
    merge_group: null,
    workflow_dispatch: null,
  });
  const { workflows } = lint.jobs;
  assert.ok(!("if" in workflows));
  // Checking other files as well would need their paths in the filter.
  assert.equal(workflows.steps.at(-1).run.trim().split("\n").at(-1), '"$RUNNER_TEMP/actionlint" -color');
});
