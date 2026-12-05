import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { LaidlawResearch } from "@/components/portfolio/PortfolioSections";
import { PortfolioExplorer } from "@/components/portfolio/PortfolioExplorer";
import { getAllPosts } from "@/lib/posts";
import { pageOg } from "@/lib/og";

const description = "Laidlaw and Shin Group research by Gihyun Kim.";
export const metadata = { title: "Research", description, ...pageOg("Research", description, "/research/") };

export default function ResearchPage() {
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
        <h3>CAD models</h3>
        <PortfolioExplorer group="shin-group" />
        <h3>Lab notes</h3>
        <ul className="log-list">
          {getAllPosts().map(post => (
            <li key={post.slug}>
              <Link href={`/blog/${post.slug}/`} className="log-row">
                <span className="readout">{post.date}</span>
                <span className="log-row-main"><b>{post.title}</b><span>{post.excerpt}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      </div>
    </div>
  );
}
