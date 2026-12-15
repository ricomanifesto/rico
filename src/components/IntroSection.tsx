import { heroContent } from "../content/hero";
import { contactLink } from "../content/navigation";

export default function IntroSection() {
  return (
    <section id="intro" className="hero-section">
      <div data-testid="hero-copy" className="hero-content">
        <h1 className="hero-headline">{heroContent.headline}</h1>
        <p className="hero-introduction">{heroContent.introduction}</p>
        <p className="hero-body">
          Say I read five articles about a vulnerability being exploited. I follow the links back to
          the original researcher, who’s still investigating <em>possible</em> exploitation.
        </p>
        <p className="hero-body">
          Before I move that patch up the queue, <a href={heroContent.essayHref} className="hero-inline-link">I’d like to know what happened to the word <em>possible</em>.</a>
        </p>
        <nav aria-label="Introduction" className="hero-links">
          <a href="#projects">Selected work</a>
          <a href="/writing/">Writing</a>
          <a href={contactLink.href}>Email me</a>
        </nav>
      </div>
    </section>
  );
}
