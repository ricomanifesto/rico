import Header from "@/components/Header";
import SkipLink from "@/components/SkipLink";
import IntroSection from "@/components/IntroSection";
import AboutMe from "@/components/AboutMe";
import ProjectsSection from "@/components/ProjectsSection";
import LatestWritingSection from "@/components/LatestWritingSection";
import Footer from "@/components/Footer";
import type { WritingSummary } from "@/lib/writing";

interface HomeProps {
  readonly latestWriting: readonly WritingSummary[];
  readonly hasMoreWriting?: boolean;
}

export default function Home({ latestWriting, hasMoreWriting = false }: HomeProps) {
  return (
    <div className="min-h-screen flex flex-col overflow-x-hidden">
      <SkipLink />
      <Header />
      <main id="main-content" tabIndex={-1} className="flex-grow">
        <IntroSection />
        <AboutMe />
        <ProjectsSection />
        <LatestWritingSection posts={latestWriting} hasMoreWriting={hasMoreWriting} />
      </main>
      <Footer />
    </div>
  );
}
