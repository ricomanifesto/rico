import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";
import { renderWritingMarkdown } from "@/lib/public-markdown";

interface WritingMarkdownProps {
  readonly post: CollectionEntry<"writing">;
}

export async function getStaticPaths() {
  const posts = await getCollection("writing", ({ data }) => !data.draft);

  return posts.map((post) => ({
    params: { slug: post.id },
    props: { post },
  }));
}

export const GET: APIRoute<WritingMarkdownProps> = ({ props }) => {
  const { post } = props;
  const body = renderWritingMarkdown({
    id: post.id,
    title: post.data.title,
    description: post.data.description,
    publishedAt: post.data.publishedAt,
    updatedAt: post.data.updatedAt,
    topics: post.data.topics,
    body: post.body,
  });

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
