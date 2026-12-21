# Why I'd Keep the Version That Failed More Checks

- Canonical URL: https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/
- Evidence revision: c70749ffe7c1b8a38f890680187b8f3d9613f1b6 (c70749ff)

There's a test in SentrySearch where the section on forensic artifacts passes three out of six checks.
The rewritten version passes four.
If SentrySearch keeps the rewrite, the test fails.

## Which checks did it fail?

A single scalar score or Likert average hides which check failed. Whether the report explains the investigative significance of an artifact is an advisory check. Whether the artifact itself is supported by the available evidence is a blocking check.
In the test, the rewrite reduced advisory failures from three to one, but introduced a blocking failure.
That's why SentrySearch keeps the original.

## Monotonic binary gate

Each criterion is evaluated individually as PASS or FAIL with severity `blocking` or `advisory`.
To replace the original, a rewrite must pass strictly more checks without increasing the number of blocking failures.

## What this proves and what it does not

This page documents public code structure. It does not claim production accuracy, live reviewer agreement rates, latency improvement, cost reduction, or search performance.
