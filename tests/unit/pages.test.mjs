import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";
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

test("the Pages upload selects built files and leaves repository inputs outside the artifact", () => {
  const uploads = Object.values(jobs).flatMap((job) =>
    job.steps?.filter((step) => step.uses?.startsWith("actions/upload-pages-artifact@")) ?? [],
  );
  assert.equal(uploads.length, 1);
  const [upload] = uploads;
  assert.equal(upload, jobs.build.steps.at(-1));
  assert.equal(upload.if, mainEvent);
  const root = resolve(upload.with.path);
  const inputs = ["dist/index.html", "dist/writing/index.html", "src/private.md", ".env", ".github/workflows/deploy.yml"];
  const selected = inputs.filter((file) => !relative(root, file).startsWith(`..${sep}`));
  assert.deepEqual(selected, ["dist/index.html", "dist/writing/index.html"]);
});
