"""First-party agentic evaluation task package linter, runner, and calibration harness."""

from __future__ import annotations

import argparse
import contextlib
import fcntl
import fnmatch
import hashlib
import html
import io
import json
import os
import re
import shutil
import signal
import stat
import subprocess
import sys
import tarfile
import tempfile
import tomllib
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any, NoReturn, Protocol, TypeGuard

SCHEMA_VERSION = 1
SCRIPT_TIMEOUT_SECONDS = 900.0
STDERR_TAIL_CHARS = 2000
DEFAULT_WORKSPACE_DIR = "/workspace"
DEFAULT_TESTS_DIR = "/tests"
DEFAULT_VERIFIER_LOGS_DIR = "/logs/verifier"

_PINNED_IMAGE_RE = re.compile(r"^[^@\s]+@sha256:[0-9a-f]{64}$")
_FORBIDDEN_ROUTE_MODIFIER_RE = re.compile(r"(?::online\b|@preset/)", re.IGNORECASE)
_HTML_COMMENT_RE = re.compile(r"<!--[\s\S]*?-->")
_HTML_BREAK_TAG_RE = re.compile(
    r"</?(?:br|hr|p|div|section|article|header|footer|h[1-6]|ul|ol|li|dl|dt|dd|table|tr|td|th"
    r"|blockquote|pre|figure|figcaption)\b[^>]*>",
    re.IGNORECASE,
)
_HTML_TAG_RE = re.compile(r"<[^>]*>")
_LOCAL_USER_PATH_RE = re.compile(
    r"(?:/[Uu]sers/[A-Za-z0-9._-]+/|C:\\\\[Uu]sers\\\\[A-Za-z0-9._-]+\\\\)"
)

_DEFAULT_PRIVATE_SEGMENT_NAMES: frozenset[str] = frozenset(
    {
        "__pycache__",
        "agent-instructions.md",
        "agent.md",
        "agent_instructions.md",
        "agents.md",
        "assistant-instructions.md",
        "assistant_instructions.md",
        "claude.md",
        "copilot-instructions.md",
        "gemini.md",
        "node_modules",
        "playwright-report",
        "test-results",
        "thumbs.db",
        "venv",
    }
)
_DEFAULT_PRIVATE_PATH_PREFIXES: tuple[str, ...] = ("docs/notes/",)
_DEFAULT_PRIVATE_EVIDENCE_RE = re.compile(r"(receipt|screenshot|\.log$)", re.IGNORECASE)
_DEFAULT_EXCLUDED_CONTENT_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"\[\s*virtual\s+event\s*\]", re.IGNORECASE),
)

ALLOWED_PREFERENCE_CHOICES: frozenset[str] = frozenset({"left", "right", "tie", "both_reject"})
TRANSIENT_INFRA_ERROR_CODES: frozenset[str] = frozenset(
    {
        "container_start_failed",
        "http_429",
        "http_502",
        "http_503",
        "http_504",
        "infra_timeout",
        "network_error",
        "provider_unavailable",
        "rate_limited",
        "sandbox_oom",
    }
)
CAPABILITY_ERROR_CODES: frozenset[str] = frozenset(
    {
        "agent_timeout",
        "invalid_output",
        "model_refusal",
        "nonzero_exit",
        "policy_refusal",
        "verification_failed",
    }
)
_TRANSIENT_STDERR_RE = re.compile(
    r"(?:429\b|502\b|503\b|504\b|rate[- ]limit|service unavailable|out of memory|oomkilled|"
    r"connection reset|temporary failure in name resolution)",
    re.IGNORECASE,
)


def _is_strict_int(value: Any) -> TypeGuard[int]:
    return type(value) is int


def _sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _require_schema_version(record: Any, label: str) -> dict[str, Any]:
    """Refuse a saved record this harness cannot read before anything acts on it."""

    version = record.get("schema_version") if isinstance(record, Mapping) else None
    if not _is_strict_int(version) or version != SCHEMA_VERSION:
        raise ValueError(
            f"{label} must declare integer schema_version == {SCHEMA_VERSION}, got {version!r}"
        )
    return dict(record)


def _read_saved_record(path: Path) -> dict[str, Any]:
    return _require_schema_version(json.loads(path.read_text(encoding="utf-8")), path.name)


def _write_saved_record(path: Path, record: Mapping[str, Any]) -> None:
    """Replace a record in one step, so an interrupted write leaves the last complete one."""

    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_name(f".{path.name}.{os.getpid()}.tmp")
    try:
        with partial.open("w", encoding="utf-8") as handle:
            handle.write(json.dumps(record, indent=2, sort_keys=True) + "\n")
            handle.flush()
            os.fsync(handle.fileno())
        partial.replace(path)
    finally:
        partial.unlink(missing_ok=True)


def _find_repo_root(start: Path) -> Path:
    resolved = start.resolve()
    for candidate in (resolved, *resolved.parents):
        if (candidate / "contracts" / "portfolio-primitives-v1.json").is_file():
            return candidate
        if (candidate / ".git").exists():
            return candidate
    harness_root = Path(__file__).resolve().parents[1]
    if (harness_root / "contracts" / "portfolio-primitives-v1.json").is_file() or (
        harness_root / ".git"
    ).exists():
        return harness_root
    return resolved


def _load_boundary_policy(
    task_dir: Path, contract_path: Path | None = None
) -> tuple[frozenset[str], tuple[str, ...], re.Pattern[str], tuple[re.Pattern[str], ...]]:
    resolved = contract_path
    if resolved is None:
        candidate = _find_repo_root(task_dir) / "contracts" / "portfolio-primitives-v1.json"
        resolved = candidate if candidate.is_file() else None
    if resolved is None or not resolved.is_file():
        return (
            _DEFAULT_PRIVATE_SEGMENT_NAMES,
            _DEFAULT_PRIVATE_PATH_PREFIXES,
            _DEFAULT_PRIVATE_EVIDENCE_RE,
            _DEFAULT_EXCLUDED_CONTENT_PATTERNS,
        )

    payload = json.loads(resolved.read_text(encoding="utf-8"))
    boundary = payload.get("public_artifact_boundary", {})
    segments = frozenset(
        str(name).casefold()
        for name in boundary.get("private_segment_names", _DEFAULT_PRIVATE_SEGMENT_NAMES)
    )
    prefixes = tuple(
        str(prefix)
        for prefix in boundary.get("private_path_prefixes", _DEFAULT_PRIVATE_PATH_PREFIXES)
    )
    evidence_re = re.compile(
        str(boundary.get("private_evidence_pattern", _DEFAULT_PRIVATE_EVIDENCE_RE.pattern)),
        re.IGNORECASE,
    )
    markers = boundary.get("excluded_content_markers", [])
    content_patterns = (
        tuple(
            re.compile(str(item["pattern"]), re.IGNORECASE)
            for item in markers
            if isinstance(item, Mapping) and isinstance(item.get("pattern"), str)
        )
        or _DEFAULT_EXCLUDED_CONTENT_PATTERNS
    )
    return segments, prefixes, evidence_re, content_patterns


def _load_ignore_patterns(ignore_file: Path) -> list[str]:
    if not ignore_file.is_file():
        return []
    return [
        line.strip()
        for line in ignore_file.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]


def _matches_pattern(normalized: str, parts: Sequence[str], pattern: str) -> bool:
    cleaned = pattern.strip("/")
    if not cleaned:
        return False
    if pattern.endswith("/"):
        return (
            normalized == cleaned
            or normalized.startswith(f"{cleaned}/")
            or any(fnmatch.fnmatch(part, cleaned) for part in parts)
        )
    if fnmatch.fnmatch(normalized, cleaned):
        return True
    return "/" not in cleaned and any(fnmatch.fnmatch(part, cleaned) for part in parts)


def _is_ignored(rel_posix: str, patterns: Sequence[str]) -> bool:
    normalized = rel_posix.strip("/")
    parts = normalized.split("/")
    return any(_matches_pattern(normalized, parts, pattern) for pattern in patterns)


def _iter_non_ignored_files(
    root: Path,
    *,
    ignore_patterns: Sequence[str] = (),
    exclude_relpaths: frozenset[str] = frozenset(),
) -> list[tuple[str, Path]]:
    if not root.is_dir():
        return []
    entries: list[tuple[str, Path]] = []
    for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
        dirnames.sort()
        filenames.sort()
        base = Path(dirpath)
        dirnames[:] = [
            name
            for name in dirnames
            if (rel := (base / name).relative_to(root).as_posix()) not in exclude_relpaths
            and not _is_ignored(rel, ignore_patterns)
        ]
        for filename in filenames:
            file_path = base / filename
            rel_file = file_path.relative_to(root).as_posix()
            if rel_file in exclude_relpaths or _is_ignored(rel_file, ignore_patterns):
                continue
            if file_path.is_file() and not file_path.is_symlink():
                entries.append((rel_file, file_path))
    return sorted(entries, key=lambda item: item[0])


class _DigestUpdater(Protocol):
    def update(self, data: bytes, /) -> None: ...


