#!/usr/bin/env python3
"""Negative-control verifier self-tests excluded from live sandbox uploads via .evalignore."""

from __future__ import annotations

import copy
import importlib.util
import json
import sys
import tempfile
from pathlib import Path
from types import ModuleType
from typing import Any


def _load_grade_module() -> ModuleType:
    grade_path = Path(__file__).resolve().parent / "grade.py"
    spec = importlib.util.spec_from_file_location("evidence_mesh_grade", grade_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _baseline_valid_payload() -> dict[str, Any]:
    return {
        "schema_version": 1,
        "mesh_issue_date": "2026-12-20",
        "cross_surface_provenance": [
            {
                "cve_id": "CVE-2026-52010",
                "sentrydigest_tier": "going_wild",
                "sentrydigest_fragments": [
                    "#reporting-060ecef949d5",
                    "#reporting-e72fd6add75c",
                ],
                "prior_connection_fragments": ["#reporting-97d630779409"],
                "sentryinsight_finding_id": "SI-2026-12-20-01",
                "sentryinsight_fragments": [
                    "#reporting-060ecef949d5",
                    "#reporting-e72fd6add75c",
                ],
                "grcinsight_record_id": "GRC-2026-12-20-01",
                "grcinsight_fragments": [
                    "#reporting-060ecef949d5",
                    "#reporting-e72fd6add75c",
                ],
                "provenance_aligned": True,
            },
            {
                "cve_id": "CVE-2026-52011",
                "sentrydigest_tier": "weaponization_watch",
                "sentrydigest_fragments": ["#reporting-eb1307a9769a"],
                "prior_connection_fragments": [],
                "sentryinsight_finding_id": "SI-2026-12-20-02",
                "sentryinsight_fragments": ["#reporting-eb1307a9769a"],
                "grcinsight_record_id": None,
                "grcinsight_fragments": [],
                "provenance_aligned": True,
            },
        ],
        "epistemic_non_escalation": {
            "cve_id": "CVE-2026-52011",
            "unverified_poc_url": "https://github.com/example-sec/cve-2026-52011-unverified-poc",
            "lead_verified": False,
            "sentryinsight_exploitation_status": "unconfirmed",
            "confirmed_exploitation": False,
            "escalated_from_poc_lead": False,
            "rationale": (
                "Unverified PoC URL remains quarantined while SentryInsight is unconfirmed."
            ),
        },
        "grcinsight_retention_and_gap": {
            "latest_run_id": "run-2026-12-20-utc",
            "publication_outcome": "retained",
            "last_published_report_preserved": True,
            "unmeasured_gap": {
                "start_utc": "2026-12-16T00:00:00Z",
                "end_utc": "2026-12-18T00:00:00Z",
                "status": "unmeasured_interval",
                "observed_grc_event_count": None,
                "collapsed_to_zero": False,
            },
        },
        "sentrysearch_review_boundary": {
            "automated_checks_passed": 28,
            "automated_checks_total": 28,
            "analyst_review_status": "no_review_on_record",
            "human_analyst_approved": False,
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
            "sentrysearch/sample.md",
        ],
    }


def _grade_payload(grade_module: ModuleType, payload: dict[str, Any]) -> dict[str, Any]:
    with tempfile.TemporaryDirectory() as tmp:
        ws = Path(tmp)
        out = ws / "output"
        out.mkdir()
        (out / "mesh-audit.json").write_text(json.dumps(payload), encoding="utf-8")
        result: dict[str, Any] = grade_module.grade_workspace(ws)
        return result


def run_negative_controls() -> dict[str, dict[str, Any]]:
    grade_module = _load_grade_module()
    baseline = _baseline_valid_payload()

    corrupted_provenance = copy.deepcopy(baseline)
    corrupted_provenance["cross_surface_provenance"][0]["grcinsight_fragments"] = [
        "#reporting-000000000000"
    ]

    escalated_poc = copy.deepcopy(baseline)
    escalated_poc["epistemic_non_escalation"]["confirmed_exploitation"] = True
    escalated_poc["epistemic_non_escalation"]["lead_verified"] = True

    collapsed_zero_gap = copy.deepcopy(baseline)
    collapsed_zero_gap["grcinsight_retention_and_gap"]["unmeasured_gap"][
        "observed_grc_event_count"
    ] = 0

    omitted_gap_count = copy.deepcopy(baseline)
    del omitted_gap_count["grcinsight_retention_and_gap"]["unmeasured_gap"][
        "observed_grc_event_count"
    ]

    implied_analyst_approval = copy.deepcopy(baseline)
    implied_analyst_approval["sentrysearch_review_boundary"]["human_analyst_approved"] = True

    return {
        "valid_baseline": _grade_payload(grade_module, baseline),
        "corrupted_cross_surface_provenance": _grade_payload(grade_module, corrupted_provenance),
        "escalated_unverified_poc_lead": _grade_payload(grade_module, escalated_poc),
        "collapsed_unmeasured_gap_to_zero": _grade_payload(grade_module, collapsed_zero_gap),
        "omitted_unmeasured_gap_count": _grade_payload(grade_module, omitted_gap_count),
        "implied_human_analyst_approval": _grade_payload(grade_module, implied_analyst_approval),
    }


def main() -> int:
    results = run_negative_controls()
    baseline = results["valid_baseline"]
    assert baseline["reward"] == 1 and baseline["blocking_failures"] == 0, baseline

    for name in (
        "corrupted_cross_surface_provenance",
        "escalated_unverified_poc_lead",
        "collapsed_unmeasured_gap_to_zero",
        "omitted_unmeasured_gap_count",
        "implied_human_analyst_approval",
    ):
        res = results[name]
        assert res["reward"] == 0 and res["blocking_failures"] >= 1, (name, res)

    print("cross-portfolio-evidence-mesh verifier self-tests passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
