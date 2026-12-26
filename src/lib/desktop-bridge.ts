export interface DesktopLocalNote {
  /** Opaque stable handle; this must not be a filesystem path. */
  id: string;
  /** Slash-separated relative path, never an absolute filesystem path. */
  path: string;
  title?: string;
}

export interface DesktopLocalNoteContent extends DesktopLocalNote {
  content: string;
}

export interface NotebooksDesktopBridge {
  chooseLocalNotes(): Promise<void>;
  listLocalNotes(): Promise<DesktopLocalNote[]>;
  readLocalNote(id: string): Promise<DesktopLocalNoteContent>;
  writeLocalNote(id: string, content: string): Promise<DesktopLocalNoteContent>;
  createLocalNote(path: string, content: string): Promise<DesktopLocalNoteContent>;
  removeLocalNote(path: string): Promise<void>;
  createLocalFolder(path: string): Promise<string>;
  renameLocalPath(from: string, to: string): Promise<{ from: string; to: string }>;
  removeLocalPath(path: string): Promise<void>;
  listLocalFolders(): Promise<string[]>;
  listLocalRoots(): Promise<Array<{ name: string; target: string }>>;
  removeLocalRoot(name: string): Promise<void>;
  listRemoteNotes(): Promise<Array<{ owner: string; repo: string; path: string }>>;
}

declare global {
  interface Window {
    notebooksDesktop?: NotebooksDesktopBridge;
  }
}

const LOCAL_NOTE_EXTENSIONS = /\.(?:md|markdown|mdx)$/i;

export function getDesktopBridge(): NotebooksDesktopBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = window.notebooksDesktop;
  if (
    !bridge
    || typeof bridge.chooseLocalNotes !== "function"
    || typeof bridge.listLocalNotes !== "function"
    || typeof bridge.readLocalNote !== "function"
    || typeof bridge.writeLocalNote !== "function"
    || typeof bridge.createLocalNote !== "function"
    || typeof bridge.removeLocalNote !== "function"
    || typeof bridge.createLocalFolder !== "function"
    || typeof bridge.renameLocalPath !== "function"
    || typeof bridge.removeLocalPath !== "function"
    || typeof bridge.listLocalFolders !== "function"
    || typeof bridge.listLocalRoots !== "function"
    || typeof bridge.removeLocalRoot !== "function"
    || typeof bridge.listRemoteNotes !== "function"
  ) {
    return null;
  }
  return bridge;
}

export function isValidLocalNoteId(value: unknown): value is string {
  return typeof value === "string"
    && value.trim().length > 0
    && value.length <= 512
    && !/[\u0000-\u001f\u007f]/.test(value);
}

export function isValidLocalNotePath(value: unknown): value is string {
  return typeof value === "string"
    && value.length > 0
    && value.length <= 2048
    && !value.startsWith("/")
    && !/^[a-z]:/i.test(value)
    && !value.includes("\\")
    && !value.includes("\0")
    && value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..")
    && LOCAL_NOTE_EXTENSIONS.test(value);
}

export function isDesktopLocalNote(value: unknown): value is DesktopLocalNote {
  if (typeof value !== "object" || value === null) return false;
  if (!("id" in value) || !isValidLocalNoteId(value.id)) return false;
  if (!("path" in value) || !isValidLocalNotePath(value.path)) return false;
  return !("title" in value) || value.title === undefined || typeof value.title === "string";
}

export function isDesktopLocalNoteContent(value: unknown): value is DesktopLocalNoteContent {
  return isDesktopLocalNote(value)
    && "content" in value
    && typeof value.content === "string";
}

export function isLocalRootEntry(value: unknown): value is { name: string; target: string } {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.name === "string"
    && record.name.length > 0
    && record.name.length <= 200
    && typeof record.target === "string"
    && record.target.length > 0;
}
