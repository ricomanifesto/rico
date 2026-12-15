# How Rico Manifesto builds the site

Astro turns the portfolio and articles into static files in `dist/`.
The host serves those files directly. The linked demos and newsletter run separately.

## From a project record to a page

Each entry in `src/content/portfolio.ts` supplies the home page card, project details, and evidence links.
The project routes use `project.page.slug` to choose the output paths.
For example, the SentryDigest entry produces two files.

| Route source | Output |
| --- | --- |
| `src/pages/projects/[slug].astro` | `dist/projects/sentrydigest/index.html` |
| `src/pages/projects/[slug].md.ts` | `dist/projects/sentrydigest.md` |

The HTML route builds the page and its structured data.
The Markdown route passes the same entry to `renderProjectMarkdown` in `src/lib/public-markdown.ts`.
The SentrySearch evaluation has its own pair of routes under `src/pages/projects/sentrysearch/`.

## From an article to the archive

`src/content.config.ts` loads Markdown from `src/content/writing/` and validates the front matter.
The required fields are `title`, `description`, `publishedAt`, and an `image` with `path` and `alt`.
The collection defaults `draft` to false. Each route filters out drafts when it reads the collection.
A future publication date alone leaves an article visible.

| Consumer | What it uses |
| --- | --- |
| Home page | The three newest published entries by `publishedAt` |
| `/writing/` | The full archive of published entries |
| `/writing/<id>/` and `/writing/<id>.md` | The entry ID, metadata, and article body |
| `/rss.xml` | Summaries, publication dates, topics, and article links |
| `/sitemap.xml` | Canonical page URLs and the latest article dates from `updatedAt` or `publishedAt` |
| `/llms.txt` | Links to project and article pages and their Markdown versions |

The HTML route renders Markdown through Satteri. The configuration in `astro.config.mjs`
treats raw HTML as text and looks for responsive SVG diagrams under `public/images/writing/`.
For a diagram named `example.svg`, the build looks for `-dark-mobile`, `-dark`, and `-mobile` variants.
The Markdown route reads the article body directly, so check both formats when changing diagrams.

## What runs in the browser

`src/layouts/SiteLayout.astro` supplies canonical URLs, social metadata, and links to alternate formats.
Its inline script reads the saved theme from local storage and falls back to the system preference.
It also updates dark diagram sources when the reader changes themes.
On the home page, `src/pages/index.astro` renders the React app with the article summaries at build time.
The `client:idle` directive loads the interactive behavior when the browser is idle.

## Checking a change

Run `npm run surfaces` to check that the expected components declare the identifiers in
`contracts/portfolio-primitives-v1.json`. Then run `npm run build` followed by `npm run smoke`
to check the generated pages, metadata, links, and assets.
For a missing image at `/images/writing/`, compare the file under `public/images/writing/`
with its copy under `dist/images/writing/`. Files in `public/` ship even when the article is a draft.

See the [design decisions](DECISIONS.md) for the tradeoffs behind these routes.
