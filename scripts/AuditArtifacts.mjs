import { existsSync, readFileSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { assertPublicArtifactPath, findExcludedMarkers } from "./PublicContentMarkers.mjs";

const forbiddenPublicHostMarkers = [
  "pages.dev",
  "workers.dev",
  "vercel.app",
  "newsletter-preview",
];
const forbiddenPublicContentMarkers = [
  { label: "SentinelOne", pattern: /SentinelOne/i },
  { label: "Uber", pattern: /\bUber\b/i },
  { label: "Dell Secureworks", pattern: /Dell Secureworks/i },
  { label: "Secureworks", pattern: /Secureworks/i },
  { label: "/#experience", pattern: /\/#experience/i },
  { label: "Analyst-Ready", pattern: /Analyst-Ready/i },
  { label: "Audit-Ready", pattern: /Audit-Ready/i },
  { label: "analyst-facing", pattern: /analyst-facing/i },
  { label: "source-backed", pattern: /source-backed/i },
  { label: "CVE-backed", pattern: /CVE-backed/i },
  { label: "code-backed", pattern: /code-backed/i },
  { label: "framework-mapped", pattern: /framework-mapped/i },
  { label: "Staff Threat Hunter", pattern: /Staff Threat Hunter/i },
  { label: "jobTitle", pattern: /\bjobTitle\b/i },
];
const forbiddenEmDashMarkers = [
  { label: "U+2014 em-dash", pattern: /\u2014/ },
  { label: "&mdash;", pattern: /&mdash;/i },
  { label: "&#8212;", pattern: /&#8212;/ },
  { label: "&#x2014;", pattern: /&#x2014;/i },
];
const localPathPatterns = [
  {
    label: "repo root path",
    pattern: new RegExp(process.cwd().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  },
  {
    label: "home directory path",
    pattern: new RegExp(["/", "(?:Users|home|workspace|workspaces)", "/"].join("")),
  },
  {
    label: "CI workspace path",
    pattern: new RegExp(["/", "work", "/"].join("")),
  },
  {
    label: "private temp path",
    pattern: new RegExp(["/", "private", "/", "tmp"].join("")),
  },
  {
    label: "shell path assignment",
    pattern: /\bPATH=/,
  },
];
const textArtifactExtensions = new Set([".css", ".html", ".js", ".json", ".map", ".md", ".svg", ".txt", ".webmanifest", ".xml"]);
const emDashArtifactExtensions = new Set([".html", ".json", ".md", ".svg", ".txt", ".webmanifest", ".xml"]);
// These hold visible text for the RSS page.
const rssPageFiles = new Set(["rss.css", "rss.js"]);

export function auditArtifacts(dist, files, removedWritingMarkers) {
  const failures = [];
  const forbiddenArtifacts = [
    join(dist, ".github"),
    join(dist, "analytics.js"),
    join(dist, "vercel.json"),
    ...files.filter((filePath) => filePath.toLowerCase().endsWith(".heic")),
  ];

  for (const artifactPath of forbiddenArtifacts) {
    if (existsSync(artifactPath)) {
      failures.push(`Forbidden public artifact: ${artifactPath}`);
    }
  }

  for (const artifactPath of files) {
    const relativePath = relative(dist, artifactPath).split(sep).join("/");
    try {
      assertPublicArtifactPath(relativePath);
    } catch (error) {
      failures.push(`Public artifact boundary violation for ${relativePath}: ${error.message}`);
    }
  }

  for (const artifactPath of files.filter(path => textArtifactExtensions.has(extname(path).toLowerCase()))) {
    const artifact = readFileSync(artifactPath, "utf8");
    const relativePath = relative(dist, artifactPath).split(sep).join("/");

    for (const { label, pattern } of localPathPatterns) {
      if (pattern.test(artifact)) {
        failures.push(`Public artifact ${relativePath} contains ${label}`);
      }
    }

    for (const removedMarker of removedWritingMarkers) {
      if (artifact.includes(removedMarker)) {
        failures.push(`Public artifact ${relativePath} references removed writing post: ${removedMarker}`);
      }
    }

    for (const label of findExcludedMarkers(artifact)) {
      failures.push(`Public artifact ${relativePath} contains an excluded ${label}`);
    }
    for (const beaconMarker of ["/analytics.js", "cloudflareinsights.com", "data-cf-beacon"]) {
      if (artifact.includes(beaconMarker)) {
        failures.push(`Public artifact ${relativePath} contains the removed analytics beacon: ${beaconMarker}`);
      }
    }

    const lowerArtifact = artifact.toLowerCase();
    for (const forbiddenHost of forbiddenPublicHostMarkers) {
      if (lowerArtifact.includes(forbiddenHost)) {
        failures.push(`Public artifact ${relativePath} contains forbidden host marker: ${forbiddenHost}`);
      }
    }

    for (const { label, pattern } of forbiddenPublicContentMarkers) {
      if (pattern.test(artifact)) {
        failures.push(`Public artifact ${relativePath} contains retired or forbidden marker: ${label}`);
      }
    }

    if (emDashArtifactExtensions.has(extname(artifactPath).toLowerCase()) || rssPageFiles.has(relativePath)) {
      for (const { label, pattern } of forbiddenEmDashMarkers) {
        if (pattern.test(artifact)) {
          failures.push(`Public artifact ${relativePath} contains forbidden em-dash marker: ${label}`);
        }
      }
    }
  }

  return failures;
}
