import HeaderNavLink from "@/components/HeaderNavLink";
import SocialLink from "@/components/SocialLink";
import ThemeToggle from "@/components/ThemeToggle";
import { headerNavItems, headerNavigationBehavior, siteBrand, socialLinks } from "@/content/navigation";

const SITE_ORIGIN = "https://ricomanifesto.com";

function normalizePathname(pathname: string) {
  return pathname === "/" ? pathname : `${pathname.replace(/\/$/, "")}/`;
}

function getItemLocation(href: string, origin: string) {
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
  const activeHref = currentNavHref ?? getInitialActiveHref(currentPath);

  return (
    <header className="header-shell">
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
