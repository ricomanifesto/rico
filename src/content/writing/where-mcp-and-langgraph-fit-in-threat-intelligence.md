---
title: Where MCP and LangGraph Fit in Threat Intelligence
description: Tool access and workflow state help me build threat intelligence pipelines. Source records, explicit uncertainty, and publication checks determine what I can use from them.
publishedAt: 2026-12-30
topics:
  - Threat intelligence
  - MCP
  - LangGraph
  - Evidence provenance
image:
  path: /images/social-card.png
  alt: Michael Rico, Rico Manifesto. Security systems that show their work.
draft: false
---

Suppose an advisory describes exploitation against one product version. A generated report links to the right advisory but says every supported version is affected. I can click the citation, reach the original research, and still miss that the claim grew while it was being summarized.

In a pipeline using MCP and LangGraph, the MCP retrieval could return that advisory successfully, and the LangGraph workflow could carry it through every planned step. When I review the state, I need to see the source passage alongside the generated claim. Otherwise, a completed workflow can leave me with a report I shouldn't use.

I want automation to save me time without making those comparisons harder. My independent open-source projects, [SentryDigest](/projects/sentrydigest/), [SentryInsight](/projects/sentryinsight/), [GRCInsight](/projects/grcinsight/), and [SentrySearch](/projects/sentrysearch/), take different execution paths. They give me concrete examples of the evidence and publication checks I need around the workflow.

## Give each tool a specific job

The [Model Context Protocol](https://modelcontextprotocol.io/docs/getting-started/intro) standardizes connections between AI applications and external systems. Its [tool interface](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) describes named operations and their input schemas. In a threat research workflow, I could use an MCP tool to retrieve an advisory or read a retained report. A successful tool call would tell me that the operation returned a result. I'd still have to check whether that result supports the sentence I want to write.

[LangGraph](https://docs.langchain.com/oss/python/langgraph/overview) gives me a way to make workflow steps and shared state explicit, including deterministic steps, model calls, persistence, and human review pauses. Those capabilities are useful when research needs more than one pass. Resuming a workflow correctly still leaves the application responsible for checking the evidence it resumes with.

My current [SentryInsight pipeline uses LangGraph](https://github.com/ricomanifesto/SentryInsight/blob/13dee32b00e0fc63259ef96d2a1dcadc6aafdccf/README.md#how-it-works) to build exploitation-focused reports from eligible inputs. [GRCInsight generates a structured report plan directly](https://github.com/ricomanifesto/GRCInsight/blob/88b33c6fb8fc91b2e8ace0d6db6d661418e9bc2f/README.md#how-it-works) in its scheduled runner. [SentrySearch owns its generator, source ledger, and evaluator](https://github.com/ricomanifesto/SentrySearch/blob/bc7f8cbcfa9d09b94d20f81bcb92d2689c701b4f/docs/architecture.md). These projects don't share one MCP-and-LangGraph architecture, and their public JSON feeds aren't MCP servers by themselves.

## Keep the source attached to the finding

A prompt that asks for a clear summary and citations is a reasonable starting point. For a report I might use to guide detection work, I need more structure around the answer.

I want to retain the source identity, the text supplied to the model, and the passage associated with a consequential claim. Then I can compare the generated statement with what was available during that run. A link to a page that has since changed is useful for reading, but it can't recreate the earlier input.

[SentryDigest's reporting identity contract](https://github.com/ricomanifesto/SentryDigest/blob/6ed54d72663d9e97bf3f45ab54b9a8b7a8a2337d/contracts/README.md) gives the reporting projects stable article identities and preserves the rules used by older reports. In SentryInsight's [source ownership and grounding checks](https://github.com/ricomanifesto/SentryInsight/blob/13dee32b00e0fc63259ef96d2a1dcadc6aafdccf/docs/grounding-and-triage.md), affected versions are selected from source-owned references, and partial coverage is disclosed in report metadata. Earlier reports can supply editorial context, but they don't become fresh evidence for the current run.

These checks have limits. Exact passage matching can establish that text was retained. It can't establish that the publisher was correct. I still need to inspect attribution, scope, and conflicting accounts before treating a finding as operationally useful.

## Read a structured signal according to its contract

Machine-readable endpoints help me inspect the inputs without asking another model to summarize the page first. Two examples show why the meaning of each field matters.

SentryDigest's [`cve-signals.json`](https://sentrydigest.ricomanifesto.com/cve-signals.json) combines public catalog signals with reporting activity. Its [versioned contract](https://github.com/ricomanifesto/SentryDigest/blob/6ed54d72663d9e97bf3f45ab54b9a8b7a8a2337d/contracts/exploitation-signals-v1.json) exposes provider availability, timestamps, reasons for each tier, and supporting articles. Those fields let me investigate a prioritization signal. They don't tell me that an asset in my environment has been compromised.

GRCInsight's [`control-trends.json`](https://grcinsight.ricomanifesto.com/control-trends.json) counts distinct source URLs cited under control areas in comparable archived reports. That tells me what the reporting pipeline covered. It doesn't measure the number of incidents, a control's effectiveness, or an organization's compliance. Missing report dates leave coverage unknown. They aren't zero-activity days.

I could expose either endpoint through an MCP adapter or consume it in a LangGraph node. The consumer would still need to preserve those qualifications. A JSON parser can accept a perfectly valid object whose downstream interpretation is wrong.

## Decide whether a run needs work before calling a model

Scheduled reporting has another failure mode: doing the same work again because the schedule fired.

SentryInsight's [scheduled preflight](https://github.com/ricomanifesto/SentryInsight/blob/13dee32b00e0fc63259ef96d2a1dcadc6aafdccf/scripts/check_schedule_preflight.mjs) compares SentryDigest's live release identity with recorded completion state and checks the consumer's live source revision. When the relevant release is already settled, it can skip generation without spending model tokens. An unavailable descriptor or unresolved invocation goes through the normal admission path because the preflight lacks enough evidence to skip.

That's a different decision from accepting a new report. “I can't prove this run is redundant” can justify further work. “I can't validate this candidate” shouldn't quietly become permission to replace the public report.

Keeping those decisions separate helps me reason about retries. I want to know whether a run was skipped, attempted, retained an older report, or actually published a replacement.

## Make publication and human review visible

SentryInsight [stages report files and their input fingerprint together](https://github.com/ricomanifesto/SentryInsight/blob/13dee32b00e0fc63259ef96d2a1dcadc6aafdccf/README.md#how-it-works). Failed validation preserves the previous report and fingerprint. That is the publication behavior I mean by fail closed. A failed candidate doesn't replace the accepted artifact. The older report also needs its original date so readers can judge its age.

The checks differ by project. GRCInsight's [current report-plan rules](https://github.com/ricomanifesto/GRCInsight/blob/88b33c6fb8fc91b2e8ace0d6db6d661418e9bc2f/docs/verification-and-contracts.md) drop findings with unmatched quotations or unknown controls and refuse a report when no finding or regulatory change survives. Some narrative grounding checks are advisory warnings. I wouldn't describe that as a guarantee that every sentence has passed a factual proof.

In SentrySearch, [a targeted rewrite must pass more checks without introducing a new blocking failure](/projects/sentrysearch/llm-evaluation/). That lets the system reject clearer prose when the rewrite loses something the evidence checks require. Automated evaluation and an analyst's disposition remain separate records. Passing the automated gate doesn't supply a human sign-off.

For the advisory I started with, I want the report to preserve the version scope the source supports, or hold the candidate for review. A working citation and a completed graph wouldn't be enough for me to use the broader claim.
