"""Unit tests for the first-party agentic evaluation harness and rico task packages."""

from __future__ import annotations

import importlib.util
import io
import json
import os
import shutil
import stat
import sys
import tarfile
import tempfile
import unittest
from pathlib import Path
from types import ModuleType

from evals.task_harness import (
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

    def test_editorial_rubric_oracle_regrade_and_alignment(self) -> None:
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

                regraded = regrade_trial(EDITORIAL_TASK, trial_dir)
                self.assertEqual(regraded["mode"], "regrade")
                self.assertEqual(regraded["reward"], 1)

    def test_evidence_mesh_oracle_regrade_and_evalignore(self) -> None:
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

                regraded = regrade_trial(
                    task_copy, trial_dir, output_dir=tmp_path / f"mesh-regrade-{variant}"
                )
                self.assertEqual(regraded["mode"], "regrade")
                self.assertEqual(regraded["reward"], 1)
                self.assertEqual(regraded["blocking_failures"], 0)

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


if __name__ == "__main__":
    unittest.main()