def _hash_part(hasher: _DigestUpdater, label: str, data: bytes) -> None:
    encoded_label = label.encode("utf-8")
    hasher.update(f"{len(encoded_label)}:".encode("ascii"))
    hasher.update(encoded_label)
    hasher.update(b":")
    hasher.update(f"{len(data)}:".encode("ascii"))
    hasher.update(data)
    hasher.update(b"\x00")


def _sha256_tree(
    root: Path,
    *,
    ignore_patterns: Sequence[str] = (),
    exclude_relpaths: frozenset[str] = frozenset(),
    domain: str = "eval-tree/v1",
) -> str:
    hasher = hashlib.sha256()
    _hash_part(hasher, "domain", domain.encode("utf-8"))
    for rel_file, file_path in _iter_non_ignored_files(
        root, ignore_patterns=ignore_patterns, exclude_relpaths=exclude_relpaths
    ):
        _hash_part(hasher, f"file:{rel_file}", file_path.read_bytes())
    return hasher.hexdigest()


def _normalize_artifact_relpath(raw_path: str) -> str:
    if not isinstance(raw_path, str) or not raw_path.strip():
        raise ValueError("Artifact path must be a non-empty string")
    cleaned = raw_path.strip().replace("\\", "/")
    if cleaned.startswith(("/logs/agent", "/logs/verifier")):
        raise ValueError(
            f"Artifact path {raw_path!r} must lie outside /logs/agent and /logs/verifier"
        )
    if cleaned.startswith(f"{DEFAULT_WORKSPACE_DIR}/"):
        cleaned = cleaned[len(DEFAULT_WORKSPACE_DIR) + 1 :]
    elif cleaned == DEFAULT_WORKSPACE_DIR or cleaned.startswith("/"):
        raise ValueError(
            f"Artifact path {raw_path!r} must be workspace-relative or under /workspace"
        )

    parts = [part for part in cleaned.split("/") if part not in ("", ".")]
    if not parts or any(part == ".." for part in parts):
        raise ValueError(f"Artifact path {raw_path!r} escapes workspace root")
    normalized = "/".join(parts)
    if normalized in {"logs/agent", "logs/verifier"} or normalized.startswith(
        ("logs/agent/", "logs/verifier/")
    ):
        raise ValueError(
            f"Artifact path {raw_path!r} must lie outside /logs/agent and /logs/verifier"
        )
    return normalized


def _paths_overlap(path_a: str, path_b: str) -> bool:
    return path_a == path_b or path_a.startswith(f"{path_b}/") or path_b.startswith(f"{path_a}/")


def _parse_dockerfile_instructions(path: Path) -> list[tuple[str, str]]:
    merged: list[str] = []
    buffer = ""
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not buffer and (not stripped or stripped.startswith("#")):
            continue
        if stripped.endswith("\\"):
            buffer += stripped[:-1].rstrip() + " "
            continue
        merged.append((buffer + stripped).strip())
        buffer = ""
    if buffer.strip():
        merged.append(buffer.strip())
    return [
        (parts[0].upper(), parts[1].strip() if len(parts) > 1 else "")
        for entry in merged
        if (parts := entry.split(None, 1))
    ]


def _check_from_instruction(rest: str, label: str, stage_aliases: set[str]) -> list[str]:
    filtered = [token for token in rest.split() if not token.startswith("--")]
    if not filtered:
        return [f"{label}: FROM instruction is missing an image reference"]
    image_ref = filtered[0]
    if len(filtered) >= 3 and filtered[1].upper() == "AS":
        stage_aliases.add(filtered[2])
    if image_ref.lower() != "scratch" and image_ref not in stage_aliases:
        if not _PINNED_IMAGE_RE.fullmatch(image_ref):
            return [f"{label}: FROM image {image_ref!r} must be pinned with @sha256:<64-hex>"]
    return []


def _check_copy_instruction(
    directive: str, rest: str, label: str, forbid_copy_dirs: tuple[str, ...]
) -> list[str]:
    tokens = rest.split()
    if any(token.startswith("--from=") for token in tokens):
        return []
    positional = [token for token in tokens if not token.startswith("--")]
    sources = positional[:-1] if len(positional) >= 2 else positional
    errors: list[str] = []
    for source in sources:
        norm = source.strip("\"'").replace("\\", "/")
        parts = [part for part in norm.split("/") if part not in ("", ".")]
        if any(part in forbid_copy_dirs for part in parts):
            errors.append(
                f"{label}: {directive} source {source!r} must not include tests/ or solution/"
            )
    return errors


def _check_final_user(last_user: str | None, expected: str, label: str) -> list[str]:
    if not last_user:
        return [f"{label}: missing non-root USER instruction"]
    if last_user.casefold() == "root" or last_user == "0" or last_user.startswith("0:"):
        return [f"{label}: final USER {last_user!r} must not be root"]
    if last_user.split(":", 1)[0] != expected:
        return [f"{label}: final USER {last_user!r} does not match [agent].user {expected!r}"]
    return []


def _check_dockerfile(
    path: Path,
    *,
    label: str,
    forbid_copy_dirs: tuple[str, ...] = (),
    require_non_root_user: str | None = None,
) -> list[str]:
    if not path.is_file():
        return [f"Missing required {label}: {path.name}"]

    errors: list[str] = []
    from_count = 0
    stage_aliases: set[str] = set()
    last_user: str | None = None

    for directive, rest in _parse_dockerfile_instructions(path):
        if directive == "FROM":
            from_count += 1
            errors.extend(_check_from_instruction(rest, label, stage_aliases))
        elif directive in {"COPY", "ADD"} and forbid_copy_dirs:
            errors.extend(_check_copy_instruction(directive, rest, label, forbid_copy_dirs))
        elif directive == "USER":
            last_user = rest.split()[0] if rest.split() else ""

    if from_count == 0:
        errors.append(f"{label}: Dockerfile must contain at least one FROM instruction")
    if require_non_root_user is not None:
        errors.extend(_check_final_user(last_user, require_non_root_user, label))
    return errors


def _iter_string_values(value: Any, prefix: str = "") -> list[tuple[str, str]]:
    if isinstance(value, str):
        return [(prefix, value)]
    found: list[tuple[str, str]] = []
    if isinstance(value, Mapping):
        for key, item in value.items():
            child_prefix = f"{prefix}.{key}" if prefix else str(key)
            found.extend(_iter_string_values(item, child_prefix))
    elif isinstance(value, list):
        for idx, item in enumerate(value):
            found.extend(_iter_string_values(item, f"{prefix}[{idx}]"))
    return found


def _strip_markup(text: str, break_separator: str, tag_separator: str) -> str:
    without_comments = _HTML_COMMENT_RE.sub("", text)
    without_breaks = _HTML_BREAK_TAG_RE.sub(break_separator, without_comments)
    return _HTML_TAG_RE.sub(tag_separator, without_breaks)


def _text_representations(text: str) -> list[str]:
    """Return the raw, decoded, rendered and feed forms of a text.

    The decoded form keeps tags and comments, so an encoded marker inside an attribute is found.
    The next one replaces its tags with spaces. The rendered and feed forms drop comments and
    tags, first joined and then spaced only at line and block breaks.
    scripts/PublicContentMarkers.mjs builds the same forms with a smaller entity list.
    """
    decoded = html.unescape(html.unescape(text))
    forms = [text, decoded, _HTML_TAG_RE.sub(" ", decoded)]
    for separators in (("", ""), (" ", "")):
        rendered = html.unescape(_strip_markup(text, *separators))
        forms += [rendered, html.unescape(_strip_markup(rendered, *separators))]
    return forms


def _contains_excluded_marker(text: str, patterns: Sequence[re.Pattern[str]]) -> bool:
    forms = _text_representations(text)
    return any(pattern.search(form) for form in forms for pattern in patterns)


def _check_boundary_file(
    file_path: Path,
    rel_file: str,
    *,
    segments: frozenset[str],
    prefixes: tuple[str, ...],
    evidence_re: re.Pattern[str],
    content_patterns: tuple[re.Pattern[str], ...],
) -> list[str]:
    if file_path.is_symlink():
        return [f"Public boundary violation: symlink file {rel_file!r}"]
    errors: list[str] = []
    name = file_path.name
    if name == ".evalignore" and rel_file not in {"tests/.evalignore", "solution/.evalignore"}:
        errors.append(f".evalignore is restricted to tests/ and solution/, found at {rel_file!r}")
    elif name.startswith(".") and name not in {".evalignore", ".nojekyll"}:
        errors.append(f"Public boundary violation: disallowed dotfile {rel_file!r}")
    if name.casefold() in segments:
        errors.append(f"Public boundary violation: private filename {rel_file!r}")
    if any(rel_file.startswith(prefix) for prefix in prefixes):
        errors.append(f"Public boundary violation: private path prefix {rel_file!r}")
    if evidence_re.search(rel_file):
        errors.append(f"Public boundary violation: private evidence filename {rel_file!r}")
    try:
        content = file_path.read_text(encoding="utf-8")
    except UnicodeDecodeError:
        return errors
    if _LOCAL_USER_PATH_RE.search(content):
        errors.append(f"Public boundary violation: local host path in {rel_file!r}")
    if _contains_excluded_marker(content, content_patterns):
        errors.append(f"Public boundary violation: excluded content marker in {rel_file!r}")
    return errors


