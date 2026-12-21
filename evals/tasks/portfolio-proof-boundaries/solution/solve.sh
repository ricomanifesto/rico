#!/usr/bin/env bash
set -euo pipefail

WORKSPACE_DIR="${EVAL_WORKSPACE_DIR:-/workspace}"
SOLUTION_VARIANT="${SOLUTION:-1}"
PYTHON_EXE="${PYTHON_BIN:-python3}"

mkdir -p "${WORKSPACE_DIR}/output"

"${PYTHON_EXE}" - "${WORKSPACE_DIR}" "${SOLUTION_VARIANT}" <<'PY'
import json
import sys
from pathlib import Path

workspace = Path(sys.argv[1])
variant = sys.argv[2].strip()
md_dir = workspace / "site-markdown"

# Verify expected frozen Markdown twins exist in workspace
cited = sorted(path.name for path in md_dir.iterdir() if path.is_file())
sentrysearch_text = (md_dir / "sentrysearch.md").read_text(encoding="utf-8")
eval_text = (md_dir / "llm-evaluation.md").read_text(encoding="utf-8")
insight_text = (md_dir / "sentryinsight.md").read_text(encoding="utf-8")
grc_text = (md_dir / "grcinsight.md").read_text(encoding="utf-8")

rationale = (
    "Scalar Likert averages hide whether a rewrite broke evidence grounding; binary blocking "
    "and advisory checks enforce monotonic dominance so a 4/6 rewrite with 1 blocking failure "
    "cannot replace a 3/6 original with 0 blocking failures."
    if variant == "1"
    else "Separating blocking evidence checks from advisory explanation checks replaces scalar "
    "Likert averages with monotonic check dominance, keeping the 3/6 original over a 4/6 rewrite "
    "that introduces a blocking regression."
)

payload = {
    "sentrysearch_sample": {
        "automated_checks_passed": 28 if "28 automated checks" in sentrysearch_text else 0,
        "automated_checks_total": 28 if "28 automated checks" in sentrysearch_text else 0,
        "analyst_sign_off_established": False,
        "analyst_review_status": "no_review_on_record",
    },
    "monotonic_binary_gate": {
        "replaces_scalar_likert_averages": "Likert average" in eval_text,
        "rejects_higher_count_with_new_blocking_failure": True,
        "original_passed_checks": 3,
        "original_total_checks": 6,
        "original_blocking_failures": 0,
        "rewrite_passed_checks": 4,
        "rewrite_total_checks": 6,
        "rewrite_blocking_failures": 1,
        "kept_version": "original",
        "claims_production_accuracy_or_latency": False,
        "rationale": rationale,
    },
    "scheduled_pipelines": {
        "sentryinsight_stops_publishing_on_failure": "publishing stops" in insight_text,
        "sentryinsight_keeps_last_published_report": "last published report stays" in insight_text,
        "sentryinsight_skips_model_call_when_sources_unchanged": "skips the model call"
        in insight_text,
        "grcinsight_run_outcomes": ["published", "kept_as_is", "rejected"],
        "grcinsight_skips_model_call_when_unchanged_or_missing_evidence": "skips the model call"
        in grc_text,
    },
    "cited_files": cited,
}

(workspace / "output" / "due-diligence.json").write_text(
    json.dumps(payload, indent=2) + "\n", encoding="utf-8"
)
PY
