import { Github, Linkedin, Mail, type LucideIcon } from "lucide-react";
import type { SocialLink as SocialLinkData, SocialLinkKind } from "@/content/navigation";
import { socialLinkBehavior } from "@/content/navigation";

interface SocialLinkProps {
  link: SocialLinkData;
}

const socialIcons: Record<SocialLinkKind, LucideIcon> = {
  email: Mail,
  github: Github,
  linkedin: Linkedin,
};

export default function SocialLink({ link }: SocialLinkProps) {
  const Icon = socialIcons[link.kind];

  return (
    <a
      href={link.href}
      target={link.external ? socialLinkBehavior.externalTarget : undefined}
      rel={link.external ? socialLinkBehavior.externalRel : undefined}
      aria-label={link.label}
      className="header-social-link"
    >
      <Icon size={20} aria-hidden="true" focusable="false" />
    </a>
  );
}
