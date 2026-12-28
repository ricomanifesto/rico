import { socialLinkBehavior } from "@/content/navigation";
import { X_PROFILE_URL } from "@/lib/PublicMarkdown";
import { getCopyrightYear } from "@/lib/writing";

interface FooterProps {
  readonly now?: Date;
}

export default function Footer({ now }: FooterProps = {}) {
  const currentYear = getCopyrightYear(now);

  return (
    <footer className="footer-shell">
      <div className="footer-content">
        <p className="footer-copy">
          © <time dateTime={String(currentYear)}>{currentYear}</time> Rico Manifesto. All rights reserved.
        </p>
        <div className="footer-links">
          <a className="footer-privacy-link" href="https://newsletter.ricomanifesto.com/">Newsletter</a>
          <a
            className="footer-privacy-link footer-link-compact"
            href={X_PROFILE_URL}
            target={socialLinkBehavior.externalTarget}
            rel={socialLinkBehavior.externalRel}
          >
            X
          </a>
          <a className="footer-privacy-link" href="/privacy/">Privacy</a>
        </div>
      </div>
    </footer>
  );
}
