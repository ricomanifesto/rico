import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "yaml";

const { jobs } = parse(readFileSync(".github/workflows/deploy.yml", "utf8"));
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
