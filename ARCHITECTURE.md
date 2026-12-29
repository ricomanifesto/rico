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
| `src/endpoints/ProjectMarkdown.ts` | `dist/projects/sentrydigest.md` |

The HTML route builds the page and its structured data.
The Markdown route passes the same entry to `renderProjectMarkdown` in `src/lib/PublicMarkdown.ts`.
Astro discovers HTML pages under `src/pages/`. The integration in `src/endpoints/index.mjs` registers the Markdown, RSS, sitemap and text URLs with their handlers. Each handler in `src/endpoints/` is an entry point for Knip.
The SentrySearch evaluation pairs `src/pages/projects/sentrysearch/llm-evaluation.astro` with `src/endpoints/EvaluationMarkdown.ts`.

## From an article to the archive

`src/content.config.ts` loads Markdown from `src/content/writing/` and validates the front matter.
The required fields are `title`, `description`, `publishedAt`, and an `image` with `path` and `alt`.
The collection defaults `draft` to false. Each route filters out drafts when it reads the collection.
A future publication date alone leaves an article visible.

`src/content/FeaturedWriting.ts` puts the SentrySearch evaluation first on both Writing lists.
The essay keeps its project URL and uses “Featured” in place of a publication date.
The remaining entries come from the Markdown collection, newest first.

| Consumer | What it uses |
| --- | --- |
| Home page | The featured essay and the two newest published entries by `publishedAt` |
| `/writing/` | The featured essay and all published entries |
| `/writing/<id>/` and `/writing/<id>.md` | The entry ID, metadata, and article body |
| `/rss.xml` | Summaries, publication dates, topics, and article links |
| `/sitemap.xml` | Canonical page URLs and the latest article dates from `updatedAt` or `publishedAt` |
| `/llms.txt` | Links to project and article pages and their Markdown versions |

The HTML route renders Markdown through Satteri. The configuration in `astro.config.mjs`
treats raw HTML as text and looks for responsive SVG diagrams under `public/images/writing/`.
For a diagram named `example.svg`, the build looks for `-dark-mobile`, `-dark`, and `-mobile` variants.
Article sources link to the SVG files with relative paths so the diagrams also render in a repository preview.
Both the HTML processor and the Markdown formatter convert these paths to `/images/writing/` for publication.

## What runs in the browser

`src/layouts/SiteLayout.astro` supplies canonical URLs, social metadata, and links to alternate formats.
Its inline script reads the saved theme from local storage and falls back to the system preference.
The same script turns smooth scrolling off until the page has loaded or the reader clicks, so a link to a section opens the page at that section.
It also updates dark diagram sources when the reader changes themes.
While the page is scrolled, it adds a shadow to the header.
On the home page, `src/pages/index.astro` renders the static sections and article summaries at build time.
No React component hydrates in the browser. React only renders HTML during the build.
An inline script on that page marks the navigation link for the section in view.
The thresholds and class names for both scripts come from `src/content/navigation.ts`.
Without these scripts, the header keeps the active link from the build and every link still works.

## Fonts

Every page preloads small Open Sans and Roboto Slab files from `src/assets/fonts/`.
`scripts/generate-site-fonts.py` makes them from the installed font packages. They hold only the characters listed
in that script, and Open Sans keeps weights 400 to 700. The files are committed, so a build does not need Python.
Their licences are in `public/fonts/`.
The full Latin files stay declared in `src/index.css`. A browser downloads one only when a page uses a character or
heading weight the small files lack.

`npm run smoke` names a page whose text needs another character. The browser tests also cover characters written as
named entities, such as `&eacute;`, and heading weights. Headings have small files for weights 400 and 500 only,
so a bold word inside a heading needs a weight 700 file added to the script and to `src/index.css`.

After changing the script or updating a font package, run the command below and copy the `unicode-range` it prints
into `src/index.css`. `make check-python` fails when the files or ranges are out of date.

```bash
uv run --locked python scripts/generate-site-fonts.py
```

## Checking a change

Run `npm run surfaces` to check that the expected components declare the identifiers in
`contracts/portfolio-primitives-v1.json`. Then run `npm run build` followed by `npm run smoke`
to check the generated pages, metadata, links, and assets.
For a missing image at `/images/writing/`, compare the file under `public/images/writing/`
with its copy under `dist/images/writing/`. Files in `public/` ship even when the article is a draft.

See the [design decisions](DECISIONS.md) for the tradeoffs behind these routes.
