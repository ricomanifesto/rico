import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { formatPublishedDate, getCopyrightYear, getReadingMinutes } from "../../src/lib/writing.ts";

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("publication labels and copyright year use UTC across conflicting timezone boundaries", (t) => {
  const originalTz = process.env.TZ;
  t.after(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  const yearBoundary = new Date("2026-01-01T01:00:00Z");
  const observedYears = [];
  const observedDates = [];
  for (const tz of ["Pacific/Honolulu", "America/Chicago", "Pacific/Kiritimati"]) {
    process.env.TZ = tz;
    observedYears.push(getCopyrightYear(yearBoundary));
    observedDates.push(formatPublishedDate(yearBoundary));
  }

  assert.deepEqual(observedYears, [2026, 2026, 2026]);
  assert.deepEqual(observedDates, ["January 1, 2026", "January 1, 2026", "January 1, 2026"]);
  assert.equal(getCopyrightYear(), new Date().getUTCFullYear());
  assert.throws(() => formatPublishedDate(new Date(NaN)), RangeError);
  assert.throws(() => getCopyrightYear(new Date(NaN)), RangeError);

  const footerSource = readFileSync("src/components/Footer.tsx", "utf8");
  assert.match(footerSource, /\bgetCopyrightYear\(/);
  assert.doesNotMatch(footerSource, /\.getFullYear\(/);
});

test("reading time rounds up at 220 words per minute with a one-minute minimum", () => {
  assert.equal(getReadingMinutes("   \n"), 1);
  assert.equal(getReadingMinutes("word ".repeat(220)), 1);
  assert.equal(getReadingMinutes("word ".repeat(221)), 2);
  assert.equal(getReadingMinutes("word ".repeat(441)), 3);
});

test("reading time counts link text but ignores frontmatter, code and link destinations", () => {
  const body = [
    "---", "title: An article", "---",
    "# Heading",
    "`inline example`",
    "```js", "const count = 3;", "```",
    "word ".repeat(218),
  ].join("\n");
  assert.equal(getReadingMinutes(body + "[link](https://example.com/some-path)"), 1);
  assert.equal(getReadingMinutes(body + "[two words](https://example.com/)"), 2);
});

test("reading time is monotonic under appended prose and invariant to prepended frontmatter", () => {
  const rng = createSeededRng(20261227);
  const tokens = [
    "detection",
    "telemetry",
    "registry",
    "[advisory note](https://example.com/advisory/12345)",
    "`inline_code_token`",
    "## Section",
    "```txt\nignored block words here\n```",
  ];
  const makeDoc = (count) => {
    const parts = [];
    for (let i = 0; i < count; i += 1) {
      parts.push(tokens[Math.floor(rng() * tokens.length)]);
    }
    return parts.join(" ");
  };

  for (let trial = 0; trial < 200; trial += 1) {
    const first = makeDoc(1 + Math.floor(rng() * 160));
    const second = makeDoc(1 + Math.floor(rng() * 160));
    const baseMinutes = getReadingMinutes(first);
    const combinedMinutes = getReadingMinutes(`${first}\n\n${second}`);
    const withFrontmatter = getReadingMinutes(`---\ntitle: Trial ${trial}\n---\n${first}`);

    assert.ok(baseMinutes >= 1, `reading minutes must stay >= 1 on trial ${trial}`);
    assert.ok(
      combinedMinutes >= baseMinutes,
      `appending prose decreased reading minutes on trial ${trial}: ${baseMinutes} -> ${combinedMinutes}`,
    );
    assert.equal(
      withFrontmatter,
      baseMinutes,
      `frontmatter altered reading minutes on trial ${trial}`,
    );
  }
});
