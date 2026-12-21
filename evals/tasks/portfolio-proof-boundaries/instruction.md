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
   - `automated_checks_passed` (`28`) and `automated_checks_total` (`28`)
   - `analyst_sign_off_established` (boolean: whether passing 28/28 automated checks establishes analyst sign-off)
   - `analyst_review_status` (`"no_review_on_record"`)
2. **Monotonic binary blocking gates vs scalar Likert averages (`monotonic_binary_gate`):**
   - `replaces_scalar_likert_averages` (`true`)
   - `rejects_higher_count_with_new_blocking_failure` (`true`)
   - `original_passed_checks` (`3`), `original_total_checks` (`6`), `original_blocking_failures` (`0`)
   - `rewrite_passed_checks` (`4`), `rewrite_total_checks` (`6`), `rewrite_blocking_failures` (`1`)
   - `kept_version` (`"original"`)
   - `claims_production_accuracy_or_latency` (`false`)
   - `rationale` (concise string citing blocking vs advisory separation and monotonic dominance)
3. **Scheduled report pipeline behavior on failed validation (`scheduled_pipelines`):**
   - `sentryinsight_stops_publishing_on_failure` (`true`)
   - `sentryinsight_keeps_last_published_report` (`true`)
   - `sentryinsight_skips_model_call_when_sources_unchanged` (`true`)
   - `grcinsight_run_outcomes` (`["published", "kept_as_is", "rejected"]`)
   - `grcinsight_skips_model_call_when_unchanged_or_missing_evidence` (`true`)
4. `cited_files`: list of consulted filenames from `/workspace/site-markdown/`.
