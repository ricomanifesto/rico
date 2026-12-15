import assert from "node:assert/strict";
import test from "node:test";

import { formatPublishedDate, getReadingMinutes } from "../../src/lib/writing.ts";

test("publication labels use the UTC calendar date across year boundaries", (t) => {
  const timezone = process.env.TZ;
  process.env.TZ = "America/Chicago";
  t.after(() => {
    if (timezone === undefined) delete process.env.TZ;
    else process.env.TZ = timezone;
  });
  assert.equal(formatPublishedDate(new Date("2025-12-31T19:00:00-05:00")), "January 1, 2026");
  assert.throws(() => formatPublishedDate(new Date(NaN)), RangeError);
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
