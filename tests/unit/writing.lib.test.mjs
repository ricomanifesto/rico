import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { formatPublishedDate, getCopyrightYear, getReadingMinutes } from "../../src/lib/writing.ts";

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
