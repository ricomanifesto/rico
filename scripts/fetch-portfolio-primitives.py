#!/usr/bin/env python3
"""Fetch canonical portfolio primitive artifacts with dual-origin and pinned fallback.

The primary origin owns each artifact and the secondary origin mirrors it. The pinned copy stands
in for a primary outage only, whatever the mirror answers. Once the primary refuses the request,
only a later success from the primary or the expected bytes from the mirror can complete the fetch.

A wait that an origin requests with Retry-After is kept for every later request to that origin in
the same run. Each artifact is fetched by its own run, so a wait requested for one artifact does not
delay the next artifact.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_VERIFIER = REPO_ROOT / "scripts" / "verify-portfolio-primitives.py"
UNAVAILABLE_EXIT_CODE = 2
DRIFT_EXIT_CODE = 3
REFUSED_EXIT_CODE = 4
WAIT_STATE_VARIABLE = "PORTFOLIO_FETCH_WAIT_STATE"

PINNED_ARTIFACTS: dict[str, tuple[Path, str]] = {
    "verifier": (
        REPO_ROOT / "contracts" / "portfolio-primitives-verifier-v1.py",
        "5eee8874f494d602a75dedbcd0036f5f16ecfed3e2b6acdc4e9a5fdc9f8dd3ae",
    ),
    "contract": (
        REPO_ROOT / "contracts" / "portfolio-primitives-v1.json",
        "1de2780b78f021633dc704646c1a806ff0fe71d8711e87bd589695c351fc017e",
    ),
}

SECONDARY_URLS: dict[str, str] = {
    "contract": "https://sentrydigest.ricomanifesto.com/contracts/portfolio-primitives-v1.json",
}

ARTIFACT_LABELS: dict[str, str] = {
    "contract": "portfolio primitives contract",
    "verifier": "portfolio primitives verifier",
}


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def run_verifier_fetch(
    *,
    verifier: Path,
    artifact: str,
    canonical_output: Path,
    canonical_url: str | None,
    attempts: int,
    timeout_seconds: float,
    wait_state: Path | None = None,
) -> subprocess.CompletedProcess[str]:
    # A state file named by the caller's environment belongs to another run.
    env = {name: value for name, value in os.environ.items() if name != WAIT_STATE_VARIABLE}
    if wait_state is not None:
        env[WAIT_STATE_VARIABLE] = str(wait_state)
    command = [
        sys.executable,
        "-B",
        str(verifier),
        "fetch",
        "--artifact",
        artifact,
        "--canonical-output",
        str(canonical_output),
        "--attempts",
        str(attempts),
        "--timeout-seconds",
        str(timeout_seconds),
    ]
    if canonical_url is not None:
        command.extend(["--canonical-url", canonical_url])
    return subprocess.run(command, capture_output=True, text=True, check=False, env=env)


def check_secondary(
    secondary_result: subprocess.CompletedProcess[str],
    canonical_output: Path,
    expected_digest: str,
) -> int | None:
    """Return a terminal exit code, or None if the local pin is still needed."""
    if secondary_result.returncode == 0:
        try:
            secondary_digest = sha256_hex(canonical_output.read_bytes())
        except OSError:
            secondary_digest = None
        if secondary_digest == expected_digest:
            if secondary_result.stdout:
                sys.stdout.write(secondary_result.stdout)
            return 0
        canonical_output.unlink(missing_ok=True)
    elif secondary_result.returncode not in (UNAVAILABLE_EXIT_CODE, REFUSED_EXIT_CODE):
        if secondary_result.stderr:
            sys.stderr.write(secondary_result.stderr)
        return secondary_result.returncode
    return None


def report_refused(artifact: str, refusal: subprocess.CompletedProcess[str]) -> int:
    label = ARTIFACT_LABELS[artifact]
    sys.stderr.write(refusal.stderr)
    print(
        f"::error title=Canonical {label} refused::"
        f"The primary origin refused the {label} and no origin served the expected copy. The "
        "pinned copy only covers outages; release remains blocked.",
        file=sys.stderr,
    )
    return REFUSED_EXIT_CODE


def recover_pinned(
    artifact: str,
    pinned_path: Path,
    expected_digest: str,
    canonical_output: Path,
) -> int:
    label = ARTIFACT_LABELS[artifact]

    try:
        pinned_bytes = pinned_path.read_bytes()
    except OSError:
        print(
            f"::error title=Pinned {label} unreadable::"
            f"Canonical {label} is unavailable and pinned local artifact could not be read; "
            "release remains blocked.",
            file=sys.stderr,
        )
        return DRIFT_EXIT_CODE

    actual_digest = sha256_hex(pinned_bytes)
    if actual_digest != expected_digest:
        print(
            f"::error title=Pinned {label} drift::"
            f"Pinned local {label} SHA-256 {actual_digest} does not match expected "
            f"SHA-256 {expected_digest}; release remains blocked.",
            file=sys.stderr,
        )
        return DRIFT_EXIT_CODE

    try:
        canonical_output.parent.mkdir(parents=True, exist_ok=True)
        canonical_output.write_bytes(pinned_bytes)
    except OSError:
        print(
            f"::error title=Canonical {label} fallback write failed::"
            f"Could not write verified pinned {label} to canonical output path.",
            file=sys.stderr,
        )
        return UNAVAILABLE_EXIT_CODE

    print(
        f"::warning title=Canonical {label} fallback::"
        f"Live canonical {label} fetch was unavailable; using SHA-256-verified pinned artifact "
        f"({actual_digest}).",
        file=sys.stderr,
    )
    advisory = {
        "code": "canonical_primitives_fetch_fallback",
        "artifact": artifact,
        "sha256": actual_digest,
        "fallback": "pinned_local_artifact",
    }
    print(json.dumps(advisory, sort_keys=True))
    return 0


def next_round_wait(wait_state: Path, backoff_seconds: float) -> float | None:
    """Return the longer of the backoff and the requested wait, or None to stop asking."""
    if not wait_state.is_file():
        return backoff_seconds
    state = json.loads(wait_state.read_text(encoding="utf-8"))
    return None if state["stopped"] else max(backoff_seconds, state["wait"])


def fetch_primary(
    *,
    verifier: Path,
    artifact: str,
    canonical_output: Path,
    canonical_url: str | None,
    rounds: int,
    backoff_seconds: float,
    attempts: int,
    timeout_seconds: float,
) -> subprocess.CompletedProcess[str]:
    """Use every round before giving up. A refusal still counts if a later round finds an outage."""
    refusal: subprocess.CompletedProcess[str] | None = None
    with tempfile.TemporaryDirectory(prefix="portfolio-fetch-") as state_dir:
        wait_state = Path(state_dir) / "waits.json"
        for round_index in range(rounds):
            result = run_verifier_fetch(
                verifier=verifier,
                artifact=artifact,
                canonical_output=canonical_output,
                canonical_url=canonical_url,
                attempts=attempts,
                timeout_seconds=timeout_seconds,
                wait_state=wait_state,
            )
            if result.returncode == REFUSED_EXIT_CODE:
                refusal = result
            elif result.returncode != UNAVAILABLE_EXIT_CODE:
                return result
            if round_index + 1 < rounds:
                wait = next_round_wait(wait_state, backoff_seconds)
                if wait is None:
                    break
                time.sleep(wait)
    return refusal or result


def fetch_with_fallback(
    *,
    artifact: str,
    canonical_output: Path,
    verifier: Path = DEFAULT_VERIFIER,
    canonical_url: str | None = None,
    secondary_url: str | None = None,
    pinned_artifact: Path | None = None,
    rounds: int = 3,
    backoff_seconds: float = 5.0,
    attempts: int = 4,
    timeout_seconds: float = 15.0,
) -> int:
    result = fetch_primary(
        verifier=verifier,
        artifact=artifact,
        canonical_output=canonical_output,
        canonical_url=canonical_url,
        rounds=rounds,
        backoff_seconds=backoff_seconds,
        attempts=attempts,
        timeout_seconds=timeout_seconds,
    )
    if result.returncode == 0:
        sys.stdout.write(result.stdout)
        return 0
    if result.returncode not in (UNAVAILABLE_EXIT_CODE, REFUSED_EXIT_CODE):
        sys.stderr.write(result.stderr)
        return result.returncode

    default_pinned_path, expected_digest = PINNED_ARTIFACTS[artifact]

    resolved_secondary_url = (
        secondary_url
        if secondary_url is not None
        else (SECONDARY_URLS.get(artifact) if canonical_url is None else None)
    )
    if resolved_secondary_url:
        secondary_result = run_verifier_fetch(
            verifier=verifier,
            artifact=artifact,
            canonical_output=canonical_output,
            canonical_url=resolved_secondary_url,
            attempts=attempts,
            timeout_seconds=timeout_seconds,
        )
        status = check_secondary(secondary_result, canonical_output, expected_digest)
        if status is not None:
            return status

    if result.returncode == REFUSED_EXIT_CODE:
        return report_refused(artifact, result)

    pinned_path = pinned_artifact if pinned_artifact is not None else default_pinned_path
    return recover_pinned(artifact, pinned_path, expected_digest, canonical_output)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--artifact", choices=tuple(PINNED_ARTIFACTS), required=True)
    parser.add_argument("--canonical-output", type=Path, required=True)
    parser.add_argument("--verifier", type=Path, default=DEFAULT_VERIFIER)
    parser.add_argument("--canonical-url", default=None)
    parser.add_argument("--secondary-url", default=None)
    parser.add_argument("--pinned-artifact", type=Path, default=None)
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--backoff-seconds", type=float, default=5.0)
    parser.add_argument("--attempts", type=int, choices=range(1, 6), default=4)
    parser.add_argument("--timeout-seconds", type=float, default=15.0)
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if args.rounds < 1:
        parser.error("--rounds must be >= 1")
    if not (math.isfinite(args.backoff_seconds) and args.backoff_seconds >= 0):
        parser.error("--backoff-seconds must be >= 0")
    if not (math.isfinite(args.timeout_seconds) and args.timeout_seconds > 0):
        parser.error("--timeout-seconds must be > 0")

    return fetch_with_fallback(
        artifact=args.artifact,
        canonical_output=args.canonical_output,
        verifier=args.verifier,
        canonical_url=args.canonical_url,
        secondary_url=args.secondary_url,
        pinned_artifact=args.pinned_artifact,
        rounds=args.rounds,
        backoff_seconds=args.backoff_seconds,
        attempts=args.attempts,
        timeout_seconds=args.timeout_seconds,
    )


if __name__ == "__main__":
    raise SystemExit(main())
