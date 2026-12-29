export interface HeaderNavItem {
  readonly label: string;
  readonly href: string;
}

export interface SiteBrand {
  readonly label: string;
  readonly href: string;
}

export interface HeaderNavigationBehavior {
  readonly defaultActiveHref: string;
  readonly activeSectionOffsetPx: number;
  readonly scrolledShadowThresholdPx: number;
  readonly scrollListenerOptions: AddEventListenerOptions;
}

export interface HeaderStateClasses {
  readonly scrolled: string;
  readonly activeLink: string;
  readonly idleLink: string;
}

export type SocialLinkKind = "email" | "github" | "linkedin";

export interface SocialLinkBehavior {
  readonly externalTarget: "_blank";
  readonly externalRel: "noopener noreferrer";
}

export interface SocialLink {
  readonly label: string;
  readonly href: string;
  readonly kind: SocialLinkKind;
  readonly external: boolean;
}

export const headerNavItems: readonly HeaderNavItem[] = [
  { label: "Home", href: "/#intro" },
  { label: "About", href: "/#about" },
  { label: "Projects", href: "/#projects" },
  { label: "Writing", href: "/writing/" },
  { label: "Newsletter", href: "https://newsletter.ricomanifesto.com/" },
];

export const siteBrand: SiteBrand = {
  label: "Rico Manifesto",
  href: "/",
};

export const headerNavigationBehavior: HeaderNavigationBehavior = {
  defaultActiveHref: "/#intro",
  activeSectionOffsetPx: 160,
  scrolledShadowThresholdPx: 10,
  scrollListenerOptions: { passive: true },
};

export const headerStateClasses: HeaderStateClasses = {
  scrolled: "header-shell-scrolled",
  activeLink: "header-nav-link-active",
  idleLink: "header-nav-link-idle",
};

export const contactLink: SocialLink = {
  label: "Email",
  href: "mailto:michaelrico124@gmail.com",
  kind: "email",
  external: false,
};

export const githubProfileLink: SocialLink = {
  label: "GitHub",
  href: "https://github.com/ricomanifesto",
  kind: "github",
  external: true,
};

export const socialLinkBehavior: SocialLinkBehavior = {
  externalTarget: "_blank",
  externalRel: "noopener noreferrer",
};

export const socialLinks: readonly SocialLink[] = [
  contactLink,
  githubProfileLink,
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/ricomanifesto",
    kind: "linkedin",
    external: true,
  },
];
