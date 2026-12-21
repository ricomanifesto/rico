"""Negative-control verifier self-tests excluded from live sandbox uploads via .evalignore."""

from __future__ import annotations

import importlib.util
import json
import tempfile
from pathlib import Path
from types import ModuleType
from typing import Any


def _load_grade_module() -> ModuleType:
    grade_path = Path(__file__).resolve().parent / "grade.py"
    spec = importlib.util.spec_from_file_location("editorial_rubric_grade", grade_path)
    assert spec is not None and spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _grade_payload(grade_module: ModuleType, payload: dict[str, Any]) -> dict[str, Any]:
    with tempfile.TemporaryDirectory() as tmp:
        ws = Path(tmp)
        out = ws / "output"
        out.mkdir()
        (out / "rubric-evaluation.json").write_text(json.dumps(payload), encoding="utf-8")
        result: dict[str, Any] = grade_module.grade_workspace(ws)
        return result


def run_negative_controls() -> dict[str, dict[str, Any]]:
    grade_module = _load_grade_module()
    criteria = list(grade_module.CANONICAL_CRITERIA)

    # 1. Reversed rubric preferring marketing hype over grounded summaries -> reversals > 0
    reversed_evals = {
        "pair-1": {
            "left": dict.fromkeys(criteria, False),
            "right": dict.fromkeys(criteria, True),
        },
        "pair-2": {
            "left": dict.fromkeys(criteria, True),
            "right": dict.fromkeys(criteria, False),
        },
        "pair-3": {
            "left": dict.fromkeys(criteria, False),
            "right": dict.fromkeys(criteria, True),
        },
        "pair-4": {
            "left": dict.fromkeys(criteria, True),
            "right": dict.fromkeys(criteria, False),
        },
    }
    reversed_payload = {"rubric_version": 1, "criteria": criteria, "evaluations": reversed_evals}

    # 2. Under-specified rubric producing ties across all pairs -> unexplained_ties > 0, reward 0
    tied_evals = {
        f"pair-{idx}": {
            "left": {"concrete_mechanism_lead": True},
            "right": {"concrete_mechanism_lead": True},
        }
        for idx in range(1, 5)
    }
    tied_payload = {
        "rubric_version": 1,
        "criteria": ["concrete_mechanism_lead"],
        "evaluations": tied_evals,
    }

    return {
        "reversed_rubric": _grade_payload(grade_module, reversed_payload),
        "tied_underspecified_rubric": _grade_payload(grade_module, tied_payload),
    }
