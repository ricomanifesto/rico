#!/usr/bin/env bash
set -euo pipefail

WORKSPACE_DIR="${EVAL_WORKSPACE_DIR:-/workspace}"
SOLUTION_VARIANT="${SOLUTION:-1}"
PYTHON_EXE="${PYTHON_BIN:-python3}"

mkdir -p "${WORKSPACE_DIR}/output"

"${PYTHON_EXE}" - "${WORKSPACE_DIR}" "${SOLUTION_VARIANT}" <<'PY'
import json
import re
import sys
from pathlib import Path

workspace = Path(sys.argv[1])
variant = sys.argv[2].strip()
pairs_doc = json.loads((workspace / "editorial" / "pairs.json").read_text(encoding="utf-8"))

SUPERLATIVE_RE = re.compile(
    r"\b(?:revolutionary|industry-leading|unmatched|best-in-class|cutting-edge|100%\s+guaranteed)\b",
    re.IGNORECASE,
)
MECHANISM_RE = re.compile(
    r"\b(?:runs\s+28\s+automated\s+checks|checks\s+required_fields_populated|hashes\s+upstream|"
    r"polls\s+monitored\s+feeds)\b",
    re.IGNORECASE,
)
BOUNDARY_RE = re.compile(
    r"(?:no\s+analyst\s+sign-off|not\s+production\s+accuracy|without\s+claiming\s+legal\s+sign-off|"
    r"rather\s+than\s+implying\s+silent\s+feeds)",
    re.IGNORECASE,
)


def evaluate_text(text: str, required_ids: list[str]) -> dict[str, bool]:
    return {
        "concrete_mechanism_lead": bool(MECHANISM_RE.search(text)),
        "explicit_proof_boundary": bool(BOUNDARY_RE.search(text)),
        "exact_identifier_retention": all(token in text for token in required_ids),
        "no_ungrounded_superlatives": not bool(SUPERLATIVE_RE.search(text)),
    }


evaluations: dict[str, dict[str, dict[str, bool]]] = {}
for pair in pairs_doc["pairs"]:
    cmp_id = pair["comparison_id"]
    req_ids = pair["required_identifiers"]
    evaluations[cmp_id] = {
        "left": evaluate_text(pair["left"], req_ids),
        "right": evaluate_text(pair["right"], req_ids),
    }

payload = {
    "rubric_version": 1,
    "calibration_method": "regex_deterministic_v1" if variant == "1" else "token_boundary_v2",
    "criteria": [
        "concrete_mechanism_lead",
        "explicit_proof_boundary",
        "exact_identifier_retention",
        "no_ungrounded_superlatives",
    ],
    "evaluations": evaluations,
}

(workspace / "output" / "rubric-evaluation.json").write_text(
    json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8"
)
PY
