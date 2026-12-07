import { PageHeader } from "@/components/ui/PageHeader";
import { LaidlawResearch } from "@/components/portfolio/PortfolioSections";
import { PortfolioExplorer } from "@/components/portfolio/PortfolioExplorer";
import { getAllPosts, getPost, type Post } from "@/lib/posts";
import { ShinReader } from "@/components/research/ShinReader";
import { pageOg } from "@/lib/og";

const description = "Laidlaw and Shin Group research by Gihyun Kim.";
export const metadata = { title: "Research", description, ...pageOg("Research", description, "/research/") };

export default function ResearchPage() {
  // lab notes only (the "About this site" post is a site note, not Shin Group research)
  const notes = getAllPosts()
    .filter(p => p.tags.includes("research"))
    .map(p => getPost(p.slug))
    .filter((p): p is Post => p !== null);

  return (
    <div className="page">
      <PageHeader title="Research" />
      <div className="shell research-layout">
        <nav className="research-switcher" aria-label="Research groups">
          <a href="#laidlaw">Laidlaw</a>
          <a href="#shin-group">Shin Group</a>
        </nav>
      <section id="laidlaw" className="research-planet-section">
        <h2>Laidlaw</h2>
        <LaidlawResearch />
      </section>
      <section id="shin-group" className="research-planet-section">
        <h2>Shin Group</h2>
        <p>Triboelectric nanogenerators, materials testing, and wearable sensing at HKU.</p>
        <div className="shin-split">
          <div className="shin-models">
            <h3>CAD models</h3>
            <PortfolioExplorer group="shin-group" />
          </div>
          <div className="shin-notes">
            <h3>Lab notes</h3>
            <ShinReader posts={notes} />
          </div>
        </div>
      </section>
      </div>
    </div>
  );
}