def _check_public_boundary(task_dir: Path, contract_path: Path | None = None) -> list[str]:
    errors: list[str] = []
    segments, prefixes, evidence_re, content_patterns = _load_boundary_policy(
        task_dir, contract_path
    )
    for dirpath, dirnames, filenames in os.walk(task_dir, followlinks=False):
        dirnames.sort()
        filenames.sort()
        base = Path(dirpath)
        kept: list[str] = []
        for dirname in dirnames:
            dir_path = base / dirname
            rel_dir = dir_path.relative_to(task_dir).as_posix()
            if dir_path.is_symlink():
                errors.append(f"Public boundary violation: symlink directory {rel_dir!r}")
            elif dirname.startswith(".") or dirname.casefold() in segments:
                errors.append(f"Public boundary violation: disallowed directory {rel_dir!r}")
            elif any(rel_dir.startswith(prefix.rstrip("/")) for prefix in prefixes):
                errors.append(f"Public boundary violation: private path prefix {rel_dir!r}")
            else:
                kept.append(dirname)
        dirnames[:] = kept
        for filename in filenames:
            file_path = base / filename
            rel_file = file_path.relative_to(task_dir).as_posix()
            errors.extend(
                _check_boundary_file(
                    file_path,
                    rel_file,
                    segments=segments,
                    prefixes=prefixes,
                    evidence_re=evidence_re,
                    content_patterns=content_patterns,
                )
            )
    return errors


def _validate_artifact_list(raw_artifacts: Any, *, label: str) -> tuple[list[str], list[str]]:
    if not isinstance(raw_artifacts, list) or not raw_artifacts:
        return [], [f"{label}: must declare a non-empty list of artifacts"]
    errors: list[str] = []
    normalized: list[str] = []
    for item in raw_artifacts:
        try:
            rel = _normalize_artifact_relpath(item)
        except ValueError as exc:
            errors.append(f"{label}: {exc}")
            continue
        for existing in normalized:
            if _paths_overlap(existing, rel):
                errors.append(f"{label}: overlapping artifacts {existing!r} and {rel!r}")
        normalized.append(rel)
    return normalized, errors


def _lint_agent_user(agent: Any) -> tuple[str | None, list[str]]:
    if not isinstance(agent, Mapping):
        return None, ["task.toml must include an [agent] table"]
    raw_user = agent.get("user")
    if not isinstance(raw_user, str) or not raw_user.strip():
        return None, ["[agent].user must be a non-empty non-root username"]
    cleaned = raw_user.strip()
    if cleaned.casefold() == "root" or cleaned == "0" or cleaned.startswith("0:"):
        return None, ["[agent].user must not be root"]
    return cleaned, []


def _lint_config_roles(config: Mapping[str, Any]) -> tuple[str | None, list[str]]:
    errors: list[str] = []
    if not _is_strict_int(config.get("schema_version")) or config.get("schema_version") != 1:
        errors.append("task.toml must declare integer schema_version = 1")
    metadata = config.get("metadata")
    if not isinstance(metadata, Mapping) or not isinstance(metadata.get("lint"), Mapping):
        errors.append("task.toml must include a [metadata.lint] table")
    verifier = config.get("verifier")
    if not isinstance(verifier, Mapping):
        errors.append("task.toml must include a [verifier] table")
    else:
        if verifier.get("environment_mode") != "separate":
            errors.append("[verifier].environment_mode must be 'separate'")
        if verifier.get("network_mode") != "no-network":
            errors.append("[verifier].network_mode must be 'no-network'")
    agent_user, agent_errors = _lint_agent_user(config.get("agent"))
    errors.extend(agent_errors)
    for key_path, value in _iter_string_values(config):
        if _FORBIDDEN_ROUTE_MODIFIER_RE.search(value):
            errors.append(
                f"task.toml field {key_path!r} contains forbidden model route modifier "
                "(:online or @preset/)"
            )
    return agent_user, errors


def _lint_single_step(root: Path, idx: int, step: Any, seen_ids: set[str]) -> list[str]:
    if not isinstance(step, Mapping):
        return [f"steps[{idx}] must be a table"]
    step_id = step.get("id")
    if not isinstance(step_id, str) or not step_id.strip():
        return [f"steps[{idx}].id must be a non-empty string"]
    errors: list[str] = []
    if step_id in seen_ids:
        errors.append(f"Duplicate step id: {step_id!r}")
    seen_ids.add(step_id)
    if not (root / "steps" / step_id / "instruction.md").is_file():
        errors.append(f"Missing step instruction: steps/{step_id}/instruction.md")
    if "min_reward" in step:
        min_reward = step.get("min_reward")
        if isinstance(min_reward, bool) or not isinstance(min_reward, (int, float)):
            errors.append(f"steps[{idx}].min_reward must be numeric")
        elif not 0 <= float(min_reward) <= 1:
            errors.append(f"steps[{idx}].min_reward must be between 0 and 1")
    if "artifacts" in step:
        _, step_art_errors = _validate_artifact_list(
            step.get("artifacts"), label=f"steps[{idx}].artifacts"
        )
        errors.extend(step_art_errors)
    return errors


def _lint_steps_and_artifacts(root: Path, config: Mapping[str, Any]) -> list[str]:
    raw_steps = config.get("steps")
    if raw_steps is None:
        errors = [] if (root / "instruction.md").is_file() else ["Missing required instruction.md"]
        _, art_errors = _validate_artifact_list(config.get("artifacts"), label="artifacts")
        return [*errors, *art_errors]
    if not isinstance(raw_steps, list) or not raw_steps:
        return ["[[steps]] must be a non-empty list when present"]

    errors = []
    if config.get("multi_step_reward_strategy", "mean") not in {"mean", "final"}:
        errors.append("multi_step_reward_strategy must be 'mean' or 'final'")
    seen_ids: set[str] = set()
    for idx, step in enumerate(raw_steps):
        errors.extend(_lint_single_step(root, idx, step, seen_ids))
    if "artifacts" in config:
        _, art_errors = _validate_artifact_list(config["artifacts"], label="artifacts")
        errors.extend(art_errors)
    elif any("artifacts" not in step for step in raw_steps if isinstance(step, Mapping)):
        errors.append(
            "Multi-step tasks must declare top-level artifacts or per-step artifacts for every step"
        )
    return errors


def lint_task(task_dir: Path | str, *, contract_path: Path | None = None) -> dict[str, Any]:
    """Statically verify a task package against isolation, pinning, and boundary contracts."""

    root = Path(task_dir).resolve()
    task_id = root.name
    task_toml = root / "task.toml"
    if not task_toml.is_file():
        return {"passed": False, "task_id": task_id, "errors": ["Missing required task.toml"]}
    try:
        config = tomllib.loads(task_toml.read_text(encoding="utf-8"))
    except (OSError, tomllib.TOMLDecodeError) as exc:
        return {
            "passed": False,
            "task_id": task_id,
            "errors": [f"Failed to parse task.toml: {exc}"],
        }

    metadata = config.get("metadata")
    if (
        isinstance(metadata, Mapping)
        and isinstance(metadata.get("id"), str)
        and metadata["id"].strip()
    ):
        task_id = metadata["id"].strip()

    agent_user, errors = _lint_config_roles(config)
    errors.extend(
        _check_dockerfile(
            root / "environment" / "Dockerfile",
            label="environment/Dockerfile",
            forbid_copy_dirs=("tests", "solution"),
            require_non_root_user=agent_user,
        )
    )
    errors.extend(_check_dockerfile(root / "tests" / "Dockerfile", label="tests/Dockerfile"))
    if not (root / "solution" / "solve.sh").is_file():
        errors.append("Missing required solution/solve.sh")
    if not (root / "tests" / "test.sh").is_file():
        errors.append("Missing required tests/test.sh")
    errors.extend(_lint_steps_and_artifacts(root, config))
    errors.extend(_check_public_boundary(root, contract_path=contract_path))
    return {"passed": len(errors) == 0, "task_id": task_id, "errors": errors, "warnings": []}


def _strip_dangerous_mode_bits(mode: int) -> int:
    return mode & ~(stat.S_ISUID | stat.S_ISGID | stat.S_ISVTX)


def _filter_tar_member(
    member: tarfile.TarInfo, target_root: Path
) -> tuple[tarfile.TarInfo | None, dict[str, str] | None]:
    if member.isfifo() or member.ischr() or member.isblk() or member.isdev():
        return None, {"path": member.name, "reason": "special_file"}
    try:
        filtered = tarfile.data_filter(member, str(target_root))
    except tarfile.FilterError:
        reason = (
            "symlink_escapes_root"
            if (member.issym() or member.islnk())
            else "blocked_by_data_filter"
        )
        return None, {"path": member.name, "reason": reason}
    if filtered.issym() or filtered.islnk():
        link_dest = (target_root / Path(filtered.name).parent / filtered.linkname).resolve()
        if not link_dest.is_relative_to(target_root):
            return None, {"path": member.name, "reason": "symlink_escapes_root"}
    if filtered.mode is not None:
        filtered.mode = _strip_dangerous_mode_bits(filtered.mode)
    return filtered, None


