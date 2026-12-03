"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChapterReader } from "@/components/chapter-bundle/chapter-reader";
import { NextMarkdownReader } from "@/components/next-markdown-reader";
import { PrecompiledHtmlReader } from "@/components/precompiled-html-reader/reader";
import {
  apiClient,
  publicMediaUrl,
  type ChapterBundleDocument,
} from "@/lib/api-client";
import { precompiledChapterId } from "@/lib/chapter-bundle/selection";
import { renderNote, type RenderedNote } from "@/lib/markdown/renderer";
import type { ReaderFile } from "@/lib/reader-types";

const RETURN_ROUTES = new Set([
  "/",
  "/lowersecondary",
  "/science",
  "/commerce",
  "/humanities",
  "/developers",
]);

type LoadedReader =
  | { kind: "chapter"; document: ChapterBundleDocument; backHref: string }
  | {
      kind: "html";
      source: string;
      file: ReaderFile;
      backHref: string;
    }
  | {
      kind: "markdown";
      file: ReaderFile;
      backHref: string;
      rendered: RenderedNote;
    };

function oneParam(params: URLSearchParams, name: string): string | null {
  const values = params.getAll(name);
  if (values.length !== 1) return null;
  const value = values[0]?.trim();
  return value ? value : null;
}

function safeReturnPath(value: string | null): string {
  return value && RETURN_ROUTES.has(value) ? value : "/";
}

function rewriteIndexedMediaReferences(
  html: string,
  identity: { owner: string; repo: string },
): string {
  const template = document.createElement("template");
  template.innerHTML = html;
  const selectors = [
    "img[src]",
    "audio[src]",
    "video[src]",
    "source[src]",
    "iframe[src]",
    "a[href]",
  ];
  template.content.querySelectorAll<HTMLElement>(selectors.join(",")).forEach((element) => {
    const attribute = element.tagName === "A" ? "href" : "src";
    const value = element.getAttribute(attribute);
    if (!value) return;
    let url: URL;
    try {
      url = new URL(value, window.location.origin);
    } catch {
      return;
    }
    if (!["/api/media", "/api/media.js"].includes(url.pathname)) return;
    const owner = url.searchParams.get("owner");
    const repo = url.searchParams.get("repo");
    const path = url.searchParams.get("path");
    if (owner !== identity.owner || repo !== identity.repo || !path) return;
    element.setAttribute(attribute, publicMediaUrl(
      { owner, repo, path },
      url.hash ? url.hash.slice(1) : undefined,
    ));
  });
  return template.innerHTML;
}

function responseFile(
  owner: string,
  repo: string,
  path: string,
  branch: string,
  fileSha: string,
): ReaderFile {
  return {
    owner,
    repository: repo,
    branch,
    path,
    fileName: path.split("/").at(-1) ?? path,
    fileSha,
  };
}

function validateIdentity(owner: string | null, repo: string | null, path: string | null): string | null {
  if (!owner || !repo || !path) return "This reader link is missing its note identity.";
  if (!/^[\w.-]{1,100}$/.test(owner) || !/^[\w.-]{1,100}$/.test(repo)) {
    return "This reader link contains an invalid repository identity.";
  }
  if (path.includes("\0") || path.startsWith("/") || path.split("/").some((part) => part === "..")) {
    return "This reader link contains an invalid file path.";
  }
  if (!/\.(?:md|markdown|mdx|html)$/i.test(path)) {
    return "This reader supports Markdown, MDX, and enabled compiled HTML files.";
  }
  return null;
}

