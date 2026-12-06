import { getCollection } from "astro:content";
import { projects } from "@/content/portfolio";
import { renderLlmsTxt } from "@/lib/public-markdown";

export async function GET() {
  const posts = await getCollection("writing", ({ data }) => !data.draft);
  const body = renderLlmsTxt(
    projects,
    posts.map((post) => ({
      id: post.id,
      title: post.data.title,
      description: post.data.description,
      publishedAt: post.data.publishedAt,
      updatedAt: post.data.updatedAt,
      topics: post.data.topics,
    })),
  );

  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