def _extract_sanitized_tar_stream(stream: io.BytesIO, target_workspace: Path) -> dict[str, Any]:
    target_root = target_workspace.resolve()
    target_root.mkdir(parents=True, exist_ok=True)
    transferred: list[dict[str, Any]] = []
    dropped: list[dict[str, str]] = []

    stream.seek(0)
    with tarfile.open(fileobj=stream, mode="r:") as archive:
        for member in archive.getmembers():
            safe_member, drop_entry = _filter_tar_member(member, target_root)
            if drop_entry is not None or safe_member is None:
                if drop_entry is not None:
                    dropped.append(drop_entry)
                continue
            archive.extract(safe_member, path=target_root, filter="data")
            dest_path = target_root / safe_member.name
            if safe_member.isfile() and dest_path.is_file():
                os.chmod(dest_path, _strip_dangerous_mode_bits(os.stat(dest_path).st_mode))
                raw_bytes = dest_path.read_bytes()
                transferred.append(
                    {
                        "path": dest_path.relative_to(target_root).as_posix(),
                        "sha256": _sha256_bytes(raw_bytes),
                        "size_bytes": len(raw_bytes),
                    }
                )
    transferred.sort(key=lambda item: item["path"])
    return {"transferred_files": transferred, "dropped_entries": dropped}


def extract_sanitized_tar(archive_path: Path | str, target_workspace: Path | str) -> dict[str, Any]:
    """Extract an existing tar archive into a fresh workspace using tarfile.data_filter."""

    return _extract_sanitized_tar_stream(
        io.BytesIO(Path(archive_path).read_bytes()), Path(target_workspace)
    )


def _pack_symlink_entry(
    archive: tarfile.TarFile,
    *,
    rel: str,
    entry_path: Path,
    artifact_root: Path,
    dropped: list[dict[str, str]],
) -> None:
    link_target = os.readlink(entry_path)
    resolved = (entry_path.parent / link_target).resolve()
    if os.path.isabs(link_target) or not resolved.is_relative_to(artifact_root):
        dropped.append({"path": rel, "reason": "symlink_escapes_root"})
        return
    info = tarfile.TarInfo(name=rel)
    info.type = tarfile.SYMTYPE
    info.linkname = link_target
    info.mode = 0o777
    archive.addfile(info)


def _pack_artifact_entry(
    archive: tarfile.TarFile,
    *,
    source_root: Path,
    artifact_root: Path,
    entry_path: Path,
    dropped: list[dict[str, str]],
) -> None:
    rel = entry_path.relative_to(source_root).as_posix()
    mode = os.lstat(entry_path).st_mode
    if stat.S_ISFIFO(mode) or stat.S_ISSOCK(mode) or stat.S_ISBLK(mode) or stat.S_ISCHR(mode):
        dropped.append({"path": rel, "reason": "special_file"})
        return
    if stat.S_ISLNK(mode):
        _pack_symlink_entry(
            archive, rel=rel, entry_path=entry_path, artifact_root=artifact_root, dropped=dropped
        )
        return
    if stat.S_ISDIR(mode):
        info = tarfile.TarInfo(name=rel)
        info.type = tarfile.DIRTYPE
        info.mode = _strip_dangerous_mode_bits(stat.S_IMODE(mode)) or 0o755
        archive.addfile(info)
        return
    if stat.S_ISREG(mode):
        data = entry_path.read_bytes()
        info = tarfile.TarInfo(name=rel)
        info.type = tarfile.REGTYPE
        info.size = len(data)
        info.mode = _strip_dangerous_mode_bits(stat.S_IMODE(mode)) or 0o644
        archive.addfile(info, io.BytesIO(data))
        return
    dropped.append({"path": rel, "reason": "unsupported_entry"})


def _pack_single_artifact(
    archive: tarfile.TarFile,
    *,
    source_root: Path,
    rel_artifact: str,
    dropped: list[dict[str, str]],
) -> None:
    candidate = source_root / rel_artifact
    if not candidate.exists() and not candidate.is_symlink():
        dropped.append({"path": rel_artifact, "reason": "missing_artifact"})
        return
    is_real_dir = candidate.is_dir() and not candidate.is_symlink()
    artifact_root = candidate.resolve() if is_real_dir else candidate.parent.resolve()
    if not artifact_root.is_relative_to(source_root):
        dropped.append({"path": rel_artifact, "reason": "symlink_escapes_root"})
        return
    _pack_artifact_entry(
        archive,
        source_root=source_root,
        artifact_root=artifact_root,
        entry_path=candidate,
        dropped=dropped,
    )
    if not is_real_dir:
        return
    for dirpath, dirnames, filenames in os.walk(candidate, followlinks=False):
        dirnames.sort()
        filenames.sort()
        base = Path(dirpath)
        for name in (*dirnames, *filenames):
            _pack_artifact_entry(
                archive,
                source_root=source_root,
                artifact_root=artifact_root,
                entry_path=base / name,
                dropped=dropped,
            )


def transfer_sanitized_artifacts(
    source_workspace: Path | str,
    target_workspace: Path | str,
    artifacts: Sequence[str],
) -> dict[str, Any]:
    """Pack declared artifacts from the agent workspace into a clean verifier sandbox."""

    source_root = Path(source_workspace).resolve()
    target_root = Path(target_workspace).resolve()
    target_root.mkdir(parents=True, exist_ok=True)
    normalized = [_normalize_artifact_relpath(item) for item in artifacts]

    dropped_pack: list[dict[str, str]] = []
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:") as archive:
        for rel_artifact in normalized:
            _pack_single_artifact(
                archive, source_root=source_root, rel_artifact=rel_artifact, dropped=dropped_pack
            )
    extracted = _extract_sanitized_tar_stream(buffer, target_root)
    return {
        "transferred_files": extracted["transferred_files"],
        "dropped_entries": [*dropped_pack, *extracted["dropped_entries"]],
    }


def compute_verifier_sha256(task_dir: Path | str) -> str:
    """Compute a deterministic SHA-256 digest over verifier files staged for verification."""

    tests_dir = Path(task_dir).resolve() / "tests"
    ignore_patterns = _load_ignore_patterns(tests_dir / ".evalignore")
    return _sha256_tree(
        tests_dir, ignore_patterns=ignore_patterns, exclude_relpaths=frozenset({".evalignore"})
    )


def _compute_context_sha256(root: Path) -> str:
    hasher = hashlib.sha256()
    _hash_part(hasher, "domain", b"eval-context/v1")
    for rel in ("task.toml", "instruction.md"):
        candidate = root / rel
        if candidate.is_file():
            _hash_part(hasher, f"file:{rel}", candidate.read_bytes())
        else:
            _hash_part(hasher, f"missing:{rel}", b"")
    steps_dir = root / "steps"
    if steps_dir.is_dir():
        _hash_part(
            hasher,
            "tree:steps",
            _sha256_tree(steps_dir, domain="eval-tree/steps/v1").encode("ascii"),
        )
    else:
        _hash_part(hasher, "missing:steps", b"")
    env_dir = root / "environment"
    if env_dir.is_dir():
        _hash_part(
            hasher,
            "tree:environment",
            _sha256_tree(
                env_dir,
                exclude_relpaths=frozenset({"Dockerfile"}),
                domain="eval-tree/environment/v1",
            ).encode("ascii"),
        )
    else:
        _hash_part(hasher, "missing:environment", b"")
    return hasher.hexdigest()


def compute_assembly_fingerprint(
    task_dir: Path | str,
    *,
    solution_variant: str = "1",
    model_route: str = "oracle/reference",
) -> dict[str, str]:
    """Compute the 3-axis agentic assembly fingerprint: context, tools, and model route."""

    if _FORBIDDEN_ROUTE_MODIFIER_RE.search(model_route):
        raise ValueError(
            f"Model route {model_route!r} uses a forbidden modifier (:online or @preset/)"
        )
    root = Path(task_dir).resolve()
    solution_dir = root / "solution"
    ignore_patterns = _load_ignore_patterns(solution_dir / ".evalignore")
    tools_hasher = hashlib.sha256()
    _hash_part(tools_hasher, "domain", b"eval-tools/v1")
    _hash_part(
        tools_hasher,
        "tree:solution",
        _sha256_tree(
            solution_dir,
            ignore_patterns=ignore_patterns,
            exclude_relpaths=frozenset({".evalignore"}),
            domain="eval-tree/solution/v1",
        ).encode("ascii"),
    )
    _hash_part(tools_hasher, "variant", solution_variant.encode("utf-8"))
    return {
        "context_sha256": _compute_context_sha256(root),
        "tools_sha256": tools_hasher.hexdigest(),
        "model_route": model_route,
    }


