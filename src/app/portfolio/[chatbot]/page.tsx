import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChatbotPreview } from "@/components/portfolio/ChatbotPreview";
import { PageHeader } from "@/components/ui/PageHeader";
import { chatbotProjects } from "@/lib/data/chatbot-projects";
import { pageOg } from "@/lib/og";

type Props = { params: Promise<{ chatbot: string }> };
const find = (slug: string) => chatbotProjects.find(project => project.slug === slug);

export function generateStaticParams() {
  return chatbotProjects.map(project => ({ chatbot: project.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = find((await params).chatbot);
  if (!project) return {};
  return {
    title: project.title,
    description: project.summary,
    ...pageOg(project.title, project.summary, `/portfolio/${project.slug}/`),
  };
}

export default async function ChatbotProjectPage({ params }: Props) {
  const project = find((await params).chatbot);
  if (!project) notFound();
  return (
    <div className="page">
      <PageHeader title={project.title} lede={project.summary} />
      <section className="shell chatbot-project-detail">
        <p className="readout">{project.kind} · {project.status}</p>
        <p>{project.detail}</p>
        <ChatbotPreview name={project.title} question={project.sampleQuestion} answer={project.sampleAnswer} />
        <a href="/portfolio/?section=chatbots">← Back to chatbot projects</a>
      </section>
    </div>
  );
}
