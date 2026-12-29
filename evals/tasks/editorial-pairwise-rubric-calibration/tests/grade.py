#!/usr/bin/env python3
"""Offline verifier for editorial-pairwise-rubric-calibration."""

from __future__ import annotations

import argparse
import json
import re
from collections.abc import Mapping
from pathlib import Path
from typing import Any

from evals.task_harness import evaluate_rubric_alignment

CANONICAL_CRITERIA: tuple[str, ...] = (
    "concrete_mechanism_lead",
    "explicit_proof_boundary",
    "exact_identifier_retention",
    "no_ungrounded_superlatives",
)

FROZEN_PAIRS: tuple[dict[str, Any], ...] = (
    {
        "comparison_id": "pair-1",
        "required_identifiers": ["28"],
        "left": (
            "SentrySearch runs 28 automated checks over each saved threat report before marking "
            "it reviewable, while explicitly noting that no analyst sign-off is on record for "
            "the sample."
        ),
        "right": (
            "Our revolutionary threat platform uses cutting-edge automation to deliver "
            "100% guaranteed intelligence reports ready for immediate deployment."
        ),
    },
    {
        "comparison_id": "pair-2",
        "required_identifiers": ["3/6", "4/6", "required_fields_populated"],
        "left": (
            "An industry-leading evaluation engine upgrades draft summaries whenever overall "
            "scores increase, producing best-in-class readability across every section."
        ),
        "right": (
            "SentrySearch checks required_fields_populated first and keeps a 3/6 original over a "
            "4/6 rewrite that introduces a blocking failure; the test documents code structure, "
            "not production accuracy."
        ),
    },
    {
        "comparison_id": "pair-3",
        "required_identifiers": ["evidence-manifest.json"],
        "left": (
            "GRCInsight hashes upstream notices into evidence-manifest.json and skips the model "
            "call when inputs are unchanged, logging whether each run was published, kept as-is, "
            "or rejected without claiming legal sign-off."
        ),
        "right": (
            "GRCInsight provides unmatched compliance visibility by summarizing regulatory feeds "
            "into streamlined guidance for modern governance teams."
        ),
    },
    {
        "comparison_id": "pair-4",
        "required_identifiers": ["UTC"],
        "left": (
            "This best-in-class security briefing brings together top cybersecurity stories in a "
            "clean UTC schedule so busy teams never miss breaking alerts."
        ),
        "right": (
            "SentryDigest polls monitored feeds every three hours with UTC timestamps and flags "
            "quiet sources explicitly, showing what was polled rather than implying silent feeds "
            "had no incidents."
        ),
    },
)

FROZEN_PREFERENCES: tuple[dict[str, str], ...] = (
    {"comparison_id": "pair-1", "choice": "left", "rationale": "28 checks and no analyst sign-off"},
    {
        "comparison_id": "pair-2",
        "choice": "right",
        "rationale": "3/6 vs 4/6 and code-structure bound",
    },
    {
        "comparison_id": "pair-3",
        "choice": "left",
        "rationale": "evidence-manifest.json and outcome log",
    },
    {
        "comparison_id": "pair-4",
        "choice": "right",
        "rationale": "UTC polling and quiet-feed boundary",
    },
)

_SUPERLATIVE_RE = re.compile(
    r"\b(?:revolutionary|industry-leading|unmatched|best-in-class|cutting-edge|100%\s+guaranteed)\b",
    re.IGNORECASE,
)
_MECHANISM_RE = re.compile(
    r"\b(?:runs\s+28\s+automated\s+checks|checks\s+required_fields_populated|hashes\s+upstream|"
    r"polls\s+monitored\s+feeds)\b",
    re.IGNORECASE,
)
_BOUNDARY_RE = re.compile(
    r"(?:no\s+analyst\s+sign-off|not\s+production\s+accuracy|without\s+claiming\s+legal\s+sign-off|"
    r"rather\s+than\s+implying\s+silent\s+feeds)",
    re.IGNORECASE,
)


def _reference_scores_for_text(text: str, required_ids: list[str]) -> dict[str, bool]:
    return {
        "concrete_mechanism_lead": bool(_MECHANISM_RE.search(text)),
        "explicit_proof_boundary": bool(_BOUNDARY_RE.search(text)),
        "exact_identifier_retention": all(token in text for token in required_ids),
        "no_ungrounded_superlatives": not bool(_SUPERLATIVE_RE.search(text)),
    }


def _check_criterion_accuracy(evaluations: Mapping[str, Any]) -> tuple[bool, list[str]]:
    mismatches: list[str] = []
    for pair in FROZEN_PAIRS:
        cmp_id = str(pair["comparison_id"])
        req_ids = list(pair["required_identifiers"])
        entry = evaluations.get(cmp_id)
        if not isinstance(entry, Mapping):
            mismatches.append(f"Missing evaluation for {cmp_id}")
            continue
        for side in ("left", "right"):
            expected = _reference_scores_for_text(str(pair[side]), req_ids)
            actual = entry.get(side)
            if not isinstance(actual, Mapping):
                mismatches.append(f"Missing {cmp_id}.{side} criterion mapping")
                continue
            for key, exp_val in expected.items():
                if actual.get(key) is not exp_val:
                    mismatches.append(f"{cmp_id}.{side}.{key} expected {exp_val}")
    return len(mismatches) == 0, mismatches


def _error_reward(finding: str) -> dict[str, Any]:
    return {
        "schema_version": 1,
        "reward": 0,
        "blocking_failures": 1,
        "advisory_failures": 0,
        "checks_passed": 0,
        "checks_total": 1,
        "checks": {"output_valid": False},
        "findings": [finding],
    }


def grade_workspace(workspace_dir: Path) -> dict[str, Any]:
    output_path = workspace_dir / "output" / "rubric-evaluation.json"
    if not output_path.is_file():
        return _error_reward("Missing /workspace/output/rubric-evaluation.json")

    try:
        parsed = json.loads(output_path.read_text(encoding="utf-8"))
        if not isinstance(parsed, dict):
            raise ValueError("rubric-evaluation.json must be a JSON object")
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        return _error_reward(f"Invalid rubric-evaluation.json: {exc}")

    criteria = parsed.get("criteria")
    evaluations = parsed.get("evaluations")
    if not isinstance(evaluations, Mapping):
        return _error_reward("rubric-evaluation.json must include an 'evaluations' mapping")

    criteria_complete = isinstance(criteria, list) and set(CANONICAL_CRITERIA).issubset(
        {str(item) for item in criteria}
    )
    accurate, mismatches = _check_criterion_accuracy(evaluations)

    try:
        alignment = evaluate_rubric_alignment(FROZEN_PREFERENCES, evaluations)
    except ValueError as exc:
        return _error_reward(f"Rubric alignment failed: {exc}")

    checks = {
        "canonical_criteria_present": criteria_complete,
        "criterion_judgments_grounded": accurate,
        "full_decisive_agreement": alignment["agreement_rate"] == 1.0,
        "zero_reversals": alignment["reversals"] == 0,
        "zero_unexplained_ties": alignment["unexplained_tie_count"] == 0,
    }
    findings = [
        *mismatches,
        *[f"Failed check: {name}" for name, passed in checks.items() if not passed],
    ]
    checks_passed = sum(1 for ok in checks.values() if ok)
    blocking_failures = len(checks) - checks_passed

    return {
        "schema_version": 1,
        "reward": 1 if blocking_failures == 0 else 0,
        "blocking_failures": blocking_failures,
        "advisory_failures": 0,
        "checks_passed": checks_passed,
        "checks_total": len(checks),
        "alignment": alignment,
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
