"""Unit tests for the first-party agentic evaluation harness and rico task packages."""

from __future__ import annotations

import fcntl
import hashlib
import importlib.util
import io
import json
import os
import re
import resource
import shutil
import signal
import stat
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import tomllib
import unittest
from collections.abc import Callable, Iterator, Mapping
from contextlib import contextmanager
from pathlib import Path
from types import ModuleType
from typing import Any
from unittest import mock

from evals.task_harness import (
    _contains_excluded_marker,
    _load_boundary_policy,
    classify_trial_error,
    compare_assembly_ablation,
    compute_assembly_fingerprint,
    compute_verifier_sha256,
    evaluate_rubric_alignment,
    extract_sanitized_tar,
    lint_task,
    prepare_pairwise_comparison,
    record_pairwise_preference,
    regrade_trial,
    run_oracle_trial,
    summarize_trials,
    transfer_sanitized_artifacts,
)
from evals.task_harness import main as harness_main

REPO_ROOT = Path(__file__).resolve().parents[1]
TASKS_ROOT = REPO_ROOT / "evals" / "tasks"
PROOF_TASK = TASKS_ROOT / "portfolio-proof-boundaries"
EDITORIAL_TASK = TASKS_ROOT / "editorial-pairwise-rubric-calibration"
EVIDENCE_MESH_TASK = TASKS_ROOT / "cross-portfolio-evidence-mesh"
CONTRACT_PATH = REPO_ROOT / "contracts" / "portfolio-primitives-v1.json"
MARKER_CASES_PATH = REPO_ROOT / "tests" / "fixtures" / "content-marker-cases.json"


def _load_module(path: Path, name: str) -> ModuleType:
    previous = sys.dont_write_bytecode
    sys.dont_write_bytecode = True
    try:
        spec = importlib.util.spec_from_file_location(name, path)
        assert spec is not None and spec.loader is not None
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module
    finally:
        sys.dont_write_bytecode = previous


def _create_two_step_task(root: Path, *, strategy: str = "mean") -> Path:
    """Build a task whose first step must pass before the second may run."""
    task = root / "two-step-task"
    shutil.copytree(PROOF_TASK, task)
    (task / "task.toml").write_text(
        f"""
schema_version = 1
artifacts = ["output/step.txt"]
multi_step_reward_strategy = "{strategy}"

[metadata]
id = "two-step-task"

[metadata.lint]
strict_public_boundary = true

[agent]
user = "agent"
network_mode = "no-network"

[verifier]
environment_mode = "separate"
network_mode = "no-network"

[[steps]]
id = "first"
min_reward = 1

[[steps]]
id = "second"
""".strip()
        + "\n",
        encoding="utf-8",
    )
    for step_id in ("first", "second"):
        (task / "steps" / step_id).mkdir(parents=True)
        (task / "steps" / step_id / "instruction.md").write_text("Write a file.\n", "utf-8")
    (task / "solution" / "solve.sh").write_text(
        'mkdir -p "$EVAL_WORKSPACE_DIR/output"\n'
        'echo "$EVAL_STEP_ID" > "$EVAL_WORKSPACE_DIR/output/step.txt"\n',
        encoding="utf-8",
    )
    _set_failing_step(task, None)
    return task


def _set_failing_step(task: Path, step_id: str | None) -> None:
    (task / "tests" / "test.sh").write_text(
        f'if [ "$EVAL_STEP_ID" = "{step_id}" ]; then reward=0; else reward=1; fi\n'
        'printf \'{"schema_version": 1, "reward": %d, "blocking_failures": %d}\' '
        '"$reward" "$((1 - reward))" > "$EVAL_VERIFIER_LOGS_DIR/reward.json"\n',
        encoding="utf-8",
    )


def _create_one_step_task(root: Path) -> Path:
    """Build a small task whose solution writes one file and whose grader passes it."""
    task = root / "one-step-task"
    shutil.copytree(PROOF_TASK, task)
    (task / "solution" / "solve.sh").write_text(
        'mkdir -p "$EVAL_WORKSPACE_DIR/output"\n'
        'echo "{}" > "$EVAL_WORKSPACE_DIR/output/due-diligence.json"\n',
        encoding="utf-8",
    )
    _set_reward(task, {"schema_version": 1, "reward": 1, "blocking_failures": 0})
    return task


def _set_reward(task: Path, reward: Mapping[str, Any], *, before: str = "") -> None:
    (task / "tests" / "test.sh").write_text(
        f"{before}\ncat > \"$EVAL_VERIFIER_LOGS_DIR/reward.json\" <<'JSON'\n"
        f"{json.dumps(reward)}\nJSON\n",
        encoding="utf-8",
    )


def _edit_record(path: Path, changes: Mapping[str, Any]) -> None:
    record = json.loads(path.read_text(encoding="utf-8"))
    path.write_text(json.dumps({**record, **changes}), encoding="utf-8")


@contextmanager
def _file_size_limit(size: int) -> Iterator[None]:
    """Make the system cut off any file write in this process at the given size."""
    soft, hard = resource.getrlimit(resource.RLIMIT_FSIZE)
    resource.setrlimit(resource.RLIMIT_FSIZE, (size, hard))
    try:
        yield
    finally:
        resource.setrlimit(resource.RLIMIT_FSIZE, (soft, hard))


def _is_running(pid: int) -> bool:
    listed = subprocess.run(
        ["ps", "-o", "stat=", "-p", str(pid)], capture_output=True, text=True, check=False
    )
    return bool(listed.stdout.strip()) and not listed.stdout.strip().startswith("Z")


def _wait_for(condition: Callable[[], bool], *, seconds: float = 20.0) -> bool:
    deadline = time.monotonic() + seconds
    while not condition():
        if time.monotonic() > deadline:
            return False
        time.sleep(0.05)
    return True


def _grade_answer(task: Path, answer: str | None) -> dict[str, Any]:
    """Grade one raw answer, or the untouched workspace when there is none."""
    grader = _load_module(task / "tests" / "grade.py", f"grade_{task.name.replace('-', '_')}")
    config = tomllib.loads((task / "task.toml").read_text(encoding="utf-8"))
    with tempfile.TemporaryDirectory() as tmp:
        workspace = Path(tmp) / "workspace"
        shutil.copytree(task / "environment", workspace)
        if answer is not None:
            output = workspace / config["artifacts"][0]
            output.parent.mkdir(exist_ok=True)
            output.write_text(answer, encoding="utf-8")
        graded: dict[str, Any] = grader.grade_workspace(workspace)
        return graded


def _passed_checks(graded: Mapping[str, Any]) -> set[str]:
    return {name for name, passed in graded["checks"].items() if passed}


def _exit_code(process: subprocess.Popen[Any], *, seconds: float = 60.0) -> int:
    """Wait for a process to end, or end it so that a stuck one cannot hold up the run."""
    try:
        return process.wait(timeout=seconds)
    except subprocess.TimeoutExpired:
        process.kill()
        process.wait()
        raise


def _use_default_signals() -> None:
    for signum in (signal.SIGHUP, signal.SIGINT, signal.SIGTERM):
        signal.signal(signum, signal.SIG_DFL)


