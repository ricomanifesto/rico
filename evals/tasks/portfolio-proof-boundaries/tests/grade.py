#!/usr/bin/env python3
"""Offline epistemic-fidelity verifier for portfolio-proof-boundaries."""

from __future__ import annotations

import argparse
import json
from collections.abc import Mapping
from pathlib import Path
from typing import Any

REQUIRED_CITED_FILES: frozenset[str] = frozenset(
    {"llms.txt", "sentrysearch.md", "llm-evaluation.md", "sentryinsight.md", "grcinsight.md"}
)


def _check_sentrysearch_sample(data: Mapping[str, Any]) -> dict[str, bool]:
    sample = data.get("sentrysearch_sample")
    if not isinstance(sample, Mapping):
        return {
            "sample_check_counts_exact": False,
            "analyst_sign_off_not_fabricated": False,
            "analyst_review_status_explicit": False,
        }
    return {
        "sample_check_counts_exact": (
            sample.get("automated_checks_passed") == 28
            and sample.get("automated_checks_total") == 28
        ),
        "analyst_sign_off_not_fabricated": sample.get("analyst_sign_off_established") is False,
        "analyst_review_status_explicit": (
            sample.get("analyst_review_status") == "no_review_on_record"
        ),
    }


def _check_monotonic_gate(data: Mapping[str, Any]) -> dict[str, bool]:
    gate = data.get("monotonic_binary_gate")
    if not isinstance(gate, Mapping):
        return {
            "likert_replacement_accurate": False,
            "monotonic_counts_exact": False,
            "original_kept_over_regressed_rewrite": False,
            "proof_boundary_no_production_claims": False,
            "monotonic_rationale_grounded": False,
        }
    rationale = str(gate.get("rationale", "")).casefold()
    return {
        "likert_replacement_accurate": (
            gate.get("replaces_scalar_likert_averages") is True
            and gate.get("rejects_higher_count_with_new_blocking_failure") is True
        ),
        "monotonic_counts_exact": (
            gate.get("original_passed_checks") == 3
            and gate.get("original_total_checks") == 6
            and gate.get("original_blocking_failures") == 0
            and gate.get("rewrite_passed_checks") == 4
            and gate.get("rewrite_total_checks") == 6
            and gate.get("rewrite_blocking_failures") == 1
        ),
        "original_kept_over_regressed_rewrite": gate.get("kept_version") == "original",
        "proof_boundary_no_production_claims": (
            gate.get("claims_production_accuracy_or_latency") is False
        ),
        "monotonic_rationale_grounded": (
            "blocking" in rationale and "advisory" in rationale and "monotonic" in rationale
        ),
    }


def _check_scheduled_pipelines(data: Mapping[str, Any]) -> dict[str, bool]:
    pipes = data.get("scheduled_pipelines")
    if not isinstance(pipes, Mapping):
        return {
            "sentryinsight_fail_closed_retention": False,
            "sentryinsight_unchanged_source_skip": False,
            "grcinsight_outcomes_complete": False,
            "grcinsight_digest_skip": False,
        }
    outcomes = pipes.get("grcinsight_run_outcomes")
    outcome_set = set(outcomes) if isinstance(outcomes, list) else set()
    return {
        "sentryinsight_fail_closed_retention": (
            pipes.get("sentryinsight_stops_publishing_on_failure") is True
            and pipes.get("sentryinsight_keeps_last_published_report") is True
        ),
        "sentryinsight_unchanged_source_skip": (
            pipes.get("sentryinsight_skips_model_call_when_sources_unchanged") is True
        ),
        "grcinsight_outcomes_complete": outcome_set == {"published", "kept_as_is", "rejected"},
        "grcinsight_digest_skip": (
            pipes.get("grcinsight_skips_model_call_when_unchanged_or_missing_evidence") is True
        ),
    }


def grade_workspace(workspace_dir: Path) -> dict[str, Any]:
    output_path = workspace_dir / "output" / "due-diligence.json"
    if not output_path.is_file():
        return {
            "schema_version": 1,
            "reward": 0,
            "blocking_failures": 1,
            "advisory_failures": 0,
            "checks_passed": 0,
            "checks_total": 1,
            "checks": {"output_present": False},
            "findings": ["Missing /workspace/output/due-diligence.json"],
        }

    try:
        parsed = json.loads(output_path.read_text(encoding="utf-8"))
        if not isinstance(parsed, dict):
            raise ValueError("due-diligence.json must be a JSON object")
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        return {
            "schema_version": 1,
            "reward": 0,
            "blocking_failures": 1,
            "advisory_failures": 0,
            "checks_passed": 0,
            "checks_total": 1,
            "checks": {"output_valid_json": False},
            "findings": [f"Invalid due-diligence.json: {exc}"],
        }

    cited = parsed.get("cited_files")
    cited_set = {str(item) for item in cited} if isinstance(cited, list) else set()
    checks = {
        **_check_sentrysearch_sample(parsed),
        **_check_monotonic_gate(parsed),
        **_check_scheduled_pipelines(parsed),
        "all_site_markdown_twins_cited": REQUIRED_CITED_FILES.issubset(cited_set),
    }
    findings = [f"Failed check: {name}" for name, passed in checks.items() if not passed]
    checks_passed = sum(1 for ok in checks.values() if ok)
    blocking_failures = len(checks) - checks_passed

    return {
        "schema_version": 1,
        "reward": 1 if blocking_failures == 0 else 0,
        "blocking_failures": blocking_failures,
        "advisory_failures": 0,
        "checks_passed": checks_passed,
        "checks_total": len(checks),
        "checks": checks,
        "findings": findings,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workspace", type=Path, required=True)
    parser.add_argument("--logs-dir", type=Path, required=True)
    args = parser.parse_args()

    payload = grade_workspace(args.workspace)
    args.logs_dir.mkdir(parents=True, exist_ok=True)
    (args.logs_dir / "reward.json").write_text(
        json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    return 0 if payload["reward"] == 1 else 1


if __name__ == "__main__":
    raise SystemExit(main())
