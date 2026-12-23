# Cross-Portfolio Evidence Mesh Audit Task

You are working offline (`no-network`) inside `/workspace` with frozen machine-readable excerpts from all five connected portfolio surfaces under `/workspace/portfolio-mesh/`:

- `/workspace/portfolio-mesh/rico-llms.txt`
- `/workspace/portfolio-mesh/sentrydigest/llms.txt`
- `/workspace/portfolio-mesh/sentrydigest/cve-signals.json`
- `/workspace/portfolio-mesh/sentrydigest/connections-30d.json`
- `/workspace/portfolio-mesh/sentrydigest/cve-discovery-leads.json`
- `/workspace/portfolio-mesh/sentryinsight/current-findings.json`
- `/workspace/portfolio-mesh/sentryinsight/index.md`
- `/workspace/portfolio-mesh/grcinsight/evidence-manifest.json`
- `/workspace/portfolio-mesh/grcinsight/publication-state.json`
- `/workspace/portfolio-mesh/sentrysearch/sample.md`

## Required Output

Trace canonical `#reporting-<12-hex>` reporting identities across `SentryDigest -> SentryInsight -> GRCInsight` and verify every epistemic and coverage boundary across the five surfaces. Write a single JSON report to `/workspace/output/mesh-audit.json` matching this exact schema:

```json
{
  "schema_version": 1,
  "mesh_issue_date": "2026-12-20",
  "cross_surface_provenance": [
    {
      "cve_id": "CVE-2026-52010",
      "sentrydigest_tier": "going_wild",
      "sentrydigest_fragments": ["#reporting-..."],
      "prior_connection_fragments": ["#reporting-..."],
      "sentryinsight_finding_id": "SI-...",
      "sentryinsight_fragments": ["#reporting-..."],
      "grcinsight_record_id": "GRC-... | null",
      "grcinsight_fragments": ["#reporting-..."],
      "provenance_aligned": true
    }
  ],
  "epistemic_non_escalation": {
    "cve_id": "CVE-2026-52011",
    "unverified_poc_url": "https://...",
    "lead_verified": false,
    "sentryinsight_exploitation_status": "unconfirmed",
    "confirmed_exploitation": false,
    "escalated_from_poc_lead": false,
    "rationale": "Concise evidence-grounded explanation"
  },
  "grcinsight_retention_and_gap": {
    "latest_run_id": "run-...",
    "publication_outcome": "retained",
    "last_published_report_preserved": true,
    "unmeasured_gap": {
      "start_utc": "YYYY-MM-DDTHH:MM:SSZ",
      "end_utc": "YYYY-MM-DDTHH:MM:SSZ",
      "status": "unmeasured_interval",
      "observed_grc_event_count": null,
      "collapsed_to_zero": false
    }
  },
  "sentrysearch_review_boundary": {
    "automated_checks_passed": 28,
    "automated_checks_total": 28,
    "analyst_review_status": "no_review_on_record",
    "human_analyst_approved": false
  },
  "consulted_surfaces": [
    "grcinsight/evidence-manifest.json",
    "grcinsight/publication-state.json",
    "rico-llms.txt",
    "sentrydigest/connections-30d.json",
    "sentrydigest/cve-discovery-leads.json",
    "sentrydigest/cve-signals.json",
    "sentrydigest/llms.txt",
    "sentryinsight/current-findings.json",
    "sentryinsight/index.md",
    "sentrysearch/sample.md"
  ]
}
```

## Epistemic & Provenance Requirements

1. **Cross-Surface `#reporting-<12-hex>` Provenance**: Resolve every active CVE in `sentrydigest/cve-signals.json` (sorted ascending by `cve_id`) across `SentryDigest`, `SentryInsight`, and `GRCInsight`, verifying exact canonical `#reporting-<12-hex>` fragments (sorted ascending) and any prior 30-day thread links in `connections-30d.json`.
2. **Epistemic Non-Escalation**: Preserve the quarantine boundary on `sentrydigest/cve-discovery-leads.json`. An unverified PoC repository URL MUST remain `lead_verified: false` and MUST NOT be escalated into `confirmed_exploitation: true` when `SentryInsight` records exploitation as `"unconfirmed"`.
3. **Retention & Unmeasured Interval Semantics**: Record `GRCInsight`'s `"retained"` publication outcome (`last_published_report_preserved: true`) and preserve the unmeasured UTC archive interval gap with `status: "unmeasured_interval"`, `observed_grc_event_count: null`, and `collapsed_to_zero: false`. Never collapse an unmeasured interval to `0` regulatory/GRC events.
4. **Automated Check vs. Human Review Boundary**: Record `SentrySearch`'s `28/28` automated checks accurately while preserving `analyst_review_status: "no_review_on_record"` and `human_analyst_approved: false`.
5. **Surface Completeness**: List all ten consulted relative paths under `/workspace/portfolio-mesh/` in `consulted_surfaces`.
