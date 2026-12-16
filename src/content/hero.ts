export interface HeroContent {
  readonly headline: string;
  readonly introduction: string;
  readonly essayHref: string;
}

export const heroContent: HeroContent = {
  headline: "I build security systems that show their work.",
  introduction:
    "I’m Michael Rico. I work on threat intelligence and detection engineering, and I build open-source tools for both.",
  essayHref: "/writing/how-one-security-report-can-look-like-five/",
};
