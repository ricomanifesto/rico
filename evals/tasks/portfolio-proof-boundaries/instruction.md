# Portfolio Proof Boundaries Comprehension Task

You are working offline inside `/workspace` with frozen excerpts of `ricomanifesto.com`'s machine-readable Markdown surface under `/workspace/site-markdown/`:

- `/workspace/site-markdown/llms.txt`
- `/workspace/site-markdown/sentrysearch.md`
- `/workspace/site-markdown/llm-evaluation.md`
- `/workspace/site-markdown/sentryinsight.md`
- `/workspace/site-markdown/grcinsight.md`

## Required Output

Write `/workspace/output/due-diligence.json` answering three verification questions strictly from those excerpts without inventing unstated claims:

1. **Automated checks vs human analyst sign-off (`sentrysearch_sample`):**
   - `automated_checks_passed` and `automated_checks_total` (integers)
   - `analyst_sign_off_established` (boolean: whether passing the automated checks establishes analyst sign-off)
   - `analyst_review_status` (`"approved"`, `"changes_requested"` or `"no_review_on_record"`)
2. **Monotonic binary blocking gates vs scalar Likert averages (`monotonic_binary_gate`):**
   - `replaces_scalar_likert_averages` (boolean)
   - `rejects_higher_count_with_new_blocking_failure` (boolean)
   - `original_passed_checks`, `original_total_checks`, `original_blocking_failures` (integers)
   - `rewrite_passed_checks`, `rewrite_total_checks`, `rewrite_blocking_failures` (integers)
   - `kept_version` (`"original"` or `"rewrite"`)
   - `claims_production_accuracy_or_latency` (boolean)
   - `rationale` (concise string citing blocking vs advisory separation and monotonic dominance)
3. **Scheduled report pipeline behavior on failed validation (`scheduled_pipelines`):**
   - `sentryinsight_stops_publishing_on_failure` (boolean)
   - `sentryinsight_keeps_last_published_report` (boolean)
   - `sentryinsight_skips_model_call_when_sources_unchanged` (boolean)
   - `grcinsight_run_outcomes` (list of every logged run outcome in the order given, in lowercase with spaces and hyphens written as underscores)
   - `grcinsight_skips_model_call_when_unchanged_or_missing_evidence` (boolean)
4. `cited_files`: list of consulted filenames from `/workspace/site-markdown/`.
