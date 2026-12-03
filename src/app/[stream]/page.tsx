import "@/app/workspace-styles";
import { notFound } from "next/navigation";
import { NotebookWorkspace } from "@/components/notebook-workspace";
import { StaticRouteRedirect } from "@/components/static-route-redirect";

const STREAMS = new Set(["science", "commerce", "humanities", "developers", "lowersecondary", "classnine", "classten"]);
const STATIC_STREAMS = [...STREAMS];

interface StreamPageProps {
  params: Promise<{ stream: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return STATIC_STREAMS.map((stream) => ({ stream }));
}

export default async function StreamPage({ params }: StreamPageProps) {
  const { stream } = await params;
  const normalized = stream.toLowerCase();
  if (!STREAMS.has(normalized)) notFound();
  if (normalized === "classnine" || normalized === "classten") {
    return <StaticRouteRedirect to="/lowersecondary" />;
  }
  return <NotebookWorkspace key={normalized} initialStream={normalized} />;
}