def validate_reward_payload(payload: Mapping[str, Any]) -> dict[str, Any]:
    """Validate reward.json against schema_version=1 and all-pass binary blocking semantics."""

    schema_version = payload.get("schema_version")
    if not _is_strict_int(schema_version) or schema_version != SCHEMA_VERSION:
        raise ValueError("reward.json must declare integer schema_version == 1")
    reward = payload.get("reward")
    if not _is_strict_int(reward) or reward not in (0, 1):
        raise ValueError("reward.json must declare binary integer reward (0 or 1)")
    blocking = payload.get("blocking_failures")
    if not _is_strict_int(blocking) or blocking < 0:
        raise ValueError("reward.json must declare non-negative integer blocking_failures")
    if (blocking > 0 and reward != 0) or (reward == 1 and blocking != 0):
        raise ValueError(
            "all-pass blocking gate violated: reward == 1 requires blocking_failures == 0"
        )
    result = dict(payload)
    for count_key in ("checks_passed", "checks_total", "advisory_failures"):
        if count_key in result:
            val = result[count_key]
            if not _is_strict_int(val) or val < 0:
                raise ValueError(f"reward.json {count_key!r} must be a non-negative integer")
    return result


def _stage_directory(
    source_dir: Path,
    dest_dir: Path,
    *,
    ignore_patterns: Sequence[str] = (),
    exclude_relpaths: frozenset[str] = frozenset(),
) -> None:
    dest_dir.mkdir(parents=True, exist_ok=True)
    for rel_file, src_file in _iter_non_ignored_files(
        source_dir, ignore_patterns=ignore_patterns, exclude_relpaths=exclude_relpaths
    ):
        dst_file = dest_dir / rel_file
        dst_file.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src_file, dst_file)


def _stop_process_group(process: subprocess.Popen[bytes]) -> None:
    # The group is already gone when the script left nothing running. macOS reports a group
    # that holds only finished processes as a permission error.
    with contextlib.suppress(ProcessLookupError, PermissionError):
        os.killpg(process.pid, signal.SIGKILL)
    # Popen.wait takes a lock that an interrupted wait may never have released, so a second
    # call can block forever. Collect the process directly instead.
    if process.returncode is None:
        exit_code = -signal.SIGKILL
        with contextlib.suppress(ChildProcessError):
            exit_code = os.waitstatus_to_exitcode(os.waitpid(process.pid, 0)[1])
        process.returncode = exit_code


def _run_script(script: Path, *, cwd: Path, env: Mapping[str, str], label: str) -> tuple[int, str]:
    """Run a task script within the time limit, then stop what is left of its process group.

    A service that a step's setup.sh starts therefore ends with setup.sh. A job that moves to a
    session or process group of its own is not stopped and can outlive the run.
    """

    timed_out = False
    # A file, because a background process can hold a pipe open after its script has ended.
    with tempfile.TemporaryFile() as stderr_file:
        process = subprocess.Popen(
            ["/bin/bash", str(script)],
            cwd=str(cwd),
            env=dict(env),
            stdout=subprocess.DEVNULL,
            stderr=stderr_file,
            start_new_session=True,
        )
        try:
            process.wait(timeout=SCRIPT_TIMEOUT_SECONDS)
        except subprocess.TimeoutExpired:
            timed_out = True
        finally:
            _stop_process_group(process)
        stderr_file.seek(0)
        stderr = stderr_file.read().decode("utf-8", errors="replace").strip()
    if timed_out:
        raise TimeoutError(
            f"{label} exceeded the {SCRIPT_TIMEOUT_SECONDS:g} second limit: "
            f"{stderr[-STDERR_TAIL_CHARS:]}"
        )
    return process.returncode, stderr


def _run_bash_script(script: Path, *, cwd: Path, env: Mapping[str, str], label: str) -> None:
    exit_code, stderr = _run_script(script, cwd=cwd, env=env, label=label)
    if exit_code != 0:
        raise RuntimeError(f"{label} failed (exit={exit_code}): {stderr}")


def _run_verifier(
    *,
    task_dir: Path,
    verifier_workspace: Path,
    verifier_logs_dir: Path,
    step_id: str | None = None,
) -> dict[str, Any]:
    verifier_logs_dir.mkdir(parents=True, exist_ok=True)
    reward_path = verifier_logs_dir / "reward.json"
    if reward_path.exists():
        reward_path.unlink()

    repo_root = _find_repo_root(task_dir)
    tests_src = task_dir / "tests"
    ignore_patterns = _load_ignore_patterns(tests_src / ".evalignore")
    with tempfile.TemporaryDirectory(prefix="eval-verifier-tests-") as tmp_tests:
        staged_tests = Path(tmp_tests)
        _stage_directory(
            tests_src,
            staged_tests,
            ignore_patterns=ignore_patterns,
            exclude_relpaths=frozenset({".evalignore"}),
        )
        env = {
            **os.environ,
            "EVAL_WORKSPACE_DIR": str(verifier_workspace),
            "EVAL_TESTS_DIR": str(staged_tests),
            "EVAL_VERIFIER_LOGS_DIR": str(verifier_logs_dir),
            "PYTHONPATH": str(repo_root),
            "PYTHONDONTWRITEBYTECODE": "1",
            "PYTHON_BIN": sys.executable,
        }
        if step_id is not None:
            env["EVAL_STEP_ID"] = step_id
        exit_code, stderr = _run_script(
            staged_tests / "test.sh", cwd=verifier_workspace, env=env, label="tests/test.sh"
        )

    if not reward_path.is_file():
        raise ValueError(f"Verifier did not emit reward.json (exit={exit_code}): {stderr}")
    validated = validate_reward_payload(json.loads(reward_path.read_text(encoding="utf-8")))
    validated["verifier_exit_code"] = exit_code
    return validated


def _grade_saved_artifacts(
    *, task_dir: Path, artifacts_dir: Path, artifacts: Sequence[str], step_id: str | None = None
) -> dict[str, Any]:
    with tempfile.TemporaryDirectory(prefix="eval-verifier-ws-") as tmp_verifier:
        verifier_root = Path(tmp_verifier)
        verifier_ws = verifier_root / "workspace"
        transfer_sanitized_artifacts(artifacts_dir, verifier_ws, artifacts)
        return _run_verifier(
            task_dir=task_dir,
            verifier_workspace=verifier_ws,
            verifier_logs_dir=verifier_root / "logs",
            step_id=step_id,
        )


def _run_single_step_oracle(
    *,
    root: Path,
    task_id: str,
    config: Mapping[str, Any],
    agent_workspace: Path,
    artifacts_out: Path,
    solution_variant: str,
    verifier_sha256: str,
    assembly: Mapping[str, str],
) -> dict[str, Any]:
    artifacts = list(config["artifacts"])
    agent_env = {
        **os.environ,
        "EVAL_WORKSPACE_DIR": str(agent_workspace),
        "SOLUTION": str(solution_variant),
        "PYTHON_BIN": sys.executable,
    }
    _run_bash_script(
        root / "solution" / "solve.sh",
        cwd=agent_workspace,
        env=agent_env,
        label="solution/solve.sh",
    )
    transfer = transfer_sanitized_artifacts(agent_workspace, artifacts_out, artifacts)
    reward_payload = _grade_saved_artifacts(
        task_dir=root, artifacts_dir=artifacts_out, artifacts=artifacts
    )
    manifest = {
        "schema_version": SCHEMA_VERSION,
        "task_id": task_id,
        "multi_step": False,
        "artifacts": artifacts,
        "files": transfer["transferred_files"],
        "dropped_entries": transfer["dropped_entries"],
    }
    _write_saved_record(artifacts_out / "manifest.json", manifest)
    return {
        "schema_version": SCHEMA_VERSION,
        "task_id": task_id,
        "mode": "oracle",
        "solution_variant": str(solution_variant),
        "verifier_sha256": verifier_sha256,
        "assembly": dict(assembly),
        "reward": reward_payload["reward"],
        "reward_valid": True,
        "error_classification": classify_trial_error(),
        "blocking_failures": reward_payload["blocking_failures"],
        "checks_passed": reward_payload.get("checks_passed", 0),
        "checks_total": reward_payload.get("checks_total", 0),
        "advisory_failures": reward_payload.get("advisory_failures", 0),
        "verifier_details": reward_payload,
        "steps": [],
    }


def _aggregate_step_reward(
    strategy: str,
    step_results: Sequence[Mapping[str, Any]],
    total_declared: int,
    stopped_early: bool,
) -> float:
    if strategy == "final":
        if stopped_early or len(step_results) < total_declared or not step_results:
            return 0.0
        return float(step_results[-1]["reward"])
    return sum(float(item["reward"]) for item in step_results) / total_declared


def _below_min_reward(step: Mapping[str, Any], reward_payload: Mapping[str, Any]) -> bool:
    min_reward = step.get("min_reward")
    return min_reward is not None and float(reward_payload["reward"]) < float(min_reward)