export function ReaderClient({ readerFontClassName }: { readerFontClassName: string }) {
  const searchParams = useSearchParams();
  const query = useMemo(() => searchParams.toString(), [searchParams]);
  const [result, setResult] = useState<{
    query: string;
    loaded?: LoadedReader;
    error?: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const commit = (loaded: LoadedReader) => {
      if (active) setResult({ query, loaded });
    };

    void (async () => {
      const params = new URLSearchParams(query);
      const owner = oneParam(params, "owner");
      const repo = oneParam(params, "repo");
      const path = oneParam(params, "path");
      const branch = oneParam(params, "branch") ?? "main";
      const invalid = validateIdentity(owner, repo, path);
      if (invalid || !owner || !repo || !path) throw new Error(invalid ?? "This reader link is invalid.");
      const backHref = safeReturnPath(oneParam(params, "returnTo"));
      const fileIdentity = { owner, repo, path };
      const isHtml = /\.html$/i.test(path);

      if (isHtml) {
        const content = await apiClient.getPublicContent(fileIdentity, { signal: controller.signal });
        if (!active) return;
        const file = responseFile(owner, repo, path, content.branch || branch, content.fileSha);
        commit({
          kind: "html",
          source: rewriteIndexedMediaReferences(content.source, { owner, repo }),
          file,
          backHref,
        });
        return;
      }

      if (/\.mdx$/i.test(path)) {
        const mdx = await apiClient.getPublicMdx(fileIdentity, { signal: controller.signal });
        if (!active) return;
        if (mdx) {
          const chapterId = precompiledChapterId(owner, repo, path);
          if (chapterId) {
            try {
              const document = await apiClient.getChapterBundle(chapterId, { signal: controller.signal });
              if (!active) return;
              commit({ kind: "chapter", document, backHref });
              return;
            } catch (bundleError) {
              if (controller.signal.aborted) return;
              console.warn("The chapter bundle was unavailable; using the verified MDX rendering.", {
                chapterId,
                reason: bundleError instanceof Error ? bundleError.message : String(bundleError),
              });
            }
          }
          const file = responseFile(owner, repo, path, mdx.branch, mdx.fileSha);
          commit({
            kind: "markdown",
            file,
            backHref,
            rendered: {
              html: rewriteIndexedMediaReferences(mdx.html, { owner, repo }),
              tree: mdx.tree,
              searchIndex: mdx.searchIndex,
              figures: mdx.figures,
            },
          });
          return;
        }
      }

      const content = await apiClient.getPublicContent(fileIdentity, { signal: controller.signal });
      if (!active) return;
      const file = responseFile(owner, repo, path, content.branch || branch, content.fileSha);
      const rendered = renderNote(content.source, {
        owner,
        repository: repo,
        branch: file.branch,
        filePath: path,
      });
      commit({ kind: "markdown", file, backHref, rendered });
    })()
      .catch((loadError: unknown) => {
        if (!active || controller.signal.aborted) return;
        setResult({
          query,
          error: loadError instanceof Error ? loadError.message : "The note could not be loaded.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [query]);

  const currentResult = result?.query === query ? result : null;
  const loaded = currentResult?.loaded ?? null;
  const error = currentResult?.error ?? "";
  const loading = currentResult === null;

  if (loading) {
    return <main className="next-reader-error" role="status">Loading note…</main>;
  }
  if (error || !loaded) {
    return (
      <main className="next-reader-error">
        <h1>This note could not be loaded</h1>
        <p>{error || "The reader link is invalid."}</p>
        <Link href={safeReturnPath(oneParam(new URLSearchParams(query), "returnTo"))}>Back to library</Link>
      </main>
    );
  }

  if (loaded.kind === "chapter") {
    return (
      <ChapterReader
        bundle={loaded.document.bundle}
        sourceCommitSha={loaded.document.sourceRevision}
        stale={false}
        backHref={loaded.backHref}
      />
    );
  }

  if (loaded.kind === "html") {
    return (
      <PrecompiledHtmlReader
        html={loaded.source}
        title={loaded.file.fileName}
        owner={loaded.file.owner}
        repository={loaded.file.repository}
        branch={loaded.file.branch}
        filePath={loaded.file.path}
        fileSha={loaded.file.fileSha}
        backHref={loaded.backHref}
        readerFontClassName={readerFontClassName}
      />
    );
  }

  return (
    <NextMarkdownReader
      backHref={loaded.backHref}
      file={loaded.file}
      readerFontClassName={readerFontClassName}
      html={loaded.rendered.html}
      searchIndex={loaded.rendered.searchIndex}
      tree={loaded.rendered.tree}
    />
  );
}
