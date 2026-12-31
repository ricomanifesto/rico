import { headerStateClasses, type HeaderNavItem } from "@/content/navigation";

type HeaderNavLinkVariant = "desktop" | "mobile";

interface HeaderNavLinkProps {
  item: HeaderNavItem;
  isActive: boolean;
  isLast?: boolean;
  variant?: HeaderNavLinkVariant;
}

export default function HeaderNavLink({ item, isActive, isLast = false, variant = "desktop" }: HeaderNavLinkProps) {
  const layoutClass = variant === "mobile" ? "header-nav-link-mobile" : isLast ? "" : "header-nav-link-desktop-spaced";
  const stateClass = isActive ? headerStateClasses.activeLink : headerStateClasses.idleLink;

  return (
    <a
      href={item.href}
      aria-current={isActive ? "location" : undefined}
      data-label={item.label}
      className={`${layoutClass} header-nav-link ${stateClass}`}
    >
      {item.label}
    </a>
  );
}
