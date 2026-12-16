import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const srcRoot = join(root, "src");
const contractPath = join(root, "contracts", "portfolio-primitives-v1.json");
const failures = [];

const pinnedPrimitiveDigests = new Map([
  [
    "contracts/portfolio-primitives-v1.json",
    "1de2780b78f021633dc704646c1a806ff0fe71d8711e87bd589695c351fc017e",
  ],
  [
    "contracts/portfolio-primitives-verifier-v1.py",
    "5eee8874f494d602a75dedbcd0036f5f16ecfed3e2b6acdc4e9a5fdc9f8dd3ae",
  ],
]);

for (const [relPath, expectedDigest] of pinnedPrimitiveDigests) {
  try {
    const actualDigest = createHash("sha256")
      .update(readFileSync(join(root, relPath)))
      .digest("hex");
    if (actualDigest !== expectedDigest) {
      failures.push(
        `${relPath} SHA-256 mismatch: expected ${expectedDigest}, got ${actualDigest}`,
      );
    }
  } catch {
    failures.push(`Missing or unreadable pinned primitive artifact: ${relPath}`);
  }
}

const contract = JSON.parse(readFileSync(contractPath, "utf8"));
const expectedContracts = contract.epistemic_surface_contracts?.rico;

if (!Array.isArray(expectedContracts) || expectedContracts.length === 0) {
  failures.push("contracts/portfolio-primitives-v1.json is missing epistemic_surface_contracts.rico");
}

const canonicalSurfaceOwners = new Map([
  ["Portfolio.SelectedWork.v1", "src/components/ProjectsSection.tsx"],
  ["Portfolio.CaseStudyStory.v1", "src/pages/projects/[slug].astro"],
  ["Portfolio.EvidenceLink.v1", "src/pages/projects/[slug].astro"],
  ["Writing.ArticleIndex.v1", "src/pages/writing/index.astro"],
]);

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(directory, entry.name);
    return entry.isDirectory() ? walk(entryPath) : [entryPath];
  });
}

const sourceFiles = walk(srcRoot)
  .filter((filePath) => /\.(astro|tsx)$/.test(filePath))
  .sort();

const foundContracts = new Map();

for (const filePath of sourceFiles) {
  const relPath = relative(root, filePath).split(sep).join("/");
  const content = readFileSync(filePath, "utf8");
  for (const match of content.matchAll(/\bdata-contract="([^"]+)"/g)) {
    const contractId = match[1];
    if (!foundContracts.has(contractId)) {
      foundContracts.set(contractId, new Set());
    }
    foundContracts.get(contractId).add(relPath);
  }
}

const expectedSet = new Set(Array.isArray(expectedContracts) ? expectedContracts : []);

for (const contractId of expectedSet) {
  const owners = foundContracts.get(contractId);
  if (!owners || owners.size === 0) {
    failures.push(`Source is missing epistemic surface contract: ${contractId}`);
    continue;
  }

  const canonicalOwner = canonicalSurfaceOwners.get(contractId);
  if (canonicalOwner && !owners.has(canonicalOwner)) {
    failures.push(
      `Epistemic surface contract ${contractId} must be declared in ${canonicalOwner}`,
    );
  }
}

for (const [contractId, owners] of foundContracts) {
  if (!expectedSet.has(contractId)) {
    failures.push(
      `Undeclared epistemic surface contract ${contractId} found in ${Array.from(owners).join(", ")}`,
    );
  }
}

if (failures.length > 0) {
  console.error("Surface contract check failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.log(`Surface contract check passed (${expectedSet.size} contracts verified).`);
