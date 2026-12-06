import { projectActionLinkBehavior, projects } from "../content/portfolio";
import type { ProjectActionLink as ProjectActionLinkData } from "../content/portfolio";

type ProjectActionLinkKind = "caseStudy" | "repository" | "demo";

type ProjectCardActionLink =
  | ProjectActionLinkData
  | {
    readonly href: string;
    readonly external: false;
  };

interface ProjectActionLinkProps {
  readonly kind: ProjectActionLinkKind;
  readonly link: ProjectCardActionLink;
  readonly projectTitle: string;
}

const projectActionLabels: Record<ProjectActionLinkKind, string> = {
  caseStudy: "Case study",
  repository: "Repository",
  demo: "Live site",
};

export default function ProjectsSection() {
  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="portfolio-section"
      data-contract="Portfolio.SelectedWork.v1"
    >
      <div className="projects-content">
        <h2 id="projects-heading" className="section-title">
          Selected work
        </h2>

        <div
          aria-label="Featured projects"
          className="project-collection"
          data-testid="project-collection"
        >
          {projects.map((project) => {
            const caseStudyHref = `/projects/${project.page.slug}/`;

            return (
              <article key={project.page.slug} className="project-card">
                <div className="project-card-media">
                  {project.image?.decorative ? (
                    <picture>
                      <source
                        type="image/webp"
                        srcSet={project.image.webpSrcSet}
                        sizes="(min-width: 1160px) 476px, (min-width: 640px) 42vw, calc(100vw - 2.5rem)"
                      />
                      <img
                        src={project.image.src}
                        width={project.image.width}
                        height={project.image.height}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        fetchPriority="low"
                        className="project-card-image"
                      />
                    </picture>
                  ) : (
                    <div className={`project-card-gradient ${project.bgGradient}`}></div>
                  )}
                </div>

                <div className="project-card-content">
                  <p className="project-card-name">{project.page.name}</p>
                  <h3 className="project-card-title">
                    <a href={caseStudyHref}>{project.title}</a>
                  </h3>
                  <p className="project-card-description">{project.description}</p>
                  <p className="project-card-tech-stack">Built with {project.techStack.join(", ")}.</p>

                  <div className="project-card-links">
                    <ProjectActionLink
                      kind="caseStudy"
                      link={{ href: caseStudyHref, external: false }}
                      projectTitle={project.title}
                    />
                    <ProjectActionLink
                      kind="repository"
                      link={project.links.repository}
                      projectTitle={project.title}
                    />
                    {project.links.demo && (
                      <ProjectActionLink
                        kind="demo"
                        link={project.links.demo}
                        projectTitle={project.title}
                      />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ProjectActionLink({ kind, link, projectTitle }: ProjectActionLinkProps) {
  const label = projectActionLabels[kind];

  return (
    <a
      href={link.href}
      target={link.external ? projectActionLinkBehavior.externalTarget : undefined}
      rel={link.external ? projectActionLinkBehavior.externalRel : undefined}
      aria-label={`${label} for ${projectTitle}`}
      className="project-action-link"
    >
      {label}
    </a>
  );
}
