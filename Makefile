.PHONY: setup check-python check-all

setup:
	npm ci
	uv sync --locked

check-python:
	uv run --locked ruff format --check scripts
	uv run --locked ruff check scripts
	uv run --locked mypy
	uv run --locked vulture
	uv run --locked pip-audit
	uv run --locked python scripts/generate-site-fonts.py --check
	uv run --locked ruff format --check evals
	uv run --locked ruff check evals
	uv run --locked mypy --strict evals/task_harness.py evals/test_task_evals.py
	uv run --locked mypy --strict evals/tasks/portfolio-proof-boundaries/tests/grade.py
	uv run --locked mypy --strict evals/tasks/editorial-pairwise-rubric-calibration/tests/grade.py
	uv run --locked mypy --strict evals/tasks/cross-portfolio-evidence-mesh/tests/grade.py
	uv run --locked vulture evals --min-confidence 90
	uv run --locked python -B -m unittest discover -s evals -p "test_*.py" -v

check-all: check-python
	npm run check
