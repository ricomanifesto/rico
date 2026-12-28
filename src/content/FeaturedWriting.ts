import { getCollection } from "astro:content";
import {
  renderSentrySearchEvaluationMarkdown,
  SENTRYSEARCH_EVALUATION_LEAD,
  SENTRYSEARCH_EVALUATION_OPENING_PARAGRAPHS,
  SENTRYSEARCH_EVALUATION_PATH,
  SENTRYSEARCH_EVALUATION_TITLE,
} from "@/lib/PublicMarkdown";
import { formatPublishedDate, getReadingMinutes, type WritingSummary } from "@/lib/writing";

export async function getWritingIndex() {
  const featured: WritingSummary = {
    title: SENTRYSEARCH_EVALUATION_TITLE,
    description: [SENTRYSEARCH_EVALUATION_LEAD, ...SENTRYSEARCH_EVALUATION_OPENING_PARAGRAPHS.slice(0, 2)].join(" "),
    href: SENTRYSEARCH_EVALUATION_PATH,
    publishedAt: null,
    publishedLabel: "Featured",
    readingMinutes: getReadingMinutes(renderSentrySearchEvaluationMarkdown()),
  };
  const posts = await getCollection("writing", ({ data }) => !data.draft);
  posts.sort(
    (left, right) =>
      right.data.publishedAt.valueOf() - left.data.publishedAt.valueOf() || left.id.localeCompare(right.id),
  );

  return [
    {
      summary: featured,
      topics: ["AI Evaluation", "Detection Engineering", "Security Engineering"],
      post: null,
    },
    ...posts.map((post) => ({
      summary: {
        title: post.data.title,
        description: post.data.description,
        href: `/writing/${post.id}/`,
        publishedAt: post.data.publishedAt.toISOString().slice(0, 10),
        publishedLabel: formatPublishedDate(post.data.publishedAt),
        readingMinutes: getReadingMinutes(post.body ?? ""),
      },
      topics: post.data.topics,
      post,
    })),
  ];
}
