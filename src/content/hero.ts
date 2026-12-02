export interface HeroContent {
  readonly headline: string;
  readonly introduction: string;
  readonly body: string;
}

export const heroContent: HeroContent = {
  headline: "I build security systems that show their work.",
  introduction: "I'm Michael Rico, a Staff Threat Hunter building tools for threat intelligence, incident readiness, and detection engineering.",
  body: "My tools keep primary sources, scoring limits, and run history in plain view so you can check how a finding was put together before acting on it.",
};
