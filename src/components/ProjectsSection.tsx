import { projectActionLinkBehavior, projects } from "../content/portfolio";
import type { InlineCopySegment, ProjectPageLink } from "../content/portfolio";

interface ProjectActionLinkProps {
  readonly link: ProjectPageLink;
  readonly projectTitle: string;
}

export default function ProjectsSection() {
  return (
    <section
      id="projects"
      aria-labelledby="projects-heading"
      className="portfolio-section"
      data-contract="Portfolio.SelectedWork.v1"
    >
      <div className="projects-content">
        <div className="projects-header">
          <h2 id="projects-heading" className="section-title projects-section-title">
            Selected work
          </h2>
        </div>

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
                  <a
                    href={caseStudyHref}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="project-card-media-link"
                  >
                    <picture>
                      <source
                        data-theme-media="dark"
                        media="(prefers-color-scheme: dark)"
                        type="image/webp"
                        srcSet={project.image.darkWebpSrcSet}
                        sizes="(min-width: 1160px) 476px, (min-width: 640px) 42vw, calc(100vw - 2.5rem)"
                      />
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
                  </a>
                </div>

                <div className="project-card-content">
                  <h3 className="project-card-title">
                    <a href={caseStudyHref}>{project.page.name}</a>
                  </h3>
                  {project.card.paragraphs.map((segments, paragraphIndex) => (
                    <p
                      key={`${project.page.slug}-p-${paragraphIndex}`}
                      className="project-card-description"
                    >
                      {segments.map((segment, segmentIndex) => (
                        <ProjectInlineSegment
                          key={`${project.page.slug}-p-${paragraphIndex}-s-${segmentIndex}`}
                          segment={segment}
                        />
                      ))}
                    </p>
                  ))}

                  <div className="project-card-links">
                    {project.card.links.map((link) => (
                      <ProjectActionLink
                        key={link.href}
                        link={link}
                        projectTitle={project.page.name}
                      />
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <div className="projects-newsletter">
          <h3 className="projects-newsletter-title">Security &amp; GRC Notes</h3>
          <p className="projects-newsletter-copy">
            I built SentryDigest, SentryInsight, and GRCInsight to spend less time checking
            websites. At some point it occurred to me that I’d given myself three more websites to
            check.
          </p>
          <p className="projects-newsletter-copy">
            So I put the day’s findings in <a
              href="https://newsletter.ricomanifesto.com/"
              target={projectActionLinkBehavior.externalTarget}
              rel={projectActionLinkBehavior.externalRel}
              className="project-inline-link"
            >one evening email</a>. If nothing new passes the checks that day, there’s no email.
          </p>
        </div>
      </div>
    </section>
  );
}

function ProjectInlineSegment({ segment }: { readonly segment: InlineCopySegment }) {
  if (typeof segment === "string") {
    return <>{segment}</>;
  }

  return (
    <a
      href={segment.href}
      target={segment.external ? projectActionLinkBehavior.externalTarget : undefined}
      rel={segment.external ? projectActionLinkBehavior.externalRel : undefined}
      aria-label={segment.ariaLabel}
      className="project-inline-link"
    >
      {segment.label}
    </a>
  );
}

function ProjectActionLink({ link, projectTitle }: ProjectActionLinkProps) {
  const { label } = link;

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