def _run_multi_step_oracle(
    *,
    root: Path,
    task_id: str,
    config: Mapping[str, Any],
    agent_workspace: Path,
    artifacts_out: Path,
    solution_variant: str,
    verifier_sha256: str,
    assembly: Mapping[str, str],
) -> dict[str, Any]:
    raw_steps: list[Mapping[str, Any]] = list(config["steps"])
    strategy = str(config.get("multi_step_reward_strategy", "mean"))
    step_results: list[dict[str, Any]] = []
    manifest_steps: list[dict[str, Any]] = []
    stopped_early = False

    for index, step in enumerate(raw_steps):
        step_id = str(step["id"])
        step_artifacts = list(step.get("artifacts", config.get("artifacts", [])))
        workdir_rel = step.get("workdir")
        step_workdir = (
            agent_workspace / str(workdir_rel)
            if isinstance(workdir_rel, str) and workdir_rel.strip()
            else agent_workspace
        )
        step_workdir.mkdir(parents=True, exist_ok=True)
        agent_env = {
            **os.environ,
            "EVAL_WORKSPACE_DIR": str(agent_workspace),
            "EVAL_STEP_ID": step_id,
            "EVAL_STEP_INDEX": str(index),
            "SOLUTION": str(solution_variant),
            "PYTHON_BIN": sys.executable,
        }
        setup_script = root / "steps" / step_id / "setup.sh"
        if setup_script.is_file():
            _run_bash_script(
                setup_script, cwd=step_workdir, env=agent_env, label=f"steps/{step_id}/setup.sh"
            )
        _run_bash_script(
            root / "solution" / "solve.sh",
            cwd=step_workdir,
            env=agent_env,
            label=f"solution/solve.sh ({step_id})",
        )
        step_dir = artifacts_out / "steps" / step_id
        transfer = transfer_sanitized_artifacts(agent_workspace, step_dir, step_artifacts)
        reward_payload = _grade_saved_artifacts(
            task_dir=root, artifacts_dir=step_dir, artifacts=step_artifacts, step_id=step_id
        )
        step_results.append(
            {
                "step_id": step_id,
                "reward": reward_payload["reward"],
                "blocking_failures": reward_payload["blocking_failures"],
                "checks_passed": reward_payload.get("checks_passed", 0),
                "checks_total": reward_payload.get("checks_total", 0),
                "advisory_failures": reward_payload.get("advisory_failures", 0),
                "verifier_details": reward_payload,
            }
        )
        manifest_steps.append(
            {
                "step_id": step_id,
                "artifacts": step_artifacts,
                "files": transfer["transferred_files"],
                "dropped_entries": transfer["dropped_entries"],
            }
        )
        if _below_min_reward(step, reward_payload):
            stopped_early = True
            break

    manifest = {
        "schema_version": SCHEMA_VERSION,
        "task_id": task_id,
        "multi_step": True,
        "multi_step_reward_strategy": strategy,
        "steps": manifest_steps,
    }
    _write_saved_record(artifacts_out / "manifest.json", manifest)
    return {
        "schema_version": SCHEMA_VERSION,
        "task_id": task_id,
        "mode": "oracle",
        "solution_variant": str(solution_variant),
        "verifier_sha256": verifier_sha256,
        "assembly": dict(assembly),
        "multi_step_reward_strategy": strategy,
        "stopped_early": stopped_early,
        "reward": _aggregate_step_reward(strategy, step_results, len(raw_steps), stopped_early),
        "reward_valid": True,
        "error_classification": classify_trial_error(),
        "blocking_failures": sum(item["blocking_failures"] for item in step_results),
        "checks_passed": sum(item["checks_passed"] for item in step_results),
        "checks_total": sum(item["checks_total"] for item in step_results),
        "advisory_failures": sum(item["advisory_failures"] for item in step_results),
        "steps": step_results,
    }


def run_oracle_trial(
    task_dir: Path | str,
    output_dir: Path | str,
    *,
    solution_variant: str = "1",
    model_route: str = "oracle/reference",
) -> dict[str, Any]:
    """Run an oracle trial in isolated agent and verifier workspaces and persist artifacts."""

    root = Path(task_dir).resolve()
    lint_report = lint_task(root)
    if not lint_report["passed"]:
        raise ValueError(f"Task failed lint before oracle run: {lint_report['errors']}")

    config = tomllib.loads((root / "task.toml").read_text(encoding="utf-8"))
    verifier_sha256 = compute_verifier_sha256(root)
    assembly = compute_assembly_fingerprint(
        root, solution_variant=solution_variant, model_route=model_route
    )

    out_root = Path(output_dir).resolve()
    artifacts_out = out_root / "artifacts"
    # Saved results must not outlive the artifacts they describe.
    for name in ("result.json", "regrade_result.json"):
        (out_root / name).unlink(missing_ok=True)
    if artifacts_out.exists():
        shutil.rmtree(artifacts_out)
    artifacts_out.mkdir(parents=True, exist_ok=True)

    with tempfile.TemporaryDirectory(prefix="eval-agent-ws-") as tmp_agent:
        agent_workspace = Path(tmp_agent)
        _stage_directory(
            root / "environment", agent_workspace, exclude_relpaths=frozenset({"Dockerfile"})
        )
        runner = _run_single_step_oracle if config.get("steps") is None else _run_multi_step_oracle
        result = runner(
            root=root,
            task_id=lint_report["task_id"],
            config=config,
            agent_workspace=agent_workspace,
            artifacts_out=artifacts_out,
            solution_variant=solution_variant,
            verifier_sha256=verifier_sha256,
            assembly=assembly,
        )

    _write_saved_record(out_root / "result.json", result)
    return result


def _verify_saved_manifest_files(base_dir: Path, files: Sequence[Mapping[str, Any]]) -> None:
    for entry in files:
        rel_path = str(entry["path"])
        expected_hash = str(entry["sha256"])
        candidate = base_dir / rel_path
        if not candidate.is_file():
            raise ValueError(f"Saved artifact missing from manifest: {rel_path!r}")
        actual_hash = _sha256_bytes(candidate.read_bytes())
        if actual_hash != expected_hash:
            raise ValueError(
                f"Saved artifact digest mismatch for {rel_path!r}: "
                f"expected {expected_hash}, got {actual_hash}"
            )


def _load_declared_steps(root: Path) -> list[Mapping[str, Any]]:
    config = tomllib.loads((root / "task.toml").read_text(encoding="utf-8"))
    return list(config.get("steps") or [])


def _regrade_multi_step(
    *,
    root: Path,
    original_result: Mapping[str, Any],
    artifacts_root: Path,
    manifest: Mapping[str, Any],
    new_verifier_sha256: str,
) -> dict[str, Any]:
    strategy = str(manifest.get("multi_step_reward_strategy", "mean"))
    declared_steps = _load_declared_steps(root)
    saved_steps: list[Mapping[str, Any]] = list(manifest.get("steps", []))
    # A step that never ran still counts against the trial.
    stopped_early = len(saved_steps) < len(declared_steps)
    saved_ids = [str(entry["step_id"]) for entry in saved_steps]
    declared_ids = [str(step["id"]) for step in declared_steps]
    finished_every_step = original_result.get("stopped_early") is False
    if (
        not declared_ids
        or saved_ids != declared_ids[: len(saved_ids)]
        or (stopped_early and finished_every_step)
    ):
        raise ValueError(f"Saved steps {saved_ids} do not match the declared steps {declared_ids}")

    for step_entry in saved_steps:
        _verify_saved_manifest_files(
            artifacts_root / "steps" / str(step_entry["step_id"]), step_entry.get("files", [])
        )
    step_results: list[dict[str, Any]] = []
    for step, step_entry in zip(declared_steps, saved_steps, strict=False):
        step_id = str(step_entry["step_id"])
        reward_payload = _grade_saved_artifacts(
            task_dir=root,
            artifacts_dir=artifacts_root / "steps" / step_id,
            artifacts=list(step_entry["artifacts"]),
            step_id=step_id,
        )
        step_results.append(
            {
                "step_id": step_id,
                "reward": reward_payload["reward"],
                "blocking_failures": reward_payload["blocking_failures"],
                "checks_passed": reward_payload.get("checks_passed", 0),
                "checks_total": reward_payload.get("checks_total", 0),
                "advisory_failures": reward_payload.get("advisory_failures", 0),
                "verifier_details": reward_payload,
            }
        )
        if _below_min_reward(step, reward_payload):
            stopped_early = True
            break
    return {
        "schema_version": SCHEMA_VERSION,
        "task_id": original_result["task_id"],
        "mode": "regrade",
        "solution_variant": original_result.get("solution_variant"),
        "verifier_sha256": new_verifier_sha256,
        "regraded_from_verifier_sha256": original_result["verifier_sha256"],
        "assembly": original_result["assembly"],
        "multi_step_reward_strategy": strategy,
        "stopped_early": stopped_early,
        "reward": _aggregate_step_reward(
            strategy, step_results, len(declared_steps), stopped_early
        ),
        "reward_valid": True,
        "error_classification": classify_trial_error(),
        "blocking_failures": sum(item["blocking_failures"] for item in step_results),
        "checks_passed": sum(item["checks_passed"] for item in step_results),
        "checks_total": sum(item["checks_total"] for item in step_results),
        "advisory_failures": sum(item["advisory_failures"] for item in step_results),
        "steps": step_results,
    }


