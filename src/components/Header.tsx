import { useState, useEffect } from "react";
import HeaderNavLink from "@/components/HeaderNavLink";
import SocialLink from "@/components/SocialLink";
import ThemeToggle from "@/components/ThemeToggle";
import { headerNavItems, headerNavigationBehavior, siteBrand, socialLinks } from "@/content/navigation";

interface HeaderShellViewState {
  readonly shadowClass: string;
}

const getHeaderShellViewState = (isScrolled: boolean): HeaderShellViewState => ({
  shadowClass: isScrolled ? "header-shell-scrolled" : "",
});

function getSectionElement(hash: string) {
  if (!hash.startsWith("#")) {
    return null;
  }

  return document.getElementById(hash.slice(1));
}

const SITE_ORIGIN = "https://ricomanifesto.com";

function normalizePathname(pathname: string) {
  return pathname === "/" ? pathname : `${pathname.replace(/\/$/, "")}/`;
}

function getItemLocation(href: string, origin: string) {
  if (href.startsWith("mailto:")) {
    return null;
  }

  const url = new URL(href, origin);
  if (url.origin !== origin) {
    return null;
  }

  return {
    hash: url.hash,
    pathname: normalizePathname(url.pathname),
  };
}

function getInitialActiveHref(currentPath: string) {
  const normalizedCurrentPath = normalizePathname(currentPath);
  const currentPageItem = headerNavItems.find((item) => {
    const itemLocation = getItemLocation(item.href, SITE_ORIGIN);
    return itemLocation !== null && !itemLocation.hash && itemLocation.pathname === normalizedCurrentPath;
  });

  return currentPageItem?.href ?? headerNavigationBehavior.defaultActiveHref;
}

interface HeaderProps {
  readonly currentPath?: string;
  readonly currentNavHref?: string;
}

export default function Header({ currentPath = "/", currentNavHref }: HeaderProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeHref, setActiveHref] = useState(() => currentNavHref ?? getInitialActiveHref(currentPath));
  const shellViewState = getHeaderShellViewState(isScrolled);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > headerNavigationBehavior.scrolledShadowThresholdPx);

      const currentOrigin = window.location.origin;
      const currentPathname = normalizePathname(window.location.pathname);
      const sectionLinks = headerNavItems.filter((item) => {
        const itemLocation = getItemLocation(item.href, currentOrigin);
        return itemLocation !== null && itemLocation.pathname === currentPathname && Boolean(itemLocation.hash);
      });

      if (sectionLinks.length === 0) {
        setActiveHref(currentNavHref ?? getInitialActiveHref(currentPathname));
        return;
      }

      const activeSection = sectionLinks.reduce((current, item) => {
        const itemLocation = getItemLocation(item.href, currentOrigin);
        const section = itemLocation ? getSectionElement(itemLocation.hash) : null;

        if (!section) {
          return current;
        }

        const { top } = section.getBoundingClientRect();

        return top <= headerNavigationBehavior.activeSectionOffsetPx ? item.href : current;
      }, sectionLinks[0]?.href ?? headerNavigationBehavior.defaultActiveHref);

      setActiveHref(activeSection);
    };

    handleScroll();
    const alignInitialHash = window.requestAnimationFrame(() => {
      if (!window.location.hash) {
        return;
      }

      const target = getSectionElement(window.location.hash);

      if (target) {
        target.scrollIntoView();
        handleScroll();
      }
    });

    window.addEventListener("scroll", handleScroll, headerNavigationBehavior.scrollListenerOptions);
    return () => {
      window.cancelAnimationFrame(alignInitialHash);
      window.removeEventListener("scroll", handleScroll, headerNavigationBehavior.scrollListenerOptions);
    };
  }, [currentNavHref]);

  return (
    <header className={`header-shell ${shellViewState.shadowClass}`}>
      <div className="header-container">
        <div className="header-brand-group">
          <a
            href={siteBrand.href}
            className="header-brand-link"
          >
            <img
              src="/favicon.svg"
              width="64"
              height="64"
              alt=""
              aria-hidden="true"
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="header-brand-mark"
            />
            <span>{siteBrand.label}</span>
          </a>
          <nav aria-label="Primary" className="header-primary-nav">
            {headerNavItems.map((item, index) => (
              <HeaderNavLink
                key={item.href}
                item={item}
                isLast={index === headerNavItems.length - 1}
                isActive={item.href === activeHref}
              />
            ))}
          </nav>
        </div>
        
        <div className="header-actions">
          <nav aria-label="Social links">
            <ul role="list" className="header-social-list">
              {socialLinks.map((link) => (
                <li key={link.href} role="listitem">
                  <SocialLink link={link} />
                </li>
              ))}
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </div>
      <nav
        aria-label="Mobile primary"
        className="header-mobile-nav"
      >
        <ul role="list" className="header-mobile-list">
          {headerNavItems.map((item) => (
            <li key={item.href} role="listitem" className="header-mobile-item">
              <HeaderNavLink item={item} isActive={item.href === activeHref} variant="mobile" />
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
