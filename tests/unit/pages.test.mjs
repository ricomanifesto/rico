import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const { jobs } = parse(readFileSync(".github/workflows/deploy.yml", "utf8"));
const mainEvent = "(github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main'";

test("only a successful main build authorizes a single Pages deployment", () => {
  const writers = Object.entries(jobs).filter(([, job]) =>
    job.permissions?.pages === "write"
    || job.permissions?.["id-token"] === "write"
    || job.steps?.some((step) => step.uses?.startsWith("actions/deploy-pages@")),
  );
  assert.deepEqual(writers.map(([name]) => name), ["deploy"]);
  assert.equal(jobs.deploy.needs, "build");
  assert.equal(jobs.deploy.if, mainEvent);
  assert.equal(jobs.deploy.steps.filter((step) => step.uses?.startsWith("actions/deploy-pages@")).length, 1);
  assert.ok(!jobs.build["continue-on-error"]);
});
