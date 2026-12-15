# Design decisions

## Generate the site at build time

The portfolio and articles change when their source files change.
Astro builds the routes and copies public assets into a single directory that both Vercel and GitHub Pages can serve.
This keeps page requests independent of a database or application server.

A content update requires a new build and deployment. Hosting rules still differ.
For example, the redirects in `vercel.json` apply on Vercel. A GitHub Pages deployment only receives the contents of `dist/`.

## Give Markdown its own URL

A reader can open a project page in a browser or fetch a plain Markdown copy by URL.
Separate files let a static host serve both formats without inspecting request headers.
For example, `/projects/sentrydigest/` links to `/projects/sentrydigest.md` through an alternate link in the page head.

Both routes read the same project record, but their rendering code can diverge.
When adding a field, check the HTML template and the Markdown formatter.
When changing a slug, check the alternate link, sitemap, and `/llms.txt` against the [generated paths](ARCHITECTURE.md).
