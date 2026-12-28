import { getCollection } from "astro:content";
import { projects } from "@/content/portfolio";

const staticPaths = [
  "/",
  "/privacy/",
  "/writing/",
  "/projects/sentrysearch/llm-evaluation/",
  ...projects.map((project) => `/projects/${project.page.slug}/`),
];

function sitemapLocation(path: string): string {
  const url = new URL("https://ricomanifesto.com");
  url.pathname = path;
  return url.href.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[character]!,
  );
}

export async function GET() {
  const posts = (await getCollection("writing", ({ data }) => !data.draft)).sort(
    (left, right) =>
      right.data.publishedAt.valueOf() - left.data.publishedAt.valueOf() || left.id.localeCompare(right.id),
  );
  const writingLastModified = posts
    .map((post) => post.data.updatedAt ?? post.data.publishedAt)
    .sort((left, right) => right.valueOf() - left.valueOf())[0];
  const entries = [
    ...staticPaths.map((path) => ({
      path,
      ...(path === "/writing/" && writingLastModified ? { lastModified: writingLastModified } : {}),
    })),
    ...posts.map((post) => ({
      path: `/writing/${post.id}/`,
      lastModified: post.data.updatedAt ?? post.data.publishedAt,
    })),
  ];
  const urls = entries
    .map(({ path, lastModified }) =>
      [
        "  <url>",
        `    <loc>${sitemapLocation(path)}</loc>`,
        ...(lastModified ? [`    <lastmod>${lastModified.toISOString().slice(0, 10)}</lastmod>`] : []),
        "  </url>",
      ].join("\n"),
    )
    .join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
