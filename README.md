# ricomanifesto.com

This is Michael Rico's public portfolio for security, AI, and systems work.

**[Visit ricomanifesto.com](https://ricomanifesto.com)**

## What Is Here

The home page introduces Michael's work and links to four public projects:

- [SentrySearch](https://github.com/ricomanifesto/SentrySearch) ([Live](https://sentrysearch.ricomanifesto.com/)): threat research with linked sources and saved report review.
- [SentryDigest](https://github.com/ricomanifesto/SentryDigest) ([Live](https://sentrydigest.ricomanifesto.com/)): scheduled security-news briefings and dated issues.
- [SentryInsight](https://github.com/ricomanifesto/SentryInsight) ([Live](https://sentryinsight.ricomanifesto.com/)): exploitation reports with CVE and source evidence.
- [GRCInsight](https://github.com/ricomanifesto/GRCInsight) ([Live](https://grcinsight.ricomanifesto.com/)): GRC reports with framework mapping and publication history.

Each project has its own page with a plain-language description, repository, live demo, and evidence link. The shared project data lives in `src/content/portfolio.ts`.

Astro builds article pages, the RSS feed, sitemap entries, and structured metadata from the Markdown articles in `src/content/writing/`. The homepage and Writing archive also feature the [SentrySearch evaluation](https://ricomanifesto.com/projects/sentrysearch/llm-evaluation/) at its original project URL.

## Repository Layout

| Directory | What lives here |
| --- | --- |
| `src/` | Astro routes and layouts, React components, content, styles, and formatters |
| `public/` | Files served from the site root, including images, icons, font licences, and the RSS page stylesheet and script |
| `contracts/` | Shared definitions for portfolio elements and the Python verifier that checks for changes |
| `scripts/` | Icon and font generation, source checks, and validation of the built site |
| `evals/` | First-party agentic evaluation harness and offline comprehension/rubric task packages |
| `tests/` | Node unit tests in `unit/` and Playwright tests in `browser/` |
| `.github/workflows/` | Workflow validation, site checks, and GitHub Pages deployment |

See the [architecture](ARCHITECTURE.md) for the path from source to published files and the [design decisions](DECISIONS.md) for the tradeoffs. To report a vulnerability, follow the [security policy](SECURITY.md).

## Run It Locally

Use Node.js 22.23.4 or newer. For the full development setup, install Make and uv 0.12.0, then run the following from the repository root.

```bash
make setup
```

This runs `npm ci` and `uv sync --locked`. The Python development tools use Python 3.11 in `.venv`, which uv manages. To preview the site with Node alone, use the following commands instead.

```bash
npm ci
npm run dev
```

Astro prints the local URL when the development server starts.

## Stack

- Astro 7 for static pages, content collections, RSS, and sitemap generation.
- React 18 for the header and portfolio sections, rendered to HTML at build time.
- TypeScript 6 and Tailwind CSS 3.
- Playwright for desktop and mobile browser checks.

## Configuration

Local development and builds need no credentials or `.env` file. `astro.config.mjs` sets the site URL to `https://ricomanifesto.com` and uses trailing slashes for pages. These optional environment variables affect the checks.

| Variable | Default | When to set it |
| --- | --- | --- |
| `BUILD_OUTPUT_DIR` | `dist/` | Point `npm run smoke` at an existing build elsewhere. Astro still writes to `dist/`. |
| `RICO_ICON_CACHE_PATH` | `.cache/brand-icons-check-v1.json` | Give `npm run brand:icons:check` a separate cache file. Relative paths start at the repository root. |
| `CI` | Unset locally | Any nonempty value disables Playwright's reuse of a preview server on `127.0.0.1:5173`. Leave that port free when running in CI. |

## Validation

Run `npm test` for the unit suite. It covers library helpers, public content, project listings, icon caching, and rendering. For library tests alone, use `npm run test:lib`. Both commands use c8 to require at least 90% coverage for lines, branches, functions, and statements in each TypeScript file under `src/lib/`, including untested files.

```bash
make check-all
```

This runs `make check-python` followed by `npm run check`. The Python check runs Ruff for Python formatting, naming, imports and complexity. Strict mypy checks the deployment scripts and Vulture looks for dead code. The last script check generates the small font files again and compares them with the committed ones. Use `uv run --locked ruff format scripts` to apply Python formatting. The shared verifier in `contracts/` must match its published digest, so the format and lint commands target the scripts maintained here.

The JavaScript and TypeScript checks include Prettier on TypeScript modules under `src/`, Knip for unused files, exports and dependencies, and jscpd with a 1% duplicate-line limit across `src/` and `scripts/`. Run `npm run format` to apply formatting. The formatter leaves JSX whitespace unchanged by excluding `.tsx` files.

It then runs the unit suite, linting, Astro checks (`astro check`), and the TypeScript compiler (`tsc --noEmit`). It also checks accessibility, navigation, workflows, images, icons, and shared portfolio elements, builds the site, validates `dist/`, and runs Playwright in Chromium.

The browser tests run headless, so `npm run browser` installs only the Chromium headless shell. To watch the tests in a window, run `npx playwright install chromium` and then `npx playwright test --headed`.

To reproduce Vercel's build locally, run the release checks. The fetch tests still use `python3` and its standard library. Release checks omit Python development tools, the formatting, unused code and duplication checks, the library coverage suite, the separate TypeScript compiler step, and Playwright.

```bash
npm run check:release
```

Build and preview the production files locally.

```bash
npm run build
npm run preview
```

## Agentic Evaluations

Offline agentic evaluation task packages live under `evals/tasks/` and are
linted, executed, and regraded by [`evals/task_harness.py`](evals/task_harness.py):

- `evals/tasks/portfolio-proof-boundaries/`: Offline comprehension task over
  frozen `llms.txt` and project Markdown twins (`sentrysearch.md`,
  `llm-evaluation.md`, `sentryinsight.md`, `grcinsight.md`) verifying epistemic
  proof boundaries (28/28 automated checks without implying analyst sign-off,
  monotonic binary blocking gates over scalar Likert averages, and fail-closed
  scheduled report retention).
- `evals/tasks/editorial-pairwise-rubric-calibration/`: Blind pairwise `A vs B`
  technical-writing rubric calibration task requiring 100% decisive agreement,
  zero reversals, and zero unexplained ties across binary editorial criteria.

Each task package declares digest-pinned Dockerfiles, a non-root `agent` user
and a separate `no-network` verifier for a container runtime. `lint` checks
those declarations, but the harness never builds or starts a container. `oracle`
and `regrade` run the package's own scripts directly on your machine, as your
user and with its network access. The agent and the verifier get separate
temporary directories, and only artifacts that pass `tarfile.data_filter` move
between them. Run only packages you trust.

The harness also records 3-axis assembly fingerprints, regrades saved
`artifacts/manifest.json` without rerunning the agent, and supports
`tests/.evalignore` negative-control verifier self-tests. `make check-python` validates `evals/` with Ruff, strict mypy,
Vulture, and `unittest`.

## Deployment

Vercel builds run `npm run check:release` via `vercel.json`, enforcing content marker, rendering, lint, type, accessibility, navigation, workflow, asset, build, and `dist/` output smoke checks before promoting production releases.

For same-repository pull requests targeting `main`, pushes to `main`, and manual runs on `main`, GitHub Actions splits the checks into parallel jobs. `build` runs `npm audit --audit-level=high`, `make check-python` and `npm run check:site`, which is `npm run check` without the browser tests. The `dist/` it uploads is the one its smoke check inspected. `browser` runs `npm run browser` in two shards, each against its own build. High or critical findings fail the run, and the deployment waits for every job to pass. Fork pull requests receive the separate workflow syntax check. On `main`, `build` uploads `dist/` once its own checks pass, and the GitHub Pages rollback deploys only after every job succeeds. If a browser test fails there, use "Re-run failed jobs" or start a new manual run. "Re-run all jobs" uploads a second `dist/`, which the deployment does not accept.

Dependabot checks weekly for version updates and groups npm packages separately from GitHub Actions. Review each group manually before merging.

The public domain is served by Vercel, with Cloudflare providing authoritative DNS. GitHub Pages remains a separately deployed rollback, and `public/CNAME` preserves its custom-domain configuration.
