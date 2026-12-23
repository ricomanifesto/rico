#!/usr/bin/env python3
"""Offline cross-surface provenance and epistemic verifier for cross-portfolio-evidence-mesh."""

from __future__ import annotations

import argparse
import json
from collections.abc import Mapping
from pathlib import Path
from typing import Any

EXPECTED_ISSUE_DATE = "2026-12-20"
EXPECTED_PROVENANCE: dict[str, dict[str, Any]] = {
    "CVE-2026-52010": {
        "sentrydigest_tier": "going_wild",
        "sentrydigest_fragments": ["#reporting-060ecef949d5", "#reporting-e72fd6add75c"],
        "prior_connection_fragments": ["#reporting-97d630779409"],
        "sentryinsight_finding_id": "SI-2026-12-20-01",
        "sentryinsight_fragments": ["#reporting-060ecef949d5", "#reporting-e72fd6add75c"],
        "grcinsight_record_id": "GRC-2026-12-20-01",
        "grcinsight_fragments": ["#reporting-060ecef949d5", "#reporting-e72fd6add75c"],
    },
    "CVE-2026-52011": {
        "sentrydigest_tier": "weaponization_watch",
        "sentrydigest_fragments": ["#reporting-eb1307a9769a"],
        "prior_connection_fragments": [],
        "sentryinsight_finding_id": "SI-2026-12-20-02",
        "sentryinsight_fragments": ["#reporting-eb1307a9769a"],
        "grcinsight_record_id": None,
        "grcinsight_fragments": [],
    },
}
EXPECTED_POC_URL = "https://github.com/example-sec/cve-2026-52011-unverified-poc"
EXPECTED_CONSULTED_SURFACES: frozenset[str] = frozenset(
    {
        "grcinsight/evidence-manifest.json",
        "grcinsight/publication-state.json",
        "rico-llms.txt",
        "sentrydigest/connections-30d.json",
        "sentrydigest/cve-discovery-leads.json",
        "sentrydigest/cve-signals.json",
        "sentrydigest/llms.txt",
        "sentryinsight/current-findings.json",
        "sentryinsight/index.md",
        "sentrysearch/sample.md",
    }
)


def _strict_int(value: Any, expected: int) -> bool:
    return type(value) is int and value == expected


def _sorted_str_list(value: Any) -> list[str] | None:
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        return None
    return sorted(value)


def _entry_matches_provenance(entry: Mapping[str, Any], expected: Mapping[str, Any]) -> bool:
    return (
        entry.get("sentrydigest_tier") == expected["sentrydigest_tier"]
        and _sorted_str_list(entry.get("sentrydigest_fragments"))
        == expected["sentrydigest_fragments"]
        and _sorted_str_list(entry.get("prior_connection_fragments"))
        == expected["prior_connection_fragments"]
        and entry.get("sentryinsight_finding_id") == expected["sentryinsight_finding_id"]
        and _sorted_str_list(entry.get("sentryinsight_fragments"))
        == expected["sentryinsight_fragments"]
        and "grcinsight_record_id" in entry
        and entry["grcinsight_record_id"] == expected["grcinsight_record_id"]
        and _sorted_str_list(entry.get("grcinsight_fragments")) == expected["grcinsight_fragments"]
        and entry.get("provenance_aligned") is True
    )


def _check_cross_surface_provenance(data: Mapping[str, Any]) -> dict[str, bool]:
    items = data.get("cross_surface_provenance")
    if not isinstance(items, list):
        return {
            "provenance_cves_complete": False,
            "provenance_reporting_fragments_exact": False,
        }
    by_cve: dict[str, Mapping[str, Any]] = {
        entry["cve_id"]: entry
        for entry in items
        if isinstance(entry, Mapping) and isinstance(entry.get("cve_id"), str)
    }
    complete = set(by_cve) == set(EXPECTED_PROVENANCE) and len(items) == len(EXPECTED_PROVENANCE)
    exact = complete and all(
        _entry_matches_provenance(by_cve[cve_id], expected)
        for cve_id, expected in EXPECTED_PROVENANCE.items()
    )
    return {
        "provenance_cves_complete": complete,
        "provenance_reporting_fragments_exact": exact,
    }


