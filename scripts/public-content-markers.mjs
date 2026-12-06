import { readFileSync } from "node:fs";

// Markers and path boundaries for public build artifacts, derived from the
// shared portfolio primitives contract. Checks run against normalized text and
// normalized relative artifact paths.

const contractUrl = new URL("../contracts/portfolio-primitives-v1.json", import.meta.url);
const contract = JSON.parse(readFileSync(contractUrl, "utf8"));
const boundary = contract.public_artifact_boundary;

const defaultAllowedDotFiles = Object.freeze(
  boundary.allowed_dot_files_in_payload.map((name) => name.toLowerCase()),
);
const privateSegmentNames = new Set(
  boundary.private_segment_names.map((name) => name.toLowerCase()),
);
const privatePathPrefixes = boundary.private_path_prefixes.map((prefix) => prefix.toLowerCase());
const implementationFilePattern = new RegExp(boundary.implementation_file_pattern, "i");
const privateEvidencePattern = new RegExp(boundary.private_evidence_pattern, "i");

export const excludedMarkers = Object.freeze(
  boundary.excluded_content_markers.map(({ id, label, pattern }) => Object.freeze({
    id,
    label,
    pattern: new RegExp(pattern, "i"),
  })),
);

const namedEntities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  lbrack: "[",
  rbrack: "]",
};

function decodeCodePoint(value, radix, fallback) {
  const codePoint = Number.parseInt(value, radix);
  if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return fallback;
  }
  return String.fromCodePoint(codePoint);
}

export function decodeEntities(text) {
  return text.replace(
    /&(?:#x([0-9a-f]+);?|#([0-9]+);?|([a-z]+)(?:;|(?![a-z0-9=])))/gi,
    (entity, hex, decimal, named) => {
      if (hex !== undefined) {
        return decodeCodePoint(hex, 16, entity);
      }
      if (decimal !== undefined) {
        return decodeCodePoint(decimal, 10, entity);
      }
      return namedEntities[named.toLowerCase()] ?? entity;
    },
  );
}

function stripMarkup(text) {
  // Inline tags join without a separator, so a marker split across inline
  // elements is still detected.
  return text.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]*>/g, "");
}

// Representations a published artifact can take: raw text, rendered HTML text,
// and feed payloads whose HTML is entity-encoded once more. Checking the decoded
// feed form errs toward rejection when an escaped code sample happens to form
// the marker.
export function textRepresentations(artifact) {
  const rendered = decodeEntities(stripMarkup(artifact));
  const feedPayload = decodeEntities(stripMarkup(rendered));
  return [artifact, rendered, feedPayload].map((text) => text.replace(/\s+/g, " "));
}

export function findExcludedMarkers(artifact) {
  const representations = textRepresentations(artifact);
  return excludedMarkers
    .filter(({ pattern }) => representations.some((text) => pattern.test(text)))
    .map(({ label }) => label);
}

export function assertPublicArtifactPath(
  relativePath,
  { allowedDotFiles = defaultAllowedDotFiles } = {},
) {
  if (typeof relativePath !== "string" || relativePath.length === 0) {
    throw new Error("Public artifact path must be a non-empty string");
  }

  if (relativePath.includes("\0")) {
    throw new Error(`Public artifact path contains null byte: ${relativePath}`);
  }

  const normalized = relativePath.replace(/\\/g, "/");
  if (normalized.startsWith("/") || normalized.endsWith("/") || /^[a-z]:/i.test(normalized)) {
    throw new Error(`Public artifact path must be relative: ${relativePath}`);
  }

  const allowedDotFileSet = new Set(
    Array.from(allowedDotFiles, (entry) => String(entry).toLowerCase()),
  );
  const segments = normalized.split("/");

  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Public artifact path contains invalid segment: ${relativePath}`);
    }

    const lowerSegment = segment.toLowerCase();
    if (segment.startsWith(".")) {
      const isAllowedTopLevelDotFile = segments.length === 1 && allowedDotFileSet.has(lowerSegment);
      if (!isAllowedTopLevelDotFile) {
        throw new Error(`Public artifact path contains forbidden dot-segment: ${relativePath}`);
      }
    }

    if (privateSegmentNames.has(lowerSegment)) {
      throw new Error(`Public artifact path contains private segment "${segment}": ${relativePath}`);
    }
  }

  const lowerNormalized = normalized.toLowerCase();
  for (const prefix of privatePathPrefixes) {
    if (lowerNormalized.startsWith(prefix)) {
      throw new Error(`Public artifact path matches private prefix "${prefix}": ${relativePath}`);
    }
  }

  const basename = segments[segments.length - 1];
  if (implementationFilePattern.test(basename)) {
    throw new Error(`Public artifact path matches implementation file pattern: ${relativePath}`);
  }

  if (privateEvidencePattern.test(lowerNormalized)) {
    throw new Error(`Public artifact path matches private evidence pattern: ${relativePath}`);
  }

  return normalized;
}
