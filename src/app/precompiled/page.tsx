import { Suspense } from "react";
import "@/app/reader-redesign.css";
import "@/app/chapter-reader.css";
import "katex/dist/katex.min.css";
import { PrecompiledChapterClient } from "@/components/precompiled-chapter-client";

export default function PrecompiledChapterPage() {
  return (
    <Suspense fallback={<main className="next-note-reader chapter-reader-app" role="status">Loading chapter…</main>}>
      <PrecompiledChapterClient />
    </Suspense>
  );
}
