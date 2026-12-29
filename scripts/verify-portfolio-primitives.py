#!/usr/bin/env python3
"""Run the pinned verifier with a bounded, complete-response HTTP transport."""

from __future__ import annotations

from collections.abc import Callable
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


@runtime_checkable
class PortfolioVerifier(Protocol):
    MAX_ARTIFACT_BYTES: int
    CanonicalArtifactUnavailable: type[Exception]
    urlopen: Callable[..., BytesIO]

    def main(self) -> int: ...


def open_complete(request: Request, *, timeout: float) -> BytesIO:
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
        if 400 <= error.code < 500 and error.code not in OUTAGE_CLIENT_STATUSES:
            refused_statuses.append(error.code)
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
    status = verifier.main()
    if status == UNAVAILABLE_EXIT_CODE and refused_statuses:
        print(f"The origin refused the request with HTTP {refused_statuses[-1]}.", file=stderr)
        return REFUSED_EXIT_CODE
    return status


if __name__ == "__main__":
    raise SystemExit(main())
