export type ChapterReaderOptions = {
  loadDesmos?: (kind: "2d" | "3d") => Promise<void>;
};

export function attachChapterReader(
  root: HTMLElement,
  options?: ChapterReaderOptions,
): () => void;