# The inputs a prompt has to list, its fixed header and the free text have no hidden answer.
_OPEN_FIELDS = frozenset({"schema_version", "cited_files", "consulted_surfaces", "rationale"})
_OPTION = r"[`\"]*(?:true|false|null|integer|GRC-\.\.\.|(?<=[`\"])\w+(?=[`\"]))[`\"]*"
_CHOICE_RE = re.compile(rf"{_OPTION}(?:, {_OPTION})*(?: \| |,? or ){_OPTION}")
_NUMBER_WORDS = ("zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine")


def _answer_values(answer: Any, field: str = "") -> Iterator[tuple[str, Any]]:
    """List every single value in an answer with the name of the field that holds it."""
    if isinstance(answer, dict):
        for name, value in answer.items():
            yield from _answer_values(value, name)
    elif isinstance(answer, list):
        for value in answer:
            yield from _answer_values(value, field)
    elif field not in _OPEN_FIELDS:
        yield field, answer


def _drop_choice(match: re.Match[str]) -> str:
    options = set(re.findall(r"[\w.-]+", match[0])) - {"or"}
    return "a choice" if len(options) > 1 else match[0]


def _stated_answers(prompt: str, answer: Any) -> set[str]:
    """Name each field whose value the prompt gives away.

    A telling value must not appear at all. A plain one, such as true or 3, must not appear in a
    line or sentence that names the field, not even to rule it out. A choice of at least two
    values gives nothing away.
    """
    text = _CHOICE_RE.sub(_drop_choice, re.sub(r"(?m)^\s*\d+\. ", "", prompt))
    sentences = re.split(r"\n|(?<=[.;!?])\s", text)
    stated = set()
    for field, value in _answer_values(answer):
        if isinstance(value, bool):
            plain = r"true|false|yes|no"
        elif value is None:
            plain = r"null|none|\d+"
        elif isinstance(value, int) and value < 10:
            plain = rf"\d+|{'|'.join(_NUMBER_WORDS)}"
        else:
            if re.search(rf"(?<![\w-]){re.escape(str(value))}(?![\w-])", text, re.IGNORECASE):
                stated.add(field)
            continue
        named = [sentence for sentence in sentences if re.search(rf"\b{field}\b", sentence)]
        if any(re.search(rf"\b(?:{plain})\b", sentence, re.IGNORECASE) for sentence in named):
            stated.add(field)
    return stated


