import { aboutContent } from "../content/portfolio";
import { githubProfileLink, socialLinkBehavior } from "../content/navigation";

export default function AboutMe() {
  return (
    <section id="about" aria-labelledby="about-heading" className="portfolio-section">
      <div className="about-content">
        <h2 id="about-heading" className="section-title">
          About
        </h2>

        <div className="about-layout">
          <div className="about-copy">
            <p className="about-body-copy about-body-spaced">
              I build security tools around one rule: a finding is only useful if someone else can check how you got it. My work spans proactive threat hunting, detection engineering, automation, and incident readiness and response.
            </p>

            <p className="about-body-copy about-body-spaced">
              The projects below apply that approach to threat research, security briefings, exploitation tracking, and compliance reporting. Each one keeps its inputs visible so you can verify a result before acting on it.
            </p>

            <p className="about-body-copy about-body-spaced">
              See{" "}
              <a
                href={githubProfileLink.href}
                target={socialLinkBehavior.externalTarget}
                rel={socialLinkBehavior.externalRel}
                className="about-profile-link"
              >
                Michael Rico on GitHub
              </a>{" "}
              for public code and project evidence.
            </p>

            <ul
              aria-label="Technologies"
              role="list"
              className="about-technology-grid"
            >
              {aboutContent.technologies.map((tech) => (
                <li
                  key={tech}
                  className="about-technology-item"
                >
                  <span className="about-technology-label">{tech}</span>
                </li>
              ))}
            </ul>

            <p className="about-body-copy">
              Outside of work, I read a lot about geopolitics, security history, and how software shapes decisions under uncertainty.
            </p>
          </div>

          <div className="about-profile-frame">
            <picture>
              <source srcSet="/images/profile-384.webp" type="image/webp" />
              <img
                src="/images/profile.jpg"
                width="369"
                height="800"
                alt="Michael Rico Profile"
                loading="lazy"
                decoding="async"
                fetchPriority="low"
                className="about-profile-surface"
              />
            </picture>
          </div>
        </div>
      </div>
    </section>
  );
}
