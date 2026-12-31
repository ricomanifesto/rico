import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const securityPolicyUrl = new URL("../../SECURITY.md", import.meta.url);

function readSecurityPolicy() {
  return readFileSync(securityPolicyUrl, "utf8");
}

test("SECURITY.md documents private vulnerability reporting channels, scope, and expectations", () => {
  const policy = readSecurityPolicy();

  const requiredHeadings = [
    "# Security Policy",
    "## Reporting a Vulnerability",
    "## Scope",
    "## What to Expect",
  ];
  let previousIndex = -1;
  for (const heading of requiredHeadings) {
    const match = new RegExp(`^${heading}$`, "m").exec(policy);
    assert.ok(match, `SECURITY.md must contain heading "${heading}"`);
    assert.ok(match.index > previousIndex, `Heading "${heading}" is out of order`);
    previousIndex = match.index;
  }

  assert.ok(
    policy.includes("https://github.com/ricomanifesto/rico/security/advisories/new"),
    "SECURITY.md must link to GitHub Private Vulnerability Reporting",
  );
  assert.ok(
    policy.includes("mailto:security@ricomanifesto.com"),
    "SECURITY.md must link to mailto:security@ricomanifesto.com",
  );
  assert.match(
    policy,
    /linked sibling project or service,\s+follow that project's own security disclosure policy/i,
    "SECURITY.md must route sibling project vulnerabilities to their own security policy",
  );
  assert.ok(
    policy.includes("https://github.com/ricomanifesto/rico/issues"),
    "SECURITY.md must route reproducible non-security bugs to GitHub Issues",
  );
});

test("SECURITY.md forbids personal Gmail addresses and disabled GitHub Discussions links", () => {
  const policy = readSecurityPolicy();

  assert.doesNotMatch(policy, /@gmail\.com/i, "SECURITY.md must not contain personal Gmail addresses");
  assert.doesNotMatch(
    policy,
    /\/discussions\b/i,
    "SECURITY.md must not link to disabled GitHub Discussions",
  );
});