def _regrade_target(saved_root: Path, output_dir: Path | str | None) -> Path:
    """Choose where a regrade goes without replacing the result of an original run."""

    if output_dir is None:
        return saved_root / "regrade_result.json"
    target = Path(output_dir).resolve() / "result.json"
    if target.is_file() and _read_saved_record(target).get("mode") != "regrade":
        raise ValueError(f"Regrade refused: {target} holds the original trial result")
    return target


def regrade_trial(
    task_dir: Path | str,
    trial_dir: Path | str,
    *,
    output_dir: Path | str | None = None,
) -> dict[str, Any]:
    """Re-score saved trial artifacts offline without rerunning solution/solve.sh."""

    root = Path(task_dir).resolve()
    saved_root = Path(trial_dir).resolve()
    original_result = _read_saved_record(saved_root / "result.json")
    artifacts_root = saved_root / "artifacts"
    manifest = _read_saved_record(artifacts_root / "manifest.json")
    target_file = _regrade_target(saved_root, output_dir)
    new_verifier_sha256 = compute_verifier_sha256(root)

    if manifest.get("multi_step"):
        regraded = _regrade_multi_step(
            root=root,
            original_result=original_result,
            artifacts_root=artifacts_root,
            manifest=manifest,
            new_verifier_sha256=new_verifier_sha256,
        )
    else:
        if _load_declared_steps(root):
            raise ValueError("Saved single-step trial does not match the declared steps")
        _verify_saved_manifest_files(artifacts_root, manifest.get("files", []))
        reward_payload = _grade_saved_artifacts(
            task_dir=root, artifacts_dir=artifacts_root, artifacts=list(manifest["artifacts"])
        )
        regraded = {
            "schema_version": SCHEMA_VERSION,
            "task_id": original_result["task_id"],
            "mode": "regrade",
            "solution_variant": original_result.get("solution_variant"),
            "verifier_sha256": new_verifier_sha256,
            "regraded_from_verifier_sha256": original_result["verifier_sha256"],
            "assembly": original_result["assembly"],
            "reward": reward_payload["reward"],
            "reward_valid": True,
            "error_classification": classify_trial_error(),
            "blocking_failures": reward_payload["blocking_failures"],
            "checks_passed": reward_payload.get("checks_passed", 0),
            "checks_total": reward_payload.get("checks_total", 0),
            "advisory_failures": reward_payload.get("advisory_failures", 0),
            "verifier_details": reward_payload,
            "steps": [],
        }

    _write_saved_record(target_file, regraded)
    return regraded


def _load_trial_result(source: Path | str | Mapping[str, Any]) -> Mapping[str, Any]:
    if isinstance(source, (Path, str)):
        path = Path(source)
        target = path / "result.json" if path.is_dir() else path
        return _read_saved_record(target)
    return _require_schema_version(source, "Trial result")


def compare_assembly_ablation(
    baseline: Path | str | Mapping[str, Any],
    candidate: Path | str | Mapping[str, Any],
) -> dict[str, Any]:
    """Compare two trials under a pinned verifier and detect single-axis vs confounded changes."""

    base = _load_trial_result(baseline)
    cand = _load_trial_result(candidate)
    base_verifier = base.get("verifier_sha256")
    cand_verifier = cand.get("verifier_sha256")
    if not isinstance(base_verifier, str) or base_verifier != cand_verifier:
        raise ValueError(
            "Moving-goalpost comparison refused: verifier_sha256 differs between "
            f"baseline ({base_verifier!r}) and candidate ({cand_verifier!r})"
        )

    base_assembly = base.get("assembly", {})
    cand_assembly = cand.get("assembly", {})
    axis_keys = (
        ("context", "context_sha256"),
        ("tools", "tools_sha256"),
        ("model_route", "model_route"),
    )
    varied_axes = [
        axis for axis, field in axis_keys if base_assembly.get(field) != cand_assembly.get(field)
    ]
    base_reward = base.get("reward") if base.get("reward_valid", True) else None
    cand_reward = cand.get("reward") if cand.get("reward_valid", True) else None
    reward_delta = (
        round(float(cand_reward) - float(base_reward), 6)
        if base_reward is not None and cand_reward is not None
        else None
    )
    return {
        "schema_version": SCHEMA_VERSION,
        "task_id": base.get("task_id"),
        "verifier_sha256": base_verifier,
        "varied_axes": varied_axes,
        "single_axis": varied_axes[0] if len(varied_axes) == 1 else None,
        "confounded": len(varied_axes) > 1,
        "baseline_reward": base_reward,
        "candidate_reward": cand_reward,
        "reward_delta": reward_delta,
        "blocking_failures_delta": int(cand.get("blocking_failures", 0))
        - int(base.get("blocking_failures", 0)),
        "checks_passed_delta": int(cand.get("checks_passed", 0))
        - int(base.get("checks_passed", 0)),
    }


def _extract_blind_payload(trial: Mapping[str, Any]) -> dict[str, Any]:
    if (
        trial.get("reward_valid") is not True
        or trial.get("stopped_early")
        or int(trial.get("blocking_failures", 1)) != 0
    ):
        raise ValueError(
            "Blind pairwise comparison requires passing, complete trials with "
            "blocking_failures == 0"
        )
    payload: dict[str, Any] = {
        "artifacts": trial.get("artifacts", {}),
        "checks_passed": trial.get("checks_passed"),
        "checks_total": trial.get("checks_total"),
    }
    if "output_excerpt" in trial:
        payload["output_excerpt"] = trial["output_excerpt"]
    return payload


def prepare_pairwise_comparison(
    trial_a: Mapping[str, Any],
    trial_b: Mapping[str, Any],
    *,
    seed: str,
    comparison_id: str | None = None,
) -> dict[str, Any]:
    """Package two passing trials into a position-debiased blind left/right comparison."""

    payload_a = _extract_blind_payload(trial_a)
    payload_b = _extract_blind_payload(trial_b)
    id_a = str(trial_a.get("trial_id") or trial_a.get("solution_variant") or "trial-a")
    id_b = str(trial_b.get("trial_id") or trial_b.get("solution_variant") or "trial-b")
    digest = _sha256_bytes(f"{seed}:{id_a}:{id_b}".encode())
    swap = int(digest[0], 16) % 2 == 1
    resolved_id = comparison_id or f"cmp-{digest[:12]}"
    left_payload, right_payload = (payload_b, payload_a) if swap else (payload_a, payload_b)
    blinding_key = {"left": id_b, "right": id_a} if swap else {"left": id_a, "right": id_b}
    return {
        "schema_version": SCHEMA_VERSION,
        "comparison_id": resolved_id,
        "task_id": trial_a.get("task_id") or trial_b.get("task_id"),
        "blind_prompt": {
            "comparison_id": resolved_id,
            "left": left_payload,
            "right": right_payload,
        },
        "blinding_key": blinding_key,
    }


def _parse_preferences(path: Path, saved: bytes) -> list[Mapping[str, Any]]:
    records: list[Mapping[str, Any]] = []
    for number, line in enumerate(saved.splitlines(), start=1):
        if not line.strip():
            continue
        try:
            record = json.loads(line)
        except ValueError as exc:
            raise ValueError(f"{path} line {number} is not valid JSON: {exc}") from exc
        if not isinstance(record, dict):
            raise ValueError(f"{path} line {number} is not a preference record")
        records.append(record)
    return records


def _append_preference(path: Path, entry: Mapping[str, Any]) -> None:
    """Add one ledger line, or nothing when the same choice is already the current one."""

    # Unbuffered, so a failed write cannot be retried when the file closes.
    with path.open("a+b", buffering=0) as ledger:
        fcntl.flock(ledger, fcntl.LOCK_EX)
        ledger.seek(0)
        saved = ledger.read()
        current = _current_preferences(_parse_preferences(path, saved))
        if current.get(str(entry["comparison_id"])) == entry:
            return
        separator = b"\n" if saved and not saved.endswith(b"\n") else b""
        line = separator + json.dumps(entry, sort_keys=True).encode("utf-8") + b"\n"
        try:
            if ledger.write(line) != len(line):
                raise OSError(f"Could not write a complete preference to {path}")
        except BaseException:
            ledger.truncate(len(saved))
            raise


