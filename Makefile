.PHONY: setup check-python check-all

setup:
	npm ci
	uv sync --locked

check-python:
	uv run --locked ruff format --check scripts
	uv run --locked ruff check scripts
	uv run --locked mypy
	uv run --locked vulture

check-all: check-python
	npm run check
