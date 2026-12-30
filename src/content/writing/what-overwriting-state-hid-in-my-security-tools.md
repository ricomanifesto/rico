---
title: What Overwriting State Hid in My Security Tools
description: Static sites look stateless, and event sourcing usually looks like extra infrastructure. Tracing what breaks when a job dies mid-request or a report gets re-evaluated pointed me to a quieter middle ground.
publishedAt: 2026-12-06
topics:
  - Architecture
  - Event sourcing
  - Security engineering
image:
  path: /images/writing/what-overwriting-state-hid-in-my-security-tools.png
  alt: Editorial header card for What Overwriting State Hid in My Security Tools on Rico Manifesto.
heroImage:
  src: /images/writing/causal-state-ledger.jpg
  webpSrcSet: /images/writing/causal-state-ledger-640.webp 640w, /images/writing/causal-state-ledger-1280.webp 1280w
  darkSrc: /images/writing/causal-state-ledger-dark.jpg
  darkWebpSrcSet: /images/writing/causal-state-ledger-dark-640.webp 640w, /images/writing/causal-state-ledger-dark-1280.webp 1280w
  width: 2048
  height: 1280
  alt: Tabletop stone model carved into a jointed drafting slab contrasting an isolated block fractured by in-place mutation inside a sunken moat against three ascending sequence blocks bound by an inlaid lapis-cobalt spine and bridged to a raised travertine read-view capstone.
draft: false
---

I used to assume static sites didn't have state problems, and event sourcing meant running a message broker and replay workers. Both assumptions broke once my security tools had to coordinate paid model calls, deploy checks, and human sign-offs.

[SentryDigest](https://sentrydigest.ricomanifesto.com/), [SentryInsight](https://sentryinsight.ricomanifesto.com/), and [GRCInsight](https://grcinsight.ricomanifesto.com/) publish static pages from GitHub Actions with no database. When a runner died mid-request, the next cycle couldn't tell whether its model budget was already spent. When `git push` woke downstream jobs before Vercel served the new feed, they summarized stale data, and unproved commits broke rollbacks.

Overwriting a PostgreSQL row in [SentrySearch](https://sentrysearch.ricomanifesto.com/) failed for the same reason. Re-evaluating a report either carried an old human approval onto unreviewed findings or erased prior judgments, while an expired worker lease could overwrite a newer run.

![In-place overwrite versus same-commit event log and read view](../../../public/images/writing/causal-state-binding.svg)

Overwriting state hides which feed snapshot, worker lease, or evaluation attempt an earlier decision bound to. Fixing that didn't require an event bus, because the append-only log and the current read view can commit together. In [SentrySearch](https://github.com/ricomanifesto/SentrySearch/blob/6f2140b3b7a5a88637f79839e501a50b32af2647/src/storage/models.py#L261-L309), one SQL transaction updates `reports` and appends a numbered transition, keeping reads fast while binding each approval to a specific attempt.

On the static sites, an orphan Git branch in [publication](https://github.com/ricomanifesto/SentryDigest/blob/a34f90617aa85b8cb62d38b322f583025dfd29ff/publication/src/store.ts#L8-L81) does the same job without a server, appending release transitions via compare-and-set pushes into `SHA-256` segments. Ahead of each scheduled backup run, a [host preflight check](https://github.com/ricomanifesto/SentryInsight/blob/a2b2bd357f10edeb1cc48f0c555dbe5a7654cdc8/scripts/check_schedule_preflight.mjs#L307-L430) compares the live CDN `_release/descriptor.json` against that branch: settled digests skip container startup at zero tokens, and interrupted builds resume publishing without calling a model again.

![Causal pruning across static security pipelines](../../../public/images/writing/pipeline-pruning.svg)

That also drew a clean line around where not to use an event log. Once preflight admits a new feed, plain `SHA-256` candidate fingerprints and manifest files short-circuit unchanged inputs, and [Rico Manifesto](https://ricomanifesto.com/) stays a pure static build. I only keep a causal log where decisions cross retries, deploys, or people.
