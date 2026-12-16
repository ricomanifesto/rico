import { renderSentrySearchEvaluationMarkdown } from "@/lib/PublicMarkdown";

export function GET() {
  const body = renderSentrySearchEvaluationMarkdown();

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
