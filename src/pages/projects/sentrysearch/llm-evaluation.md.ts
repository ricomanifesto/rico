import { renderSentrySearchEvaluationMarkdown } from "@/lib/public-markdown";

export function GET() {
  const body = renderSentrySearchEvaluationMarkdown();

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