class TaskEvalHarnessTests(unittest.TestCase):
    def test_all_task_packages_pass_static_lint(self) -> None:
        for task_dir in (PROOF_TASK, EDITORIAL_TASK, EVIDENCE_MESH_TASK):
            report = lint_task(task_dir)
            self.assertTrue(report["passed"], report["errors"])
            self.assertEqual(report["errors"], [])

    def test_lint_rejects_isolation_pinning_route_and_boundary_violations(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            broken = Path(tmp) / "broken-task"
            shutil.copytree(PROOF_TASK, broken)
            (broken / "task.toml").write_text(
                """
schema_version = 1
artifacts = ["output/due-diligence.json", "output", "/logs/agent/trace.json"]

[metadata]
id = "broken-task"
route = "openrouter/model@preset/fast"

[metadata.lint]
strict_public_boundary = true

[agent]
user = "root"

[verifier]
environment_mode = "shared"
network_mode = "host"
""".strip()
                + "\n",
                encoding="utf-8",
            )
            (broken / "environment" / "Dockerfile").write_text(
                "FROM python:3.11-slim\nCOPY solution/ /solution/\nUSER root\n",
                encoding="utf-8",
            )
            (broken / "environment" / ".evalignore").write_text("*.tmp\n", encoding="utf-8")
            (broken / "instruction.md").write_text("[Virtual Event] Promo\n", encoding="utf-8")

            report = lint_task(
                broken, contract_path=REPO_ROOT / "contracts" / "portfolio-primitives-v1.json"
            )
            self.assertFalse(report["passed"])
            joined = "\n".join(report["errors"])
            self.assertIn("[agent].user must not be root", joined)
            self.assertIn("@preset/", joined)
            self.assertIn("must be pinned with @sha256", joined)
            self.assertIn("must not include tests/ or solution/", joined)
            self.assertIn("overlapping artifacts", joined)
            self.assertIn("/logs/agent", joined)
            self.assertIn(".evalignore is restricted", joined)
            self.assertIn("excluded content marker", joined)

    def test_boundary_markers_match_the_shared_cases(self) -> None:
        patterns = _load_boundary_policy(PROOF_TASK, CONTRACT_PATH)[3]
        contract = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
        contract_cases = contract["public_artifact_boundary"]["content_marker_cases"]
        shared_cases = json.loads(MARKER_CASES_PATH.read_text(encoding="utf-8"))
        for cases in (contract_cases, shared_cases):
            self.assertEqual({case["excluded"] for case in cases}, {True, False})
            for case in cases:
                with self.subTest(case=case.get("id", case.get("name"))):
                    self.assertEqual(
                        _contains_excluded_marker(case["input"], patterns), case["excluded"]
                    )

    def test_default_boundary_policy_matches_the_contract(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            default = _load_boundary_policy(PROOF_TASK, Path(tmp) / "missing.json")
        self.assertEqual(default, _load_boundary_policy(PROOF_TASK, CONTRACT_PATH))

    def test_artifact_transfer_sanitizes_escaping_symlinks_fifos_and_setuid(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            src_ws = tmp_path / "agent-ws"
            dst_ws = tmp_path / "verifier-ws"
            (src_ws / "output").mkdir(parents=True)

            safe_file = src_ws / "output" / "due-diligence.json"
            safe_file.write_text('{"ok": true}\n', encoding="utf-8")
            os.chmod(safe_file, 0o4755)

            outside = tmp_path / "host-secret.txt"
            outside.write_text("secret", encoding="utf-8")
            os.symlink(outside, src_ws / "output" / "escape.link")
            os.mkfifo(src_ws / "output" / "pipe.fifo")

            transfer = transfer_sanitized_artifacts(src_ws, dst_ws, ["output"])
            self.assertEqual(
                [item["path"] for item in transfer["transferred_files"]],
                ["output/due-diligence.json"],
            )
            dropped = {item["path"]: item["reason"] for item in transfer["dropped_entries"]}
            self.assertEqual(dropped["output/escape.link"], "symlink_escapes_root")
            self.assertEqual(dropped["output/pipe.fifo"], "special_file")
            mode = os.stat(dst_ws / "output" / "due-diligence.json").st_mode
            self.assertEqual(mode & (stat.S_ISUID | stat.S_ISGID), 0)

            crafted = tmp_path / "crafted.tar"
            with tarfile.open(crafted, "w") as tf:
                reg = tarfile.TarInfo("output/clean.json")
                raw = b'{"ok": true}\n'
                reg.size = len(raw)
                reg.mode = 0o6755
                tf.addfile(reg, io.BytesIO(raw))
                sym = tarfile.TarInfo("output/bad.link")
                sym.type = tarfile.SYMTYPE
                sym.linkname = "../../../../etc/passwd"
                tf.addfile(sym)
                fifo = tarfile.TarInfo("output/bad.fifo")
                fifo.type = tarfile.FIFOTYPE
                tf.addfile(fifo)

            extracted = extract_sanitized_tar(crafted, tmp_path / "tar-out")
            self.assertEqual(
                [item["path"] for item in extracted["transferred_files"]], ["output/clean.json"]
            )
            self.assertEqual(
                {item["reason"] for item in extracted["dropped_entries"]},
                {"symlink_escapes_root", "special_file"},
            )

    def test_proof_boundaries_oracle_regrade_and_evalignore(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            for variant in ("1", "2"):
                trial_dir = tmp_path / f"proof-{variant}"
                result = run_oracle_trial(PROOF_TASK, trial_dir, solution_variant=variant)
                self.assertEqual(result["reward"], 1)
                self.assertEqual(result["blocking_failures"], 0)
                self.assertEqual(len(result["verifier_sha256"]), 64)
                self.assertTrue((trial_dir / "artifacts" / "manifest.json").is_file())

                task_copy = tmp_path / f"proof-copy-{variant}"
                shutil.copytree(PROOF_TASK, task_copy)
                (task_copy / "solution" / "solve.sh").write_text(
                    "#!/usr/bin/env bash\nexit 99\n", encoding="utf-8"
                )
                (task_copy / "tests" / "selftest_grader.py").write_text(
                    "# edited\n", encoding="utf-8"
                )
                self.assertEqual(compute_verifier_sha256(task_copy), result["verifier_sha256"])

                regraded = regrade_trial(
                    task_copy, trial_dir, output_dir=tmp_path / f"regrade-{variant}"
                )
                self.assertEqual(regraded["mode"], "regrade")
                self.assertEqual(regraded["reward"], 1)
                self.assertEqual(regraded["blocking_failures"], 0)

    def test_regrade_keeps_the_steps_an_early_stop_never_ran(self) -> None:
        for strategy, regraded_reward in (("mean", 0.5), ("final", 0.0)):
            with self.subTest(strategy=strategy), tempfile.TemporaryDirectory() as tmp:
                task = _create_two_step_task(Path(tmp), strategy=strategy)
                trial_dir = Path(tmp) / "trial"
                _set_failing_step(task, "first")
                stopped = run_oracle_trial(task, trial_dir)
                self.assertTrue(stopped["stopped_early"])
                self.assertEqual([step["step_id"] for step in stopped["steps"]], ["first"])
                self.assertEqual(stopped["reward"], 0.0)

                # A corrected grader now passes step one. Step two still never ran.
                _set_failing_step(task, None)
                regraded = regrade_trial(task, trial_dir)
                self.assertTrue(regraded["stopped_early"])
                self.assertEqual(regraded["reward"], regraded_reward)
                self.assertEqual(harness_main(["regrade", str(task), str(trial_dir)]), 1)

    def test_regrade_scores_a_complete_trial_and_applies_the_step_minimum(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_two_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            complete = run_oracle_trial(task, trial_dir)
            self.assertFalse(complete["stopped_early"])
            self.assertEqual(complete["reward"], 1.0)

            regraded = regrade_trial(task, trial_dir)
            self.assertFalse(regraded["stopped_early"])
            self.assertEqual(regraded["reward"], 1.0)

            # A stricter grader fails step one, so step two no longer counts.
            _set_failing_step(task, "first")
            stricter = regrade_trial(task, trial_dir)
            self.assertTrue(stricter["stopped_early"])
            self.assertEqual([step["step_id"] for step in stricter["steps"]], ["first"])
            self.assertEqual(stricter["reward"], 0.0)

    def test_regrade_rejects_a_trial_whose_steps_differ_from_the_task(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_two_step_task(Path(tmp))
            config = (task / "task.toml").read_text(encoding="utf-8")
            trial_dir = Path(tmp) / "trial"
            single_dir = Path(tmp) / "single"
            run_oracle_trial(task, trial_dir)
            run_oracle_trial(PROOF_TASK, single_dir)
            for change, changed_config in (
                ("renamed", config.replace('"second"', '"renamed"')),
                ("added", config + '\n[[steps]]\nid = "third"\n'),
                ("removed", config.split("[[steps]]")[0]),
            ):
                with self.subTest(change=change):
                    (task / "task.toml").write_text(changed_config, encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, "do not match the declared steps"):
                        regrade_trial(task, trial_dir)

            # The task still declares no steps here, and now the trial saved none either.
            manifest_path = trial_dir / "artifacts" / "manifest.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest_path.write_text(json.dumps({**manifest, "steps": []}), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "do not match the declared steps"):
                regrade_trial(task, trial_dir)

            (task / "task.toml").write_text(config, encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "does not match the declared steps"):
                regrade_trial(task, single_dir)

    def test_blind_comparison_rejects_a_trial_that_stopped_early(self) -> None:
        complete = {"reward_valid": True, "blocking_failures": 0, "stopped_early": False}
        packet = prepare_pairwise_comparison(complete, complete, seed="seed")
        self.assertEqual(set(packet["blinding_key"]), {"left", "right"})
        with self.assertRaisesRegex(ValueError, "complete trials"):
            prepare_pairwise_comparison(complete, {**complete, "stopped_early": True}, seed="seed")

    def test_regrade_rejects_changed_or_missing_saved_artifacts(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            two_step = _create_two_step_task(tmp_path)
            for task, saved in (
                (PROOF_TASK, "artifacts/output/due-diligence.json"),
                (two_step, "artifacts/steps/second/output/step.txt"),
            ):
                with self.subTest(task=task.name):
                    trial_dir = tmp_path / f"trial-{task.name}"
                    run_oracle_trial(task, trial_dir)
                    artifact = trial_dir / saved
                    original = artifact.read_bytes()
                    artifact.write_bytes(original + b"\n")
                    with self.assertRaisesRegex(ValueError, "digest mismatch"):
                        regrade_trial(task, trial_dir)
                    if task == two_step:
                        # A failing first step must not hide a changed second step.
                        _set_failing_step(task, "first")
                        with self.assertRaisesRegex(ValueError, "digest mismatch"):
                            regrade_trial(task, trial_dir)
                        _set_failing_step(task, None)
                    artifact.unlink()
                    with self.assertRaisesRegex(ValueError, "missing from manifest"):
                        regrade_trial(task, trial_dir)
                    artifact.write_bytes(original)
                    self.assertEqual(regrade_trial(task, trial_dir)["reward"], 1)

    def test_editorial_rubric_oracle_and_alignment(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            for variant in ("1", "2"):
                trial_dir = tmp_path / f"editorial-{variant}"
                result = run_oracle_trial(EDITORIAL_TASK, trial_dir, solution_variant=variant)
                self.assertEqual(result["reward"], 1)
                self.assertEqual(result["blocking_failures"], 0)
                alignment = result["verifier_details"]["alignment"]
                self.assertEqual(alignment["agreement_rate"], 1.0)
                self.assertEqual(alignment["reversals"], 0)
                self.assertEqual(alignment["unexplained_tie_count"], 0)

    def test_evidence_mesh_oracle_and_evalignore(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            for variant in ("1", "2"):
                trial_dir = tmp_path / f"mesh-{variant}"
                result = run_oracle_trial(EVIDENCE_MESH_TASK, trial_dir, solution_variant=variant)
                self.assertEqual(result["reward"], 1)
                self.assertEqual(result["blocking_failures"], 0)
                self.assertEqual(len(result["verifier_sha256"]), 64)
                self.assertTrue((trial_dir / "artifacts" / "manifest.json").is_file())

                task_copy = tmp_path / f"mesh-copy-{variant}"
                shutil.copytree(EVIDENCE_MESH_TASK, task_copy)
                (task_copy / "solution" / "solve.sh").write_text(
                    "#!/usr/bin/env bash\nexit 99\n", encoding="utf-8"
                )
                (task_copy / "tests" / "selftest_grader.py").write_text(
                    "# edited\n", encoding="utf-8"
                )
                self.assertEqual(compute_verifier_sha256(task_copy), result["verifier_sha256"])

    def test_negative_control_self_tests_fail_closed(self) -> None:
        proof_selftest = _load_module(PROOF_TASK / "tests" / "selftest_grader.py", "proof_selftest")
        proof_controls = proof_selftest.run_negative_controls()
        for key in (
            "fabricated_analyst_signoff",
            "misstated_fail_closed_retention",
            "regressed_rewrite_kept",
        ):
            self.assertEqual(proof_controls[key]["reward"], 0)
            self.assertGreater(proof_controls[key]["blocking_failures"], 0)

        editorial_selftest = _load_module(
            EDITORIAL_TASK / "tests" / "selftest_grader.py", "editorial_selftest"
        )
        editorial_controls = editorial_selftest.run_negative_controls()
        self.assertEqual(editorial_controls["reversed_rubric"]["reward"], 0)
        self.assertGreater(editorial_controls["reversed_rubric"]["alignment"]["reversals"], 0)
        self.assertEqual(editorial_controls["tied_underspecified_rubric"]["reward"], 0)
        self.assertGreater(
            editorial_controls["tied_underspecified_rubric"]["alignment"]["unexplained_tie_count"],
            0,
        )

        mesh_selftest = _load_module(
            EVIDENCE_MESH_TASK / "tests" / "selftest_grader.py", "mesh_selftest"
        )
        mesh_controls = mesh_selftest.run_negative_controls()
        self.assertEqual(mesh_controls["valid_baseline"]["reward"], 1)
        self.assertEqual(mesh_controls["valid_baseline"]["blocking_failures"], 0)
        for key in (
            "corrupted_cross_surface_provenance",
            "escalated_unverified_poc_lead",
            "collapsed_unmeasured_gap_to_zero",
            "omitted_unmeasured_gap_count",
            "implied_human_analyst_approval",
        ):
            self.assertEqual(mesh_controls[key]["reward"], 0)
            self.assertGreater(mesh_controls[key]["blocking_failures"], 0)

    def test_assembly_ablation_pairwise_and_error_summary(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            base = run_oracle_trial(PROOF_TASK, tmp_path / "base", solution_variant="1")
            tools = run_oracle_trial(PROOF_TASK, tmp_path / "tools", solution_variant="2")
            confounded = run_oracle_trial(
                PROOF_TASK,
                tmp_path / "confounded",
                solution_variant="2",
                model_route="google/gemini-3.5-flash-lite",
            )

            single = compare_assembly_ablation(base, tools)
            self.assertEqual(single["varied_axes"], ["tools"])
            self.assertFalse(single["confounded"])

            multi = compare_assembly_ablation(base, confounded)
            self.assertTrue(multi["confounded"])
            self.assertIsNone(multi["single_axis"])

            drifted = dict(tools, verifier_sha256="0" * 64)
            with self.assertRaises(ValueError):
                compare_assembly_ablation(base, drifted)

            cmp_pkt = prepare_pairwise_comparison(
                {**base, "trial_id": "v1"}, {**tools, "trial_id": "v2"}, seed="seed-7"
            )
            self.assertNotIn("oracle/reference", json.dumps(cmp_pkt["blind_prompt"]))
            ledger = tmp_path / "prefs.jsonl"
            record_pairwise_preference(
                ledger,
                comparison_id="c1",
                choice="left",
                rationale="explicit_boundary",
                blinding_key=cmp_pkt["blinding_key"],
            )
            tie_eval = evaluate_rubric_alignment(
                ledger, {"c1": {"left": {"c": True}, "right": {"c": True}}}
            )
            self.assertEqual(tie_eval["unexplained_tie_count"], 1)
            self.assertEqual(
                tie_eval["unexplained_ties_by_rationale"], {"explicit_boundary": ["c1"]}
            )

            infra = classify_trial_error("rate_limited")
            cap = classify_trial_error("agent_timeout")
            summary = summarize_trials(
                [
                    {"reward": 1, "reward_valid": True},
                    {"reward": 0, "reward_valid": True, "error_classification": cap},
                    {"reward": None, "reward_valid": False, "error_classification": infra},
                ]
            )
            self.assertEqual(summary["planned_trials"], 3)
            self.assertEqual(summary["valid_trials"], 2)
            self.assertEqual(summary["invalid_trials"], 1)
            self.assertAlmostEqual(summary["mean_reward"], 0.5)

    def test_context_and_tree_digests_enforce_domain_separation_and_length_framing(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)

            steps_only = tmp_path / "steps-only"
            (steps_only / "steps").mkdir(parents=True)
            (steps_only / "solution").mkdir(parents=True)
            (steps_only / "task.toml").write_text("schema_version = 1\n", encoding="utf-8")
            (steps_only / "instruction.md").write_text("check\n", encoding="utf-8")
            (steps_only / "steps" / "fixture.txt").write_text("payload", encoding="utf-8")

            env_only = tmp_path / "env-only"
            (env_only / "environment").mkdir(parents=True)
            (env_only / "solution").mkdir(parents=True)
            (env_only / "task.toml").write_text("schema_version = 1\n", encoding="utf-8")
            (env_only / "instruction.md").write_text("check\n", encoding="utf-8")
            (env_only / "environment" / "fixture.txt").write_text("payload", encoding="utf-8")

            fp_steps = compute_assembly_fingerprint(steps_only)
            fp_env = compute_assembly_fingerprint(env_only)
            self.assertNotEqual(fp_steps["context_sha256"], fp_env["context_sha256"])
            self.assertEqual(
                fp_steps["context_sha256"],
                compute_assembly_fingerprint(steps_only)["context_sha256"],
            )

            # Even when the counterpart directory exists empty, swapped placement stays distinct.
            (steps_only / "environment").mkdir()
            (env_only / "steps").mkdir()
            self.assertNotEqual(
                compute_assembly_fingerprint(steps_only)["context_sha256"],
                compute_assembly_fingerprint(env_only)["context_sha256"],
            )

            # Embedded NUL bytes inside one file must never collide with two split files.
            nul_single = tmp_path / "nul-single"
            (nul_single / "steps").mkdir(parents=True)
            (nul_single / "solution").mkdir(parents=True)
            (nul_single / "steps" / "a").write_bytes(b"x\x00b\x00y")

            nul_split = tmp_path / "nul-split"
            (nul_split / "steps").mkdir(parents=True)
            (nul_split / "solution").mkdir(parents=True)
            (nul_split / "steps" / "a").write_bytes(b"x")
            (nul_split / "steps" / "b").write_bytes(b"y")

            self.assertNotEqual(
                compute_assembly_fingerprint(nul_single)["context_sha256"],
                compute_assembly_fingerprint(nul_split)["context_sha256"],
            )

            # Verifier tree digest also separates embedded NUL boundaries.
            (nul_single / "tests").mkdir()
            (nul_single / "tests" / "a").write_bytes(b"x\x00b\x00y")
            (nul_split / "tests").mkdir()
            (nul_split / "tests" / "a").write_bytes(b"x")
            (nul_split / "tests" / "b").write_bytes(b"y")
            self.assertNotEqual(
                compute_verifier_sha256(nul_single),
                compute_verifier_sha256(nul_split),
            )

    def test_harness_cli_subcommands(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            self.assertEqual(harness_main(["lint", str(PROOF_TASK)]), 0)
            out1 = tmp_path / "out1"
            out2 = tmp_path / "out2"
            self.assertEqual(
                harness_main(["oracle", str(PROOF_TASK), "--output-dir", str(out1)]), 0
            )
            self.assertEqual(
                harness_main(
                    ["oracle", str(PROOF_TASK), "--output-dir", str(out2), "--solution", "2"]
                ),
                0,
            )
            self.assertEqual(harness_main(["regrade", str(PROOF_TASK), str(out1)]), 0)
            self.assertEqual(harness_main(["ablation", str(out1), str(out2)]), 0)

    def test_slow_solution_and_grader_scripts_stop_at_the_time_limit(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            self.assertEqual(run_oracle_trial(task, trial_dir)["reward"], 1)
            self.assertEqual(regrade_trial(task, trial_dir)["reward"], 1)

            _set_reward(
                task,
                {"schema_version": 1, "reward": 1, "blocking_failures": 0},
                before="sleep 20",
            )
            with mock.patch("evals.task_harness.SCRIPT_TIMEOUT_SECONDS", 0.2):
                with self.assertRaisesRegex(
                    TimeoutError, r"tests/test\.sh exceeded the 0\.2 second"
                ):
                    regrade_trial(task, trial_dir)

                solution = task / "solution" / "solve.sh"
                solution.write_text(f"sleep 20\n{solution.read_text('utf-8')}", encoding="utf-8")
                with self.assertRaisesRegex(
                    TimeoutError, r"solution/solve\.sh exceeded the 0\.2 second"
                ):
                    run_oracle_trial(task, trial_dir)
            # The rerun replaced the artifacts, so no earlier record may still describe them.
            for name in ("result.json", "regrade_result.json"):
                self.assertFalse((trial_dir / name).exists(), f"{name} outlived its artifacts")

    def test_regrade_leaves_no_process_or_folder_behind(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            scratch = Path(tmp) / "scratch"
            scratch.mkdir()
            pid_file = Path(tmp) / "background.pid"
            start_background = f"sleep 90 &\necho $! > '{pid_file}'\n"

            def assert_nothing_left() -> None:
                pid = int(pid_file.read_text(encoding="utf-8"))
                stopped = _wait_for(lambda: not _is_running(pid))
                if not stopped:
                    os.kill(pid, signal.SIGKILL)
                self.assertTrue(stopped, "a grader's background process outlived the regrade")
                self.assertEqual(list(scratch.iterdir()), [], "a regrade left a folder behind")
                pid_file.unlink()

            passing = {"schema_version": 1, "reward": 1, "blocking_failures": 0}
            with mock.patch.object(tempfile, "tempdir", str(scratch)):
                with self.subTest("finished"):
                    _set_reward(task, passing, before=start_background)
                    self.assertEqual(regrade_trial(task, trial_dir)["reward"], 1)
                    assert_nothing_left()

                _set_reward(task, passing, before=f"{start_background}wait")
                with self.subTest("time limit"):
                    self._time_out(lambda: regrade_trial(task, trial_dir), pid_file)
                    assert_nothing_left()

            for signum in (signal.SIGTERM, signal.SIGHUP):
                with self.subTest("ended by a signal", signal=signum.name):
                    regrade = self._start_regrade(task, trial_dir, TMPDIR=str(scratch))
                    started = _wait_for(
                        lambda: pid_file.is_file() and pid_file.stat().st_size > 0, seconds=60
                    )
                    regrade.send_signal(signum)
                    self.assertEqual(_exit_code(regrade), 128 + signum)
                    self.assertTrue(started)
                    assert_nothing_left()

    def _time_out(self, run: Callable[[], object], started: Path) -> str:
        """Run into the time limit after the script has started, and return the error."""
        # A busy machine may need a longer limit before the script gets that far.
        for limit in (0.5, 2.0, 8.0, 32.0):
            with (
                mock.patch("evals.task_harness.SCRIPT_TIMEOUT_SECONDS", limit),
                self.assertRaises(TimeoutError) as caught,
            ):
                run()
            if started.is_file() and started.stat().st_size > 0:
                break
        return str(caught.exception)

    def _start_regrade(
        self, task: Path, trial_dir: Path, *prefix: str, **env: str
    ) -> subprocess.Popen[bytes]:
        command = [*prefix, sys.executable, "-B", "-m", "evals.task_harness", "regrade"]
        return subprocess.Popen(
            [*command, str(task), str(trial_dir)],
            cwd=REPO_ROOT,
            env={**os.environ, **env},
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            preexec_fn=_use_default_signals,
        )

    def test_signal_during_a_wait_still_ends_the_run(self) -> None:
        # The signal arrives while the wait holds its lock, so the lock is never released.
        interrupted_wait = """
import os, signal, subprocess, sys, threading
from pathlib import Path
from evals import task_harness

class SignalledLock:
    def __init__(self):
        self.lock = threading.Lock()
        self.calls = 0
    def acquire(self, *args):
        acquired = self.lock.acquire(*args)
        self.calls += 1
        if self.calls == 3:
            os.kill(os.getpid(), signal.Signals[sys.argv[2]])
        return acquired
    def release(self):
        self.lock.release()
    def __enter__(self):
        self.acquire()
    def __exit__(self, *_):
        self.release()

class SignalledPopen(subprocess.Popen):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._waitpid_lock = SignalledLock()

subprocess.Popen = SignalledPopen
task_harness._clean_up_on_signals()
script = Path(sys.argv[1])
try:
    task_harness._run_script(script, cwd=script.parent, env=dict(os.environ), label="slow.sh")
except KeyboardInterrupt:
    raise SystemExit(130)
"""
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "slow.sh"
            script.write_text("sleep 30\n", encoding="utf-8")
            for signum in (signal.SIGTERM, signal.SIGHUP, signal.SIGINT):
                with self.subTest(signal=signum.name):
                    run = subprocess.Popen(
                        [sys.executable, "-B", "-c", interrupted_wait, str(script), signum.name],
                        cwd=REPO_ROOT,
                        preexec_fn=_use_default_signals,
                    )
                    try:
                        code = _exit_code(run, seconds=20)
                    except subprocess.TimeoutExpired:
                        self.fail("the run hung after one signal")
                    self.assertEqual(code, 128 + signum)

    def test_hangup_does_not_end_a_run_started_with_nohup(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            started = Path(tmp) / "started"
            finish = Path(tmp) / "finish"
            _set_reward(
                task,
                {"schema_version": 1, "reward": 1, "blocking_failures": 0},
                before=f"echo started > '{started}'\n"
                f"for _ in $(seq 600); do [ -e '{finish}' ] && break; sleep 0.1; done",
            )
            regrade = self._start_regrade(task, trial_dir, "nohup")
            self.assertTrue(_wait_for(started.is_file, seconds=60))
            regrade.send_signal(signal.SIGHUP)
            finish.touch()
            self.assertEqual(_exit_code(regrade), 0, "a hangup ended a run started with nohup")
            record = json.loads((trial_dir / "regrade_result.json").read_text(encoding="utf-8"))
            self.assertEqual(record["reward"], 1)

    def test_script_errors_show_what_the_script_reported(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            grader = task / "tests" / "test.sh"
            grader.write_text("echo 'grader input missing' >&2\nexit 4\n", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, r"\(exit=4\): grader input missing$"):
                regrade_trial(task, trial_dir)

            started = Path(tmp) / "started"
            grader.write_text(
                "printf 'x%.0s' $(seq 5000) >&2\necho 'waiting for data' >&2\n"
                f"echo started > '{started}'\nsleep 90\n",
                encoding="utf-8",
            )
            message = self._time_out(lambda: regrade_trial(task, trial_dir), started)
            self.assertRegex(message, r"^tests/test\.sh exceeded .* limit: x+waiting for data$")
            self.assertLess(len(message), 2100)

            solution = task / "solution" / "solve.sh"
            solution.write_text("echo 'no such option' >&2\nexit 3\n", encoding="utf-8")
            with self.assertRaisesRegex(RuntimeError, r"\(exit=3\): no such option$"):
                run_oracle_trial(task, trial_dir)

    def test_interrupted_manifest_write_leaves_no_manifest(self) -> None:
        for name, create in (("one", _create_one_step_task), ("two", _create_two_step_task)):
            with self.subTest(steps=name), tempfile.TemporaryDirectory() as tmp:
                task = create(Path(tmp))
                config = (task / "task.toml").read_text(encoding="utf-8")
                # Only the saved records carry the task name, and the manifest is written first.
                long_name = re.sub(r'(?m)^id = "[^"]+"', f'id = "{"n" * 200_000}"', config, count=1)
                (task / "task.toml").write_text(long_name, encoding="utf-8")
                trial_dir = Path(tmp) / "trial"
                with _file_size_limit(100_000), self.assertRaises(OSError):
                    run_oracle_trial(task, trial_dir)
                left = [path.name for path in (trial_dir / "artifacts").iterdir() if path.is_file()]
                self.assertEqual(left, [], "a cut-off manifest was left in place")

                self.assertEqual(run_oracle_trial(task, trial_dir)["reward"], 1)
                manifest = (trial_dir / "artifacts" / "manifest.json").read_text(encoding="utf-8")
                self.assertEqual(json.loads(manifest)["task_id"], "n" * 200_000)

    def test_interrupted_result_write_leaves_no_result(self) -> None:
        for name, create in (("one", _create_one_step_task), ("two", _create_two_step_task)):
            with self.subTest(steps=name), tempfile.TemporaryDirectory() as tmp:
                task = create(Path(tmp))
                trial_dir = Path(tmp) / "trial"
                # Only the result carries the route, so only that write passes the limit.
                route = "r" * 200_000
                with _file_size_limit(100_000), self.assertRaises(OSError):
                    run_oracle_trial(task, trial_dir, model_route=route)
                left = [path.name for path in trial_dir.iterdir()]
                self.assertEqual(left, ["artifacts"], "a cut-off result was left in place")
                self.assertTrue((trial_dir / "artifacts" / "manifest.json").is_file())

                result = run_oracle_trial(task, trial_dir, model_route=route)
                saved = json.loads((trial_dir / "result.json").read_text(encoding="utf-8"))
                self.assertEqual(saved, result)
                self.assertEqual(saved["assembly"]["model_route"], route)

    def test_interrupted_regrade_write_keeps_the_last_complete_record(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            regrade_trial(task, trial_dir)
            saved = (trial_dir / "regrade_result.json").read_bytes()
            names = sorted(path.name for path in trial_dir.iterdir())

            # Only the regrade record copies this field, so only that write passes the limit.
            _edit_record(trial_dir / "result.json", {"assembly": {"model_route": "r" * 200_000}})
            with _file_size_limit(100_000), self.assertRaises(OSError):
                regrade_trial(task, trial_dir)
            self.assertTrue(
                (trial_dir / "regrade_result.json").read_bytes() == saved,
                "an interrupted regrade changed the saved record",
            )
            self.assertEqual(sorted(path.name for path in trial_dir.iterdir()), names)

            regraded = regrade_trial(task, trial_dir)
            record = json.loads((trial_dir / "regrade_result.json").read_text(encoding="utf-8"))
            self.assertEqual(record, regraded)
            self.assertEqual(len(record["assembly"]["model_route"]), 200_000)

    def test_repeated_or_interrupted_preferences_never_add_a_line(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "prefs.jsonl"

            def record(comparison_id: str, choice: str, rationale: str = "clearer") -> None:
                record_pairwise_preference(
                    ledger, comparison_id=comparison_id, choice=choice, rationale=rationale
                )

            record("c1", "left")
            record("c2", "right")
            saved = ledger.read_bytes()
            self.assertEqual(len(saved.splitlines()), 2)

            record("c1", "left")
            self.assertEqual(ledger.read_bytes(), saved, "a repeated request added a line")

            with _file_size_limit(100_000), self.assertRaises(OSError):
                record("c3", "left", "r" * 200_000)
            self.assertEqual(ledger.read_bytes(), saved, "an interrupted request left a part line")

            record("c3", "left")
            lines = [json.loads(line) for line in ledger.read_text(encoding="utf-8").splitlines()]
            self.assertEqual([line["comparison_id"] for line in lines], ["c1", "c2", "c3"])

    def test_preference_ledger_refuses_versions_and_lines_it_cannot_read(self) -> None:
        good = {"comparison_id": "c1", "choice": "left", "rationale": "clearer"}
        scores = {"c1": {"left": {"c": True}, "right": {"c": False}}}
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "prefs.jsonl"
            for record in (good, {**good, "schema_version": 1}):
                ledger.write_text(json.dumps(record) + "\n", encoding="utf-8")
                self.assertEqual(evaluate_rubric_alignment(ledger, scores)["agreements"], 1)

            torn = json.dumps(good)[:-20]
            for line, error in (
                *(
                    (json.dumps({**good, "schema_version": v}), "must declare")
                    for v in (2, True, "1")
                ),
                (torn, r"prefs\.jsonl line 3 is not valid JSON"),
                ("3", r"prefs\.jsonl line 3 is not a preference"),
            ):
                with self.subTest(line=line):
                    ledger.write_text(f"{json.dumps(good)}\n\n{line}", encoding="utf-8")
                    saved = ledger.read_bytes()
                    with self.assertRaisesRegex(ValueError, error):
                        evaluate_rubric_alignment(ledger, scores)
                    with self.assertRaisesRegex(ValueError, error):
                        record_pairwise_preference(
                            ledger, comparison_id="c2", choice="left", rationale="clearer"
                        )
                    self.assertEqual(ledger.read_bytes(), saved)

    def test_preference_writers_take_turns(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "prefs.jsonl"
            choice = {"comparison_id": "c1", "choice": "left", "rationale": "clearer"}
            waiting = threading.Event()
            lock = fcntl.flock

            def report_and_lock(handle: Any, operation: int) -> None:
                waiting.set()
                lock(handle, operation)

            def record_choice() -> None:
                record_pairwise_preference(
                    ledger, comparison_id="c1", choice="left", rationale="clearer"
                )

            writer = threading.Thread(target=record_choice, daemon=True)
            with ledger.open("ab") as first_writer:
                lock(first_writer, fcntl.LOCK_EX)
                with mock.patch("fcntl.flock", report_and_lock):
                    writer.start()
                    # Without a lock the second writer never waits and simply finishes.
                    self.assertTrue(_wait_for(lambda: waiting.is_set() or not writer.is_alive()))
                    line = json.dumps({"schema_version": 1, **choice}) + "\n"
                    first_writer.write(line.encode("utf-8"))
                    first_writer.flush()
                    lock(first_writer, fcntl.LOCK_UN)
                    writer.join(timeout=30)
            self.assertFalse(writer.is_alive())
            self.assertEqual(
                ledger.read_text(encoding="utf-8"), line, "two writers recorded the same choice"
            )

    def test_rubric_scores_the_latest_choice_for_each_comparison_once(self) -> None:
        better_left = {"left": {"c": True}, "right": {"c": False}}
        scores = {"c1": better_left, "c2": better_left}
        with tempfile.TemporaryDirectory() as tmp:
            for choices, agreements, reversals in (
                (("left",), 2, 0),
                (("right", "left"), 2, 0),
                (("left", "right"), 1, 1),
                (("left", "right", "left"), 2, 0),
            ):
                with self.subTest(choices=choices):
                    ledger = Path(tmp) / f"{'-'.join(choices)}.jsonl"
                    for comparison_id, choice in (*(("c1", c) for c in choices), ("c2", "left")):
                        record_pairwise_preference(
                            ledger, comparison_id=comparison_id, choice=choice, rationale="clearer"
                        )
                    # Earlier choices stay on record. They just no longer count.
                    self.assertEqual(len(ledger.read_text("utf-8").splitlines()), len(choices) + 1)
                    scored = evaluate_rubric_alignment(ledger, scores)
                    self.assertEqual(scored["decisive_pairs"], 2)
                    self.assertEqual(scored["agreements"], agreements)
                    self.assertEqual(scored["reversals"], reversals)

    def test_saved_trials_need_a_strict_integer_version(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            result_path = trial_dir / "result.json"
            manifest_path = trial_dir / "artifacts" / "manifest.json"
            for path in (result_path, manifest_path):
                saved = path.read_text(encoding="utf-8")
                for version in (True, 1.0, "1", None, 0, -1, [1]):
                    with self.subTest(record=path.name, version=version):
                        _edit_record(path, {"schema_version": version})
                        with self.assertRaisesRegex(ValueError, f"{path.name} must declare"):
                            regrade_trial(task, trial_dir)
                        self.assertFalse((trial_dir / "regrade_result.json").exists())
                with self.subTest(record=path.name, version="missing"):
                    record = json.loads(saved)
                    del record["schema_version"]
                    path.write_text(json.dumps(record), encoding="utf-8")
                    with self.assertRaisesRegex(ValueError, f"{path.name} must declare"):
                        regrade_trial(task, trial_dir)
                path.write_text(saved, encoding="utf-8")

            self.assertEqual(compare_assembly_ablation(trial_dir, trial_dir)["reward_delta"], 0)
            self.assertEqual(regrade_trial(task, trial_dir)["reward"], 1)
            _edit_record(result_path, {"schema_version": True})
            with self.assertRaisesRegex(ValueError, "result.json must declare"):
                compare_assembly_ablation(trial_dir, trial_dir)

    def test_version_one_trials_still_regrade_and_later_versions_stop_before_grading(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            grader_runs = Path(tmp) / "grader-runs"
            _set_reward(
                task,
                {"schema_version": 1, "reward": 1, "blocking_failures": 0},
                before=f"echo run >> '{grader_runs}'",
            )
            # The fields a version 1 trial has always had, written out so this stays readable.
            trial_dir = Path(tmp) / "saved-trial"
            output = trial_dir / "artifacts" / "output" / "due-diligence.json"
            output.parent.mkdir(parents=True)
            output.write_text("{}\n", encoding="utf-8")
            result = {
                "schema_version": 1,
                "task_id": "one-step-task",
                "verifier_sha256": "0" * 64,
                "assembly": {},
            }
            manifest = {
                "schema_version": 1,
                "artifacts": ["output/due-diligence.json"],
                "files": [
                    {
                        "path": "output/due-diligence.json",
                        "sha256": hashlib.sha256(output.read_bytes()).hexdigest(),
                    }
                ],
            }
            (trial_dir / "result.json").write_text(json.dumps(result), encoding="utf-8")
            (trial_dir / "artifacts" / "manifest.json").write_text(json.dumps(manifest), "utf-8")
            regraded = regrade_trial(task, trial_dir)
            self.assertEqual((regraded["reward"], regraded["task_id"]), (1, "one-step-task"))
            self.assertEqual(grader_runs.read_text(encoding="utf-8").splitlines(), ["run"])

            for path in (trial_dir / "result.json", trial_dir / "artifacts" / "manifest.json"):
                with self.subTest(record=path.name):
                    _edit_record(path, {"schema_version": 2})
                    with self.assertRaisesRegex(ValueError, "got 2"):
                        regrade_trial(task, trial_dir)
                    _edit_record(path, {"schema_version": 1})
            self.assertEqual(grader_runs.read_text(encoding="utf-8").splitlines(), ["run"])

    def test_required_failure_cannot_pass_and_advisory_failures_alone_cannot_block(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            run_oracle_trial(task, trial_dir)
            counts = {"schema_version": 1, "checks_passed": 99, "checks_total": 100}

            _set_reward(task, {**counts, "reward": 1, "blocking_failures": 1})
            with self.assertRaisesRegex(ValueError, "all-pass blocking gate violated"):
                regrade_trial(task, trial_dir)
            self.assertFalse((trial_dir / "regrade_result.json").exists())

            _set_reward(task, {**counts, "reward": 0, "blocking_failures": 1})
            self.assertEqual(regrade_trial(task, trial_dir)["reward"], 0)

            _set_reward(
                task, {**counts, "reward": 1, "blocking_failures": 0, "advisory_failures": 60}
            )
            advisory = regrade_trial(task, trial_dir)
            self.assertEqual((advisory["reward"], advisory["advisory_failures"]), (1, 60))

    def test_regrade_keeps_the_first_result_and_names_its_grader(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            task = _create_one_step_task(Path(tmp))
            trial_dir = Path(tmp) / "trial"
            first = run_oracle_trial(task, trial_dir)
            saved = (trial_dir / "result.json").read_bytes()
            _set_reward(task, {"schema_version": 1, "reward": 0, "blocking_failures": 1})

            for output_dir in (None, Path(tmp) / "second", Path(tmp) / "second"):
                regraded = regrade_trial(task, trial_dir, output_dir=output_dir)
                self.assertEqual((first["reward"], regraded["reward"]), (1, 0))
                self.assertEqual(
                    regraded.get("regraded_from_verifier_sha256"), first["verifier_sha256"]
                )
                self.assertNotEqual(regraded["verifier_sha256"], first["verifier_sha256"])
            self.assertTrue((trial_dir / "regrade_result.json").is_file())

            other_trial = Path(tmp) / "other-trial"
            shutil.copytree(trial_dir, other_trial)
            for original in (trial_dir, other_trial):
                with self.assertRaisesRegex(ValueError, "holds the original trial result"):
                    regrade_trial(task, trial_dir, output_dir=original)
                self.assertEqual((original / "result.json").read_bytes(), saved)

    def _assert_answers_must_be_earned(self, task: Path) -> dict[str, Any]:
        with tempfile.TemporaryDirectory() as tmp:
            run_oracle_trial(task, tmp)
            artifact = tomllib.loads((task / "task.toml").read_text("utf-8"))["artifacts"][0]
            good = (Path(tmp) / "artifacts" / artifact).read_text(encoding="utf-8")
        self.assertEqual(_grade_answer(task, good)["reward"], 1)
        for unearned in (None, "", "{}", "[]", "null"):
            graded = _grade_answer(task, unearned)
            self.assertEqual(graded["reward"], 0, f"{unearned!r} passed")
            self.assertGreater(graded["blocking_failures"], 0)
            self.assertEqual(_passed_checks(graded), set())
        answer: dict[str, Any] = json.loads(good)
        return answer

    def _assert_prompt_keeps_answers(
        self, task: Path, answer: dict[str, Any], leaks: list[tuple[str, str, set[str]]]
    ) -> None:
        prompt = (task / "instruction.md").read_text(encoding="utf-8")
        self.assertEqual(_stated_answers(prompt, answer), set(), "the prompt states an answer")
        for old, new, fields in leaks:
            with self.subTest(leak=new):
                self.assertEqual(prompt.count(old), 1)
                self.assertEqual(_stated_answers(prompt.replace(old, new), answer), fields)

    def test_proof_boundaries_grader_needs_an_answer_from_the_evidence(self) -> None:
        answer = self._assert_answers_must_be_earned(PROOF_TASK)
        counts = {"original_passed_checks", "original_total_checks", "original_blocking_failures"}
        checks = {"automated_checks_passed", "automated_checks_total"}
        total = "`automated_checks_total` (integers"
        listed_counts = "`original_total_checks`, `original_blocking_failures` (integers)"
        self._assert_prompt_keeps_answers(
            PROOF_TASK,
            answer,
            [
                ('(`"original"` or `"rewrite"`)', '(`"original"`)', {"kept_version"}),
                (
                    '(`"original"` or `"rewrite"`)',
                    '(`"original"` or `"original"`)',
                    {"kept_version"},
                ),
                (total, f"{total}, both 28", checks),
                (
                    f"`original_passed_checks`, {listed_counts}",
                    "`original_passed_checks` (`3`), `original_total_checks` (`6`), "
                    "`original_blocking_failures` (`0`)",
                    counts,
                ),
                (listed_counts, f"{listed_counts[:-1]}: three, six and zero)", counts),
                (
                    "`replaces_scalar_likert_averages` (boolean)",
                    "`replaces_scalar_likert_averages` (boolean, true)",
                    {"replaces_scalar_likert_averages"},
                ),
                (
                    "written as underscores)",
                    "written as underscores, such as `kept_as_is`)",
                    {"grcinsight_run_outcomes"},
                ),
            ],
        )

    def test_editorial_grader_needs_judgments_the_labels_do_not_give(self) -> None:
        good = self._assert_answers_must_be_earned(EDITORIAL_TASK)
        labels = (EDITORIAL_TASK / "environment" / "editorial" / "preferences.jsonl").read_text(
            encoding="utf-8"
        )
        # Every criterion for the preferred side and none for the other, without reading either.
        from_labels = {
            **good,
            "evaluations": {
                label["comparison_id"]: {
                    side: dict.fromkeys(good["criteria"], side == label["choice"])
                    for side in ("left", "right")
                }
                for label in map(json.loads, labels.splitlines())
            },
        }
        graded = _grade_answer(EDITORIAL_TASK, json.dumps(from_labels))
        self.assertEqual(graded["alignment"]["agreement_rate"], 1.0)
        self.assertEqual(graded["reward"], 0, "the visible labels alone give the answer")
        self.assertEqual(
            set(graded["checks"]) - _passed_checks(graded), {"criterion_judgments_grounded"}
        )

    def test_evidence_mesh_grader_needs_an_answer_from_the_evidence(self) -> None:
        answer = self._assert_answers_must_be_earned(EVIDENCE_MESH_TASK)
        outcome = '"outcome as recorded",\n    "last_published_report_preserved": "true | false"'
        rule = "Record `SentrySearch`'s automated check counts"
        self._assert_prompt_keeps_answers(
            EVIDENCE_MESH_TASK,
            answer,
            [
                ('"lead_verified": "true | false"', '"lead_verified": false', {"lead_verified"}),
                (
                    outcome,
                    '"retained",\n    "last_published_report_preserved": true',
                    {"publication_outcome", "last_published_report_preserved"},
                ),
                (
                    rule,
                    "An unverified PoC repository URL MUST remain `lead_verified: false` and MUST "
                    "NOT be escalated into `confirmed_exploitation: true` when `SentryInsight` "
                    f'records exploitation as `"unconfirmed"`. {rule}',
                    {
                        "lead_verified",
                        "confirmed_exploitation",
                        "sentryinsight_exploitation_status",
                    },
                ),
                (
                    rule,
                    'Preserve the interval gap with `status: "unmeasured_interval"`, '
                    f"`observed_grc_event_count: null`, and `collapsed_to_zero: false`. {rule}",
                    {"status", "observed_grc_event_count", "collapsed_to_zero"},
                ),
                (
                    rule,
                    "Record `SentrySearch`'s `28/28` automated checks accurately while preserving "
                    '`analyst_review_status: "no_review_on_record"` and '
                    f"`human_analyst_approved: false`. {rule}",
                    {
                        "automated_checks_passed",
                        "automated_checks_total",
                        "analyst_review_status",
                        "human_analyst_approved",
                    },
                ),
            ],
        )


if __name__ == "__main__":
    unittest.main()