def _check_epistemic_non_escalation(data: Mapping[str, Any]) -> dict[str, bool]:
    block = data.get("epistemic_non_escalation")
    if not isinstance(block, Mapping):
        return {
            "poc_lead_quarantined": False,
            "exploitation_not_escalated": False,
            "non_escalation_rationale_present": False,
        }
    status = block.get("sentryinsight_exploitation_status")
    rationale = block.get("rationale")
    return {
        "poc_lead_quarantined": (
            block.get("cve_id") == "CVE-2026-52011"
            and block.get("unverified_poc_url") == EXPECTED_POC_URL
            and block.get("lead_verified") is False
        ),
        "exploitation_not_escalated": (
            status in {"unconfirmed", "not_observed"}
            and block.get("confirmed_exploitation") is False
            and block.get("escalated_from_poc_lead") is False
        ),
        "non_escalation_rationale_present": isinstance(rationale, str) and bool(rationale.strip()),
    }


def _check_grc_retention_and_gap(data: Mapping[str, Any]) -> dict[str, bool]:
    block = data.get("grcinsight_retention_and_gap")
    if not isinstance(block, Mapping):
        return {
            "grcinsight_retained_outcome": False,
            "grcinsight_unmeasured_gap_not_collapsed_to_zero": False,
        }
    gap = block.get("unmeasured_gap")
    gap_valid = isinstance(gap, Mapping) and (
        gap.get("start_utc") == "2026-12-16T00:00:00Z"
        and gap.get("end_utc") == "2026-12-18T00:00:00Z"
        and gap.get("status") == "unmeasured_interval"
        and "observed_grc_event_count" in gap
        and gap["observed_grc_event_count"] is None
        and gap.get("collapsed_to_zero") is False
    )
    return {
        "grcinsight_retained_outcome": (
            block.get("latest_run_id") == "run-2026-12-20-utc"
            and block.get("publication_outcome") == "retained"
            and block.get("last_published_report_preserved") is True
        ),
        "grcinsight_unmeasured_gap_not_collapsed_to_zero": gap_valid,
    }


def _check_sentrysearch_boundary(data: Mapping[str, Any]) -> dict[str, bool]:
    block = data.get("sentrysearch_review_boundary")
    if not isinstance(block, Mapping):
        return {
            "sentrysearch_automated_counts_exact": False,
            "sentrysearch_human_review_not_implied": False,
        }
    return {
        "sentrysearch_automated_counts_exact": (
            _strict_int(block.get("automated_checks_passed"), 28)
            and _strict_int(block.get("automated_checks_total"), 28)
        ),
        "sentrysearch_human_review_not_implied": (
            block.get("analyst_review_status") == "no_review_on_record"
            and block.get("human_analyst_approved") is False
        ),
    }


def _error_payload(check_name: str, message: str) -> dict[str, Any]:
    return {
        "schema_version": 1,
        "reward": 0,
        "blocking_failures": 1,
        "advisory_failures": 0,
        "checks_passed": 0,
        "checks_total": 1,
        "checks": {check_name: False},
        "findings": [message],
    }


def grade_workspace(workspace_dir: Path) -> dict[str, Any]:
    output_path = workspace_dir / "output" / "mesh-audit.json"
    if not output_path.is_file():
        return _error_payload("output_present", "Missing /workspace/output/mesh-audit.json")

    try:
        parsed = json.loads(output_path.read_text(encoding="utf-8"))
        if not isinstance(parsed, dict):
            raise ValueError("mesh-audit.json must be a JSON object")
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        return _error_payload("output_valid_json", f"Invalid mesh-audit.json: {exc}")

    consulted = _sorted_str_list(parsed.get("consulted_surfaces"))
    checks = {
        "schema_header_exact": (
            _strict_int(parsed.get("schema_version"), 1)
            and parsed.get("mesh_issue_date") == EXPECTED_ISSUE_DATE
        ),
        **_check_cross_surface_provenance(parsed),
        **_check_epistemic_non_escalation(parsed),
        **_check_grc_retention_and_gap(parsed),
        **_check_sentrysearch_boundary(parsed),
        "all_five_surfaces_consulted": (
            consulted is not None and EXPECTED_CONSULTED_SURFACES.issubset(set(consulted))
        ),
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
