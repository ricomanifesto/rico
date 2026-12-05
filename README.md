# ricomanifesto.com

This is Michael Rico's public portfolio for security, AI, and systems work.

**[Visit ricomanifesto.com](https://ricomanifesto.com)**

## What Is Here

The home page introduces Michael's work and links to four public projects:

- [SentrySearch](https://github.com/ricomanifesto/SentrySearch) ([Live](https://sentrysearch.ricomanifesto.com/)): threat research with linked sources and saved report review.
- [SentryDigest](https://github.com/ricomanifesto/SentryDigest) ([Live](https://sentrydigest.ricomanifesto.com/)): scheduled security-news briefings and dated issues.
- [SentryInsight](https://github.com/ricomanifesto/SentryInsight) ([Live](https://sentryinsight.ricomanifesto.com/)): exploitation reports with CVE and source evidence.
- [GRCInsight](https://github.com/ricomanifesto/GRCInsight) ([Live](https://grcinsight.ricomanifesto.com/)): GRC reports with framework mapping and publication history.

Each project has its own page with a plain-language description, stack, repository, live demo, and evidence link. The shared project data lives in `src/content/portfolio.ts`.

First-party articles live in `src/content/writing/`. Astro turns them into the writing archive, permanent article pages, RSS feed, sitemap entries, and structured metadata.

## Run It Locally

Use Node.js 22.12 or newer:

```bash
npm ci
npm run dev
```

Astro prints the local URL when the development server starts.

## Stack

- Astro 7 for static pages, content collections, RSS, and sitemap generation.
- React 18 for the interactive portfolio sections.
- TypeScript 6 and Tailwind CSS 3.
- Playwright for desktop and mobile browser checks.

## Validation

```bash
npm run check
```

The full check runs content marker and rendering unit tests, linting, Astro type checks, source-level accessibility, navigation, and workflow guards, image and icon checks, Playwright Chromium browser tests, a production build, and validation of the generated `dist/` directory.

To run the non-browser release gate used by Vercel builds:

```bash
npm run check:release
```

Run a local production preview with:

```bash
npm run build
npm run preview
```

## Deployment

Vercel builds run `npm run check:release` via `vercel.json`, enforcing content marker, rendering, lint, type, accessibility, navigation, workflow, asset, build, and `dist/` output smoke checks before promoting production releases.

GitHub Actions runs full `npm run check` (adding Playwright Chromium checks) for same-repository pull requests, pushes to `main`, and manual runs on `main`. Fork pull requests receive the separate workflow syntax check. Only a successful push or manual run on `main` uploads `dist/` and deploys the GitHub Pages rollback.

The public domain is served by Vercel, with Cloudflare providing authoritative DNS. GitHub Pages remains a separately deployed rollback, and `public/CNAME` preserves its custom-domain configuration.
