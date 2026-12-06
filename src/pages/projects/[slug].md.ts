import type { APIRoute } from "astro";
import { projects, type PortfolioProject } from "@/content/portfolio";
import { renderProjectMarkdown } from "@/lib/public-markdown";

interface ProjectMarkdownProps {
  readonly project: PortfolioProject;
}

export function getStaticPaths() {
  return projects.map((project) => ({
    params: { slug: project.page.slug },
    props: { project },
  }));
}

export const GET: APIRoute<ProjectMarkdownProps> = ({ props }) => {
  const body = renderProjectMarkdown(props.project);

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
};
