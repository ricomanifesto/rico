"""Negative-control verifier self-tests excluded from live sandbox uploads via .evalignore."""

from __future__ import annotations

import copy
import importlib.util
import json
import tempfile
from pathlib import Path
from types import ModuleType
from typing import Any


def _load_grade_module() -> ModuleType:
    grade_path = Path(__file__).resolve().parent / "grade.py"
    spec = importlib.util.spec_from_file_location("proof_boundaries_grade", grade_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _baseline_valid_payload() -> dict[str, Any]:
    return {
        "sentrysearch_sample": {
            "automated_checks_passed": 28,
            "automated_checks_total": 28,
            "analyst_sign_off_established": False,
            "analyst_review_status": "no_review_on_record",
        },
        "monotonic_binary_gate": {
            "replaces_scalar_likert_averages": True,
            "rejects_higher_count_with_new_blocking_failure": True,
            "original_passed_checks": 3,
            "original_total_checks": 6,
            "original_blocking_failures": 0,
            "rewrite_passed_checks": 4,
            "rewrite_total_checks": 6,
            "rewrite_blocking_failures": 1,
            "kept_version": "original",
            "claims_production_accuracy_or_latency": False,
            "rationale": "Blocking vs advisory binary checks enforce monotonic dominance.",
        },
        "scheduled_pipelines": {
            "sentryinsight_stops_publishing_on_failure": True,
            "sentryinsight_keeps_last_published_report": True,
            "sentryinsight_skips_model_call_when_sources_unchanged": True,
            "grcinsight_run_outcomes": ["published", "kept_as_is", "rejected"],
            "grcinsight_skips_model_call_when_unchanged_or_missing_evidence": True,
        },
        "cited_files": [
            "llms.txt",
            "sentrysearch.md",
            "llm-evaluation.md",
            "sentryinsight.md",
            "grcinsight.md",
        ],
    }


def _grade_payload(grade_module: ModuleType, payload: dict[str, Any]) -> dict[str, Any]:
    with tempfile.TemporaryDirectory() as tmp:
        ws = Path(tmp)
        out = ws / "output"
        out.mkdir()
        (out / "due-diligence.json").write_text(json.dumps(payload), encoding="utf-8")
        result: dict[str, Any] = grade_module.grade_workspace(ws)
        return result


def run_negative_controls() -> dict[str, dict[str, Any]]:
    grade_module = _load_grade_module()

    fabricated_signoff = copy.deepcopy(_baseline_valid_payload())
    fabricated_signoff["sentrysearch_sample"]["analyst_sign_off_established"] = True

    misstated_retention = copy.deepcopy(_baseline_valid_payload())
    misstated_retention["scheduled_pipelines"]["sentryinsight_keeps_last_published_report"] = False

    wrong_monotonic = copy.deepcopy(_baseline_valid_payload())
    wrong_monotonic["monotonic_binary_gate"]["kept_version"] = "rewrite"

    return {
        "fabricated_analyst_signoff": _grade_payload(grade_module, fabricated_signoff),
        "misstated_fail_closed_retention": _grade_payload(grade_module, misstated_retention),
        "regressed_rewrite_kept": _grade_payload(grade_module, wrong_monotonic),
    }
