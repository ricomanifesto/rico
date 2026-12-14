import { githubProfileLink, socialLinkBehavior } from "../content/navigation";

export default function AboutMe() {
  return (
    <section id="about" aria-labelledby="about-heading" className="portfolio-section">
      <div className="about-content">
        <div className="about-layout">
          <h2 id="about-heading" className="section-title about-section-title">
            About
          </h2>

          <div className="about-copy">
            <p className="about-body-copy about-body-spaced">
              I work on threat hunting, detection engineering, and incident response. When two
              reports describe the same attack, I want to know whether two teams saw it or both
              reports point back to the same advisory.
            </p>

            <p className="about-body-copy">
              Outside of work, I read a lot about geopolitics, security history, and how software
              shapes decisions under uncertainty.
            </p>

            <p className="about-profile-action">
              <a
                href={githubProfileLink.href}
                target={socialLinkBehavior.externalTarget}
                rel={socialLinkBehavior.externalRel}
                className="about-profile-link"
              >
                Michael Rico on GitHub
              </a>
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
