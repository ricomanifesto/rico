#!/usr/bin/env python3
"""Run the pinned verifier with a bounded, complete-response HTTP transport."""

from __future__ import annotations

import calendar
import json
import os
import time
from collections.abc import Callable
from dataclasses import dataclass
from http.client import HTTPException
from importlib.util import module_from_spec, spec_from_file_location
from io import BytesIO
from pathlib import Path
from sys import stderr
from typing import Protocol, runtime_checkable
from urllib.error import HTTPError
from urllib.request import Request, urlopen

UNAVAILABLE_EXIT_CODE = 2
REFUSED_EXIT_CODE = 4
# A timeout or a request to slow down is an outage. Every other 4xx is the origin's answer.
OUTAGE_CLIENT_STATUSES = frozenset({408, 425, 429})
refused_statuses: list[int] = []
# An origin that asks for more than this gets no further requests, which counts as an outage.
MAX_WAIT_SECONDS = 60
MAX_TOTAL_WAIT_SECONDS = 120
# Names a file that carries the requested waits from one run to the next one for the same origin.
WAIT_STATE_VARIABLE = "PORTFOLIO_FETCH_WAIT_STATE"
HTTP_DATE_FORMATS = (
    "%a, %d %b %Y %H:%M:%S GMT",
    "%A, %d-%b-%y %H:%M:%S GMT",
    "%a %b %d %H:%M:%S %Y",
)


def parse_retry_after(value: str) -> float:
    """Return the requested wait in seconds, or 0 for an empty, invalid or past value."""
    text = value.strip()
    if text.isascii() and text.isdigit():
        return float(text)
    for date_format in HTTP_DATE_FORMATS:
        try:
            moment = calendar.timegm(time.strptime(text, date_format))
        except ValueError:
            continue
        return max(0.0, moment - time.time())
    return 0.0


@dataclass
class RequestedWaits:
    """What one origin asked for with Retry-After."""

    total: float = 0.0
    ready_at: float = 0.0
    stopped: bool = False

    def record(self, seconds: float) -> None:
        self.total += seconds
        self.ready_at = time.monotonic() + seconds
        self.stopped = seconds > MAX_WAIT_SECONDS or self.total > MAX_TOTAL_WAIT_SECONDS

    def remaining(self) -> float:
        return max(0.0, self.ready_at - time.monotonic())

    def save(self, path: Path) -> None:
        state = {"total": self.total, "wait": self.remaining(), "stopped": self.stopped}
        path.write_text(json.dumps(state), encoding="utf-8")


waits = RequestedWaits()


@runtime_checkable
class PortfolioVerifier(Protocol):
    MAX_ARTIFACT_BYTES: int
    CanonicalArtifactUnavailable: type[Exception]
    urlopen: Callable[..., BytesIO]

    def main(self) -> int: ...


def note_error_answer(error: HTTPError) -> None:
    """Remember a refusal and the requested wait. End the requests when the wait is too long."""
    if 400 <= error.code < 500 and error.code not in OUTAGE_CLIENT_STATUSES:
        refused_statuses.append(error.code)
    waits.record(max(map(parse_retry_after, error.headers.get_all("Retry-After", [""]))))
    if waits.stopped:
        raise verifier.CanonicalArtifactUnavailable from error


def open_complete(request: Request, *, timeout: float) -> BytesIO:
    # The verifier has already slept for its own backoff, so only the rest is left to wait.
    if waits.remaining() > 0:
        time.sleep(waits.remaining())
    try:
        with urlopen(request, timeout=timeout) as response:
            if response.status not in (None, 200) or "Content-Range" in response.headers:
                raise OSError("Expected a complete artifact")
            lengths = response.headers.get_all("Content-Length", [])
            transfers = response.headers.get_all("Transfer-Encoding", [])
            if transfers and (lengths or [value.lower() for value in transfers] != ["chunked"]):
                raise OSError("Ambiguous response framing")
            if lengths and (
                len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit()
            ):
                raise OSError("Invalid artifact length")
            if lengths and int(lengths[0]) > verifier.MAX_ARTIFACT_BYTES:
                raise verifier.CanonicalArtifactUnavailable
            content = response.read(verifier.MAX_ARTIFACT_BYTES + 1)
            if lengths and len(content) != int(lengths[0]):
                raise OSError("Incomplete artifact")
    except HTTPError as error:
        note_error_answer(error)
        raise
    except HTTPException as error:
        raise OSError("Invalid HTTP response") from error
    # The verifier still enforces its size limit, retry policy and output format.
    return BytesIO(content)


def load_verifier(source: Path) -> PortfolioVerifier:
    """Load a private copy without editing the published verifier."""
    spec = spec_from_file_location("portfolio_verifier", source)
    if spec is None or spec.loader is None:
        raise ImportError(f"Cannot load portfolio verifier at {source}")
    verifier = module_from_spec(spec)
    spec.loader.exec_module(verifier)
    if not isinstance(verifier, PortfolioVerifier):
        raise ImportError(f"Incompatible portfolio verifier at {source}")
    return verifier


source = Path(__file__).resolve().parents[1] / "contracts" / "portfolio-primitives-verifier-v1.py"
verifier = load_verifier(source)
verifier.urlopen = open_complete


def main() -> int:
    """Tell a refusal apart from an outage. The published verifier reports both the same way."""
    state_path = os.environ.get(WAIT_STATE_VARIABLE)
    if state_path and Path(state_path).is_file():
        waits.total = json.loads(Path(state_path).read_text(encoding="utf-8"))["total"]
    status = verifier.main()
    if state_path:
        waits.save(Path(state_path))
    if status == UNAVAILABLE_EXIT_CODE and refused_statuses:
        print(f"The origin refused the request with HTTP {refused_statuses[-1]}.", file=stderr)
        return REFUSED_EXIT_CODE
    return status


if __name__ == "__main__":
    raise SystemExit(main())
