"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChapterReader } from "@/components/chapter-bundle/chapter-reader";
import { apiClient, type ChapterBundleDocument } from "@/lib/api-client";

export function PrecompiledChapterClient() {
  const searchParams = useSearchParams();
  const chapterId = useMemo(() => searchParams.getAll("chapterId"), [searchParams]);
  const chapterKey = chapterId.join("\0");
  const [result, setResult] = useState<{
    chapterKey: string;
    document?: ChapterBundleDocument;
    error?: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void (async () => {
      if (chapterId.length !== 1 || !chapterId[0]) {
        throw new Error("Provide one chapterId query parameter to open a precompiled chapter.");
      }
      const result = await apiClient.getChapterBundle(chapterId[0], { signal: controller.signal });
      if (active) setResult({ chapterKey, document: result });
    })()
      .catch((loadError: unknown) => {
        if (active && !controller.signal.aborted) {
          setResult({
            chapterKey,
            error: loadError instanceof Error ? loadError.message : "The chapter bundle is unavailable.",
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [chapterId, chapterKey]);

  const currentResult = result?.chapterKey === chapterKey ? result : null;
  const document = currentResult?.document ?? null;
  const error = currentResult?.error ?? "";
  const loading = currentResult === null;
  if (loading) {
    return <main className="next-note-reader chapter-reader-app" role="status">Loading chapter…</main>;
  }
  if (error || !document) {
    return (
      <main className="next-note-reader chapter-reader-app">
        <section className="chapter-reader-unavailable">
          <h1>Precompiled chapter unavailable</h1>
          <p>{error || "The chapter bundle is unavailable."}</p>
          <Link href="/">Back to library</Link>
        </section>
      </main>
    );
  }
  return (
    <ChapterReader
      bundle={document.bundle}
      sourceCommitSha={document.sourceRevision}
      stale={false}
      backHref="/"
    />
  );
}
