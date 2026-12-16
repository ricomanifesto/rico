// Keep the URLs of the machine-readable formats independent of module names.
const endpoints = {
  "/llms.txt": "./src/endpoints/ContextIndex.ts",
  "/rss.xml": "./src/endpoints/WritingFeed.ts",
  "/sitemap.xml": "./src/endpoints/Sitemap.ts",
  "/projects/[slug].md": "./src/endpoints/ProjectMarkdown.ts",
  "/projects/sentrysearch/llm-evaluation.md": "./src/endpoints/EvaluationMarkdown.ts",
  "/writing/[...slug].md": "./src/endpoints/WritingMarkdown.ts",
};

export const machineEndpoints = {
  name: "machine-endpoints",
  hooks: {
    "astro:config:setup"({ injectRoute }) {
      for (const [pattern, entrypoint] of Object.entries(endpoints)) {
        injectRoute({ pattern, entrypoint });
      }
    },
  },
};
