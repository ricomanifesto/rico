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
              I’m based in Chicago. One of the things I really enjoy about threat hunting is reading
              through someone else’s incident response write-up and asking, <em>Would we have caught it?</em>
            </p>

            <p className="about-body-copy about-body-spaced">
              Sometimes the detection rule is right there in the write-up. I still have to figure
              out whether we log the one event it depends on.
            </p>

            <p className="about-body-copy about-body-spaced">
              I’d happily spend an afternoon working through that with someone. If we have to start
              every investigation by tracking down the same advisories and sorting out who quoted
              whom, that’s the part I’d like to automate.
            </p>

            <p className="about-body-copy">
              Outside of work, I read a lot about geopolitics, security history, and how people make
              decisions with incomplete information.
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