def record_pairwise_preference(
    ledger_path: Path | str,
    *,
    comparison_id: str,
    choice: str,
    rationale: str,
    blinding_key: Mapping[str, str] | None = None,
) -> dict[str, Any]:
    """Append one blind pairwise human preference to a JSONL ledger.

    Repeating the current choice adds nothing. A changed choice is a new line, and the latest
    line for a comparison is the one that counts.
    """

    if choice not in ALLOWED_PREFERENCE_CHOICES:
        raise ValueError(f"Unsupported preference choice {choice!r}")
    cleaned = rationale.strip()
    if not cleaned:
        raise ValueError("Pairwise preference requires a non-empty rationale")
    entry: dict[str, Any] = {
        "schema_version": SCHEMA_VERSION,
        "comparison_id": comparison_id,
        "choice": choice,
        "rationale": cleaned,
    }
    if blinding_key is not None and choice in {"left", "right"}:
        entry["preferred_trial_id"] = blinding_key.get(choice)
    path = Path(ledger_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    _append_preference(path, entry)
    return entry


def _current_preferences(
    records: Sequence[Mapping[str, Any]],
) -> dict[str, Mapping[str, Any]]:
    """Keep the latest preference for each comparison, in the order comparisons first appear."""

    current: dict[str, Mapping[str, Any]] = {}
    for record in records:
        # Preference files published with a task carry no version.
        if "schema_version" in record:
            _require_schema_version(record, "Preference")
        if record["choice"] not in ALLOWED_PREFERENCE_CHOICES:
            raise ValueError(f"Unsupported preference choice {record['choice']!r}")
        current[str(record["comparison_id"])] = record
    return current


def _score_decisive_pair(
    cmp_id: str,
    choice: str,
    rubric_scores: Mapping[str, Mapping[str, Mapping[str, bool]]],
) -> tuple[str, int, int]:
    scores = rubric_scores.get(cmp_id)
    if not isinstance(scores, Mapping):
        raise ValueError(f"Missing rubric scores for comparison {cmp_id!r}")
    left_passed = sum(1 for value in scores.get("left", {}).values() if value is True)
    right_passed = sum(1 for value in scores.get("right", {}).values() if value is True)
    if left_passed == right_passed:
        return "tie", left_passed, right_passed
    agreed = (choice == "left" and left_passed > right_passed) or (
        choice == "right" and right_passed > left_passed
    )
    return ("agreement" if agreed else "reversal"), left_passed, right_passed


def evaluate_rubric_alignment(
    preferences: Path | str | Sequence[Mapping[str, Any]],
    rubric_scores: Mapping[str, Mapping[str, Mapping[str, bool]]],
) -> dict[str, Any]:
    """Score candidate binary rubric criteria against the current pairwise preferences."""

    if isinstance(preferences, (Path, str)):
        ledger = Path(preferences)
        records = _parse_preferences(ledger, ledger.read_bytes())
    else:
        records = list(preferences)

    counts = {"decisive": 0, "agreements": 0, "reversals": 0, "human_ties": 0, "both_reject": 0}
    unexplained_ties: list[dict[str, Any]] = []
    grouped_ties: dict[str, list[str]] = {}

    for cmp_id, record in _current_preferences(records).items():
        choice = str(record["choice"])
        rationale = str(record.get("rationale", "")).strip()
        if choice == "tie":
            counts["human_ties"] += 1
        elif choice == "both_reject":
            counts["both_reject"] += 1
        else:
            counts["decisive"] += 1
            outcome, left_n, right_n = _score_decisive_pair(cmp_id, choice, rubric_scores)
            if outcome == "agreement":
                counts["agreements"] += 1
            elif outcome == "reversal":
                counts["reversals"] += 1
            else:
                unexplained_ties.append(
                    {
                        "comparison_id": cmp_id,
                        "choice": choice,
                        "rationale": rationale,
                        "left_passed": left_n,
                        "right_passed": right_n,
                    }
                )
                grouped_ties.setdefault(rationale, []).append(cmp_id)

    decisive = counts["decisive"]
    return {
        "schema_version": SCHEMA_VERSION,
        "decisive_pairs": decisive,
        "agreements": counts["agreements"],
        "reversals": counts["reversals"],
        "unexplained_tie_count": len(unexplained_ties),
        "human_ties": counts["human_ties"],
        "both_reject_count": counts["both_reject"],
        "agreement_rate": counts["agreements"] / decisive if decisive > 0 else None,
        "reversal_rate": counts["reversals"] / decisive if decisive > 0 else None,
        "unexplained_ties": unexplained_ties,
        "unexplained_ties_by_rationale": grouped_ties,
    }


def classify_trial_error(
    error_code: str | None = None, *, exit_code: int | None = None, stderr: str = ""
) -> dict[str, Any]:
    """Separate transient infrastructure failures from capability timeouts and refusals."""

    normalized = (
        error_code.strip().casefold()
        if isinstance(error_code, str) and error_code.strip()
        else None
    )
    if normalized in TRANSIENT_INFRA_ERROR_CODES or (
        normalized is None and stderr and _TRANSIENT_STDERR_RE.search(stderr)
    ):
        return {
            "category": "transient_infra",
            "reward_valid": False,
            "reward": None,
            "reason": normalized or "transient_stderr",
        }
    if (
        normalized in CAPABILITY_ERROR_CODES
        or normalized is not None
        or (exit_code is not None and exit_code != 0)
    ):
        return {
            "category": "capability_failure",
            "reward_valid": True,
            "reward": 0,
            "reason": normalized or f"exit_code_{exit_code}",
        }
    return {"category": "none", "reward_valid": True, "reward": None, "reason": "ok"}


def summarize_trials(trials: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """Aggregate trial outcomes while keeping invalid infrastructure trials out of mean reward."""

    valid_rewards: list[float] = []
    invalid_reasons: dict[str, int] = {}
    passed = 0
    failed_valid = 0
    for trial in trials:
        if trial.get("reward_valid") is False:
            err = trial.get("error_classification")
            reason = (
                str(err.get("reason"))
                if isinstance(err, Mapping) and err.get("reason")
                else "invalid_trial"
            )
            invalid_reasons[reason] = invalid_reasons.get(reason, 0) + 1
            continue
        reward_val = float(trial.get("reward", 0))
        valid_rewards.append(reward_val)
        if reward_val >= 1.0:
            passed += 1
        else:
            failed_valid += 1
    valid_trials = len(valid_rewards)
    return {
        "schema_version": SCHEMA_VERSION,
        "planned_trials": len(trials),
        "valid_trials": valid_trials,
        "invalid_trials": len(trials) - valid_trials,
        "passed_trials": passed,
        "failed_valid_trials": failed_valid,
        "mean_reward": sum(valid_rewards) / valid_trials if valid_trials > 0 else None,
        "invalid_reasons": invalid_reasons,
    }


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    lint_cmd = subparsers.add_parser("lint", help="Statically lint a task package")
    lint_cmd.add_argument("task_dir", type=Path)
    lint_cmd.add_argument("--contract", type=Path, default=None)

    oracle_cmd = subparsers.add_parser("oracle", help="Run an oracle trial for a task package")
    oracle_cmd.add_argument("task_dir", type=Path)
    oracle_cmd.add_argument("--output-dir", type=Path, required=True)
    oracle_cmd.add_argument("--solution", default="1")
    oracle_cmd.add_argument("--model-route", default="oracle/reference")

    regrade_cmd = subparsers.add_parser("regrade", help="Regrade saved trial artifacts offline")
    regrade_cmd.add_argument("task_dir", type=Path)
    regrade_cmd.add_argument("trial_dir", type=Path)
    regrade_cmd.add_argument("--output-dir", type=Path, default=None)

    ablation_cmd = subparsers.add_parser("ablation", help="Compare two trials under one verifier")
    ablation_cmd.add_argument("baseline", type=Path)
    ablation_cmd.add_argument("candidate", type=Path)
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    args = build_arg_parser().parse_args(argv)
    if args.command == "lint":
        report = lint_task(args.task_dir, contract_path=args.contract)
        print(json.dumps(report, indent=2, sort_keys=True))
        return 0 if report["passed"] else 1
    if args.command == "oracle":
        result = run_oracle_trial(
            args.task_dir,
            args.output_dir,
            solution_variant=args.solution,
            model_route=args.model_route,
        )
        print(json.dumps(result, indent=2, sort_keys=True))
        return 0 if float(result["reward"]) >= 1.0 else 1
    if args.command == "regrade":
        result = regrade_trial(args.task_dir, args.trial_dir, output_dir=args.output_dir)
        print(json.dumps(result, indent=2, sort_keys=True))
        return 0 if float(result["reward"]) >= 1.0 else 1
    print(
        json.dumps(
            compare_assembly_ablation(args.baseline, args.candidate), indent=2, sort_keys=True
        )
    )
    return 0


def _exit_on_signal(signum: int, _frame: object) -> NoReturn:
    raise SystemExit(128 + signum)


def _clean_up_on_signals() -> None:
    """Exit normally on signals that would end the process at once and leave its scripts behind."""

    for signum in (signal.SIGHUP, signal.SIGTERM):
        # A run started with nohup ignores the hangup and must keep going.
        if signal.getsignal(signum) is not signal.SIG_IGN:
            signal.signal(signum, _exit_on_signal)


if __name__ == "__main__":
    _clean_up_on_signals()
    raise SystemExit(main())
