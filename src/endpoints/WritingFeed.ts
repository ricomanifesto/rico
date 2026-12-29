import rss from "@astrojs/rss";
import { getCollection } from "astro:content";

export async function GET(context: { site: URL }) {
  const posts = (await getCollection("writing", ({ data }) => !data.draft)).sort(
    (left, right) =>
      right.data.publishedAt.valueOf() - left.data.publishedAt.valueOf() || left.id.localeCompare(right.id),
  );
  const selfUrl = new URL("/rss.xml", context.site).toString();

  return rss({
    title: "Rico Manifesto Writing",
    description: "Notes on threat hunting, security tooling, and building systems whose outputs you can check.",
    site: context.site,
    stylesheet: "/rss.css",
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
      dc: "http://purl.org/dc/elements/1.1/",
    },
    // Browsers no longer support XSLT, so rss.js builds the page people see at this address.
    customData: `<script xmlns="http://www.w3.org/1999/xhtml" src="/rss.js"></script><language>en-us</language><atom:link href="${selfUrl}" rel="self" type="application/rss+xml" /><dc:creator>Michael Rico</dc:creator>`,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.publishedAt,
      link: `/writing/${post.id}/`,
      categories: post.data.topics,
      customData: "<dc:creator>Michael Rico</dc:creator>",
    })),
  });
}
